-- Mirror of drizzle/migrations/0009_purchase_events_server_only_unique.sql, which was applied to the live database on
-- 15 Dec 2026 but never saved here, so a rebuild from supabase/migrations would have missed it. Every statement is
-- idempotent (drop ... if exists, add column/index if not exists), so running it on the live database changes nothing.
-- Confirmed-purchase events are written only by stripe-webhook (service role, bypasses RLS), once per payment.
-- 1. Browsers (anon/authenticated) can no longer insert the two purchase events.
drop policy if exists "site_events insert only" on public.site_events;
create policy "site_events insert only" on public.site_events for insert to anon, authenticated
  with check (event <> 'purchase_confirmed');

drop policy if exists "funnel insert only" on public.funnel_events;
create policy "funnel insert only" on public.funnel_events for insert to anon, authenticated
  with check (created_at > now() - interval '1 minute' and step <> 'report_purchased');

-- 2. One event per payment, enforced by the database (safe under concurrent webhook deliveries).
--    ref = one-way SHA-256 reference of the payment (24 hex chars); never a Stripe id. Not insertable by browsers
--    (their column grants do not include it).
alter table public.funnel_events add column if not exists ref text;
alter table public.funnel_events drop constraint if exists funnel_events_ref_check;
alter table public.funnel_events add constraint funnel_events_ref_check check (ref is null or ref ~ '^[0-9a-f]{24}$');

create unique index if not exists funnel_events_purchase_ref_uidx
  on public.funnel_events (ref) where step = 'report_purchased' and ref is not null;
create unique index if not exists site_events_purchase_ref_uidx
  on public.site_events ((props->>'ref')) where event = 'purchase_confirmed';
