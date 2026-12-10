export type BlogSource = { title: string; url: string; publisher: string; publishedAt?: string };
export type BlogPost = {
  slug: string; title: string; excerpt: string; category: string; author: string;
  publishedAt: string; updatedAt: string; readTimeMinutes: number;
  coverImage: string; imageAlt: string; imageCredit: string; imageCreditUrl?: string; imageSourceUrl?: string;
  seoTitle: string; metaDescription: string; keywords: string[];
  content: string; sources: BlogSource[];
};
const modules = import.meta.glob<BlogPost>("../../content/blog/*.json", { eager: true, import: "default" });
export const blogPosts = Object.values(modules).sort((a,b) => new Date(b.publishedAt).getTime()-new Date(a.publishedAt).getTime());
export const getBlogPosts = () => blogPosts;
export const getBlogPost = (slug: string) => blogPosts.find(post => post.slug === slug);
export const getBlogWordCount = (post: BlogPost) => post.content.trim().split(/\s+/).filter(Boolean).length;
