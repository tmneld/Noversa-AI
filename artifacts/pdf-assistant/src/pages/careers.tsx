import { Link } from "wouter";
import { ArrowLeft, MapPin, Briefcase } from "lucide-react";

const ROLES = [
  {
    title: "Full-Stack Engineer",
    team: "Engineering",
    location: "Remote",
    type: "Full-time",
    desc: "Build and scale our core PDF processing pipeline and AI chat infrastructure. Experience with Node.js, TypeScript, and React required.",
  },
  {
    title: "AI / ML Engineer",
    team: "AI",
    location: "Remote",
    type: "Full-time",
    desc: "Fine-tune language model integrations and improve intent detection for our document processing workflows. LLM API experience preferred.",
  },
  {
    title: "Product Designer",
    team: "Design",
    location: "Remote",
    type: "Full-time",
    desc: "Shape the future of how people interact with documents. You'll own the full design process from user research to polished UI.",
  },
  {
    title: "Customer Success Manager",
    team: "Operations",
    location: "Remote",
    type: "Full-time",
    desc: "Help our users get the most out of Noversa AI. You'll be the bridge between our product team and the people who rely on it every day.",
  },
];

export default function CareersPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors mb-12">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">Careers</h1>
          <p className="text-lg text-muted-foreground leading-relaxed">
            We're a small, ambitious team building AI tools that people actually love to use. 
            If that sounds like your kind of challenge, we'd love to meet you.
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6 mb-10">
          <h2 className="text-white font-semibold mb-2">Why Noversa AI?</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>🌍 Fully remote — work from anywhere</li>
            <li>🤝 Small team, big ownership — your work ships fast and matters</li>
            <li>🧠 Hard problems worth solving at the intersection of AI and productivity</li>
            <li>💸 Competitive salary + equity</li>
            <li>🏖️ Flexible time off — we trust you</li>
          </ul>
        </div>

        <h2 className="text-xl font-semibold text-white mb-6">Open Roles</h2>
        <div className="space-y-5">
          {ROLES.map((role) => (
            <div key={role.title} className="rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition-colors p-6">
              <div className="flex items-start justify-between gap-4 mb-2">
                <h3 className="text-white font-semibold">{role.title}</h3>
                <span className="shrink-0 text-xs font-medium px-2.5 py-1 rounded-full bg-primary/20 text-primary">{role.team}</span>
              </div>
              <div className="flex items-center gap-4 text-xs text-muted-foreground/60 mb-3">
                <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{role.location}</span>
                <span className="flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5" />{role.type}</span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">{role.desc}</p>
              <a
                href="mailto:careers@noversa.ai"
                className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
              >
                Apply → careers@noversa.ai
              </a>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.02] p-6 text-center">
          <p className="text-muted-foreground text-sm">Don't see a role that fits? Send your CV anyway.</p>
          <a href="mailto:careers@noversa.ai" className="text-sm font-medium text-primary hover:underline mt-1 block">
            careers@noversa.ai
          </a>
        </div>
      </div>
    </div>
  );
}
