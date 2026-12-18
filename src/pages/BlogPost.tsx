import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock, ExternalLink, Car } from "lucide-react";
import { Header, TestModeBanner } from "@/components/Layout";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { BlogDiscussions } from "@/components/BlogDiscussions";
import {
  BLOG_ARTICLE_JSONLD_ID,
  BLOG_POSTS,
  blogPostJsonLd,
  findBlogPost,
} from "@/data/blogPosts";
import { getRouteMeta } from "@/data/routeMeta";
import { useSeo } from "@/lib/seo";
import NotFound from "./NotFound";

/** Render inline markdown links [Label](/path) as React Router Links. */
function RichText({ text }: { text: string }) {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let idx = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
    const start = m.index ?? 0;
    if (start > last) nodes.push(text.slice(last, start));
    const label = m[1];
    const href = m[2];
    nodes.push(
      <Link key={idx++} to={href} className="text-primary underline-offset-4 hover:underline font-medium">
        {label}
      </Link>,
    );
    last = start + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <>{nodes}</>;
}

export default function BlogPost() {
  const { slug } = useParams<{ slug: string }>();
  const post = findBlogPost(slug);

  useSeo(post ? getRouteMeta(post.path) : null);

  useEffect(() => {
    if (!post) return;
    let el = document.getElementById(BLOG_ARTICLE_JSONLD_ID) as HTMLScriptElement | null;
    const created = !el;
    if (!el) {
      el = document.createElement("script");
      el.type = "application/ld+json";
      el.id = BLOG_ARTICLE_JSONLD_ID;
      document.head.appendChild(el);
    }
    el.textContent = blogPostJsonLd(post);
    return () => {
      if (created) el?.remove();
    };
  }, [post]);

  if (!post) return <NotFound />;

  const relatedPosts = BLOG_POSTS.filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <TestModeBanner />
      <Header />

      <main id="main" className="flex-1">
        <article className="container max-w-3xl py-10 md:py-14">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-6">
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Valu8 Blog
            </Link>
          </nav>

          {/* Header */}
          <header className="mb-8">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground mb-3">
              <span className="rounded-full bg-primary/15 text-primary px-3 py-0.5 font-medium">
                {post.category}
              </span>
              <time dateTime={post.publishedIso}>{post.publishedLabel}</time>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {post.readingMinutes} min read
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-[2.6rem] font-semibold tracking-tight text-foreground leading-[1.12]">
              {post.title}
            </h1>

            <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed">
              {post.excerpt}
            </p>
          </header>

          {/* Hero image */}
          <figure className="mb-9 overflow-hidden rounded-2xl border border-border/60 bg-muted">
            <img
              src={post.image}
              alt={post.imageAlt}
              loading="eager"
              decoding="async"
              className="w-full aspect-[16/9] object-cover"
            />
          </figure>

          {/* Key takeaways */}
          <div className="mb-10 rounded-2xl border border-border/70 border-l-2 border-l-primary bg-card/70 p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary mb-3">
              Key takeaways
            </p>
            <ul className="space-y-2.5 text-sm text-foreground/90 leading-relaxed">
              {post.keyTakeaways.map((point) => (
                <li key={point} className="flex gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Article sections */}
          <div className="space-y-10">
            {post.sections.map((section) => (
              <section key={section.h2} className="space-y-4">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                  {section.h2}
                </h2>

                {section.paragraphs.map((p, i) => (
                  <p key={i} className="text-base text-foreground/85 leading-[1.75]">
                    <RichText text={p} />
                  </p>
                ))}

                {section.bullets && (
                  <ul className="space-y-2.5 pl-1 pt-1">
                    {section.bullets.map((b, i) => (
                      <li key={i} className="flex gap-3 text-base text-foreground/85 leading-[1.7]">
                        <span className="mt-2.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
                        <span>
                          <RichText text={b} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {section.table && (
                  <div className="my-5 overflow-x-auto rounded-xl border border-border/70 bg-card/60">
                    <table className="w-full text-left text-sm border-collapse">
                      {section.table.caption && (
                        <caption className="px-4 py-3 text-left text-xs font-medium text-muted-foreground border-b border-border/60 bg-background/40">
                          {section.table.caption}
                        </caption>
                      )}
                      <thead>
                        <tr className="border-b border-border/70 bg-background/50">
                          {section.table.headers.map((h) => (
                            <th
                              key={h}
                              scope="col"
                              className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/50">
                        {section.table.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-muted/20 transition-colors">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={
                                  cIdx === 0
                                    ? "px-4 py-3 font-medium text-foreground whitespace-nowrap"
                                    : "px-4 py-3 text-foreground/85"
                                }
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {section.callout && (
                  <aside className="rounded-xl border border-primary/25 bg-primary/5 p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1.5">
                      {section.callout.label}
                    </p>
                    <p className="text-sm text-foreground/90 leading-relaxed">
                      {section.callout.text}
                    </p>
                  </aside>
                )}
              </section>
            ))}
          </div>

          {/* Sources */}
          {post.sources.length > 0 && (
            <section className="mt-10 pt-6 border-t border-border/60">
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground mb-3">
                Sources &amp; UK data references
              </h2>
              <ul className="space-y-1.5">
                {post.sources.map((src) => (
                  <li key={src.url}>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors"
                    >
                      <span>{src.label}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Valuation CTA */}
          <section className="mt-12 rounded-2xl border border-primary/25 bg-gradient-to-br from-card via-card to-primary/5 p-6 sm:p-8">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
              Know every price before you buy, sell or negotiate
            </h2>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              The £2.99 Premium Report shows private-sale, dealer and part-exchange figures side by side for any UK registration, with the MOT and mileage history and figures to negotiate with. One-off payment, no subscription.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">Not useful? Email us within 14 days for a full refund.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button asChild className="gap-2">
                <Link to="/">
                  <Car className="h-4 w-4" aria-hidden="true" />
                  Get a full valuation report — £2.99
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/check">Check an advert price</Link>
              </Button>
              <Link to="/valuation/new" className="inline-flex min-h-[40px] items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Or run a quick free estimate
              </Link>
            </div>
          </section>

          {/* Related model values & guides */}
          <section className="mt-10 grid gap-6 sm:grid-cols-2">
            <div className="rounded-xl border border-border/60 bg-card/50 p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Related UK car values
              </h2>
              <ul className="space-y-2">
                {post.relatedValueLinks.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="text-sm text-primary hover:underline">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Related Valu8 guides
              </h2>
              <ul className="space-y-2">
                {post.relatedGuideLinks.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="text-sm text-primary hover:underline">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Discussions */}
          <BlogDiscussions postSlug={post.slug} />

          {/* More from the Valu8 Blog */}
          <section className="mt-14 pt-10 border-t border-border/60">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold tracking-tight">More from the Valu8 Blog</h2>
              <Link to="/blog" className="text-sm font-medium text-primary hover:underline">
                All articles
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {relatedPosts.map((rp) => (
                <Link
                  key={rp.slug}
                  to={rp.path}
                  className="group rounded-xl border border-border/60 bg-card/50 p-4 hover:border-primary/40 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <p className="text-[11px] font-medium text-primary mb-1.5">{rp.category}</p>
                    <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors leading-snug">
                      {rp.title}
                    </h3>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground group-hover:text-primary">
                    Read <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </article>
      </main>

      <Footer />
    </div>
  );
}
