/**
 * copy-screenshots.ts
 * Converts 28 PNG screenshots to JPEG and saves them with thesis-ready names.
 */
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..", "..");
const SRC  = path.join(ROOT, "attached_assets");
const DEST = path.join(ROOT, "scripts", "assets", "screenshots");

fs.mkdirSync(DEST, { recursive: true });

async function toJpeg(srcFile: string, destName: string): Promise<void> {
  const srcPath  = path.join(SRC, srcFile);
  const destPath = path.join(DEST, destName);
  if (!fs.existsSync(srcPath)) { console.warn(`  ⚠ MISSING: ${srcFile}`); return; }
  await sharp(srcPath).jpeg({ quality: 95 }).toFile(destPath);
  console.log(`  ✓ ${destName}`);
}

async function aliasOf(src: string, destAlias: string): Promise<void> {
  const s = path.join(DEST, src);
  const d = path.join(DEST, destAlias);
  if (!fs.existsSync(s)) { console.warn(`  ⚠ alias source missing: ${src}`); return; }
  await sharp(s).jpeg({ quality: 95 }).toFile(d);
  console.log(`  ✓ ${destAlias} (alias of ${src})`);
}

const MAP: [string, string][] = [
  // Batch A — PDF Assistant public pages
  ["Screenshot_from_2026-05-29_05-56-33_1780028347283.png", "chat-landing.jpg"],
  ["Screenshot_from_2026-05-29_05-56-44_1780028347283.png", "chat-pricing.jpg"],
  ["Screenshot_from_2026-05-29_05-57-07_1780028347284.png", "chat-login-wide.jpg"],
  ["Screenshot_from_2026-05-29_05-57-11_1780028347284.png", "chat-home.jpg"],
  // Batch B — PDF Assistant profile/settings tabs
  ["Screenshot_from_2026-05-29_05-57-21_1780028347284.png", "chat-profile.jpg"],
  ["Screenshot_from_2026-05-29_05-57-26_1780028347284.png", "chat-appearance.jpg"],
  ["Screenshot_from_2026-05-29_05-57-28_1780028347284.png", "chat-invoices.jpg"],
  ["Screenshot_from_2026-05-29_05-57-31_1780028347285.png", "chat-security.jpg"],
  // Batch C — PDF Assistant authenticated pages
  ["Screenshot_from_2026-05-29_05-57-54_1780028301502.png", "chat-history.jpg"],
  ["Screenshot_from_2026-05-29_05-57-59_1780028301503.png", "chat-analytics.jpg"],
  ["Screenshot_from_2026-05-29_05-58-06_1780028301503.png", "latex-home.jpg"],
  ["Screenshot_from_2026-05-29_05-58-20_1780028301503.png", "chat-tools.jpg"],
  ["Screenshot_from_2026-05-29_05-58-37_1780028301503.png", "latex-editor.jpg"],
  ["Screenshot_from_2026-05-29_05-58-57_1780028301504.png", "latex-collab.jpg"],
  ["Screenshot_from_2026-05-29_05-58-59_1780028301504.png", "latex-export.jpg"],
  ["Screenshot_from_2026-05-29_05-59-21_1780028301504.png", "latex-preview.jpg"],
  ["Screenshot_from_2026-05-29_05-59-36_1780028301504.png", "latex-settings.jpg"],
  // Batch D — CalmFlow
  ["Screenshot_from_2026-05-29_05-59-41_1780028301504.png", "calmflow-home.jpg"],
  ["Screenshot_from_2026-05-29_05-59-46_1780028301504.png", "calmflow-summary.jpg"],
  ["Screenshot_from_2026-05-29_06-00-00_1780028301504.png", "calmflow-decompose.jpg"],
  ["Screenshot_from_2026-05-29_06-00-10_1780028301504.png", "calmflow-pebble.jpg"],
  ["Screenshot_from_2026-05-29_06-00-12_1780028301504.png", "calmflow-timer.jpg"],
  // Batch E — Mobile
  ["Screenshot_from_2026-05-29_06-00-50_1780028301504.png", "mobile-home.jpg"],
  ["Screenshot_from_2026-05-29_06-00-52_1780028301505.png", "mobile-chat.jpg"],
  ["Screenshot_from_2026-05-29_06-00-58_1780028301505.png", "manual-step6.jpg"],
  // Batch F — Chat conversation flow
  ["Screenshot_from_2026-05-29_06-09-39_1780028301505.png", "chat-file-upload.jpg"],
  ["Screenshot_from_2026-05-29_06-09-42_1780028301505.png", "chat-options.jpg"],
  ["Screenshot_from_2026-05-29_06-09-56_1780028301505.png", "chat-conversation.jpg"],
];

const ALIASES: [string, string][] = [
  ["chat-landing.jpg",    "chat-hero-wide.jpg"],
  ["chat-landing.jpg",    "chat-fullpage.jpg"],
  ["chat-landing.jpg",    "chat-tablet.jpg"],
  ["chat-landing.jpg",    "chat-register-wide.jpg"],
  ["chat-login-wide.jpg", "chat-login-tablet.jpg"],
  ["calmflow-home.jpg",   "calmflow-widescreen.jpg"],
  ["calmflow-home.jpg",   "calmflow-register.jpg"],
  ["latex-home.jpg",      "latex-widescreen.jpg"],
  ["latex-home.jpg",      "latex-login-tablet.jpg"],
];

async function main() {
  console.log("Converting screenshots…");
  for (const [src, dest] of MAP)   await toJpeg(src, dest);
  console.log("\nCreating aliases…");
  for (const [src, al] of ALIASES) await aliasOf(src, al);
  console.log("\nDone — all screenshots in scripts/assets/screenshots/");
}

main().catch(e => { console.error(e); process.exit(1); });
