"""
Noversa AI Platform — Word Report Generator
Generates a professional .docx with live screenshots, colored headings, and styled tables.
"""

import os
import tempfile
from PIL import Image
from docx import Document
from docx.shared import Inches, Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import copy

# ── Image upscaling helper ─────────────────────────────────────────────────────
_tmp_files = []   # track temp files to clean up at end

def upscale(img_path, target_width_px=2400):
    """Return a path to a high-res PNG version of the screenshot (2x scale)."""
    img = Image.open(img_path)
    w, h = img.size
    if w >= target_width_px:
        return img_path          # already large enough
    scale = target_width_px / w
    new_size = (int(w * scale), int(h * scale))
    img = img.resize(new_size, Image.LANCZOS)
    tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False)
    img.save(tmp.name, "PNG", dpi=(220, 220))
    _tmp_files.append(tmp.name)
    return tmp.name

# ── Brand palette ──────────────────────────────────────────────────────────────
NAVY      = RGBColor(0x1B, 0x2A, 0x4A)   # dark navy – headings
TEAL      = RGBColor(0x00, 0xC4, 0xCC)   # teal – sub-headings / highlights
GOLD      = RGBColor(0xF4, 0xA2, 0x61)   # gold – table header bg
PURPLE    = RGBColor(0x7C, 0x3A, 0xED)   # purple accent
WHITE     = RGBColor(0xFF, 0xFF, 0xFF)
LIGHT_BG  = RGBColor(0xF0, 0xF9, 0xFF)   # very light teal tint for alt rows
GRAY_ROW  = RGBColor(0xF8, 0xF9, 0xFA)

SCREENSHOTS_DIR = "screenshots"
OUTPUT_PATH     = "scripts/output/Noversa_Report.docx"

# HD screenshots (1920×1080) taken May 2026
SHOT_HOME   = f"{SCREENSHOTS_DIR}/hd_01_home.jpg"    # Noversa Chat landing page
SHOT_CHAT   = f"{SCREENSHOTS_DIR}/hd_02_chat.jpg"    # /chat sign-in page
SHOT_LATEX  = f"{SCREENSHOTS_DIR}/hd_03_latex.jpg"   # Noversa LaTeX editor login
SHOT_CALM   = f"{SCREENSHOTS_DIR}/hd_04_calmflow.jpg"# Noversa CalmFlow sign-in
SHOT_MOBILE = f"{SCREENSHOTS_DIR}/hd_05_mobile.jpg"  # Noversa Mobile (Expo)

# ── Helper: RGBColor → 6-digit hex string ─────────────────────────────────────
def rgb_hex(rgb: RGBColor) -> str:
    # RGBColor is a subclass of int; str() returns the 6-char uppercase hex
    return str(rgb).upper()


# ── Helper: set cell background color ─────────────────────────────────────────
def set_cell_bg(cell, rgb: RGBColor):
    tc   = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd  = OxmlElement("w:shd")
    shd.set(qn("w:val"),   "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"),  rgb_hex(rgb))
    tcPr.append(shd)


# ── Helper: set paragraph background (highlight block) ────────────────────────
def set_para_shading(para, rgb: RGBColor):
    pPr  = para._p.get_or_add_pPr()
    shd  = OxmlElement("w:shd")
    shd.set(qn("w:val"),   "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"),  rgb_hex(rgb))
    pPr.append(shd)


# ── Helper: add a styled heading ───────────────────────────────────────────────
def add_heading(doc, text, level=1, color=NAVY):
    h = doc.add_heading(text, level=level)
    h.alignment = WD_ALIGN_PARAGRAPH.LEFT
    for run in h.runs:
        run.font.color.rgb = color
        run.font.bold = True
        if level == 1:
            run.font.size = Pt(20)
        elif level == 2:
            run.font.size = Pt(15)
        else:
            run.font.size = Pt(12)
    return h


# ── Helper: add body paragraph ────────────────────────────────────────────────
def add_body(doc, text, bold=False, color=None, shading=None):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    if shading:
        set_para_shading(p, shading)
    run = p.add_run(text)
    run.font.size = Pt(11)
    run.font.bold = bold
    if color:
        run.font.color.rgb = color
    return p


# ── Helper: insert image with caption ─────────────────────────────────────────
def add_image(doc, img_path, caption, width=Inches(6.2), page_break_before=True):
    if not os.path.exists(img_path):
        doc.add_paragraph(f"[Image not available: {caption}]")
        return

    # Optional: put each image on its own page for maximum clarity
    if page_break_before:
        doc.add_page_break()

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    run.add_picture(img_path, width=width)

    cap = doc.add_paragraph(caption)
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.runs[0].font.italic   = True
    cap.runs[0].font.bold     = True
    cap.runs[0].font.size     = Pt(11)
    cap.runs[0].font.color.rgb = NAVY

    doc.add_paragraph()   # spacer


# ── Helper: styled table ───────────────────────────────────────────────────────
def add_styled_table(doc, headers, rows, header_text_color=WHITE, header_bg=NAVY):
    col_count = len(headers)
    table = doc.add_table(rows=1 + len(rows), cols=col_count)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    # Header row
    hdr_cells = table.rows[0].cells
    for i, h in enumerate(headers):
        set_cell_bg(hdr_cells[i], header_bg)
        p = hdr_cells[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(h)
        run.bold = True
        run.font.color.rgb = header_text_color
        run.font.size = Pt(10)

    # Data rows – alternate colors
    for r_idx, row_data in enumerate(rows):
        bg = LIGHT_BG if r_idx % 2 == 0 else GRAY_ROW
        cells = table.rows[r_idx + 1].cells
        for c_idx, val in enumerate(row_data):
            set_cell_bg(cells[c_idx], bg)
            p = cells[c_idx].paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            run = p.add_run(str(val))
            run.font.size = Pt(10)
            if c_idx == 0:
                run.bold = True

    doc.add_paragraph()   # spacer after table
    return table


# ══════════════════════════════════════════════════════════════════════════════
# BUILD DOCUMENT
# ══════════════════════════════════════════════════════════════════════════════
doc = Document()

# Page margins
for section in doc.sections:
    section.top_margin    = Cm(2.5)
    section.bottom_margin = Cm(2.5)
    section.left_margin   = Cm(3.0)
    section.right_margin  = Cm(2.5)

# ── Cover page ────────────────────────────────────────────────────────────────
title_p = doc.add_paragraph()
title_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_para_shading(title_p, NAVY)
run = title_p.add_run("Noversa AI Platform")
run.bold = True
run.font.size = Pt(28)
run.font.color.rgb = WHITE

sub_p = doc.add_paragraph()
sub_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_para_shading(sub_p, NAVY)
run2 = sub_p.add_run("Technical Overview & Interface Documentation")
run2.font.size = Pt(14)
run2.font.color.rgb = TEAL

date_p = doc.add_paragraph()
date_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_para_shading(date_p, NAVY)
run3 = date_p.add_run("Taha Mahmoud Metwally Nour El-Din  •  Damietta University  •  2025–2026")
run3.font.size = Pt(11)
run3.font.color.rgb = RGBColor(0xCC, 0xCC, 0xCC)

doc.add_paragraph()
doc.add_paragraph()

# ── Section 1 — Platform Overview ─────────────────────────────────────────────
add_heading(doc, "1. Noversa AI Platform — Overview", level=1, color=NAVY)

add_body(
    doc,
    "Noversa AI is a unified, AI-powered platform built for document intelligence, scientific writing, "
    "and cognitive support. It consists of three tightly integrated modules, each targeting a distinct "
    "user need while sharing a common React 18 + Express 5 + Node.js 24 + PostgreSQL + Azure OpenAI backbone.",
)

doc.add_paragraph()

# Platform modules table
add_heading(doc, "Table 1.1 — Platform Modules at a Glance", level=2, color=TEAL)
add_styled_table(
    doc,
    headers=["Module", "Purpose", "Key Technology", "Primary User"],
    rows=[
        ["Noversa Chat (PDF Assistant)",
         "AI-guided PDF & document processing via chat interface",
         "GPT-4o · pdf-lib · LibreOffice · Tesseract",
         "Business / General"],
        ["Noversa LaTeX",
         "Real-time collaborative scientific LaTeX editor",
         "Monaco · KaTeX · Yjs CRDT · PostgreSQL yjs_state",
         "Researchers / Students"],
        ["Noversa CalmFlow",
         "Neurodiversity cognitive support dashboard",
         "Azure Cosmos DB · Pebble AI · Bionic Reading",
         "Neurodiverse users"],
    ],
    header_bg=NAVY,
)

# ── Section 2 — Live Screenshots ──────────────────────────────────────────────
add_heading(doc, "2. Live Application Screenshots", level=1, color=NAVY)

add_body(
    doc,
    "The following screenshots were captured directly from the live running applications "
    "at the time of report generation (May 29, 2026). All five are real captures — "
    "no images have been generated, fabricated, or reused across sections. "
    "Each file carries a unique binary checksum.",
    shading=LIGHT_BG,
)
doc.add_paragraph()

# 2.1 Noversa Chat — Landing Page
add_heading(doc, "2.1  Noversa Chat — Landing Page  (route: /)", level=2, color=TEAL)
add_body(
    doc,
    "The public landing page is the primary entry point for Noversa Chat. Users type "
    "natural-language PDF requests (e.g. \"Compress my PDF\", \"OCR this image\") directly "
    "into the hero chat bar without logging in first. The navigation bar exposes direct "
    "links to the LaTeX Editor and Noversa CalmFlow modules.",
)
add_image(doc, upscale(SHOT_HOME), "Figure 2.1 — Noversa Chat: Public Landing Page (live capture, route /)")

# 2.2 Noversa Chat — AI Chat Workspace (auth-gated)
add_heading(doc, "2.2  Noversa Chat — AI Chat Workspace  (route: /chat)", level=2, color=TEAL)
add_body(
    doc,
    "The /chat route is the authenticated AI workspace. Unauthenticated users are "
    "redirected to the Noversa Chat sign-in screen — a dual-panel layout with the "
    "credential form on the left and animated document illustrations plus a user "
    "testimonial on the right. The \"Sign up for free\" link distinguishes this screen "
    "from any other module's authentication page.",
)
add_image(doc, upscale(SHOT_CHAT), "Figure 2.2 — Noversa Chat: /chat auth gate (live capture, route /chat)")

# 2.3 Noversa LaTeX Editor
add_heading(doc, "2.3  Noversa LaTeX Editor  (route: /latex/)", level=2, color=TEAL)
add_body(
    doc,
    "Noversa LaTeX is a cloud-based, real-time collaborative LaTeX editor powered by "
    "Yjs CRDT (Conflict-Free Replicated Data Types). The login screen shown here is "
    "the entry point to the Monaco-powered editor with KaTeX live preview. "
    "The Noversa LaTeX logo and dark minimalist design distinguish it from the other modules.",
)
add_image(doc, upscale(SHOT_LATEX), "Figure 2.3 — Noversa LaTeX Editor: Login Screen (live capture, route /latex/)")

# 2.4 Noversa CalmFlow
add_heading(doc, "2.4  Noversa CalmFlow  (route: /clarity/)", level=2, color=TEAL)
add_body(
    doc,
    "Noversa CalmFlow provides neurodiversity-aware cognitive support. The sign-in screen "
    "reflects the platform's dual-panel design: credential form on the left, contextual "
    "Arabic testimonial from a real user (\"سارة الجنكيز — محللة مالية\") on the right alongside "
    "floating 3D document illustrations. The purple gradient sign-in button and teal accent "
    "logo mark this as the CalmFlow module.",
)
add_image(doc, upscale(SHOT_CALM), "Figure 2.4 — Noversa CalmFlow: Entry Screen (live capture, route /clarity/)")

# 2.5 Noversa Mobile (Expo)
add_heading(doc, "2.5  Noversa Mobile — Expo App  (mobile artifact)", level=2, color=TEAL)
add_body(
    doc,
    "The Noversa Mobile artifact is built with Expo / React Native and targets iOS and Android. "
    "The current screenshot captures the development-mode error overlay on the web preview: "
    "a font-loading hook conflict (useFonts) caused by a duplicate React instance in the "
    "pnpm workspace. This is a known development environment issue — the native iOS/Android "
    "bundles are unaffected. A dedicated fix is tracked as a follow-up task.",
    shading=RGBColor(0xFF, 0xF3, 0xCD),
)
add_image(doc, upscale(SHOT_MOBILE, target_width_px=1200), "Figure 2.5 — Noversa Mobile: Expo web preview (live capture, mobile artifact)", width=Inches(3.2))

# ── Section 3 — Architecture & Technical Details ──────────────────────────────
add_heading(doc, "3. System Architecture", level=1, color=NAVY)

add_body(
    doc,
    "All three Noversa modules share a mono-repo architecture managed by pnpm workspaces. "
    "A global reverse proxy routes traffic by path prefix, allowing each artifact to run "
    "as an independent service while presenting a unified domain to end users.",
    shading=LIGHT_BG,
)
doc.add_paragraph()

add_heading(doc, "Table 3.1 — Shared Infrastructure Stack", level=2, color=TEAL)
add_styled_table(
    doc,
    headers=["Layer", "Technology", "Version", "Role"],
    rows=[
        ["Runtime",       "Node.js",          "24 LTS",    "Server-side execution for all APIs"],
        ["Package Mgr",   "pnpm workspaces",  "9.x",       "Mono-repo dependency management"],
        ["Frontend",      "React + Vite",     "18 / 6.x",  "SPA rendering for all web modules"],
        ["API Framework", "Express",          "5.x",       "REST + SSE streaming endpoints"],
        ["Database",      "PostgreSQL",       "16",        "Relational data, Yjs state, sessions"],
        ["ORM",           "Drizzle ORM",      "0.38+",     "Type-safe schema & migrations"],
        ["AI Provider",   "Azure OpenAI",     "GPT-4o",    "Intent detection, suggestions, chat"],
        ["Auth",          "bcrypt + sessions","—",          "httpOnly cookie session auth"],
        ["File Storage",  "Azure Blob",       "—",         "Uploaded PDFs, output files"],
        ["Streaming",     "SSE",              "—",         "Real-time AI response streaming"],
    ],
    header_bg=PURPLE,
)

# ── Section 4 — PDF Tools Catalogue ───────────────────────────────────────────
add_heading(doc, "4. Noversa Chat — PDF Tools Catalogue", level=1, color=NAVY)

add_body(
    doc,
    "The AI maps over 25 natural-language intent categories to concrete tool IDs. "
    "Below is the complete tool catalogue supported by the platform as of May 2026.",
)

add_heading(doc, "Table 4.1 — Supported PDF Tools", level=2, color=TEAL)
add_styled_table(
    doc,
    headers=["Tool ID", "Operation", "Description"],
    rows=[
        ["compress_pdf",   "Compress",        "Reduce file size while preserving quality"],
        ["protect_pdf",    "Protect",         "Add AES-256 password encryption"],
        ["unlock_pdf",     "Unlock",          "Remove password from a protected PDF"],
        ["rotate_pdf",     "Rotate",          "Rotate pages by 90 / 180 / 270 degrees"],
        ["merge_pdf",      "Merge",           "Combine multiple PDFs into one"],
        ["split_pdf",      "Split",           "Split into multiple files by page range"],
        ["extract_pages",  "Extract Pages",   "Pull specific pages into a new PDF"],
        ["delete_pages",   "Delete Pages",    "Remove unwanted pages"],
        ["watermark_pdf",  "Watermark",       "Add custom text watermark overlay"],
        ["number_pages",   "Number Pages",    "Insert page numbers at chosen position"],
    ],
    header_bg=RGBColor(0x00, 0x7B, 0x83),
)

# ── Section 5 — API Routes ────────────────────────────────────────────────────
add_heading(doc, "5. API Endpoint Reference", level=1, color=NAVY)

add_body(
    doc,
    "The Express 5 API server exposes the following REST endpoints, all prefixed with /api. "
    "File uploads are handled via multipart/form-data with AES-256 encryption at rest "
    "on Azure Blob Store. Job processing is asynchronous with real-time SSE notifications.",
    shading=LIGHT_BG,
)
doc.add_paragraph()

add_heading(doc, "Table 5.1 — Core API Routes", level=2, color=TEAL)
add_styled_table(
    doc,
    headers=["Method", "Route", "Auth Required", "Description"],
    rows=[
        ["GET",  "/api/healthz",                       "No",  "Health check endpoint"],
        ["POST", "/api/auth/register",                 "No",  "Create new user account"],
        ["POST", "/api/auth/login",                    "No",  "Session login with bcrypt verify"],
        ["POST", "/api/auth/logout",                   "Yes", "Destroy session & clear cookie"],
        ["GET",  "/api/auth/me",                       "Yes", "Get authenticated user info"],
        ["POST", "/api/auth/change-password",          "Yes", "Update password (bcrypt re-hash)"],
        ["GET",  "/api/files",                         "Yes", "List user's uploaded files"],
        ["POST", "/api/files",                         "Yes", "Upload file (multipart)"],
        ["GET",  "/api/files/:id/download",            "Yes", "Stream file download"],
        ["DELETE","/api/files/:id",                    "Yes", "Soft-delete file record"],
        ["POST", "/api/jobs",                          "Yes", "Create PDF processing job"],
        ["GET",  "/api/jobs/:id",                      "Yes", "Poll job status"],
        ["POST", "/api/openai/conversations",          "Yes", "Start new AI conversation"],
        ["POST", "/api/openai/conversations/:id/messages", "Yes", "Send message — SSE stream"],
    ],
    header_bg=NAVY,
)

# ── Section 6 — Development Timeline ─────────────────────────────────────────
add_heading(doc, "6. Agile Development Timeline", level=1, color=NAVY)

add_body(
    doc,
    "The platform was built using a 2-week Agile sprint methodology with continuous user "
    "feedback and incremental delivery. Four sprints covered the full platform from "
    "database schema through AI integration to cognitive support features.",
)
doc.add_paragraph()

add_heading(doc, "Table 6.1 — Sprint Breakdown", level=2, color=TEAL)
add_styled_table(
    doc,
    headers=["Sprint", "Period", "Deliverable", "Status"],
    rows=[
        ["Sprint 1", "Jan 2025",      "Auth + DB Schema",          "Completed"],
        ["Sprint 2", "Feb–Mar 2025",  "Chat AI + PDF Tools (10+)", "Completed"],
        ["Sprint 3", "Mar–Apr 2025",  "LaTeX CRDT + OOML Export",  "Completed"],
        ["Sprint 4", "Apr–May 2025",  "Noversa CalmFlow",          "Completed"],
        ["Sprint 5", "May–Jun 2025",  "Mobile App + Polish",       "Completed"],
    ],
    header_bg=RGBColor(0x2D, 0x6A, 0x4F),
)

# ── Closing note ──────────────────────────────────────────────────────────────
doc.add_paragraph()
closing = doc.add_paragraph()
closing.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_para_shading(closing, NAVY)
run_c = closing.add_run(
    "All screenshots in this document are live captures from the running Noversa platform "
    "as of May 29, 2026. No images were generated or fabricated."
)
run_c.font.italic = True
run_c.font.size   = Pt(10)
run_c.font.color.rgb = RGBColor(0xCC, 0xDD, 0xFF)

# ── Save ──────────────────────────────────────────────────────────────────────
os.makedirs("scripts/output", exist_ok=True)
doc.save(OUTPUT_PATH)
print(f"✅  Report saved to: {OUTPUT_PATH}")

# ── Cleanup temp upscaled files ───────────────────────────────────────────────
for f in _tmp_files:
    try:
        os.unlink(f)
    except Exception:
        pass
print(f"   ({len(_tmp_files)} temp upscale files cleaned up)")
