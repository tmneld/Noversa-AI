import { Link } from "wouter";
import { ArrowLeft, Calendar, Clock } from "lucide-react";

const POSTS = [
  {
    slug: "introducing-noversa-ai",
    title: "Introducing Noversa AI — Chat Your Way Through PDFs",
    excerpt: "We built Noversa AI because we were tired of fighting clunky PDF menus. Here's the story behind the product and where we're headed.",
    date: "May 1, 2026",
    readTime: "4 min read",
    tag: "Product",
  },
  {
    slug: "10-pdf-tools-one-chat",
    title: "10 PDF Tools, One Conversation",
    excerpt: "From compression to page splitting, here's a walkthrough of every tool Noversa AI supports — and how to use them in plain language.",
    date: "April 18, 2026",
    readTime: "6 min read",
    tag: "Guide",
  },
  {
    slug: "ai-document-workflows",
    title: "How AI Is Changing Document Workflows in 2026",
    excerpt: "A look at how businesses are replacing traditional PDF software with conversational AI — and the productivity gains they're seeing.",
    date: "April 5, 2026",
    readTime: "5 min read",
    tag: "Insights",
  },
  {
    slug: "multilingual-pdf-processing",
    title: "Processing Documents in Arabic, French, and Spanish",
    excerpt: "Noversa AI now responds in your language. Here's how multilingual support works under the hood and why it matters.",
    date: "March 22, 2026",
    readTime: "3 min read",
    tag: "Feature",
  },
];

export default function BlogPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors mb-12">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">Blog</h1>
          <p className="text-lg text-muted-foreground">
            Product updates, guides, and insights from the Noversa AI team.
          </p>
        </div>

        <div className="space-y-6">
          {POSTS.map((post) => (
            <article
              key={post.slug}
              className="rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition-colors p-6 cursor-pointer"
            >
              <div className="flex items-center gap-3 mb-3">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/20 text-primary">
                  {post.tag}
                </span>
              </div>
              <h2 className="text-lg font-semibold text-white mb-2 leading-snug">{post.title}</h2>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">{post.excerpt}</p>
              <div className="flex items-center gap-4 text-xs text-muted-foreground/60">
                <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" />{post.date}</span>
                <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />{post.readTime}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
