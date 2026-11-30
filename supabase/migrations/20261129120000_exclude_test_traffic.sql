-- Keep our own testing out of the funnel numbers (Tony, 29 Nov 2026). Views only: no table, row or grant changes.
-- A visit counts as a test when it:
--   * landed with utm_source=v8qa or qa_test (funnel_events detail 'qa', or utm_source on any event), or
--   * was marked internal by the site because Tony's own account (143decbf-…, tonky89) was signed in:
--     funnel_events gets a second 'landed' row with detail 'qa'; site_events gets a 'qa_session' event.
-- valuations_real: valuations without QA tags and not made by Tony's account, for valuation counts.

create or replace view public.funnel_daily with (security_invoker = true) as
with qa as (
  select distinct session_id from public.funnel_events
  where (step = 'landed' and detail = 'qa') or lower(coalesce(utm_source, '')) in ('v8qa', 'qa_test')
)
select (e.created_at at time zone 'Europe/London')::date as day,
  count(distinct e.session_id) filter (where step = 'landed')         as landed,
  count(distinct e.session_id) filter (where step = 'reg_typed')      as reg_typed,
  count(distinct e.session_id) filter (where step = 'lookup_success') as lookup_success,
  count(distinct e.session_id) filter (where step = 'lookup_fail')    as lookup_fail,
  count(distinct e.session_id) filter (where step = 'step_details')   as step_details,
  count(distinct e.session_id) filter (where step = 'step_photos')    as step_photos,
  count(distinct e.session_id) filter (where step = 'submitted')      as submitted,
  count(distinct e.session_id) filter (where step = 'result_seen')    as result_seen,
  count(distinct e.session_id) filter (where step = 'price_alert_opt_in') as price_alert_opt_in,
  count(distinct e.session_id) filter (where step = 'offer_view')     as offer_view,
  count(distinct e.session_id) filter (where step = 'offer_click')    as offer_click,
  count(distinct e.session_id) filter (where step = 'checkout_start') as checkout_start,
  count(distinct e.session_id) filter (where step = 'valuation_started')   as valuation_started,
  count(distinct e.session_id) filter (where step = 'valuation_completed') as valuation_completed,
  count(distinct e.session_id) filter (where step = 'report_checkout')     as report_checkout,
  count(distinct e.session_id) filter (where step = 'report_purchased')    as report_purchased
from public.funnel_events e
where e.session_id not in (select session_id from qa)
group by 1 order by 1 desc;
revoke all on public.funnel_daily from anon, authenticated;

-- Same columns as before; site_funnel_daily / _hourly / _by_source / site_dropoff read this view, so they follow.
create or replace view public.site_sessions with (security_invoker = true) as
select session_id,
  min(created_at) as first_seen,
  max(created_at) as last_seen,
  (array_agg(device order by created_at) filter (where device is not null))[1] as device,
  (array_agg(referrer_domain order by created_at) filter (where referrer_domain is not null))[1] as referrer_domain,
  (array_agg(utm_source order by created_at) filter (where utm_source is not null))[1] as utm_source,
  coalesce((array_agg(utm_source order by created_at) filter (where utm_source is not null))[1],
           (array_agg(referrer_domain order by created_at) filter (where referrer_domain is not null))[1], 'direct') as source,
  count(*) filter (where event = 'page_view') as page_views,
  bool_or(event in ('valuation_started','reg_typed')) as did_start,
  bool_or(event = 'valuation_completed') as did_valuation,
  bool_or(event = 'offer_click') as did_cta,
  bool_or(event = 'checkout_start') as did_checkout,
  bool_or(event = 'purchase_completed') as did_paid
from public.site_events
group by session_id
having coalesce(bool_or(utm_source in ('v8qa', 'qa_test') or event = 'qa_session'), false) = false;
revoke all on public.site_sessions from anon, authenticated;

-- Test visits for the views that read site_events directly.
create or replace view public.site_qa_sessions with (security_invoker = true) as
select distinct session_id from public.site_events where utm_source in ('v8qa', 'qa_test') or event = 'qa_session';
revoke all on public.site_qa_sessions from anon, authenticated;

create or replace view public.site_exit_pages with (security_invoker = true) as
select path, count(*) as exits from (
  select distinct on (session_id) session_id, path from public.site_events
  where event = 'page_view' and created_at > now() - interval '30 days'
    and session_id not in (select session_id from public.site_qa_sessions)
  order by session_id, created_at desc) x
group by path order by exits desc;
revoke all on public.site_exit_pages from anon, authenticated;

create or replace view public.site_page_engagement with (security_invoker = true) as
with ev as (select * from public.site_events where created_at > now() - interval '30 days'
            and session_id not in (select session_id from public.site_qa_sessions)),
pv as (select path, session_id, count(*) as views from ev where event = 'page_view' group by 1, 2),
t as (select path, session_id, props->>'pv' as pv, max((props->>'seconds')::int) as seconds
      from ev where event = 'page_time' group by 1, 2, 3),
sc as (select path, session_id, props->>'pv' as pv, max((props->>'pct')::int) as pct
       from ev where event = 'scroll_depth' group by 1, 2, 3)
select pv.path, sum(pv.views) as page_views, count(distinct pv.session_id) as visits,
  round((select avg(seconds) from t where t.path = pv.path), 0) as avg_seconds,
  round((select avg(pct) from sc where sc.path = pv.path), 0) as avg_max_scroll_pct
from pv group by pv.path order by page_views desc;
revoke all on public.site_page_engagement from anon, authenticated;

create or replace view public.site_event_counts with (security_invoker = true) as
select (created_at at time zone 'Europe/London')::date as day, event,
  count(*) as events, count(distinct session_id) as visits
from public.site_events
where session_id not in (select session_id from public.site_qa_sessions)
group by 1, 2 order by 1 desc, 3 desc;
revoke all on public.site_event_counts from anon, authenticated;

-- Real customer valuations only (service role / SQL editor).
create or replace view public.valuations_real with (security_invoker = true) as
select * from public.valuations
where lower(coalesce(utm_source, '')) not in ('v8qa', 'qa_test')
  and user_id is distinct from '143decbf-1de0-445c-a610-e8375b2a771b'::uuid;
revoke all on public.valuations_real from anon, authenticated;
