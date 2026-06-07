import nodemailer from "nodemailer";
import { logger } from "./logger";

const isSmtpConfigured = !!process.env.SMTP_URL;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const transport = isSmtpConfigured
  ? nodemailer.createTransport(process.env.SMTP_URL as string)
  : nodemailer.createTransport({ jsonTransport: true } as any);

export async function sendMail(opts: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  try {
    const info = await transport.sendMail({
      from: process.env.EMAIL_FROM ?? "noreply@noversa.app",
      ...opts,
    });
    if (!isSmtpConfigured) {
      logger.info(
        { to: opts.to, subject: opts.subject },
        "Email logged (no SMTP configured — set SMTP_URL to send real emails)"
      );
    } else {
      logger.info({ messageId: (info as any).messageId, to: opts.to }, "Email sent");
    }
  } catch (err) {
    logger.error({ err, to: opts.to, subject: opts.subject }, "Failed to send email");
  }
}

export function buildDigestHtml(opts: {
  userName: string;
  fileCount: number;
  storageBytesUsed: number;
  jobsCompleted: number;
  jobsFailed: number;
  topTool: string | null;
}): string {
  const fmt = (n: number) => {
    if (n < 1024) return `${n} B`;
    if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
    return `${(n / 1024 ** 3).toFixed(2)} GB`;
  };
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Your Weekly Noversa Digest</title></head>
<body style="font-family:sans-serif;background:#0f0f14;color:#e2e8f0;padding:32px;max-width:560px;margin:0 auto;">
  <div style="text-align:center;margin-bottom:28px;">
    <h1 style="font-size:22px;color:#a78bfa;margin:0;">Your Weekly Digest</h1>
    <p style="color:#64748b;font-size:13px;margin-top:6px;">Week ending ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>
  </div>
  <div style="background:#1e1e2e;border-radius:12px;padding:20px;margin-bottom:16px;">
    <p style="margin:0 0 4px;font-size:13px;color:#94a3b8;">Hi ${opts.userName},</p>
    <p style="margin:0;font-size:14px;">Here's a summary of your Noversa activity this week.</p>
  </div>
  <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
    <tr>
      <td style="padding:10px;background:#1e1e2e;border-radius:8px;text-align:center;width:25%;">
        <p style="margin:0;font-size:22px;font-weight:bold;color:#38bdf8;">${opts.fileCount}</p>
        <p style="margin:4px 0 0;font-size:11px;color:#64748b;">Files Stored</p>
      </td>
      <td style="width:8px;"></td>
      <td style="padding:10px;background:#1e1e2e;border-radius:8px;text-align:center;width:25%;">
        <p style="margin:0;font-size:22px;font-weight:bold;color:#4ade80;">${opts.jobsCompleted}</p>
        <p style="margin:4px 0 0;font-size:11px;color:#64748b;">Jobs Done</p>
      </td>
      <td style="width:8px;"></td>
      <td style="padding:10px;background:#1e1e2e;border-radius:8px;text-align:center;width:25%;">
        <p style="margin:0;font-size:22px;font-weight:bold;color:#f87171;">${opts.jobsFailed}</p>
        <p style="margin:4px 0 0;font-size:11px;color:#64748b;">Failed</p>
      </td>
      <td style="width:8px;"></td>
      <td style="padding:10px;background:#1e1e2e;border-radius:8px;text-align:center;width:25%;">
        <p style="margin:0;font-size:13px;font-weight:bold;color:#a78bfa;">${fmt(opts.storageBytesUsed)}</p>
        <p style="margin:4px 0 0;font-size:11px;color:#64748b;">Storage</p>
      </td>
    </tr>
  </table>
  ${opts.topTool ? `<div style="background:#1e1e2e;border-radius:12px;padding:16px;margin-bottom:16px;"><p style="margin:0;font-size:13px;color:#94a3b8;">Top tool this week: <strong style="color:#a78bfa;">${opts.topTool}</strong></p></div>` : ""}
  <p style="text-align:center;font-size:11px;color:#334155;margin-top:24px;">You're receiving this because you opted in to weekly digests. <br>You can turn this off in your <a href="https://noversa.app/profile" style="color:#a78bfa;">profile settings</a>.</p>
</body>
</html>`;
}

export function buildAlertHtml(opts: {
  adminName: string;
  orgName: string;
  alerts: Array<{ message: string; severity: string; createdAt: Date }>;
}): string {
  const rows = opts.alerts
    .map(
      (a) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #1e293b;font-size:13px;color:${a.severity === "critical" ? "#f87171" : "#fbbf24"};">${a.severity.toUpperCase()}</td><td style="padding:8px 12px;border-bottom:1px solid #1e293b;font-size:13px;color:#e2e8f0;">${a.message}</td><td style="padding:8px 12px;border-bottom:1px solid #1e293b;font-size:12px;color:#64748b;">${a.createdAt.toLocaleString()}</td></tr>`
    )
    .join("");
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Noversa Alert Notification</title></head>
<body style="font-family:sans-serif;background:#0f0f14;color:#e2e8f0;padding:32px;max-width:560px;margin:0 auto;">
  <h2 style="color:#f87171;margin:0 0 8px;">⚠ Alert${opts.alerts.length > 1 ? "s" : ""} for ${opts.orgName}</h2>
  <p style="color:#94a3b8;font-size:13px;margin:0 0 20px;">Hi ${opts.adminName}, the following issue${opts.alerts.length > 1 ? "s" : ""} w${opts.alerts.length > 1 ? "ere" : "as"} detected:</p>
  <table style="width:100%;border-collapse:collapse;background:#1e1e2e;border-radius:12px;overflow:hidden;">
    <thead><tr style="background:#0f172a;">
      <th style="padding:8px 12px;text-align:left;font-size:11px;color:#64748b;font-weight:600;">SEVERITY</th>
      <th style="padding:8px 12px;text-align:left;font-size:11px;color:#64748b;font-weight:600;">MESSAGE</th>
      <th style="padding:8px 12px;text-align:left;font-size:11px;color:#64748b;font-weight:600;">TIME</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <p style="text-align:center;font-size:11px;color:#334155;margin-top:24px;">You can manage alerts in <a href="https://noversa.app/dashboard" style="color:#a78bfa;">Organization Settings</a>.</p>
</body>
</html>`;
}
