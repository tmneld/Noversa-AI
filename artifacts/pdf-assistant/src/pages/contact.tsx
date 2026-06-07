import { Link } from "wouter";
import { ArrowLeft, Mail, MessageCircle, Twitter } from "lucide-react";

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-2xl mx-auto px-6 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors mb-12">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">Contact Us</h1>
          <p className="text-lg text-muted-foreground">
            We're a small team and we actually read every message. Reach out and we'll get back to you within 24 hours.
          </p>
        </div>

        <div className="space-y-5 mb-12">
          {[
            {
              icon: Mail,
              title: "General Inquiries",
              detail: "hello@noversa.ai",
              href: "mailto:hello@noversa.ai",
              desc: "Questions, feedback, partnership ideas.",
            },
            {
              icon: MessageCircle,
              title: "Support",
              detail: "support@noversa.ai",
              href: "mailto:support@noversa.ai",
              desc: "Having trouble with a file or a tool? We're here.",
            },
            {
              icon: Twitter,
              title: "Twitter / X",
              detail: "@novai",
              href: "https://twitter.com",
              desc: "Fastest way to reach us for quick questions.",
            },
          ].map(({ icon: Icon, title, detail, href, desc }) => (
            <a
              key={title}
              href={href}
              target={href.startsWith("http") ? "_blank" : undefined}
              rel="noopener noreferrer"
              className="flex items-start gap-4 rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition-colors p-5"
            >
              <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-white font-semibold text-sm">{title}</p>
                <p className="text-primary text-sm">{detail}</p>
                <p className="text-muted-foreground text-xs mt-0.5">{desc}</p>
              </div>
            </a>
          ))}
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6">
          <h2 className="text-white font-semibold mb-4">Send a Message</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Name</label>
              <input
                type="text"
                placeholder="Your name"
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Email</label>
              <input
                type="email"
                placeholder="you@example.com"
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Message</label>
              <textarea
                placeholder="How can we help?"
                rows={4}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/50 resize-none"
              />
            </div>
            <button className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors">
              Send Message
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
