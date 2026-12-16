-- Mirror of supabase/migrations/20261217090000_report_ratings.sql (idempotent). Apply once; safe to re-run.
-- "Was your Valu8 report useful?" — a 1–5 rating plus an optional comment from the owner of a PAID Premium Report.
-- A private signal for the Valu8 team: nothing here feeds pricing and nothing is ever shown publicly.
-- One row per valuation (the owner's rating is updated, never duplicated).
-- Who may write: the signed-in owner of the valuation, or the guest whose token hashes to
-- valuations.guest_token_hash (same model as valuation_feedback), and only once a paid purchase exists
-- (report_purchases, written only by stripe-webhook).
-- Who may read: nobody publicly. Admins read through RLS or admin_report_ratings().

CREATE TABLE IF NOT EXISTS public.report_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  valuation_id uuid NOT NULL REFERENCES public.valuations(id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text CHECK (comment IS NULL OR char_length(comment) <= 1000),
  user_id uuid,
  guest_token_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT report_ratings_valuation_key UNIQUE (valuation_id)
);
CREATE INDEX IF NOT EXISTS report_ratings_created_idx ON public.report_ratings (created_at DESC);

ALTER TABLE public.report_ratings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.report_ratings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.report_ratings TO authenticated;
GRANT ALL ON public.report_ratings TO service_role;

-- Reads: admins only. No public (anon) access of any kind.
DROP POLICY IF EXISTS "Admins can read report ratings" ON public.report_ratings;
CREATE POLICY "Admins can read report ratings" ON public.report_ratings
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Inserts straight from a signed-in browser: only the valuation's owner, only for a paid report, only as themselves.
-- (Guests, and later edits, go through submit_report_rating below.)
DROP POLICY IF EXISTS "Owners insert own report rating" ON public.report_ratings;
CREATE POLICY "Owners insert own report rating" ON public.report_ratings
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND guest_token_hash IS NULL
    AND EXISTS (SELECT 1 FROM public.valuations v WHERE v.id = valuation_id AND v.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.report_purchases p WHERE p.valuation_id = report_ratings.valuation_id AND p.status = 'paid')
  );

-- True when a paid £2.99 purchase exists for the valuation.
CREATE OR REPLACE FUNCTION public.report_is_purchased(p_valuation_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM report_purchases WHERE valuation_id = p_valuation_id AND status = 'paid');
$function$;

-- Save (or update) the owner's rating. Raises when the caller does not own the valuation or it was not bought.
CREATE OR REPLACE FUNCTION public.submit_report_rating(
  p_valuation_id uuid,
  p_rating integer,
  p_comment text DEFAULT NULL,
  p_guest_token text DEFAULT NULL)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  owner text := public.valuation_feedback_owner(p_valuation_id, p_guest_token);
  v record;
  c text := nullif(btrim(coalesce(p_comment, '')), '');
  f record;
BEGIN
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN RAISE EXCEPTION 'Invalid rating'; END IF;
  IF c IS NOT NULL AND char_length(c) > 1000 THEN RAISE EXCEPTION 'Comment is too long'; END IF;
  IF NOT public.report_is_purchased(p_valuation_id) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  SELECT guest_token_hash INTO v FROM valuations WHERE id = p_valuation_id;
  INSERT INTO report_ratings AS t (valuation_id, rating, comment, user_id, guest_token_hash)
  VALUES (p_valuation_id, p_rating, c,
          CASE WHEN owner = 'user' THEN auth.uid() END,
          CASE WHEN owner = 'guest' THEN v.guest_token_hash END)
  ON CONFLICT (valuation_id) DO UPDATE SET
    rating = EXCLUDED.rating,
    comment = EXCLUDED.comment,
    updated_at = now()
  RETURNING rating, comment INTO f;
  RETURN json_build_object('rating', f.rating, 'comment', f.comment);
END;
$function$;

-- The owner's saved rating (or null) and whether the report is eligible to be rated (paid).
CREATE OR REPLACE FUNCTION public.get_report_rating(p_valuation_id uuid, p_guest_token text DEFAULT NULL)
 RETURNS json
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  owner text := public.valuation_feedback_owner(p_valuation_id, p_guest_token);
  f record;
BEGIN
  SELECT rating, comment INTO f FROM report_ratings WHERE valuation_id = p_valuation_id;
  RETURN json_build_object(
    'eligible', public.report_is_purchased(p_valuation_id),
    'rating', CASE WHEN FOUND THEN json_build_object('rating', f.rating, 'comment', f.comment) END);
END;
$function$;

-- Admin readiness view: counts per star + recent comments (private).
CREATE OR REPLACE FUNCTION public.admin_report_ratings()
 RETURNS json
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  RETURN json_build_object(
    'total', (SELECT count(*) FROM report_ratings),
    'by_rating', (SELECT coalesce(json_object_agg(k, n), '{}'::json) FROM (
        SELECT rating::text AS k, count(*) AS n FROM report_ratings GROUP BY 1) t),
    'recent', (SELECT coalesce(json_agg(r ORDER BY r.updated_at DESC), '[]'::json) FROM (
        SELECT valuation_id, rating, comment, updated_at FROM report_ratings ORDER BY updated_at DESC LIMIT 200) r));
END;
$function$;

REVOKE ALL ON FUNCTION public.report_is_purchased(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.submit_report_rating(uuid, integer, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_report_rating(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_report_ratings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_report_rating(uuid, integer, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_report_rating(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_report_ratings() TO authenticated;

-- "Don't ask me again" for review-ask emails only (a global unsubscribe lives in email_suppressions).
-- Written only by the email-unsubscribe edge function (service role); nobody else can read or write it.
CREATE TABLE IF NOT EXISTS public.review_ask_optouts (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.review_ask_optouts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.review_ask_optouts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.review_ask_optouts TO service_role;
