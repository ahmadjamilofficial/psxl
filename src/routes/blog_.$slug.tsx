import blogImageFallback from "@/assets/hero-bg.jpg";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, Clock3, ExternalLink } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { getBlogPost, getBlogWordCount } from "@/lib/blog";

export const Route = createFileRoute("/blog_/$slug")({
  loader: ({params}) => { const post=getBlogPost(params.slug); if(!post) throw notFound(); return post; },
  head: ({loaderData}) => {
    if(!loaderData) return {meta:[{title:"Article not found | PSXL Journal"}]};
    const post=loaderData; const canonical="https://psxl.live/blog/"+post.slug;
    return {meta:[
      {title:post.seoTitle},{name:"description",content:post.metaDescription},{name:"keywords",content:post.keywords.join(", ")},
      {name:"author",content:post.author},{name:"robots",content:"index, follow, max-image-preview:large"},
      {property:"og:type",content:"article"},{property:"og:site_name",content:"PSXL Journal"},
      {property:"og:title",content:post.seoTitle},{property:"og:description",content:post.metaDescription},
      {property:"og:url",content:canonical},{property:"og:image",content:post.coverImage},{property:"og:image:alt",content:post.imageAlt},
      {property:"article:published_time",content:post.publishedAt},{property:"article:modified_time",content:post.updatedAt},
      {property:"article:section",content:post.category},{name:"twitter:card",content:"summary_large_image"},
      {name:"twitter:title",content:post.seoTitle},{name:"twitter:description",content:post.metaDescription},{name:"twitter:image",content:post.coverImage}
    ]};
  },
  component: BlogArticle,
});
function BlogArticle(){
  const post=Route.useLoaderData(); const canonical="https://psxl.live/blog/"+post.slug;
  const schema=[{"@context":"https://schema.org","@type":"BlogPosting",headline:post.title,description:post.metaDescription,image:[post.coverImage],datePublished:post.publishedAt,dateModified:post.updatedAt,inLanguage:"en",isAccessibleForFree:true,author:{"@type":"Organization",name:post.author,url:"https://psxl.live/editorial-policy"},publisher:{"@type":"Organization",name:"PSXL",logo:{"@type":"ImageObject",url:"https://psxl.live/favicon.png"}},mainEntityOfPage:{"@type":"WebPage","@id":canonical},articleSection:post.category,keywords:post.keywords.join(", "),wordCount:getBlogWordCount(post)},{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://psxl.live/"},{"@type":"ListItem","position":2,"name":"PSXL Journal","item":"https://psxl.live/blog"},{"@type":"ListItem","position":3,"name":post.title,"item":canonical}]}];
  return <PageShell eyebrow="PSXL Journal" title={post.title} sub={post.excerpt}><article className="mx-auto max-w-4xl">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema)}}/>
    <Link to="/blog" className="mb-7 inline-flex items-center gap-2 text-sm font-semibold" style={{color:"var(--ink-2)"}}><ArrowLeft size={16}/>Back to the journal</Link>
    <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs" style={{color:"var(--ink-3)"}}><span className="font-semibold uppercase tracking-wider" style={{color:"var(--color-accent)"}}>{post.category}</span><span>Published {new Date(post.publishedAt).toLocaleDateString("en",{dateStyle:"long"})}</span>{post.updatedAt !== post.publishedAt && <span>Updated {new Date(post.updatedAt).toLocaleDateString("en",{dateStyle:"long"})}</span>}<span className="inline-flex items-center gap-1.5"><Clock3 size={13}/>{post.readTimeMinutes} min read</span><span>By {post.author}</span></div>
    <figure className="mb-9 overflow-hidden rounded-2xl" style={{background:"var(--color-login-bg)"}}><img src={post.coverImage} alt={post.imageAlt} className="max-h-[520px] w-full object-cover" fetchPriority="high" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = blogImageFallback; }}/><figcaption className="px-4 py-2.5 text-[11px]" style={{color:"var(--ink-3)"}}>Editorial image · {post.imageCreditUrl ? <a href={post.imageCreditUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{post.imageCredit}</a> : post.imageCredit}{post.imageSourceUrl ? <> · <a href={post.imageSourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">View photo</a></> : null}</figcaption></figure>
    <div className="text-[15px] leading-8" style={{color:"var(--color-text)"}}><ReactMarkdown remarkPlugins={[remarkGfm]} components={{
      h2:({children})=><h2 className="mb-4 mt-12 text-2xl font-semibold tracking-tight">{children}</h2>,
      h3:({children})=><h3 className="mb-3 mt-8 text-xl font-semibold tracking-tight">{children}</h3>,
      p:({children})=><p className="mb-6 leading-8" style={{color:"var(--ink-2)"}}>{children}</p>,
      ul:({children})=><ul className="mb-7 list-disc space-y-2 pl-6" style={{color:"var(--ink-2)"}}>{children}</ul>,
      ol:({children})=><ol className="mb-7 list-decimal space-y-2 pl-6" style={{color:"var(--ink-2)"}}>{children}</ol>,
      blockquote:({children})=><blockquote className="my-8 border-l-2 pl-5 italic" style={{borderColor:"var(--color-accent)",color:"var(--ink-2)"}}>{children}</blockquote>,
      a:({href,children})=><a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4" style={{color:"var(--color-accent)"}}>{children}</a>,
      strong:({children})=><strong className="font-semibold" style={{color:"var(--color-text)"}}>{children}</strong>
    }}>{post.content}</ReactMarkdown></div>
    <section className="mt-12 rounded-2xl p-6 sm:p-8" style={{background:"var(--color-login-bg)",border:"1px solid var(--hairline)"}}><h2 className="text-lg font-semibold">Sources and further reading</h2><ul className="mt-4 space-y-3">{post.sources.map(source=><li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-2 text-sm leading-6" style={{color:"var(--color-accent)"}}><ExternalLink size={14} className="mt-1 shrink-0"/><span>{source.title} <span style={{color:"var(--ink-3)"}}>— {source.publisher}{source.publishedAt ? " · " + source.publishedAt : ""}</span></span></a></li>)}</ul></section>
    <p className="mt-6 text-xs leading-6" style={{color:"var(--ink-3)"}}>Editorial note: This article is for general information and education. It is not investment, tax or legal advice. Verify important facts with primary sources and qualified professionals before making decisions.</p>
  </article></PageShell>;
}
