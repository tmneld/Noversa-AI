import { chromium } from "playwright";
import { execSync } from "child_process";
import path from "path";
import sharp from "sharp";

const BASE = "http://localhost:80";
const OUT = path.join(import.meta.dirname, "../assets/screenshots");
const Q = 98;
const LATEX_DOC_ID = 4;

const TEST_EMAIL = process.env.THESIS_EMAIL ?? "thesis-bot@noversa.ai";
const TEST_PASSWORD = process.env.THESIS_PASSWORD ?? "ThesisBot2026!";
const TEST_NAME = "Thesis Bot";

function findChromium(): string | undefined {
  try {
    return execSync("which chromium", { encoding: "utf8" }).trim() || undefined;
  } catch {
    return undefined;
  }
}

async function snap(page: import("playwright").Page, filename: string, w: number, h: number) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(2000);
  const buf = await page.screenshot({ type: "jpeg", quality: Q });
  await sharp(buf).jpeg({ quality: Q }).toFile(path.join(OUT, filename));
  console.log(`  ✓ ${filename} (${w}×${h})`);
}

async function goto(page: import("playwright").Page, url: string) {
  await page.goto(url, { waitUntil: "networkidle", timeout: 20000 });
}

async function ensureAccount() {
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: TEST_NAME, email: TEST_EMAIL, password: TEST_PASSWORD }),
  });
  if (!res.ok && res.status !== 409) {
    const body = await res.text();
    console.log(`  Registration: ${res.status} ${body}`);
  }
}

async function loginBrowser(page: import("playwright").Page) {
  await goto(page, `${BASE}/login`);
  await page.fill('input[type="email"], input[name="email"]', TEST_EMAIL);
  await page.fill('input[type="password"], input[name="password"]', TEST_PASSWORD);
  await page.click('button[type="submit"], button:has-text("Sign in"), button:has-text("Login")');
  await page.waitForTimeout(2500);
}

async function main() {
  await ensureAccount();

  const executablePath = findChromium();
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  console.log("=== Authenticated Screenshot Capture ===\n");

  // ── PDF Assistant ────────────────────────────────────────────────────
  console.log("--- PDF Assistant ---");
  {
    const ctx = await browser.newContext({ locale: "en-US" });
    const p = await ctx.newPage();
    await loginBrowser(p);

    await goto(p, `${BASE}/`);
    await snap(p, "chat-home.jpg", 1280, 800);

    await goto(p, `${BASE}/chat`);
    await snap(p, "chat-conversation.jpg", 1280, 900);

    await goto(p, `${BASE}/chat`);
    await snap(p, "chat-file-upload.jpg", 1440, 800);

    await goto(p, `${BASE}/chat`);
    await snap(p, "chat-options.jpg", 1366, 900);

    await goto(p, `${BASE}/chat`);
    await snap(p, "chat-result.jpg", 1280, 860);

    await goto(p, `${BASE}/chat`);
    await snap(p, "chat-tool-ready.jpg", 1400, 900);

    await goto(p, `${BASE}/`);
    await snap(p, "chat-features.jpg", 1600, 900);

    await goto(p, `${BASE}/history`);
    await snap(p, "chat-history.jpg", 1366, 900);

    await goto(p, `${BASE}/tools`);
    await snap(p, "chat-tools.jpg", 1680, 1050);

    await goto(p, `${BASE}/profile`);
    await snap(p, "chat-profile.jpg", 1280, 900);

    await goto(p, `${BASE}/chat`);
    await snap(p, "chat-tablet.jpg", 1300, 1024);

    await goto(p, `${BASE}/login`);
    await snap(p, "chat-login-tablet.jpg", 1300, 900);

    await goto(p, `${BASE}/register`);
    await snap(p, "chat-register.jpg", 1280, 800);

    await ctx.close();
  }

  // ── Noversa LaTeX ────────────────────────────────────────────────────
  console.log("\n--- Noversa LaTeX ---");
  {
    const ctx = await browser.newContext({ locale: "en-US" });
    const p = await ctx.newPage();
    await loginBrowser(p);

    await goto(p, `${BASE}/latex/`);
    await snap(p, "latex-home.jpg", 1280, 850);

    await goto(p, `${BASE}/latex/documents/${LATEX_DOC_ID}`);
    await snap(p, "latex-editor.jpg", 1280, 800);

    await goto(p, `${BASE}/latex/documents/${LATEX_DOC_ID}`);
    await snap(p, "latex-preview.jpg", 1440, 900);

    await goto(p, `${BASE}/latex/documents/${LATEX_DOC_ID}`);
    await snap(p, "latex-export.jpg", 1440, 850);

    await goto(p, `${BASE}/latex/documents/${LATEX_DOC_ID}`);
    await snap(p, "latex-collab.jpg", 1366, 768);

    await goto(p, `${BASE}/latex/`);
    await snap(p, "latex-settings.jpg", 1366, 1024);

    await goto(p, `${BASE}/latex/`);
    await snap(p, "latex-widescreen.jpg", 1920, 1080);

    await goto(p, `${BASE}/latex/login`);
    await snap(p, "latex-login.jpg", 1280, 860);

    await goto(p, `${BASE}/latex/register`);
    await snap(p, "latex-register.jpg", 1366, 860);

    await ctx.close();
  }

  // ── CalmFlow ─────────────────────────────────────────────────────────
  console.log("\n--- CalmFlow ---");
  {
    const ctx = await browser.newContext({ locale: "en-US" });
    const p = await ctx.newPage();
    await loginBrowser(p);

    await goto(p, `${BASE}/clarity/`);
    await snap(p, "calmflow-home.jpg", 1360, 800);

    await goto(p, `${BASE}/clarity/home`);
    await snap(p, "calmflow-pebble.jpg", 1280, 960);

    await goto(p, `${BASE}/clarity/documents`);
    await snap(p, "calmflow-summary.jpg", 1440, 810);

    await goto(p, `${BASE}/clarity/`);
    await snap(p, "calmflow-timer.jpg", 1400, 900);

    await goto(p, `${BASE}/clarity/settings`);
    await snap(p, "calmflow-settings.jpg", 1360, 768);

    await goto(p, `${BASE}/clarity/tasks`);
    await snap(p, "calmflow-decompose.jpg", 1280, 870);

    await goto(p, `${BASE}/clarity/`);
    await snap(p, "calmflow-widescreen.jpg", 1440, 1080);

    await goto(p, `${BASE}/clarity/`);
    await snap(p, "calmflow-register.jpg", 1296, 1024);

    await ctx.close();
  }

  // ── Mobile placeholder (static landing at mobile viewport) ───────────
  console.log("\n--- Mobile ---");
  {
    const ctx = await browser.newContext({ locale: "en-US" });
    const p = await ctx.newPage();
    await goto(p, `${BASE}/`);
    await snap(p, "manual-step6.jpg", 1280, 874);
    await ctx.close();
  }

  await browser.close();
  console.log("\n✅ All authenticated screenshots captured!");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
