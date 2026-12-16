-- Valu8 Trade: plan state, day passes, usage, watchlist, data-swap deals and credits, private proof storage.
-- Billing rows (trade_accounts, trade_passes, trade_credits, trade_usage) are written ONLY by edge functions with the
-- service role (stripe-webhook, trade, trade-admin, analyse-vehicle trade mode). Signed-in users can read their own.
-- Watchlist and deals are the user's own rows (RLS). Deal review fields are service-role only.

-- ---------- Plan state ----------
CREATE TABLE IF NOT EXISTS public.trade_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_customer_id text,
  stripe_subscription_id text UNIQUE,
  subscription_status text,              -- Stripe status: trialing | active | past_due | canceled | ...
  price_id text,
  current_period_end timestamptz,
  trial_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  trial_used boolean NOT NULL DEFAULT false, -- first month free on joining, once
  data_agreement_at timestamptz,             -- accepted the data-swap terms
  joined_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trade_accounts_customer_idx ON public.trade_accounts (stripe_customer_id);

CREATE TABLE IF NOT EXISTS public.trade_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_session_id text NOT NULL UNIQUE,  -- idempotency key (webhook retries)
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  valuations_limit integer NOT NULL DEFAULT 100,
  amount_total integer,
  currency text,
  livemode boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trade_passes_user_idx ON public.trade_passes (user_id, ends_at DESC);

-- One row per free month: reason data_swap (month = YYYY-MM the deals were sent, max 6 per user, enforced in
-- trade-admin) or admin (manual grant, month = 'admin-<timestamp>').
CREATE TABLE IF NOT EXISTS public.trade_credits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('data_swap', 'admin')),
  applied_to text NOT NULL CHECK (applied_to IN ('subscription', 'access')),
  starts_at timestamptz,   -- access window when applied_to = access
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, month)
);

-- One row per priced Trade valuation, for fair use (counted per plan window).
CREATE TABLE IF NOT EXISTS public.trade_usage (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  registration text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trade_usage_user_time_idx ON public.trade_usage (user_id, created_at DESC);

-- ---------- Watchlist ----------
CREATE TABLE IF NOT EXISTS public.trade_watchlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  registration text NOT NULL CHECK (registration ~ '^[A-Z0-9]{2,7}$'),
  label text CHECK (char_length(label) <= 80),
  note text CHECK (char_length(note) <= 300),
  mileage integer CHECK (mileage IS NULL OR mileage BETWEEN 0 AND 999999),
  private_value integer, private_low integer, private_high integer, dealer_retail integer, trade_value integer,
  checked_at timestamptz,
  prev_private_value integer, prev_trade_value integer, prev_dealer_retail integer, prev_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, registration)
);

CREATE OR REPLACE FUNCTION public.trade_watchlist_cap() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.trade_watchlist WHERE user_id = NEW.user_id) >= 300 THEN
    RAISE EXCEPTION 'Your watchlist is full (300 cars). Remove a few to add more.';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trade_watchlist_cap ON public.trade_watchlist;
CREATE TRIGGER trade_watchlist_cap BEFORE INSERT ON public.trade_watchlist FOR EACH ROW EXECUTE FUNCTION public.trade_watchlist_cap();

-- ---------- Data swap ----------
CREATE TABLE IF NOT EXISTS public.trade_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  batch_id uuid NOT NULL,
  registration text NOT NULL CHECK (registration ~ '^[A-Z0-9]{2,7}$'),
  mileage_bought integer NOT NULL CHECK (mileage_bought BETWEEN 0 AND 999999),
  date_bought date NOT NULL,
  price_paid integer NOT NULL CHECK (price_paid > 0 AND price_paid <= 500000),
  bought_from text NOT NULL CHECK (bought_from IN ('auction', 'private', 'trade', 'motorway', 'online marketplace', 'part-ex')),
  buyer_fees integer CHECK (buyer_fees IS NULL OR buyer_fees >= 0),
  prep_costs integer CHECK (prep_costs IS NULL OR prep_costs >= 0),
  date_sold date NOT NULL,
  price_sold integer NOT NULL CHECK (price_sold > 0 AND price_sold <= 500000),
  mileage_sold integer NOT NULL CHECK (mileage_sold BETWEEN 0 AND 999999),
  sold_via text NOT NULL CHECK (sold_via IN ('forecourt', 'private', 'trade', 'auction')),
  condition_note text CHECK (char_length(condition_note) <= 300),
  proof_file text CHECK (char_length(proof_file) <= 200),   -- file name as written in the CSV
  proof_path text CHECK (proof_path IS NULL OR proof_path LIKE (user_id::text || '/%')), -- object in trade-proofs
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  review_note text,
  reviewed_at timestamptz,
  reviewed_by uuid,
  proof_deleted_at timestamptz,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  CHECK (date_sold >= date_bought)
);
CREATE INDEX IF NOT EXISTS trade_deals_user_idx ON public.trade_deals (user_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS trade_deals_status_idx ON public.trade_deals (status, submitted_at);
CREATE INDEX IF NOT EXISTS trade_deals_purge_idx ON public.trade_deals (reviewed_at) WHERE proof_path IS NOT NULL AND proof_deleted_at IS NULL;

-- Users can only add pending deals for themselves: review fields are set by trade-admin (service role).
CREATE OR REPLACE FUNCTION public.trade_deals_owner_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('request.jwt.claim.role', true) = 'service_role' OR auth.role() = 'service_role' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending'; NEW.review_note := NULL; NEW.reviewed_at := NULL; NEW.reviewed_by := NULL; NEW.proof_deleted_at := NULL; NEW.submitted_at := now();
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trade_deals_owner_guard ON public.trade_deals;
CREATE TRIGGER trade_deals_owner_guard BEFORE INSERT ON public.trade_deals FOR EACH ROW EXECUTE FUNCTION public.trade_deals_owner_guard();

-- ---------- RLS ----------
ALTER TABLE public.trade_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trade_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trade_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trade_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trade_watchlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trade_deals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Own trade account" ON public.trade_accounts;
CREATE POLICY "Own trade account" ON public.trade_accounts FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Own trade passes" ON public.trade_passes;
CREATE POLICY "Own trade passes" ON public.trade_passes FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Own trade credits" ON public.trade_credits;
CREATE POLICY "Own trade credits" ON public.trade_credits FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Own trade usage" ON public.trade_usage;
CREATE POLICY "Own trade usage" ON public.trade_usage FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Own watchlist read" ON public.trade_watchlist;
CREATE POLICY "Own watchlist read" ON public.trade_watchlist FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Own watchlist add" ON public.trade_watchlist;
CREATE POLICY "Own watchlist add" ON public.trade_watchlist FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Own watchlist change" ON public.trade_watchlist;
CREATE POLICY "Own watchlist change" ON public.trade_watchlist FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Own watchlist remove" ON public.trade_watchlist;
CREATE POLICY "Own watchlist remove" ON public.trade_watchlist FOR DELETE TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Own deals read" ON public.trade_deals;
CREATE POLICY "Own deals read" ON public.trade_deals FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Own deals add" ON public.trade_deals;
CREATE POLICY "Own deals add" ON public.trade_deals FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Own pending deals remove" ON public.trade_deals;
CREATE POLICY "Own pending deals remove" ON public.trade_deals FOR DELETE TO authenticated USING (user_id = auth.uid() AND status = 'pending');

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.trade_accounts, public.trade_passes, public.trade_credits, public.trade_usage FROM anon, authenticated;
REVOKE ALL ON public.trade_accounts, public.trade_passes, public.trade_credits, public.trade_usage, public.trade_watchlist, public.trade_deals FROM anon;
REVOKE UPDATE, TRUNCATE ON public.trade_deals FROM authenticated;
GRANT ALL ON public.trade_accounts, public.trade_passes, public.trade_credits, public.trade_usage, public.trade_watchlist, public.trade_deals TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.trade_usage_id_seq TO service_role;

-- ---------- Private proof storage ----------
-- Proof files live at trade-proofs/<user_id>/<batch_id>/<file>. Private bucket; owners can upload and read their
-- own; only trade-admin (service role) reads others' and deletes them 30 days after review.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('trade-proofs', 'trade-proofs', false, 10485760, ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'])
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Trade proofs upload own" ON storage.objects;
CREATE POLICY "Trade proofs upload own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'trade-proofs' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Trade proofs read own" ON storage.objects;
CREATE POLICY "Trade proofs read own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'trade-proofs' AND (storage.foldername(name))[1] = auth.uid()::text);
