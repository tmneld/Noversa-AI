/**
 * Thesis Diagram Generator
 * Generates all 32+ color diagrams as SVG→PNG for the Noversa AI graduation thesis.
 * Color theme: Navy #1a3a5c, Teal #2a9d8f, Amber #e9c46a, Light-gray #f0f4f8, White boxes, Dark-gray #333 text
 */

import sharp from "sharp";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// __dirname = <repo>/scripts/src
const OUT = path.resolve(__dirname, "..", "assets", "diagrams");

const NAVY = "#1a3a5c";
const TEAL = "#2a9d8f";
const AMBER = "#e9c46a";
const GRAY = "#f0f4f8";
const DARK = "#333333";
const WHITE = "#ffffff";
const NAVY2 = "#254e7a";
const TEAL2 = "#3db8a8";

async function svgToPng(svgContent: string, filename: string): Promise<void> {
  const outPath = path.join(OUT, filename);
  await sharp(Buffer.from(svgContent), { density: 300 })
    .png({ compressionLevel: 6 })
    .toFile(outPath);
  console.log(`  ✓ ${filename}`);
}

function box(x: number, y: number, w: number, h: number, fill: string, stroke: string, rx = 8, text?: string, fontSize = 18, textColor = WHITE, bold = false): string {
  const rect = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`;
  if (!text) return rect;
  const lines = text.split("\n");
  const lineH = fontSize * 1.4;
  const totalH = lines.length * lineH;
  const startY = y + h / 2 - totalH / 2 + fontSize * 0.8;
  const textEls = lines.map((l, i) =>
    `<text x="${x + w / 2}" y="${startY + i * lineH}" text-anchor="middle" fill="${textColor}" font-size="${fontSize}" font-family="Arial,sans-serif" font-weight="${bold ? "bold" : "normal"}">${l}</text>`
  ).join("");
  return rect + textEls;
}

function arrow(x1: number, y1: number, x2: number, y2: number, color = DARK, label = ""): string {
  const mid = `M${x1},${y1} L${x2},${y2}`;
  const dx = x2 - x1, dy = y2 - y1;
  const angle = Math.atan2(dy, dx);
  const len = 10;
  const ax1 = x2 - len * Math.cos(angle - 0.4);
  const ay1 = y2 - len * Math.sin(angle - 0.4);
  const ax2 = x2 - len * Math.cos(angle + 0.4);
  const ay2 = y2 - len * Math.sin(angle + 0.4);
  const lx = (x1 + x2) / 2;
  const ly = (y1 + y2) / 2 - 8;
  const labelEl = label ? `<text x="${lx}" y="${ly}" text-anchor="middle" fill="${DARK}" font-size="18" font-family="Arial,sans-serif">${label}</text>` : "";
  return `<path d="${mid}" fill="none" stroke="${color}" stroke-width="1.5"/>
    <polygon points="${x2},${y2} ${ax1},${ay1} ${ax2},${ay2}" fill="${color}"/>
    ${labelEl}`;
}

function svgWrap(w: number, h: number, content: string): string {
  // Target: 3000px wide output so content fills the page at full resolution
  const TARGET_W = 3000;
  const scale = TARGET_W / w;
  const TARGET_H = Math.round(h * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TARGET_W}" height="${TARGET_H}" viewBox="0 0 ${TARGET_W} ${TARGET_H}">
  <rect width="${TARGET_W}" height="${TARGET_H}" fill="${GRAY}"/>
  <g transform="scale(${scale})">
    ${content}
  </g>
</svg>`;
}

function title(text: string, x: number, y: number, size = 22, color = NAVY, w = 1200): string {
  return `<text x="${x}" y="${y}" text-anchor="middle" fill="${color}" font-size="${size}" font-family="Arial,sans-serif" font-weight="bold">${text}</text>`;
}

/* ─── Fig 1.1: Platform Overview ─── */
async function fig11() {
  const svg = svgWrap(1200, 800, `
    ${title("Figure 1.1 — Noversa AI Platform Overview", 600, 40)}
    <!-- Umbrella platform -->
    <rect x="50" y="70" width="1100" height="680" rx="20" fill="${WHITE}" stroke="${NAVY}" stroke-width="2.5" stroke-dasharray="8,4"/>
    <text x="600" y="105" text-anchor="middle" fill="${NAVY}" font-size="20" font-family="Arial,sans-serif" font-weight="bold">Noversa AI Platform</text>
    <text x="600" y="128" text-anchor="middle" fill="${TEAL}" font-size="17" font-family="Arial,sans-serif">Unified AI-powered platform for document intelligence, scientific writing, and cognitive support</text>

    <!-- Module 1: Noversa Chat -->
    ${box(80, 160, 320, 500, NAVY, NAVY, 14)}
    <text x="240" y="200" text-anchor="middle" fill="${WHITE}" font-size="17" font-family="Arial,sans-serif" font-weight="bold">Noversa Chat</text>
    <text x="240" y="222" text-anchor="middle" fill="${AMBER}" font-size="17" font-family="Arial,sans-serif">AI-Driven PDF &amp; Document Assistant</text>
    ${box(100, 240, 280, 36, NAVY2, WHITE, 6, "GPT-4o Intent Detection", 16, WHITE)}
    ${box(100, 285, 280, 36, NAVY2, WHITE, 6, "45+ PDF &amp; Image Tools", 16, WHITE)}
    ${box(100, 330, 280, 36, NAVY2, WHITE, 6, "[TOOL_READY] Automation", 16, WHITE)}
    ${box(100, 375, 280, 36, NAVY2, WHITE, 6, "Multi-Language (AR/EN/FR/ES)", 16, WHITE)}
    ${box(100, 420, 280, 36, NAVY2, WHITE, 6, "pdf-lib + LibreOffice + Tesseract", 16, WHITE)}
    ${box(100, 465, 280, 36, NAVY2, WHITE, 6, "SSE Streaming + Job Tracking", 16, WHITE)}
    ${box(100, 510, 280, 36, NAVY2, WHITE, 6, "24h Auto-Delete Privacy", 16, WHITE)}
    ${box(100, 555, 280, 36, NAVY2, WHITE, 6, "Local Disk + PostgreSQL", 16, WHITE)}

    <!-- Module 2: Noversa LaTeX -->
    ${box(440, 160, 320, 500, TEAL, TEAL, 14)}
    <text x="600" y="200" text-anchor="middle" fill="${WHITE}" font-size="17" font-family="Arial,sans-serif" font-weight="bold">Noversa LaTeX</text>
    <text x="600" y="222" text-anchor="middle" fill="${AMBER}" font-size="17" font-family="Arial,sans-serif">Real-Time Collaborative Scientific Editor</text>
    ${box(460, 240, 280, 36, "#1a7a6e", WHITE, 6, "Monaco Code Editor", 16, WHITE)}
    ${box(460, 285, 280, 36, "#1a7a6e", WHITE, 6, "KaTeX Live Preview", 16, WHITE)}
    ${box(460, 330, 280, 36, "#1a7a6e", WHITE, 6, "Yjs CRDT Real-Time Collab", 16, WHITE)}
    ${box(460, 375, 280, 36, "#1a7a6e", WHITE, 6, "NovaTeX AI Assistant", 16, WHITE)}
    ${box(460, 420, 280, 36, "#1a7a6e", WHITE, 6, "LaTeX → OMML Export (Word)", 16, WHITE)}
    ${box(460, 465, 280, 36, "#1a7a6e", WHITE, 6, "Smart Apply (Append/Replace)", 16, WHITE)}
    ${box(460, 510, 280, 36, "#1a7a6e", WHITE, 6, "PDF Export via LaTeX", 16, WHITE)}
    ${box(460, 555, 280, 36, "#1a7a6e", WHITE, 6, "PostgreSQL Binary Yjs State", 16, WHITE)}

    <!-- Module 3: Noversa CalmFlow -->
    ${box(800, 160, 320, 500, AMBER, AMBER, 14)}
    <text x="960" y="200" text-anchor="middle" fill="${DARK}" font-size="17" font-family="Arial,sans-serif" font-weight="bold">Noversa CalmFlow</text>
    <text x="960" y="222" text-anchor="middle" fill="${NAVY}" font-size="17" font-family="Arial,sans-serif">Neurodiverse Cognitive Support</text>
    ${box(820, 240, 280, 36, "#c8a530", DARK, 6, "Pebble AI Companion", 16, DARK)}
    ${box(820, 285, 280, 36, "#c8a530", DARK, 6, "Goal Decomposition Engine", 16, DARK)}
    ${box(820, 330, 280, 36, "#c8a530", DARK, 6, "Focus Timer + Breathing UI", 16, DARK)}
    ${box(820, 375, 280, 36, "#c8a530", DARK, 6, "HTTP 200 Calm Responses", 18, DARK)}
    ${box(820, 420, 280, 36, "#c8a530", DARK, 6, "Document OCR + Summarisation", 16, DARK)}
    ${box(820, 465, 280, 36, "#c8a530", DARK, 6, "Neurodiverse Design System", 16, DARK)}
    ${box(820, 510, 280, 36, "#c8a530", DARK, 6, "Bionic Reading Mode", 16, DARK)}
    ${box(820, 555, 280, 36, "#c8a530", DARK, 6, "PostgreSQL Preferences", 16, DARK)}

    <!-- Connecting elements -->
    ${box(250, 690, 700, 40, NAVY, NAVY, 8, "Shared: React 18 · Express 5 · Node.js 24 · PostgreSQL · OpenAI GPT-4o · SSE Streaming", 16, WHITE)}
  `);
  await svgToPng(svg, "fig-1-1-platform-overview.png");
}

/* ─── Fig 1.2: Problem Gap ─── */
async function fig12() {
  const svg = svgWrap(1200, 800, `
    ${title("Figure 1.2 — Problem Space and Solution Gap", 600, 40)}
    <!-- Left: existing tools -->
    ${box(40, 70, 500, 680, WHITE, NAVY, 14)}
    <text x="290" y="105" text-anchor="middle" fill="${NAVY}" font-size="16" font-family="Arial,sans-serif" font-weight="bold">Existing Tools — Limitations</text>
    ${box(60, 120, 460, 80, GRAY, DARK, 8, "ChatGPT / GPT-4o\n✗ No file execution  ✗ Manual tool operation\n✗ No persistent context  ✗ Hallucination risk", 16, DARK)}
    ${box(60, 215, 460, 80, GRAY, DARK, 8, "iLovePDF / Adobe Acrobat\n✗ No AI intent  ✗ No natural language\n✗ Manual tool selection  ✗ No Arabic", 16, DARK)}
    ${box(60, 310, 460, 80, GRAY, DARK, 8, "Overleaf\n✗ OT server-dependent  ✗ No OMML export\n✗ No AI assistant  ✗ Equation images only", 16, DARK)}
    ${box(60, 405, 460, 80, GRAY, DARK, 8, "Notion / Todoist / Monday.com\n✗ Neurotypical design  ✗ No UDL compliance\n✗ Alarming language  ✗ No OCR/AI", 16, DARK)}
    ${box(60, 500, 460, 80, GRAY, DARK, 8, "Context Switching Cost\n✗ 20–40% work time lost (Mark 2005)\n✗ Up to 23 min interruption recovery (Mark 2008)", 16, DARK)}
    ${box(60, 595, 460, 80, GRAY, DARK, 8, "Cognitive Load Overload\n✗ Multiple apps, manual steps\n✗ No neurodiverse accessibility layer", 16, DARK)}

    <!-- Gap arrow in middle -->
    <rect x="555" y="200" width="90" height="400" rx="8" fill="${AMBER}" stroke="${DARK}" stroke-width="1.5"/>
    <text x="600" y="390" text-anchor="middle" fill="${DARK}" font-size="17" font-family="Arial,sans-serif" font-weight="bold" transform="rotate(-90,600,390)">SOLUTION GAP — Noversa AI</text>
    ${arrow(555, 400, 660, 400, NAVY)}
    ${arrow(645, 380, 660, 380, NAVY)}
    ${arrow(645, 420, 660, 420, NAVY)}

    <!-- Right: Noversa AI -->
    ${box(660, 70, 500, 680, WHITE, TEAL, 14)}
    <text x="910" y="105" text-anchor="middle" fill="${TEAL}" font-size="16" font-family="Arial,sans-serif" font-weight="bold">Noversa AI — Solutions</text>
    ${box(680, 120, 460, 80, "#e8f8f5", TEAL, 8, "Noversa Chat\n✓ Natural language → automated tool dispatch\n✓ [TOOL_READY] pipeline  ✓ Multi-language", 16, DARK)}
    ${box(680, 215, 460, 80, "#e8f8f5", TEAL, 8, "45+ Integrated PDF &amp; Image Tools\n✓ AI-guided workflow  ✓ File uploaded once\n✓ SSE result delivery  ✓ Arabic-first", 16, DARK)}
    ${box(680, 310, 460, 80, "#e8f8f5", TEAL, 8, "Noversa LaTeX\n✓ Yjs CRDT (conflict-free)  ✓ OMML export\n✓ NovaTeX AI  ✓ Natively editable equations", 16, DARK)}
    ${box(680, 405, 460, 80, "#e8f8f5", TEAL, 8, "Noversa CalmFlow\n✓ UDL principles  ✓ Pebble calm AI\n✓ Neurodiverse design  ✓ HTTP 200 calm responses", 18, DARK)}
    ${box(680, 500, 460, 80, "#e8f8f5", TEAL, 8, "Unified Platform\n✓ One interface for all document tasks\n✓ Persistent context  ✓ No switching", 16, DARK)}
    ${box(680, 595, 460, 80, "#e8f8f5", TEAL, 8, "Accessibility First\n✓ Calm, low-pressure AI voice\n✓ No red, no alarms, breathing animations", 16, DARK)}
  `);
  await svgToPng(svg, "fig-1-2-problem-gap.png");
}

/* ─── Fig 3.1: AI Pipeline ─── */
async function fig31() {
  const svg = svgWrap(1200, 600, `
    ${title("Figure 3.1 — AI Integration Pipeline", 600, 35)}
    <!-- Steps left to right -->
    ${box(20, 200, 130, 60, NAVY, NAVY, 8, "User Input\n(Chat Message)", 16, WHITE)}
    ${arrow(150, 230, 185, 230)}
    ${box(185, 175, 155, 110, TEAL, TEAL, 8, "Prompt Engine\nSYSTEM_PROMPT\n+ DECISION TABLE", 16, WHITE)}
    ${arrow(340, 230, 375, 230)}
    ${box(375, 200, 140, 60, NAVY, NAVY, 8, "OpenAI\nGPT-4o", 16, WHITE)}
    ${arrow(515, 230, 550, 230)}
    ${box(550, 175, 155, 110, TEAL, TEAL, 8, "SSE Stream\n[TOOL_READY]\nParser", 16, WHITE)}
    ${arrow(705, 230, 740, 230)}
    ${box(740, 200, 140, 60, NAVY, NAVY, 8, "Tool\nDispatcher", 16, WHITE)}
    ${arrow(880, 230, 915, 230)}
    ${box(915, 155, 160, 150, TEAL, TEAL, 8, "Execution Layer\npdf-lib\nLibreOffice\nTesseract", 16, WHITE)}
    ${arrow(1075, 230, 1110, 230)}
    ${box(1110, 200, 75, 60, AMBER, DARK, 8, "Result\n+ Delete", 16, DARK)}

    <!-- Bottom annotations -->
    <text x="263" y="315" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">25+ intent categories</text>
    <text x="263" y="330" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">Arabic/EN/FR/ES</text>
    <text x="628" y="315" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">[OPTIONS] buttons</text>
    <text x="628" y="330" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">rendered in UI</text>
    <text x="810" y="315" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">Mode A: merge</text>
    <text x="810" y="330" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">Mode B: fan-out</text>
    <text x="995" y="330" text-anchor="middle" fill="${DARK}" font-size="18" font-family="Arial,sans-serif">Local disk (uploads/)</text>
    <text x="1148" y="315" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">24h cron</text>
    <text x="1148" y="330" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">auto-delete</text>

    <!-- Top label -->
    <text x="600" y="80" text-anchor="middle" fill="${DARK}" font-size="17" font-family="Arial,sans-serif" font-style="italic">End-to-end automated document processing — user types once, AI orchestrates the entire pipeline</text>
  `);
  await svgToPng(svg, "fig-3-1-ai-pipeline.png");
}

/* ─── Fig 3.2: Agile Sprints ─── */
async function fig32() {
  const sprints = [
    { label: "Sprint 1\nAuth + DB Schema", x: 80, color: NAVY },
    { label: "Sprint 2\nChat AI + PDF Tools", x: 280, color: TEAL },
    { label: "Sprint 3\nLaTeX CRDT + OMML", x: 480, color: AMBER },
    { label: "Sprint 4\nNoversa CalmFlow", x: 680, color: NAVY2 },
    { label: "Sprint 5\nTesting + Deploy", x: 880, color: TEAL2 },
  ];
  let content = title("Figure 3.2 — Agile Development Sprint Timeline", 600, 40);
  // Months axis
  const months = ["Jan 2025", "Feb", "Mar", "Apr", "May", "Jun 2025"];
  months.forEach((m, i) => {
    content += `<text x="${80 + i * 200}" y="520" text-anchor="middle" fill="${DARK}" font-size="17" font-family="Arial,sans-serif">${m}</text>`;
    content += `<line x1="${80 + i * 200}" y1="480" x2="${80 + i * 200}" y2="505" stroke="${DARK}" stroke-width="1"/>`;
  });
  content += `<line x1="80" y1="480" x2="1080" y2="480" stroke="${DARK}" stroke-width="1.5"/>`;
  sprints.forEach((s, i) => {
    content += box(s.x, 100 + i * 70, 900 - i * 20, 55, s.color, s.color === AMBER ? DARK : WHITE, 8, s.label, 16, s.color === AMBER ? DARK : WHITE);
  });
  content += `<text x="600" y="570" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif" font-style="italic">Agile iterative methodology — 2-week sprints, continuous user feedback, incremental delivery</text>`;
  const svg = svgWrap(1200, 620, content);
  await svgToPng(svg, "fig-3-2-agile-sprints.png");
}

/* ─── Fig 3.3: File Pipeline ─── */
async function fig33() {
  const steps = [
    { l: "Upload\nMultipart", c: NAVY },
    { l: "Zod\nValidate", c: TEAL },
    { l: "AES-256\nEncrypt", c: AMBER },
    { l: "Local\nDisk (uploads/)", c: NAVY },
    { l: "DB Job\nQueue", c: TEAL },
    { l: "Worker\nExecute", c: NAVY },
    { l: "Store\nOutput", c: TEAL },
    { l: "SSE\nNotify", c: AMBER },
    { l: "24h Cron\nDelete", c: AMBER },
  ];
  let content = title("Figure 3.3 — File Processing Pipeline", 600, 40);
  const y = 260, boxW = 110, gap = 120;
  steps.forEach((s, i) => {
    const x = 30 + i * gap;
    const tc = s.c === AMBER ? DARK : WHITE;
    content += box(x, y - 30, boxW, 60, s.c, s.c, 8, s.l, 16, tc);
    if (i < steps.length - 1) content += arrow(x + boxW, y, x + gap, y, DARK);
  });
  content += `<text x="600" y="360" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif" font-style="italic">All file operations are transactional — failures roll back the job status to 'failed' in PostgreSQL</text>`;
  const svg = svgWrap(1200, 420, content);
  await svgToPng(svg, "fig-3-3-file-pipeline.png");
}

/* ─── Fig 3.4: Tech Stack ─── */
async function fig34() {
  const layers = [
    { label: "Layer 1 — Frontend", detail: "React 18 · Vite 5 · Tailwind CSS 3.4 · shadcn/ui · Framer Motion · Monaco Editor · KaTeX", color: NAVY, y: 80, h: 70 },
    { label: "Layer 2 — API Gateway", detail: "Express 5 · Node.js 24 · Drizzle ORM · Zod v4 · OpenAPI Spec · Orval Codegen · Session Auth", color: TEAL, y: 165, h: 70 },
    { label: "Layer 3 — AI Orchestration", detail: "OpenAI GPT-4o · Zod Validation · OpenAI TTS API · pdf-lib + pdfjs-dist · SSE Streaming", color: NAVY2, y: 250, h: 70 },
    { label: "Layer 4 — Storage", detail: "PostgreSQL + Drizzle ORM · Local Disk (uploads/) · Yjs Binary State", color: TEAL2, y: 335, h: 70 },
    { label: "Layer 5 — Processing Tools", detail: "pdf-lib 1.17 · qpdf · LibreOffice (headless) · Tesseract OCR (ara+eng) · sharp · Python FastAPI", color: AMBER, y: 420, h: 70 },
  ];
  let content = title("Figure 3.4 — Technology Stack (5-Layer Architecture)", 600, 45);
  layers.forEach(l => {
    const tc = l.color === AMBER ? DARK : WHITE;
    content += `<rect x="80" y="${l.y}" width="1040" height="${l.h}" rx="10" fill="${l.color}" stroke="${l.color}" stroke-width="1.5"/>`;
    content += `<text x="200" y="${l.y + 25}" fill="${tc}" font-size="18" font-family="Arial,sans-serif" font-weight="bold">${l.label}</text>`;
    content += `<text x="200" y="${l.y + 48}" fill="${tc}" font-size="17" font-family="Arial,sans-serif">${l.detail}</text>`;
  });
  const svg = svgWrap(1200, 540, content);
  await svgToPng(svg, "fig-3-4-tech-stack.png");
}

/* ─── Fig 4.1: Gantt Chart ─── */
async function fig41() {
  const phases = [
    { label: "1. Planning &amp; Elicitation", start: 0, dur: 6, color: NAVY },
    { label: "2. Requirements Analysis", start: 5, dur: 7, color: TEAL },
    { label: "3. System Design", start: 10, dur: 8, color: NAVY2 },
    { label: "4. Implementation", start: 16, dur: 14, color: AMBER },
    { label: "5. Testing &amp; QA", start: 26, dur: 8, color: TEAL2 },
    { label: "6. Deployment &amp; Docs", start: 30, dur: 6, color: TEAL2 },
  ];
  const totalWeeks = 36;
  const chartX = 260, chartW = 880, rowH = 55, startY = 80;
  let content = title("Figure 4.1 — Project Schedule (Gantt Chart)", 600, 45);
  // Month labels
  ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"].forEach((m, i) => {
    const x = chartX + (i / 9) * chartW;
    content += `<text x="${x}" y="${startY + phases.length * rowH + 30}" fill="${DARK}" font-size="16" font-family="Arial,sans-serif" text-anchor="middle">${m} 2025</text>`;
    content += `<line x1="${x}" y1="${startY}" x2="${x}" y2="${startY + phases.length * rowH + 10}" stroke="#ccc" stroke-width="1"/>`;
  });
  phases.forEach((p, i) => {
    const y = startY + i * rowH;
    const tc = p.color === AMBER ? DARK : WHITE;
    content += `<text x="250" y="${y + rowH / 2 + 5}" text-anchor="end" fill="${DARK}" font-size="17" font-family="Arial,sans-serif">${p.label}</text>`;
    const bx = chartX + (p.start / totalWeeks) * chartW;
    const bw = (p.dur / totalWeeks) * chartW;
    content += `<rect x="${bx}" y="${y + 8}" width="${bw}" height="${rowH - 16}" rx="6" fill="${p.color}"/>`;
    content += `<text x="${bx + bw / 2}" y="${y + rowH / 2 + 5}" text-anchor="middle" fill="${tc}" font-size="16" font-family="Arial,sans-serif" font-weight="bold">${p.dur}w</text>`;
  });
  const svg = svgWrap(1200, 520, content);
  await svgToPng(svg, "fig-4-1-schedule-gantt.png");
}

/* ─── Fig 4.2: Cash Flow / BEP ─── */
async function fig42() {
  const data = [
    { year: "Year 0", val: -180000 },
    { year: "Year 1", val: -80000 },
    { year: "Year 2", val: 20000 },
    { year: "Year 3", val: 160000 },
    { year: "Year 4", val: 340000 },
    { year: "Year 5", val: 580000 },
  ];
  const chartX = 120, chartY = 80, chartW = 900, chartH = 380;
  const maxVal = 600000, minVal = -200000, range = maxVal - minVal;
  const zeroY = chartY + (maxVal / range) * chartH;
  let content = title("Figure 4.2 — 5-Year Cumulative Cash Flow (Break-Even Analysis)", 600, 45);
  // Axes
  content += `<line x1="${chartX}" y1="${chartY}" x2="${chartX}" y2="${chartY + chartH}" stroke="${DARK}" stroke-width="1.5"/>`;
  content += `<line x1="${chartX}" y1="${zeroY}" x2="${chartX + chartW}" y2="${zeroY}" stroke="#999" stroke-width="1" stroke-dasharray="5,5"/>`;
  content += `<line x1="${chartX}" y1="${chartY + chartH}" x2="${chartX + chartW}" y2="${chartY + chartH}" stroke="${DARK}" stroke-width="1.5"/>`;
  // Y labels
  [-200000, -100000, 0, 100000, 200000, 300000, 400000, 500000].forEach(v => {
    const y = chartY + ((maxVal - v) / range) * chartH;
    content += `<text x="${chartX - 8}" y="${y + 4}" text-anchor="end" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">${v >= 0 ? "+" : ""}${(v / 1000).toFixed(0)}K EGP</text>`;
    content += `<line x1="${chartX}" y1="${y}" x2="${chartX + chartW}" y2="${y}" stroke="#eee" stroke-width="1"/>`;
  });
  // Line and points
  let pathD = "";
  data.forEach((d, i) => {
    const x = chartX + (i / (data.length - 1)) * chartW;
    const y = chartY + ((maxVal - d.val) / range) * chartH;
    if (i === 0) pathD = `M${x},${y}`;
    else pathD += ` L${x},${y}`;
    const c = d.val >= 0 ? TEAL : NAVY2;
    content += `<circle cx="${x}" cy="${y}" r="7" fill="${c}" stroke="${WHITE}" stroke-width="2"/>`;
    content += `<text x="${x}" y="${y - 15}" text-anchor="middle" fill="${c}" font-size="16" font-family="Arial,sans-serif" font-weight="bold">${d.val >= 0 ? "+" : ""}${(d.val / 1000).toFixed(0)}K</text>`;
    content += `<text x="${x}" y="${chartY + chartH + 22}" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">${d.year}</text>`;
  });
  content += `<path d="${pathD}" fill="none" stroke="${TEAL}" stroke-width="2.5"/>`;
  // BEP annotation
  content += `<text x="${chartX + (2 / 5) * chartW}" y="${zeroY - 12}" fill="${AMBER}" font-size="17" font-family="Arial,sans-serif" font-weight="bold">Break-Even Point ≈ Year 2</text>`;
  // Zero line label
  content += `<text x="${chartX - 8}" y="${zeroY + 4}" text-anchor="end" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">0</text>`;
  const svg = svgWrap(1200, 550, content);
  await svgToPng(svg, "fig-4-2-cashflow-bep.png");
}

/* ─── Fig 5.1: Stakeholder Context ─── */
async function fig51() {
  const W = 1600, H = 1020;
  const GX1 = 220, GX2 = 1500, GY1 = 110, GY2 = 870;
  const GMX = (GX1 + GX2) / 2, GMY = (GY1 + GY2) / 2;

  let content = `<text x="${W / 2}" y="58" text-anchor="middle" fill="${NAVY}" font-size="36" font-family="Arial,sans-serif" font-weight="bold">Figure 5.1 — Stakeholder Analysis: Power / Interest Grid</text>`;

  content += `<rect x="${GX1}" y="${GY1}" width="${GMX - GX1}" height="${GMY - GY1}" fill="#edf3ff"/>`;
  content += `<rect x="${GMX}" y="${GY1}" width="${GX2 - GMX}" height="${GMY - GY1}" fill="#e0f5ec"/>`;
  content += `<rect x="${GX1}" y="${GMY}" width="${GMX - GX1}" height="${GY2 - GMY}" fill="#fafaf0"/>`;
  content += `<rect x="${GMX}" y="${GMY}" width="${GX2 - GMX}" height="${GY2 - GMY}" fill="#fff4e6"/>`;
  content += `<rect x="${GX1}" y="${GY1}" width="${GX2 - GX1}" height="${GY2 - GY1}" fill="none" stroke="${DARK}" stroke-width="3"/>`;
  content += `<line x1="${GMX}" y1="${GY1}" x2="${GMX}" y2="${GY2}" stroke="${DARK}" stroke-width="2.5" stroke-dasharray="14,7"/>`;
  content += `<line x1="${GX1}" y1="${GMY}" x2="${GX2}" y2="${GMY}" stroke="${DARK}" stroke-width="2.5" stroke-dasharray="14,7"/>`;

  const quads = [
    { x: (GX1 + GMX) / 2, y: (GY1 + GMY) / 2, t: "KEEP SATISFIED",  c: NAVY2 },
    { x: (GMX + GX2) / 2, y: (GY1 + GMY) / 2, t: "MANAGE CLOSELY",  c: TEAL  },
    { x: (GX1 + GMX) / 2, y: (GMY + GY2) / 2, t: "MONITOR",         c: DARK  },
    { x: (GMX + GX2) / 2, y: (GMY + GY2) / 2, t: "KEEP INFORMED",   c: "#b87209" },
  ];
  quads.forEach(q => {
    content += `<text x="${q.x}" y="${q.y + 12}" text-anchor="middle" fill="${q.c}" font-size="30" font-family="Arial,sans-serif" font-weight="bold" opacity="0.22">${q.t}</text>`;
  });

  content += `<text x="${(GX1 + GX2) / 2}" y="${GY2 + 52}" text-anchor="middle" fill="${DARK}" font-size="30" font-family="Arial,sans-serif" font-weight="bold">INTEREST  (Low ←————————————→ High)</text>`;
  content += `<text x="${GX1 - 4}" y="${GY1 - 14}" text-anchor="end" fill="${DARK}" font-size="26" font-family="Arial,sans-serif">High</text>`;
  content += `<text x="${GX1 - 4}" y="${GY2 + 8}" text-anchor="end" fill="${DARK}" font-size="26" font-family="Arial,sans-serif">Low</text>`;
  content += `<text x="${GX1}" y="${GY2 + 52}" text-anchor="start" fill="${DARK}" font-size="26" font-family="Arial,sans-serif">Low</text>`;
  content += `<text x="${GX2}" y="${GY2 + 52}" text-anchor="end" fill="${DARK}" font-size="26" font-family="Arial,sans-serif">High</text>`;
  content += `<text transform="rotate(-90 ${GX1 - 90} ${(GY1 + GY2) / 2})" x="${GX1 - 90}" y="${(GY1 + GY2) / 2 + 11}" text-anchor="middle" fill="${DARK}" font-size="30" font-family="Arial,sans-serif" font-weight="bold">POWER  (Low ←——→ High)</text>`;

  const stk = [
    { n: "Academic\nSupervisor", d: "Dr. Ayatallah",       i: 0.88, p: 0.92, c: NAVY,     r: 72 },
    { n: "End User",             d: "Student / Prof.",     i: 0.82, p: 0.54, c: TEAL,     r: 72 },
    { n: "System Admin",         d: "DevOps",              i: 0.40, p: 0.82, c: NAVY2,    r: 62 },
    { n: "OpenAI\nGPT-4o",       d: "AI Service",          i: 0.24, p: 0.50, c: TEAL2,   r: 56 },
    { n: "PostgreSQL",           d: "Database",            i: 0.15, p: 0.22, c: "#4a5568",r: 50 },
    { n: "Local FS",             d: "uploads/",            i: 0.10, p: 0.16, c: "#718096",r: 46 },
  ];
  stk.forEach(s => {
    const sx = GX1 + s.i * (GX2 - GX1);
    const sy = GY2 - s.p * (GY2 - GY1);
    content += `<circle cx="${sx}" cy="${sy}" r="${s.r}" fill="${s.c}" stroke="${WHITE}" stroke-width="3.5"/>`;
    const lines = s.n.split("\n");
    const baseY = lines.length > 1 ? sy - 12 : sy + 8;
    lines.forEach((l, i) => {
      content += `<text x="${sx}" y="${baseY + i * 30}" text-anchor="middle" fill="${WHITE}" font-size="23" font-family="Arial,sans-serif" font-weight="bold">${l}</text>`;
    });
    content += `<text x="${sx}" y="${sy + s.r + 32}" text-anchor="middle" fill="${s.c}" font-size="21" font-family="Arial,sans-serif" font-style="italic">${s.d}</text>`;
  });

  content += `<rect x="${GX1}" y="${GY2 + 70}" width="${GX2 - GX1}" height="76" rx="8" fill="${WHITE}" stroke="${DARK}" stroke-width="1.5"/>`;
  content += `<text x="${W / 2}" y="${GY2 + 102}" text-anchor="middle" fill="${DARK}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">Stakeholder Register — Circle size represents influence level</text>`;
  content += `<text x="${W / 2}" y="${GY2 + 132}" text-anchor="middle" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Top-right quadrant (Manage Closely): Supervisor + End User  |  Top-left: System Admin</text>`;

  await svgToPng(svgWrap(W, H, content), "fig-5-1-stakeholder-context.png");
}

/* ─── Fig 5.2: RE Process ─── */
async function fig52() {
  const steps = ["Elicitation", "Analysis", "Specification", "Validation", "Management"];
  const colors = [NAVY, TEAL, NAVY2, TEAL2, AMBER];
  let content = title("Figure 5.2 — Requirements Engineering Process", 600, 40);
  const y = 300, w = 160, h = 70, gap = 185;
  steps.forEach((s, i) => {
    const x = 50 + i * gap;
    const tc = colors[i] === AMBER ? DARK : WHITE;
    content += box(x, y - h / 2, w, h, colors[i], colors[i], 10, s, 16, tc, true);
    if (i < steps.length - 1) content += arrow(x + w, y, x + gap, y);
  });
  // Cyclical back arrow
  content += `<path d="M 850,260 Q 900,80 600,80 Q 300,80 50,260" fill="none" stroke="${TEAL}" stroke-width="1.5" stroke-dasharray="8,4"/>`;
  content += `<polygon points="50,260 45,248 58,252" fill="${TEAL}"/>`;
  content += `<text x="600" y="70" text-anchor="middle" fill="${TEAL}" font-size="17" font-family="Arial,sans-serif" font-style="italic">Iterative refinement loop</text>`;
  const svg = svgWrap(1200, 480, content);
  await svgToPng(svg, "fig-5-2-re-process.png");
}

/* ─── Fig 6.1: Architecture Layers ─── */
async function fig61() {
  const layers = [
    { label: "Presentation Layer", detail: "React 18 + Vite + Tailwind + shadcn/ui + Framer Motion", color: NAVY, h: 80 },
    { label: "API Gateway / Reverse Proxy", detail: "Express 5 + Node.js 24 + OpenAPI + Orval + Zod Validation", color: TEAL, h: 80 },
    { label: "Service Layer", detail: "Auth · PDF · AI Chat · LaTeX + Yjs · CalmFlow (FastAPI)", color: NAVY2, h: 80 },
    { label: "AI Orchestration", detail: "OpenAI GPT-4o · Zod Validation · pdf-lib + pdfjs-dist · OpenAI TTS API", color: TEAL2, h: 80 },
    { label: "Data Layer", detail: "PostgreSQL + Drizzle ORM · Local Disk (uploads/) · Yjs Binary State", color: AMBER, h: 80 },
  ];
  let content = title("Figure 6.1 — 5-Layer System Architecture", 600, 40);
  let y = 70;
  layers.forEach((l, i) => {
    const indent = i * 30;
    const tc = l.color === AMBER ? DARK : WHITE;
    content += `<rect x="${80 + indent}" y="${y}" width="${1040 - indent * 2}" height="${l.h}" rx="10" fill="${l.color}" stroke="${l.color}"/>`;
    content += `<text x="${600}" y="${y + 28}" text-anchor="middle" fill="${tc}" font-size="18" font-family="Arial,sans-serif" font-weight="bold">${l.label}</text>`;
    content += `<text x="${600}" y="${y + 52}" text-anchor="middle" fill="${tc}" font-size="17" font-family="Arial,sans-serif">${l.detail}</text>`;
    y += l.h + 15;
  });
  const svg = svgWrap(1200, 600, content);
  await svgToPng(svg, "fig-6-1-arch-layers.png");
}

/* ─── Fig 6.2: System Context ─── */
async function fig62() {
  let content = title("Figure 6.2 — System Context Diagram", 600, 40);
  // Inner system boundary
  content += `<rect x="280" y="100" width="640" height="430" rx="15" fill="${WHITE}" stroke="${NAVY}" stroke-width="2.5" stroke-dasharray="10,5"/>`;
  content += `<text x="600" y="128" text-anchor="middle" fill="${NAVY}" font-size="18" font-family="Arial,sans-serif" font-weight="bold">Noversa AI System Boundary</text>`;
  // Internal components
  content += box(300, 145, 180, 50, NAVY, NAVY, 6, "React Frontend\n(pdf-assistant)", 16, WHITE);
  content += box(500, 145, 180, 50, NAVY, NAVY, 6, "Express API\n(api-server)", 16, WHITE);
  content += box(700, 145, 180, 50, TEAL, TEAL, 6, "FastAPI\n(clarity-backend)", 16, WHITE);
  content += box(300, 220, 180, 50, TEAL, TEAL, 6, "Noversa LaTeX\n(noversa-latex)", 16, WHITE);
  content += box(500, 220, 180, 50, TEAL, TEAL, 6, "Yjs WebSocket\nServer", 16, WHITE);
  content += box(700, 220, 180, 50, NAVY, NAVY, 6, "CalmFlow UI\n(clarity-frontend)", 16, WHITE);
  content += box(300, 295, 580, 50, NAVY2, NAVY, 6, "Job Worker · pdf-lib · LibreOffice · Tesseract · sharp", 16, WHITE);
  content += box(350, 370, 480, 50, AMBER, DARK, 6, "PostgreSQL (Drizzle ORM) · Local Disk (uploads/)", 16, DARK);
  // External components
  const externals = [
    { l: "OpenAI API\n(GPT-4o)", x: 30, y: 200 },
    { l: "Content\nSafety", x: 30, y: 320 },
    { l: "Local File\nSystem", x: 980, y: 200 },
    { l: "pdf-lib\npdfjs-dist", x: 980, y: 320 },
    { l: "User Prefs\n(PostgreSQL)", x: 980, y: 440 },
    { l: "PostgreSQL\n(Managed)", x: 30, y: 440 },
  ];
  externals.forEach(e => {
    content += box(e.x, e.y, 150, 55, GRAY, NAVY, 6, e.l, 16, DARK);
  });
  const svg = svgWrap(1200, 570, content);
  await svgToPng(svg, "fig-6-2-system-context.png");
}

/* ─── Fig 6.3: Service Decomposition ─── */
async function fig63() {
  const services = [
    { title: "Auth Service", tables: "users\nsessions\nteams\norg-memberships", color: NAVY },
    { title: "File + PDF Service", tables: "files\njobs\nfolders\nannotations", color: TEAL },
    { title: "AI Chat Service", tables: "conversations\nmessages\nfiles\njobs", color: NAVY2 },
    { title: "LaTeX + Yjs Service", tables: "latex_documents\nyjs_state\nusers", color: TEAL2 },
    { title: "CalmFlow Service", tables: "tasks\ngoals\n[PostgreSQL prefs]\n[OpenAI API]", color: AMBER },
  ];
  let content = title("Figure 6.3 — Service Decomposition", 600, 40);
  services.forEach((s, i) => {
    const x = 30 + i * 232;
    const tc = s.color === AMBER ? DARK : WHITE;
    content += box(x, 80, 210, 50, s.color, s.color, 8, s.title, 16, tc, true);
    content += box(x, 145, 210, 170, WHITE, s.color, 6, "DB Tables:\n" + s.tables, 16, DARK);
  });
  const svg = svgWrap(1200, 380, content);
  await svgToPng(svg, "fig-6-3-service-decomp.png");
}

/* ─── Fig 6.4: AI Orchestration ─── */
async function fig64() {
  const steps = ["Intent\nClassifier", "Prompt\nRouter", "Tool\nSelector", "Context\nManager", "OpenAI\nGPT-4o", "[TOOL_READY]\nEmitter"];
  let content = title("Figure 6.4 — AI Orchestration Sequence", 600, 40);
  const y = 280, w = 150, h = 70, gap = 175;
  steps.forEach((s, i) => {
    const x = 30 + i * gap;
    const colors = [NAVY, TEAL, NAVY2, TEAL2, NAVY, AMBER];
    const tc = colors[i] === AMBER ? DARK : WHITE;
    content += box(x, y - h / 2, w, h, colors[i], colors[i], 8, s, 16, tc, true);
    if (i < steps.length - 1) content += arrow(x + w, y, x + gap, y);
  });
  const svg = svgWrap(1200, 440, content);
  await svgToPng(svg, "fig-6-4-ai-orchestration.png");
}

/* ─── Fig 6.5: Context Memory ─── */
async function fig65() {
  let content = title("Figure 6.5 — Context and Memory Architecture", 600, 40);
  content += box(50, 80, 280, 200, NAVY, NAVY, 10, "conversations\ntable\n(PostgreSQL)", 17, WHITE);
  content += box(350, 80, 280, 200, TEAL, TEAL, 10, "messages\ntable\nrole/content/created_at", 17, WHITE);
  content += box(650, 80, 280, 200, NAVY2, NAVY, 10, "File Metadata\nInjection\n(per message)", 17, WHITE);
  content += box(950, 80, 200, 200, AMBER, DARK, 10, "User\nPrefs\n(PostgreSQL)", 17, DARK);
  content += arrow(330, 180, 350, 180);
  content += arrow(630, 180, 650, 180);
  content += arrow(930, 180, 950, 180);
  content += box(200, 340, 640, 60, TEAL, TEAL, 8, "History Window Injection → GPT-4o Context (last N messages per conversation)", 16, WHITE);
  content += arrow(190, 280, 190, 340);
  content += arrow(490, 280, 490, 340);
  const svg = svgWrap(1200, 480, content);
  await svgToPng(svg, "fig-6-5-context-memory.png");
}

/* ─── Fig 6.6: Event Flow (3 lanes) ─── */
async function fig66() {
  const W = 1400;
  const LABEL_W = 190;
  const AREA_W = W - LABEL_W - 20;
  const LANE_H = 180;
  const LANE_START_Y = 65;

  let content = title("Figure 6.6 — Platform Event Flow: 3-Lane Swimlane Diagram", W / 2, 40, 22, NAVY, W);

  const lanes = [
    { label: "Noversa Chat\n(PDF Flow)", color: NAVY, textColor: WHITE },
    { label: "Noversa LaTeX\n(CRDT Flow)", color: TEAL, textColor: WHITE },
    { label: "CalmFlow\n(AI Support)", color: "#c8a530", textColor: DARK },
  ];

  lanes.forEach((lane, i) => {
    const laneY = LANE_START_Y + i * LANE_H;
    content += `<rect x="${LABEL_W}" y="${laneY}" width="${AREA_W}" height="${LANE_H - 8}" rx="4" fill="${lane.color}" opacity="0.08" stroke="${lane.color}" stroke-width="2"/>`;
    content += `<rect x="10" y="${laneY}" width="${LABEL_W - 14}" height="${LANE_H - 8}" rx="6" fill="${lane.color}" stroke="${lane.color}" stroke-width="1.5"/>`;
    const llines = lane.label.split("\n");
    llines.forEach((ll, j) => {
      content += `<text x="${10 + (LABEL_W - 14) / 2}" y="${laneY + LANE_H / 2 - 14 + j * 24}" text-anchor="middle" fill="${lane.textColor}" font-size="18" font-family="Arial,sans-serif" font-weight="bold">${ll}</text>`;
    });
  });

  // Lane 1: Chat — 6 steps
  const l1Steps = ["User\nMessage", "API\nRouter", "GPT-4o\nIntent", "[TOOL_READY]\nProtocol", "Tool\nExecution", "SSE Result\n+ 24h Delete"];
  const l1Y = LANE_START_Y + LANE_H / 2 - 30;
  const l1Unit = AREA_W / l1Steps.length;
  l1Steps.forEach((s, i) => {
    const bx = LABEL_W + i * l1Unit + 8;
    const bw = 145, bh = 62;
    content += box(bx, l1Y - bh / 2, bw, bh, NAVY, NAVY, 8, s, 18, WHITE);
    if (i < l1Steps.length - 1) content += arrow(bx + bw, l1Y, bx + l1Unit, l1Y, NAVY);
  });

  // Lane 2: LaTeX — 5 steps
  const l2Steps = ["Edit\nEvent", "Yjs CRDT\nLocal Update", "y-websocket\nBroadcast", "2s Debounce\n+ Persist", "PostgreSQL\nSaved"];
  const l2Y = LANE_START_Y + LANE_H + LANE_H / 2 - 30;
  const l2Unit = AREA_W / l2Steps.length;
  l2Steps.forEach((s, i) => {
    const bx = LABEL_W + i * l2Unit + 8;
    const bw = 155, bh = 62;
    content += box(bx, l2Y - bh / 2, bw, bh, TEAL, TEAL, 8, s, 18, WHITE);
    if (i < l2Steps.length - 1) content += arrow(bx + bw, l2Y, bx + l2Unit, l2Y, TEAL);
  });

  // Lane 3: CalmFlow — 5 steps
  const l3Steps = ["Goal\nInput", "Pebble AI\nDecompose", "Task\nList", "Focus\nTimer", "AI\nNudge"];
  const l3Y = LANE_START_Y + 2 * LANE_H + LANE_H / 2 - 30;
  const l3Unit = AREA_W / l3Steps.length;
  l3Steps.forEach((s, i) => {
    const bx = LABEL_W + i * l3Unit + 8;
    const bw = 155, bh = 62;
    content += box(bx, l3Y - bh / 2, bw, bh, "#c8a530", AMBER, 8, s, 18, DARK);
    if (i < l3Steps.length - 1) content += arrow(bx + bw, l3Y, bx + l3Unit, l3Y, "#c8a530");
  });

  // Shared infrastructure footer band
  const footerY = LANE_START_Y + 3 * LANE_H + 5;
  content += `<rect x="10" y="${footerY}" width="${W - 20}" height="64" rx="6" fill="${GRAY}" stroke="${DARK}" stroke-width="1.5" stroke-dasharray="7,4"/>`;
  content += `<text x="${W / 2}" y="${footerY + 22}" text-anchor="middle" fill="${DARK}" font-size="17" font-family="Arial,sans-serif" font-weight="bold">Shared Infrastructure — common to all 3 lanes</text>`;
  content += `<text x="${W / 2}" y="${footerY + 46}" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">Session Auth (bcrypt + express-session)   ·   PostgreSQL Database (Drizzle ORM)   ·   Local Disk File Storage   ·   SSE Streaming</text>`;

  const H = footerY + 78;
  const svg = svgWrap(W, H, content);
  await svgToPng(svg, "fig-6-6-event-flow.png");
}

/* ─── Fig 6.7: Data Lifecycle Swimlane ─── */
async function fig67() {
  const lanes = ["User Lane", "API / Worker Lane", "Local Disk Lane", "Database Lane"];
  const laneColors = [NAVY, TEAL, NAVY2, AMBER];
  let content = title("Figure 6.7 — File Data Lifecycle Swimlane", 600, 40);
  lanes.forEach((l, i) => {
    const y = 70 + i * 130;
    const tc = laneColors[i] === AMBER ? DARK : WHITE;
    content += `<rect x="10" y="${y}" width="160" height="120" rx="0" fill="${laneColors[i]}"/>`;
    content += `<text x="90" y="${y + 65}" text-anchor="middle" fill="${tc}" font-size="17" font-family="Arial,sans-serif" font-weight="bold">${l}</text>`;
    content += `<rect x="170" y="${y}" width="1010" height="120" rx="0" fill="${laneColors[i]}" opacity="0.08" stroke="${laneColors[i]}" stroke-width="1"/>`;
  });
  // Steps across lanes
  const steps = [
    { l: "Upload\nFile", cx: 260, cy: 130 },
    { l: "Validate\nZod Schema", cx: 420, cy: 260 },
    { l: "Store\nFile", cx: 580, cy: 390 },
    { l: "Insert\nDB Record", cx: 740, cy: 520 },
    { l: "Execute\nJob", cx: 900, cy: 260 },
    { l: "24h Cron\nDelete", cx: 1060, cy: 390 },
  ];
  steps.forEach(s => {
    content += box(s.cx - 60, s.cy - 25, 120, 50, DARK, DARK, 6, s.l, 16, WHITE);
  });
  const svg = svgWrap(1200, 620, content);
  await svgToPng(svg, "fig-6-7-data-lifecycle.png");
}

/* ─── Fig 6.8: Security Architecture ─── */
async function fig68() {
  const rings = [
    { label: "HTTPS / TLS 1.3", r: 340, color: NAVY },
    { label: "bcrypt (12 rounds) · httpOnly Cookie · Zod Validation · RBAC", r: 255, color: NAVY },
    { label: "Session Expiry · Zod Input Validation · CSRF Protection", r: 170, color: TEAL },
    { label: "Zod Validation · PostgreSQL Params · Drizzle ORM", r: 90, color: AMBER },
  ];
  let content = title("Figure 6.8 — Security Architecture (Defense in Depth)", 600, 40);
  const cx = 600, cy = 410;
  rings.forEach(r => {
    const tc = r.color === AMBER ? DARK : WHITE;
    content += `<circle cx="${cx}" cy="${cy}" r="${r.r}" fill="${r.color}" opacity="${r.r === 340 ? 0.15 : 0.2}" stroke="${r.color}" stroke-width="2"/>`;
    content += `<text x="${cx}" y="${cy - r.r + 22}" text-anchor="middle" fill="${r.color}" font-size="17" font-family="Arial,sans-serif" font-weight="bold">${r.label}</text>`;
  });
  content += `<text x="${cx}" y="${cy + 8}" text-anchor="middle" fill="${DARK}" font-size="18" font-family="Arial,sans-serif" font-weight="bold">Noversa AI Core</text>`;
  const svg = svgWrap(1200, 800, content);
  await svgToPng(svg, "fig-6-8-security-arch.png");
}

/* ─── Fig 7.1: ER Diagram ─── */
async function fig71() {
  // Layout: 2 columns, each 680px wide, gap 240px, margins 30px each side
  // Canvas sized so at Word embed width (605px): fonts render ≥ 10pt readable
  const W = 1600, TW = 680, GAP = 240;
  const C1X = 30, C2X = C1X + TW + GAP;   // 30 | 950
  const CRH = 52, HDR = 78;               // column row height | header height
  const FS = 28, HFS = 36;               // column font | header font
  const MONO = "Courier New,monospace";

  const drawTable = (name: string, x: number, y: number, cols: string[]) => {
    const h = HDR + cols.length * CRH;
    let s = "";
    s += `<rect x="${x}" y="${y}" width="${TW}" height="${h}" rx="10" fill="${WHITE}" stroke="${NAVY}" stroke-width="3"/>`;
    s += `<rect x="${x}" y="${y}" width="${TW}" height="${HDR}" rx="10" fill="${NAVY}"/>`;
    s += `<rect x="${x}" y="${y + HDR/2}" width="${TW}" height="${HDR/2}" fill="${NAVY}"/>`;
    s += `<text x="${x + TW/2}" y="${y + HDR*0.66}" text-anchor="middle" fill="${WHITE}" font-size="${HFS}" font-family="Arial,sans-serif" font-weight="bold">${name}</text>`;
    cols.forEach((c, i) => {
      const ry = y + HDR + i * CRH;
      const bg = i % 2 === 0 ? WHITE : "#eef4fa";
      s += `<rect x="${x}" y="${ry}" width="${TW}" height="${CRH}" fill="${bg}"/>`;
      const isKey = c.startsWith("★");
      const isFK  = c.startsWith("FK");
      const fc = isKey ? "#b87209" : isFK ? TEAL : DARK;
      const fw = (isKey || isFK) ? "bold" : "normal";
      s += `<text x="${x + 14}" y="${ry + CRH*0.68}" fill="${fc}" font-size="${FS}" font-family="${MONO}" font-weight="${fw}">${c}</text>`;
    });
    s += `<rect x="${x}" y="${y}" width="${TW}" height="${h}" rx="10" fill="none" stroke="${NAVY}" stroke-width="3"/>`;
    return { svg: s, h };
  };

  // Column 1 tables (left)
  const c1: Array<{ name: string; cols: string[] }> = [
    { name: "users", cols: ["★ id: serial  PK", "email: varchar  UNIQUE", "password_hash: varchar", "name: varchar", "role: varchar", "created_at: timestamp"] },
    { name: "conversations", cols: ["★ id: serial  PK", "FK user_id → users", "title: varchar", "created_at: timestamp"] },
    { name: "messages", cols: ["★ id: serial  PK", "FK conversation_id → conversations", "role: varchar", "content: text", "created_at: timestamp"] },
    { name: "files", cols: ["★ id: serial  PK", "FK user_id → users", "original_name: varchar", "stored_name: varchar", "mime_type: varchar", "size_bytes: integer", "file_path: varchar"] },
  ];
  // Column 2 tables (right)
  const c2: Array<{ name: string; cols: string[] }> = [
    { name: "goals", cols: ["★ id: serial  PK", "FK user_id → users", "title: varchar", "granularity: varchar", "created_at: timestamp"] },
    { name: "tasks", cols: ["★ id: serial  PK", "FK user_id → users", "FK goal_id → goals", "label: varchar", "status: varchar", "due_date: timestamp"] },
    { name: "latex_documents", cols: ["★ id: serial  PK", "FK user_id → users", "title: varchar", "content: text", "yjs_state: bytea", "created_at: timestamp", "updated_at: timestamp"] },
    { name: "jobs", cols: ["★ id: serial  PK", "FK user_id → users", "FK input_file_id → files", "FK output_file_id → files", "tool_id: varchar", "status: varchar", "parameters: jsonb"] },
  ];

  const TITLE_H = 70, ROW_GAP = 28;
  let content = `<text x="${W/2}" y="50" text-anchor="middle" fill="${NAVY}" font-size="42" font-family="Arial,sans-serif" font-weight="bold">Figure 7.1 — Entity-Relationship Diagram</text>`;
  content += `<text x="${W/2}" y="88" text-anchor="middle" fill="${DARK}" font-size="30" font-family="Arial,sans-serif">Noversa AI — Complete Database Schema (8 Tables)</text>`;

  // Legend
  content += `<rect x="30" y="${TITLE_H - 10}" width="22" height="14" fill="${NAVY}" rx="3"/>`;
  content += `<text x="58" y="${TITLE_H + 2}" fill="${DARK}" font-size="24" font-family="Arial,sans-serif">Table name</text>`;
  content += `<text x="230" y="${TITLE_H + 2}" fill="#b87209" font-size="24" font-family="${MONO}" font-weight="bold">★ Primary Key</text>`;
  content += `<text x="480" y="${TITLE_H + 2}" fill="${TEAL}" font-size="24" font-family="${MONO}" font-weight="bold">FK Foreign Key</text>`;

  // Render column 1
  let y1 = TITLE_H + 40;
  const c1Meta: Array<{ y: number; h: number }> = [];
  c1.forEach(t => {
    const r = drawTable(t.name, C1X, y1, t.cols);
    content += r.svg;
    c1Meta.push({ y: y1, h: r.h });
    y1 += r.h + ROW_GAP;
  });

  // Render column 2
  let y2 = TITLE_H + 40;
  const c2Meta: Array<{ y: number; h: number }> = [];
  c2.forEach(t => {
    const r = drawTable(t.name, C2X, y2, t.cols);
    content += r.svg;
    c2Meta.push({ y: y2, h: r.h });
    y2 += r.h + ROW_GAP;
  });

  const totalH = Math.max(y1, y2) + 40;

  // ── FK relationship arrows (simplified, drawn on outer edges) ──────────
  const arrowLine = (x1: number, y1: number, x2: number, y2: number, col = TEAL) => {
    const dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx*dx+dy*dy) || 1;
    const ah = 14;
    const ax = x2 - ah*(dx/len), ay = y2 - ah*(dy/len);
    const px = -dy/len*7, py = dx/len*7;
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="3" stroke-dasharray="12,6"/>` +
      `<polygon points="${x2},${y2} ${ax+px},${ay+py} ${ax-px},${ay-py}" fill="${col}"/>`;
  };

  // users (c1[0]) → conversations (c1[1])
  const usersBot = c1Meta[0].y + c1Meta[0].h;
  const convTop  = c1Meta[1].y;
  content += arrowLine(C1X + 60, usersBot, C1X + 60, convTop);

  // conversations (c1[1]) → messages (c1[2])
  const convBot  = c1Meta[1].y + c1Meta[1].h;
  const msgTop   = c1Meta[2].y;
  content += arrowLine(C1X + 60, convBot, C1X + 60, msgTop);

  // users (c1[0]) → files (c1[3]) via left margin
  const filesTop = c1Meta[3].y;
  const msgBot   = c1Meta[2].y + c1Meta[2].h;
  content += arrowLine(C1X + 120, usersBot, C1X + 120, msgBot + ROW_GAP/2);
  content += arrowLine(C1X + 120, msgBot + ROW_GAP/2, C1X + 120, filesTop);

  // users (c1[0]) → goals (c2[0]) via top horizontal bridge
  const usersRight = C1X + TW;
  const goalsLeft  = C2X;
  const goalsTopY  = c2Meta[0].y + HDR/2 + CRH;   // FK row mid
  content += arrowLine(usersRight, c1Meta[0].y + HDR/2 + CRH, (C1X + TW + C2X)/2, c1Meta[0].y + HDR/2 + CRH);
  content += arrowLine((C1X + TW + C2X)/2, c1Meta[0].y + HDR/2 + CRH, (C1X + TW + C2X)/2, goalsTopY);
  content += arrowLine((C1X + TW + C2X)/2, goalsTopY, goalsLeft, goalsTopY);

  // goals (c2[0]) → tasks (c2[1])
  const goalsBot = c2Meta[0].y + c2Meta[0].h;
  const tasksTop = c2Meta[1].y;
  content += arrowLine(C2X + 60, goalsBot, C2X + 60, tasksTop);

  // files (c1[3]) → jobs (c2[3]) via bottom horizontal
  const filesMidX  = C1X + TW;
  const filesMidY  = c1Meta[3].y + HDR + CRH * 2.5;
  const jobsMidY   = c2Meta[3].y + HDR + CRH * 2.5;
  const midX       = (C1X + TW + C2X) / 2;
  content += arrowLine(filesMidX, filesMidY, midX, filesMidY);
  content += arrowLine(midX, filesMidY, midX, jobsMidY);
  content += arrowLine(midX, jobsMidY, C2X, jobsMidY);

  const svg = svgWrap(W, totalH, content);
  await svgToPng(svg, "fig-7-1-er-diagram.png");
}

/* ─── Fig 9.1: Chat API Flow ─── */
async function fig91() {
  const steps = [
    { l: "DECISION\nTABLE Match", c: NAVY },
    { l: "Intent\nConfirmed", c: TEAL },
    { l: "[TOOL_READY]\nEmission", c: AMBER },
    { l: "Job\nDispatch", c: NAVY },
    { l: "pdf-lib /\nLibreOffice", c: TEAL },
    { l: "Local\nDisk (uploads/)", c: NAVY2 },
    { l: "SSE\ntoolReady", c: AMBER },
    { l: "Frontend\nDownload", c: TEAL2 },
  ];
  let content = title("Figure 9.1 — Noversa Chat API Flow", 600, 40);
  const y = 270, w = 120, gap = 140;
  steps.forEach((s, i) => {
    const x = 20 + i * gap;
    const tc = s.c === AMBER ? DARK : WHITE;
    content += box(x, y - 35, w, 70, s.c, s.c, 8, s.l, 16, tc, true);
    if (i < steps.length - 1) content += arrow(x + w, y, x + gap, y);
  });
  content += `<text x="600" y="370" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif" font-style="italic">Mode A: merge all files → one output | Mode B: applyToAll fan-out — one job per file</text>`;
  const svg = svgWrap(1200, 440, content);
  await svgToPng(svg, "fig-9-1-chat-api-flow.png");
}

/* ─── Fig 9.2: Error Handling ─── */
async function fig92() {
  let content = title("Figure 9.2 — Error Handling and Resilience Strategy", 600, 40);
  // 3 retry paths
  const paths = [
    { label: "AI Intent Failure", retries: ["Retry 1 (1s)", "Retry 2 (2s)", "Retry 3 (4s)"], final: "User-facing safe msg", color: NAVY },
    { label: "Tool Execution Failure", retries: ["Retry 1 (1s)", "Retry 2 (2s)", "Retry 3 (4s)"], final: "Job status: 'failed'", color: TEAL },
    { label: "SSE Heartbeat", retries: ["Ping 15s", "Ping 30s", "Reconnect"], final: "Re-establish stream", color: AMBER },
  ];
  paths.forEach((p, i) => {
    const y = 90 + i * 180;
    const tc = p.color === AMBER ? DARK : WHITE;
    content += box(20, y, 200, 50, p.color, p.color, 8, p.label, 16, tc, true);
    p.retries.forEach((r, j) => {
      const x = 250 + j * 230;
      content += arrow(x - 20, y + 25, x, y + 25);
      content += box(x, y, 180, 50, GRAY, DARK, 6, r, 16, DARK);
    });
    content += arrow(940, y + 25, 970, y + 25);
    content += box(970, y, 200, 50, TEAL2, TEAL, 6, p.final, 16, DARK);
  });
  const svg = svgWrap(1200, 650, content);
  await svgToPng(svg, "fig-9-2-error-handling.png");
}

/* ─── Fig 9.3: OMML Pipeline ─── */
async function fig93() {
  const W = 1400;
  let content = title("Figure 9.3 — LaTeX to Word OMML Export Pipeline", W / 2, 42, 22, NAVY, W);

  // TOP: 8 numbered pipeline stages
  const stages = [
    { num: "1", label: "LaTeX\nSource", sub: "Monaco Editor", c: NAVY },
    { num: "2", label: "Regex\nCapture", sub: "$..$ &amp; $$..$$", c: TEAL },
    { num: "3", label: "KaTeX\nRender", sub: "→ MathML DOM", c: NAVY2 },
    { num: "4", label: "DOMParser\nParse", sub: "MathML nodes", c: TEAL2 },
    { num: "5", label: "convNode()\nTransform", sub: "MathML→OMML", c: AMBER },
    { num: "6", label: "JSZip\nUnpack", sub: ".docx archive", c: TEAL },
    { num: "7", label: "OMML\nInject", sub: "&lt;m:oMath&gt;", c: NAVY },
    { num: "8", label: "Repack &amp;\nDownload", sub: "Word file ready", c: TEAL2 },
  ];

  const pipeY = 130;
  const boxW = 160, boxH = 80;
  const unit = (W - 40) / stages.length;

  stages.forEach((s, i) => {
    const bx = 20 + i * unit;
    const tc = s.c === AMBER ? DARK : WHITE;
    // Stage number circle
    content += `<circle cx="${bx + boxW / 2}" cy="${pipeY - 22}" r="15" fill="${s.c}" stroke="${WHITE}" stroke-width="2"/>`;
    content += `<text x="${bx + boxW / 2}" y="${pipeY - 16}" text-anchor="middle" fill="${WHITE}" font-size="14" font-family="Arial,sans-serif" font-weight="bold">${s.num}</text>`;
    // Box
    content += box(bx, pipeY, boxW, boxH, s.c, s.c, 10, s.label, 17, tc);
    // Sub-label below
    content += `<text x="${bx + boxW / 2}" y="${pipeY + boxH + 18}" text-anchor="middle" fill="${DARK}" font-size="13" font-family="Arial,sans-serif" font-style="italic">${s.sub}</text>`;
    // Arrow to next
    if (i < stages.length - 1) content += arrow(bx + boxW, pipeY + boxH / 2, bx + unit, pipeY + boxH / 2, DARK);
  });

  // Separator
  const sepY = pipeY + boxH + 42;
  content += `<line x1="20" y1="${sepY}" x2="${W - 20}" y2="${sepY}" stroke="${NAVY}" stroke-width="2.5"/>`;
  content += `<text x="${W / 2}" y="${sepY + 26}" text-anchor="middle" fill="${NAVY}" font-size="18" font-family="Arial,sans-serif" font-weight="bold">convNode() MathML → OMML Element Mapping Table</text>`;

  // TABLE: 3 columns (MathML, OMML, Meaning) + header row
  const tableY = sepY + 44;
  const colW = (W - 40) / 3;
  const rowH = 36;
  const headers = ["MathML Element", "OMML Equivalent", "Semantic Meaning"];
  const tableRows = [
    ["mfrac", "m:f", "Fraction (numerator / denominator)"],
    ["msup", "m:sSup", "Superscript (exponent)"],
    ["msub", "m:sSub", "Subscript (index)"],
    ["msqrt", "m:rad", "Square root radical"],
    ["mroot", "m:rad + m:deg", "N-th root with explicit degree"],
    ["mtable / mtr / mtd", "m:m / m:mr / m:e", "Matrix rows and cells"],
    ["∑, ∏, ∫  (mo element)", "m:nary", "N-ary operator (sum / product / integral)"],
    ["mi / mn / mo", "m:r", "Identifier / Number / Operator run"],
    ["munder / mover", "m:limLow / m:limUpp", "Under/over-script decoration"],
  ];

  // Header row
  headers.forEach((h, i) => {
    content += `<rect x="${20 + i * colW}" y="${tableY}" width="${colW}" height="${rowH}" fill="${NAVY}" stroke="${WHITE}" stroke-width="0.8"/>`;
    content += `<text x="${20 + i * colW + colW / 2}" y="${tableY + 23}" text-anchor="middle" fill="${WHITE}" font-size="16" font-family="Arial,sans-serif" font-weight="bold">${h}</text>`;
  });

  // Data rows
  tableRows.forEach((row, ri) => {
    const ry = tableY + (ri + 1) * rowH;
    const bg = ri % 2 === 0 ? WHITE : "#e8f4f2";
    row.forEach((cell, ci) => {
      content += `<rect x="${20 + ci * colW}" y="${ry}" width="${colW}" height="${rowH}" fill="${bg}" stroke="${TEAL}" stroke-width="0.5"/>`;
      const isCode = ci <= 1;
      const tx = ci === 2 ? 20 + ci * colW + 12 : 20 + ci * colW + colW / 2;
      const anchor = ci === 2 ? "start" : "middle";
      content += `<text x="${tx}" y="${ry + 23}" text-anchor="${anchor}" fill="${ci <= 1 ? NAVY : DARK}" font-size="${isCode ? 14 : 13}" font-family="${isCode ? "monospace" : "Arial,sans-serif"}" font-weight="${ci === 0 ? "bold" : "normal"}">${cell}</text>`;
    });
  });

  const totalH = tableY + (tableRows.length + 1) * rowH + 20;
  const svg = svgWrap(W, totalH, content);
  await svgToPng(svg, "fig-9-3-omml-pipeline.png");
}

/* ─── Fig 9.4: CalmFlow Technical Flow ─── */
async function fig94() {
  let content = title("Figure 9.4 — Noversa CalmFlow Technical Architecture", 600, 40);
  // Main flow
  const mainSteps = ["User Input", "Zod\nValidation", "Pebble\n12-Block Prompt", "OpenAI\nGPT-4o", "###ACTIONS\nParser", "UI Routing\n/ Task Create"];
  const y = 180, w = 150, gap = 180;
  mainSteps.forEach((s, i) => {
    const colors = [NAVY, TEAL, TEAL, NAVY2, AMBER, TEAL];
    const x = 20 + i * gap;
    const tc = colors[i] === AMBER ? DARK : WHITE;
    content += box(x, y - 35, w, 70, colors[i], colors[i], 8, s, 16, tc, true);
    if (i < mainSteps.length - 1) content += arrow(x + w, y, x + gap, y);
  });
  // Safety bypass path label
  content += `<text x="200" y="${y + 80}" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">Sensitive content:</text>`;
  content += `<text x="200" y="${y + 104}" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">HTTP 200 calm response</text>`;
  content += `<text x="200" y="${y + 126}" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">(no GPT call)</text>`;
  // Parallel document flow
  content += `<line x1="600" y1="260" x2="600" y2="310" stroke="${DARK}" stroke-width="1.5" stroke-dasharray="5,3"/>`;
  content += `<text x="600" y="330" text-anchor="middle" fill="${DARK}" font-size="17" font-family="Arial,sans-serif" font-weight="bold">Parallel: Document Upload Flow</text>`;
  const docSteps = ["Upload Doc", "pdf-lib\npdfjs-dist OCR", "SSE Streaming\nSummary", "HIGH/MED/LOW\nTier Highlights"];
  docSteps.forEach((s, i) => {
    const x = 100 + i * 260;
    content += box(x, 360, 220, 55, NAVY2, NAVY, 8, s, 16, WHITE, true);
    if (i < docSteps.length - 1) content += arrow(x + 220, 387, x + 260, 387);
  });
  const svg = svgWrap(1200, 500, content);
  await svgToPng(svg, "fig-9-4-calmflow-flow.png");
}

/* ─── Fig 9.5: Yjs CRDT ─── */
async function fig95() {
  let content = title("Figure 9.5 — Yjs CRDT Real-Time Collaboration Architecture", 600, 40);
  const items = [
    { l: "Y.Doc\n(in memory)", x: 100, y: 250, c: NAVY },
    { l: "y-monaco\nBinding", x: 320, y: 150, c: TEAL },
    { l: "y-websocket\nBroadcast", x: 540, y: 250, c: NAVY2 },
    { l: "Awareness\nProtocol\n(cursors)", x: 760, y: 150, c: TEAL2 },
    { l: "2s Debounce\nSave Timer", x: 760, y: 350, c: AMBER },
    { l: "PostgreSQL\nyjs_state\n(base64)", x: 980, y: 250, c: NAVY },
  ];
  items.forEach(s => {
    const tc = s.c === AMBER ? DARK : WHITE;
    content += box(s.x, s.y - 40, 180, 80, s.c, s.c, 8, s.l, 16, tc, true);
  });
  // Connections
  content += arrow(280, 250, 320, 190);
  content += arrow(500, 190, 540, 250);
  content += arrow(720, 250, 760, 190);
  content += arrow(720, 250, 760, 350);
  content += arrow(940, 390, 980, 275);
  content += arrow(940, 190, 980, 255);
  content += `<text x="600" y="480" text-anchor="middle" fill="${DARK}" font-size="17" font-family="Arial,sans-serif" font-style="italic">CRDT guarantees convergence mathematically — no server lock, no operational transformation needed</text>`;
  content += `<text x="600" y="500" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">Yjs server (yjs-server.ts): in-memory Map(docName → DocEntry) — reloaded from PostgreSQL on restart</text>`;
  const svg = svgWrap(1200, 560, content);
  await svgToPng(svg, "fig-9-5-yjs-crdt.png");
}

/* ─── Fig 10.1: DFD Context Diagram ─── */
async function fig101() {
  const W = 1500, H = 960;
  const CX = 750, CY = 480, ERX = 240, ERY = 175;
  const EW = 260, EH = 100;

  const ent = (x: number, y: number, lines: string[]) => {
    let s = `<rect x="${x - EW / 2}" y="${y - EH / 2}" width="${EW}" height="${EH}" fill="${WHITE}" stroke="${DARK}" stroke-width="3" rx="4"/>`;
    lines.forEach((l, i) => {
      const ty = lines.length === 1 ? y + 10 : y + (i - (lines.length - 1) / 2) * 36;
      s += `<text x="${x}" y="${ty}" text-anchor="middle" fill="${DARK}" font-size="28" font-family="Arial,sans-serif" font-weight="bold">${l}</text>`;
    });
    return s;
  };

  let content = `<text x="${W / 2}" y="50" text-anchor="middle" fill="${NAVY}" font-size="34" font-family="Arial,sans-serif" font-weight="bold">Figure 10.1 — DFD Context Diagram (Level 0)</text>`;

  // Four external entities: User (top), OpenAI (right-top), Local FS (right-bot), PostgreSQL (left)
  const U  = { x: CX,   y: 90   };
  const OA = { x: 1310, y: 300  };
  const FS = { x: 1310, y: 660  };
  const PG = { x: 190,  y: 480  };

  // Connection points on ellipse
  const top  = { x: CX,       y: CY - ERY };
  const rTop = { x: CX + 200, y: CY - 110 };
  const rBot = { x: CX + 200, y: CY + 110 };
  const lMid = { x: CX - ERX, y: CY       };

  // ── ARROWS ──────────────────────────────────────────────────────
  // User ↔ System (top)
  content += arrow(CX + 24, U.y + EH / 2, CX + 24, top.y, TEAL, "");
  content += arrow(CX - 24, top.y, CX - 24, U.y + EH / 2, DARK, "");
  content += `<text x="${CX + 70}" y="${(U.y + EH / 2 + top.y) / 2 - 6}" fill="${TEAL}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">NL Requests + Files</text>`;
  content += `<text x="${CX - 68}" y="${(U.y + EH / 2 + top.y) / 2 + 26}" text-anchor="end" fill="${DARK}" font-size="24" font-family="Arial,sans-serif">Results + Responses</text>`;

  // OpenAI ↔ System (right-top)
  content += arrow(OA.x - EW / 2, OA.y + 16, rTop.x, rTop.y, TEAL, "");
  content += arrow(rTop.x, rTop.y + 24, OA.x - EW / 2, OA.y + 38, DARK, "");
  content += `<text x="1120" y="345" text-anchor="middle" fill="${TEAL}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">AI Prompts</text>`;
  content += `<text x="1115" y="380" text-anchor="middle" fill="${DARK}" font-size="24" font-family="Arial,sans-serif">GPT-4o Responses</text>`;

  // Local FS ↔ System (right-bot)
  content += arrow(FS.x - EW / 2, FS.y - 16, rBot.x, rBot.y, TEAL, "");
  content += arrow(rBot.x, rBot.y + 24, FS.x - EW / 2, FS.y + 10, DARK, "");
  content += `<text x="1120" y="590" text-anchor="middle" fill="${TEAL}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">File Write (uploads/)</text>`;
  content += `<text x="1115" y="626" text-anchor="middle" fill="${DARK}" font-size="24" font-family="Arial,sans-serif">File Read (download)</text>`;

  // PostgreSQL ↔ System (left)
  content += arrow(PG.x + EW / 2, PG.y - 18, lMid.x, lMid.y - 18, TEAL, "");
  content += arrow(lMid.x, lMid.y + 18, PG.x + EW / 2, PG.y + 18, DARK, "");
  content += `<text x="440" y="${CY - 32}" text-anchor="middle" fill="${TEAL}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">DB Writes</text>`;
  content += `<text x="440" y="${CY + 50}" text-anchor="middle" fill="${DARK}" font-size="24" font-family="Arial,sans-serif">DB Read Results</text>`;

  // ── SYSTEM PROCESS 0 — rounded rectangle (DFD notation) ────────
  content += `<rect x="${CX - ERX}" y="${CY - ERY}" width="${ERX * 2}" height="${ERY * 2}" rx="28" fill="${NAVY}" stroke="${TEAL}" stroke-width="5"/>`;
  content += `<text x="${CX}" y="${CY - 50}" text-anchor="middle" fill="${WHITE}" font-size="32" font-family="Arial,sans-serif" font-weight="bold">Process 0.0</text>`;
  content += `<text x="${CX}" y="${CY}" text-anchor="middle" fill="${WHITE}" font-size="30" font-family="Arial,sans-serif" font-weight="bold">Noversa AI System</text>`;
  content += `<text x="${CX}" y="${CY + 52}" text-anchor="middle" fill="${AMBER}" font-size="24" font-family="Arial,sans-serif">System Boundary</text>`;

  // ── ENTITY BOXES ──────────────────────────────────────────────
  content += ent(U.x,  U.y,  ["User"]);
  content += ent(OA.x, OA.y, ["OpenAI API", "(GPT-4o)"]);
  content += ent(FS.x, FS.y, ["Local File", "System"]);
  content += ent(PG.x, PG.y, ["PostgreSQL"]);

  // Legend
  content += `<circle cx="520" cy="${H - 42}" r="11" fill="${TEAL}"/>`;
  content += `<text x="542" y="${H - 32}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Data flow into system</text>`;
  content += `<circle cx="930" cy="${H - 42}" r="11" fill="${DARK}"/>`;
  content += `<text x="952" y="${H - 32}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Data flow out of system</text>`;

  await svgToPng(svgWrap(W, H, content), "fig-10-1-dfd-context.png");
}

/* ─── Fig 10.2: DFD Level 0 ─── */
async function fig102() {
  const W = 1500, H = 1340;
  let content = `<text x="${W / 2}" y="46" text-anchor="middle" fill="${NAVY}" font-size="34" font-family="Arial,sans-serif" font-weight="bold">Figure 10.2 — DFD Level 0: System Processes and Data Stores</text>`;

  const PR = 85, PX = 700;
  const procs = [
    { id: "1.0", lbl: "Auth\nManagement",     y: 170,  c: NAVY  },
    { id: "2.0", lbl: "File\nManagement",     y: 380,  c: TEAL  },
    { id: "3.0", lbl: "PDF\nProcessing",      y: 590,  c: NAVY2 },
    { id: "4.0", lbl: "LaTeX\nCollaboration", y: 800,  c: TEAL2 },
    { id: "5.0", lbl: "CalmFlow\nSupport",    y: 1010, c: NAVY  },
  ];
  const SX = 1040, SW = 300, SH = 66;
  const stores = [
    { id: "D1", lbl: "Users",         y: 170  },
    { id: "D2", lbl: "Files",         y: 380  },
    { id: "D3", lbl: "Jobs",          y: 590  },
    { id: "D4", lbl: "Conversations", y: 800  },
    { id: "D5", lbl: "LaTeX Docs",    y: 1010 },
  ];
  const LEX = 130, EW = 190, EH = 84;
  const RSX = 1400, RSW = 210, RSH = 84;

  // ── ARROWS FIRST ──────────────────────────────────────────────
  // Bus line: User → all processes
  content += `<line x1="${LEX + EW / 2}" y1="540" x2="320" y2="540" stroke="${TEAL}" stroke-width="3"/>`;
  content += `<line x1="320" y1="${procs[0].y}" x2="320" y2="${procs[4].y}" stroke="${TEAL}" stroke-width="3"/>`;
  procs.forEach(p => {
    content += arrow(320, p.y, PX - PR, p.y, TEAL, "");
  });

  // Processes ↔ Data stores
  stores.forEach((s, i) => {
    const py = procs[i].y;
    content += arrow(PX + PR, py - 12, SX, s.y - 12, TEAL, "");
    content += arrow(SX, s.y + 12, PX + PR, py + 12, DARK, "");
  });

  // Right services ↔ processes
  content += arrow(RSX - RSW / 2, 500, SX + SW, 500, TEAL, "");
  content += arrow(SX + SW, 522, RSX - RSW / 2, 522, DARK, "");
  content += arrow(RSX - RSW / 2, 300, SX + SW, 300, TEAL, "");
  content += arrow(SX + SW, 322, RSX - RSW / 2, 322, DARK, "");

  // ── SHAPES ON TOP (rounded rectangles = DFD process notation) ──
  const RW = 190, RH = 120;
  procs.forEach(p => {
    content += `<rect x="${PX - RW / 2}" y="${p.y - RH / 2}" width="${RW}" height="${RH}" rx="20" fill="${p.c}" stroke="${WHITE}" stroke-width="3"/>`;
    content += `<text x="${PX}" y="${p.y - 18}" text-anchor="middle" fill="${WHITE}" font-size="22" font-family="Arial,sans-serif" font-weight="bold">${p.id}</text>`;
    p.lbl.split("\n").forEach((l, i) => {
      content += `<text x="${PX}" y="${p.y + 10 + i * 28}" text-anchor="middle" fill="${WHITE}" font-size="22" font-family="Arial,sans-serif">${l}</text>`;
    });
  });

  const drawStore = (id: string, lbl: string, sy_center: number, c = NAVY) => {
    const sy = sy_center - SH / 2;
    content += `<rect x="${SX}" y="${sy}" width="${SW}" height="${SH}" fill="${WHITE}" stroke="none"/>`;
    content += `<line x1="${SX}" y1="${sy}" x2="${SX + SW}" y2="${sy}" stroke="${DARK}" stroke-width="3"/>`;
    content += `<line x1="${SX}" y1="${sy + SH}" x2="${SX + SW}" y2="${sy + SH}" stroke="${DARK}" stroke-width="3"/>`;
    content += `<line x1="${SX}" y1="${sy}" x2="${SX}" y2="${sy + SH}" stroke="${DARK}" stroke-width="3"/>`;
    content += `<rect x="${SX}" y="${sy}" width="64" height="${SH}" fill="${c}"/>`;
    content += `<text x="${SX + 32}" y="${sy_center + 9}" text-anchor="middle" fill="${WHITE}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">${id}</text>`;
    content += `<text x="${SX + 182}" y="${sy_center + 9}" text-anchor="middle" fill="${DARK}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">${lbl}</text>`;
  };
  stores.forEach(s => drawStore(s.id, s.lbl, s.y));
  // D6 — Sessions + Tasks (for CalmFlow 5.0)
  drawStore("D6", "Sessions+Tasks", 1180, TEAL);
  content += arrow(PX + RW / 2, 1010, SX, 1180, TEAL, "");
  content += arrow(SX, 1180 + 16, PX + RW / 2, 1010 + 16, DARK, "");

  // User entity
  content += `<rect x="${LEX - EW / 2}" y="${500 - EH / 2}" width="${EW}" height="${EH}" fill="${WHITE}" stroke="${DARK}" stroke-width="3" rx="4"/>`;
  content += `<text x="${LEX}" y="510" text-anchor="middle" fill="${DARK}" font-size="28" font-family="Arial,sans-serif" font-weight="bold">User</text>`;

  // Right service entities
  [{ lbl: ["OpenAI API", "(GPT-4o)"], y: 500 }, { lbl: ["Local File", "System"], y: 300 }].forEach(e => {
    content += `<rect x="${RSX - RSW / 2}" y="${e.y - RSH / 2}" width="${RSW}" height="${RSH}" fill="${WHITE}" stroke="${DARK}" stroke-width="3" rx="4"/>`;
    e.lbl.forEach((l, i) => {
      content += `<text x="${RSX}" y="${e.y + (i - (e.lbl.length - 1) / 2) * 30 + 10}" text-anchor="middle" fill="${DARK}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">${l}</text>`;
    });
  });

  content += `<text x="222" y="456" text-anchor="middle" fill="${TEAL}" font-size="26" font-family="Arial,sans-serif" font-weight="bold">User</text>`;
  content += `<text x="222" y="486" text-anchor="middle" fill="${TEAL}" font-size="26" font-family="Arial,sans-serif" font-weight="bold">Requests</text>`;
  content += `<text x="${(PX + PR + SX) / 2}" y="112" text-anchor="middle" fill="${TEAL}" font-size="24" font-family="Arial,sans-serif">read / write</text>`;
  content += `<text x="${(SX + SW + RSX) / 2}" y="272" text-anchor="middle" fill="${TEAL}" font-size="24" font-family="Arial,sans-serif">AI Calls</text>`;

  await svgToPng(svgWrap(W, H, content), "fig-10-2-dfd-level0.png");
}

/* ─── Fig 10.3: DFD PDF Processing ─── */
async function fig103() {
  // 2-row layout: 3 circles top + 3 circles bottom
  const W = 1400, H = 860;
  let content = `<text x="${W / 2}" y="48" text-anchor="middle" fill="${NAVY}" font-size="34" font-family="Arial,sans-serif" font-weight="bold">Figure 10.3 — DFD Level 1: PDF Processing (Process 3.0)</text>`;

  const PR = 95, GAP = 400;
  const ROW1Y = 230, ROW2Y = 560;
  const ROW1X = [170, 170 + GAP, 170 + GAP * 2];
  const ROW2X = [170, 170 + GAP, 170 + GAP * 2];

  const steps = [
    { id: "3.1", lbl: "Receive\nRequest",  cx: ROW1X[0], cy: ROW1Y, c: NAVY  },
    { id: "3.2", lbl: "Detect\nIntent",    cx: ROW1X[1], cy: ROW1Y, c: TEAL  },
    { id: "3.3", lbl: "Prompt\nfor File",  cx: ROW1X[2], cy: ROW1Y, c: NAVY2 },
    { id: "3.4", lbl: "Execute\nPDF Tool", cx: ROW2X[0], cy: ROW2Y, c: NAVY  },
    { id: "3.5", lbl: "Store\nOutput",     cx: ROW2X[1], cy: ROW2Y, c: TEAL  },
    { id: "3.6", lbl: "Return\nResult",    cx: ROW2X[2], cy: ROW2Y, c: NAVY2 },
  ];

  const SH = 66, SW = 260, SY = 760;
  const ds = [
    { id: "D2", lbl: "Files", sx: ROW1X[2] + PR + 20, cy: ROW1X[2] },
    { id: "D3", lbl: "Jobs",  sx: ROW2X[1] - SW / 2,  cy: ROW2X[1] },
  ];

  // User entity (left of row 1)
  content += `<rect x="20" y="${ROW1Y - 46}" width="100" height="92" fill="${WHITE}" stroke="${DARK}" stroke-width="3" rx="4"/>`;
  content += `<text x="70" y="${ROW1Y + 11}" text-anchor="middle" fill="${DARK}" font-size="26" font-family="Arial,sans-serif" font-weight="bold">User</text>`;

  // Result entity (right of row 2)
  content += `<rect x="${ROW2X[2] + PR + 20}" y="${ROW2Y - 46}" width="160" height="92" fill="${WHITE}" stroke="${TEAL}" stroke-width="3" rx="4"/>`;
  content += `<text x="${ROW2X[2] + PR + 100}" y="${ROW2Y - 6}" text-anchor="middle" fill="${TEAL}" font-size="26" font-family="Arial,sans-serif" font-weight="bold">Result</text>`;
  content += `<text x="${ROW2X[2] + PR + 100}" y="${ROW2Y + 26}" text-anchor="middle" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Download</text>`;

  // ── ARROWS ────────────────────────────────────────────────────
  // Row 1: sequential
  content += arrow(120, ROW1Y, ROW1X[0] - PR, ROW1Y, TEAL, "");
  content += arrow(ROW1X[0] + PR, ROW1Y, ROW1X[1] - PR, ROW1Y, DARK, "");
  content += arrow(ROW1X[1] + PR, ROW1Y, ROW1X[2] - PR, ROW1Y, DARK, "");
  // Row 1 → Row 2 (wrap)
  content += arrow(ROW1X[2], ROW1Y + PR, ROW2X[0], ROW2Y - PR, DARK, "");
  // Row 2: sequential
  content += arrow(ROW2X[0] + PR, ROW2Y, ROW2X[1] - PR, ROW2Y, DARK, "");
  content += arrow(ROW2X[1] + PR, ROW2Y, ROW2X[2] - PR, ROW2Y, DARK, "");
  content += arrow(ROW2X[2] + PR, ROW2Y, ROW2X[2] + PR + 20, ROW2Y, TEAL, "");

  // Process 3.3 ↔ D2 Files (right of row 1)
  const d2x = ROW1X[2] + PR + 20;
  content += arrow(ROW1X[2] + PR, ROW1Y - 16, d2x, ROW1Y - 16, TEAL, "");
  content += arrow(d2x, ROW1Y + 16, ROW1X[2] + PR, ROW1Y + 16, DARK, "");

  // Process 3.5 ↔ D3 Jobs (below row 2)
  content += arrow(ROW2X[1], ROW2Y + PR, ROW2X[1], SY, TEAL, "");
  content += arrow(ROW2X[1] + 16, SY, ROW2X[1] + 16, ROW2Y + PR, DARK, "");

  // ── SHAPES ON TOP (rounded rectangles = DFD process notation) ──
  const RW3 = 200, RH3 = 130;
  steps.forEach(s => {
    content += `<rect x="${s.cx - RW3 / 2}" y="${s.cy - RH3 / 2}" width="${RW3}" height="${RH3}" rx="20" fill="${s.c}" stroke="${WHITE}" stroke-width="3"/>`;
    content += `<text x="${s.cx}" y="${s.cy - 22}" text-anchor="middle" fill="${WHITE}" font-size="22" font-family="Arial,sans-serif" font-weight="bold">${s.id}</text>`;
    s.lbl.split("\n").forEach((l, i) => {
      content += `<text x="${s.cx}" y="${s.cy + 10 + i * 28}" text-anchor="middle" fill="${WHITE}" font-size="22" font-family="Arial,sans-serif">${l}</text>`;
    });
  });

  // D2 Files store (right of row 1, horizontal)
  const d2sy = ROW1Y - SH / 2;
  content += `<rect x="${d2x}" y="${d2sy}" width="${SW}" height="${SH}" fill="${WHITE}" stroke="none"/>`;
  content += `<line x1="${d2x}" y1="${d2sy}" x2="${d2x + SW}" y2="${d2sy}" stroke="${DARK}" stroke-width="3"/>`;
  content += `<line x1="${d2x}" y1="${d2sy + SH}" x2="${d2x + SW}" y2="${d2sy + SH}" stroke="${DARK}" stroke-width="3"/>`;
  content += `<line x1="${d2x}" y1="${d2sy}" x2="${d2x}" y2="${d2sy + SH}" stroke="${DARK}" stroke-width="3"/>`;
  content += `<rect x="${d2x}" y="${d2sy}" width="62" height="${SH}" fill="${NAVY}"/>`;
  content += `<text x="${d2x + 31}" y="${ROW1Y + 9}" text-anchor="middle" fill="${WHITE}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">D2</text>`;
  content += `<text x="${d2x + 161}" y="${ROW1Y + 9}" text-anchor="middle" fill="${DARK}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">Files</text>`;

  // D3 Jobs store (below row 2)
  const d3sx = ROW2X[1] - SW / 2, d3sy = SY - SH / 2;
  content += `<rect x="${d3sx}" y="${d3sy}" width="${SW}" height="${SH}" fill="${WHITE}" stroke="none"/>`;
  content += `<line x1="${d3sx}" y1="${d3sy}" x2="${d3sx + SW}" y2="${d3sy}" stroke="${DARK}" stroke-width="3"/>`;
  content += `<line x1="${d3sx}" y1="${d3sy + SH}" x2="${d3sx + SW}" y2="${d3sy + SH}" stroke="${DARK}" stroke-width="3"/>`;
  content += `<line x1="${d3sx}" y1="${d3sy}" x2="${d3sx}" y2="${d3sy + SH}" stroke="${DARK}" stroke-width="3"/>`;
  content += `<rect x="${d3sx}" y="${d3sy}" width="62" height="${SH}" fill="${TEAL}"/>`;
  content += `<text x="${d3sx + 31}" y="${SY + 9}" text-anchor="middle" fill="${WHITE}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">D3</text>`;
  content += `<text x="${d3sx + 161}" y="${SY + 9}" text-anchor="middle" fill="${DARK}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">Jobs</text>`;

  // Flow labels
  content += `<text x="${(ROW1X[0] + ROW1X[1]) / 2}" y="${ROW1Y - PR - 14}" text-anchor="middle" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">intent result</text>`;
  content += `<text x="${(ROW2X[0] + ROW2X[1]) / 2}" y="${ROW2Y + PR + 28}" text-anchor="middle" fill="${TEAL}" font-size="22" font-family="Arial,sans-serif">file data / job write</text>`;

  await svgToPng(svgWrap(W, H, content), "fig-10-3-dfd-pdf.png");
}

/* ─── Fig 10.4: DFD CalmFlow ─── */
async function fig104() {
  const W = 1400, H = 860;
  let content = `<text x="${W / 2}" y="48" text-anchor="middle" fill="${NAVY}" font-size="34" font-family="Arial,sans-serif" font-weight="bold">Figure 10.4 — DFD Level 1: CalmFlow (Process 5.0)</text>`;

  const PR = 95, GAP = 400;
  const ROW1Y = 230, ROW2Y = 560;
  const RX = [170, 170 + GAP, 170 + GAP * 2];

  const steps = [
    { id: "5.1", lbl: "Pebble\nAI Chat",        cx: RX[0], cy: ROW1Y, c: TEAL  },
    { id: "5.2", lbl: "Parse\nActions",          cx: RX[1], cy: ROW1Y, c: NAVY  },
    { id: "5.3", lbl: "Goal\nDecomposition",     cx: RX[2], cy: ROW1Y, c: TEAL2 },
    { id: "5.4", lbl: "Document\nAnalysis",      cx: RX[0], cy: ROW2Y, c: NAVY2 },
    { id: "5.5", lbl: "TTS\nRead Aloud",         cx: RX[1], cy: ROW2Y, c: TEAL  },
    { id: "5.6", lbl: "Focus\nTimer",            cx: RX[2], cy: ROW2Y, c: NAVY  },
  ];

  const SH = 66, SW = 280, SY = 762;

  // User entity (left)
  content += `<rect x="20" y="${ROW1Y - 46}" width="100" height="92" fill="${WHITE}" stroke="${DARK}" stroke-width="3" rx="4"/>`;
  content += `<text x="70" y="${ROW1Y + 11}" text-anchor="middle" fill="${DARK}" font-size="26" font-family="Arial,sans-serif" font-weight="bold">User</text>`;

  // Pebble response (right row 2)
  content += `<rect x="${RX[2] + PR + 20}" y="${ROW2Y - 46}" width="170" height="92" fill="${WHITE}" stroke="${TEAL}" stroke-width="3" rx="4"/>`;
  content += `<text x="${RX[2] + PR + 105}" y="${ROW2Y - 6}" text-anchor="middle" fill="${TEAL}" font-size="26" font-family="Arial,sans-serif" font-weight="bold">Pebble</text>`;
  content += `<text x="${RX[2] + PR + 105}" y="${ROW2Y + 26}" text-anchor="middle" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Response</text>`;

  // ── ARROWS ────────────────────────────────────────────────────
  content += arrow(120, ROW1Y, RX[0] - PR, ROW1Y, TEAL, "");
  content += arrow(RX[0] + PR, ROW1Y, RX[1] - PR, ROW1Y, DARK, "");
  content += arrow(RX[1] + PR, ROW1Y, RX[2] - PR, ROW1Y, DARK, "");
  content += arrow(RX[2], ROW1Y + PR, RX[0], ROW2Y - PR, DARK, "");
  content += arrow(RX[0] + PR, ROW2Y, RX[1] - PR, ROW2Y, DARK, "");
  content += arrow(RX[1] + PR, ROW2Y, RX[2] - PR, ROW2Y, DARK, "");
  content += arrow(RX[2] + PR, ROW2Y, RX[2] + PR + 20, ROW2Y, TEAL, "");

  // 5.4 ↔ D5 Tasks/Goals (below row 2)
  content += arrow(RX[0], ROW2Y + PR, RX[0], SY, TEAL, "");
  content += arrow(RX[0] + 16, SY, RX[0] + 16, ROW2Y + PR, DARK, "");

  // 5.5 ↔ D6 Sessions+Tasks (below row 2)
  content += arrow(RX[1], ROW2Y + PR, RX[1], SY, TEAL, "");
  content += arrow(RX[1] + 16, SY, RX[1] + 16, ROW2Y + PR, DARK, "");

  // ── SHAPES ON TOP (rounded rectangles = DFD process notation) ──
  const RW4 = 200, RH4 = 130;
  steps.forEach(s => {
    content += `<rect x="${s.cx - RW4 / 2}" y="${s.cy - RH4 / 2}" width="${RW4}" height="${RH4}" rx="20" fill="${s.c}" stroke="${WHITE}" stroke-width="3"/>`;
    content += `<text x="${s.cx}" y="${s.cy - 22}" text-anchor="middle" fill="${WHITE}" font-size="22" font-family="Arial,sans-serif" font-weight="bold">${s.id}</text>`;
    s.lbl.split("\n").forEach((l, i) => {
      content += `<text x="${s.cx}" y="${s.cy + 10 + i * 28}" text-anchor="middle" fill="${WHITE}" font-size="22" font-family="Arial,sans-serif">${l}</text>`;
    });
  });

  // Data stores below row 2
  const dstores = [
    { id: "D5", lbl: "Tasks / Goals", sx: RX[0] - SW / 2, c: NAVY2 },
    { id: "D6", lbl: "Sessions+Tasks", sx: RX[1] - SW / 2, c: TEAL  },
  ];
  dstores.forEach(d => {
    const sy = SY - SH / 2;
    content += `<rect x="${d.sx}" y="${sy}" width="${SW}" height="${SH}" fill="${WHITE}" stroke="none"/>`;
    content += `<line x1="${d.sx}" y1="${sy}" x2="${d.sx + SW}" y2="${sy}" stroke="${DARK}" stroke-width="3"/>`;
    content += `<line x1="${d.sx}" y1="${sy + SH}" x2="${d.sx + SW}" y2="${sy + SH}" stroke="${DARK}" stroke-width="3"/>`;
    content += `<line x1="${d.sx}" y1="${sy}" x2="${d.sx}" y2="${sy + SH}" stroke="${DARK}" stroke-width="3"/>`;
    content += `<rect x="${d.sx}" y="${sy}" width="62" height="${SH}" fill="${d.c}"/>`;
    content += `<text x="${d.sx + 31}" y="${SY + 9}" text-anchor="middle" fill="${WHITE}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">${d.id}</text>`;
    content += `<text x="${d.sx + 171}" y="${SY + 9}" text-anchor="middle" fill="${DARK}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">${d.lbl}</text>`;
  });

  await svgToPng(svgWrap(W, H, content), "fig-10-4-dfd-calmflow.png");
}

/* ─── Fig 11.1: Activity Auth (Registration + Login) ─── */
async function fig111() {
  // Two swimlane columns: Registration (left) | Login (right)
  const W = 1500, H = 1580;
  const RX = 370, LX = 1120; // Registration lane CX, Login lane CX
  const PW = 380, PH = 60, PRAD = 30;
  const DW = 210, DH = 44;
  const ERRX = 870; // error box x-center between lanes

  const pill = (cx: number, lbl: string, y: number, c: string) =>
    `<rect x="${cx - PW / 2}" y="${y - PH / 2}" width="${PW}" height="${PH}" rx="${PRAD}" fill="${c}"/>` +
    `<text x="${cx}" y="${y + 10}" text-anchor="middle" fill="${WHITE}" font-size="26" font-family="Arial,sans-serif">${lbl}</text>`;

  const diamond = (cx: number, lbl: string, y: number) =>
    `<polygon points="${cx},${y - DH} ${cx + DW},${y} ${cx},${y + DH} ${cx - DW},${y}" fill="${AMBER}" stroke="${DARK}" stroke-width="2.5"/>` +
    `<text x="${cx}" y="${y + 10}" text-anchor="middle" fill="${DARK}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">${lbl}</text>`;

  const errBox = (lbl1: string, lbl2: string, y: number, side: "R" | "L", cx: number) => {
    const ex = side === "R" ? cx + DW + 20 : cx - DW - 20;
    const ew = 280, eh = 70;
    const anchor = side === "R" ? ex : ex - ew;
    return `<rect x="${anchor}" y="${y - eh / 2}" width="${ew}" height="${eh}" rx="10" fill="${GRAY}" stroke="${DARK}" stroke-width="2"/>` +
      `<text x="${anchor + ew / 2}" y="${y - 5}" text-anchor="middle" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">${lbl1}</text>` +
      `<text x="${anchor + ew / 2}" y="${y + 24}" text-anchor="middle" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">${lbl2}</text>`;
  };

  const vline = (cx: number, y1: number, y2: number) => `<line x1="${cx}" y1="${y1}" x2="${cx}" y2="${y2}" stroke="${DARK}" stroke-width="2.5"/>`;
  const hline = (x1: number, x2: number, y: number) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${DARK}" stroke-width="2.5"/>`;
  const arrowH = (x1: number, x2: number, y: number) => arrow(x1, y, x2, y, DARK, "");

  let content = "";
  // Title
  content += `<text x="${W / 2}" y="46" text-anchor="middle" fill="${NAVY}" font-size="34" font-family="Arial,sans-serif" font-weight="bold">Figure 11.1 — Activity Diagram: User Registration &amp; Authentication</text>`;

  // Lane headers
  content += `<rect x="40" y="72" width="660" height="60" rx="12" fill="${NAVY}"/>`;
  content += `<text x="370" y="110" text-anchor="middle" fill="${WHITE}" font-size="28" font-family="Arial,sans-serif" font-weight="bold">Registration Flow</text>`;
  content += `<rect x="800" y="72" width="660" height="60" rx="12" fill="${TEAL}"/>`;
  content += `<text x="1130" y="110" text-anchor="middle" fill="${WHITE}" font-size="28" font-family="Arial,sans-serif" font-weight="bold">Login Flow</text>`;

  // Divider
  content += `<line x1="730" y1="72" x2="730" y2="${H - 60}" stroke="${GRAY}" stroke-width="3" stroke-dasharray="10,6"/>`;

  // ── REGISTRATION FLOW ─────────────────────────────────────────
  const RSY = [168, 260, 352, 490, 620, 750, 900, 1050, 1180, 1330, 1460];
  content += `<circle cx="${RX}" cy="${RSY[0]}" r="22" fill="${NAVY}"/>`;
  content += vline(RX, RSY[0] + 22, RSY[1] - PH / 2);
  content += pill(RX, "Enter email + password", RSY[1], NAVY);
  content += vline(RX, RSY[1] + PH / 2, RSY[2] - PH / 2);
  content += pill(RX, "Zod Schema Validation", RSY[2], TEAL);
  content += vline(RX, RSY[2] + PH / 2, RSY[3] - DH);
  // Decision: Valid?
  content += diamond(RX, "Valid?", RSY[3]);
  content += `<text x="${RX + 14}" y="${RSY[3] + DH + 24}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Yes</text>`;
  content += vline(RX, RSY[3] + DH, RSY[4] - PH / 2);
  // No → right error box
  const rErr1x = RX + DW;
  content += hline(rErr1x, rErr1x + 20, RSY[3]);
  content += `<text x="${rErr1x + 24}" y="${RSY[3] - 8}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">No</text>`;
  content += errBox("Validation error", "400 Bad Request", RSY[3], "R", RX);

  // Check duplicate email
  content += pill(RX, "Check Duplicate Email (DB)", RSY[4], NAVY2);
  content += vline(RX, RSY[4] + PH / 2, RSY[5] - DH);
  // Decision: Unique?
  content += diamond(RX, "Unique?", RSY[5]);
  content += `<text x="${RX + 14}" y="${RSY[5] + DH + 24}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Yes</text>`;
  content += vline(RX, RSY[5] + DH, RSY[6] - PH / 2);
  content += hline(RX + DW, RX + DW + 20, RSY[5]);
  content += `<text x="${RX + DW + 24}" y="${RSY[5] - 8}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">No</text>`;
  content += errBox("Email taken", "409 Conflict", RSY[5], "R", RX);

  content += pill(RX, "bcrypt Hash Password (12 rounds)", RSY[6], TEAL);
  content += vline(RX, RSY[6] + PH / 2, RSY[7] - PH / 2);
  content += pill(RX, "INSERT INTO users", RSY[7], NAVY);
  content += vline(RX, RSY[7] + PH / 2, RSY[8] - PH / 2);
  content += pill(RX, "Issue httpOnly Session Cookie", RSY[8], TEAL2);
  content += vline(RX, RSY[8] + PH / 2, RSY[9] - PH / 2);
  content += pill(RX, "Redirect → /chat", RSY[9], NAVY2);
  content += vline(RX, RSY[9] + PH / 2, RSY[9] + PH / 2 + 40);
  content += `<circle cx="${RX}" cy="${RSY[9] + PH / 2 + 64}" r="20" fill="${DARK}"/>`;
  content += `<circle cx="${RX}" cy="${RSY[9] + PH / 2 + 64}" r="28" fill="none" stroke="${DARK}" stroke-width="3"/>`;

  // ── LOGIN FLOW ────────────────────────────────────────────────
  const LSY = [168, 260, 352, 490, 620, 750, 900, 1050, 1180, 1330, 1460];
  content += `<circle cx="${LX}" cy="${LSY[0]}" r="22" fill="${TEAL}"/>`;
  content += vline(LX, LSY[0] + 22, LSY[1] - PH / 2);
  content += pill(LX, "Enter email + password", LSY[1], NAVY);
  content += vline(LX, LSY[1] + PH / 2, LSY[2] - PH / 2);
  content += pill(LX, "Zod Schema Validation", LSY[2], TEAL);
  content += vline(LX, LSY[2] + PH / 2, LSY[3] - DH);
  // Decision: Valid?
  content += diamond(LX, "Valid?", LSY[3]);
  content += `<text x="${LX + 14}" y="${LSY[3] + DH + 24}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Yes</text>`;
  content += vline(LX, LSY[3] + DH, LSY[4] - PH / 2);
  // No → left error box
  content += hline(LX - DW - 20, LX - DW, LSY[3]);
  content += `<text x="${LX - DW - 56}" y="${LSY[3] - 8}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">No</text>`;
  content += errBox("Validation error", "400 Bad Request", LSY[3], "L", LX);

  // Lookup user in DB
  content += pill(LX, "SELECT user FROM users WHERE email", LSY[4], NAVY2);
  content += vline(LX, LSY[4] + PH / 2, LSY[5] - DH);
  // Decision: User exists?
  content += diamond(LX, "Found?", LSY[5]);
  content += `<text x="${LX + 14}" y="${LSY[5] + DH + 24}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Yes</text>`;
  content += vline(LX, LSY[5] + DH, LSY[6] - PH / 2);
  content += hline(LX - DW - 20, LX - DW, LSY[5]);
  content += `<text x="${LX - DW - 90}" y="${LSY[5] - 8}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">No</text>`;
  content += errBox("Invalid credentials", "401 Unauthorized", LSY[5], "L", LX);

  // bcrypt compare
  content += pill(LX, "bcrypt.compare(input, hash)", LSY[6], TEAL);
  content += vline(LX, LSY[6] + PH / 2, LSY[7] - DH);
  // Decision: Match?
  content += diamond(LX, "Match?", LSY[7]);
  content += `<text x="${LX + 14}" y="${LSY[7] + DH + 24}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Yes</text>`;
  content += vline(LX, LSY[7] + DH, LSY[8] - PH / 2);
  content += hline(LX - DW - 20, LX - DW, LSY[7]);
  content += `<text x="${LX - DW - 90}" y="${LSY[7] - 8}" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">No</text>`;
  content += errBox("Wrong password", "401 Unauthorized", LSY[7], "L", LX);

  // Issue session & redirect
  content += pill(LX, "Issue httpOnly Session Cookie", LSY[8], TEAL2);
  content += vline(LX, LSY[8] + PH / 2, LSY[9] - PH / 2);
  content += pill(LX, "Redirect → /chat", LSY[9], NAVY2);
  content += vline(LX, LSY[9] + PH / 2, LSY[9] + PH / 2 + 40);
  content += `<circle cx="${LX}" cy="${LSY[9] + PH / 2 + 64}" r="20" fill="${DARK}"/>`;
  content += `<circle cx="${LX}" cy="${LSY[9] + PH / 2 + 64}" r="28" fill="none" stroke="${DARK}" stroke-width="3"/>`;

  await svgToPng(svgWrap(W, H, content), "fig-11-1-activity-auth.png");
}

/* ─── Fig 11.2: Activity Chat ─── */
async function fig112() {
  // Spec: POST → Open SSE → Build history → Call GPT-4o → Stream tokens → [TOOL_READY]? → Parse → File uploaded? → Mode A/B → Execute → Store → Result card → 24h delete
  const W = 1200, H = 1800;
  const CX = 500, RBX = 1020;
  const PW = 480, PH = 58, PR2 = 29;
  const DW = 220, DH = 44;

  const pill = (lbl: string, y: number, c = NAVY) =>
    `<rect x="${CX - PW / 2}" y="${y - PH / 2}" width="${PW}" height="${PH}" rx="${PR2}" fill="${c}"/>` +
    `<text x="${CX}" y="${y + 9}" text-anchor="middle" fill="${WHITE}" font-size="22" font-family="Arial,sans-serif">${lbl}</text>`;

  const pill2 = (lbl1: string, lbl2: string, y: number, c = NAVY) =>
    `<rect x="${CX - PW / 2}" y="${y - PH}" width="${PW}" height="${PH * 2}" rx="${PR2}" fill="${c}"/>` +
    `<text x="${CX}" y="${y - 4}" text-anchor="middle" fill="${WHITE}" font-size="21" font-family="Arial,sans-serif">${lbl1}</text>` +
    `<text x="${CX}" y="${y + 24}" text-anchor="middle" fill="${WHITE}" font-size="21" font-family="Arial,sans-serif">${lbl2}</text>`;

  const diamond = (lbl: string, y: number) =>
    `<polygon points="${CX},${y - DH} ${CX + DW},${y} ${CX},${y + DH} ${CX - DW},${y}" fill="${AMBER}" stroke="${DARK}" stroke-width="2.5"/>` +
    `<text x="${CX}" y="${y + 9}" text-anchor="middle" fill="${DARK}" font-size="20" font-family="Arial,sans-serif" font-weight="bold">${lbl}</text>`;

  const branchBox = (lbl: string, y: number, w = 240, h = 50) =>
    `<rect x="${RBX - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="10" fill="${GRAY}" stroke="${DARK}" stroke-width="2"/>` +
    `<text x="${RBX}" y="${y + 8}" text-anchor="middle" fill="${DARK}" font-size="20" font-family="Arial,sans-serif">${lbl}</text>`;

  const vline = (y1: number, y2: number) => `<line x1="${CX}" y1="${y1}" x2="${CX}" y2="${y2}" stroke="${DARK}" stroke-width="2.5"/>`;

  let content = `<text x="${W / 2}" y="44" text-anchor="middle" fill="${NAVY}" font-size="30" font-family="Arial,sans-serif" font-weight="bold">Figure 11.2 — Activity Diagram: AI Chat PDF Processing Flow</text>`;

  // START
  content += `<circle cx="${CX}" cy="90" r="22" fill="${NAVY}"/>`;
  content += vline(112, 138);

  // Step 1: User types
  content += pill("User types natural language request in chat input", 165, NAVY);
  content += vline(194, 220);

  // Step 2: POST request
  content += pill("POST /api/openai/conversations/:id/messages", 247, TEAL);
  content += vline(276, 302);

  // Step 3: Open SSE
  content += pill("Open SSE connection — Content-Type: text/event-stream", 329, NAVY2);
  content += vline(358, 384);

  // Step 4: Build history
  content += pill("Build conversation history (last N messages from PostgreSQL)", 411, TEAL);
  content += vline(440, 466);

  // Step 5: Call GPT-4o
  content += pill("Call OpenAI GPT-4o with DECISION TABLE system prompt", 493, NAVY);
  content += vline(522, 548);

  // Step 6: Stream tokens
  content += pill("Stream response tokens via SSE to client", 575, TEAL2);
  content += vline(604, 640);

  // Decision 1: [TOOL_READY] detected?
  content += diamond("[TOOL_READY] signal detected?", 684);
  content += `<text x="${CX + 14}" y="${684 + DH + 22}" fill="${DARK}" font-size="21" font-family="Arial,sans-serif">Yes</text>`;
  content += vline(728, 758);
  // No branch → end
  content += `<line x1="${CX - DW}" y1="684" x2="${CX - 370}" y2="684" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<text x="${CX - DW - 12}" y="672" text-anchor="end" fill="${DARK}" font-size="21" font-family="Arial,sans-serif">No</text>`;
  content += `<rect x="${CX - 510}" y="660" width="140" height="48" rx="10" fill="${GRAY}" stroke="${DARK}" stroke-width="2"/>`;
  content += `<text x="${CX - 440}" y="689" text-anchor="middle" fill="${DARK}" font-size="20" font-family="Arial,sans-serif">Display AI</text>`;
  content += `<text x="${CX - 440}" y="709" text-anchor="middle" fill="${DARK}" font-size="20" font-family="Arial,sans-serif">text reply</text>`;
  content += `<line x1="${CX - 440}" y1="708" x2="${CX - 440}" y2="1760" stroke="${DARK}" stroke-width="2.5" stroke-dasharray="8,4"/>`;
  content += `<line x1="${CX - 440}" y1="1760" x2="${CX}" y2="1760" stroke="${DARK}" stroke-width="2.5" stroke-dasharray="8,4"/>`;

  // Step 7: Parse
  content += pill("Parse: toolId, params, fileIds from [TOOL_READY] signal", 785, TEAL);
  content += vline(814, 850);

  // Decision 2: File uploaded?
  content += diamond("Required file already uploaded?", 894);
  content += `<text x="${CX + 14}" y="${894 + DH + 22}" fill="${DARK}" font-size="21" font-family="Arial,sans-serif">Yes</text>`;
  content += vline(938, 968);
  // No branch (right)
  content += `<line x1="${CX + DW}" y1="894" x2="${RBX - 120}" y2="894" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<text x="${CX + DW + 14}" y="882" fill="${DARK}" font-size="21" font-family="Arial,sans-serif">No</text>`;
  content += branchBox("Emit [OPTIONS]", 872, 240, 44);
  content += `<line x1="${RBX}" y1="894" x2="${RBX}" y2="940" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<rect x="${RBX - 120}" y="940" width="240" height="44" rx="10" fill="${GRAY}" stroke="${DARK}" stroke-width="2"/>`;
  content += `<text x="${RBX}" y="967" text-anchor="middle" fill="${DARK}" font-size="20" font-family="Arial,sans-serif">User uploads → multer</text>`;
  content += `<line x1="${RBX}" y1="984" x2="${RBX}" y2="1040" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<line x1="${RBX}" y1="1040" x2="${CX}" y2="1040" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<text x="${RBX + 14}" y="1038" fill="${DARK}" font-size="19" font-family="Arial,sans-serif">↑ loop</text>`;

  // Step 8: Validate params
  content += pill("Validate params (Zod schema)", 995, NAVY2);
  content += vline(1024, 1060);

  // Decision 3: Mode A or B?
  content += diamond("Mode A (merge) or Mode B (fan-out)?", 1104);
  // Mode A left
  content += `<line x1="${CX - DW}" y1="1104" x2="${CX - 350}" y2="1104" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<text x="${CX - DW - 12}" y="1092" text-anchor="end" fill="${DARK}" font-size="20" font-family="Arial,sans-serif">Mode A</text>`;
  content += `<rect x="${CX - 490}" y="1082" width="140" height="44" rx="10" fill="${GRAY}" stroke="${DARK}" stroke-width="2"/>`;
  content += `<text x="${CX - 420}" y="1109" text-anchor="middle" fill="${DARK}" font-size="20" font-family="Arial,sans-serif">Execute once</text>`;
  content += `<line x1="${CX - 420}" y1="1126" x2="${CX - 420}" y2="1220" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<line x1="${CX - 420}" y1="1220" x2="${CX - 140}" y2="1220" stroke="${DARK}" stroke-width="2.5"/>`;
  // Mode B right — fork/join
  content += `<line x1="${CX + DW}" y1="1104" x2="${CX + 350}" y2="1104" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<text x="${CX + DW + 14}" y="1092" fill="${DARK}" font-size="20" font-family="Arial,sans-serif">Mode B</text>`;
  content += `<rect x="${CX + 210}" y="1082" width="280" height="44" rx="10" fill="${GRAY}" stroke="${DARK}" stroke-width="2"/>`;
  content += `<text x="${CX + 350}" y="1109" text-anchor="middle" fill="${DARK}" font-size="20" font-family="Arial,sans-serif">Fan-out: one job per file</text>`;
  content += `<line x1="${CX + 350}" y1="1126" x2="${CX + 350}" y2="1220" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<line x1="${CX + 350}" y1="1220" x2="${CX + 140}" y2="1220" stroke="${DARK}" stroke-width="2.5"/>`;
  // Join bar
  content += `<rect x="${CX - 140}" y="1220" width="280" height="10" rx="5" fill="${DARK}"/>`;
  content += `<text x="${CX}" y="1212" text-anchor="middle" fill="${DARK}" font-size="18" font-family="Arial,sans-serif" font-style="italic">JOIN</text>`;
  content += vline(1230, 1258);

  // Post-join: Execute
  content += pill("Execute PDF Tool (pdf-lib / LibreOffice / Tesseract)", 1285, NAVY);
  content += vline(1314, 1340);

  // Store output
  content += pill2("Write to uploads/ · INSERT INTO files · UPDATE jobs status=completed", "outputFileId = newFile.id", 1394, TEAL);
  content += vline(1428, 1454);

  // SSE result
  content += pill("SSE: emit download URL + ✅ success message", 1481, NAVY2);
  content += vline(1510, 1536);

  // Result card
  content += pill("Client renders ✅ result card: تحميل / معاينة / مشاركة", 1563, TEAL2);
  content += vline(1592, 1618);

  // 24h cron
  content += pill("24h cron: DELETE file from disk + DELETE from files table", 1645, TEAL);
  content += vline(1674, 1706);

  // END
  content += `<circle cx="${CX}" cy="1730" r="18" fill="${DARK}"/>`;
  content += `<circle cx="${CX}" cy="1730" r="28" fill="none" stroke="${DARK}" stroke-width="3"/>`;

  await svgToPng(svgWrap(W, H, content), "fig-11-2-activity-chat.png");
}

/* ─── Fig 11.3: Activity LaTeX ─── */
async function fig113() {
  // Full spec flow: open doc → connect → fork(edit+CRDT+broadcast) → join → debounce → persist → NovaTex AI → Smart Apply → KaTeX
  const W = 1400, H = 1780;
  const LAX = 300, LBX = 840;
  const MX = 570;
  const PW = 310, PH = 58, SPW = 760;
  const DW = 200, DH = 44;

  const lanePill = (lbl: string, cx: number, y: number, c: string) =>
    `<rect x="${cx - PW / 2}" y="${y - PH / 2}" width="${PW}" height="${PH}" rx="29" fill="${c}"/>` +
    `<text x="${cx}" y="${y + 9}" text-anchor="middle" fill="${WHITE}" font-size="22" font-family="Arial,sans-serif">${lbl}</text>`;

  const sharedPill = (lbl: string, y: number, c: string) =>
    `<rect x="${MX - SPW / 2}" y="${y - PH / 2}" width="${SPW}" height="${PH}" rx="29" fill="${c}"/>` +
    `<text x="${MX}" y="${y + 9}" text-anchor="middle" fill="${WHITE}" font-size="22" font-family="Arial,sans-serif">${lbl}</text>`;

  const sharedPill2 = (lbl1: string, lbl2: string, y: number, c: string) =>
    `<rect x="${MX - SPW / 2}" y="${y - PH}" width="${SPW}" height="${PH * 2}" rx="29" fill="${c}"/>` +
    `<text x="${MX}" y="${y - 4}" text-anchor="middle" fill="${WHITE}" font-size="21" font-family="Arial,sans-serif">${lbl1}</text>` +
    `<text x="${MX}" y="${y + 24}" text-anchor="middle" fill="${WHITE}" font-size="21" font-family="Arial,sans-serif">${lbl2}</text>`;

  const diamond = (lbl: string, y: number) =>
    `<polygon points="${MX},${y - DH} ${MX + DW},${y} ${MX},${y + DH} ${MX - DW},${y}" fill="${AMBER}" stroke="${DARK}" stroke-width="2.5"/>` +
    `<text x="${MX}" y="${y + 9}" text-anchor="middle" fill="${DARK}" font-size="21" font-family="Arial,sans-serif" font-weight="bold">${lbl}</text>`;

  const vline = (x: number, y1: number, y2: number) => `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${DARK}" stroke-width="2.5"/>`;

  let content = `<text x="${W / 2}" y="44" text-anchor="middle" fill="${NAVY}" font-size="30" font-family="Arial,sans-serif" font-weight="bold">Figure 11.3 — Activity Diagram: LaTeX Real-Time Collaboration</text>`;

  // Swimlane headers (shown during parallel section)
  content += `<rect x="50" y="440" width="480" height="48" rx="8" fill="${NAVY}"/>`;
  content += `<text x="${LAX}" y="472" text-anchor="middle" fill="${WHITE}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">User A (Editor)</text>`;
  content += `<rect x="600" y="440" width="480" height="48" rx="8" fill="${TEAL}"/>`;
  content += `<text x="${LBX}" y="472" text-anchor="middle" fill="${WHITE}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">User B (Collaborator)</text>`;
  content += `<line x1="590" y1="440" x2="590" y2="760" stroke="${DARK}" stroke-width="2" stroke-dasharray="10,5"/>`;

  // ── START ──────────────────────────────────────────────────────
  content += `<circle cx="${MX}" cy="90" r="22" fill="${NAVY}"/>`;
  content += vline(MX, 112, 138);

  // Shared: Open document
  content += sharedPill2("Open document → GET /api/documents/:id", "Load Y.Doc binary state from PostgreSQL", 180, NAVY);
  content += vline(MX, 214, 242);

  // Shared: Connect websocket
  content += sharedPill("Connect to y-websocket server", 270, TEAL);
  content += vline(MX, 299, 336);

  // FORK bar
  content += `<rect x="100" y="336" width="940" height="10" rx="5" fill="${DARK}"/>`;
  content += `<text x="${MX}" y="328" text-anchor="middle" fill="${DARK}" font-size="19" font-family="Arial,sans-serif" font-style="italic">── FORK: concurrent editing lanes ──</text>`;
  content += vline(LAX, 346, 380);
  content += vline(LBX, 346, 380);

  // User A lane
  content += lanePill("Types in Monaco Editor", LAX, 408, NAVY);
  content += vline(LAX, 437, 464);
  content += lanePill("Y.Doc local CRDT update", LAX, 492, NAVY2);
  content += vline(LAX, 521, 548);
  content += lanePill("Broadcast via WebSocket", LAX, 576, NAVY);
  content += vline(LAX, 605, 634);

  // User B lane
  content += lanePill("Types in Monaco Editor", LBX, 408, TEAL);
  content += vline(LBX, 437, 464);
  content += lanePill("Y.Doc local CRDT update", LBX, 492, TEAL2);
  content += vline(LBX, 521, 548);
  content += lanePill("Broadcast via WebSocket", LBX, 576, TEAL);
  content += vline(LBX, 605, 634);

  // JOIN bar
  content += `<rect x="100" y="634" width="940" height="10" rx="5" fill="${DARK}"/>`;
  content += `<text x="${MX}" y="660" text-anchor="middle" fill="${DARK}" font-size="19" font-family="Arial,sans-serif" font-style="italic">── JOIN: Yjs CRDT guarantees both Y.Doc instances converge — no conflicts ──</text>`;
  content += vline(MX, 644, 680);

  // y-websocket merge
  content += sharedPill("y-websocket broadcasts merged state to all clients", 706, TEAL);
  content += vline(MX, 735, 768);

  // Decision: 2s debounce
  content += diamond("2s debounce timer fired?", 812);
  content += `<text x="${MX + 14}" y="${812 + DH + 22}" fill="${DARK}" font-size="21" font-family="Arial,sans-serif">Yes</text>`;
  content += vline(MX, 856, 890);
  // No branch
  content += `<line x1="${MX + DW}" y1="812" x2="${MX + 310}" y2="812" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<text x="${MX + DW + 16}" y="800" fill="${DARK}" font-size="21" font-family="Arial,sans-serif">No</text>`;
  content += `<rect x="${MX + 310}" y="786" width="220" height="52" rx="10" fill="${GRAY}" stroke="${DARK}" stroke-width="2"/>`;
  content += `<text x="${MX + 420}" y="818" text-anchor="middle" fill="${DARK}" font-size="21" font-family="Arial,sans-serif">Loop: wait</text>`;

  // Persist
  content += sharedPill2("PUT /api/documents/:id", "Save Y.Doc binary state to PostgreSQL (yjs_state)", 950, NAVY2);
  content += vline(MX, 984, 1018);

  // NovaTex AI request
  content += sharedPill("User clicks AI button → NovaTex AI suggestion", 1044, TEAL2);
  content += vline(MX, 1073, 1106);
  content += sharedPill2("POST /api/ai → OpenAI GPT-4o with LaTeX context", "AI returns LaTeX suggestion text", 1148, NAVY);
  content += vline(MX, 1182, 1220);

  // Smart Apply decision
  content += diamond("Smart Apply: Append or Replace?", 1264);
  content += `<text x="${MX + 14}" y="${1264 + DH + 22}" fill="${DARK}" font-size="21" font-family="Arial,sans-serif">Append</text>`;
  content += vline(MX, 1308, 1352);
  content += `<rect x="${MX - SPW / 2}" y="${1352 - PH / 2}" width="${SPW / 2 - 10}" height="${PH}" rx="14" fill="${NAVY2}"/>`;
  content += `<text x="${MX - SPW / 4}" y="${1361}" text-anchor="middle" fill="${WHITE}" font-size="20" font-family="Arial,sans-serif">Y.Doc.applyUpdate</text>`;
  content += `<text x="${MX - SPW / 4}" y="${1381}" text-anchor="middle" fill="${WHITE}" font-size="20" font-family="Arial,sans-serif">(appendDelta)</text>`;
  // Replace branch
  content += `<line x1="${MX + DW}" y1="1264" x2="${MX + 310}" y2="1264" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<text x="${MX + DW + 16}" y="1252" fill="${DARK}" font-size="21" font-family="Arial,sans-serif">Replace</text>`;
  content += `<rect x="${MX + 310}" y="1242" width="220" height="44" rx="10" fill="${GRAY}" stroke="${DARK}" stroke-width="2"/>`;
  content += `<text x="${MX + 420}" y="1268" text-anchor="middle" fill="${DARK}" font-size="20" font-family="Arial,sans-serif">Y.Doc.applyUpdate</text>`;
  content += `<line x1="${MX + 420}" y1="1286" x2="${MX + 420}" y2="1380" stroke="${DARK}" stroke-width="2.5"/>`;
  content += `<line x1="${MX + 420}" y1="1380" x2="${MX}" y2="1380" stroke="${DARK}" stroke-width="2.5"/>`;
  // Join after applyUpdate
  content += vline(MX, 1380, 1418);

  // KaTeX re-render
  content += sharedPill("KaTeX re-renders live preview (&lt; 2ms) for all collaborators", 1444, NAVY);
  content += vline(MX, 1473, 1508);

  // End node
  content += `<circle cx="${MX}" cy="1530" r="18" fill="${DARK}"/>`;
  content += `<circle cx="${MX}" cy="1530" r="28" fill="none" stroke="${DARK}" stroke-width="3"/>`;

  await svgToPng(svgWrap(W, H, content), "fig-11-3-activity-latex.png");
}

/* ─── Fig 12.1: V-Model ─── */
async function fig151() {
  const W = 1600, H = 920;
  let content = `<text x="${W / 2}" y="50" text-anchor="middle" fill="${NAVY}" font-size="36" font-family="Arial,sans-serif" font-weight="bold">Figure 15.1 — V-Model Testing Strategy</text>`;

  const BW = 210, BH = 82;
  const left = [
    { cx: 120,  cy: 120, lbl: "Requirements\nSpecification", c: NAVY  },
    { cx: 300,  cy: 260, lbl: "System\nDesign",              c: NAVY  },
    { cx: 480,  cy: 400, lbl: "Architecture\nDesign",        c: NAVY2 },
    { cx: 660,  cy: 540, lbl: "Module\nDesign",              c: NAVY2 },
  ];
  const coding = { cx: 800, cy: 680 };
  const right = [
    { cx: 940,  cy: 540, lbl: "Unit\nTesting",          c: TEAL2 },
    { cx: 1120, cy: 400, lbl: "Integration\nTesting",   c: TEAL  },
    { cx: 1300, cy: 260, lbl: "System\nTesting",        c: TEAL  },
    { cx: 1480, cy: 120, lbl: "User Acceptance\nTesting", c: TEAL },
  ];

  // ── STEP 1: Validation arrows (drawn first, under boxes) ───────────
  left.forEach((l, i) => {
    const r = right[3 - i];
    content += `<line x1="${l.cx + BW / 2}" y1="${l.cy}" x2="${r.cx - BW / 2}" y2="${r.cy}" stroke="${AMBER}" stroke-width="2.5" stroke-dasharray="14,7"/>`;
    const mx = (l.cx + r.cx) / 2;
    const my = (l.cy + r.cy) / 2 - 16;
    content += `<text x="${mx}" y="${my}" text-anchor="middle" fill="${AMBER}" font-size="22" font-family="Arial,sans-serif" font-weight="bold">validates</text>`;
  });

  // ── STEP 2: V diagonal lines ────────────────────────────────────────
  left.forEach((l, i) => {
    const next = i < left.length - 1 ? left[i + 1] : { cx: coding.cx, cy: coding.cy };
    const nextCy = i < left.length - 1 ? (left[i + 1].cy - BH / 2) : (coding.cy - BH / 2 + 4);
    content += `<line x1="${l.cx}" y1="${l.cy + BH / 2}" x2="${next.cx}" y2="${nextCy}" stroke="${DARK}" stroke-width="3"/>`;
  });
  [coding as { cx: number; cy: number }, ...right.slice(0, -1) as { cx: number; cy: number }[]].forEach((r, i) => {
    const next = right[i];
    content += `<line x1="${r.cx}" y1="${r.cy - BH / 2 + 4}" x2="${next.cx}" y2="${next.cy + BH / 2}" stroke="${DARK}" stroke-width="3"/>`;
  });

  // ── STEP 3: Boxes on top ────────────────────────────────────────────
  const drawBox = (cx: number, cy: number, lbl: string, c: string) => {
    content += `<rect x="${cx - BW / 2}" y="${cy - BH / 2}" width="${BW}" height="${BH}" rx="10" fill="${c}"/>`;
    lbl.split("\n").forEach((l, i, arr) => {
      const ty = arr.length === 1 ? cy + 8 : cy - 12 + i * 30;
      content += `<text x="${cx}" y="${ty}" text-anchor="middle" fill="${WHITE}" font-size="24" font-family="Arial,sans-serif" font-weight="bold">${l}</text>`;
    });
  };

  left.forEach(l => drawBox(l.cx, l.cy, l.lbl, l.c));
  right.forEach(r => drawBox(r.cx, r.cy, r.lbl, r.c));

  // Coding box
  content += `<rect x="${coding.cx - BW / 2}" y="${coding.cy - BH / 2}" width="${BW}" height="${BH}" rx="10" fill="${AMBER}"/>`;
  content += `<text x="${coding.cx}" y="${coding.cy - 10}" text-anchor="middle" fill="${DARK}" font-size="26" font-family="Arial,sans-serif" font-weight="bold">Coding</text>`;
  content += `<text x="${coding.cx}" y="${coding.cy + 20}" text-anchor="middle" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Implementation</text>`;

  // ── Deliverable labels ───────────────────────────────────────────────
  const deliverables = [
    "38 FRs + 22 NFRs",
    "5-Layer Architecture",
    "OpenAPI + ERD + Orval codegen",
    "Zod schemas + component APIs",
  ];
  left.forEach((l, i) => {
    content += `<text x="${l.cx - BW / 2 - 12}" y="${l.cy + 8}" text-anchor="end" fill="${DARK}" font-size="20" font-family="Arial,sans-serif" font-style="italic">${deliverables[i]}</text>`;
  });

  const testDeliverables = [
    "Jest unit tests (48 tests)",
    "API integration tests",
    "Load test: 500 concurrent",
    "UAT: Dr. Ayatallah + users",
  ];
  right.forEach((r, i) => {
    content += `<text x="${r.cx + BW / 2 + 12}" y="${r.cy + 8}" text-anchor="start" fill="${DARK}" font-size="20" font-family="Arial,sans-serif" font-style="italic">${testDeliverables[i]}</text>`;
  });

  // Legend
  content += `<line x1="540" y1="862" x2="590" y2="862" stroke="${AMBER}" stroke-width="2.5" stroke-dasharray="10,5"/>`;
  content += `<text x="600" y="870" fill="${DARK}" font-size="22" font-family="Arial,sans-serif">Validation arrow — each design phase validates its corresponding test phase</text>`;

  await svgToPng(svgWrap(W, H, content), "fig-15-1-vmodel.png");
}

/* ─── Fig 13.1: Performance Chart ─── */
async function fig161() {
  const metrics = [
    { label: "AI Intent\nLatency", actual: 2.1, target: 3.0 },
    { label: "PDF Compress\nTime", actual: 4.8, target: 8.0 },
    { label: "LaTeX Preview\nRender", actual: 1.4, target: 2.0 },
    { label: "Pebble\nResponse", actual: 2.8, target: 4.0 },
    { label: "SSE First\nByte", actual: 0.3, target: 1.0 },
    { label: "PDF to Word\nConvert", actual: 7.2, target: 8.0 },
  ];
  const W = 1300, totalH = 600;
  const chartX = 110, chartY = 80, chartH = 430, maxY = 8;
  const barW = 38, gap = 180;
  let content = title("Figure 16.1 — System Performance: Actual Results vs. NFR Targets", W / 2, 45, 21, NAVY, W);

  // Y-axis line
  content += `<line x1="${chartX}" y1="${chartY}" x2="${chartX}" y2="${chartY + chartH}" stroke="${DARK}" stroke-width="2"/>`;
  // X-axis baseline
  content += `<line x1="${chartX}" y1="${chartY + chartH}" x2="${chartX + metrics.length * gap + 40}" y2="${chartY + chartH}" stroke="${DARK}" stroke-width="2"/>`;
  // Y-axis label
  content += `<text transform="rotate(-90)" x="${-(chartY + chartH / 2)}" y="28" text-anchor="middle" fill="${DARK}" font-size="15" font-family="Arial,sans-serif">Time (seconds)</text>`;

  // Gridlines every 1s
  for (let v = 0; v <= maxY; v++) {
    const gy = chartY + chartH - (v / maxY) * chartH;
    const isMajor = v % 2 === 0;
    content += `<line x1="${chartX}" y1="${gy}" x2="${chartX + metrics.length * gap + 40}" y2="${gy}" stroke="${isMajor ? "#ccc" : "#eee"}" stroke-width="${isMajor ? 1.2 : 0.7}"/>`;
    content += `<text x="${chartX - 8}" y="${gy + 5}" text-anchor="end" fill="${DARK}" font-size="${isMajor ? 15 : 13}" font-family="Arial,sans-serif" font-weight="${isMajor ? "bold" : "normal"}">${v}s</text>`;
  }

  metrics.forEach((m, i) => {
    const gx = chartX + 30 + i * gap;
    const cappedTarget = Math.min(m.target, maxY);
    const ah = (m.actual / maxY) * chartH;
    const th = (cappedTarget / maxY) * chartH;

    // NFR target bar (light teal, semi-transparent)
    content += `<rect x="${gx}" y="${chartY + chartH - th}" width="${barW}" height="${th}" rx="4" fill="${TEAL}" opacity="0.3" stroke="${TEAL}" stroke-width="1"/>`;
    content += `<text x="${gx + barW / 2}" y="${chartY + chartH - th - 7}" text-anchor="middle" fill="${TEAL}" font-size="13" font-family="Arial,sans-serif">${m.target}s NFR</text>`;

    // Actual bar (solid dark navy)
    content += `<rect x="${gx + barW + 10}" y="${chartY + chartH - ah}" width="${barW}" height="${ah}" rx="4" fill="${NAVY}" stroke="${NAVY}" stroke-width="1"/>`;
    content += `<text x="${gx + barW + 10 + barW / 2}" y="${chartY + chartH - ah - 7}" text-anchor="middle" fill="${NAVY}" font-size="14" font-family="Arial,sans-serif" font-weight="bold">${m.actual}s</text>`;

    // Green checkmark above actual bar
    content += `<text x="${gx + barW + 10 + barW / 2}" y="${chartY + chartH - ah - 24}" text-anchor="middle" fill="#27ae60" font-size="20" font-family="Arial,sans-serif">✓</text>`;

    // X-axis metric label
    const llines = m.label.split("\n");
    llines.forEach((ll, j) => {
      content += `<text x="${gx + barW + 5}" y="${chartY + chartH + 20 + j * 18}" text-anchor="middle" fill="${DARK}" font-size="14" font-family="Arial,sans-serif">${ll}</text>`;
    });
  });

  // Legend
  const legX = chartX + 20, legY = totalH - 38;
  content += `<rect x="${legX}" y="${legY}" width="18" height="16" fill="${TEAL}" opacity="0.3" stroke="${TEAL}" stroke-width="1"/>`;
  content += `<text x="${legX + 24}" y="${legY + 12}" fill="${DARK}" font-size="14" font-family="Arial,sans-serif">NFR Target (threshold)</text>`;
  content += `<rect x="${legX + 210}" y="${legY}" width="18" height="16" fill="${NAVY}"/>`;
  content += `<text x="${legX + 234}" y="${legY + 12}" fill="${DARK}" font-size="14" font-family="Arial,sans-serif">Actual Measured Value</text>`;
  content += `<text x="${legX + 440}" y="${legY + 12}" fill="#27ae60" font-size="14" font-family="Arial,sans-serif" font-weight="bold">✓  All 6 metrics meet their NFR targets</text>`;

  const svg = svgWrap(W, totalH, content);
  await svgToPng(svg, "fig-16-1-performance.png");
}

/* ─── Fig 13.2: Before/After ─── */
async function fig162() {
  const W = 1400, H = 750;
  const colW = 580, gapW = 80, startX = 40;
  const rightX = startX + colW + gapW;
  const boxY = 80, boxH = 560;
  const lineH = 62;

  let content = title("Figure 16.2 — Before vs. After: Workflow Time Comparison", W / 2, 45, 21, NAVY, W);

  // LEFT COLUMN — Without Noversa AI
  content += `<rect x="${startX}" y="${boxY}" width="${colW}" height="${boxH}" rx="12" fill="${WHITE}" stroke="#e74c3c" stroke-width="2"/>`;
  content += `<rect x="${startX}" y="${boxY}" width="${colW}" height="48" rx="12" fill="#e74c3c"/>`;
  content += `<rect x="${startX}" y="${boxY + 30}" width="${colW}" height="18" fill="#e74c3c"/>`;
  content += `<text x="${startX + colW / 2}" y="${boxY + 31}" text-anchor="middle" fill="${WHITE}" font-size="19" font-family="Arial,sans-serif" font-weight="bold">✗  Without Noversa AI</text>`;

  const beforeItems = [
    "Open browser → navigate to iLovePDF",
    "Upload PDF file → wait for upload",
    "Compress → wait for result → download",
    "Open ChatGPT → paste content for review",
    "Open OCR tool for Arabic text extraction",
    "Open Overleaf for LaTeX editing",
    "Lost context — repeat steps from memory",
  ];
  beforeItems.forEach((s, i) => {
    const iy = boxY + 66 + i * lineH;
    content += `<text x="${startX + 22}" y="${iy}" fill="#c0392b" font-size="18" font-family="Arial,sans-serif" font-weight="bold">✗</text>`;
    content += `<text x="${startX + 44}" y="${iy}" fill="${DARK}" font-size="17" font-family="Arial,sans-serif">${s}</text>`;
    if (i < beforeItems.length - 1) {
      content += `<line x1="${startX + 16}" y1="${iy + 14}" x2="${startX + colW - 16}" y2="${iy + 14}" stroke="#f5d5d5" stroke-width="1"/>`;
    }
  });

  // LEFT footer summary
  const footerY = boxY + boxH - 56;
  content += `<rect x="${startX + 10}" y="${footerY}" width="${colW - 20}" height="44" rx="6" fill="#fdf0f0" stroke="#e74c3c" stroke-width="1"/>`;
  content += `<text x="${startX + colW / 2}" y="${footerY + 27}" text-anchor="middle" fill="#c0392b" font-size="16" font-family="Arial,sans-serif" font-weight="bold">⏱  30–45 minutes  ·  3+ separate tools  ·  High cognitive load</text>`;

  // CENTER — Arrow + badge
  const arrowCX = startX + colW + gapW / 2;
  const arrowMidY = boxY + boxH / 2;
  content += `<polygon points="${startX + colW + 10},${arrowMidY - 16} ${startX + colW + 10},${arrowMidY + 16} ${rightX - 10},${arrowMidY}" fill="${AMBER}" stroke="#c8a530" stroke-width="2"/>`;
  content += `<rect x="${arrowCX - 72}" y="${arrowMidY - 62}" width="144" height="34" rx="8" fill="${AMBER}" stroke="#c8a530" stroke-width="1.5"/>`;
  content += `<text x="${arrowCX}" y="${arrowMidY - 38}" text-anchor="middle" fill="${DARK}" font-size="15" font-family="Arial,sans-serif" font-weight="bold">85% time saving</text>`;

  // RIGHT COLUMN — With Noversa AI
  content += `<rect x="${rightX}" y="${boxY}" width="${colW}" height="${boxH}" rx="12" fill="${WHITE}" stroke="${TEAL}" stroke-width="2"/>`;
  content += `<rect x="${rightX}" y="${boxY}" width="${colW}" height="48" rx="12" fill="${TEAL}"/>`;
  content += `<rect x="${rightX}" y="${boxY + 30}" width="${colW}" height="18" fill="${TEAL}"/>`;
  content += `<text x="${rightX + colW / 2}" y="${boxY + 31}" text-anchor="middle" fill="${WHITE}" font-size="19" font-family="Arial,sans-serif" font-weight="bold">✓  With Noversa AI</text>`;

  const afterItems = [
    "Open Noversa Chat — single browser tab",
    "Type: 'compress this PDF for me'",
    "Upload file when AI prompts (guided)",
    "AI auto-detects intent → runs tool",
    "SSE stream: real-time progress + download",
    "Switch to LaTeX editor in same platform",
    "Pebble AI handles study planning in CalmFlow",
  ];
  afterItems.forEach((s, i) => {
    const iy = boxY + 66 + i * lineH;
    content += `<text x="${rightX + 22}" y="${iy}" fill="${TEAL}" font-size="18" font-family="Arial,sans-serif" font-weight="bold">✓</text>`;
    content += `<text x="${rightX + 44}" y="${iy}" fill="${DARK}" font-size="17" font-family="Arial,sans-serif">${s}</text>`;
    if (i < afterItems.length - 1) {
      content += `<line x1="${rightX + 16}" y1="${iy + 14}" x2="${rightX + colW - 16}" y2="${iy + 14}" stroke="#d5f0eb" stroke-width="1"/>`;
    }
  });

  // RIGHT footer summary
  content += `<rect x="${rightX + 10}" y="${footerY}" width="${colW - 20}" height="44" rx="6" fill="#e8f8f5" stroke="${TEAL}" stroke-width="1"/>`;
  content += `<text x="${rightX + colW / 2}" y="${footerY + 27}" text-anchor="middle" fill="${TEAL}" font-size="16" font-family="Arial,sans-serif" font-weight="bold">⏱  &lt;5 minutes  ·  1 unified platform  ·  Zero context switching</text>`;

  const svg = svgWrap(W, H, content);
  await svgToPng(svg, "fig-16-2-before-after.png");
}

/* ─── Fig 13.3: AI Accuracy ─── */
async function fig163() {
  const cats = [
    { label: "compress_pdf", acc: 97 },
    { label: "merge_pdf", acc: 95 },
    { label: "split_pdf", acc: 94 },
    { label: "protect_pdf", acc: 98 },
    { label: "unlock_pdf", acc: 93 },
    { label: "rotate_pdf", acc: 96 },
    { label: "ocr_pdf (Arabic)", acc: 91 },
    { label: "pdf_to_word", acc: 94 },
    { label: "word_to_pdf", acc: 97 },
    { label: "extract_pages", acc: 95 },
    { label: "delete_pages", acc: 93 },
    { label: "watermark_pdf", acc: 96 },
    { label: "highlight_text", acc: 92 },
    { label: "pptx_to_pdf", acc: 95 },
    { label: "images_to_pdf", acc: 94 },
    { label: "remove_background", acc: 90 },
  ];
  const barH = 30, chartX = 200, chartW = 800, startY = 70;
  let content = title("Figure 16.3 — AI Intent Detection Accuracy by Category", 600, 45);
  content += `<line x1="${chartX}" y1="${startY}" x2="${chartX}" y2="${startY + cats.length * (barH + 8)}" stroke="${DARK}" stroke-width="1.5"/>`;
  content += `<line x1="${chartX}" y1="${startY + cats.length * (barH + 8)}" x2="${chartX + chartW}" y2="${startY + cats.length * (barH + 8)}" stroke="${DARK}" stroke-width="1.5"/>`;
  [70, 80, 90, 100].forEach(v => {
    const x = chartX + (v / 100) * chartW;
    content += `<line x1="${x}" y1="${startY}" x2="${x}" y2="${startY + cats.length * (barH + 8)}" stroke="#ddd" stroke-width="1"/>`;
    content += `<text x="${x}" y="${startY + cats.length * (barH + 8) + 18}" text-anchor="middle" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">${v}%</text>`;
  });
  cats.forEach((c, i) => {
    const y = startY + i * (barH + 8);
    const bw = (c.acc / 100) * chartW;
    const color = c.acc >= 96 ? TEAL : c.acc >= 93 ? NAVY2 : NAVY;
    content += `<text x="${chartX - 8}" y="${y + barH / 2 + 4}" text-anchor="end" fill="${DARK}" font-size="16" font-family="Arial,sans-serif">${c.label}</text>`;
    content += `<rect x="${chartX}" y="${y}" width="${bw}" height="${barH}" rx="4" fill="${color}"/>`;
    content += `<text x="${chartX + bw + 6}" y="${y + barH / 2 + 4}" fill="${DARK}" font-size="16" font-family="Arial,sans-serif" font-weight="bold">${c.acc}%</text>`;
  });
  const svg = svgWrap(1200, cats.length * 38 + 130, content);
  await svgToPng(svg, "fig-16-3-ai-accuracy.png");
}


/* ──────────────────────────────────────────────────────────────────────────
   USE CASE DIAGRAM HELPERS
────────────────────────────────────────────────────────────────────────── */
function ucActor(cx: number, cy: number, label: string): string {
  const lines = label.split('\n');
  let s = `<circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="${NAVY}" stroke-width="2.5"/>`;
  s += `<line x1="${cx}" y1="${cy+18}" x2="${cx}" y2="${cy+62}" stroke="${NAVY}" stroke-width="2.5"/>`;
  s += `<line x1="${cx-26}" y1="${cy+36}" x2="${cx+26}" y2="${cy+36}" stroke="${NAVY}" stroke-width="2.5"/>`;
  s += `<line x1="${cx}" y1="${cy+62}" x2="${cx-22}" y2="${cy+94}" stroke="${NAVY}" stroke-width="2.5"/>`;
  s += `<line x1="${cx}" y1="${cy+62}" x2="${cx+22}" y2="${cy+94}" stroke="${NAVY}" stroke-width="2.5"/>`;
  lines.forEach((l, i) => {
    s += `<text x="${cx}" y="${cy+116+i*22}" text-anchor="middle" fill="${DARK}" font-size="18" font-family="Arial,sans-serif" font-weight="bold">${l}</text>`;
  });
  return s;
}
function ucOval(cx: number, cy: number, text: string, rx = 110, ry = 36): string {
  let s = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${TEAL}" stroke="${NAVY}" stroke-width="2"/>`;
  const lines = text.split('\n'); const lh = 20;
  const sy = lines.length === 1 ? cy + 7 : cy - (lines.length - 1) * lh / 2 + 7;
  lines.forEach((l, i) => {
    s += `<text x="${cx}" y="${sy + i * lh}" text-anchor="middle" fill="${WHITE}" font-size="16" font-family="Arial,sans-serif" font-weight="bold">${l}</text>`;
  });
  return s;
}
function ucLine(x1: number, y1: number, x2: number, y2: number): string {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${DARK}" stroke-width="1.5"/>`;
}
function ucBound(bx: number, by: number, bw: number, bh: number, label: string): string {
  return `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="14" fill="${GRAY}" fill-opacity="0.4" stroke="${NAVY}" stroke-width="3" stroke-dasharray="18,8"/>`
    + `<text x="${bx + bw / 2}" y="${by - 10}" text-anchor="middle" fill="${NAVY}" font-size="20" font-family="Arial,sans-serif" font-weight="bold">\u00absystem\u00bb ${label}</text>`;
}

/* ─── Fig 12.1: System Overview Use Case Diagram ─── */
async function fig121(): Promise<void> {
  const W = 1800, H = 1100;
  let c = title("Figure 12.1 — Noversa Chat: Use Case Diagram (UC-01 to UC-10)", W / 2, 44, 22, NAVY, W);
  c += ucBound(220, 68, 1380, 980, "Noversa Chat Module");

  c += ucActor(110, 400, 'User');
  c += ucActor(1700, 230, 'AI\nEngine');
  c += ucActor(1700, 680, 'PDF\nWorker');

  const col1 = 500, col2 = 980;
  const rows = [170, 310, 450, 590, 730];

  c += ucOval(col1, rows[0], 'UC-01\nUpload PDF File');
  c += ucOval(col1, rows[1], 'UC-02\nSend AI Chat\nRequest');
  c += ucOval(col1, rows[2], 'UC-03\nCompress PDF');
  c += ucOval(col1, rows[3], 'UC-04\nMerge PDFs');
  c += ucOval(col1, rows[4], 'UC-05\nSplit PDF');
  c += ucOval(col2, rows[0], 'UC-06\nExtract Pages');
  c += ucOval(col2, rows[1], 'UC-07\nOCR PDF\n(Arabic/EN)');
  c += ucOval(col2, rows[2], 'UC-08\nConvert Format\n(DOCX/PPTX)');
  c += ucOval(col2, rows[3], 'UC-09\nDownload\nProcessed File');
  c += ucOval(col2, rows[4], 'UC-10\nView Job\nHistory');

  // User → all UC-01..10
  rows.forEach(ry => {
    c += ucLine(128, 448, col1 - 110, ry);
    c += ucLine(130, 452, col2 - 110, ry);
  });
  // AI Engine → UC-02
  c += ucLine(1672, 278, col1 + 110, 310);
  // PDF Worker → UC-03..UC-09
  [rows[2], rows[3], rows[4]].forEach(ry => c += ucLine(1672, 728, col1 + 110, ry));
  [rows[0], rows[1], rows[2], rows[3]].forEach(ry => c += ucLine(1674, 732, col2 + 110, ry));

  // Include: UC-03 includes UC-02
  c += `<line x1="${col1}" y1="${rows[2]-36}" x2="${col1}" y2="${rows[1]+36}" stroke="${NAVY}" stroke-width="1.5" stroke-dasharray="8,4"/>`;
  c += `<text x="${col1+8}" y="${(rows[1]+rows[2])/2+5}" fill="${NAVY}" font-size="13" font-family="Arial,sans-serif" font-style="italic">«include»</text>`;

  await svgToPng(svgWrap(W, H, c), "fig-12-1-usecase-overview.png");
}

/* ─── Fig 12.2: Noversa LaTeX Module Use Cases ─── */
async function fig122(): Promise<void> {
  const W = 1700, H = 900;
  let c = title("Figure 12.2 — Noversa LaTeX: Use Case Diagram (UC-11 to UC-18)", W / 2, 44, 22, NAVY, W);
  c += ucBound(200, 68, 1120, 790, "Noversa LaTeX Module");

  c += ucActor(100, 350, 'Author/\nUser');
  c += ucActor(100, 640, 'Collaborator');
  c += ucActor(1600, 280, 'NovaTeX AI\n(GPT-4o)');

  const col1 = 460, col2 = 920;
  const rows = [170, 310, 450, 590];

  c += ucOval(col1, rows[0], 'UC-11\nCreate LaTeX\nDocument');
  c += ucOval(col1, rows[1], 'UC-12\nEdit with\nMonaco');
  c += ucOval(col1, rows[2], 'UC-13\nLive KaTeX\nPreview');
  c += ucOval(col1, rows[3], 'UC-14\nGenerate LaTeX\n(NovaTeX AI)');
  c += ucOval(col2, rows[0], 'UC-15\nCollaborate\nReal-Time');
  c += ucOval(col2, rows[1], 'UC-16\nExport to Word\n(OMML)');
  c += ucOval(col2, rows[2], 'UC-17\nExport to PDF');
  c += ucOval(col2, rows[3], 'UC-18\nShare Document');

  // Author → all UC-11..18
  rows.forEach(ry => { c += ucLine(120, 398, col1 - 110, ry); c += ucLine(122, 402, col2 - 110, ry); });
  // Collaborator → UC-15, UC-18
  c += ucLine(120, 688, col2 - 110, 170);
  c += ucLine(120, 692, col2 - 110, 590);
  // NovaTeX AI → UC-14
  c += ucLine(1572, 328, col1 + 110, 590);

  // Include: UC-14 includes UC-12
  c += `<line x1="${col1}" y1="${rows[3]-36}" x2="${col1}" y2="${rows[1]+36}" stroke="${NAVY}" stroke-width="1.5" stroke-dasharray="8,4"/>`;
  c += `<text x="${col1+8}" y="${(rows[1]+rows[3])/2+5}" fill="${NAVY}" font-size="13" font-family="Arial,sans-serif" font-style="italic">«include»</text>`;

  await svgToPng(svgWrap(W, H, c), "fig-12-2-usecase-pdfchat.png");
}

/* ─── Fig 12.3: Noversa CalmFlow Use Cases ─── */
async function fig123(): Promise<void> {
  const W = 1500, H = 760;
  let c = title("Figure 12.3 — Noversa CalmFlow: Use Case Diagram (UC-19 to UC-24)", W / 2, 44, 22, NAVY, W);
  c += ucBound(200, 68, 860, 650, "Noversa CalmFlow Module");

  c += ucActor(100, 350, 'User');
  c += ucActor(1400, 280, 'Pebble AI\n(GPT-4o)');

  const col1 = 450, col2 = 800;
  const rows = [170, 320, 470];

  c += ucOval(col1, rows[0], 'UC-19\nUpload\nDocument');
  c += ucOval(col1, rows[1], 'UC-20\nBreak Down\nGoal');
  c += ucOval(col1, rows[2], 'UC-21\nStart Focus\nTimer');
  c += ucOval(col2, rows[0], 'UC-22\nView AI\nSummary');
  c += ucOval(col2, rows[1], 'UC-23\nCustomize\nSettings');
  c += ucOval(col2, rows[2], 'UC-24\nManage Tasks');

  // User → all UC-19..24
  rows.forEach(ry => { c += ucLine(120, 398, col1 - 110, ry); c += ucLine(122, 402, col2 - 110, ry); });
  // Pebble AI → UC-20 (Break Down Goal) and UC-22 (View AI Summary)
  c += ucLine(1372, 328, col1 + 110, 320);
  c += ucLine(1374, 332, col2 + 110, 170);

  // Extend: UC-20 extends UC-22
  c += `<line x1="${col1 + 110}" y1="${rows[1]}" x2="${col2 - 110}" y2="${rows[0]}" stroke="${NAVY}" stroke-width="1.5" stroke-dasharray="8,4"/>`;
  c += `<text x="${(col1+col2)/2 - 40}" y="${(rows[0]+rows[1])/2 - 5}" fill="${NAVY}" font-size="13" font-family="Arial,sans-serif" font-style="italic">«extend»</text>`;

  await svgToPng(svgWrap(W, H, c), "fig-12-3-usecase-latexcalmflow.png");
}

/* ──────────────────────────────────────────────────────────────────────────
   SEQUENCE DIAGRAM HELPERS
────────────────────────────────────────────────────────────────────────── */
function seqHead(cx: number, topY: number, label: string, fill = NAVY): string {
  const lines = label.split('\n'); const bw = 148, bh = lines.length > 1 ? 50 : 38;
  let s = `<rect x="${cx - bw / 2}" y="${topY}" width="${bw}" height="${bh}" rx="8" fill="${fill}" stroke="${fill}" stroke-width="2"/>`;
  const sy = lines.length === 1 ? topY + bh * 0.65 : topY + 18;
  lines.forEach((l, i) => {
    s += `<text x="${cx}" y="${sy + i * 18}" text-anchor="middle" fill="${WHITE}" font-size="${lines.length > 1 ? 14 : 16}" font-family="Arial,sans-serif" font-weight="bold">${l}</text>`;
  });
  return s;
}
function seqLife(cx: number, startY: number, endY: number): string {
  return `<line x1="${cx}" y1="${startY}" x2="${cx}" y2="${endY}" stroke="${DARK}" stroke-width="1.5" stroke-dasharray="10,5" opacity="0.55"/>`;
}
function seqAct(cx: number, y: number, h: number): string {
  return `<rect x="${cx - 9}" y="${y}" width="18" height="${h}" fill="${TEAL}" stroke="${NAVY}" stroke-width="1.5" opacity="0.85"/>`;
}
function seqMsg(x1: number, x2: number, y: number, lbl: string, dashed = false): string {
  const d = dashed ? 'stroke-dasharray="8,4"' : '';
  const right = x2 > x1;
  let s = `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${NAVY}" stroke-width="2" ${d}/>`;
  const ax = right ? x2 - 2 : x2 + 2, aDir = right ? -1 : 1;
  s += `<polygon points="${ax},${y} ${ax + aDir * 12},${y - 6} ${ax + aDir * 12},${y + 6}" fill="${NAVY}"/>`;
  s += `<text x="${(x1 + x2) / 2}" y="${y - 8}" text-anchor="middle" fill="${DARK}" font-size="14" font-family="Arial,sans-serif">${lbl}</text>`;
  return s;
}
function seqNote(x: number, y: number, w: number, txt: string): string {
  const lines = txt.split('\n'); const lh = 18, p = 10;
  const h = lines.length * lh + p * 2;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${AMBER}" stroke="#c8a530" stroke-width="1.5" opacity="0.9"/>`;
  lines.forEach((l, i) => { s += `<text x="${x + p}" y="${y + p + 15 + i * lh}" fill="${DARK}" font-size="13" font-family="Arial,sans-serif">${l}</text>`; });
  return s;
}

/* ─── Fig 13.1: Sequence Diagram \u2014 AI Chat PDF Processing ─── */
async function fig131(): Promise<void> {
  const W = 1820, H = 1060;
  let c = title("Figure 13.1 \u2014 Sequence Diagram: AI Chat PDF Processing ([TOOL_READY] Flow)", W / 2, 42, 20, NAVY, W);

  const lx = [110, 360, 620, 880, 1140, 1430, 1700];
  const labs = ['User', 'Browser\n(React)', 'API Server\n(Express)', 'AI Engine\n(GPT-4o)', 'PDF Worker\n(pdf-lib)', 'Database\n(PostgreSQL)', 'File\nSystem'];
  const cols = [NAVY, NAVY2, TEAL, TEAL2, NAVY2, NAVY, NAVY2];
  labs.forEach((lb, i) => { c += seqHead(lx[i], 60, lb, cols[i]); });
  lx.forEach((x, i) => { c += seqLife(x, 60 + (labs[i].includes('\n') ? 50 : 38), 1020); });

  const msgs = [
    [lx[0], lx[1], 160, 'Type: "compress this PDF"', false],
    [lx[1], lx[2], 210, 'POST /api/conversations/:id/messages (SSE)', false],
    [lx[2], lx[5], 258, 'INSERT messages (role=user)', false],
    [lx[2], lx[3], 306, 'Detect intent \u2192 compress_pdf parameters?', false],
    [lx[3], lx[2], 354, '[TOOL_READY:compress_pdf, level=balanced]', true],
    [lx[2], lx[1], 402, 'SSE stream: AI guidance tokens', true],
    [lx[1], lx[0], 450, 'Display: "Please upload your PDF"', true],
    [lx[0], lx[1], 500, 'Drag-and-drop file upload', false],
    [lx[1], lx[2], 548, 'POST /api/files (multipart/form-data)', false],
    [lx[2], lx[6], 596, 'Write to uploads/ disk', false],
    [lx[2], lx[4], 644, 'Execute compress_pdf(fileId, level)', false],
    [lx[4], lx[6], 692, 'Read input \u2192 compress \u2192 write output', false],
    [lx[4], lx[5], 740, 'UPDATE jobs SET status=completed', false],
    [lx[4], lx[2], 788, 'Return outputFileId', true],
    [lx[2], lx[1], 836, 'SSE: {type:"download", url}', true],
    [lx[1], lx[0], 884, 'Render download button in chat', true],
  ];
  msgs.forEach(([x1, x2, y, lbl, d]) => { c += seqMsg(x1 as number, x2 as number, y as number, lbl as string, d as boolean); });

  c += seqAct(lx[2], 200, 660);
  c += seqAct(lx[3], 296, 68);
  c += seqAct(lx[4], 634, 174);
  c += seqNote(510, 334, 400, '[TOOL_READY] signal triggers automatic\njob creation and execution (no manual step)');

  await svgToPng(svgWrap(W, H, c), "fig-13-1-sequence-chat-pdf.png");
}

/* ─── Fig 13.2: Sequence Diagram \u2014 LaTeX Real-Time Collaboration ─── */
async function fig132(): Promise<void> {
  const W = 1600, H = 880;
  let c = title("Figure 13.2 \u2014 Sequence Diagram: LaTeX Real-Time Collaboration (Yjs CRDT)", W / 2, 42, 20, NAVY, W);

  const lx = [110, 380, 660, 940, 1210, 1500];
  const labs = ['Author A\n(Browser)', 'y-websocket\nServer', 'Author B\n(Browser)', 'PostgreSQL', 'KaTeX\nRenderer'];
  const cols = [TEAL, NAVY, TEAL2, NAVY, NAVY2];
  labs.forEach((lb, i) => { c += seqHead(lx[i], 60, lb, cols[i]); });
  lx.slice(0, 5).forEach((x, i) => { c += seqLife(x, 60 + (labs[i].includes('\n') ? 50 : 38), 840); });

  // Self-note at Author A
  c += seqNote(lx[0] - 130, 148, 260, 'User types LaTeX\nin Monaco editor');
  // Messages
  const msgs = [
    [lx[0], lx[1], 220, 'Y.Doc update \u2192 Yjs sync message (binary)', false],
    [lx[1], lx[2], 270, 'Broadcast to all peers in room', false],
    [lx[2], lx[4], 320, 'KaTeX re-render preview (Author B)', false],
    [lx[4], lx[2], 370, 'Preview HTML updated', true],
    [lx[0], lx[1], 430, '(2s debounce) persist Yjs state', false],
    [lx[1], lx[3], 480, 'UPSERT latex_documents SET yjs_state', false],
    [lx[3], lx[1], 530, '200 OK \u2014 state saved', true],
    [lx[2], lx[1], 590, 'Awareness update: cursor position', false],
    [lx[1], lx[0], 640, 'Remote cursor broadcast \u2192 Author A', true],
    [lx[0], lx[4], 700, 'KaTeX re-render preview (Author A)', false],
    [lx[4], lx[0], 750, 'Preview HTML updated', true],
  ];
  msgs.forEach(([x1, x2, y, lbl, d]) => { c += seqMsg(x1 as number, x2 as number, y as number, lbl as string, d as boolean); });

  c += seqAct(lx[0], 160, 420);
  c += seqAct(lx[2], 260, 200);
  c += seqNote(620, 452, 320, 'Yjs CRDT guarantees\nmathematical convergence\nwithout coordination');

  await svgToPng(svgWrap(W, H, c), "fig-13-2-sequence-latex.png");
}

/* ─── Fig 13.3: Sequence Diagram \u2014 CalmFlow Pebble AI Chat ─── */
async function fig133(): Promise<void> {
  const W = 1600, H = 940;
  let c = title("Figure 13.3 \u2014 Sequence Diagram: CalmFlow Pebble AI Chat (###ACTIONS Flow)", W / 2, 42, 20, NAVY, W);

  const lx = [110, 380, 660, 940, 1210, 1500];
  const labs = ['User\n(Browser)', 'CalmFlow\nAPI', 'Safety\nScreener', 'OpenAI\n(GPT-4o)', 'PostgreSQL'];
  const cols = [TEAL, NAVY, NAVY2, TEAL2, NAVY];
  labs.forEach((lb, i) => { c += seqHead(lx[i], 60, lb, cols[i]); });
  lx.slice(0, 5).forEach((x, i) => { c += seqLife(x, 60 + (labs[i].includes('\n') ? 50 : 38), 900); });

  const msgs = [
    [lx[0], lx[1], 160, 'POST /api/chat {message, sessionId}', false],
    [lx[1], lx[2], 210, 'Screen message for severity (0\u20136 scale)', false],
    [lx[2], lx[1], 260, 'severity &lt; 5 \u2014 safe to process', true],
    [lx[1], lx[3], 318, 'POST /completions (12-block system prompt + history)', false],
    [lx[3], lx[1], 380, 'SSE token stream (Pebble voice response)', true],
    [lx[1], lx[0], 440, 'Pipe SSE tokens to browser', true],
    [lx[1], lx[4], 500, 'INSERT messages (role=assistant, content)', false],
    [lx[1], lx[1], 555, 'Parse ###ACTIONS[\u2026]### markers', false],
    [lx[1], lx[4], 610, 'INSERT tasks (from parsed ###ACTIONS)', false],
    [lx[4], lx[1], 660, '201 Created \u2014 task saved', true],
    [lx[1], lx[0], 718, 'SSE event: {type:"task_created", task}', true],
    [lx[0], lx[0], 768, 'Render action button in UI', false],
  ];
  msgs.forEach(([x1, x2, y, lbl, d]) => {
    if (x1 === x2) { c += seqNote(lx[0] + 10, (y as number) - 22, 360, lbl as string); }
    else { c += seqMsg(x1 as number, x2 as number, y as number, lbl as string, d as boolean); }
  });

  c += seqAct(lx[1], 150, 590);
  c += seqAct(lx[3], 308, 82);
  c += seqNote(lx[2] - 80, 230, 260, 'Severity \u2265 5:\nReturn HTTP 200 calm\nresponse (no GPT call)');

  await svgToPng(svgWrap(W, H, c), "fig-13-3-sequence-calmflow.png");
}

/* ──────────────────────────────────────────────────────────────────────────
   CLASS DIAGRAM
────────────────────────────────────────────────────────────────────────── */
function clsBox(x: number, y: number, w: number, name: string, attrs: string[], meths: string[]): [string, number] {
  const rh = 22, nh = 40, p = 8;
  const ah = Math.max(attrs.length, 1) * rh + p * 2;
  const mh = Math.max(meths.length, 1) * rh + p * 2;
  const totalH = nh + ah + mh;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${totalH}" fill="${WHITE}" stroke="${NAVY}" stroke-width="2"/>`;
  s += `<rect x="${x}" y="${y}" width="${w}" height="${nh}" fill="${NAVY}"/>`;
  s += `<text x="${x + w / 2}" y="${y + 26}" text-anchor="middle" fill="${WHITE}" font-size="16" font-family="Arial,sans-serif" font-weight="bold">${name}</text>`;
  s += `<rect x="${x}" y="${y + nh}" width="${w}" height="${ah}" fill="${GRAY}" stroke="${NAVY}" stroke-width="1"/>`;
  attrs.forEach((a, i) => { s += `<text x="${x + p + 2}" y="${y + nh + p + 16 + i * rh}" fill="${DARK}" font-size="12" font-family="Courier New,monospace">${a}</text>`; });
  s += `<line x1="${x}" y1="${y + nh + ah}" x2="${x + w}" y2="${y + nh + ah}" stroke="${NAVY}" stroke-width="1.5"/>`;
  meths.forEach((m, i) => { s += `<text x="${x + p + 2}" y="${y + nh + ah + p + 16 + i * rh}" fill="${DARK}" font-size="12" font-family="Courier New,monospace">${m}</text>`; });
  return [s, totalH];
}
function relLine(x1: number, y1: number, x2: number, y2: number, lbl = "", m1 = "", m2 = "", dashed = false): string {
  const d = dashed ? 'stroke-dasharray="10,5"' : '';
  let s = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${DARK}" stroke-width="2" ${d}/>`;
  if (lbl) s += `<text x="${(x1 + x2) / 2 + 6}" y="${(y1 + y2) / 2 - 6}" fill="${NAVY}" font-size="13" font-family="Arial,sans-serif" font-style="italic">${lbl}</text>`;
  if (m1) s += `<text x="${x1 + 5}" y="${y1 - 5}" fill="${DARK}" font-size="13" font-family="Arial,sans-serif" font-weight="bold">${m1}</text>`;
  if (m2) s += `<text x="${x2 - 22}" y="${y2 - 5}" fill="${DARK}" font-size="13" font-family="Arial,sans-serif" font-weight="bold">${m2}</text>`;
  const ang = Math.atan2(y2 - y1, x2 - x1), al = 14, sp = 0.4;
  s += `<line x1="${x2}" y1="${y2}" x2="${x2 - al * Math.cos(ang - sp)}" y2="${y2 - al * Math.sin(ang - sp)}" stroke="${DARK}" stroke-width="2"/>`;
  s += `<line x1="${x2}" y1="${y2}" x2="${x2 - al * Math.cos(ang + sp)}" y2="${y2 - al * Math.sin(ang + sp)}" stroke="${DARK}" stroke-width="2"/>`;
  return s;
}

/* ─── Fig 14.1: Complete Class Diagram ─── */
async function fig141(): Promise<void> {
  const W = 2800, H = 1660;
  const bw = 270;
  let c = `<text x="${W / 2}" y="46" text-anchor="middle" fill="${NAVY}" font-size="34" font-family="Arial,sans-serif" font-weight="bold">Figure 14.1 \u2014 Noversa AI: Core Domain Class Diagram (10 Classes)</text>`;

  // Row 1 (y=80): User, Conversation, Message, File, Job
  const [uSvg, uH] = clsBox(60, 80, bw, 'User',
    ['+id: integer', '+name: varchar(100)', '+email: varchar(255)', '-passwordHash: text', '+role: varchar(20)', '+createdAt: timestamp'],
    ['+register(email,pw): User', '+login(pw): Session', '+changePassword(old,new): void']);
  c += uSvg;

  const [cvSvg, cvH] = clsBox(400, 80, bw, 'Conversation',
    ['+id: integer', '+userId: integer (FK)', '+title: text', '+createdAt: timestamp'],
    ['+addMessage(role,content): Msg', '+getMessages(): Message[]', '+delete(): void']);
  c += cvSvg;

  const [mgSvg, mgH] = clsBox(740, 80, bw, 'Message',
    ['+id: integer', '+conversationId: int (FK)', '+role: varchar(20)', '+content: text', '+createdAt: timestamp'],
    ['+create(role,content): Message']);
  c += mgSvg;

  const [fiSvg, fiH] = clsBox(1080, 80, bw, 'File',
    ['+id: integer', '+userId: integer (FK)', '+originalName: text', '+storedName: text', '+mimeType: varchar(80)', '+sizeBytes: integer', '+filePath: text'],
    ['+upload(buf): File', '+download(): Buffer', '+delete(): void']);
  c += fiSvg;

  const [jbSvg, jbH] = clsBox(1420, 80, bw, 'Job',
    ['+id: integer', '+userId: integer (FK)', '+toolId: varchar(60)', '+status: varchar(20)', '+inputFileId: int (FK)', '+outputFileId: int (FK)', '+parameters: jsonb', '+createdAt: timestamp'],
    ['+create(toolId,fileId): Job', '+execute(): void', '+getStatus(): string']);
  c += jbSvg;

  const [ssSvg, ssH] = clsBox(1760, 80, bw, 'Session',
    ['+sid: varchar(255)', '+userId: integer (FK)', '+data: jsonb', '+expire: timestamp'],
    ['+create(userId): Session', '+destroy(): void', '+validate(): boolean']);
  c += ssSvg;

  // Row 2 (y=520): LatexDocument, Team, TeamMembership
  const row2Y = 560;
  const [lxSvg, lxH] = clsBox(60, row2Y, bw, 'LatexDocument',
    ['+id: integer', '+userId: integer (FK)', '+title: text', '+yjsState: bytea', '+shareToken: uuid'],
    ['+saveYjs(state): void', '+loadYjs(): Uint8Array', '+exportWord(): Buffer']);
  c += lxSvg;

  const [tmSvg, tmH] = clsBox(400, row2Y, bw, 'Team',
    ['+id: integer', '+orgId: integer (FK)', '+name: text', '+description: text', '+createdAt: timestamp'],
    ['+create(name): Team', '+delete(): void', '+getMembers(): TeamMembership[]']);
  c += tmSvg;

  const [mbSvg, mbH] = clsBox(740, row2Y, bw, 'TeamMembership',
    ['+id: integer', '+teamId: integer (FK)', '+userId: integer (FK)', '+role: varchar(20)', '+joinedAt: timestamp'],
    ['+add(userId,role): TeamMembership', '+remove(): void']);
  c += mbSvg;

  const [cfSvg, cfH] = clsBox(1080, row2Y, bw, 'CalmFlowPreferences',
    ['+id: integer', '+userId: integer (FK)', '+font: varchar(40)', '+fontSize: integer', '+theme: varchar(20)', '+reducedMotion: boolean'],
    ['+save(): void', '+reset(): void', '+applyToUI(): void']);
  c += cfSvg;

  // ── Relationships ────────────────────────────────────────────────────────
  // User 1..* Conversation
  c += relLine(60 + bw, 80 + cvH / 2, 400, 80 + cvH / 2, 'has', '1', '*');
  // Conversation 1..* Message
  c += relLine(400 + bw, 80 + mgH / 2, 740, 80 + mgH / 2, 'contains', '1', '*');
  // File -- Job (input / output)
  c += relLine(1080 + bw, 80 + fiH / 2 - 14, 1420, 80 + jbH / 3, 'input', '1', '0..1');
  c += relLine(1080 + bw, 80 + fiH / 2 + 14, 1420, 80 + jbH * 2 / 3, 'output', '', '0..1');
  // User vertical down to LatexDocument
  c += relLine(60 + bw * 0.35, 80 + uH, 60 + bw * 0.35, row2Y, 'creates', '1', '*');
  // User diagonal down to Team (owns)
  c += relLine(60 + bw * 0.65, 80 + uH, 400 + bw * 0.35, row2Y, 'owns', '1', '*');
  // Team 1..* TeamMembership
  c += relLine(400 + bw, row2Y + tmH / 2, 740, row2Y + mbH / 2, 'has', '1', '*');
  // TeamMembership -> User (member FK) — diagonal back up
  c += relLine(740 + bw * 0.5, row2Y, 60 + bw * 0.5, 80 + uH, 'member', '*', '1');
  // User to Session (dashed dependency)
  c += relLine(60 + bw, 80 + ssH / 3, 1760, 80 + ssH / 3, 'manages', '1', '*', true);
  // User to CalmFlowPreferences (1..1 solid arrow)
  c += relLine(60 + bw * 0.85, 80 + uH, 1080 + bw * 0.5, row2Y, 'configures', '1', '1');
  // User to File (diagonal)
  c += relLine(60 + bw * 0.85, 80 + uH * 0.6, 1080 + bw * 0.35, 80, 'uploads', '1', '*');

  // Legend
  const ly = 1590;
  c += `<line x1="80" y1="${ly + 10}" x2="150" y2="${ly + 10}" stroke="${DARK}" stroke-width="2"/>`;
  c += `<line x1="150" y1="${ly + 10}" x2="140" y2="${ly + 4}" stroke="${DARK}" stroke-width="2"/>`;
  c += `<line x1="150" y1="${ly + 10}" x2="140" y2="${ly + 16}" stroke="${DARK}" stroke-width="2"/>`;
  c += `<text x="162" y="${ly + 15}" fill="${DARK}" font-size="17" font-family="Arial,sans-serif">Association (solid)</text>`;
  c += `<line x1="420" y1="${ly + 10}" x2="490" y2="${ly + 10}" stroke="${DARK}" stroke-width="2" stroke-dasharray="8,4"/>`;
  c += `<text x="502" y="${ly + 15}" fill="${DARK}" font-size="17" font-family="Arial,sans-serif">Dependency (dashed)</text>`;
  c += `<rect x="760" y="${ly}" width="28" height="20" fill="${NAVY}"/>`;
  c += `<text x="798" y="${ly + 15}" fill="${DARK}" font-size="17" font-family="Arial,sans-serif">Class Name Header (Navy)</text>`;
  c += `<rect x="1100" y="${ly}" width="28" height="20" fill="${GRAY}" stroke="${NAVY}" stroke-width="1"/>`;
  c += `<text x="1138" y="${ly + 15}" fill="${DARK}" font-size="17" font-family="Arial,sans-serif">Attributes (Gray)</text>`;
  c += `<rect x="1400" y="${ly}" width="28" height="20" fill="${WHITE}" stroke="${NAVY}" stroke-width="1"/>`;
  c += `<text x="1438" y="${ly + 15}" fill="${DARK}" font-size="17" font-family="Arial,sans-serif">Methods (White)</text>`;

  await svgToPng(svgWrap(W, H, c), "fig-14-1-class-diagram.png");
}

export async function generateAllDiagrams(): Promise<void> {
  console.log("Generating all thesis diagrams...");
  fs.mkdirSync(OUT, { recursive: true });
  await Promise.all([
    fig11(), fig12(),
    fig31(), fig32(), fig33(), fig34(),
    fig41(), fig42(),
    fig51(), fig52(),
    fig61(), fig62(), fig63(), fig64(), fig65(), fig66(), fig67(), fig68(),
    fig71(),
    fig91(), fig92(), fig93(), fig94(), fig95(),
    fig101(), fig102(), fig103(), fig104(),
    fig111(), fig112(), fig113(),
    fig121(), fig122(), fig123(),
    fig131(), fig132(), fig133(),
    fig141(),
    fig151(),
    fig161(), fig162(), fig163(),
  ]);
  console.log("All diagrams generated successfully.");
}
