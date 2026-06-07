import nodemailer from "nodemailer";
import { logger } from "../lib/logger.js";

function createTransport() {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

export interface InviteEmailOptions {
  to: string;
  inviterName: string;
  orgName: string;
  inviteUrl: string;
  expiresAt: Date;
}

export async function sendInviteEmail(opts: InviteEmailOptions): Promise<{ sent: boolean; error?: string }> {
  const transport = createTransport();

  if (!transport) {
    logger.warn("SMTP not configured (SMTP_HOST/SMTP_USER/SMTP_PASS missing) — invite email not sent");
    return { sent: false, error: "SMTP not configured" };
  }

  const from = process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "noreply@noversa.app";
  const expiryStr = opts.expiresAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  try {
    await transport.sendMail({
      from,
      to: opts.to,
      subject: `${opts.inviterName} invited you to join ${opts.orgName} on Noversa`,
      text: [
        `Hi,`,
        ``,
        `${opts.inviterName} has invited you to join the "${opts.orgName}" organization on Noversa.`,
        ``,
        `Accept your invitation here:`,
        opts.inviteUrl,
        ``,
        `This invitation expires on ${expiryStr}.`,
        ``,
        `If you did not expect this invitation, you can safely ignore this email.`,
      ].join("\n"),
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;background:#0f1117;color:#e5e7eb;border-radius:12px;">
          <h2 style="margin:0 0 8px;color:#ffffff;font-size:20px;">You've been invited!</h2>
          <p style="margin:0 0 24px;color:#9ca3af;font-size:14px;">
            <strong style="color:#e5e7eb;">${opts.inviterName}</strong> has invited you to join
            <strong style="color:#e5e7eb;">${opts.orgName}</strong> on Noversa.
          </p>
          <a href="${opts.inviteUrl}"
             style="display:inline-block;padding:12px 28px;background:#7c3aed;color:#ffffff;text-decoration:none;border-radius:8px;font-size:15px;font-weight:600;">
            Accept Invitation
          </a>
          <p style="margin:24px 0 0;color:#6b7280;font-size:12px;">
            This invitation expires on ${expiryStr}.<br>
            If you didn't expect this email, you can safely ignore it.
          </p>
        </div>
      `,
    });

    logger.info({ to: opts.to, org: opts.orgName }, "Invite email sent");
    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error({ err, to: opts.to }, "Failed to send invite email");
    return { sent: false, error: message };
  }
}
