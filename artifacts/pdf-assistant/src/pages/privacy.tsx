import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

const SECTIONS = [
  {
    title: "1. Information We Collect",
    content: `We collect information you provide directly to us, such as when you create an account (name, email address, password), upload files, or contact us for support. We also collect usage data automatically, including log data (IP address, browser type, pages visited) and cookies to maintain your session and preferences.`,
  },
  {
    title: "2. How We Use Your Information",
    content: `We use the information we collect to provide, maintain, and improve Noversa AI; process your PDF files and return results; authenticate you and keep your account secure; send you service-related communications; and respond to your support requests. We do not sell your personal information to third parties.`,
  },
  {
    title: "3. File Storage and Retention",
    content: `Files you upload are stored temporarily to complete your requested processing job. Processed output files are available for download for a limited period (up to 24 hours) before automatic deletion. We do not use your file contents to train AI models or share them with third parties.`,
  },
  {
    title: "4. Data Sharing",
    content: `We may share your information with trusted service providers who assist us in operating our platform (e.g., cloud hosting, analytics), subject to confidentiality agreements. We may also disclose information when required by law or to protect the rights and safety of our users and the public.`,
  },
  {
    title: "5. Cookies",
    content: `We use cookies to maintain your login session, store language and theme preferences, and analyze usage patterns to improve the service. You can manage cookie preferences through your browser settings. Disabling cookies may affect some functionality.`,
  },
  {
    title: "6. Security",
    content: `We implement industry-standard security measures including HTTPS encryption, secure session management, and access controls. No method of transmission over the internet is 100% secure; we cannot guarantee absolute security but take reasonable precautions to protect your data.`,
  },
  {
    title: "7. Your Rights",
    content: `You have the right to access, correct, or delete your personal data at any time by visiting your profile settings or contacting us at privacy@noversa.ai. You may also request a copy of the data we hold about you or withdraw consent where processing is based on consent.`,
  },
  {
    title: "8. Changes to This Policy",
    content: `We may update this Privacy Policy from time to time. We will notify you of significant changes by posting the new policy on this page and updating the effective date below. Continued use of the service after changes constitutes acceptance of the updated policy.`,
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors mb-12">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground/60">Effective date: January 1, 2026</p>
          <p className="text-muted-foreground mt-4 leading-relaxed">
            Your privacy matters to us. This policy explains what data we collect, how we use it, and the choices you have.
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
            Questions about this policy? Contact us at{" "}
            <a href="mailto:privacy@noversa.ai" className="text-primary hover:underline">privacy@noversa.ai</a>
          </p>
        </div>
      </div>
    </div>
  );
}
