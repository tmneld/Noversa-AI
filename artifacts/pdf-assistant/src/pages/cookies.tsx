import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

const COOKIE_TYPES = [
  {
    name: "Essential Cookies",
    required: true,
    desc: "These cookies are necessary for the website to function and cannot be disabled. They are used for session management, authentication, and security.",
    examples: ["session_id", "csrf_token", "auth_cookie"],
  },
  {
    name: "Preference Cookies",
    required: false,
    desc: "These cookies remember your settings and preferences, such as your chosen language and theme (dark/light mode), so you don't have to set them again each visit.",
    examples: ["noversa-lang", "noversa-theme"],
  },
  {
    name: "Analytics Cookies",
    required: false,
    desc: "These cookies help us understand how visitors interact with Noversa AI by collecting anonymous usage data. This helps us improve the product and fix issues.",
    examples: ["_ga", "_gid", "analytics_session"],
  },
];

export default function CookiesPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors mb-12">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">Cookie Policy</h1>
          <p className="text-sm text-muted-foreground/60">Effective date: January 1, 2026</p>
          <p className="text-muted-foreground mt-4 leading-relaxed">
            This Cookie Policy explains what cookies are, which ones we use, and how you can control them.
          </p>
        </div>

        <div className="space-y-6">
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">What Are Cookies?</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Cookies are small text files stored on your device when you visit a website. They allow the site to remember 
              information about your visit, making your next visit easier and the site more useful to you.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-5">Cookies We Use</h2>
            <div className="space-y-5">
              {COOKIE_TYPES.map((ct) => (
                <div key={ct.name} className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-white font-semibold text-sm">{ct.name}</h3>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ct.required ? "bg-yellow-500/20 text-yellow-400" : "bg-white/10 text-muted-foreground"}`}>
                      {ct.required ? "Always Active" : "Optional"}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed mb-3">{ct.desc}</p>
                  <div className="flex flex-wrap gap-2">
                    {ct.examples.map((ex) => (
                      <code key={ex} className="text-xs bg-white/5 border border-white/10 rounded px-2 py-0.5 text-muted-foreground font-mono">{ex}</code>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">Managing Cookies</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You can control and delete cookies through your browser settings. Most browsers allow you to refuse cookies, 
              delete existing cookies, or alert you before a cookie is stored. Note that disabling essential cookies will 
              affect the functionality of Noversa AI, including your ability to stay logged in.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">Changes to This Policy</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We may update this Cookie Policy to reflect changes in technology or legal requirements. 
              We will notify you of material changes by updating the effective date at the top of this page.
            </p>
          </section>
        </div>

        <div className="mt-12 rounded-xl border border-white/10 bg-white/[0.02] p-5">
          <p className="text-sm text-muted-foreground">
            Questions about cookies? Contact us at{" "}
            <a href="mailto:privacy@noversa.ai" className="text-primary hover:underline">privacy@noversa.ai</a>
          </p>
        </div>
      </div>
    </div>
  );
}
