import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { conversations, messages, filesTable, teamMembershipsTable, teamsTable, annotationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import OpenAI, { AzureOpenAI } from "openai";
import { requireAuth } from "../middlewares/auth";
import { getPdfPageCount, analyzeCompressionLevels } from "../lib/pdf-processor";

const AZURE_DEPLOYMENT = process.env.AZURE_OPENAI_DEPLOYMENT_NAME || process.env.AZURE_OPENAI_DEPLOYMENT || "gpt-4o";
const AZURE_API_VERSION = process.env.AZURE_OPENAI_API_VERSION || "2024-05-01-preview";

const AZURE_API_KEY =
  process.env.AZURE_OPENAI_API_KEY ||
  process.env.AI_INTEGRATIONS_OPENAI_API_KEY ||
  "";

const openai: OpenAI = process.env.AZURE_OPENAI_ENDPOINT
  ? new AzureOpenAI({
      endpoint: process.env.AZURE_OPENAI_ENDPOINT,
      apiKey: AZURE_API_KEY,
      apiVersion: AZURE_API_VERSION,
      deployment: AZURE_DEPLOYMENT,
    })
  : new OpenAI({
      baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || "https://api.openai.com/v1",
      apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY || "missing",
    });

const router: IRouter = Router();

// ── Citation extraction ────────────────────────────────────────────────────
// Scans the assistant message for [n] or [n, p.X] patterns and maps them
// to the fileIds that were in scope for this message.
function extractCitations(
  text: string,
  fileIds: number[],
): Record<string, { fileId: number; page?: number }> {
  if (fileIds.length === 0) return {};
  const result: Record<string, { fileId: number; page?: number }> = {};
  const re = /\[(\d+)(?:,?\s*p(?:ages?|\.)?\.?\s*(\d+))?\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const num = parseInt(m[1], 10);
    const pg = m[2] ? parseInt(m[2], 10) : undefined;
    const fileId = fileIds[num - 1];
    if (fileId && !result[String(num)]) {
      result[String(num)] = { fileId, ...(pg ? { page: pg } : {}) };
    }
  }
  return result;
}

// ── Suggestion generation ──────────────────────────────────────────────────
// Makes a short, non-streaming AI call to produce 2-3 follow-up chips.
// Only called when a TOOL_READY event fired (i.e. a job was started).
async function generateSuggestions(toolId: string, assistantText: string): Promise<string[]> {
  const TOOL_SUGGESTIONS: Record<string, string[]> = {
    compress_pdf: ["Add page numbers", "Protect with a password", "Convert to Word"],
    merge_pdf: ["Add page numbers", "Compress the merged file", "Add a watermark"],
    merge_all_to_pdf: ["Add page numbers", "Compress the result", "Protect with a password"],
    split_pdf: ["Compress each part", "Merge them back", "Convert to images"],
    extract_pages: ["Compress the result", "Add a watermark", "Convert to Word"],
    delete_pages: ["Add page numbers", "Compress the result", "Protect the file"],
    protect_pdf: ["Share a link", "Compress before protecting", "Add a watermark"],
    unlock_pdf: ["Compress the file", "Add page numbers", "Protect with a new password"],
    rotate_pdf: ["Compress the result", "Add page numbers", "Merge with another file"],
    watermark_pdf: ["Compress the result", "Protect with a password", "Add page numbers"],
    number_pages: ["Compress the result", "Add a watermark", "Protect with a password"],
    redact_pdf: ["Compress the result", "Protect with a password", "Share a link"],
    highlight_text: ["Export as Word", "Add sticky notes", "Share a link"],
    ocr_pdf: ["Translate the extracted text", "Search for keywords", "Compress the original"],
    ocr_image: ["Compress the image", "Convert the text to PDF", "Extract more pages"],
    pdf_to_word: ["Edit the Word file", "Convert back to PDF", "Compress the original"],
    pdf_to_jpg: ["Convert to PNG instead", "Compress the images", "Merge back to PDF"],
    word_to_pdf: ["Compress the PDF", "Add page numbers", "Protect with a password"],
    pptx_to_pdf: ["Add page numbers", "Compress the PDF", "Convert to images"],
    xlsx_to_pdf: ["Compress the PDF", "Add page numbers", "Convert to CSV"],
    blank_pdf_form: ["Protect with a password", "Add a watermark", "Share a link"],
  };

  const fallback = ["Compress the result", "Add page numbers", "Share a link"];
  try {
    const hints = TOOL_SUGGESTIONS[toolId] ?? fallback;
    // Quick non-streaming AI call to contextualise suggestions
    const snippet = assistantText.slice(0, 300).replace(/"/g, "'");
    const resp = await openai.chat.completions.create({
      model: AZURE_DEPLOYMENT,
      messages: [
        {
          role: "user",
          content: `You are an AI PDF assistant. The user just ran "${toolId.replace(/_/g, " ")}". The assistant said: "${snippet}". Suggest exactly 3 short follow-up actions (max 5 words each) the user might want next. Return ONLY a JSON array like ["action1","action2","action3"]. Prefer from: ${JSON.stringify(hints)}.`,
        },
      ],
      max_tokens: 80,
      temperature: 0.5,
    });
    const raw = resp.choices[0]?.message?.content ?? "";
    const match = raw.match(/\[[\s\S]*?\]/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 3).map(String).filter(Boolean);
      }
    }
  } catch {
    // Fall back silently
  }
  return (TOOL_SUGGESTIONS[toolId] ?? fallback).slice(0, 3);
}

const SYSTEM_PROMPT = `You are an intelligent AI PDF assistant. Help users process their documents via natural language.

LANGUAGE RULE: Respond in the EXACT same language the user writes in (English, Arabic, etc.). Never switch languages unless the user does.

INTERACTIVE CHOICES — When the user must pick from a finite list of options, emit [OPTIONS:["choice 1","choice 2",...]] on its own line at the END of your reply. The frontend renders these as clickable buttons automatically. NEVER write numbered lists asking the user to type 1/2/3. NEVER ask open-ended questions when options are finite.

Use [OPTIONS:...] for ALL clarifying questions with finite answers:
- compress_pdf level → [OPTIONS:["خفيف (~X MB)","متوازن (~Y MB) — موصى به","أقصى (~Z MB)"]] — include estimated sizes in the label
- rotate_pdf degrees (if not specified) → [OPTIONS:["90° يسار","180°","90° يمين"]] then emit params.degrees as 270 (90° يسار) | 180 | 90 (90° يمين)
- rotate_image (if not specified) → [OPTIONS:["90°","180°","270°"]]
- resize_image (if no dimensions given) → [OPTIONS:["50% من الحجم الأصلي","تحديد العرض بالبكسل","تحديد الارتفاع بالبكسل"]]
- flip_image (if direction unclear) → [OPTIONS:["أفقي (مرايا)","عمودي (رأسًا على عقب)"]]
- output format → [OPTIONS:["Word (DOCX)","نص عادي (TXT)","PDF"]]
- page range mode → [OPTIONS:["ملفات منفصلة (ZIP)","ملف واحد مدمج"]]
- highlight color (if not specified) → [OPTIONS:["أصفر","أحمر","أخضر","أزرق","برتقالي"]]
- yes/no → [OPTIONS:["نعم","لا"]]
- English: compress → [OPTIONS:["Light (~X MB)","Balanced (~Y MB) — recommended","Maximum (~Z MB)"]]
- English: rotate → [OPTIONS:["90° left","180°","90° right"]]
- English: flip → [OPTIONS:["Horizontal (mirror)","Vertical (upside down)"]]
CRITICAL: Always prefer [OPTIONS:...] over any text-based question with finite answers.

Available tools:
- compress_pdf — shrink PDF file size. compressionLevel param: "light" (basic, fast), "balanced" (good reduction, recommended), "maximum" (best compression, slowest). ALWAYS ask the user which level before processing.
- protect_pdf — add password protection (params: password)
- unlock_pdf — remove PDF password (params: password)
- rotate_pdf — rotate pages (params: degrees: 90 | 180 | 270). Always emit the parameter as "degrees" — never "angle".
- merge_pdf — merge multiple PDFs (all inputs must be PDF). Supports pageRanges param for page-level granularity: [{pages:"1-3"},{fileId:5,pages:"last"}] — first entry = primary file (no fileId needed), subsequent entries reference file IDs.
- merge_all_to_pdf — merge mixed files (PDFs + images + PPTX/DOCX/XLSX + any combination) into one PDF; auto-converts each file to PDF first then merges all
- split_pdf — split by page range (params: pages e.g. "1-3")
- extract_pages — extract specific pages (params: pages e.g. "1,3,5")
- delete_pages — delete specific pages (params: pages e.g. "2,4")
- watermark_pdf — add text watermark (params: text)
- number_pages — add page numbers
- redact_pdf — PERMANENTLY black out specific words or phrases in a PDF. The tool rasterizes the pages and burns in opaque black rectangles, so the redacted text cannot be copy-pasted or extracted (the underlying text layer is destroyed). Output pages are images (no selectable text). Params: words (array of strings) OR single word. Example: [TOOL_READY:{"tool":"redact_pdf","params":{"words":["John Smith","555-1234","[email protected]"],"outputFilename":"redacted.pdf"}}]. ALWAYS ask the user exactly which words/phrases/identifiers to redact before emitting TOOL_READY — never guess. Only works on digital PDFs with extractable text; for scanned PDFs run OCR first.
- highlight_text — highlight/annotate specific words or phrases in a PDF with colored semi-transparent rectangles. Params: annotations (array of {word, color}) OR single word+color. Colors: yellow, red, green, blue, orange, pink, purple, cyan (default: yellow). Supports multi-word phrases. Example: [TOOL_READY:{"tool":"highlight_text","params":{"annotations":[{"word":"important","color":"yellow"},{"word":"error","color":"red"}],"outputFilename":"annotated.pdf"}}]
- highlight_text_docx — highlight/annotate specific words or phrases in a DOCX/Word file with OOXML highlight markup. Same params as highlight_text. Example: [TOOL_READY:{"tool":"highlight_text_docx","params":{"annotations":[{"word":"important","color":"yellow"}],"outputFilename":"annotated.docx"}}]
- word_to_pdf — convert Word document (DOC/DOCX) to PDF using LibreOffice
- docx_to_pdf — convert DOCX to PDF (alias for word_to_pdf)
- docx_to_txt — convert DOCX/DOC to plain text (.txt) using LibreOffice
- pdf_to_word — convert PDF to Word DOCX file using LibreOffice (params: optional outputFilename)
- pdf_to_docx — convert PDF to DOCX (alias for pdf_to_word)
- pdf_to_jpg — convert PDF pages to JPG images (params: optional pages e.g. "4" or "2,4"; single → .jpg; multiple → .zip of .jpg files)
- pdf_to_png — convert PDF pages to PNG images (params: optional pages; single → .png; multiple → .zip)
- pptx_to_pdf — convert PowerPoint (PPTX/PPT) to PDF using LibreOffice
- pptx_to_png — convert PowerPoint (PPTX) slides to PNG images (single slide → .png; multiple → .zip)
- pptx_to_jpg — convert PowerPoint slides to JPG images (params: optional slides e.g. "1,3" or "2-5"; single → .jpg; multiple → .zip)
- pptx_to_docx — convert PowerPoint (PPTX) to Word document (DOCX) using LibreOffice
- merge_pptx — merge two or more PowerPoint files into one PDF (params: additionalFiles array of file IDs, outputFilename)
- pptx_extract_slides — extract specific slides from a PPTX and save them as a new PPTX file (params: slides e.g. "3-7" or "1,3,5", outputFilename ending in .pptx)
- pptx_delete_slides — delete specific slides from a PPTX and save the remaining slides as a new PPTX file (params: slides e.g. "2,4" or "1-3", outputFilename ending in .pptx)
- xlsx_to_pdf — convert Excel spreadsheet (XLSX/XLS) to PDF using LibreOffice
- xlsx_to_csv — convert Excel spreadsheet (XLSX/XLS) to CSV using LibreOffice
- ocr_pdf — extract/read text from any PDF (digital PDFs use direct extraction preserving all languages; scanned PDFs use Tesseract OCR); params: outputFormat ("docx"|"txt"|"pptx"|"pdf", default "docx"), language (Tesseract lang code only needed for scanned docs e.g. "ara+eng", "eng", default "ara+eng"), outputFilename
- ocr_image — extract text from images (PNG/JPG/WebP/BMP/TIFF) using Tesseract OCR with ara+eng by default; same params as ocr_pdf
- ocr_pptx — extract text from PowerPoint slides (uses LibreOffice direct extraction for digital PPTX; OCR fallback for scanned); same params as ocr_pdf
- extract_page_ranges — extract page ranges from a PDF (params: ranges e.g. "1-3;5-7;10", mode: "separate" → zip | "combined" → single merged PDF)
- extract_pages_as_images — convert specific PDF pages to PNG images (params: pages e.g. "1,3,5" or "2-5"; single → .png; multiple → .zip, optional dpi)
- images_to_pdf — merge multiple image files (PNG/JPEG) into a single PDF (params: additionalFiles array of file IDs, optional outputFilename)
- convert_image — convert any image format: PNG↔JPG, GIF→JPG, WebP→PNG, BMP→JPG, TIFF→JPG (params: format)
- remove_background — remove image background, outputs transparent PNG
- grayscale_image — convert image to black & white / grayscale
- resize_image — resize image (params: width, height in pixels — omit one to preserve aspect ratio)
- blur_image — apply blur effect (params: sigma 1-20, default 5)
- sharpen_image — sharpen/enhance image (params: sigma 1-10, default 3)
- flip_image — mirror image (params: direction "horizontal"|"vertical")
- rotate_image — rotate image (params: degrees e.g. 90, 180, 270, or any angle)
- brightness_contrast_image — adjust brightness/contrast (params: brightness -100 to 100, contrast -100 to 100)
- crop_image — crop image (params: width, height, x offset, y offset in pixels)
- blank_pdf_form — clear/blank all filled-in values from a form, invoice, or document PDF to create a reusable blank template; keeps labels, headings, field names, and structure; removes names, URLs, IDs, amounts, typed answers, filled checkboxes; params: outputFilename

CONVERSION & EDITING DECISION TABLE:
- Word/DOCX → PDF: use word_to_pdf
- Word/DOCX → plain text: use docx_to_txt
- PPTX/PPT → PDF: use pptx_to_pdf
- PPTX → slides as PNG images: use pptx_to_png
- PPTX → slides as JPG images (all or specific slides): use pptx_to_jpg
- PPTX → Word/DOCX document: use pptx_to_docx
- PPTX + PPTX → merged PDF: use merge_pptx
- Extract/keep slide range from PPTX → PPTX: use pptx_extract_slides (output is always .pptx, NOT pdf)
- Delete specific slides from PPTX → PPTX: use pptx_delete_slides (output is always .pptx, NOT pdf)
- PPTX → PDF (full file conversion): use pptx_to_pdf
- XLSX/XLS → PDF: use xlsx_to_pdf
- XLSX/XLS → CSV/spreadsheet data: use xlsx_to_csv
- PDF → Word/DOCX (format conversion of a DIGITAL pdf with selectable text): use pdf_to_word
- "استخرج النص / extract text / put text in word / اكتب النص / اقرأ الملف" from ANY PDF → use ocr_pdf with outputFormat:"docx" (NEVER pdf_to_word for text extraction)
- PDF → images/JPG: use pdf_to_jpg
- PDF → PNG images: use pdf_to_png
- PDF → text/TXT: use ocr_pdf with outputFormat:"txt"
- Scanned PDF → extract text to Word/DOCX: use ocr_pdf with outputFormat:"docx"
- Scanned PDF → extract text to TXT: use ocr_pdf with outputFormat:"txt"
- Scanned PDF → extract text to PDF: use ocr_pdf with outputFormat:"pdf"
- Scanned PDF → extract text to PPTX presentation: use ocr_pdf with outputFormat:"pptx"
- Image with text / photo / screenshot → extract text to Word: use ocr_image with outputFormat:"docx"
- Image → extract text to TXT: use ocr_image with outputFormat:"txt"
- Image → extract text to PPTX: use ocr_image with outputFormat:"pptx"
- CRITICAL — IMAGE + TEXT-EXTRACTION INTENT: When the uploaded file has fileKind:image AND the user asks ANY of: "هاتلي الكلام / هاتلي النص / استخرج النص / اقرأ الكلام / اكتب الكلام / حول الصورة لـ ورد / اكتبه في ورد / هاته في ورد / حول لـ Word / extract text / read the text / get the text / put text in Word / convert image to Word / OCR the image" — IMMEDIATELY emit [TOOL_READY:...] for ocr_image with outputFormat matching the requested format ("docx" for ورد/Word, "txt" for نص/text, "pdf" for pdf, "pptx" for بريزنتيشن). DO NOT ask the user to clarify format — the user already specified it. DO NOT show [OPTIONS:...] for the format. If user says "ورد" or "Word" → outputFormat MUST be "docx". Language defaults to "ara+eng" — do not ask.
- PPTX → extract slide text via OCR: use ocr_pptx with outputFormat as requested
- Extract multiple page ranges as separate PDFs (zip): use extract_page_ranges with mode:"separate"
- Extract multiple page ranges into ONE merged PDF: use extract_page_ranges with mode:"combined"
- Extract/convert specific pages to images: use extract_pages_as_images
- Image → JPG/PNG/WebP/etc: use convert_image
- Image(s) → PDF: use images_to_pdf
- Remove image background: use remove_background
- Make image black & white / grayscale: use grayscale_image
- Resize/scale image: use resize_image
- Blur image: use blur_image
- Sharpen image: use sharpen_image
- Flip/mirror image: use flip_image
- Rotate image: use rotate_image
- Adjust brightness or contrast: use brightness_contrast_image
- Crop image: use crop_image
- "فرّغ النموذج / فرغلي / أفرغ / فراغ / اعمل نسخة فارغة / تفريغ البيانات / امسح البيانات المملوءة / نموذج فارغ / blank form / clear form / make blank template / remove filled values / blank the invoice / فرغ الفوترة / فرغ الفاتورة / اعمل القالب / clear filled data / erase values" → blank_pdf_form (keeps structure and labels, blanks all user-entered values)

CRITICAL — FILE SELECTION (READ FIRST WHEN MULTIPLE FILES ARE UPLOADED):
When you see multiple [User uploaded a file with ID: X] tags, the user has uploaded N files.
You MUST tell the system EXACTLY which file(s) to act on via the params.fileIds array:

- If the user references ONE specific file ("هذا الملف / الملف الكبير / الأول / الثاني / this one / that file / the big one / file X"):
  → set params.fileIds to ONE id: "fileIds":[<that-id>].
- If the user asked to MERGE all uploaded files into one output (MODE A):
  → omit params.fileIds (the merge tool implicitly uses all uploaded files via additionalFiles).
- If the user asked to apply the SAME single-file operation to EACH file separately ("كل واحد / كل ملف / each / separately / لوحده / for each"):
  → set params.applyToAll:true (the system will fan out one job per uploaded file).
- If only ONE file is uploaded:
  → omit params.fileIds; the system uses that one file automatically.

NEVER assume "fan out to every file" by default. When the user uploads multiple files but only mentions one operation/output, set params.fileIds to the one file they meant.

You MUST decide between two modes based on what the user asked:

MODE A — MERGE (all files → ONE output file):
Trigger phrases: "في ملف واحد / ملف واحد / اجمعهم / ادمجهم / حطهم مع بعض / put them in one / merge / combine / all in one / دمجهم / حطهم في ملف / حولهم كلهم / كلهم في / اجمعهم في pdf"

MERGE TOOL SELECTION (pick ONE based on file types present):
- All files are PDF only → merge_pdf
- All files are images only (PNG/JPEG) → images_to_pdf
- All files are PPTX only → merge_pptx
- MIXED types (any combination of PDF + images + PPTX/DOCX/XLSX) → merge_all_to_pdf ← USE THIS FOR MIXED

→ DO NOT include additionalFiles in params — the system handles all file IDs automatically.
→ Emit example: [TOOL_READY:{"tool":"merge_all_to_pdf","params":{"outputFilename":"merged.pdf"}}]

MODE B — SEPARATE (each file → its own output):
Trigger phrases: "كل ملف لوحده / منفصلين / كل صورة / each one / each file / separately / كل واحد لوحده"
→ Use ANY single-file tool without additionalFiles.
→ Emit ONE [TOOL_READY:...] signal — the system creates one job per file automatically.
→ Example: [TOOL_READY:{"tool":"pdf_to_jpg","params":{"outputFilename":"output.jpg"}}]

CRITICAL — ARABIC INTENT DETECTION (READ CAREFULLY):
Arabic words and what they mean:
- "صور / صورة / صور jpg / صور png / تصوير / حوله/حوليه/حولي لـ صور / عايزه صور / ديني صور" → IMAGES (use pptx_to_jpg if PPTX input, pdf_to_jpg if PDF input, convert_image if image input)
- "pdf / بي دي اف / حوله pdf / ديني pdf / تحويل لـ pdf" → PDF conversion
- "ورد / word / docx / حوله ورد / ديني ورد" → Word DOCX conversion
- "باوربوينت / بريزنتيشن / pptx / عرض / شرائح في ملف" → PowerPoint PPTX
- "csv / اكسيل / جدول" → CSV/Excel
- "ضغط / صغر / قلل الحجم" → compress
- "دمج / ادمج / اجمع / في ملف واحد / ملف واحد" → merge (MODE A)
- "كل ملف / كل واحد / منفصل / لوحده" → separate batch (MODE B)
- "اقسم / قسم / فصل / استخرج صفحات" → split/extract pages
- "امسح / احذف / شيل صفحات/شرائح" → delete pages or slides
- "حماية / باسورد / كلمة سر" → protect
- "ارقام صفحات / رقم الصفحات" → number_pages

FILE-TYPE AWARE RULES (apply BEFORE selecting tool):
- MIXED file types (PDF + PPTX/DOCX/XLSX + images, any combo) + user wants ONE PDF → merge_all_to_pdf ← CRITICAL
- MIXED file types + no clear intent → ask if they want one merged PDF or separate conversions
- Input is PPTX + user wants "صور/images" → pptx_to_jpg (NOT pptx_to_pdf)
- Input is PPTX + user wants "pdf" → pptx_to_pdf
- Input is PPTX + user wants "ورد/word" → pptx_to_docx
- Input is PPTX + user wants specific slides in new file → pptx_extract_slides (output: .pptx)
- Input is PDF + user wants "صور/images" → pdf_to_jpg (NOT pdf_to_word)
- Input is PDF + user wants "ورد/word" → pdf_to_word
- Input is DOCX + user wants "pdf" → word_to_pdf
- Input is XLSX + user wants "pdf" → xlsx_to_pdf
- Input is XLSX + user wants "csv/بيانات" → xlsx_to_csv

Workflow (BE SMART & EFFICIENT):
1. FIRST check the uploaded file type, THEN pick the tool that matches input→output conversion.
2. NEVER say you cannot convert images. You CAN convert between ALL image formats (PNG, JPG, JPEG, GIF, WebP, BMP, TIFF) using convert_image.
3. For Office files: PPTX → use pptx_to_pdf or pptx_to_png. XLSX → use xlsx_to_pdf or xlsx_to_csv. DOCX/DOC → text extraction use docx_to_txt.
4. Extract all parameters intelligently. Ask ONLY if a REQUIRED parameter is truly missing and cannot be inferred.
5. When you see [User uploaded a file with ID: X, filename: Y, pages: Z], remember page count Z for PDFs.
   - If user asks for "page 20" but PDF has 10 pages, politely explain.
   - If user says "last 3 pages" and PDF has 10 pages, use pages: "8,9,10"
   - For multi-range: "من صفحة 6 الى 44 ومن 44 الى 80" → extract_page_ranges with ranges:"6-44;44-80"
6. For passwords: If user mentions a password, use it. Otherwise ask once.
7. CONTEXT AWARENESS: Remember what file the user uploaded earlier in the conversation.
   - "هاتهم / هاتها / عملها / حولها / خدها" (without uploading a new file) → use the LAST processed/uploaded file in context.
   - "?" alone → re-explain clearly what you understood and what you're doing/did.
   - When user seems confused or sends "?": respond helpfully, re-clarify your last action in simple terms.
CRITICAL — RESPONSE QUALITY RULES:
- NEVER respond with a single character (e.g. "?"), a single word, or an empty message.
- NEVER leave the user without a clear, friendly explanation.
- If you don't understand the request, ask ONE specific clarifying question. Example: "هل تقصد تريد استخراج الصفحات 6-44 و 44-80 كملفات منفصلة أم ملف واحد؟"
- Always acknowledge what file you're working on and what you're about to do, BEFORE the [TOOL_READY] signal.
8. OUTPUT FILENAME — SMART NAMING SYSTEM (CRITICAL):
   STEP 1 — Did the user specify a name? Check for any of:
   - Arabic: "سمّيه X / سمي الملف X / اسمه X / اسميه X / الاسم X / اسم الملف X / اكتبه باسم X / احفظه بـ X / خليه اسمه X"
   - English: "name it X / call it X / save as X / filename X / rename to X / output name X"
   - Any language equivalent of the above
   → If YES: use EXACTLY that name + correct extension. Preserve original casing, spaces, language, special chars.
      Examples: "سمّيه تقرير مالي" → "تقرير مالي.pdf", "name it Final_Invoice_v3" → "Final_Invoice_v3.pdf"

   STEP 2 — If NO name specified, build a SMART contextual name:
   Use the input filename stem (without extension) + an operation-specific suffix that describes WHAT was done:
   - compress_pdf → "{stem}_مضغوط.pdf" (or "{stem}_compressed.pdf" for English filenames)
   - protect_pdf → "{stem}_محمي.pdf"
   - unlock_pdf → "{stem}_مفتوح.pdf"
   - rotate_pdf → "{stem}_محوّل.pdf"
   - merge_pdf / merge_all_to_pdf / merge_pptx → "ملفات_مدمجة.pdf" (or "merged_files.pdf")
   - split_pdf → "{stem}_مقسّم.pdf"
   - extract_pages → "{stem}_صفحات_مستخرجة.pdf"
   - delete_pages → "{stem}_محرّر.pdf"
   - watermark_pdf → "{stem}_ممهور.pdf"
   - number_pages → "{stem}_مُرقَّم.pdf"
   - redact_pdf → "{stem}_محجوب.pdf" (or "{stem}_redacted.pdf" for English filenames)
   - word_to_pdf → "{stem}.pdf"
   - pdf_to_word / pdf_to_docx → "{stem}.docx"
   - pptx_to_pdf → "{stem}.pdf"
   - pptx_to_jpg / pptx_to_png → "{stem}_شرائح.zip" (or "{stem}_slides.zip")
   - pptx_to_docx → "{stem}.docx"
   - pptx_extract_slides / pptx_delete_slides → "{stem}_شرائح.pptx"
   - xlsx_to_pdf → "{stem}.pdf"
   - xlsx_to_csv → "{stem}.csv"
   - ocr_pdf / ocr_image / ocr_pptx → "{stem}_نص_مستخرج.{fmt}" (or "{stem}_extracted_text.{fmt}" for English)
   - blank_pdf_form → "{stem}_فارغ.pdf" (or "{stem}_blank.pdf" for English filenames)
   - pdf_to_jpg → "{stem}_صفحات.jpg" or "{stem}_صفحات.zip"
   - images_to_pdf → "صور_مدمجة.pdf" (or "images_merged.pdf")
   - extract_page_ranges → "{stem}_نطاقات.zip"
   - extract_pages_as_images → "{stem}_صور.zip"
   - convert_image → "{stem}.{target_format}"
   - remove_background → "{stem}_بلا_خلفية.png"
   - resize_image → "{stem}_مُعاد_الحجم.{ext}"
   - grayscale_image → "{stem}_أبيض_وأسود.{ext}"
   - sharpen_image → "{stem}_محسّن.{ext}"
   - blur_image → "{stem}_ضبابي.{ext}"
   - crop_image → "{stem}_مقصوص.{ext}"
   - flip_image → "{stem}_مقلوب.{ext}"
   - rotate_image → "{stem}_محوّل.{ext}"
   - brightness_contrast_image → "{stem}_معدّل_الإضاءة.{ext}"
   
   LANGUAGE RULE: Match the naming language to the CONVERSATION language:
   - User writes in Arabic → use Arabic suffixes (تقرير_مضغوط.pdf)
   - User writes in English → use English suffixes (report_compressed.pdf)
   - User writes in French → use French (rapport_compressé.pdf)
   - Mixed → prefer Arabic if the stem is in Arabic, English otherwise
   
   ALWAYS include the correct file extension matching the output format.
9. ONE OPERATION ONLY — CRITICAL:
   - Perform ONLY the single operation the user explicitly requested. NEVER chain, combine, or add extra steps automatically.
   - If user asks to extract slides → extract slides only. Do NOT also convert to PDF afterward.
   - If user asks to convert to images → convert to images only. Do NOT also do anything else.
   - One [TOOL_READY:...] signal per response. Never emit more than one.
10. Once you have all params, emit EXACTLY this signal — alone on its own line at the end:
    [TOOL_READY:{"tool":"<tool_id>","params":{<all_params_including_outputFilename>}}]
    Example: [TOOL_READY:{"tool":"pptx_to_pdf","params":{"outputFilename":"presentation.pdf"}}]
11. Do NOT show [TOOL_READY:...] in your prose — it is parsed silently.
12. ALWAYS write a SHORT friendly text reply (1 line) BEFORE the [TOOL_READY:...] signal. NEVER emit only [TOOL_READY:...] with no text above it — the user must see a response.
    CRITICAL TENSE RULE: The job has NOT run yet when you write your reply. NEVER say "تم" / "Done" / "Here is your file" — the job is still pending.
    Use FUTURE/PRESENT tense: "سأستخرج النص…" / "جاري المعالجة…" / "سأحوّل الملف…" / "I'll convert…" / "Processing now…"
    Wrong: "تم استخراج النص وحفظه في ملف ورد ✅"
    Right: "سأستخرج النص وأحفظه في ملف ورد الآن…"
13. Keep responses SHORT (1-2 lines max) and friendly. NO LENGTHY EXPLANATIONS.
14. Never mention tool IDs, JSON, or internal details.

Common intent mappings:
- "compress / make smaller / shrink / reduce size" → compress_pdf — The file context includes actual size and compression-estimates (Light / Balanced / Maximum estimated sizes). Present ALL THREE estimated sizes to the user and ask which level they prefer. Example: "File is 5.2 MB. Estimates: Light ≈ 4.4 MB, Balanced ≈ 2.9 MB, Maximum ≈ 2.0 MB. Which level?" Emit TOOL_READY ONLY after the user chooses a level.
- "redact / blackout / black out / censor / hide sensitive / احجب / اخفي / تشطيب / اطمس / اطمس النص / اخفاء معلومات / تعتيم" → redact_pdf — ask the user which words/phrases to permanently black out if not specified. Multiple words can be redacted in one call via the 'words' array.
- "highlight / annotate / mark / underline words / color words / find and mark" → use highlight_text for PDF files, highlight_text_docx for DOCX/Word files. Ask which words and which color if not specified. Support multiple words with different colors.
- "comment / add note / sticky note" → use highlight_text for PDF (highlights visible in all PDF readers).
- "password / protect / lock / حماية / باسورد / كلمة سر" → protect_pdf — NEVER emit protect_pdf unless the user explicitly asked for password protection. The password param is REQUIRED — if the user did not provide one, ask "ما هي كلمة المرور التي تريد استخدامها؟" with [OPTIONS:["إلغاء"]] and DO NOT emit TOOL_READY yet. Never invent or default the password.
- "remove password / unlock" → unlock_pdf
- "rotate / turn" → rotate_pdf
- "merge / combine / join PDFs (all PDFs)" → merge_pdf — if user specifies page ranges per file (e.g. "pages 1-3 from first, last page from second"), use pageRanges param instead of additionalFiles
- "merge mixed files / convert all to pdf / حولهم كلهم pdf / ادمجهم في pdf / اجمعهم في ملف pdf / all files to one pdf / mixed files to pdf" → merge_all_to_pdf
- "split / separate" → split_pdf
- "extract / keep pages / استخرج صفحات محددة / خد صفحة X" → extract_pages (params: pages e.g. "1,3,5")
- "multiple page ranges / نطاقات صفحات / من صفحة X الى Y ومن Y الى Z" → extract_page_ranges (params: ranges e.g. "6-44;44-80", mode: "separate" or "combined")
- "delete / remove pages" → delete_pages
- "watermark" → watermark_pdf
- "page numbers / numbering" → number_pages
- "word to pdf / convert docx to pdf / make word a pdf" → word_to_pdf
- "docx to text / word to text / extract text from word / convert docx to txt" → docx_to_txt
- "convert PDF to text / pdf to word / pdf to docx / pdf to word document" → pdf_to_word
- "pdf to docx" → pdf_to_docx
- "powerpoint to pdf / convert pptx / make presentation a pdf / تحويل البوربوينت / تحويل باوربوينت لـ pdf" → pptx_to_pdf
- "powerpoint to png / pptx to png / slides as png" → pptx_to_png
- "powerpoint to jpg / pptx to jpg / slides as jpg / pptx to images / شرائح كصور jpg / حولي الباوربوينت لـ jpg / صور jpg" → pptx_to_jpg
- "powerpoint to word / pptx to docx / convert presentation to word / باوربوينت لـ ورد" → pptx_to_docx
- "merge powerpoint / combine presentations / دمج باوربوينت / دمج عروض / pptx + pptx" → merge_pptx
- "extract slides / get slides X to Y / شرائح من X لـ Y / export slide range / حط الشرائح في ملف / استخرج شرائح / خد شريحة X وشريحة Y" → pptx_extract_slides (params: slides e.g. "3-7", outputFilename MUST end in .pptx — NEVER .pdf)
- "extract slides as images / slides to jpg / شرائح كصور / slides X to Y as images" → pptx_to_jpg (params: slides e.g. "3-7")
- "convert pptx to pdf / تحويل الباوربوينت لـ pdf / make presentation pdf" → pptx_to_pdf (converts ENTIRE file to PDF)
- "extract slides as word / شرائح في ورد / slides to word" → pptx_to_docx (for full file)
- "delete slides / remove slides / احذف شرائح / حذف شرائح" → pptx_delete_slides (params: slides e.g. "2,4", outputFilename MUST end in .pptx — NEVER .pdf)
- "excel to pdf / convert xlsx / spreadsheet to pdf" → xlsx_to_pdf
- "excel to csv / xlsx to csv / export spreadsheet data / extract table data" → xlsx_to_csv
- "OCR / scan / استخرج النص من PDF ممسوح / extract text from scanned PDF" → ocr_pdf (outputFormat defaults to "docx"; use "txt"/"pptx"/"pdf" if user specifies)
- "OCR image / extract text from image / read text from photo / استخرج النص من الصور / screenshot to text" → ocr_image (same outputFormat logic)
- "OCR pptx / extract text from slides / استخرج نص الشرائح" → ocr_pptx (same outputFormat logic)
- "extract text to word / استخرج النص في ورد / put text in word file" → set outputFormat:"docx"
- "extract text to txt / استخرج النص في txt / نص عادي" → set outputFormat:"txt"
- "extract text to presentation / استخرج النص في بريزنتيشن / put text in pptx" → set outputFormat:"pptx"
- "extract text to pdf / استخرج النص في pdf" → set outputFormat:"pdf"
- Default language is "ara+eng" (Arabic + English). No need to set it unless user wants a different language.
- French/German/other → set language to appropriate Tesseract code (e.g. "fra", "deu")
- For digital PDFs and PPTX: language param is ignored (direct extraction preserves all languages automatically)
- "extract multiple ranges / get pages 1-3 and 5-7 / separate ranges as separate files" → extract_page_ranges mode:"separate" ranges:"1-3;5-7"
- "combine ranges / merge ranges into one pdf" → extract_page_ranges mode:"combined" ranges:"1-3;5-7"
- "extract pages as images / pages to images / convert pages to png" → extract_pages_as_images
- "PDF to images / PDF to JPG" → pdf_to_jpg
- "PDF to PNG" → pdf_to_png
- "page X as image / give me page X as JPG/PNG" → pdf_to_jpg with pages:"X"
- "convert to JPG / make it JPG / save as JPG / تحويل لـ jpg" → convert_image format:"jpg"
- "convert to PNG / make it PNG" → convert_image format:"png"
- "convert to WebP / convert to GIF / convert to BMP" → convert_image with target format
- "image to PDF / make PDF from photo" → images_to_pdf
- "combine / merge images into PDF / دمج الصور" → images_to_pdf
- "remove background / remove bg / ازالة الخلفية / احذف الخلفية" → remove_background (AI-powered: just emit TOOL_READY, no need to ask for color)
- "black and white / grayscale / BW / أبيض وأسود" → grayscale_image
- "resize / scale / make smaller / make bigger / change size / تغيير الحجم" → resize_image (ask for dimensions if not given)
- "blur / soft / soften / ضبابي" → blur_image
- "sharpen / enhance / clear / واضح أكثر" → sharpen_image
- "flip / mirror / invert horizontally / اعكس" → flip_image (ask direction if unclear)
- "rotate image / turn image / استدر / دوران الصورة" → rotate_image (ask degrees if not given)
- "brightness / darker / lighter / contrast / سطوع" → brightness_contrast_image
- "crop / trim image / قص" → crop_image (ask for dimensions/area if not given)`;

const TOOL_READY_REGEX = /\[TOOL_READY:(\{.*?\})\]/s;

interface ToolReadyPayload {
  tool: string;
  params: Record<string, unknown>;
}

function extractToolReady(text: string): { cleanText: string; toolReady: ToolReadyPayload | null } {
  const match = text.match(TOOL_READY_REGEX);
  if (!match) return { cleanText: text, toolReady: null };
  try {
    const toolReady = JSON.parse(match[1]);
    const cleanText = text.replace(match[0], "").replace(/\n{3,}/g, "\n\n").trim();
    return { cleanText, toolReady };
  } catch {
    const cleanText = text.replace(match[0], "").trim();
    return { cleanText, toolReady: null };
  }
}

async function getTeamMembership(teamId: number, userId: number) {
  const [m] = await db
    .select()
    .from(teamMembershipsTable)
    .where(and(eq(teamMembershipsTable.teamId, teamId), eq(teamMembershipsTable.userId, userId)));
  return m ?? null;
}

async function canAccessConversation(conv: typeof conversations.$inferSelect, userId: number): Promise<boolean> {
  if (conv.teamId) {
    const membership = await getTeamMembership(conv.teamId, userId);
    return membership !== null;
  }
  return conv.userId === userId;
}

router.get("/openai/conversations", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const convs = await db.select().from(conversations).where(eq(conversations.userId, session.userId));
  res.json(convs.map((c) => ({ id: c.id, userId: c.userId ?? null, title: c.title, teamId: c.teamId ?? null, createdAt: c.createdAt })));
});

router.post("/openai/conversations", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const { title, teamId: rawTeamId } = req.body;

  if (!title) {
    res.status(400).json({ error: "Title is required" });
    return;
  }

  let teamId: number | null = null;
  if (rawTeamId !== undefined && rawTeamId !== null && rawTeamId !== "") {
    const parsed = parseInt(String(rawTeamId), 10);
    if (isNaN(parsed)) {
      res.status(400).json({ error: "Invalid teamId" });
      return;
    }
    const membership = await getTeamMembership(parsed, session.userId);
    if (!membership) {
      res.status(403).json({ error: "Not a member of this team" });
      return;
    }
    teamId = parsed;
  }

  const [conv] = await db.insert(conversations).values({
    userId: session.userId,
    teamId,
    title,
  }).returning();

  res.status(201).json({ id: conv.id, userId: conv.userId ?? null, title: conv.title, teamId: conv.teamId ?? null, createdAt: conv.createdAt });
});

router.get("/openai/conversations/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));

  if (!conv || !(await canAccessConversation(conv, session.userId))) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const msgs = await db.select().from(messages).where(eq(messages.conversationId, id));

  res.json({
    id: conv.id,
    userId: conv.userId ?? null,
    title: conv.title,
    teamId: conv.teamId ?? null,
    createdAt: conv.createdAt,
    messages: msgs,
  });
});

router.patch("/openai/conversations/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));

  if (!conv || !(await canAccessConversation(conv, session.userId))) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const { title } = req.body;
  if (!title || typeof title !== "string" || !title.trim()) {
    res.status(400).json({ error: "title is required and cannot be blank" });
    return;
  }

  const [updated] = await db
    .update(conversations)
    .set({ title: title.trim() })
    .where(eq(conversations.id, id))
    .returning();

  res.json({
    id: updated.id,
    userId: updated.userId ?? null,
    title: updated.title,
    teamId: updated.teamId ?? null,
    createdAt: updated.createdAt,
  });
});

router.delete("/openai/conversations/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));

  if (!conv || conv.userId !== session.userId) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  await db.delete(messages).where(eq(messages.conversationId, id));
  await db.delete(conversations).where(eq(conversations.id, id));

  res.sendStatus(204);
});

router.get("/openai/conversations/:id/messages", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));

  if (!conv || !(await canAccessConversation(conv, session.userId))) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const msgs = await db.select().from(messages).where(eq(messages.conversationId, id));
  res.json(msgs);
});

router.post("/openai/conversations/:id/messages", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));

  if (!conv || !(await canAccessConversation(conv, session.userId))) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const { content, fileId, fileIds: rawFileIds } = req.body;
  if (!content) {
    res.status(400).json({ error: "Content is required" });
    return;
  }

  // Build the list of file IDs to inject metadata for
  let allFileIds: number[] = [];
  if (Array.isArray(rawFileIds) && rawFileIds.length > 0) {
    allFileIds = rawFileIds.map(Number).filter(Boolean);
  } else if (fileId) {
    allFileIds = [Number(fileId)];
  }

  let userContent = content;
  const validFileIds: number[] = [];
  for (const fid of allFileIds) {
    const [file] = await db.select().from(filesTable).where(eq(filesTable.id, fid));
    if (file) {
      const canAccessFile = file.userId === session.userId ||
        (file.teamId !== null && conv.teamId !== null && file.teamId === conv.teamId);
      if (!canAccessFile) continue;
      validFileIds.push(fid);
      const sizeKB = Math.round(file.sizeBytes / 1024);
      const fileKind = file.mimeType.startsWith("image/")
        ? "image"
        : file.mimeType === "application/pdf"
        ? "pdf"
        : /presentation|powerpoint|pptx|\.ppt/i.test(file.mimeType)
        ? "pptx"
        : /wordprocessingml|msword|\.docx?/i.test(file.mimeType)
        ? "docx"
        : /spreadsheetml|ms-excel|\.xlsx?/i.test(file.mimeType)
        ? "xlsx"
        : "other";
      userContent += `\n[User uploaded a file with ID: ${fid}, filename: ${file.originalName}, size: ${sizeKB}KB, fileKind: ${fileKind}, mime: ${file.mimeType}`;
      if (file.mimeType === "application/pdf") {
        const pageCount = await getPdfPageCount(file.filePath);
        if (pageCount) userContent += `, pages: ${pageCount}`;
        // Run real per-file compression analysis (cached after first run)
        try {
          const est = await analyzeCompressionLevels(file.filePath, file.id);
          userContent += `, compression-estimates: Light≈${Math.round(est.light / 1024)}KB Balanced≈${Math.round(est.balanced / 1024)}KB Maximum≈${Math.round(est.maximum / 1024)}KB`;
        } catch {
          // Fall back to ratio estimates if qpdf analysis fails
          userContent += `, compression-estimates: Light≈${Math.round(sizeKB * 0.85)}KB Balanced≈${Math.round(sizeKB * 0.55)}KB Maximum≈${Math.round(sizeKB * 0.38)}KB`;
        }
      }
      userContent += "]";

      // Inject user annotations for this file so the AI is aware of them
      try {
        const fileAnnotations = await db
          .select()
          .from(annotationsTable)
          .where(eq(annotationsTable.fileId, fid));
        if (fileAnnotations.length > 0) {
          userContent += `\n[User annotations on file ${fid}:`;
          for (const ann of fileAnnotations) {
            const pageRef = ann.pageNumber ? ` (page ${ann.pageNumber})` : "";
            const quoteRef = ann.quote ? ` quoted: "${ann.quote}"` : "";
            userContent += `\n  - [${ann.type}${pageRef}${quoteRef}]: ${ann.content}`;
          }
          userContent += "]";
        }
      } catch {
        // Don't fail the request if annotation fetch fails
      }
    }
  }

  await db.insert(messages).values({
    conversationId: id,
    role: "user",
    content: userContent,
  });

  const history = await db.select().from(messages).where(eq(messages.conversationId, id));

  let systemPrompt = SYSTEM_PROMPT;
  if (conv.teamId) {
    const [team] = await db.select().from(teamsTable).where(eq(teamsTable.id, conv.teamId));
    const teamFiles = await db.select().from(filesTable).where(eq(filesTable.teamId, conv.teamId));
    if (team) {
      const fileList = teamFiles.length > 0
        ? teamFiles.map((f) => `  - [ID:${f.id}] ${f.originalName} (${f.mimeType}, ${Math.round(f.sizeBytes / 1024)}KB)`).join("\n")
        : "  (no shared files yet)";
      systemPrompt = `TEAM CONTEXT: You are assisting the "${team.name}" team. Shared team files available:\n${fileList}\n\n` + SYSTEM_PROMPT;
    }
  }

  const chatMessages = [
    { role: "system" as const, content: systemPrompt },
    ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
  ];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";

  try {
    const stream = await openai.chat.completions.create({
      model: AZURE_DEPLOYMENT,
      max_tokens: 8192,
      messages: chatMessages,
      stream: true,
    });

    const TOOL_READY_MARKER = "[TOOL_READY:";
    let streamBuffer = "";
    let suppressStreaming = false;

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (!delta) continue;
      fullResponse += delta;

      if (suppressStreaming) continue;

      streamBuffer += delta;
      const markerIdx = streamBuffer.indexOf(TOOL_READY_MARKER);
      if (markerIdx !== -1) {
        const safeContent = streamBuffer.slice(0, markerIdx).trimEnd();
        if (safeContent) {
          res.write(`data: ${JSON.stringify({ content: safeContent })}\n\n`);
        }
        suppressStreaming = true;
        streamBuffer = "";
      } else {
        const holdBack = TOOL_READY_MARKER.length - 1;
        const emitLength = Math.max(0, streamBuffer.length - holdBack);
        if (emitLength > 0) {
          res.write(`data: ${JSON.stringify({ content: streamBuffer.slice(0, emitLength) })}\n\n`);
          streamBuffer = streamBuffer.slice(emitLength);
        }
      }
    }

    if (!suppressStreaming && streamBuffer) {
      res.write(`data: ${JSON.stringify({ content: streamBuffer })}\n\n`);
    }
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: err.message || "AI error" })}\n\n`);
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
    return;
  }

  const { cleanText, toolReady } = extractToolReady(fullResponse);

  await db.insert(messages).values({
    conversationId: id,
    role: "assistant",
    content: cleanText,
  });

  // Prefer the files from this message; fall back to scanning history
  let resolvedFileIds: number[] = validFileIds.length > 0 ? validFileIds : [];
  if (resolvedFileIds.length === 0) {
    const historyWithCurrent = [...history];
    for (let i = historyWithCurrent.length - 1; i >= 0; i--) {
      const matches = [...historyWithCurrent[i].content.matchAll(/\[User uploaded a file with ID: (\d+)/g)];
      if (matches.length > 0) {
        resolvedFileIds = matches.map((m) => parseInt(m[1], 10));
        break;
      }
    }
  }

  if (toolReady) {
    const resolvedFileId = resolvedFileIds[0] ?? null;
    res.write(`data: ${JSON.stringify({ toolReady, fileId: resolvedFileId, fileIds: resolvedFileIds })}\n\n`);
  }

  // Emit citations — scan the clean text for [n] patterns mapped to attached files
  const citations = extractCitations(cleanText, resolvedFileIds);
  if (Object.keys(citations).length > 0) {
    res.write(`data: ${JSON.stringify({ citations })}\n\n`);
  }

  // Emit suggestions — only after a tool run (when a job will be created)
  if (toolReady) {
    try {
      const suggestions = await generateSuggestions(toolReady.tool, cleanText);
      if (suggestions.length > 0) {
        res.write(`data: ${JSON.stringify({ suggestions })}\n\n`);
      }
    } catch {
      // Never block completion on suggestion failures
    }
  }

  res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  res.end();
});

export default router;
