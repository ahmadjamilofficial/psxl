import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const directory = join(process.cwd(), "content/blog");
const files = (await readdir(directory)).filter((file) => file.endsWith(".json"));
const seenSlugs = new Set();
const seenBodies = new Map();
const seenImages = new Map();
const warnings = [];
let totalWords = 0;

const wordCount = (value) => String(value ?? "").trim().split(/\s+/).filter(Boolean).length;

for (const file of files) {
  let post;
  try {
    post = JSON.parse(await readFile(join(directory, file), "utf8"));
  } catch (error) {
    throw new Error(`Cannot parse ${file}: ${error.message}`);
  }

  for (const field of ["slug", "title", "excerpt", "publishedAt", "updatedAt", "author", "content"]) {
    if (typeof post[field] !== "string" || !post[field].trim()) {
      throw new Error(`${file}: required field "${field}" is missing.`);
    }
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug)) {
    throw new Error(`${file}: slug must be lowercase kebab-case.`);
  }
  if (seenSlugs.has(post.slug)) throw new Error(`Duplicate article slug: ${post.slug}`);
  seenSlugs.add(post.slug);

  for (const field of ["publishedAt", "updatedAt"]) {
    if (!Number.isFinite(Date.parse(post[field]))) {
      throw new Error(file + ": invalid " + field + " date.");
    }
  }
  // Date-only values represent a calendar day, not midnight UTC. Compare calendar
  // dates whenever either field is date-only to avoid timezone-offset false positives.
  const dateOnly = (value) => /^\\d{4}-\\d{2}-\\d{2}$/.test(value);
  const earlier = dateOnly(post.updatedAt) || dateOnly(post.publishedAt)
    ? post.updatedAt.slice(0, 10) < post.publishedAt.slice(0, 10)
    : Date.parse(post.updatedAt) < Date.parse(post.publishedAt);
  if (earlier) {
    throw new Error(file + ": updatedAt cannot be earlier than publishedAt.");
  }

  const words = wordCount(post.content);
  totalWords += words;
  if (words < 400) warnings.push(`${file}: short article (${words} words); review whether it answers the reader's question fully.`);
  if (!Array.isArray(post.sources) || post.sources.length === 0) {
    warnings.push(`${file}: no source list; add primary references or explain the editorial basis.`);
  } else {
    const seenSourceUrls = new Set();
    for (const source of post.sources) {
      if (!source.title || !source.publisher || !source.url) {
        warnings.push(`${file}: source entry is missing a title, publisher or URL.`);
        continue;
      }
      if (source.publishedAt && !Number.isFinite(Date.parse(source.publishedAt))) {
        warnings.push(file + ": source has an invalid publication date: " + source.title);
      }
      if (seenSourceUrls.has(source.url)) {
        warnings.push(file + ": the same source URL appears more than once in this article.");
      } else {
        seenSourceUrls.add(source.url);
      }
      try {
        const url = new URL(source.url);
        if (url.protocol !== "https:") warnings.push(`${file}: non-HTTPS source URL: ${source.url}`);
      } catch {
        warnings.push(`${file}: invalid source URL: ${source.url}`);
      }
    }
  }

  if (!post.coverImage || !post.imageAlt || !post.imageCredit) {
    warnings.push(`${file}: review cover image, descriptive alt text and image attribution.`);
  }
  if (post.coverImage) {
    const imageKey = post.coverImage.split("?")[0];
    if (seenImages.has(imageKey)) {
      warnings.push(`${file}: cover image is also used by ${seenImages.get(imageKey)}; use a topic-relevant image where possible.`);
    } else {
      seenImages.set(imageKey, file);
    }
  }
  if (/unsplash contributor|stock photo|placeholder|image credit pending/i.test(post.imageCredit ?? "")) {
    warnings.push(`${file}: image credit looks generic or unfinished; verify the actual asset and attribution.`);
  }
  if (!post.seoTitle || !post.metaDescription) {
    warnings.push(`${file}: missing SEO title or meta description.`);
  }
  if (post.metaDescription && (post.metaDescription.length < 70 || post.metaDescription.length > 180)) {
    warnings.push(`${file}: meta description is ${post.metaDescription.length} characters; review clarity and truncation.`);
  }

  const normalized = post.content.toLowerCase().replace(/\s+/g, " ").trim();
  const digest = createHash("sha256").update(normalized).digest("hex");
  if (seenBodies.has(digest)) {
    throw new Error(`Duplicate article body: ${file} duplicates ${seenBodies.get(digest)}.`);
  }
  seenBodies.set(digest, file);
}

console.log(`Publisher content audit: ${files.length} articles, ${totalWords.toLocaleString("en-US")} body words.`);
if (warnings.length) {
  console.warn(`Review warnings (${warnings.length}); these are editorial checks, not Google's approval criteria:`);
  for (const warning of warnings) console.warn(`- ${warning}`);
} else {
  console.log("No automated editorial metadata warnings found.");
}
