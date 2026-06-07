import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

const SECTIONS = [
  {
    title: "1. Acceptance of Terms",
    content: `By accessing or using Noversa AI, you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree to these terms, please do not use the service. We may update these terms at any time, and continued use of the service constitutes acceptance.`,
  },
  {
    title: "2. Use of Service",
    content: `You may use Noversa AI only for lawful purposes and in accordance with these Terms. You agree not to use the service to process files you don't have the right to use, to upload malicious content, to attempt to reverse-engineer or circumvent security measures, or to violate any applicable laws or regulations.`,
  },
  {
    title: "3. User Accounts",
    content: `You are responsible for maintaining the confidentiality of your account credentials and for all activity that occurs under your account. Notify us immediately at support@noversa.ai if you suspect unauthorized access. We reserve the right to suspend or terminate accounts that violate these Terms.`,
  },
  {
    title: "4. Intellectual Property",
    content: `The Noversa AI platform, including its design, software, and content, is owned by Noversa AI and protected by intellectual property laws. You retain ownership of all files you upload. By using the service, you grant us a limited license to process your files solely to provide the requested services.`,
  },
  {
    title: "5. Disclaimer of Warranties",
    content: `Noversa AI is provided "as is" without warranties of any kind, express or implied. We do not warrant that the service will be uninterrupted, error-free, or that results will meet your specific requirements. Use the service at your own risk.`,
  },
  {
    title: "6. Limitation of Liability",
    content: `To the maximum extent permitted by law, Noversa AI shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of or inability to use the service, including loss of data or profits.`,
  },
  {
    title: "7. Termination",
    content: `We may suspend or terminate your access to Noversa AI at any time, with or without cause or notice, including if we believe you have violated these Terms. Upon termination, your right to use the service ceases immediately.`,
  },
  {
    title: "8. Governing Law",
    content: `These Terms are governed by and construed in accordance with applicable laws. Any disputes arising under these Terms shall be subject to the exclusive jurisdiction of the competent courts in the applicable jurisdiction.`,
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors mb-12">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">Terms of Service</h1>
          <p className="text-sm text-muted-foreground/60">Effective date: January 1, 2026</p>
          <p className="text-muted-foreground mt-4 leading-relaxed">
            Please read these terms carefully before using Noversa AI. They govern your use of the service.
          </p>
        </div>

        <div className="space-y-8">
          {SECTIONS.map((s) => (
            <section key={s.title}>
              <h2 className="text-lg font-semibold text-white mb-3">{s.title}</h2>
              <p className="text-muted-foreground text-sm leading-relaxed">{s.content}</p>
            </section>
          ))}
        </div>

        <div className="mt-12 rounded-xl border border-white/10 bg-white/[0.02] p-5">
          <p className="text-sm text-muted-foreground">
            Questions about these terms? Contact us at{" "}
            <a href="mailto:legal@noversa.ai" className="text-primary hover:underline">legal@noversa.ai</a>
          </p>
        </div>
      </div>
    </div>
  );
}
