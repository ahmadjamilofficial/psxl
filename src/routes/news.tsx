import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowUpRight, BookOpen, Clock3, Search } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { getBlogPosts } from "@/lib/blog";

export const Route = createFileRoute("/news")({
  loader: () => getBlogPosts(),
  head: () => ({
    meta: [
      { title: "PSXL Journal | Market News, Finance, AI & Technology" },
      {
        name: "description",
        content:
          "Read the latest PSXL Journal articles: researched analysis of global markets, Pakistan's economy, financial technology, AI and business trends.",
      },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "PSXL Journal" },
      { property: "og:title", content: "PSXL Journal | Research and analysis" },
      {
        property: "og:description",
        content: "Evidence-led perspectives on markets, finance, AI and technology.",
      },
      { property: "og:url", content: "https://psxl.live/news" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://psxl.live/news" }],
  }),
  component: News,
});

function News() {
  const posts = Route.useLoaderData();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(posts.map((post) => post.category))).sort()],
    [posts],
  );
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return posts.filter(
      (post) =>
        (category === "All" || post.category === category) &&
        (!term ||
          [post.title, post.excerpt, post.category, ...post.keywords]
            .join(" ")
            .toLowerCase()
            .includes(term)),
    );
  }, [posts, query, category]);
  const featured = filtered[0];

  return (
    <PageShell
      eyebrow="PSXL Journal"
      title="News, ideas and analysis for a changing market."
      sub="Research-led coverage of financial markets, business, AI and the technology reshaping how capital moves. Every story is built to be read, checked and explored."
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <label
            className="flex min-h-12 w-full items-center gap-3 rounded-xl px-4 lg:max-w-md"
            style={{ background: "var(--color-login-bg)", border: "1px solid var(--hairline)" }}
          >
            <Search size={17} style={{ color: "var(--ink-3)" }} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search articles, topics and keywords"
              aria-label="Search articles"
              className="w-full bg-transparent text-sm outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-2" aria-label="Filter articles by category">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
                className="rounded-full px-3.5 py-2 text-xs font-semibold transition-colors"
                style={
                  category === item
                    ? { background: "var(--color-accent)", color: "var(--accent-fg)" }
                    : { background: "var(--color-login-bg)", color: "var(--ink-2)" }
                }
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {featured ? (
          <Link
            to="/blog/$slug"
            params={{ slug: featured.slug }}
            className="group mb-10 grid overflow-hidden rounded-2xl md:grid-cols-[1.1fr_.9fr]"
            style={{ background: "var(--color-login-bg)", border: "1px solid var(--hairline)" }}
          >
            <div className="relative min-h-64 overflow-hidden md:min-h-[390px]">
              <img
                src={featured.coverImage}
                alt={featured.imageAlt}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]"
                fetchPriority="high"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
              <span className="absolute bottom-5 left-5 rounded-full border border-white/30 bg-black/35 px-3 py-1.5 text-[11px] font-semibold text-white">
                {featured.category}
              </span>
            </div>
            <div className="flex flex-col justify-center p-6 sm:p-9 lg:p-12">
              <p
                className="text-[10px] font-semibold uppercase tracking-[.2em]"
                style={{ color: "var(--color-accent)" }}
              >
                Latest analysis
              </p>
              <h2 className="mt-4 text-2xl font-semibold leading-tight tracking-[-.035em] sm:text-3xl">
                {featured.title}
              </h2>
              <p className="mt-4 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
                {featured.excerpt}
              </p>
              <div
                className="mt-7 flex flex-wrap items-center gap-4 text-xs"
                style={{ color: "var(--ink-3)" }}
              >
                <span>
                  {new Date(featured.publishedAt).toLocaleDateString("en", { dateStyle: "medium" })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 size={13} />
                  {featured.readTimeMinutes} min read
                </span>
                <span
                  className="ml-auto inline-flex items-center gap-1 font-semibold"
                  style={{ color: "var(--color-accent)" }}
                >
                  Read article <ArrowUpRight size={15} />
                </span>
              </div>
            </div>
          </Link>
        ) : null}

        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Latest stories</h2>
          <span className="text-xs" style={{ color: "var(--ink-3)" }}>
            {filtered.length} {filtered.length === 1 ? "article" : "articles"}
          </span>
        </div>

        {filtered.length > (featured ? 1 : 0) ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(featured ? 1 : 0).map((post) => (
              <Link
                key={post.slug}
                to="/blog/$slug"
                params={{ slug: post.slug }}
                className="group overflow-hidden rounded-2xl transition-transform hover:-translate-y-1"
                style={{ background: "var(--surface)", border: "1px solid var(--hairline)" }}
              >
                <div className="aspect-[16/10] overflow-hidden">
                  <img
                    src={post.coverImage}
                    alt={post.imageAlt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="p-5">
                  <div
                    className="flex items-center justify-between gap-3 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: "var(--color-accent)" }}
                  >
                    <span>{post.category}</span>
                    <span
                      className="font-normal normal-case tracking-normal"
                      style={{ color: "var(--ink-3)" }}
                    >
                      {post.readTimeMinutes} min read
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-semibold leading-snug">{post.title}</h3>
                  <p className="mt-3 line-clamp-3 text-sm leading-6" style={{ color: "var(--ink-2)" }}>
                    {post.excerpt}
                  </p>
                  <div
                    className="mt-5 flex items-center justify-between border-t pt-4 text-xs"
                    style={{ borderColor: "var(--hairline)", color: "var(--ink-3)" }}
                  >
                    <span>
                      {new Date(post.publishedAt).toLocaleDateString("en", { dateStyle: "medium" })}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 font-semibold"
                      style={{ color: "var(--color-text)" }}
                    >
                      Read article <ArrowUpRight size={14} />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : !featured ? (
          <div
            className="rounded-2xl border p-12 text-center"
            style={{ borderColor: "var(--hairline)" }}
          >
            <BookOpen size={28} className="mx-auto" style={{ color: "var(--ink-3)" }} />
            <h2 className="mt-4 text-lg font-semibold">No matching articles</h2>
            <p className="mt-2 text-sm" style={{ color: "var(--ink-2)" }}>
              Try another search or category.
            </p>
          </div>
        ) : null}
        <div
          className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6"
          style={{ background: "var(--color-login-bg)", border: "1px solid var(--hairline)" }}
        >
          <div>
            <p className="text-sm font-semibold">Explore the full PSXL Journal</p>
            <p className="mt-1 text-sm" style={{ color: "var(--ink-2)" }}>
              Browse every published article and research note.
            </p>
          </div>
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold"
            style={{ background: "var(--color-accent)", color: "var(--accent-fg)" }}
          >
            Open journal <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
