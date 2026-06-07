import { Link } from "wouter";
import { ArrowLeft, Zap, Users, Globe, Shield } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors mb-12">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">About Noversa AI</h1>
          <p className="text-lg text-muted-foreground leading-relaxed">
            We're building the smartest way to work with documents — through natural conversation.
          </p>
        </div>

        <div className="space-y-10 text-muted-foreground">
          <section>
            <h2 className="text-xl font-semibold text-white mb-3">Our Mission</h2>
            <p className="leading-relaxed">
              Noversa AI was founded in 2024 with a simple belief: working with PDFs shouldn't require learning software. 
              You should be able to say "compress this, merge those, protect it with a password" — and it just happens. 
              We combine the power of large language models with battle-tested PDF processing to make that a reality.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">What We Do</h2>
            <p className="leading-relaxed">
              Noversa AI is an AI-powered PDF assistant that understands natural language requests. 
              Upload your documents, tell us what you need in plain language — compress, merge, split, protect, watermark, 
              extract pages, and more — and we handle the rest. No menus. No manuals.
            </p>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-4">
            {[
              { icon: Zap, title: "10+ PDF Tools", desc: "From compression to annotation, all in one chat." },
              { icon: Users, title: "Built for Everyone", desc: "Students, professionals, and teams of any size." },
              { icon: Globe, title: "Multi-language", desc: "Chat in Arabic, English, French, or Spanish." },
              { icon: Shield, title: "Privacy First", desc: "Your files are processed securely and never stored longer than needed." },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
                <Icon className="w-5 h-5 text-primary mb-3" />
                <h3 className="text-white font-semibold mb-1">{title}</h3>
                <p className="text-sm">{desc}</p>
              </div>
            ))}
          </div>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">Our Team</h2>
            <p className="leading-relaxed">
              We're a small, passionate team of engineers and designers who believe that AI should do the heavy lifting 
              so you can focus on what matters. We're remote-first, multi-cultural, and obsessed with making document 
              workflows effortless.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
