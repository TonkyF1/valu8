import { useEffect, useMemo, useState } from "react";
import { MessageSquare, CornerDownRight, Send, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type BlogComment = {
  id: string;
  post_slug: string;
  parent_id: string | null;
  author_name: string;
  body: string;
  created_at: string;
};

const COOLDOWN_MS = 30_000;
const COOLDOWN_KEY = "valu8_blog_comment_last_at";

function formatCommentDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function BlogDiscussions({ postSlug }: { postSlug: string }) {
  const [comments, setComments] = useState<BlogComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [authorName, setAuthorName] = useState("");
  const [body, setBody] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [replyTo, setReplyTo] = useState<BlogComment | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error" | "info"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotice(null);
    setReplyTo(null);

    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data, error } = await (supabase as any)
          .from("blog_comments")
          .select("id, post_slug, parent_id, author_name, body, created_at")
          .eq("post_slug", postSlug)
          .eq("status", "published")
          .order("created_at", { ascending: true });

        if (!active) return;
        if (error) {
          // Graceful fallback when migration hasn't been applied to the current Supabase instance yet.
          setComments([]);
        } else {
          setComments((data as BlogComment[]) ?? []);
        }
      } catch {
        if (active) setComments([]);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [postSlug]);

  const { roots, repliesByParent } = useMemo(() => {
    const rootList: BlogComment[] = [];
    const replyMap = new Map<string, BlogComment[]>();
    for (const c of comments) {
      if (!c.parent_id) {
        rootList.push(c);
      } else {
        const list = replyMap.get(c.parent_id) ?? [];
        list.push(c);
        replyMap.set(c.parent_id, list);
      }
    }
    return { roots: rootList, repliesByParent: replyMap };
  }, [comments]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);

    // Honeypot trap for automated spam bots: silently pretend success.
    if (honeypot.trim().length > 0) {
      setAuthorName("");
      setBody("");
      setNotice({ kind: "ok", text: "Thanks — your comment has been posted." });
      return;
    }

    const name = authorName.trim();
    const text = body.trim();
    if (name.length < 2 || name.length > 60) {
      setNotice({ kind: "error", text: "Please enter a name between 2 and 60 characters." });
      return;
    }
    if (text.length < 5 || text.length > 2000) {
      setNotice({ kind: "error", text: "Please write a comment between 5 and 2,000 characters." });
      return;
    }

    try {
      const last = Number(localStorage.getItem(COOLDOWN_KEY) ?? "0");
      const waitMs = COOLDOWN_MS - (Date.now() - last);
      if (waitMs > 0) {
        const secs = Math.ceil(waitMs / 1000);
        setNotice({ kind: "error", text: `Please wait ${secs} seconds before posting another comment.` });
        return;
      }
    } catch {
      // Ignore storage access errors in private browsing.
    }

    setSubmitting(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("blog_comments")
        .insert({
          post_slug: postSlug,
          parent_id: replyTo?.id ?? null,
          author_name: name,
          body: text,
          status: "published",
        })
        .select("id, post_slug, parent_id, author_name, body, created_at")
        .single();

      if (error) {
        setNotice({
          kind: "info",
          text: "Discussions are being enabled on this server — check back shortly or email hello@valu8.uk.",
        });
        return;
      }

      if (data) {
        setComments((prev) => [...prev, data as BlogComment]);
      }
      try {
        localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
      } catch {
        // Ignore storage errors.
      }
      setBody("");
      setReplyTo(null);
      setNotice({ kind: "ok", text: "Comment posted." });
    } catch {
      setNotice({
        kind: "info",
        text: "Could not reach discussions right now — please try again shortly or email hello@valu8.uk.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="discussions"
      aria-labelledby="discussions-heading"
      className="mt-14 pt-10 border-t border-border/70"
    >
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 id="discussions-heading" className="text-2xl font-semibold tracking-tight text-foreground">
            Discussions
          </h2>
        </div>
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {loading ? "Loading…" : `${comments.length} ${comments.length === 1 ? "comment" : "comments"}`}
        </span>
      </div>

      {/* Existing comments */}
      {!loading && roots.length === 0 ? (
        <div className="rounded-xl border border-border/60 bg-card/50 px-5 py-6 text-sm text-muted-foreground mb-8">
          No comments yet — start the discussion below. Share what you're seeing on UK forecourts, part-ex offers or private sales.
        </div>
      ) : (
        <ul className="space-y-4 mb-8">
          {roots.map((comment) => {
            const replies = repliesByParent.get(comment.id) ?? [];
            return (
              <li
                key={comment.id}
                className="rounded-xl border border-border/60 bg-card/60 p-5"
              >
                <div className="flex items-baseline justify-between gap-3 mb-2">
                  <span className="text-sm font-semibold text-foreground">{comment.author_name}</span>
                  <time className="text-xs text-muted-foreground" dateTime={comment.created_at}>
                    {formatCommentDate(comment.created_at)}
                  </time>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line">
                  {comment.body}
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTo(comment);
                      document.getElementById("discussion-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary transition-colors"
                  >
                    <CornerDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                    Reply
                  </button>
                </div>

                {replies.length > 0 && (
                  <ul className="mt-4 pl-4 border-l border-border/70 space-y-3">
                    {replies.map((reply) => (
                      <li key={reply.id} className="rounded-lg bg-background/60 p-4 border border-border/40">
                        <div className="flex items-baseline justify-between gap-3 mb-1.5">
                          <span className="text-sm font-medium text-foreground">{reply.author_name}</span>
                          <time className="text-xs text-muted-foreground" dateTime={reply.created_at}>
                            {formatCommentDate(reply.created_at)}
                          </time>
                        </div>
                        <p className="text-sm text-foreground/85 leading-relaxed whitespace-pre-line">
                          {reply.body}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Join the discussion form */}
      <form
        id="discussion-form"
        onSubmit={handleSubmit}
        className="rounded-2xl border border-border/70 bg-card/70 p-6 space-y-4"
        noValidate
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              {replyTo ? `Replying to ${replyTo.author_name}` : "Join the discussion"}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              No account or email needed. Keep it useful and respectful.
            </p>
          </div>
          {replyTo && (
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-xs font-medium text-primary hover:underline"
            >
              Cancel reply
            </button>
          )}
        </div>

        {/* Honeypot field — hidden from humans */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="comment-website">Website</label>
          <input
            id="comment-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="comment-author" className="block text-xs font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
            Your name
          </label>
          <input
            id="comment-author"
            type="text"
            required
            minLength={2}
            maxLength={60}
            placeholder="e.g. Alex M."
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            className="w-full rounded-lg border border-border bg-background/80 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/60"
          />
        </div>

        <div>
          <label htmlFor="comment-body" className="block text-xs font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
            Comment
          </label>
          <textarea
            id="comment-body"
            required
            rows={4}
            minLength={5}
            maxLength={2000}
            placeholder="Share your experience with UK prices, dealers, MOTs or this model..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-lg border border-border bg-background/80 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/60 resize-y"
          />
          <div className="flex justify-between text-[11px] text-muted-foreground mt-1">
            <span>5–2,000 characters</span>
            <span>{body.trim().length} / 2000</span>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className={
              notice.kind === "ok"
                ? "flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3.5 py-2.5 text-xs text-primary"
                : notice.kind === "error"
                  ? "rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
                  : "rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground"
            }
          >
            {notice.kind === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>{notice.text}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 pt-1">
          <span className="text-xs text-muted-foreground">
            Valu8 (valu8.uk) · Moderation enquiries: hello@valu8.uk
          </span>
          <Button type="submit" disabled={submitting} size="sm" className="gap-1.5">
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {submitting ? "Posting…" : replyTo ? "Post reply" : "Post comment"}
          </Button>
        </div>
      </form>
    </section>
  );
}
