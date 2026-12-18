import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Clock, TrendingDown, TrendingUp, BookOpen, Car } from "lucide-react";
import { Header, TestModeBanner } from "@/components/Layout";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { HomeLink, START_PATH } from "@/components/HomeLink";
import {
  BLOG_CATEGORIES,
  BLOG_INDEX_H1,
  BLOG_POSTS,
  CONDENSED_GUIDE_GROUPS,
  UK_MARKET_SNAPSHOT,
  type BlogCategory,
} from "@/data/blogPosts";
import { getRouteMeta } from "@/data/routeMeta";
import { useSeo } from "@/lib/seo";
import { cn } from "@/lib/utils";

type FilterValue = "All" | BlogCategory;

export default function BlogIndex() {
  useSeo(getRouteMeta("/blog"));
  const [activeCategory, setActiveCategory] = useState<FilterValue>("All");

  const filteredPosts = useMemo(() => {
    if (activeCategory === "All") return BLOG_POSTS;
    return BLOG_POSTS.filter((p) => p.category === activeCategory);
  }, [activeCategory]);

  const leadPost = useMemo(() => {
    if (activeCategory === "All" || activeCategory === "Market & Prices") {
      return filteredPosts.find((p) => p.featured) ?? filteredPosts[0];
    }
    return undefined;
  }, [activeCategory, filteredPosts]);

  const gridPosts = useMemo(
    () => (leadPost ? filteredPosts.filter((p) => p.slug !== leadPost.slug) : filteredPosts),
    [filteredPosts, leadPost],
  );

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <TestModeBanner />
      <Header />

      <main id="main" className="flex-1">
        {/* Hero */}
        <section className="relative border-b border-border/60 overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-80"
            style={{ background: "var(--gradient-hero)" }}
            aria-hidden="true"
          />
          <div className="container relative max-w-6xl py-12 md:py-16">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
              <div className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary mb-3">
                  Valu8 Journal · UK Automotive Briefing
                </p>
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-foreground leading-[1.08]">
                  {BLOG_INDEX_H1}
                </h1>
                <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl">
                  Monthly UK trade and retail price moves, days-to-sell data, EV residual shifts, rare &amp; classic insights, parts costs and practical guides for buying and selling used cars.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Button asChild size="lg" className="gap-2">
                  <HomeLink focusReg>
                    <Car className="h-4 w-4" aria-hidden="true" />
                    Get a full valuation report — £2.99
                  </HomeLink>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/check">Check an advert</Link>
                </Button>
                <HomeLink focusReg className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                  Or run a quick free estimate
                </HomeLink>
              </div>
            </div>

            {/* Live UK Market & Price News Snapshot */}
            <div className="mt-10 rounded-2xl border border-border/70 bg-card/80 backdrop-blur-sm p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border/60">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                  <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground">
                    UK Market &amp; Price News Snapshot
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground">
                  Updated {UK_MARKET_SNAPSHOT.updatedLabel} · Cap HPI, Autotrader, SMMT &amp; BoE
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-5 border-b border-border/60">
                {UK_MARKET_SNAPSHOT.headlineStats.map((stat) => (
                  <div key={stat.label} className="space-y-1">
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                    <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                      {stat.value}
                    </p>
                    <p className="text-xs text-muted-foreground/90">{stat.detail}</p>
                  </div>
                ))}
              </div>

              <div className="pt-4 grid gap-4 md:grid-cols-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-emerald-400 mr-1">
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Risers
                  </span>
                  {UK_MARKET_SNAPSHOT.moversUp.map((m) => (
                    <Link
                      key={m.name}
                      to={m.to}
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs text-foreground hover:border-emerald-400/50 transition-colors"
                    >
                      <span>{m.name}</span>
                      <span className="font-semibold text-emerald-400">{m.move}</span>
                    </Link>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-rose-400 mr-1">
                    <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                    Fallers
                  </span>
                  {UK_MARKET_SNAPSHOT.moversDown.map((m) =>
                    m.to ? (
                      <Link
                        key={m.name}
                        to={m.to}
                        className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-xs text-foreground hover:border-rose-400/50 transition-colors"
                      >
                        <span>{m.name}</span>
                        <span className="font-semibold text-rose-400">{m.move}</span>
                      </Link>
                    ) : (
                      <span
                        key={m.name}
                        className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-xs text-foreground"
                      >
                        <span>{m.name}</span>
                        <span className="font-semibold text-rose-400">{m.move}</span>
                      </span>
                    ),
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Category Filter + Articles */}
        <section className="container max-w-6xl py-10 md:py-14">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
              Latest UK car news &amp; briefings
            </h2>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter articles by topic">
              {(["All", ...BLOG_CATEGORIES] as FilterValue[]).map((cat) => {
                const count =
                  cat === "All"
                    ? BLOG_POSTS.length
                    : BLOG_POSTS.filter((p) => p.category === cat).length;
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCategory(cat)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors border",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border/70 bg-card/60 text-muted-foreground hover:text-foreground hover:border-border",
                    )}
                  >
                    {cat} <span className="opacity-70 ml-1">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Featured Lead Article */}
          {leadPost && (
            <article className="mb-10 group rounded-2xl border border-border/70 bg-card/70 overflow-hidden transition-colors hover:border-primary/40">
              <Link to={leadPost.path} className="grid lg:grid-cols-12">
                <div className="lg:col-span-7 relative aspect-[16/9] lg:aspect-auto bg-muted overflow-hidden">
                  <img
                    src={leadPost.image}
                    alt={leadPost.imageAlt}
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground mb-3">
                      <span className="rounded-full bg-primary/15 text-primary px-2.5 py-0.5 font-medium">
                        {leadPost.category}
                      </span>
                      <span>{leadPost.publishedLabel}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {leadPost.readingMinutes} min read
                      </span>
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground leading-snug group-hover:text-primary transition-colors">
                      {leadPost.title}
                    </h3>
                    <p className="mt-3 text-sm sm:text-base text-muted-foreground leading-relaxed">
                      {leadPost.excerpt}
                    </p>
                  </div>
                  <div className="mt-6 pt-5 border-t border-border/60 flex items-center justify-between text-sm font-medium text-primary">
                    <span>Read full UK market briefing</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </div>
                </div>
              </Link>
            </article>
          )}

          {/* Article Grid */}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {gridPosts.map((post) => (
              <article
                key={post.slug}
                className="group flex flex-col rounded-2xl border border-border/70 bg-card/60 overflow-hidden transition-colors hover:border-primary/40"
              >
                <Link to={post.path} className="flex flex-col flex-1">
                  <div className="aspect-[16/9] bg-muted overflow-hidden">
                    <img
                      src={post.image}
                      alt={post.imageAlt}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2.5">
                        <span className="font-medium text-primary">{post.category}</span>
                        <span>·</span>
                        <span>{post.publishedLabel}</span>
                        <span>·</span>
                        <span>{post.readingMinutes} min</span>
                      </div>
                      <h3 className="text-lg font-semibold tracking-tight text-foreground leading-snug group-hover:text-primary transition-colors">
                        {post.title}
                      </h3>
                      <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed line-clamp-3">
                        {post.excerpt}
                      </p>
                    </div>
                    <div className="mt-5 pt-4 border-t border-border/50 inline-flex items-center gap-1.5 text-xs font-medium text-foreground/85 group-hover:text-primary transition-colors">
                      <span>Read article</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </section>

        {/* Condensed Essential Guides Shelf (keeps all 11 /guides/* URLs live & integrated) */}
        <section className="border-t border-border/60 bg-card/30">
          <div className="container max-w-6xl py-12 md:py-16">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary mb-2">
                  Valu8 Reference Library
                </p>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                  Essential UK buying, selling &amp; valuation guides
                </h2>
                <p className="text-sm text-muted-foreground mt-2 max-w-2xl">
                  All 11 evergreen Valu8 guides condensed into one reference shelf — covering pricing tiers, part-exchange negotiation, MOT checks and EV values.
                </p>
              </div>
              <Link
                to="/guides"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                View all guides
              </Link>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {CONDENSED_GUIDE_GROUPS.map((group) => (
                <div
                  key={group.title}
                  className="rounded-2xl border border-border/60 bg-card/70 p-6"
                >
                  <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-4">
                    {group.title}
                  </h3>
                  <ul className="space-y-3.5">
                    {group.items.map((item) => (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          className="group block"
                        >
                          <span className="inline-flex items-center gap-1 text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                            {item.label}
                            <ArrowUpRight className="h-3.5 w-3.5 opacity-50 group-hover:opacity-100" aria-hidden="true" />
                          </span>
                          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                            {item.blurb}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="container max-w-6xl py-12 md:py-16">
          <div className="rounded-2xl border border-primary/25 bg-gradient-to-br from-card via-card to-primary/5 p-8 sm:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                Buying, selling or negotiating? See every price.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-muted-foreground leading-relaxed">
                The £2.99 Premium Report puts private-sale, dealer and part-exchange figures side by side, with the MOT and mileage history and figures to negotiate with. One-off payment, no subscription.
              </p>
              <p className="mt-2 text-xs text-muted-foreground">Not useful? Email us within 14 days for a full refund.</p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Button asChild size="lg">
                <Link to={START_PATH}>Full UK valuation report — £2.99</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/value">Browse model prices</Link>
              </Button>
              <HomeLink focusReg className="inline-flex min-h-[40px] items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Or run a quick free estimate
              </HomeLink>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
