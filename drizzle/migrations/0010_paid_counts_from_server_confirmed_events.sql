-- Count a purchase only when the server confirmed it (15 Dec 2026). Views only: no table, row or grant changes.
-- Before: site_sessions.did_paid read the browser's purchase_completed event, which anyone can send from a console,
-- and funnel_daily.report_purchased counted test-mode payments. Now:
--   * did_paid = a purchase_confirmed event, written only by stripe-webhook after the signature check and the
--     report_purchases row (browsers are refused that event by migration 20261215214500), live payments only.
--   * funnel_daily.report_purchased = funnel_events report_purchased (also webhook-only), live payments only.
-- The purchase_confirmed row carries the page-load id of the checkout, so it joins the visit that paid.
-- The browser still sends purchase_completed for analytics; no view trusts it. Test-traffic exclusions are unchanged.
-- site_funnel_daily / _hourly / _by_source / site_dropoff read site_sessions, so they follow.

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
  count(distinct e.session_id) filter (where step = 'report_purchased' and coalesce(e.detail, '') <> 'test') as report_purchased
from public.funnel_events e
where e.session_id not in (select session_id from qa)
group by 1 order by 1 desc;
revoke all on public.funnel_daily from anon, authenticated;

-- Same columns as before; site_funnel_daily / _hourly / _by_source / site_dropoff read this view, so they follow.
-- Only did_paid changes.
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
  bool_or(event = 'purchase_confirmed' and coalesce(props->>'mode', 'live') <> 'test') as did_paid
from public.site_events
group by session_id
having coalesce(bool_or(utm_source in ('v8qa', 'qa_test') or event = 'qa_session'), false) = false;
revoke all on public.site_sessions from anon, authenticated;
