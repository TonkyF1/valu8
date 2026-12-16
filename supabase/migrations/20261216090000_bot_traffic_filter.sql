-- Keep robots and the known foreign crawl out of the visitor numbers (16 Dec 2026). No existing row is changed or deleted.
--
-- Why: funnel_events "landed" counted about 8,950 page loads in 7 days, of which about 8,600 never did anything else
-- (desktop, direct, in bursts such as 11 Dec 01:00-04:00). Only 14 of them appeared in site_events, which already skips
-- robots in the browser. The funnel did not, and its rows carry no user-agent or country, so views could not tell.
--
-- How: a BEFORE INSERT trigger on funnel_events and site_events looks at the request headers PostgREST exposes
-- (user-agent, cf-ipcountry) for browser (anon / authenticated) inserts only. A robot user-agent, or a country on the
-- crawl list, is sent to public.bot_events (reason and 2-letter country only: no IP, no user-agent) instead of the
-- analytics table. So funnel_daily, site_sessions and every view built on them never see those visits, whatever other
-- migration redefines those views (this file does not touch them, so it cannot clash with the did_paid change).
-- Rows written by edge functions (service role, e.g. the Stripe webhook's purchase events) are never diverted.
--
-- Config lives in public.bot_filter_config, so the list can change without a deploy:
--   update public.bot_filter_config set value = 'CN,SG,HK,RU' where key = 'crawl_countries';
--   update public.bot_filter_config set value = 'false' where key = 'divert_enabled';   -- switch the filter off
-- If the country header is ever missing, only the user-agent rule applies.

create table if not exists public.bot_filter_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.bot_filter_config enable row level security;
revoke all on public.bot_filter_config from anon, authenticated;
insert into public.bot_filter_config (key, value) values
  ('divert_enabled', 'true'),
  ('crawl_countries', 'CN,SG,HK'),
  ('ua_pattern', '(bot|crawl|spider|headless|lighthouse|prerender|slurp|facebookexternalhit|phantomjs|puppeteer|playwright|selenium|python|curl/|wget|node-fetch|axios|scrapy|httpclient|jsdom|go-http-client|java/)')
on conflict (key) do nothing;

-- What was diverted and why (counts per day: select * from public.bot_traffic_daily). Service role / SQL editor only.
create table if not exists public.bot_events (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  source text not null,
  session_id uuid,
  kind text,
  reason text not null,
  country text
);
create index if not exists bot_events_created_idx on public.bot_events (created_at);
alter table public.bot_events enable row level security;
revoke all on public.bot_events from anon, authenticated;

create or replace function public.bot_cfg(p_key text, p_default text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select value from public.bot_filter_config where key = p_key), p_default)
$$;
revoke all on function public.bot_cfg(text, text) from public, anon, authenticated;

-- Reason this browser request counts as a robot (null = looks human or not a browser request).
create or replace function public.bot_signal_from_request()
returns text language plpgsql stable security definer set search_path = public as $$
declare
  hdr json; role_name text; ua text; country text;
begin
  if public.bot_cfg('divert_enabled', 'true') <> 'true' then return null; end if;
  begin
    role_name := coalesce(current_setting('request.jwt.claims', true)::json ->> 'role', '');
    hdr := current_setting('request.headers', true)::json;
  exception when others then
    return null;
  end;
  if hdr is null or role_name not in ('anon', 'authenticated') then return null; end if;
  ua := lower(coalesce(hdr ->> 'user-agent', ''));
  country := upper(coalesce(hdr ->> 'cf-ipcountry', ''));
  if ua = '' then return 'ua_missing'; end if;
  if ua ~ public.bot_cfg('ua_pattern', '(headless|puppeteer|playwright|selenium|python|curl/|wget)') then return 'ua_robot'; end if;
  if country <> '' and country = any (string_to_array(upper(replace(public.bot_cfg('crawl_countries', ''), ' ', '')), ',')) then
    return 'country_' || lower(country);
  end if;
  return null;
end $$;
revoke all on function public.bot_signal_from_request() from public, anon, authenticated;

create or replace function public.divert_bot_rows()
returns trigger language plpgsql security definer set search_path = public as $$
declare r text; j jsonb := to_jsonb(new);
begin
  r := public.bot_signal_from_request();
  if r is null then return new; end if;
  insert into public.bot_events (source, session_id, kind, reason, country)
  values (tg_table_name, new.session_id, coalesce(j ->> 'step', j ->> 'event'), r,
          nullif(upper(coalesce(current_setting('request.headers', true)::json ->> 'cf-ipcountry', '')), ''));
  return null; -- skip the insert: robots never reach the analytics tables
exception when others then
  return new; -- never lose a real visit because the filter itself failed
end $$;
revoke all on function public.divert_bot_rows() from public, anon, authenticated;

drop trigger if exists divert_bot_rows on public.funnel_events;
create trigger divert_bot_rows before insert on public.funnel_events for each row execute function public.divert_bot_rows();
drop trigger if exists divert_bot_rows on public.site_events;
create trigger divert_bot_rows before insert on public.site_events for each row execute function public.divert_bot_rows();

-- How much is being kept out, per day (service role / SQL editor).
create or replace view public.bot_traffic_daily with (security_invoker = true) as
select (created_at at time zone 'Europe/London')::date as day, source, reason,
  count(*) as rows_diverted, count(distinct session_id) as sessions
from public.bot_events group by 1, 2, 3 order by 1 desc, 4 desc;
revoke all on public.bot_traffic_daily from anon, authenticated;

-- valuations_real: same test-traffic exclusions as before (utm_source v8qa / qa_test, Tony's own account), and now also
-- valuations made from a country on the crawl list. analyse-vehicle saves the two-letter request country in
-- report.diagnostics.country; older valuations have none, so they are unaffected.
create or replace view public.valuations_real with (security_invoker = true) as
select * from public.valuations
where lower(coalesce(utm_source, '')) not in ('v8qa', 'qa_test')
  and user_id is distinct from '143decbf-1de0-445c-a610-e8375b2a771b'::uuid
  and coalesce(upper(report -> 'diagnostics' ->> 'country'), '') <> all (
    array_remove(string_to_array(upper(replace(public.bot_cfg('crawl_countries', ''), ' ', '')), ','), ''));
revoke all on public.valuations_real from anon, authenticated;
