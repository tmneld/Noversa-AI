import sharp from "sharp";
import { copyFileSync, mkdirSync } from "fs";
import { join } from "path";

const SRC = "/home/runner/workspace/attached_assets";
const DST = "/home/runner/workspace/scripts/assets/screenshots";
mkdirSync(DST, { recursive: true });

const map: Array<[string, string[]]> = [
  ["Screenshot_from_2026-05-29_05-56-33_1780028347283.png", ["chat-landing.jpg","chat-hero-wide.jpg","chat-fullpage.jpg","chat-tablet.jpg"]],
  ["Screenshot_from_2026-05-29_05-56-44_1780028347283.png", ["chat-pricing.jpg"]],
  ["Screenshot_from_2026-05-29_05-57-07_1780028347284.png", ["chat-login-wide.jpg","chat-login-tablet.jpg"]],
  ["Screenshot_from_2026-05-29_05-57-11_1780028347284.png", ["chat-home.jpg"]],
  ["Screenshot_from_2026-05-29_05-57-21_1780028347284.png", ["chat-profile.jpg"]],
  ["Screenshot_from_2026-05-29_05-57-26_1780028347284.png", ["chat-appearance.jpg"]],
  ["Screenshot_from_2026-05-29_05-57-28_1780028347284.png", ["chat-invoices.jpg"]],
  ["Screenshot_from_2026-05-29_05-57-31_1780028347285.png", ["chat-security.jpg"]],
  ["Screenshot_from_2026-05-29_05-57-54_1780028301502.png", ["chat-history.jpg"]],
  ["Screenshot_from_2026-05-29_05-57-59_1780028301503.png", ["chat-analytics.jpg"]],
  ["Screenshot_from_2026-05-29_05-58-20_1780028301503.png", ["chat-tools.jpg"]],
  ["Screenshot_from_2026-05-29_06-09-39_1780028301505.png", ["chat-file-upload.jpg"]],
  ["Screenshot_from_2026-05-29_06-09-42_1780028301505.png", ["chat-options.jpg"]],
  ["Screenshot_from_2026-05-29_06-09-56_1780028301505.png", ["chat-conversation.jpg"]],
  ["Screenshot_from_2026-05-29_05-58-06_1780028301503.png", ["latex-home.jpg","latex-widescreen.jpg"]],
  ["Screenshot_from_2026-05-29_05-58-37_1780028301503.png", ["latex-editor.jpg"]],
  ["Screenshot_from_2026-05-29_05-58-57_1780028301504.png", ["latex-collab.jpg"]],
  ["Screenshot_from_2026-05-29_05-58-59_1780028301504.png", ["latex-export.jpg"]],
  ["Screenshot_from_2026-05-29_05-59-21_1780028301504.png", ["latex-preview.jpg"]],
  ["Screenshot_from_2026-05-29_05-59-36_1780028301504.png", ["latex-settings.jpg"]],
  ["Screenshot_from_2026-05-29_05-59-41_1780028301504.png", ["calmflow-home.jpg","calmflow-widescreen.jpg","calmflow-register.jpg"]],
  ["Screenshot_from_2026-05-29_05-59-46_1780028301504.png", ["calmflow-summary.jpg"]],
  ["Screenshot_from_2026-05-29_06-00-00_1780028301504.png", ["calmflow-decompose.jpg"]],
  ["Screenshot_from_2026-05-29_06-00-10_1780028301504.png", ["calmflow-pebble.jpg"]],
  ["Screenshot_from_2026-05-29_06-00-12_1780028301504.png", ["calmflow-timer.jpg"]],
  ["Screenshot_from_2026-05-29_06-00-50_1780028301504.png", ["mobile-home.jpg"]],
  ["Screenshot_from_2026-05-29_06-00-52_1780028301505.png", ["mobile-chat.jpg"]],
  ["Screenshot_from_2026-05-29_06-00-58_1780028301505.png", ["manual-step6.jpg"]],
];

let ok = 0, fail = 0;
for (const [src, dsts] of map) {
  const srcPath = join(SRC, src);
  const primary = join(DST, dsts[0]);
  try {
    await sharp(srcPath).jpeg({ quality: 95 }).toFile(primary);
    for (let i = 1; i < dsts.length; i++) copyFileSync(primary, join(DST, dsts[i]));
    console.log("✓", dsts.join(", "));
    ok++;
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("✗", src, msg);
    fail++;
  }
}
console.log(`\nDone: ${ok} ok, ${fail} failed`);
