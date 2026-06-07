import { Link } from "wouter";
import { ArrowLeft, CheckCircle } from "lucide-react";

const RIGHTS = [
  { title: "Right of Access", desc: "You can request a copy of the personal data we hold about you at any time." },
  { title: "Right to Rectification", desc: "You can ask us to correct inaccurate or incomplete personal data." },
  { title: "Right to Erasure", desc: "You can request that we delete your personal data ('right to be forgotten')." },
  { title: "Right to Restrict Processing", desc: "You can ask us to limit how we use your data in certain circumstances." },
  { title: "Right to Data Portability", desc: "You can request your data in a structured, commonly used format to transfer to another service." },
  { title: "Right to Object", desc: "You can object to our processing of your personal data for direct marketing or legitimate interests." },
  { title: "Rights Related to Automated Decisions", desc: "You have rights regarding decisions made solely by automated processing that significantly affect you." },
];

export default function GDPRPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors mb-12">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">GDPR Compliance</h1>
          <p className="text-sm text-muted-foreground/60">Last updated: January 1, 2026</p>
          <p className="text-muted-foreground mt-4 leading-relaxed">
            Noversa AI is committed to full compliance with the General Data Protection Regulation (GDPR). 
            This page explains how we respect the data rights of EU/EEA residents.
          </p>
        </div>

        <div className="space-y-8">
          <section>
            <h2 className="text-lg font-semibold text-white mb-3">Who Is the Data Controller?</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Noversa AI is the data controller for personal data collected through the platform. 
              For any data protection inquiries, you can reach our Data Protection Officer at{" "}
              <a href="mailto:dpo@noversa.ai" className="text-primary hover:underline">dpo@noversa.ai</a>.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">Lawful Basis for Processing</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We process your personal data based on: (a) contract performance — to provide the services you signed up for; 
              (b) legitimate interests — to improve and secure our platform; and (c) consent — for optional analytics 
              and marketing communications, which you may withdraw at any time.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-5">Your Rights Under GDPR</h2>
            <div className="space-y-4">
              {RIGHTS.map((right) => (
                <div key={right.title} className="flex gap-3">
                  <CheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-white">{right.title}</p>
                    <p className="text-sm text-muted-foreground">{right.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">International Data Transfers</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Where we transfer personal data outside the EU/EEA, we ensure appropriate safeguards are in place, 
              such as Standard Contractual Clauses approved by the European Commission.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">Data Retention</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We retain your personal data only as long as necessary to provide the service or comply with legal obligations. 
              Uploaded files are deleted within 24 hours of processing. Account data is retained until you request deletion.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">How to Exercise Your Rights</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              To exercise any of your GDPR rights, contact our DPO at{" "}
              <a href="mailto:dpo@noversa.ai" className="text-primary hover:underline">dpo@noversa.ai</a>. 
              We will respond to all requests within 30 days. You also have the right to lodge a complaint 
              with your local supervisory authority if you believe we have not handled your data appropriately.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
