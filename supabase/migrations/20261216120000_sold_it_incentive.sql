-- Valu8 "Sold it?" incentive: verified sale reports earn one free Premium Report credit.
-- Everything here is written only by the sale-report edge function (service role). Browsers get no direct access:
-- RLS on, no policies, and table grants revoked from anon/authenticated. Proof files live in a PRIVATE bucket and are
-- deleted after review (or after 30 days at the latest) by the sale-report function.

-- 1. One sale report per valuation, with its verification state.
create table if not exists public.sale_reports (
  valuation_id uuid primary key references public.valuations(id) on delete cascade,
  user_id uuid,
  guest_token_hash text,
  registration_norm text,
  sale_price integer not null check (sale_price > 0),
  sold_on date,
  sold_to text not null check (sold_to in ('private','dealer','part_ex','buying_service')),
  estimate_at_time integer,
  estimate_basis text check (estimate_basis in ('private','trade')),
  flags text[] not null default '{}',
  status text not null default 'needs_proof'
    check (status in ('needs_proof','pending_review','pending_dvla','verified','rejected','not_eligible')),
  not_eligible_reason text,
  verify_method text check (verify_method in ('proof','dvla')),
  proof_path text,
  proof_uploaded_at timestamptz,
  proof_deleted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid,
  review_note text check (review_note is null or length(review_note) <= 300),
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sale_reports_status_idx on public.sale_reports (status, created_at desc);
create index if not exists sale_reports_user_idx on public.sale_reports (user_id) where user_id is not null;
create index if not exists sale_reports_guest_idx on public.sale_reports (guest_token_hash) where guest_token_hash is not null;

-- 2. Free Premium Report credits. One per car (registration) ever, one per source valuation, one use each.
create table if not exists public.report_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  guest_token_hash text,
  source text not null default 'sale_report' check (source in ('sale_report')),
  source_valuation_id uuid unique references public.valuations(id) on delete set null,
  registration_norm text,
  expires_at timestamptz not null,
  redeemed_valuation_id uuid unique references public.valuations(id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint report_credits_owner_check check (user_id is not null or guest_token_hash is not null)
);
create unique index if not exists report_credits_sale_reg_uidx on public.report_credits (registration_norm)
  where source = 'sale_report' and registration_norm is not null and registration_norm <> '';
create index if not exists report_credits_user_idx on public.report_credits (user_id) where user_id is not null;
create index if not exists report_credits_guest_idx on public.report_credits (guest_token_hash) where guest_token_hash is not null;

alter table public.sale_reports enable row level security;
alter table public.report_credits enable row level security;
revoke all on public.sale_reports from anon, authenticated;
revoke all on public.report_credits from anon, authenticated;
grant all on public.sale_reports to service_role;
grant all on public.report_credits to service_role;

-- 3. Calibration: mark verified sales in the pool, and keep the flag when an owner edits their report.
alter table public.sale_feedback add column if not exists verified boolean not null default false;
alter table public.sale_feedback add column if not exists verify_method text;

create or replace function public.sync_sale_feedback() returns trigger
language plpgsql security definer set search_path = public as $$
declare fb jsonb := new.report -> 'saleFeedback';
declare vr record;
begin
  if fb is null or jsonb_typeof(fb) <> 'object' or coalesce((fb->>'salePrice')::numeric, 0) <= 0 then
    delete from public.sale_feedback where valuation_id = new.id; return new;
  end if;
  select (status = 'verified') as ok, verify_method into vr from public.sale_reports where valuation_id = new.id;
  insert into public.sale_feedback (valuation_id, make, model, variant, year, mileage, sale_price, sold_to, sold_on, estimate_at_time, verified, verify_method)
  values (new.id, new.make, new.model, new.report->>'variant', new.year, new.mileage,
          round((fb->>'salePrice')::numeric)::int, fb->>'soldTo', nullif(fb->>'soldOn','')::date,
          round(nullif(fb->>'estimateAtTime','')::numeric)::int, coalesce(vr.ok, false), case when vr.ok then vr.verify_method end)
  on conflict (valuation_id) do update set sale_price = excluded.sale_price, sold_to = excluded.sold_to,
    sold_on = excluded.sold_on, estimate_at_time = excluded.estimate_at_time,
    verified = excluded.verified, verify_method = excluded.verify_method, recorded_at = now();
  return new;
end $$;

-- Training weight (verified 3, self-reported 1) and a stable 20% hold-out that is scored, never trained on.
create or replace view public.sale_feedback_calibration with (security_invoker = on) as
select sf.*,
       case when sf.verified then 3 else 1 end as weight,
       (abs(hashtext(sf.valuation_id::text)) % 5 = 0) as holdout,
       case when sf.estimate_at_time > 0
            then round(abs(sf.sale_price - sf.estimate_at_time)::numeric / sf.estimate_at_time * 100, 1) end as abs_error_pct
from public.sale_feedback sf;
revoke all on public.sale_feedback_calibration from anon;
grant select on public.sale_feedback_calibration to authenticated; -- still admin-only through sale_feedback's RLS (security_invoker)

-- 4. Private bucket for optional sale proofs (8 MB, images or PDF). No storage policies: only the service role
--    (signed upload URLs issued by sale-report, signed view URLs for admins) can touch it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sale-proofs', 'sale-proofs', false, 8388608,
        array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
