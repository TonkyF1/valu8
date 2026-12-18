-- Public reader discussions for Valu8 Blog articles (/blog/:slug).
-- Public read of published comments; public insert with strict length checks.
-- Moderation (hiding/removing comments) is restricted to service_role / admins.

CREATE TABLE IF NOT EXISTS public.blog_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_slug text NOT NULL CHECK (char_length(post_slug) BETWEEN 3 AND 160 AND post_slug ~ '^[a-z0-9-]+$'),
  parent_id uuid REFERENCES public.blog_comments(id) ON DELETE CASCADE,
  author_name text NOT NULL CHECK (char_length(btrim(author_name)) BETWEEN 2 AND 60),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 5 AND 2000),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden', 'pending')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS blog_comments_post_slug_created_idx
  ON public.blog_comments (post_slug, created_at ASC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS blog_comments_parent_id_idx
  ON public.blog_comments (parent_id)
  WHERE parent_id IS NOT NULL;

ALTER TABLE public.blog_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read published blog comments" ON public.blog_comments;
CREATE POLICY "Public can read published blog comments"
  ON public.blog_comments
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "Public can post blog comments" ON public.blog_comments;
CREATE POLICY "Public can post blog comments"
  ON public.blog_comments
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'published'
    AND char_length(btrim(author_name)) BETWEEN 2 AND 60
    AND char_length(btrim(body)) BETWEEN 5 AND 2000
    AND char_length(post_slug) BETWEEN 3 AND 160
    AND post_slug ~ '^[a-z0-9-]+$'
  );
