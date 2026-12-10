import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const BLOG_DIR = path.join(ROOT, "content", "blog");
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;
const MODEL = process.env.OPENAI_MODEL || "gpt-5";
const SITE = "https://psxl.live";

if (!OPENAI_API_KEY) throw new Error("Missing OPENAI_API_KEY GitHub Actions secret.");
if (!UNSPLASH_ACCESS_KEY) throw new Error("Missing UNSPLASH_ACCESS_KEY GitHub Actions secret.");

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["posts"],
  properties: {
    posts: {
      type: "array",
      minItems: 2,
      maxItems: 2,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "excerpt", "category", "seoTitle", "metaDescription", "keywords", "content", "imageQuery", "imageAlt", "sources"],
        properties: {
          title: { type: "string" },
          excerpt: { type: "string" },
          category: { type: "string" },
          seoTitle: { type: "string" },
          metaDescription: { type: "string" },
          keywords: { type: "array", minItems: 5, maxItems: 9, items: { type: "string" } },
          content: { type: "string" },
          imageQuery: { type: "string" },
          imageAlt: { type: "string" },
          sources: {
            type: "array",
            minItems: 3,
            maxItems: 6,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["title", "url", "publisher", "publishedAt"],
              properties: {
                title: { type: "string" },
                url: { type: "string" },
                publisher: { type: "string" },
                publishedAt: { type: "string" }
              }
            }
          }
        }
      }
    }
  }
};

function wordCount(value) {
  return value.trim().split(/\\s+/).filter(Boolean).length;
}
function slugify(value) {
  return value.normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 72);
}
function escapeXml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}
function outputText(payload) {
  if (typeof payload.output_text === "string") return payload.output_text;
  return (payload.output || []).flatMap(item => item.content || [])
    .filter(item => item.type === "output_text" && item.text)
    .map(item => item.text).join("\n");
}
async function searchUnsplash(query) {
  const endpoint = new URL("https://api.unsplash.com/search/photos");
  endpoint.searchParams.set("query", query);
  endpoint.searchParams.set("per_page", "8");
  endpoint.searchParams.set("orientation", "landscape");
  endpoint.searchParams.set("content_filter", "high");
  const response = await fetch(endpoint, { headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` } });
  if (!response.ok) throw new Error(`Unsplash search failed: ${response.status} ${await response.text()}`);
  const data = await response.json();
  const photo = (data.results || []).find(item => item?.urls?.regular && item?.links?.html && item?.user?.name);
  if (!photo) throw new Error(`No suitable Unsplash image found for: ${query}`);
  const image = new URL(photo.urls.regular);
  image.searchParams.set("auto", "format");
  image.searchParams.set("fit", "crop");
  image.searchParams.set("w", "1600");
  image.searchParams.set("q", "85");
  return {
    coverImage: image.toString(),
    imageCredit: `Photo by ${photo.user.name} on Unsplash`,
    imageCreditUrl: photo.user.links?.html || photo.links.html,
    imageSourceUrl: photo.links.html,
    imageAlt: photo.alt_description || photo.description || query
  };
}
async function generate() {
  const today = new Date();
  const isoDate = today.toISOString().slice(0, 10);
  await fs.mkdir(BLOG_DIR, { recursive: true });
  const existingAtStart = await fs.readdir(BLOG_DIR);
  const todayFiles = existingAtStart.filter(name => name.endsWith(`-${isoDate}.json`));
  if (todayFiles.length >= 2) {
    console.log(`Two journal articles already exist for ${isoDate}; skipping duplicate run.`);
    return;
  }
  for (const partial of todayFiles) await fs.unlink(path.join(BLOG_DIR, partial));
  const instructions = `You are the senior editor of PSXL Journal, a rigorous publication covering global markets, financial technology, AI, enterprise software, data infrastructure and business. Research today's most important and genuinely trending stories using web search. Select exactly TWO distinct stories with strong current relevance and durable reader value. Prioritise developments from the last 24 hours; use primary sources (regulators, companies, research institutes, official releases) alongside reputable journalism. Do not choose two near-duplicates.

Write two original, publication-ready analytical articles, each 900-1,300 words excluding sources. Do not write thin news rewrites. Explain context, mechanics, business implications, risks, what readers should monitor and a balanced conclusion. Do not start the Markdown body with an H1 because the article template renders the page title as the single H1. Include 3-5 useful H2 sections, a practical checklist or framework where relevant, and 3-4 genuine FAQs. Use clear, specific headings and naturally integrated search phrases. Avoid keyword stuffing, fabricated statistics, invented quotations, false certainty, promotional claims and investment recommendations. If a claim cannot be verified, omit or qualify it. Never imply PSXL has proprietary data or expertise it does not have.

SEO requirements: title should be compelling and specific; seoTitle ideally 45-60 characters and no more than 65; metaDescription 135-160 characters; excerpt 1-2 sentences; 5-9 precise keywords; use the primary keyword naturally in the title, first 100 words and at least one heading. Content must be original, useful, fact-checked against the cited sources, and readable by humans. Include inline Markdown links to the most important sources. sources must list 3-6 actual URLs you opened or verified during research, with accurate publisher and publication date. Never invent URLs or sources. Return only JSON matching the schema.

Do not cover graphic violence, illegal activity instructions, or age-restricted products. Do not make the content a trading signal or a buy/sell recommendation.`;

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      tools: [{ type: "web_search_preview" }],
      input: `${instructions}\n\nToday's date is ${isoDate}. Research current stories now and return two complete articles.`,
      max_output_tokens: 12000,
      text: { format: { type: "json_schema", name: "psxl_daily_blog_posts", strict: true, schema } }
    })
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(`OpenAI Responses API failed: ${response.status} ${JSON.stringify(payload).slice(0, 1600)}`);
  const raw = outputText(payload);
  if (!raw) throw new Error("OpenAI returned no structured article content.");
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed.posts) || parsed.posts.length !== 2) throw new Error("Expected exactly two articles.");

  const existing = await fs.readdir(BLOG_DIR);
  const posts = [];
  const filesToWrite = [];
  const filenamesInBatch = new Set();
  for (const [index, draft] of parsed.posts.entries()) {
    const words = wordCount(draft.content || "");
    if (words < 800 || words > 1700) throw new Error(`Article ${index + 1} has ${words} words; expected 800-1,700.`);
    if ((draft.seoTitle || "").length > 65 || (draft.seoTitle || "").length < 30) throw new Error(`Article ${index + 1} has an invalid SEO title length.`);
    if ((draft.metaDescription || "").length < 125 || (draft.metaDescription || "").length > 165) throw new Error(`Article ${index + 1} has an invalid meta description length.`);
    if (!Array.isArray(draft.sources) || draft.sources.length < 3) throw new Error(`Article ${index + 1} needs at least three cited sources.`);
    for (const source of draft.sources) {
      const url = new URL(source.url);
      if (url.protocol !== "https:") throw new Error(`Non-HTTPS source URL: ${source.url}`);
    }
    const baseSlug = slugify(draft.title);
    const slug = `${baseSlug}-${isoDate}`;
    const filename = `${slug}.json`;
    if (existing.includes(filename) || filenamesInBatch.has(filename)) throw new Error(`Duplicate article filename: ${filename}`);
    filenamesInBatch.add(filename);
    const image = await searchUnsplash(draft.imageQuery);
    const now = new Date().toISOString();
    const post = {
      slug,
      title: draft.title,
      excerpt: draft.excerpt,
      category: draft.category,
      author: "PSXL Research Desk",
      publishedAt: now,
      updatedAt: now,
      readTimeMinutes: Math.max(4, Math.ceil(words / 220)),
      ...image,
      imageAlt: draft.imageAlt || image.imageAlt,
      seoTitle: draft.seoTitle,
      metaDescription: draft.metaDescription,
      keywords: draft.keywords,
      content: draft.content,
      sources: draft.sources
    };
    filesToWrite.push({ filename, post, words });
    posts.push(post);
  }
  for (const item of filesToWrite) {
    await fs.writeFile(path.join(BLOG_DIR, item.filename), JSON.stringify(item.post, null, 2) + "\n", "utf8");
    console.log(`Created ${item.filename} (${item.words} words)`);
  }
  await writeSitemap();
  console.log(`Generated ${posts.length} articles for ${isoDate}.`);
}
async function writeSitemap() {
  const files = (await fs.readdir(BLOG_DIR)).filter(name => name.endsWith(".json"));
  const entries = [];
  for (const file of files) {
    const post = JSON.parse(await fs.readFile(path.join(BLOG_DIR, file), "utf8"));
    if (!post.slug || !post.publishedAt) continue;
    entries.push({ url: `${SITE}/blog/${encodeURIComponent(post.slug)}`, lastmod: post.updatedAt || post.publishedAt });
  }
  let preservedUrls = [];
  try {
    const current = await fs.readFile(path.join(ROOT, "public", "sitemap.xml"), "utf8");
    preservedUrls = [...current.matchAll(/<loc>(https:\/\/psxl\.live[^<]*)<\/loc>/g)]
      .map(match => match[1].replace(SITE, ""))
      .filter(url => !url.startsWith("/blog/"));
  } catch {}
  const staticUrls = [...new Set(["/", "/blog", "/news", "/pricing", "/how-it-works", "/security", "/help", "/about", "/contact", "/tools/psx-capital-gains-tax-calculator", "/guides/nccpl-annual-cgt-certificate-reconciliation", ...preservedUrls])];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${staticUrls.map(url => `  <url><loc>${SITE}${escapeXml(url)}</loc></url>`).join("\n")}\n${entries.map(entry => `  <url><loc>${escapeXml(entry.url)}</loc><lastmod>${escapeXml(new Date(entry.lastmod).toISOString().slice(0,10))}</lastmod></url>`).join("\n")}\n</urlset>\n`;
  await fs.writeFile(path.join(ROOT, "public", "sitemap.xml"), xml, "utf8");
}

await generate();
