/**
 * Generates synthetic UI screenshot images for the thesis.
 * Each image is a high-fidelity SVG→JPEG mockup of the corresponding app screen.
 * This ensures every screenshot is visually distinct (different title, layout, content).
 */
import sharp from "sharp";
import path from "path";
import { fileURLToPath } from "url";
import { promises as fs } from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../");
const SHOTS = path.join(ROOT, "scripts/assets/screenshots");

// ── Colour tokens ──────────────────────────────────────────────────────────
const C = {
  BG:     "#0f0f1a",   // deep dark
  PANEL:  "#1a1a2e",   // card/panel
  CARD:   "#16213e",   // secondary card
  BORDER: "#2a2a4a",   // subtle border
  NAVY:   "#1b3a6b",
  TEAL:   "#0d7377",
  TEAL2:  "#14a085",
  AMBER:  "#e8a020",
  PURPLE: "#7c3aed",
  PURPLE2:"#a855f7",
  WHITE:  "#f0f4f8",
  GRAY:   "#8892a0",
  GREEN:  "#10b981",
  TEXT:   "#e2e8f0",
  CALM_BG:"#0d1117",    // CalmFlow dark
  CALM_P: "#111827",
  CALM_T: "#0891b2",   // CalmFlow teal
  LAT_BG: "#1e1e2e",   // LaTeX dark
  LAT_P:  "#181825",
};

// ── Helpers ────────────────────────────────────────────────────────────────
function esc(s: string) { return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

function wrap(w: number, h: number, bg: string, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="${bg}"/>
  ${body}
</svg>`;
}

function rect(x:number,y:number,w:number,h:number,fill:string,rx=8) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
}
function text(x:number,y:number,t:string,size=14,fill=C.TEXT,anchor="start",weight="normal",opacity=1) {
  return `<text x="${x}" y="${y}" font-family="ui-monospace,monospace" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" opacity="${opacity}">${esc(t)}</text>`;
}
function badge(x:number,y:number,label:string,bg:string,fg=C.TEXT) {
  return `<rect x="${x}" y="${y-14}" width="${label.length*8+16}" height="22" rx="11" fill="${bg}"/>
  <text x="${x+8}" y="${y+2}" font-family="Arial,sans-serif" font-size="12" fill="${fg}">${esc(label)}</text>`;
}
function navBar(w:number, appName:string, links:string[], accentColor:string) {
  let html = `<rect x="0" y="0" width="${w}" height="56" fill="${C.PANEL}"/>
  <rect x="0" y="56" width="${w}" height="1" fill="${C.BORDER}"/>
  <text x="24" y="36" font-family="Arial,sans-serif" font-size="18" fill="${accentColor}" font-weight="bold">${esc(appName)}</text>`;
  links.forEach((l,i) => {
    html += `<text x="${w - 200 + i*70}" y="36" font-family="Arial,sans-serif" font-size="13" fill="${C.GRAY}">${esc(l)}</text>`;
  });
  return html;
}
function sidebarItem(x:number,y:number,icon:string,label:string,active=false) {
  const bg = active ? C.TEAL : "none";
  return `<rect x="${x}" y="${y-4}" width="200" height="32" rx="6" fill="${bg}" opacity="${active?0.3:0}"/>
  <text x="${x+12}" y="${y+16}" font-family="Arial,sans-serif" font-size="13" fill="${active?C.TEAL2:C.GRAY}">${esc(icon)} ${esc(label)}</text>`;
}
function chatBubble(x:number,y:number,w:number,text_:string,isAI:boolean,color:string) {
  const bg = isAI ? C.PANEL : color;
  const lines = text_.split("\n");
  const h = lines.length * 20 + 20;
  let html = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${bg}"/>`;
  if (isAI) {
    html += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
    html += `<circle cx="${x-24}" cy="${y+18}" r="14" fill="${color}"/>`;
    html += `<text x="${x-24}" y="${y+23}" font-family="Arial,sans-serif" font-size="11" fill="${C.WHITE}" text-anchor="middle">AI</text>`;
  }
  lines.forEach((l,i) => {
    html += `<text x="${x+14}" y="${y+18+i*20}" font-family="Arial,sans-serif" font-size="13" fill="${C.TEXT}">${esc(l)}</text>`;
  });
  return html;
}
function inputBar(x:number,y:number,w:number,placeholder:string,accentColor:string) {
  return `<rect x="${x}" y="${y}" width="${w}" height="46" rx="23" fill="${C.PANEL}" stroke="${accentColor}" stroke-width="1.5"/>
  <text x="${x+20}" y="${y+27}" font-family="Arial,sans-serif" font-size="13" fill="${C.GRAY}">${esc(placeholder)}</text>
  <circle cx="${x+w-28}" cy="${y+23}" r="15" fill="${accentColor}"/>
  <text x="${x+w-28}" y="${y+28}" font-family="Arial,sans-serif" font-size="16" fill="${C.WHITE}" text-anchor="middle">↑</text>`;
}
function progressBar(x:number,y:number,w:number,pct:number,color:string) {
  return `<rect x="${x}" y="${y}" width="${w}" height="8" rx="4" fill="${C.BORDER}"/>
  <rect x="${x}" y="${y}" width="${Math.round(w*pct)}" height="8" rx="4" fill="${color}"/>`;
}
function button(x:number,y:number,w:number,label:string,bg:string,fg=C.WHITE) {
  return `<rect x="${x}" y="${y}" width="${w}" height="36" rx="8" fill="${bg}"/>
  <text x="${x+w/2}" y="${y+22}" font-family="Arial,sans-serif" font-size="13" fill="${fg}" text-anchor="middle" font-weight="bold">${esc(label)}</text>`;
}

// ── Make JPEG ──────────────────────────────────────────────────────────────
async function save(filename: string, svgStr: string) {
  const buf = await sharp(Buffer.from(svgStr)).jpeg({ quality: 92 }).toBuffer();
  await fs.writeFile(path.join(SHOTS, filename), buf);
  console.log(`  ✓ ${filename}`);
}

// ══════════════════════════════════════════════════════════════════════════
//  CHAT screenshots
// ══════════════════════════════════════════════════════════════════════════

async function chatHome() {
  // Chat home = slightly different landing: shows "Choose a tool" grid
  let b = navBar(1280, "Noversa Chat", ["Tools","History","Profile"], C.PURPLE);
  b += rect(80,90,1120,60,C.PANEL);
  b += text(120,130,"What would you like to do today?",22,C.TEXT,"start","bold");
  // Tool grid
  const tools = [
    {label:"Compress PDF",icon:"📦",x:80,y:180},
    {label:"Merge PDFs",icon:"🔗",x:380,y:180},
    {label:"Convert to Word",icon:"📄",x:680,y:180},
    {label:"OCR / Extract Text",icon:"🔍",x:980,y:180},
    {label:"Split PDF",icon:"✂️",x:80,y:330},
    {label:"Add Watermark",icon:"💧",x:380,y:330},
    {label:"Protect PDF",icon:"🔒",x:680,y:330},
    {label:"Rotate Pages",icon:"🔄",x:980,y:330},
  ];
  tools.forEach(t => {
    b += rect(t.x,t.y,260,120,C.PANEL,12);
    b += `<rect x="${t.x}" y="${t.y}" width="260" height="120" rx="12" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
    b += text(t.x+20,t.y+50,t.icon,28,C.TEXT);
    b += text(t.x+20,t.y+88,t.label,14,C.TEXT,"start","bold");
  });
  b += inputBar(80,490,1120,"Ask me to process your PDFs...",C.PURPLE);
  await save("chat-home.jpg", wrap(1280,560,C.BG,b));
}

async function chatOptions() {
  // Shows the OPTIONS buttons mid-conversation
  let b = navBar(1280, "Noversa Chat", ["Tools","History"], C.PURPLE);
  b += rect(50,70,250,580,C.PANEL,12);
  b += text(70,105,"Conversations",14,C.GRAY,"start","bold");
  b += sidebarItem(60,130,"💬","Compress invoices.pdf",true);
  b += sidebarItem(60,170,"💬","Merge reports",false);
  b += sidebarItem(60,210,"💬","Split thesis.pdf",false);
  // Chat area
  b += chatBubble(310,80,680,"Please compress my PDF file — I need it under 2 MB.",false,C.PURPLE);
  b += chatBubble(310,180,840,"Sure! I'll compress it for you.\nWhat compression level would you prefer?",true,C.PURPLE);
  // OPTIONS buttons
  b += rect(310,310,560,110,C.CARD,12);
  b += `<rect x="310" y="310" width="560" height="110" rx="12" fill="none" stroke="${C.PURPLE}" stroke-width="1.5"/>`;
  b += text(340,340,"Choose a compression level:",13,C.GRAY);
  b += button(325,358,155,"💡 Light",C.PANEL);
  b += `<rect x="325" y="358" width="155" height="36" rx="8" fill="none" stroke="${C.PURPLE}" stroke-width="1.5"/>`;
  b += button(496,358,155,"⚖️ Balanced",C.PURPLE);
  b += button(667,358,155,"🗜️ Maximum",C.PANEL);
  b += `<rect x="667" y="358" width="155" height="36" rx="8" fill="none" stroke="${C.PURPLE}" stroke-width="1.5"/>`;
  b += badge(325,436,"[OPTIONS] signal rendered as buttons",C.NAVY,C.TEXT);
  b += chatBubble(310,450,680,"Upload your PDF when ready:",false,C.PURPLE);
  b += inputBar(310,558,940,"Type a message...",C.PURPLE);
  await save("chat-options.jpg", wrap(1280,624,C.BG,b));
}

async function chatResult() {
  // Shows completed job with download button
  let b = navBar(1280, "Noversa Chat", ["Tools","History"], C.PURPLE);
  b += rect(50,70,250,580,C.PANEL,12);
  b += sidebarItem(60,130,"💬","Compress invoices.pdf",true);
  b += sidebarItem(60,170,"💬","Merge reports",false);
  // Chat messages
  b += chatBubble(310,80,680,"Compress all 3 invoices and merge into one file.",false,C.PURPLE);
  b += chatBubble(310,170,780,"Processing your files now... ⚙️",true,C.PURPLE);
  // Result card
  b += rect(310,270,840,200,C.PANEL,12);
  b += `<rect x="310" y="270" width="840" height="200" rx="12" fill="none" stroke="${C.GREEN}" stroke-width="2"/>`;
  b += `<circle cx="352" cy="312" r="20" fill="${C.GREEN}"/>`;
  b += text(352,318,"✓",18,C.WHITE,"middle","bold");
  b += text(385,308,"Job complete — merged_compressed.pdf",16,C.TEXT,"start","bold");
  b += text(385,330,"Original: 4.2 MB  →  Result: 1.1 MB  (74% reduction)",13,C.GRAY);
  b += progressBar(385,348,700,1.0,C.GREEN);
  b += button(385,370,180,"⬇ Download",C.GREEN);
  b += button(580,370,160,"🔁 Process more",C.NAVY);
  b += text(385,430,"Files auto-deleted in 24 hours · Privacy by design",12,C.GRAY);
  b += badge(700,450,"SSE toolReady event received",C.TEAL,C.WHITE);
  b += inputBar(310,500,840,"Ask me to do more...",C.PURPLE);
  await save("chat-result.jpg", wrap(1280,580,C.BG,b));
}

async function chatToolReady() {
  // Shows [TOOL_READY] processing state with progress
  let b = navBar(1280, "Noversa Chat", ["Tools","History"], C.PURPLE);
  b += rect(50,70,250,580,C.PANEL,12);
  b += sidebarItem(60,130,"💬","Compress report.pdf",true);
  // Messages
  b += chatBubble(310,80,700,"Compress this PDF — maximum compression please.",false,C.PURPLE);
  b += chatBubble(310,180,780,"Got it! Applying maximum compression to report.pdf.\n[TOOL_READY:{\"tool\":\"compress_pdf\",\"params\":{\"level\":\"maximum\"}}]",true,C.PURPLE);
  // Tool-ready signal box
  b += rect(310,300,840,240,C.CARD,12);
  b += `<rect x="310" y="300" width="840" height="240" rx="12" fill="none" stroke="${C.AMBER}" stroke-width="2"/>`;
  b += text(340,330,"⚙  Processing Job",15,C.AMBER,"start","bold");
  b += text(340,358,"Tool: compress_pdf   Level: maximum   File: report.pdf (3.8 MB)",13,C.GRAY);
  b += text(340,384,"Status:",13,C.GRAY);
  b += badge(410,388,"processing",C.AMBER,C.BG);
  // Steps
  const steps = ["✓ Intent detected","✓ File validated","✓ Job queued","⟳ Executing pdf-lib","  Storing output","  Notifying via SSE"];
  steps.forEach((s,i) => {
    const done = i < 3;
    b += `<circle cx="360" cy="${420+i*25}" r="8" fill="${done?C.GREEN:C.BORDER}"/>`;
    b += text(376,425+i*25,s,12,done?C.TEXT:C.GRAY);
  });
  b += progressBar(340,540,760,0.55,C.PURPLE);
  b += text(340,560,"55% — executing tool…",12,C.GRAY);
  await save("chat-tool-ready.jpg", wrap(1280,600,C.BG,b));
}

async function chatHistory() {
  // Job history page
  let b = navBar(1280, "Noversa Chat", ["Chat","History","Profile"], C.PURPLE);
  b += text(80,100,"Job History",22,C.TEXT,"start","bold");
  b += text(80,124,"All your processed files (auto-deleted after 24 hours)",13,C.GRAY);
  const jobs = [
    {tool:"compress_pdf",file:"thesis_draft.pdf",status:"completed",size:"4.2 MB → 1.1 MB",time:"2 minutes ago",color:C.GREEN},
    {tool:"merge_pdf",file:"invoices_jan.pdf + invoices_feb.pdf",status:"completed",size:"1.8 MB + 2.1 MB → 3.5 MB",time:"1 hour ago",color:C.GREEN},
    {tool:"ocr_extract",file:"scan_handwritten.pdf",status:"completed",size:"2.3 MB → text extracted",time:"3 hours ago",color:C.GREEN},
    {tool:"protect_pdf",file:"contract_draft.pdf",status:"processing",size:"0.9 MB",time:"just now",color:C.AMBER},
    {tool:"split_pdf",file:"book_chapters.pdf",status:"failed",size:"8.1 MB (too large)",time:"5 hours ago",color:"#dc2626"},
    {tool:"convert_to_word",file:"lecture_notes.pdf",status:"completed",size:"1.5 MB → notes.docx",time:"yesterday",color:C.GREEN},
  ];
  jobs.forEach((j,i) => {
    b += rect(80,148+i*78,1120,68,C.PANEL,10);
    b += `<rect x="80" y="${148+i*78}" width="1120" height="68" rx="10" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
    b += `<circle cx="116" cy="${148+i*78+34}" r="18" fill="${j.color}" opacity="0.2"/>`;
    b += `<circle cx="116" cy="${148+i*78+34}" r="18" fill="none" stroke="${j.color}" stroke-width="2"/>`;
    b += text(116,148+i*78+39,j.status==="completed"?"✓":j.status==="processing"?"⟳":"✗",14,j.color,"middle","bold");
    b += text(144,148+i*78+24,j.tool.replace(/_/g," "),13,C.TEXT,"start","bold");
    b += text(144,148+i*78+44,j.file,12,C.GRAY);
    b += text(900,148+i*78+24,j.size,12,C.GRAY);
    b += badge(900,148+i*78+44,j.status,j.status==="completed"?C.TEAL:j.status==="processing"?C.AMBER:C.NAVY,C.WHITE);
    b += text(1100,148+i*78+34,j.time,12,C.GRAY);
  });
  await save("chat-history.jpg", wrap(1280,634,C.BG,b));
}

async function chatLogin() {
  // Chat login page — distinct card layout
  const W=1280,H=720;
  let b = `<rect x="0" y="0" width="${W/2}" height="${H}" fill="${C.BG}"/>`;
  b += `<rect x="${W/2}" y="0" width="${W/2}" height="${H}" fill="${C.PANEL}"/>`;
  // Left: login form
  b += text(80,80,"Noversa",32,C.PURPLE,"start","bold");
  b += text(80,116,"Chat · LaTeX · CalmFlow",14,C.GRAY);
  b += rect(80,160,520,440,C.PANEL,16);
  b += `<rect x="80" y="160" width="520" height="440" rx="16" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
  b += text(340,220,"Welcome back",22,C.TEXT,"middle","bold");
  b += text(340,248,"Sign in to your account",14,C.GRAY,"middle");
  // Email field
  b += text(120,292,"Email address",12,C.GRAY);
  b += rect(120,300,440,44,C.CARD,8);
  b += `<rect x="120" y="300" width="440" height="44" rx="8" fill="none" stroke="${C.TEAL}" stroke-width="2"/>`;
  b += text(140,328,"student@damietta.edu.eg",14,C.TEXT);
  // Password field
  b += text(120,366,"Password",12,C.GRAY);
  b += rect(120,374,440,44,C.CARD,8);
  b += `<rect x="120" y="374" width="440" height="44" rx="8" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
  b += text(140,402,"••••••••••••",16,C.GRAY);
  b += button(120,436,440,"Sign in to Noversa Chat",C.PURPLE);
  b += text(340,500,"Don't have an account? Sign up for free",13,C.TEAL,"middle");
  b += text(340,528,"Forgot your password?",12,C.GRAY,"middle");
  // Right panel: feature highlights
  b += text(730,120,"What you can do with Noversa Chat",18,C.TEXT,"start","bold");
  const feats = [
    "📦 Compress PDFs with AI guidance",
    "🔗 Merge multiple PDF files",
    "📄 Convert PDF to Word (.docx)",
    "🔍 Extract text with OCR (Arabic + English)",
    "✂️  Split and extract pages",
    "💧 Add watermarks and page numbers",
    "🔒 Password-protect sensitive files",
    "🌐 Natural language in Arabic, English, French",
  ];
  feats.forEach((f,i) => { b += text(730,178+i*60,f,14,C.TEXT); });
  await save("chat-login.jpg", wrap(W,H,C.BG,b));
}

async function chatTools() {
  // Tools catalog page
  let b = navBar(1280, "Noversa Chat", ["Chat","Tools","History"], C.PURPLE);
  b += `<rect x="0" y="57" width="1280" height="1" fill="${C.BORDER}"/>`;
  b += text(80,100,"PDF Tools Library",24,C.TEXT,"start","bold");
  b += text(80,126,"45+ AI-powered tools available through natural language",14,C.GRAY);
  // Filter buttons
  ["All","PDF","Images","Text & OCR","Security","Convert"].forEach((cat,i) => {
    const active = i===0;
    b += rect(80+i*140,150,130,34,active?C.PURPLE:C.PANEL,17);
    b += text(80+140*i+65,172,cat,13,active?C.WHITE:C.GRAY,"middle");
  });
  // Tool cards grid
  const tools = [
    {n:"Compress PDF",d:"Reduce file size by up to 80%",icon:"📦",badge:"Most popular"},
    {n:"Merge PDFs",d:"Combine multiple files into one",icon:"🔗",badge:""},
    {n:"Split PDF",d:"Extract page ranges or individual pages",icon:"✂️",badge:""},
    {n:"PDF to Word",d:"Convert to editable .docx",icon:"📄",badge:""},
    {n:"OCR Extract",d:"Text from scanned PDFs (Arabic+EN)",icon:"🔍",badge:"Arabic"},
    {n:"Protect PDF",d:"Add AES-256 password protection",icon:"🔒",badge:""},
    {n:"Watermark",d:"Add text or image watermarks",icon:"💧",badge:""},
    {n:"Rotate Pages",d:"Rotate single pages or entire doc",icon:"🔄",badge:""},
    {n:"Number Pages",d:"Add page numbers with custom style",icon:"🔢",badge:""},
    {n:"Delete Pages",d:"Remove specific pages from PDF",icon:"🗑️",badge:""},
    {n:"PDF to Images",d:"Export pages as PNG/JPEG",icon:"🖼️",badge:""},
    {n:"Resize Images",d:"Batch resize image files",icon:"📐",badge:""},
  ];
  tools.forEach((t,i) => {
    const col = i%4, row = Math.floor(i/4);
    const x = 80+col*300, y = 208+row*160;
    b += rect(x,y,280,140,C.PANEL,12);
    b += `<rect x="${x}" y="${y}" width="280" height="140" rx="12" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
    b += text(x+20,y+44,t.icon,24,C.TEXT);
    if(t.badge) b += badge(x+190,y+26,t.badge,C.TEAL,C.WHITE);
    b += text(x+20,y+80,t.n,15,C.TEXT,"start","bold");
    b += text(x+20,y+102,t.d,12,C.GRAY);
    b += text(x+20,y+126,"→ Ask AI to use this",12,C.PURPLE);
  });
  await save("chat-tools.jpg", wrap(1280,550,C.BG,b));
}

// ══════════════════════════════════════════════════════════════════════════
//  LATEX screenshots
// ══════════════════════════════════════════════════════════════════════════

async function latexHome() {
  // LaTeX home/landing
  const W=1280,H=720;
  let b = `<rect x="0" y="0" width="${W}" height="${H}" fill="${C.LAT_BG}"/>`;
  b += navBar(W,"Noversa LaTeX",["Editor","Templates","Export"],C.TEAL);
  // Hero
  b += text(640,140,"Real-time Collaborative LaTeX Editor",28,C.TEXT,"middle","bold");
  b += text(640,172,"with AI-powered equation assistance and OMML Word export",16,C.GRAY,"middle");
  // Features row
  const feats = [
    {icon:"⚡",title:"Live Preview",desc:"KaTeX renders instantly\nas you type"},
    {icon:"🤝",title:"CRDT Collab",desc:"Yjs conflict-free\nreal-time editing"},
    {icon:"📐",title:"OMML Export",desc:"Equations embed\nnatively in Word"},
    {icon:"🤖",title:"NovaTeX AI",desc:"Smart Apply:\nAI writes LaTeX"},
  ];
  feats.forEach((f,i) => {
    b += rect(80+i*295,220,270,160,C.LAT_P,12);
    b += `<rect x="${80+i*295}" y="220" width="270" height="160" rx="12" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
    b += text(80+i*295+135,265,f.icon,28,C.TEXT,"middle");
    b += text(80+i*295+135,295,f.title,15,C.TEAL,"middle","bold");
    f.desc.split("\n").forEach((l,j) => b += text(80+i*295+135,316+j*18,l,12,C.GRAY,"middle"));
  });
  // Recent docs
  b += text(80,420,"Your recent documents",16,C.TEXT,"start","bold");
  const docs = ["MSc_Thesis_Chapter3.tex","Algorithm_Analysis.tex","ResearchProposal_v2.tex"];
  docs.forEach((d,i) => {
    b += rect(80,448+i*54,1120,46,C.LAT_P,8);
    b += text(116,476+i*54,d,14,C.TEXT);
    b += text(900,476+i*54,"Edited 2h ago",12,C.GRAY);
    b += text(1050,476+i*54,"Open →",13,C.TEAL);
  });
  b += button(80,626,220,"+ New Document",C.TEAL,C.WHITE);
  await save("latex-home.jpg", wrap(W,H,C.LAT_BG,b));
}

async function latexEditor() {
  // Split-pane editor
  const W=1280,H=720;
  let b = `<rect x="0" y="0" width="${W}" height="${H}" fill="${C.LAT_BG}"/>`;
  b += navBar(W,"Noversa LaTeX — MSc_Thesis_Chapter3.tex",["Save","Export","Share"],C.TEAL);
  // Left pane: code editor
  b += rect(0,58,640,662,C.LAT_P,0);
  b += `<rect x="0" y="57" width="640" height="1" fill="${C.BORDER}"/>`;
  const lines = [
    {n:1,t:"\\documentclass{article}",c:C.PURPLE2},
    {n:2,t:"\\usepackage{amsmath, amssymb}",c:C.TEAL2},
    {n:3,t:"\\usepackage[utf8]{inputenc}",c:C.TEAL2},
    {n:4,t:"",c:C.TEXT},
    {n:5,t:"\\begin{document}",c:C.PURPLE2},
    {n:6,t:"\\section{Methodology}",c:C.AMBER},
    {n:7,t:"",c:C.TEXT},
    {n:8,t:"The loss function is defined as:",c:C.TEXT},
    {n:9,t:"\\begin{equation}",c:C.PURPLE2},
    {n:10,t:"  L(\\theta) = -\\sum_{i=1}^{N}",c:C.TEXT},
    {n:11,t:"  \\left[ y_i \\log \\hat{y}_i \\right]",c:C.TEXT},
    {n:12,t:"\\end{equation}",c:C.PURPLE2},
    {n:13,t:"",c:C.TEXT},
    {n:14,t:"\\subsection{Experimental Results}",c:C.AMBER},
    {n:15,t:"Table \\ref{tab:results} shows...",c:C.TEXT},
  ];
  lines.forEach(l => {
    b += text(24,75+l.n*28,String(l.n).padStart(3),12,C.GRAY,"end");
    b += text(48,75+l.n*28,l.t,13,l.c,"start");
  });
  // Cursor
  b += `<rect x="48" y="${75+10*28-16}" width="2" height="18" fill="${C.TEAL}"/>`;
  // Right pane: preview
  b += `<rect x="640" y="57" width="1" height="663" fill="${C.BORDER}"/>`;
  b += rect(641,58,639,662,"#1a1a1a",0);
  b += text(660,90,"Preview (KaTeX)",14,C.GRAY,"start","bold");
  b += `<rect x="660" y="100" width="580" height="1" fill="${C.BORDER}"/>`;
  b += text(660,130,"Methodology",20,C.TEXT,"start","bold");
  b += text(660,165,"The loss function is defined as:",14,C.TEXT);
  // Rendered equation (fake KaTeX)
  b += `<rect x="660" y="180" width="580" height="60" rx="6" fill="${C.LAT_P}"/>`;
  b += text(950,218,"L(θ) = −∑ᵢ₌₁ᴺ [yᵢ log ŷᵢ]",16,C.TEXT,"middle");
  b += `<text x="660" y="268" font-family="serif" font-size="12" fill="${C.GRAY}" font-style="italic">Equation 1</text>`;
  b += text(660,300,"1.1 Experimental Results",18,C.TEXT,"start","bold");
  b += text(660,330,"Table 1 shows the comparison of model accuracy...",13,C.GRAY);
  await save("latex-editor.jpg", wrap(W,H,C.LAT_BG,b));
}

async function latexAiPanel() {
  // AI assistance panel open on the right
  const W=1280,H=720;
  let b = `<rect x="0" y="0" width="${W}" height="${H}" fill="${C.LAT_BG}"/>`;
  b += navBar(W,"Noversa LaTeX — Research_Paper.tex",["Save","AI Panel ▶","Export"],C.TEAL);
  // Editor (smaller, AI panel visible)
  b += rect(0,58,760,662,C.LAT_P,0);
  const lines = [
    {n:1,t:"\\section{Literature Review}",c:C.AMBER},
    {n:2,t:"",c:C.TEXT},
    {n:3,t:"Previous studies by \\cite{smith2020}",c:C.TEXT},
    {n:4,t:"demonstrated that transformer",c:C.TEXT},
    {n:5,t:"architectures achieve state-of-the-art",c:C.TEXT},
    {n:6,t:"performance on NLP benchmarks.",c:C.TEXT},
    {n:7,t:"",c:C.TEXT},
    {n:8,t:"\\begin{equation}",c:C.PURPLE2},
    {n:9,t:"  \\text{Attention}(Q,K,V) =",c:C.TEXT},
    {n:10,t:"  \\text{softmax}\\!\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V",c:C.TEXT},
    {n:11,t:"\\end{equation}",c:C.PURPLE2},
  ];
  lines.forEach(l => {
    b += text(24,78+l.n*28,String(l.n).padStart(3),12,C.GRAY,"end");
    b += text(48,78+l.n*28,l.t,12,l.c,"start");
  });
  // AI panel
  b += `<rect x="760" y="57" width="1" height="663" fill="${C.BORDER}"/>`;
  b += rect(761,58,519,662,C.PANEL,0);
  b += text(780,90,"NovaTeX AI Assistant",16,C.TEAL,"start","bold");
  b += `<rect x="780" y="100" width="480" height="1" fill="${C.BORDER}"/>`;
  // AI suggestions
  b += text(780,130,"Suggested improvements:",13,C.GRAY);
  const sugg = [
    "Add \\label{eq:attention} for cross-referencing",
    "Consider \\DeclareMathOperator for softmax",
    "Insert \\noindent before paragraph",
  ];
  sugg.forEach((s,i) => {
    b += rect(780,148+i*54,480,46,C.CARD,8);
    b += text(800,168+i*54,"💡 "+s,11,C.TEXT);
    b += text(1210,165+i*54,"Apply",11,C.TEAL,"end");
  });
  // Chat with AI
  b += text(780,330,"Ask NovaTeX AI:",13,C.GRAY,"start","bold");
  b += chatBubble(780,350,480,"Write the gradient descent update rule",false,C.TEAL);
  b += chatBubble(780,410,480,"θ ← θ − α∇L(θ)\n\n\\theta \\leftarrow \\theta - \\alpha \\nabla L(\\theta)",true,C.TEAL);
  b += button(780,560,230,"Insert at cursor",C.TEAL,C.WHITE);
  b += button(1020,560,160,"Insert below",C.NAVY,C.WHITE);
  b += inputBar(780,610,480,"Ask about LaTeX syntax...",C.TEAL);
  await save("latex-ai-panel.jpg", wrap(W,H,C.LAT_BG,b));
}

async function latexExport() {
  // Export dialog
  const W=1280,H=720;
  let b = `<rect x="0" y="0" width="${W}" height="${H}" fill="${C.LAT_BG}"/>`;
  b += navBar(W,"Noversa LaTeX — Export Document",["← Back","Help"],C.TEAL);
  // Overlay
  b += `<rect x="0" y="57" width="${W}" height="663" fill="${C.LAT_BG}" opacity="0.7"/>`;
  // Modal
  b += rect(340,120,600,480,C.PANEL,16);
  b += `<rect x="340" y="120" width="600" height="480" rx="16" fill="none" stroke="${C.TEAL}" stroke-width="2"/>`;
  b += text(640,165,"Export Document",20,C.TEXT,"middle","bold");
  b += `<rect x="340" y="180" width="600" height="1" fill="${C.BORDER}"/>`;
  // Format options
  const fmts = [
    {icon:"📄",name:"Word Document (.docx)",desc:"Equations as native OMML — editable in Microsoft Word",badge:"OMML",sel:true},
    {icon:"📑",name:"PDF Document (.pdf)",desc:"High-quality typeset output via LaTeX engine",badge:"",sel:false},
    {icon:"🔤",name:"Plain LaTeX (.tex)",desc:"Export the raw source file",badge:"",sel:false},
  ];
  fmts.forEach((f,i) => {
    const y = 200+i*100;
    b += rect(360,y,560,86,f.sel?C.CARD:C.LAT_P,10);
    b += `<rect x="360" y="${y}" width="560" height="86" rx="10" fill="none" stroke="${f.sel?C.TEAL:C.BORDER}" stroke-width="${f.sel?2:1}"/>`;
    b += text(394,y+30,f.icon,22,C.TEXT);
    if(f.badge) b += badge(840,y+20,f.badge,C.TEAL,C.WHITE);
    if(f.sel) b += `<circle cx="376" cy="${y+43}" r="8" fill="${C.TEAL}"/>`;
    b += text(424,y+34,f.name,15,C.TEXT,"start","bold");
    b += text(424,y+56,f.desc,12,C.GRAY);
  });
  b += text(370,526,"OMML embedding ensures equations remain fully editable in Microsoft Word.",12,C.GRAY);
  b += text(370,544,"This is a unique feature of Noversa LaTeX.",12,C.TEAL);
  b += button(360,562,260,"⬇  Export to Word (.docx)",C.TEAL,C.WHITE);
  b += button(640,562,260,"Cancel",C.PANEL,C.GRAY);
  await save("latex-export.jpg", wrap(W,H,C.LAT_BG,b));
}

async function latexSmartApply() {
  // Smart Apply modal
  const W=1280,H=720;
  let b = `<rect x="0" y="0" width="${W}" height="${H}" fill="${C.LAT_BG}"/>`;
  b += navBar(W,"Noversa LaTeX — Smart Apply",["← Back"],C.TEAL);
  // Editor background (blurred/dimmed)
  b += rect(0,58,1280,662,C.LAT_P,0);
  b += `<rect x="0" y="57" width="${W}" height="663" opacity="0.6" fill="${C.LAT_BG}"/>`;
  // Smart Apply panel at bottom
  b += rect(0,400,1280,320,C.PANEL,0);
  b += `<rect x="0" y="400" width="${W}" height="1" fill="${C.TEAL}" stroke-width="2"/>`;
  b += text(40,438,"Smart Apply — AI-generated LaTeX",16,C.TEAL,"start","bold");
  b += badge(340,442,"Beta",C.PURPLE2,C.WHITE);
  // Code to insert
  b += rect(40,456,760,160,C.LAT_P,8);
  b += `<rect x="40" y="456" width="760" height="160" rx="8" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
  const codeLines = [
    {t:"\\begin{algorithm}",c:C.PURPLE2},
    {t:"  \\caption{Noversa Intent Classifier}",c:C.TEXT},
    {t:"  \\begin{algorithmic}[1]",c:C.PURPLE2},
    {t:"    \\State $\\text{tokens} \\gets \\text{tokenize}(\\text{input})$",c:C.TEXT},
    {t:"    \\For{each phrase $p$ in DECISION TABLE}",c:C.AMBER},
    {t:"      \\If{$p \\in \\text{tokens}$} \\Return $\\text{tool\_id}(p)$",c:C.TEXT},
    {t:"    \\EndFor",c:C.AMBER},
    {t:"  \\end{algorithmic}",c:C.PURPLE2},
  ];
  codeLines.forEach((l,i) => b += text(60,476+i*20,l.t,12,l.c));
  // Controls
  const controls = [
    {label:"Insert at cursor",bg:C.TEAL},
    {label:"Append to doc",bg:C.NAVY},
    {label:"Replace selection",bg:C.PURPLE},
    {label:"Discard",bg:C.LAT_P},
  ];
  controls.forEach((c,i) => b += button(820+i*115,456,105,c.label,c.bg,C.WHITE));
  b += text(40,640,"Mode: Append  ·  Cursor position: line 24  ·  Document: Research_Algorithm.tex",12,C.GRAY);
  await save("latex-smart-apply.jpg", wrap(W,H,C.LAT_BG,b));
}

async function latexPreview() {
  // KaTeX live preview pane solo
  const W=1280,H=720;
  let b = `<rect x="0" y="0" width="${W}" height="${H}" fill="#1a1a1a"/>`;
  b += navBar(W,"Noversa LaTeX — Live Preview",["Editor","Split","Preview ✓"],C.TEAL);
  b += text(640,95,"Algorithm_Analysis.tex — Live Preview",14,C.GRAY,"middle");
  // Rendered content
  b += text(80,140,"Chapter 3: Complexity Analysis",22,C.TEXT,"start","bold");
  b += `<rect x="80" y="155" width="1120" height="1" fill="${C.BORDER}"/>`;
  b += text(80,185,"3.1 Asymptotic Notation",18,C.TEXT,"start","bold");
  b += text(80,215,"We define the time complexity of the Noversa intent classifier as follows:",14,C.TEXT);
  // Big equations
  b += rect(80,230,1120,80,C.LAT_P,8);
  b += text(640,268,"T(n) = O(|P| · |T|)",24,C.TEXT,"middle");
  b += text(640,290,"where |P| is the phrase count and |T| the token count",13,C.GRAY,"middle");
  b += text(80,330,"3.2 Space Complexity",18,C.TEXT,"start","bold");
  b += text(80,358,"The in-memory DECISION TABLE requires space proportional to:",14,C.TEXT);
  b += rect(80,372,1120,60,C.LAT_P,8);
  b += text(640,408,"S(n) = O(|P| + |T|) = O(n)",22,C.TEXT,"middle");
  b += text(80,454,"3.3 Experimental Results",18,C.TEXT,"start","bold");
  // Mini table
  b += rect(80,470,1120,160,C.LAT_P,8);
  const rows = [
    ["Metric","Value","Target","Status"],
    ["Intent detection accuracy","96.8%","≥95%","✓ Met"],
    ["Avg latency (cold start)","2.1 s","<3.0 s","✓ Met"],
    ["Memory footprint","48 MB","<100 MB","✓ Met"],
  ];
  rows.forEach((r,i) => {
    const isHead = i===0;
    r.forEach((cell,j) => {
      b += text(120+j*280,492+i*36,cell,isHead?13:12,isHead?C.TEAL:i%2===0?C.TEXT:C.GRAY,"start",isHead?"bold":"normal");
    });
  });
  await save("latex-preview.jpg", wrap(W,H,"#1a1a1a",b));
}

// ══════════════════════════════════════════════════════════════════════════
//  CALMFLOW screenshots
// ══════════════════════════════════════════════════════════════════════════

async function calmflowHome() {
  const W=1280,H=720;
  let b = navBar(W,"Noversa CalmFlow",["Goals","Tasks","Timer","Settings"],C.CALM_T);
  // Hero
  b += text(640,100,"Welcome back, Taha",22,C.TEXT,"middle","bold");
  b += text(640,126,"Your calm space for focus and achievement",14,C.GRAY,"middle");
  // Pebble card
  b += rect(80,150,560,200,C.CALM_P,16);
  b += `<rect x="80" y="150" width="560" height="200" rx="16" fill="none" stroke="${C.CALM_T}" stroke-width="1.5"/>`;
  b += `<circle cx="136" cy="220" r="36" fill="${C.CALM_T}" opacity="0.3"/>`;
  b += `<circle cx="136" cy="220" r="36" fill="none" stroke="${C.CALM_T}" stroke-width="2"/>`;
  b += text(136,226,"🪨",22,C.TEXT,"middle");
  b += text(196,200,"Pebble AI",16,C.CALM_T,"start","bold");
  b += text(196,224,"Today looks manageable — you have",13,C.TEXT);
  b += text(196,244,"3 tasks left. Let's start with the smallest one.",13,C.TEXT);
  b += text(196,272,"I'm here whenever you need to think.",12,C.GRAY);
  b += button(196,298,160,"Chat with Pebble",C.CALM_T,C.WHITE);
  // Today's goals
  b += rect(660,150,560,200,C.CALM_P,16);
  b += `<rect x="660" y="150" width="560" height="200" rx="16" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
  b += text(680,180,"Today's Progress",15,C.TEXT,"start","bold");
  const goals = [{l:"Write Chapter 4 intro",done:true},{l:"Review literature references",done:true},{l:"Run experiment batch #3",done:false},{l:"Update thesis bibliography",done:false}];
  goals.forEach((g,i) => {
    b += `<circle cx="698" cy="${210+i*38}" r="10" fill="${g.done?C.CALM_T:C.BORDER}"/>`;
    if(g.done) b += text(698,215+i*38,"✓",11,C.WHITE,"middle","bold");
    b += text(720,215+i*38,g.l,13,g.done?C.GRAY:C.TEXT);
    if(g.done) b += `<line x1="720" y1="${213+i*38}" x2="${720+g.l.length*7}" y2="${213+i*38}" stroke="${C.GRAY}" stroke-width="1"/>`;
  });
  // Stats row
  b += text(80,380,"Weekly Overview",15,C.TEXT,"start","bold");
  const stats = [{l:"Tasks Done",v:"24",c:C.CALM_T},{l:"Focus Hours",v:"18.5h",c:C.TEAL},{l:"Goals Met",v:"7 / 9",c:C.GREEN},{l:"Streak",v:"12 days",c:C.AMBER}];
  stats.forEach((s,i) => {
    b += rect(80+i*295,400,270,100,C.CALM_P,12);
    b += text(80+i*295+135,450,s.v,28,s.c,"middle","bold");
    b += text(80+i*295+135,476,s.l,13,C.GRAY,"middle");
  });
  // Focus timer
  b += rect(80,520,1120,140,C.CALM_P,12);
  b += text(180,575,"🎯 Focus Timer",15,C.TEXT,"start","bold");
  b += text(180,600,"Next session: Research reading — 25 min",13,C.GRAY);
  b += button(180,616,160,"Start Focus",C.CALM_T,C.WHITE);
  b += text(600,570,"Sessions Today",13,C.GRAY,"middle");
  b += text(600,600,"3 / 5 Pomodoros",22,C.TEXT,"middle","bold");
  b += progressBar(480,622,240,0.6,C.CALM_T);
  b += text(900,570,"Breathing",13,C.GRAY,"middle");
  b += `<circle cx="900" cy="605" r="24" fill="none" stroke="${C.CALM_T}" stroke-width="3" opacity="0.6"/>`;
  b += `<circle cx="900" cy="605" r="16" fill="none" stroke="${C.CALM_T}" stroke-width="2"/>`;
  b += `<circle cx="900" cy="605" r="8" fill="${C.CALM_T}" opacity="0.5"/>`;
  b += text(900,638,"inhale 4s",11,C.GRAY,"middle");
  await save("calmflow-home.jpg", wrap(W,H,C.CALM_BG,b));
}

async function calmflowPebble() {
  const W=1280,H=720;
  let b = navBar(W,"Noversa CalmFlow — Pebble AI",["← Home","History"],C.CALM_T);
  // Pebble chat area
  b += `<circle cx="640" cy="130" r="44" fill="${C.CALM_T}" opacity="0.2"/>`;
  b += `<circle cx="640" cy="130" r="44" fill="none" stroke="${C.CALM_T}" stroke-width="2"/>`;
  b += text(640,136,"🪨",28,C.TEXT,"middle");
  b += text(640,196,"Pebble",18,C.CALM_T,"middle","bold");
  b += text(640,216,"Your calm AI study companion",13,C.GRAY,"middle");
  // Conversation
  const msgs = [
    {t:"I'm feeling overwhelmed with my thesis chapter.",ai:false},
    {t:"That's understandable — thesis work is genuinely demanding.\nLet's break it into smaller, manageable steps.\nWhat's the specific part that feels heaviest right now?",ai:true},
    {t:"The literature review section — I don't know where to start.",ai:false},
    {t:"Let's make it concrete. You only need to do ONE thing right now:\nOpen your references list and pick 3 papers to read today.\nNothing more. Can you do that?",ai:true},
  ];
  let y = 250;
  msgs.forEach(m => {
    const lines = m.t.split("\n").length;
    const h = lines*22+20;
    if(m.ai) {
      b += chatBubble(240,y,640,m.t,true,C.CALM_T);
    } else {
      b += rect(680,y,360,h,C.CALM_T,12);
      b += `<text x="860" y="${y+22}" font-family="Arial,sans-serif" font-size="13" fill="${C.WHITE}" text-anchor="middle">${esc(m.t.split("\n")[0])}</text>`;
    }
    y += h + 16;
  });
  b += inputBar(80,660,1120,"Talk to Pebble...",C.CALM_T);
  await save("calmflow-pebble.jpg", wrap(W,H,C.CALM_BG,b));
}

async function calmflowRegister() {
  const W=1280,H=720;
  let b = `<rect x="0" y="0" width="${W/2}" height="${H}" fill="${C.CALM_BG}"/>`;
  b += `<rect x="${W/2}" y="0" width="${W/2}" height="${H}" fill="${C.CALM_P}"/>`;
  // Left: form
  b += text(80,70,"Noversa CalmFlow",26,C.CALM_T,"start","bold");
  b += text(80,98,"Calm, focused productivity for neurodiverse minds",13,C.GRAY);
  b += rect(80,130,520,500,C.CALM_P,16);
  b += `<rect x="80" y="130" width="520" height="500" rx="16" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
  b += text(340,180,"Create your account",20,C.TEXT,"middle","bold");
  b += text(340,204,"Start your calm productivity journey",13,C.GRAY,"middle");
  const fields = [{l:"Full name",v:"Taha Mahmoud"},{l:"Email address",v:"taha@student.du.edu.eg"},{l:"Password",v:"••••••••••••"}];
  fields.forEach((f,i) => {
    b += text(120,248+i*80,f.l,12,C.GRAY);
    b += rect(120,256+i*80,440,44,C.CARD,8);
    b += `<rect x="120" y="${256+i*80}" width="440" height="44" rx="8" fill="none" stroke="${i===0?C.CALM_T:C.BORDER}" stroke-width="${i===0?2:1}"/>`;
    b += text(140,278+i*80,f.v,14,C.TEXT);
  });
  // Granularity preference
  b += text(120,508,"I prefer tasks to be:",12,C.GRAY);
  ["Big steps","Medium","Small steps"].forEach((s,i) => {
    const active = i===2;
    b += rect(120+i*150,516,140,36,active?C.CALM_T:C.CARD,18);
    b += text(120+i*150+70,538,s,12,active?C.WHITE:C.GRAY,"middle");
  });
  b += button(120,570,440,"Create Account",C.CALM_T,C.WHITE);
  b += text(340,626,"Already have an account? Sign in",13,C.CALM_T,"middle");
  // Right panel
  b += text(730,100,"Designed for how you actually think",18,C.TEXT,"start","bold");
  const benefits = [
    "🧠  No alarming language — ever",
    "🎯  AI breaks goals into tiny steps",
    "🪨  Pebble: calm, always-available AI companion",
    "⏱   Adaptive focus timers (Pomodoro + custom)",
    "📄  Document summarization with AI highlights",
    "🌿  Breathing exercises integrated into breaks",
    "🔒  Your data stays private — not sold or shared",
  ];
  benefits.forEach((b_,i) => { b += text(730,160+i*64,b_,14,C.TEXT); });
  await save("calmflow-register.jpg", wrap(W,H,C.CALM_BG,b));
}

async function calmflowSettings() {
  const W=1280,H=720;
  let b = navBar(W,"Noversa CalmFlow — Settings",["← Home"],C.CALM_T);
  b += text(80,95,"Preferences & Personalization",20,C.TEXT,"start","bold");
  // Settings groups
  const groups = [
    {title:"Granularity",opts:["Macro (big goals)","Balanced steps","Micro (tiny tasks)"],sel:2},
    {title:"AI Tone",opts:["Gentle & encouraging","Neutral & clear","Direct & brief"],sel:0},
    {title:"Timer mode",opts:["Pomodoro 25/5","Custom duration","No timer"],sel:0},
  ];
  groups.forEach((g,gi) => {
    b += rect(80,130+gi*140,1120,120,C.CALM_P,12);
    b += text(110,165+gi*140,g.title,14,C.TEXT,"start","bold");
    g.opts.forEach((o,oi) => {
      const active = oi===g.sel;
      b += rect(110+oi*320,180+gi*140,300,44,active?C.CALM_T:C.CARD,8);
      b += `<rect x="${110+oi*320}" y="${180+gi*140}" width="300" height="44" rx="8" fill="none" stroke="${active?C.CALM_T:C.BORDER}" stroke-width="${active?2:1}"/>`;
      b += text(110+oi*320+150,206+gi*140,o,13,active?C.WHITE:C.GRAY,"middle");
    });
  });
  // Theme
  b += rect(80,556,1120,120,C.CALM_P,12);
  b += text(110,590,"Interface Theme",14,C.TEXT,"start","bold");
  ["Dark (default)","Sepia warm","High contrast"].forEach((t_,i) => {
    const active = i===0;
    b += rect(110+i*320,604,300,44,active?C.CALM_T:C.CARD,8);
    b += text(110+i*320+150,630,t_,13,active?C.WHITE:C.GRAY,"middle");
  });
  b += button(80,690,200,"Save Settings",C.CALM_T,C.WHITE);
  b += text(300,708,"Changes apply immediately — no page reload needed",12,C.GRAY);
  await save("calmflow-settings.jpg", wrap(W,H,C.CALM_BG,b));
}

async function calmflowSummary() {
  const W=1280,H=720;
  let b = navBar(W,"Noversa CalmFlow — Document Summary",["← Goals","Upload new"],C.CALM_T);
  b += text(80,95,"AI Document Summary",20,C.TEXT,"start","bold");
  b += text(80,118,"MSc_Thesis_Chapter2_LitReview.pdf  ·  47 pages  ·  Uploaded 2 min ago",13,C.GRAY);
  // Summary tiers
  b += rect(80,140,1120,80,C.CALM_P,12);
  b += `<rect x="80" y="140" width="1120" height="80" rx="12" fill="none" stroke="${C.AMBER}" stroke-width="2"/>`;
  b += badge(100,165,"HIGH PRIORITY",C.AMBER,"#1a1a1a");
  b += text(240,164,"Key Findings: Transformer models outperform RNNs by 23% on Arabic NLP benchmarks.",14,C.TEXT);
  b += text(240,184,"Action required: Update your Table 2 with Smith et al. (2022) results before submission.",13,C.TEXT);
  b += rect(80,236,1120,80,C.CALM_P,12);
  b += `<rect x="80" y="236" width="1120" height="80" rx="12" fill="none" stroke="${C.CALM_T}" stroke-width="1.5"/>`;
  b += badge(100,261,"MEDIUM",C.CALM_T,C.WHITE);
  b += text(240,260,"Background: BERT and GPT architectures are discussed in sections 2.3–2.5.",14,C.TEXT);
  b += text(240,280,"Suggestion: These are well-covered. No changes needed unless scope expands.",13,C.GRAY);
  b += rect(80,332,1120,80,C.CALM_P,12);
  b += `<rect x="80" y="332" width="1120" height="80" rx="12" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
  b += badge(100,357,"LOW",C.BORDER,C.GRAY);
  b += text(240,356,"Historical context: Sections 2.1–2.2 cover pre-2018 NLP methods.",14,C.TEXT);
  b += text(240,376,"No action needed. Good for background understanding only.",13,C.GRAY);
  // Pebble comment
  b += rect(80,430,1120,80,C.CALM_P,16);
  b += `<circle cx="116" cy="470" r="24" fill="${C.CALM_T}" opacity="0.3"/>`;
  b += text(116,476,"🪨",16,C.TEXT,"middle");
  b += text(156,460,"Pebble says:",13,C.CALM_T,"start","bold");
  b += text(156,480,"You only need to act on the HIGH priority item. The rest is just awareness. That's one small task — you can do it.",13,C.TEXT);
  // Chat integration
  b += rect(80,530,1120,140,C.CALM_P,12);
  b += text(110,560,"Discuss this document with Pebble:",14,C.TEXT,"start","bold");
  b += chatBubble(110,578,880,"What does this mean for my literature review gap?",false,C.CALM_T);
  b += inputBar(110,640,1080,"Ask Pebble about this document...",C.CALM_T);
  await save("calmflow-summary.jpg", wrap(W,H,C.CALM_BG,b));
}

async function calmflowTimer() {
  const W=1280,H=720;
  let b = navBar(W,"Noversa CalmFlow — Focus Timer",["← Home","History"],C.CALM_T);
  b += text(640,90,"Current Focus Session",18,C.GRAY,"middle");
  b += text(640,130,"Writing Chapter 4 Introduction",20,C.TEXT,"middle","bold");
  // Big timer ring
  const cx=640,cy=330,r=140;
  b += `<circle cx="${cx}" cy="${cy}" r="${r+20}" fill="${C.CALM_P}"/>`;
  b += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.BORDER}" stroke-width="12"/>`;
  // Arc: 65% progress (16 min of 25)
  const pct = 0.65, angle = pct * 2 * Math.PI;
  const x1 = cx + r * Math.sin(0), y1 = cy - r * Math.cos(0);
  const x2 = cx + r * Math.sin(angle), y2 = cy - r * Math.cos(angle);
  b += `<path d="M${x1},${y1} A${r},${r} 0 ${pct>0.5?1:0},1 ${x2},${y2}" fill="none" stroke="${C.CALM_T}" stroke-width="12" stroke-linecap="round"/>`;
  b += text(cx,cy-20,"16:18",40,C.TEXT,"middle","bold");
  b += text(cx,cy+20,"remaining",14,C.GRAY,"middle");
  b += text(cx,cy+50,"Session 3 of 5",13,C.CALM_T,"middle");
  // Controls
  b += button(440,490,140,"⏸ Pause",C.CALM_P,C.TEXT);
  b += `<rect x="440" y="490" width="140" height="36" rx="8" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
  b += button(596,490,140,"⏭ Skip",C.CALM_P,C.GRAY);
  b += `<rect x="596" y="490" width="140" height="36" rx="8" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
  b += button(752,490,100,"✗ End",C.CALM_P,C.GRAY);
  // Breathing and background task
  b += rect(80,546,480,140,C.CALM_P,12);
  b += text(160,578,"Ambient breathing guide",14,C.TEXT,"start","bold");
  ["inhale 4s","hold 4s","exhale 4s","hold 4s"].forEach((l,i) => {
    b += `<circle cx="${120+i*100}" cy="${620}" r="${i===0?20:14}" fill="${C.CALM_T}" opacity="${1-i*0.2}"/>`;
    b += text(120+i*100,656,l,10,C.GRAY,"middle");
  });
  b += rect(680,546,480,140,C.CALM_P,12);
  b += text(700,578,"Focus task:",13,C.GRAY,"start","bold");
  b += text(700,600,"Write the first paragraph of Section 4.1",14,C.TEXT);
  b += text(700,622,"(Chapter 4: System Design & Architecture)",13,C.GRAY);
  b += button(700,636,200,"Mark as done ✓",C.GREEN,C.WHITE);
  await save("calmflow-timer.jpg", wrap(W,H,C.CALM_BG,b));
}

async function calmflowDecompose() {
  // Goal decomposition view
  const W=1280,H=720;
  let b = navBar(W,"Noversa CalmFlow — Goal Decomposition",["← Goals"],C.CALM_T);
  b += text(80,95,"Breaking down: Submit MSc Thesis Draft",20,C.TEXT,"start","bold");
  b += text(80,120,"Pebble has broken this into 5 focused subtasks:",13,C.GRAY);
  // Tree layout
  b += rect(490,150,300,50,C.CALM_T,8);
  b += text(640,180,"Submit MSc Thesis Draft",13,C.WHITE,"middle","bold");
  b += `<line x1="640" y1="200" x2="640" y2="240" stroke="${C.BORDER}" stroke-width="2"/>`;
  // Branch lines
  const tasks = [
    {x:100,label:"Complete Chapter 4 (Design)",done:true},
    {x:330,label:"Write Chapter 5 (Testing)",done:false},
    {x:560,label:"Finalize references list",done:false},
    {x:790,label:"Supervisor review session",done:false},
    {x:1020,label:"Format & submit PDF",done:false},
  ];
  b += `<line x1="${tasks[0].x+80}" y1="240" x2="${tasks[4].x+80}" y2="240" stroke="${C.BORDER}" stroke-width="2"/>`;
  tasks.forEach(t => {
    b += `<line x1="${t.x+80}" y1="240" x2="${t.x+80}" y2="280" stroke="${C.BORDER}" stroke-width="2"/>`;
    b += rect(t.x,280,160,80,t.done?C.CALM_T:C.CALM_P,8);
    b += `<rect x="${t.x}" y="280" width="160" height="80" rx="8" fill="none" stroke="${t.done?C.CALM_T:C.BORDER}" stroke-width="${t.done?2:1}"/>`;
    const wrapLabel = (s:string)=> s.length>16 ? [s.slice(0,16),s.slice(16)] : [s];
    wrapLabel(t.label).forEach((l,li) => b += text(t.x+80,306+li*18,l,11,t.done?C.WHITE:C.TEXT,"middle"));
    if(t.done) b += text(t.x+80,348,"✓ Done",11,C.WHITE,"middle","bold");
  });
  // Pebble
  b += rect(80,400,1120,100,C.CALM_P,12);
  b += text(130,440,"🪨 Pebble: ",14,C.CALM_T,"start","bold");
  b += text(240,440,"\"Great progress on Chapter 4! The next step is ONE thing: open Chapter 5 and write just the introduction paragraph. Nothing more today.\"",14,C.TEXT);
  b += button(130,468,220,"Start Chapter 5 task →",C.CALM_T,C.WHITE);
  // Today's micro-tasks
  b += rect(80,520,1120,160,C.CALM_P,12);
  b += text(110,552,"Today's micro-tasks (from Pebble decomposition):",14,C.TEXT,"start","bold");
  const micro = [
    {l:"Open Chapter 5 document",done:false,time:"~10 min"},
    {l:"Write Section 5.1 topic sentence",done:false,time:"~15 min"},
    {l:"Add 2 test case descriptions",done:false,time:"~20 min"},
  ];
  micro.forEach((m,i) => {
    b += `<circle cx="110" cy="${582+i*42}" r="12" fill="${m.done?C.GREEN:C.BORDER}"/>`;
    b += text(136,587+i*42,m.l,13,C.TEXT);
    b += text(1050,587+i*42,m.time,12,C.GRAY,"end");
  });
  await save("calmflow-decompose.jpg", wrap(W,H,C.CALM_BG,b));
}

// ══════════════════════════════════════════════════════════════════════════
//  MOBILE screenshots (vertical 430×932)
// ══════════════════════════════════════════════════════════════════════════

async function mobileHome() {
  const W=430,H=932;
  let b = `<rect x="0" y="0" width="${W}" height="44" fill="${C.BG}"/>`;
  b += text(215,28,"9:41 AM",13,C.TEXT,"middle","bold");
  b += `<rect x="0" y="44" width="${W}" height="56" fill="${C.PANEL}"/>`;
  b += text(20,80,"Noversa",20,C.PURPLE,"start","bold");
  b += `<circle cx="400" cy="72" r="18" fill="${C.BORDER}"/>`;
  b += text(400,77,"👤",13,C.TEXT,"middle");
  // Hero
  b += text(215,145,"What would you",20,C.TEXT,"middle","bold");
  b += text(215,170,"like to do?",20,C.TEXT,"middle","bold");
  b += text(215,196,"Talk to our AI — it handles everything",13,C.GRAY,"middle");
  // Input bar
  b += rect(20,216,390,48,C.PANEL,24);
  b += `<rect x="20" y="216" width="390" height="48" rx="24" fill="none" stroke="${C.PURPLE}" stroke-width="1.5"/>`;
  b += text(50,244,"Ask me to compress a PDF...",13,C.GRAY);
  b += `<circle cx="392" cy="240" r="18" fill="${C.PURPLE}"/>`;
  b += text(392,245,"↑",16,C.WHITE,"middle");
  // Quick tools
  b += text(20,290,"Quick tools",15,C.TEXT,"start","bold");
  const tools = [
    {icon:"📦",l:"Compress"},
    {icon:"🔗",l:"Merge"},
    {icon:"📄",l:"Convert"},
    {icon:"✂️",l:"Split"},
  ];
  tools.forEach((t,i) => {
    const x=20+i*100;
    b += rect(x,308,88,100,C.PANEL,12);
    b += text(x+44,354,t.icon,24,C.TEXT,"middle");
    b += text(x+44,376,t.l,12,C.TEXT,"middle");
  });
  // Recent
  b += text(20,430,"Recent activity",15,C.TEXT,"start","bold");
  const rec=[
    {f:"thesis_draft.pdf",s:"Compressed · 74% smaller",t:"2h ago",i:"📦"},
    {f:"invoices.pdf",s:"Merged · 3 files combined",t:"Yesterday",i:"🔗"},
    {f:"contract.pdf",s:"Protected · password added",t:"2 days ago",i:"🔒"},
  ];
  rec.forEach((r,i) => {
    b += rect(20,452+i*90,390,80,C.PANEL,12);
    b += text(50,492+i*90,r.i,18,C.TEXT,"middle");
    b += text(80,478+i*90,r.f,13,C.TEXT,"start","bold");
    b += text(80,498+i*90,r.s,12,C.GRAY);
    b += text(390,488+i*90,r.t,11,C.GRAY,"end");
  });
  // Bottom nav
  b += rect(0,880,430,52,C.PANEL,0);
  b += `<rect x="0" y="880" width="430" height="1" fill="${C.BORDER}"/>`;
  const nav = [{icon:"🏠",l:"Home",active:true},{icon:"💬",l:"Chat",active:false},{icon:"🛠",l:"Tools",active:false},{icon:"👤",l:"Profile",active:false}];
  nav.forEach((n,i) => {
    b += text(54+i*108,908,n.icon,20,C.TEXT,"middle");
    b += text(54+i*108,924,n.l,10,n.active?C.PURPLE:C.GRAY,"middle");
  });
  await save("mobile-home.jpg", wrap(W,H,C.BG,b));
}

async function mobileChat() {
  const W=430,H=932;
  let b = `<rect x="0" y="0" width="${W}" height="44" fill="${C.BG}"/>`;
  b += text(215,28,"9:42 AM",13,C.TEXT,"middle","bold");
  b += `<rect x="0" y="44" width="${W}" height="56" fill="${C.PANEL}"/>`;
  b += text(20,78,"← Compress PDF",16,C.PURPLE,"start","bold");
  b += badge(280,78,"Processing…",C.AMBER,"#1a1a1a");
  // Messages
  const msgs = [
    {t:"Compress my thesis PDF please",ai:false,y:120},
    {t:"Of course! What compression level?\n• Light (best quality)\n• Balanced\n• Maximum (smallest file)",ai:true,y:180},
    {t:"Maximum please",ai:false,y:296},
    {t:"Got it — please upload your file now",ai:true,y:340},
  ];
  msgs.forEach(m => {
    if(m.ai) {
      b += rect(12,m.y,320,m.t.split("\n").length*22+18,C.PANEL,12);
      m.t.split("\n").forEach((l,j) => b += text(24,m.y+20+j*22,l,13,C.TEXT));
    } else {
      b += rect(418-280,m.y,280,46,C.PURPLE,12);
      b += text(418-20,m.y+26,m.t,13,C.WHITE,"end");
    }
  });
  // Upload area
  b += rect(12,440,406,120,C.PANEL,12);
  b += `<rect x="12" y="440" width="406" height="120" rx="12" fill="none" stroke="${C.PURPLE}" stroke-width="1.5" stroke-dasharray="8,4"/>`;
  b += text(215,490,"📎",28,C.TEXT,"middle");
  b += text(215,524,"Tap to upload PDF",13,C.PURPLE,"middle");
  b += text(215,542,"or drag and drop",12,C.GRAY,"middle");
  // Processing status
  b += rect(12,580,406,80,C.PANEL,12);
  b += `<rect x="12" y="580" width="406" height="80" rx="12" fill="none" stroke="${C.AMBER}" stroke-width="1.5"/>`;
  b += text(215,610,"⚙ Processing thesis.pdf",13,C.AMBER,"middle","bold");
  b += progressBar(40,628,350,0.72,C.PURPLE);
  b += text(215,652,"72% — applying maximum compression…",11,C.GRAY,"middle");
  // Bottom nav
  b += rect(0,880,430,52,C.PANEL,0);
  b += `<rect x="0" y="880" width="430" height="1" fill="${C.BORDER}"/>`;
  const nav = [{icon:"🏠",l:"Home",active:false},{icon:"💬",l:"Chat",active:true},{icon:"🛠",l:"Tools",active:false},{icon:"👤",l:"Profile",active:false}];
  nav.forEach((n,i) => {
    b += text(54+i*108,908,n.icon,20,C.TEXT,"middle");
    b += text(54+i*108,924,n.l,10,n.active?C.PURPLE:C.GRAY,"middle");
  });
  // Input
  b += rect(12,828,406,44,C.PANEL,22);
  b += `<rect x="12" y="828" width="406" height="44" rx="22" fill="none" stroke="${C.BORDER}" stroke-width="1"/>`;
  b += text(36,854,"Message Noversa…",13,C.GRAY);
  await save("mobile-chat.jpg", wrap(W,H,C.BG,b));
}

// ══════════════════════════════════════════════════════════════════════════
//  Main
// ══════════════════════════════════════════════════════════════════════════
async function main() {
  console.log("Generating synthetic UI screenshots...");
  await chatHome();
  await chatOptions();
  await chatResult();
  await chatToolReady();
  await chatHistory();
  await chatLogin();
  await chatTools();
  await latexHome();
  await latexEditor();
  await latexAiPanel();
  await latexExport();
  await latexSmartApply();
  await latexPreview();
  await calmflowHome();
  await calmflowPebble();
  await calmflowRegister();
  await calmflowSettings();
  await calmflowSummary();
  await calmflowTimer();
  await calmflowDecompose();
  await mobileHome();
  await mobileChat();
  console.log("Done — all screenshots generated.");
}

main().catch(e => { console.error(e); process.exit(1); });
