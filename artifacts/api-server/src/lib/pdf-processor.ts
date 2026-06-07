import { PDFDocument, degrees, rgb, PDFString } from "pdf-lib";
import fs from "fs";
import path from "path";
import os from "os";
import { spawnSync, execSync, spawn } from "child_process";
import { randomUUID } from "crypto";
import archiver from "archiver";
import * as XLSX from "xlsx";
import OpenAI, { AzureOpenAI } from "openai";
import { Document, Packer, Paragraph, TextRun, AlignmentType } from "docx";
import { db, filesTable, jobsTable, teamMembershipsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

function createAIClient(): OpenAI {
  if (process.env.AZURE_OPENAI_ENDPOINT) {
    return new AzureOpenAI({
      endpoint: process.env.AZURE_OPENAI_ENDPOINT,
      apiKey: process.env.AZURE_OPENAI_API_KEY || process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "",
      apiVersion: process.env.AZURE_OPENAI_API_VERSION || "2024-05-01-preview",
      deployment: process.env.AZURE_OPENAI_DEPLOYMENT_NAME || "gpt-4o",
    }) as unknown as OpenAI;
  }
  return new OpenAI({
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || "https://api.openai.com/v1",
    apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY || "missing",
  });
}

const UPLOADS_DIR = path.join(process.cwd(), "uploads");
const QPDF = "qpdf";

// ── Per-user concurrency semaphore (max 3 parallel jobs per user) ──
const MAX_CONCURRENT = 3;
const _userSlots = new Map<number, { active: number; queue: Array<() => void> }>();

function acquireSlot(userId: number): Promise<() => void> {
  return new Promise((resolve) => {
    if (!_userSlots.has(userId)) _userSlots.set(userId, { active: 0, queue: [] });
    const s = _userSlots.get(userId)!;
    const release = () => {
      s.active--;
      const next = s.queue.shift();
      if (next) { s.active++; next(); }
    };
    if (s.active < MAX_CONCURRENT) { s.active++; resolve(release); }
    else s.queue.push(() => resolve(release));
  });
}

// ── LibreOffice helper: convert a file to a target format, return output buffer ──
function libreOfficeConvert(
  inputFilePath: string,
  convertTo: string,
  loHome: string,
  loOutDir: string,
  extraArgs: string[] = []
): { outputPath: string | null; error: string | null } {
  const result = spawnSync(
    "soffice",
    ["--headless", "--norestore", "--convert-to", convertTo, ...extraArgs, "--outdir", loOutDir, inputFilePath],
    { stdio: "pipe", env: { ...process.env, HOME: loHome }, timeout: 120000 }
  );
  if (result.status !== 0) {
    return { outputPath: null, error: result.stderr?.toString().trim() || result.stdout?.toString().trim() || "LibreOffice conversion failed" };
  }
  const storedStem = path.basename(inputFilePath, path.extname(inputFilePath));
  const extMap: Record<string, string> = { pdf: ".pdf", docx: ".docx", xlsx: ".xlsx", csv: ".csv", png: ".png" };
  const targetExt = extMap[convertTo.split(":")[0]] ?? `.${convertTo.split(":")[0]}`;
  let outputPath = path.join(loOutDir, `${storedStem}${targetExt}`);
  if (!fs.existsSync(outputPath)) {
    const produced = fs.readdirSync(loOutDir).find((f) => f.endsWith(targetExt));
    if (!produced) return { outputPath: null, error: `LibreOffice did not produce output ${targetExt}` };
    outputPath = path.join(loOutDir, produced);
  }
  return { outputPath, error: null };
}

function runQpdf(args: string[]): void {
  const result = spawnSync(QPDF, args, { stdio: "pipe" });
  if (result.status !== 0) {
    const msg = result.stderr?.toString().trim() || result.stdout?.toString().trim() || "qpdf failed";
    throw new Error(msg);
  }
}

function withTempFile(ext: string, fn: (tmpPath: string) => void): Buffer {
  const tmpPath = path.join(UPLOADS_DIR, `tmp_${randomUUID()}${ext}`);
  try {
    fn(tmpPath);
    return fs.readFileSync(tmpPath);
  } finally {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  }
}

function withTempDir(fn: (dirPath: string) => void): string {
  const dirPath = path.join(UPLOADS_DIR, `tmp_${randomUUID()}`);
  fs.mkdirSync(dirPath, { recursive: true });
  try {
    fn(dirPath);
  } catch (e) {
    fs.rmSync(dirPath, { recursive: true, force: true });
    throw e;
  }
  return dirPath;
}

async function zipDirectory(dirPath: string, outputZipPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outputZipPath);
    const archive = archiver("zip", { zlib: { level: 6 } });
    output.on("close", resolve);
    archive.on("error", reject);
    archive.pipe(output);
    archive.directory(dirPath, false);
    archive.finalize();
  });
}

interface FileRecord {
  id: number;
  userId: number | null;
  teamId: number | null;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  filePath: string;
  createdAt: Date;
}

export async function getPdfPageCount(filePath: string): Promise<number | null> {
  try {
    const buffer = fs.readFileSync(filePath);
    const pdfDoc = await PDFDocument.load(buffer);
    return pdfDoc.getPageCount();
  } catch {
    return null;
  }
}

const _compressionCache = new Map<number, { ts: number; light: number; balanced: number; maximum: number }>();

export async function analyzeCompressionLevels(
  filePath: string,
  fileId: number
): Promise<{ light: number; balanced: number; maximum: number }> {
  const cached = _compressionCache.get(fileId);
  if (cached && Date.now() - cached.ts < 3_600_000) {
    return { light: cached.light, balanced: cached.balanced, maximum: cached.maximum };
  }
  const configs: Array<["light" | "balanced" | "maximum", string[]]> = [
    ["light",   ["--compress-streams=y", "--object-streams=generate"]],
    ["balanced",["--compress-streams=y", "--object-streams=generate", "--recompress-flate", "--compression-level=6"]],
    ["maximum", ["--compress-streams=y", "--object-streams=generate", "--recompress-flate", "--compression-level=9"]],
  ];
  const origSize = fs.statSync(filePath).size;

  // Run all three compression passes in parallel (non-blocking)
  const runQpdfAsync = (args: string[], outPath: string): Promise<number> =>
    new Promise((resolve) => {
      const child = spawn(QPDF, [...args, filePath, outPath], { stdio: "pipe" });
      child.on("close", (code) => {
        let size = origSize;
        try { if (code === 0 && fs.existsSync(outPath)) size = fs.statSync(outPath).size; } catch { /* ignore */ }
        try { if (fs.existsSync(outPath)) fs.unlinkSync(outPath); } catch { /* ignore */ }
        resolve(size);
      });
      child.on("error", () => resolve(origSize));
    });

  const [lightSize, balancedSize, maximumSize] = await Promise.all(
    configs.map(([, args]) => runQpdfAsync(args, path.join(os.tmpdir(), `ca-${randomUUID()}.pdf`)))
  );
  const sizes = { light: lightSize, balanced: balancedSize, maximum: maximumSize };
  _compressionCache.set(fileId, { ts: Date.now(), ...sizes });
  return sizes;
}

async function saveOutputFile(
  userId: number | null,
  buffer: Buffer,
  originalName: string,
  mimeType: string
): Promise<number> {
  const ext = path.extname(originalName) || ".pdf";
  const storedName = `${randomUUID()}${ext}`;
  const filePath = path.join(UPLOADS_DIR, storedName);

  fs.writeFileSync(filePath, buffer);

  const [file] = await db.insert(filesTable).values({
    userId,
    originalName,
    storedName,
    mimeType,
    sizeBytes: buffer.length,
    filePath,
  }).returning();

  return file.id;
}

// Detect whether a paragraph's dominant script is RTL (Arabic, Hebrew, Syriac, Thaana, NKo, etc.)
function isRtlParagraph(text: string): boolean {
  const rtlMatches = text.match(/[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u0780-\u07BF\u07C0-\u07FF\u0800-\u083F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g);
  const ltrMatches = text.match(/[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/g);
  const rtlCount = rtlMatches ? rtlMatches.length : 0;
  const ltrCount = ltrMatches ? ltrMatches.length : 0;
  return rtlCount > ltrCount;
}

async function buildDirectionAwareDocx(text: string): Promise<Buffer> {
  const rawParagraphs = text.split(/\r?\n/);
  // Arabic font with strong support; falls back to Arial for LTR
  const ARABIC_FONT = "Arial";
  const paragraphs: Paragraph[] = rawParagraphs.map((line) => {
    const trimmed = line.replace(/\u0000/g, "").trimEnd();
    if (trimmed.length === 0) {
      return new Paragraph({ children: [new TextRun({ text: "" })] });
    }
    const rtl = isRtlParagraph(trimmed);
    return new Paragraph({
      bidirectional: rtl,
      alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
      children: [
        new TextRun({
          text: trimmed,
          rightToLeft: rtl,
          font: ARABIC_FONT,
          size: 24, // 12pt
        }),
      ],
    });
  });
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: paragraphs,
      },
    ],
  });
  return Packer.toBuffer(doc);
}

async function saveOCRText(
  userId: number | null,
  text: string,
  baseName: string,
  outputFormat: string,
  paramFilename: unknown
): Promise<number> {
  const fmt = outputFormat.toLowerCase();
  const extMap: Record<string, string> = { docx: ".docx", txt: ".txt", pptx: ".pptx", pdf: ".pdf" };
  const mimeMap: Record<string, string> = {
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    txt: "text/plain",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    pdf: "application/pdf",
  };
  const ext = extMap[fmt] ?? ".txt";
  const mime = mimeMap[fmt] ?? "text/plain";
  const outName = paramFilename
    ? String(paramFilename).replace(/\.[^.]+$/, ext)
    : `${baseName}_ocr${ext}`;

  if (fmt === "txt") {
    return saveOutputFile(userId, Buffer.from(text, "utf8"), outName, mime);
  }

  if (fmt === "docx") {
    // Build a real DOCX with per-paragraph direction (RTL for Arabic, LTR otherwise).
    // No LibreOffice round-trip → no silent .txt fallback. If generation fails, throw loudly.
    const docxBuf = await buildDirectionAwareDocx(text);
    return saveOutputFile(userId, docxBuf, outName, mime);
  }

  // For pdf / pptx: keep the LibreOffice path (it's fine for those formats)
  const loHome = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
  const loOut = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
  fs.mkdirSync(loHome, { recursive: true });
  fs.mkdirSync(loOut, { recursive: true });
  try {
    const txtPath = path.join(loOut, "ocr_input.txt");
    fs.writeFileSync(txtPath, text, "utf8");
    const loConv = spawnSync(
      "soffice",
      ["--headless", "--norestore", "--convert-to", fmt, "--outdir", loOut, txtPath],
      { stdio: "pipe", env: { ...process.env, HOME: loHome }, timeout: 90000 }
    );
    const outFile = path.join(loOut, `ocr_input${ext}`);
    if (loConv.status === 0 && fs.existsSync(outFile)) {
      const buf = fs.readFileSync(outFile);
      return saveOutputFile(userId, buf, outName, mime);
    }
    const stderr = loConv.stderr?.toString().trim() || loConv.stdout?.toString().trim() || "";
    throw new Error(
      `تعذّر إنشاء ملف ${fmt.toUpperCase()} من النص المستخرج.${stderr ? ` (${stderr.slice(0, 200)})` : ""}`
    );
  } finally {
    fs.rmSync(loHome, { recursive: true, force: true });
    fs.rmSync(loOut, { recursive: true, force: true });
  }
}

export async function processPdfJob(
  jobId: number,
  inputFile: FileRecord,
  toolId: string,
  parameters?: Record<string, unknown>,
  requestingUserId?: number
): Promise<void> {
  const userId = requestingUserId ?? inputFile.userId ?? 0;
  const release = await acquireSlot(userId);

  // Mark processing only after acquiring a semaphore slot so blocked jobs stay "queued"
  await db.update(jobsTable).set({ status: "processing" }).where(eq(jobsTable.id, jobId));

  try {
    const params: Record<string, unknown> = parameters ?? {};
    let outputFileId: number | null = null;

    const inputBuffer = fs.readFileSync(inputFile.filePath);

    switch (toolId) {
      case "compress_pdf": {
        const level = String(params.compressionLevel || "maximum").toLowerCase();
        const qpdfBaseArgs: string[] = ["--compress-streams=y", "--object-streams=generate"];
        let qpdfArgs: string[];
        if (level === "light") {
          qpdfArgs = [...qpdfBaseArgs];
        } else if (level === "balanced") {
          qpdfArgs = [...qpdfBaseArgs, "--recompress-flate", "--compression-level=6"];
        } else {
          qpdfArgs = [...qpdfBaseArgs, "--recompress-flate", "--compression-level=9"];
        }
        const outputBuffer = withTempFile(".pdf", (tmp) => {
          runQpdf([...qpdfArgs, inputFile.filePath, tmp]);
        });
        outputFileId = await saveOutputFile(
          inputFile.userId,
          outputBuffer,
          params.outputFilename ? String(params.outputFilename) : `compressed_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "protect_pdf": {
        const password = params.password != null ? String(params.password).trim() : "";
        if (!password) {
          throw new Error("كلمة المرور مطلوبة لحماية الملف. الرجاء تحديد كلمة المرور أولاً.");
        }
        const outputBuffer = withTempFile(".pdf", (tmp) => {
          // qpdf --encrypt <user-pw> <owner-pw> 256 -- input output
          runQpdf([
            "--encrypt", password, `${password}_owner`, "256",
            "--",
            inputFile.filePath,
            tmp,
          ]);
        });
        outputFileId = await saveOutputFile(
          inputFile.userId,
          outputBuffer,
          params.outputFilename ? String(params.outputFilename) : `protected_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "unlock_pdf": {
        const userPass = String(params.password || "");
        const outputBuffer = withTempFile(".pdf", (tmp) => {
          runQpdf([
            `--password=${userPass}`,
            "--decrypt",
            inputFile.filePath,
            tmp,
          ]);
        });
        outputFileId = await saveOutputFile(
          inputFile.userId,
          outputBuffer,
          params.outputFilename ? String(params.outputFilename) : `unlocked_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "rotate_pdf": {
        const rotation = Number(params.degrees ?? params.angle ?? 90);
        const pdfDoc = await PDFDocument.load(inputBuffer);
        pdfDoc.getPages().forEach((page) => page.setRotation(degrees(rotation)));
        const rotated = await pdfDoc.save();
        outputFileId = await saveOutputFile(
          inputFile.userId, Buffer.from(rotated),
          params.outputFilename ? String(params.outputFilename) : `rotated_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "merge_pdf": {
        const parsePageRange = (raw: string, totalPages: number): number[] => {
          if (!raw || raw === "all") return Array.from({ length: totalPages }, (_, i) => i);
          if (raw === "last") return [totalPages - 1];
          if (raw === "first") return [0];
          return raw.split(/[,\s]+/).flatMap((part) => {
            const range = part.match(/^(\d+)-(\d+)$/);
            if (range) {
              const from = parseInt(range[1], 10) - 1;
              const to = parseInt(range[2], 10) - 1;
              const lo = Math.max(0, Math.min(from, to));
              const hi = Math.min(totalPages - 1, Math.max(from, to));
              return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
            }
            const n = parseInt(part.trim(), 10) - 1;
            return n >= 0 && n < totalPages ? [n] : [];
          }).filter((n) => !isNaN(n) && n >= 0 && n < totalPages);
        };

        const mergedDoc = await PDFDocument.create();

        // Authorization helper: verify the requesting user can access a given file
        const userCanAccessFile = async (f: { userId: number | null; teamId: number | null }): Promise<boolean> => {
          if (requestingUserId === undefined) return false;
          if (f.userId === requestingUserId) return true;
          if (f.teamId !== null) {
            const uid: number = requestingUserId;
            const [m] = await db.select().from(teamMembershipsTable)
              .where(and(eq(teamMembershipsTable.teamId, f.teamId), eq(teamMembershipsTable.userId, uid)));
            if (m) return true;
          }
          return false;
        };

        if (params.pageRanges && Array.isArray(params.pageRanges)) {
          // Advanced page-range merge: each entry specifies a source file + page range
          for (const rangeSpec of params.pageRanges as Array<{ fileId?: number; pages?: string }>) {
            let srcBuffer: Buffer;
            if (!rangeSpec.fileId || rangeSpec.fileId === inputFile.id) {
              srcBuffer = inputBuffer;
            } else {
              const [addFile] = await db.select().from(filesTable).where(eq(filesTable.id, rangeSpec.fileId));
              if (!addFile) continue;
              // Security: verify requesting user (not input file owner) can access this file
              if (!(await userCanAccessFile(addFile))) continue;
              srcBuffer = fs.readFileSync(addFile.filePath);
            }
            const srcDoc = await PDFDocument.load(srcBuffer);
            const indices = rangeSpec.pages
              ? parsePageRange(rangeSpec.pages, srcDoc.getPageCount())
              : srcDoc.getPageIndices();
            const copied = await mergedDoc.copyPages(srcDoc, indices);
            copied.forEach((p) => mergedDoc.addPage(p));
          }
        } else {
          // Standard merge: all pages from primary then all pages from additionalFiles
          const primaryDoc = await PDFDocument.load(inputBuffer);
          const primaryPages = await mergedDoc.copyPages(primaryDoc, primaryDoc.getPageIndices());
          primaryPages.forEach((p) => mergedDoc.addPage(p));
          if (params.additionalFiles && Array.isArray(params.additionalFiles)) {
            for (const fileId of params.additionalFiles) {
              const [additionalFile] = await db.select().from(filesTable).where(eq(filesTable.id, fileId));
              if (!additionalFile) continue;
              // Security: verify requesting user can access this additional file
              if (!(await userCanAccessFile(additionalFile))) continue;
              const additionalDoc = await PDFDocument.load(fs.readFileSync(additionalFile.filePath));
              const copiedPages = await mergedDoc.copyPages(additionalDoc, additionalDoc.getPageIndices());
              copiedPages.forEach((page) => mergedDoc.addPage(page));
            }
          }
        }

        const merged = await mergedDoc.save();
        outputFileId = await saveOutputFile(
          inputFile.userId, Buffer.from(merged),
          params.outputFilename ? String(params.outputFilename) : `merged_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "highlight_text": {
        const COLOR_MAP: Record<string, [number, number, number]> = {
          yellow: [1, 0.95, 0.1],
          red: [1, 0.25, 0.25],
          green: [0.15, 0.9, 0.3],
          blue: [0.2, 0.5, 1],
          orange: [1, 0.6, 0.05],
          pink: [1, 0.35, 0.8],
          purple: [0.7, 0.15, 1],
          cyan: [0, 0.85, 1],
          lime: [0.65, 1, 0.05],
        };

        type PdfAnn = { word: string; color: string; comment?: string };
        const annotations: PdfAnn[] =
          Array.isArray(params.annotations)
            ? (params.annotations as Array<{ word?: unknown; color?: unknown; comment?: unknown }>).map((a) => ({
                word: String(a.word ?? "").trim(),
                color: String(a.color ?? "yellow").toLowerCase(),
                comment: a.comment ? String(a.comment) : undefined,
              })).filter((a) => a.word)
            : params.word
            ? [{ word: String(params.word).trim(), color: String(params.color ?? "yellow").toLowerCase(), comment: params.comment ? String(params.comment) : undefined }]
            : [];

        if (annotations.length === 0) throw new Error("No annotations specified. Provide 'word' or 'annotations' param.");

        const pdfDoc = await PDFDocument.load(inputBuffer);
        const pages = pdfDoc.getPages();

        // Get pdftotext -bbox output (HTML with word coordinates)
        const bboxResult = spawnSync("pdftotext", ["-bbox", inputFile.filePath, "-"], { encoding: "utf8" as BufferEncoding, stdio: "pipe" });
        const bboxHtml = (bboxResult.stdout as unknown as string) || "";

        const pageRegex = /<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g;
        let pageMatch: RegExpExecArray | null;
        let pageIdx = 0;

        while ((pageMatch = pageRegex.exec(bboxHtml)) !== null && pageIdx < pages.length) {
          const srcWidth = parseFloat(pageMatch[1]);
          const srcHeight = parseFloat(pageMatch[2]);
          const pageContent = pageMatch[3];
          const page = pages[pageIdx];
          const { width: pdfW, height: pdfH } = page.getSize();

          const wordRegex = /<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([\s\S]*?)<\/word>/g;
          let wm: RegExpExecArray | null;
          const wordList: { text: string; xMin: number; yMin: number; xMax: number; yMax: number }[] = [];
          while ((wm = wordRegex.exec(pageContent)) !== null) {
            wordList.push({
              text: wm[5].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, c) => String.fromCharCode(Number(c))).trim(),
              xMin: parseFloat(wm[1]),
              yMin: parseFloat(wm[2]),
              xMax: parseFloat(wm[3]),
              yMax: parseFloat(wm[4]),
            });
          }

          const addHighlight = (
            page: ReturnType<typeof pdfDoc.getPage>,
            xMinPt: number, yMinPt: number, xMaxPt: number, yMaxPt: number,
            r: number, g: number, b: number,
            label: string,
            comment?: string
          ) => {
            // 1. Visual filled rectangle (renders in basic viewers)
            page.drawRectangle({
              x: xMinPt, y: yMinPt,
              width: xMaxPt - xMinPt, height: yMaxPt - yMinPt,
              color: rgb(r, g, b), opacity: 0.38,
            });
            // 2. Proper PDF Highlight annotation (renders in full PDF readers with popup)
            const noteText = comment || label;
            const annotRef = pdfDoc.context.register(pdfDoc.context.obj({
              Type: "Annot",
              Subtype: "Highlight",
              Rect: pdfDoc.context.obj([xMinPt, yMinPt, xMaxPt, yMaxPt]),
              QuadPoints: pdfDoc.context.obj([
                xMinPt, yMaxPt, xMaxPt, yMaxPt,
                xMinPt, yMinPt, xMaxPt, yMinPt,
              ]),
              C: pdfDoc.context.obj([r, g, b]),
              CA: 0.5,
              Contents: PDFString.of(noteText),
              T: PDFString.of("Noversa AI"),
            }));
            page.node.addAnnot(annotRef);
          };

          for (const ann of annotations) {
            const phrase = ann.word.toLowerCase();
            const phraseWords = phrase.split(/\s+/).filter(Boolean);
            const [r, g, b] = COLOR_MAP[ann.color] || COLOR_MAP.yellow;
            const annComment = (ann as { word: string; color: string; comment?: string }).comment;

            if (phraseWords.length === 1) {
              for (const w of wordList) {
                if (w.text.toLowerCase().includes(phrase)) {
                  const scaleX = pdfW / srcWidth;
                  const scaleY = pdfH / srcHeight;
                  addHighlight(
                    page,
                    w.xMin * scaleX, pdfH - w.yMax * scaleY,
                    w.xMax * scaleX, pdfH - w.yMin * scaleY,
                    r, g, b, ann.word, annComment
                  );
                }
              }
            } else {
              // Multi-word phrase: slide window
              for (let i = 0; i <= wordList.length - phraseWords.length; i++) {
                const window = wordList.slice(i, i + phraseWords.length);
                const windowText = window.map((w) => w.text.toLowerCase()).join(" ");
                if (windowText.includes(phrase) || phrase.includes(windowText)) {
                  const xMin = Math.min(...window.map((w) => w.xMin));
                  const yMin = Math.min(...window.map((w) => w.yMin));
                  const xMax = Math.max(...window.map((w) => w.xMax));
                  const yMax = Math.max(...window.map((w) => w.yMax));
                  const scaleX = pdfW / srcWidth;
                  const scaleY = pdfH / srcHeight;
                  addHighlight(
                    page,
                    xMin * scaleX, pdfH - yMax * scaleY,
                    xMax * scaleX, pdfH - yMin * scaleY,
                    r, g, b, ann.word, annComment
                  );
                }
              }
            }
          }
          pageIdx++;
        }

        const highlightedBuf = await pdfDoc.save();
        outputFileId = await saveOutputFile(
          inputFile.userId,
          Buffer.from(highlightedBuf),
          params.outputFilename ? String(params.outputFilename) : `highlighted_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "highlight_text_docx": {
        const DOCX_COLOR_MAP: Record<string, string> = {
          yellow: "yellow", red: "red", green: "green", blue: "blue",
          orange: "darkYellow", pink: "magenta", purple: "darkMagenta",
          cyan: "cyan", lime: "green",
        };

        type DocxAnn = { word: string; color: string; comment?: string };
        const docxAnnotations: DocxAnn[] =
          Array.isArray(params.annotations)
            ? (params.annotations as Array<{ word?: unknown; color?: unknown; comment?: unknown }>).map((a) => ({
                word: String(a.word ?? "").trim(),
                color: String(a.color ?? "yellow").toLowerCase(),
                comment: a.comment ? String(a.comment) : undefined,
              })).filter((a) => a.word)
            : params.word
            ? [{ word: String(params.word).trim(), color: String(params.color ?? "yellow").toLowerCase(), comment: params.comment ? String(params.comment) : undefined }]
            : [];

        if (docxAnnotations.length === 0) throw new Error("No annotations specified. Provide 'word' or 'annotations' param.");

        const tmpDocxDir = fs.mkdtempSync(path.join(os.tmpdir(), "docx-hl-"));
        try {
          const extractResult = spawnSync("unzip", ["-q", inputFile.filePath, "-d", tmpDocxDir], { stdio: "pipe" });
          if (extractResult.status !== 0) throw new Error("Failed to extract DOCX file");

          const docXmlPath = path.join(tmpDocxDir, "word", "document.xml");
          if (!fs.existsSync(docXmlPath)) throw new Error("Invalid DOCX: word/document.xml not found");

          let docXml = fs.readFileSync(docXmlPath, "utf8");

          // Step 1: inject highlight markup into <w:r> runs
          let commentId = 0;
          const commentEntries: Array<{ id: number; word: string; comment: string }> = [];

          for (const ann of docxAnnotations) {
            const wColor = DOCX_COLOR_MAP[ann.color] || "yellow";
            const wordLower = ann.word.toLowerCase();
            const highlightTag = `<w:highlight w:val="${wColor}"/>`;
            const hasComment = Boolean(ann.comment);

            docXml = docXml.replace(/<w:r\b[^>]*>[\s\S]*?<\/w:r>/g, (run) => {
              const textMatch = run.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/);
              if (!textMatch || !textMatch[1].toLowerCase().includes(wordLower)) return run;

              // Add highlight to run properties
              let highlighted: string;
              if (run.includes("<w:rPr>")) {
                highlighted = run.replace(/<w:rPr>/, `<w:rPr>${highlightTag}`);
              } else {
                highlighted = run.replace(/(<w:r(?:\s[^>]*)?>)/, `$1<w:rPr>${highlightTag}</w:rPr>`);
              }

              // Only inject comment markers when the annotation carries an explicit comment text
              if (!hasComment) return highlighted;

              const cid = commentId++;
              commentEntries.push({ id: cid, word: ann.word, comment: ann.comment! });
              const commentRefRun = `<w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:commentReference w:id="${cid}"/></w:r>`;
              return `<w:commentRangeStart w:id="${cid}"/>${highlighted}<w:commentRangeEnd w:id="${cid}"/>${commentRefRun}`;
            });
          }

          fs.writeFileSync(docXmlPath, docXml, "utf8");

          // Step 2: write word/comments.xml with all collected comment entries
          if (commentEntries.length > 0) {
            const w = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
            const commentNodes = commentEntries.map(({ id, word, comment }) =>
              `<w:comment w:id="${id}" w:author="Noversa AI" w:date="2024-01-01T00:00:00Z" w:initials="AI">` +
              `<w:p><w:pPr><w:pStyle w:val="CommentText"/></w:pPr>` +
              `<w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:annotationRef/></w:r>` +
              `<w:r><w:t xml:space="preserve">${comment.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</w:t></w:r>` +
              `</w:p></w:comment>`
            ).join("\n");
            const commentsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:comments xmlns:w="${w}">\n${commentNodes}\n</w:comments>`;
            fs.writeFileSync(path.join(tmpDocxDir, "word", "comments.xml"), commentsXml, "utf8");

            // Step 3: add comments.xml to [Content_Types].xml
            const ctPath = path.join(tmpDocxDir, "[Content_Types].xml");
            if (fs.existsSync(ctPath)) {
              let ct = fs.readFileSync(ctPath, "utf8");
              if (!ct.includes("wordprocessingml.comments")) {
                ct = ct.replace("</Types>",
                  `<Override PartName="/word/comments.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/></Types>`);
                fs.writeFileSync(ctPath, ct, "utf8");
              }
            }

            // Step 4: add relationship to word/_rels/document.xml.rels
            const relsPath = path.join(tmpDocxDir, "word", "_rels", "document.xml.rels");
            if (fs.existsSync(relsPath)) {
              let rels = fs.readFileSync(relsPath, "utf8");
              if (!rels.includes("relationships/comments")) {
                rels = rels.replace("</Relationships>",
                  `<Relationship Id="rIdNovComments" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/></Relationships>`);
                fs.writeFileSync(relsPath, rels, "utf8");
              }
            }
          }

          // Step 5: repack as DOCX
          const outputDocxPath = path.join(os.tmpdir(), `docx-out-${Date.now()}.docx`);
          const zipResult = spawnSync("sh", ["-c", `cd "${tmpDocxDir}" && zip -r -q "${outputDocxPath}" .`], { stdio: "pipe" });
          if (zipResult.status !== 0) throw new Error("Failed to recreate DOCX file");

          const docxOutputBuffer = fs.readFileSync(outputDocxPath);
          fs.unlinkSync(outputDocxPath);

          outputFileId = await saveOutputFile(
            inputFile.userId,
            docxOutputBuffer,
            params.outputFilename ? String(params.outputFilename) : `highlighted_${inputFile.originalName}`,
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          );
        } finally {
          fs.rmSync(tmpDocxDir, { recursive: true, force: true });
        }
        break;
      }

      case "redact_pdf": {
        // True redaction: locate matched words via pdftotext -bbox, then
        // rasterize every page to a high-DPI image, burn opaque black
        // rectangles into the images at the matched positions, and rebuild
        // the PDF from those images. This destroys the underlying text and
        // text-layer metadata so the redacted spans cannot be copy-pasted
        // or recovered via text extraction.
        type RedactItem = { word: string };
        const redactItems: RedactItem[] =
          Array.isArray(params.words)
            ? (params.words as unknown[])
                .map((w) => ({ word: String(w ?? "").trim() }))
                .filter((w) => w.word)
            : Array.isArray(params.annotations)
            ? (params.annotations as Array<{ word?: unknown }>)
                .map((a) => ({ word: String(a.word ?? "").trim() }))
                .filter((a) => a.word)
            : params.word
            ? [{ word: String(params.word).trim() }]
            : [];

        if (redactItems.length === 0) {
          throw new Error(
            "No words specified for redaction. Provide a 'words' array, a single 'word', or 'annotations'."
          );
        }

        // ── Step 1: extract word coordinates via pdftotext -bbox ────────────
        const bboxRes = spawnSync(
          "pdftotext",
          ["-bbox", inputFile.filePath, "-"],
          { encoding: "utf8" as BufferEncoding, stdio: "pipe" }
        );
        if (bboxRes.status !== 0 || !bboxRes.stdout) {
          throw new Error(
            "Could not extract text positions from this PDF (it may be a scanned/image-only PDF). Run OCR first, then redact."
          );
        }
        const bboxHtmlR = bboxRes.stdout as unknown as string;

        interface RedactBox {
          pageIdx: number; // 0-based
          srcW: number; srcH: number;
          xMin: number; yMin: number; xMax: number; yMax: number; // in source pts
          matchedText: string;
        }
        const matches: RedactBox[] = [];

        const pageRx = /<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g;
        let pmR: RegExpExecArray | null;
        let pIdxR = 0;

        while ((pmR = pageRx.exec(bboxHtmlR)) !== null) {
          const srcW = parseFloat(pmR[1]);
          const srcH = parseFloat(pmR[2]);
          const content = pmR[3];

          const wordRx = /<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([\s\S]*?)<\/word>/g;
          const wordList: { text: string; xMin: number; yMin: number; xMax: number; yMax: number }[] = [];
          let wm: RegExpExecArray | null;
          while ((wm = wordRx.exec(content)) !== null) {
            wordList.push({
              text: wm[5]
                .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
                .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(Number(c)))
                .trim(),
              xMin: parseFloat(wm[1]), yMin: parseFloat(wm[2]),
              xMax: parseFloat(wm[3]), yMax: parseFloat(wm[4]),
            });
          }

          for (const item of redactItems) {
            const phrase = item.word.toLowerCase();
            const phraseWords = phrase.split(/\s+/).filter(Boolean);

            if (phraseWords.length === 1) {
              for (const w of wordList) {
                if (w.text.toLowerCase().includes(phrase)) {
                  matches.push({
                    pageIdx: pIdxR, srcW, srcH,
                    xMin: w.xMin, yMin: w.yMin, xMax: w.xMax, yMax: w.yMax,
                    matchedText: w.text,
                  });
                }
              }
            } else {
              for (let i = 0; i <= wordList.length - phraseWords.length; i++) {
                const window = wordList.slice(i, i + phraseWords.length);
                const windowText = window.map((w) => w.text.toLowerCase()).join(" ");
                if (windowText.includes(phrase) || phrase.includes(windowText)) {
                  matches.push({
                    pageIdx: pIdxR, srcW, srcH,
                    xMin: Math.min(...window.map((w) => w.xMin)),
                    yMin: Math.min(...window.map((w) => w.yMin)),
                    xMax: Math.max(...window.map((w) => w.xMax)),
                    yMax: Math.max(...window.map((w) => w.yMax)),
                    matchedText: window.map((w) => w.text).join(" "),
                  });
                }
              }
            }
          }
          pIdxR++;
        }

        if (matches.length === 0) {
          const requested = redactItems.map((r) => `"${r.word}"`).join(", ");
          throw new Error(
            `No matches found in this PDF for: ${requested}. Nothing was redacted. Double-check spelling, or this may be a scanned PDF that needs OCR first.`
          );
        }

        // ── Step 2: rasterize every page at 200 DPI via pdftoppm ────────────
        const sharp = (await import("sharp")).default;
        const RENDER_DPI = 200;
        const PT_TO_PX = RENDER_DPI / 72; // 1 pt = 1/72 inch
        const REDACT_PADDING_PT = 1.5;

        const rasterDir = path.join(UPLOADS_DIR, `redact_${randomUUID()}`);
        fs.mkdirSync(rasterDir, { recursive: true });

        let outputBuffer: Buffer;
        try {
          const ppmRes = spawnSync(
            "pdftoppm",
            ["-r", String(RENDER_DPI), "-png", inputFile.filePath, path.join(rasterDir, "page")],
            { stdio: "pipe", timeout: 120000 }
          );
          if (ppmRes.status !== 0) {
            throw new Error("Failed to rasterize PDF for redaction. The file may be corrupted or password-protected.");
          }

          // pdftoppm writes files like "page-1.png", "page-2.png", ...,
          // "page-10.png". A plain lexicographic sort would place "page-10"
          // before "page-2", which would scramble both page order and the
          // (pageIdx → image) mapping used for redaction placement. Sort by
          // the extracted numeric suffix instead.
          const extractPageNumber = (filename: string): number => {
            const m = filename.match(/(\d+)\.png$/i);
            return m ? parseInt(m[1], 10) : Number.MAX_SAFE_INTEGER;
          };
          const pageImgFiles = fs
            .readdirSync(rasterDir)
            .filter((f) => /\.png$/i.test(f))
            .sort((a, b) => extractPageNumber(a) - extractPageNumber(b));
          if (pageImgFiles.length === 0) {
            throw new Error("Failed to rasterize PDF for redaction — no pages produced.");
          }

          // Group matches by page
          const matchesByPage = new Map<number, RedactBox[]>();
          for (const m of matches) {
            const arr = matchesByPage.get(m.pageIdx) ?? [];
            arr.push(m);
            matchesByPage.set(m.pageIdx, arr);
          }

          // ── Step 3: burn black rectangles into each rasterized page ──────
          const processedPages: Buffer[] = [];
          for (let i = 0; i < pageImgFiles.length; i++) {
            const imgPath = path.join(rasterDir, pageImgFiles[i]);
            const imgBuf = fs.readFileSync(imgPath);
            const pageMatches = matchesByPage.get(i) ?? [];

            if (pageMatches.length === 0) {
              processedPages.push(imgBuf);
              continue;
            }

            const meta = await sharp(imgBuf).metadata();
            const imgW = meta.width || 0;
            const imgH = meta.height || 0;

            const composites: Array<{ input: Buffer; left: number; top: number }> = [];
            for (const m of pageMatches) {
              // Source bbox is in points with top-left origin (same convention as image).
              // Map to pixels using actual rendered image dimensions vs reported src dims.
              const scaleX = imgW / (m.srcW * PT_TO_PX);
              const scaleY = imgH / (m.srcH * PT_TO_PX);
              const sx = (m.xMin - REDACT_PADDING_PT) * PT_TO_PX * scaleX;
              const sy = (m.yMin - REDACT_PADDING_PT) * PT_TO_PX * scaleY;
              const ex = (m.xMax + REDACT_PADDING_PT) * PT_TO_PX * scaleX;
              const ey = (m.yMax + REDACT_PADDING_PT) * PT_TO_PX * scaleY;
              const left = Math.max(0, Math.floor(sx));
              const top = Math.max(0, Math.floor(sy));
              const width = Math.max(1, Math.min(Math.ceil(ex - sx), imgW - left));
              const height = Math.max(1, Math.min(Math.ceil(ey - sy), imgH - top));
              const blackRect = await sharp({
                create: { width, height, channels: 3, background: { r: 0, g: 0, b: 0 } },
              }).png().toBuffer();
              composites.push({ input: blackRect, left, top });
            }

            const burned = await sharp(imgBuf).composite(composites).png().toBuffer();
            processedPages.push(burned);
          }

          // ── Step 4: rebuild PDF from the burned-in page images ───────────
          const outPdf = await PDFDocument.create();
          for (const pBuf of processedPages) {
            const png = await outPdf.embedPng(pBuf);
            const { width: iw, height: ih } = png.scale(72 / RENDER_DPI); // back to PDF points
            const pg = outPdf.addPage([iw, ih]);
            pg.drawImage(png, { x: 0, y: 0, width: iw, height: ih });
          }
          outputBuffer = Buffer.from(await outPdf.save());
        } finally {
          fs.rmSync(rasterDir, { recursive: true, force: true });
        }

        outputFileId = await saveOutputFile(
          inputFile.userId,
          outputBuffer,
          params.outputFilename ? String(params.outputFilename) : `redacted_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "merge_all_to_pdf": {
        // Helper: convert any file to a PDF buffer regardless of type
        const fileToPdfBuffer = async (f: typeof inputFile): Promise<Buffer | null> => {
          const mime = f.mimeType.toLowerCase();
          // Already a PDF
          if (mime === "application/pdf") {
            return fs.readFileSync(f.filePath);
          }
          // PNG or JPEG image — embed as single-page PDF (EXIF-normalized so phone photos don't appear rotated)
          if (mime === "image/png" || mime === "image/jpeg" || mime === "image/jpg") {
            const sharpLib = (await import("sharp")).default;
            const imgDoc = await PDFDocument.create();
            const rawBuf = fs.readFileSync(f.filePath);
            const isPng = mime === "image/png";
            const normalized = await sharpLib(rawBuf)
              .rotate() // applies EXIF orientation and strips the tag
              .toFormat(isPng ? "png" : "jpeg")
              .toBuffer();
            const img = isPng
              ? await imgDoc.embedPng(normalized)
              : await imgDoc.embedJpg(normalized);
            const pg = imgDoc.addPage([img.width, img.height]);
            pg.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
            return Buffer.from(await imgDoc.save());
          }
          // Office files (PPTX, DOCX, XLSX, PPT, DOC, XLS) — use LibreOffice
          const loHome = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
          const loOut   = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
          fs.mkdirSync(loHome, { recursive: true });
          fs.mkdirSync(loOut,  { recursive: true });
          try {
            const { outputPath, error } = libreOfficeConvert(f.filePath, "pdf", loHome, loOut);
            if (!outputPath || error) return null;
            return fs.readFileSync(outputPath);
          } finally {
            fs.rmSync(loHome, { recursive: true, force: true });
            fs.rmSync(loOut,  { recursive: true, force: true });
          }
        };

        // Collect all file records (primary + additional)
        const allFileIds: number[] = [inputFile.id];
        if (params.additionalFiles && Array.isArray(params.additionalFiles)) {
          allFileIds.push(...(params.additionalFiles as number[]));
        }

        const finalDoc = await PDFDocument.create();

        for (const fid of allFileIds) {
          const [rec] = await db.select().from(filesTable).where(eq(filesTable.id, fid));
          if (!rec) continue;
          const pdfBuf = await fileToPdfBuffer(rec);
          if (!pdfBuf) continue;
          try {
            const srcDoc = await PDFDocument.load(pdfBuf);
            const pages = await finalDoc.copyPages(srcDoc, srcDoc.getPageIndices());
            pages.forEach((p) => finalDoc.addPage(p));
          } catch {
            // skip unreadable pages
          }
        }

        const outBuf = await finalDoc.save();
        outputFileId = await saveOutputFile(
          inputFile.userId,
          Buffer.from(outBuf),
          params.outputFilename ? String(params.outputFilename) : "merged.pdf",
          "application/pdf"
        );
        break;
      }

      case "split_pdf": {
        const pdfDoc = await PDFDocument.load(inputBuffer);
        const totalPages = pdfDoc.getPageCount();
        const newDoc = await PDFDocument.create();
        const startPage = Math.max(0, (Number(params.startPage) || 1) - 1);
        const endPage = Math.min(totalPages - 1, (Number(params.endPage) || totalPages) - 1);
        const copiedPages = await newDoc.copyPages(pdfDoc, Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i));
        copiedPages.forEach((page) => newDoc.addPage(page));
        const split = await newDoc.save();
        outputFileId = await saveOutputFile(
          inputFile.userId, Buffer.from(split),
          params.outputFilename ? String(params.outputFilename) : `split_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "extract_pages": {
        const pdfDoc = await PDFDocument.load(inputBuffer);
        const totalPg = pdfDoc.getPageCount();
        const parsePagesParam = (raw: unknown): number[] => {
          const str = typeof raw === "string" ? raw : Array.isArray(raw) ? raw.join(",") : String(raw ?? "1");
          return str.split(/[,\s]+/).flatMap((part) => {
            const range = part.match(/^(\d+)-(\d+)$/);
            if (range) {
              const from = parseInt(range[1], 10);
              const to = parseInt(range[2], 10);
              return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => Math.min(from, to) + i);
            }
            return [parseInt(part.trim(), 10)];
          }).filter((n) => !isNaN(n));
        };
        const pageNums: number[] = parsePagesParam(params.pages)
          .map((p) => Math.min(Math.max(0, p - 1), totalPg - 1));
        const newDoc = await PDFDocument.create();
        const copiedPages = await newDoc.copyPages(pdfDoc, pageNums);
        copiedPages.forEach((page) => newDoc.addPage(page));
        const extracted = await newDoc.save();
        outputFileId = await saveOutputFile(
          inputFile.userId, Buffer.from(extracted),
          params.outputFilename ? String(params.outputFilename) : `extracted_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "delete_pages": {
        const pdfDoc = await PDFDocument.load(inputBuffer);
        const totalPg2 = pdfDoc.getPageCount();
        const parseDelPages = (raw: unknown): number[] => {
          const str = typeof raw === "string" ? raw : Array.isArray(raw) ? raw.join(",") : String(raw ?? "");
          return str.split(/[,\s]+/).flatMap((part) => {
            const range = part.match(/^(\d+)-(\d+)$/);
            if (range) {
              const from = parseInt(range[1], 10);
              const to = parseInt(range[2], 10);
              return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => Math.min(from, to) + i);
            }
            return [parseInt(part.trim(), 10)];
          }).filter((n) => !isNaN(n));
        };
        const pagesToDelete = new Set<number>(
          parseDelPages(params.pages).map((p) => p - 1).filter((p) => p >= 0 && p < totalPg2)
        );
        const newDoc = await PDFDocument.create();
        const keepPages = Array.from({ length: totalPg2 }, (_, i) => i).filter((i) => !pagesToDelete.has(i));
        const copiedPages = await newDoc.copyPages(pdfDoc, keepPages);
        copiedPages.forEach((page) => newDoc.addPage(page));
        const result = await newDoc.save();
        outputFileId = await saveOutputFile(
          inputFile.userId, Buffer.from(result),
          params.outputFilename ? String(params.outputFilename) : `modified_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "watermark_pdf": {
        const pdfDoc = await PDFDocument.load(inputBuffer);
        const watermarkText = String(params.text || "CONFIDENTIAL");
        for (const page of pdfDoc.getPages()) {
          const { width, height } = page.getSize();
          page.drawText(watermarkText, {
            x: width / 2 - watermarkText.length * 5,
            y: height / 2,
            size: 40,
            opacity: 0.3,
            rotate: degrees(45),
          });
        }
        const watermarked = await pdfDoc.save();
        outputFileId = await saveOutputFile(
          inputFile.userId, Buffer.from(watermarked),
          params.outputFilename ? String(params.outputFilename) : `watermarked_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "number_pages": {
        const pdfDoc = await PDFDocument.load(inputBuffer);
        const pages = pdfDoc.getPages();
        for (let i = 0; i < pages.length; i++) {
          const { width } = pages[i].getSize();
          pages[i].drawText(`${i + 1}`, { x: width / 2 - 5, y: 20, size: 12 });
        }
        const numbered = await pdfDoc.save();
        outputFileId = await saveOutputFile(
          inputFile.userId, Buffer.from(numbered),
          params.outputFilename ? String(params.outputFilename) : `numbered_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }

      case "pdf_to_jpg": {
        // Use pdftoppm -jpeg to render pages as JPEG at 150 DPI
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));

        const parsePageList = (raw: unknown): number[] => {
          if (!raw) return [];
          const str = typeof raw === "string" ? raw : Array.isArray(raw) ? raw.join(",") : String(raw);
          return str.split(/[,\s]+/).flatMap((part) => {
            const range = part.match(/^(\d+)-(\d+)$/);
            if (range) {
              const from = parseInt(range[1], 10);
              const to = parseInt(range[2], 10);
              return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => Math.min(from, to) + i);
            }
            return [parseInt(part.trim(), 10)];
          }).filter((n) => !isNaN(n) && n > 0);
        };
        const requestedPages = parsePageList(params.pages);

        const tmpDir = withTempDir((dir) => {
          if (requestedPages.length > 0) {
            for (const pg of requestedPages) {
              const result = spawnSync(
                "pdftoppm",
                ["-r", "150", "-jpeg", "-f", String(pg), "-l", String(pg), inputFile.filePath, path.join(dir, "page")],
                { stdio: "pipe" }
              );
              if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || `pdftoppm failed on page ${pg}`);
            }
          } else {
            const result = spawnSync(
              "pdftoppm",
              ["-r", "150", "-jpeg", inputFile.filePath, path.join(dir, "page")],
              { stdio: "pipe" }
            );
            if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "pdftoppm failed");
          }
        });

        try {
          const jpgFiles = fs.readdirSync(tmpDir).filter((f) => f.endsWith(".jpg") || f.endsWith(".jpeg")).sort();

          if (jpgFiles.length === 1) {
            const jpgBuffer = fs.readFileSync(path.join(tmpDir, jpgFiles[0]));
            const outName = params.outputFilename
              ? String(params.outputFilename).replace(/\.[^.]+$/, "") + ".jpg"
              : `${baseName}_page.jpg`;
            outputFileId = await saveOutputFile(inputFile.userId, jpgBuffer, outName, "image/jpeg");
          } else {
            const zipPath = path.join(UPLOADS_DIR, `tmp_${randomUUID()}.zip`);
            await zipDirectory(tmpDir, zipPath);
            const zipBuffer = fs.readFileSync(zipPath);
            fs.unlinkSync(zipPath);
            const outName = params.outputFilename
              ? String(params.outputFilename).replace(/\.[^.]+$/, "") + ".zip"
              : `${baseName}_images.zip`;
            outputFileId = await saveOutputFile(inputFile.userId, zipBuffer, outName, "application/zip");
          }
        } finally {
          fs.rmSync(tmpDir, { recursive: true, force: true });
        }
        break;
      }

      case "word_to_pdf": {
        // Convert DOC/DOCX/ODT to PDF using LibreOffice
        const loHome = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
        fs.mkdirSync(loHome, { recursive: true });
        const loOutDir = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
        fs.mkdirSync(loOutDir, { recursive: true });
        try {
          const loResult = spawnSync(
            "soffice",
            ["--headless", "--norestore", "--convert-to", "pdf", "--outdir", loOutDir, inputFile.filePath],
            { stdio: "pipe", env: { ...process.env, HOME: loHome }, timeout: 120000 }
          );
          if (loResult.status !== 0) {
            throw new Error(loResult.stderr?.toString().trim() || loResult.stdout?.toString().trim() || "LibreOffice PDF conversion failed");
          }
          // LibreOffice names output based on the stored (UUID) filename, not the original name
          const storedStem = path.basename(inputFile.filePath, path.extname(inputFile.filePath));
          const origStem = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          let pdfPath = path.join(loOutDir, `${storedStem}.pdf`);
          if (!fs.existsSync(pdfPath)) {
            // Fallback: scan directory for any .pdf file produced
            const produced = fs.readdirSync(loOutDir).find((f) => f.endsWith(".pdf"));
            if (!produced) throw new Error("LibreOffice did not produce output PDF");
            pdfPath = path.join(loOutDir, produced);
          }
          const pdfBuffer = fs.readFileSync(pdfPath);
          const outName = params.outputFilename ? String(params.outputFilename) : `${origStem}.pdf`;
          outputFileId = await saveOutputFile(inputFile.userId, pdfBuffer, outName, "application/pdf");
        } finally {
          fs.rmSync(loHome, { recursive: true, force: true });
          fs.rmSync(loOutDir, { recursive: true, force: true });
        }
        break;
      }

      case "pdf_to_word": {
        // Convert PDF to DOCX: try LibreOffice first (fast, good for digital PDFs),
        // then fall back to OCR (for scanned/image-based PDFs).
        const loHome2 = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
        fs.mkdirSync(loHome2, { recursive: true });
        const loOutDir2 = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
        fs.mkdirSync(loOutDir2, { recursive: true });
        const origStem2 = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        let loSuccess = false;
        try {
          const loResult2 = spawnSync(
            "soffice",
            ["--headless", "--norestore", "--convert-to", "docx", "--outdir", loOutDir2, inputFile.filePath],
            { stdio: "pipe", env: { ...process.env, HOME: loHome2 }, timeout: 120000 }
          );
          if (loResult2.status === 0) {
            const storedStem2 = path.basename(inputFile.filePath, path.extname(inputFile.filePath));
            let docxPath = path.join(loOutDir2, `${storedStem2}.docx`);
            if (!fs.existsSync(docxPath)) {
              const produced2 = fs.readdirSync(loOutDir2).find((f) => f.endsWith(".docx"));
              if (produced2) docxPath = path.join(loOutDir2, produced2);
            }
            if (fs.existsSync(docxPath)) {
              const docxBuffer = fs.readFileSync(docxPath);
              const outName2 = params.outputFilename
                ? String(params.outputFilename).replace(/\.[^.]+$/, ".docx")
                : `${origStem2}.docx`;
              outputFileId = await saveOutputFile(
                inputFile.userId, docxBuffer, outName2,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              );
              loSuccess = true;
            }
          }
        } finally {
          fs.rmSync(loHome2, { recursive: true, force: true });
          fs.rmSync(loOutDir2, { recursive: true, force: true });
        }

        if (!loSuccess) {
          // LibreOffice failed (likely a scanned/image-based PDF) → fall back to OCR
          const ocrLang2 = String(params.language || "ara+eng").replace(/[^a-zA-Z+_]/g, "").slice(0, 80) || "ara+eng";
          const ocrTextParts2: string[] = [];
          const tmpImgDir2 = path.join(UPLOADS_DIR, `tmp_${randomUUID()}`);
          fs.mkdirSync(tmpImgDir2, { recursive: true });
          try {
            spawnSync(
              "pdftoppm",
              ["-r", "300", "-png", inputFile.filePath, path.join(tmpImgDir2, "page")],
              { stdio: "pipe", timeout: 180000 }
            );
            const imgFiles2 = fs.readdirSync(tmpImgDir2)
              .filter((f) => /\.(png|jpg|jpeg)$/i.test(f))
              .sort();
            for (const imgFile of imgFiles2) {
              const tmpOut2 = path.join(UPLOADS_DIR, `tmp_${randomUUID()}`);
              try {
                const r2 = spawnSync(
                  "tesseract",
                  [path.join(tmpImgDir2, imgFile), tmpOut2, "-l", ocrLang2, "--oem", "3", "--psm", "3"],
                  { stdio: "pipe", timeout: 180000 }
                );
                const tf2 = `${tmpOut2}.txt`;
                if (r2.status === 0 && fs.existsSync(tf2)) {
                  ocrTextParts2.push(fs.readFileSync(tf2, "utf8").trim());
                  fs.unlinkSync(tf2);
                }
              } finally {
                const tf2 = `${tmpOut2}.txt`;
                if (fs.existsSync(tf2)) fs.unlinkSync(tf2);
              }
            }
          } finally {
            fs.rmSync(tmpImgDir2, { recursive: true, force: true });
          }
          if (ocrTextParts2.length === 0) {
            throw new Error("تعذّر تحويل الملف — لم يُنتج LibreOffice ولا OCR أي نص.");
          }
          const combinedText2 = ocrTextParts2.join("\n\n─────────────────────────────────\n\n");
          outputFileId = await saveOCRText(
            inputFile.userId, combinedText2, origStem2, "docx", params.outputFilename
          );
        }
        break;
      }

      case "ocr_image":
      case "ocr_pptx":
      case "ocr_pdf": {
        // Unified text extraction: handles digital PDFs (pdftotext), PPTX (LibreOffice text),
        // and image/scanned inputs (Tesseract OCR with ara+eng default for multilingual support).
        const baseName_ocr = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        // Default language ara+eng covers Arabic + English; user can override
        const ocrLang = String(params.language || "ara+eng").replace(/[^a-zA-Z+_]/g, "").slice(0, 80) || "ara+eng";
        const outputFormat_ocr = String(params.outputFormat || "docx").toLowerCase();
        let ocrTextParts: string[] = [];
        let usedDirectExtraction = false;

        const isPPTX_ocr = /presentation|pptx|\.ppt/i.test(inputFile.mimeType);
        const isImage_ocr = inputFile.mimeType.startsWith("image/");

        // ── STRATEGY 1: Direct text extraction (no OCR needed) ──────────────────
        // For digital PDFs with embedded Unicode text — preserves ALL languages perfectly
        if (!isPPTX_ocr && !isImage_ocr) {
          const tmpTxtDirect = path.join(UPLOADS_DIR, `tmp_${randomUUID()}.txt`);
          try {
            const ptResult = spawnSync(
              "pdftotext",
              ["-layout", "-enc", "UTF-8", inputFile.filePath, tmpTxtDirect],
              { stdio: "pipe", timeout: 60000 }
            );
            if (ptResult.status === 0 && fs.existsSync(tmpTxtDirect)) {
              const directText = fs.readFileSync(tmpTxtDirect, "utf8").trim();
              // Use direct extraction if PDF has substantial embedded text (not a scan)
              if (directText.length > 150) {
                ocrTextParts.push(directText);
                usedDirectExtraction = true;
              }
            }
          } finally {
            if (fs.existsSync(tmpTxtDirect)) fs.unlinkSync(tmpTxtDirect);
          }
        }

        // For PPTX: extract text directly via LibreOffice → txt (much better than OCR)
        if (isPPTX_ocr && !usedDirectExtraction) {
          const loHome_pt = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
          const loOut_pt = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
          fs.mkdirSync(loHome_pt, { recursive: true });
          fs.mkdirSync(loOut_pt, { recursive: true });
          try {
            const convTxt = libreOfficeConvert(inputFile.filePath, "txt", loHome_pt, loOut_pt);
            if (convTxt.outputPath && fs.existsSync(convTxt.outputPath)) {
              const directPptxText = fs.readFileSync(convTxt.outputPath, "utf8").trim();
              if (directPptxText.length > 50) {
                ocrTextParts.push(directPptxText);
                usedDirectExtraction = true;
              }
            }
          } finally {
            fs.rmSync(loHome_pt, { recursive: true, force: true });
            fs.rmSync(loOut_pt, { recursive: true, force: true });
          }
        }

        // ── STRATEGY 2: Tesseract OCR (for scanned PDFs / images / PPTX fallback) ─
        if (!usedDirectExtraction) {
          const runTesseract_ocr = (imgPath: string): string => {
            const tmpOut = path.join(UPLOADS_DIR, `tmp_${randomUUID()}`);
            try {
              const r = spawnSync(
                "tesseract",
                [imgPath, tmpOut, "-l", ocrLang, "--oem", "3", "--psm", "3"],
                { stdio: "pipe", timeout: 180000 }
              );
              const txtFile = `${tmpOut}.txt`;
              if (r.status === 0 && fs.existsSync(txtFile)) {
                const t = fs.readFileSync(txtFile, "utf8").trim();
                fs.unlinkSync(txtFile);
                return t;
              }
              return "";
            } finally {
              const tf = `${tmpOut}.txt`;
              if (fs.existsSync(tf)) fs.unlinkSync(tf);
            }
          };

          const tmpImgDir_ocr = path.join(UPLOADS_DIR, `tmp_${randomUUID()}`);
          fs.mkdirSync(tmpImgDir_ocr, { recursive: true });
          try {
            if (isPPTX_ocr) {
              // PPTX → PDF via LibreOffice → PNG pages via pdftoppm
              const loHome_p = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
              const loOut_p = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
              fs.mkdirSync(loHome_p, { recursive: true });
              fs.mkdirSync(loOut_p, { recursive: true });
              try {
                const convResult = libreOfficeConvert(inputFile.filePath, "pdf", loHome_p, loOut_p);
                if (!convResult.outputPath) throw new Error(convResult.error || "PPTX → PDF conversion failed");
                spawnSync(
                  "pdftoppm",
                  ["-r", "300", "-png", convResult.outputPath, path.join(tmpImgDir_ocr, "page")],
                  { stdio: "pipe", timeout: 180000 }
                );
              } finally {
                fs.rmSync(loHome_p, { recursive: true, force: true });
                fs.rmSync(loOut_p, { recursive: true, force: true });
              }
            } else if (isImage_ocr) {
              const ext_oi = path.extname(inputFile.filePath) || ".png";
              fs.copyFileSync(inputFile.filePath, path.join(tmpImgDir_ocr, `img_0${ext_oi}`));
            } else {
              // Scanned PDF → PNG pages via pdftoppm (300 DPI)
              spawnSync(
                "pdftoppm",
                ["-r", "300", "-png", inputFile.filePath, path.join(tmpImgDir_ocr, "page")],
                { stdio: "pipe", timeout: 180000 }
              );
            }

            const imgFiles_ocr = fs.readdirSync(tmpImgDir_ocr)
              .filter((f) => /\.(png|jpg|jpeg|tif|tiff|bmp)$/i.test(f))
              .sort();

            for (const imgFile of imgFiles_ocr) {
              const text = runTesseract_ocr(path.join(tmpImgDir_ocr, imgFile));
              if (text) ocrTextParts.push(text);
            }
          } finally {
            fs.rmSync(tmpImgDir_ocr, { recursive: true, force: true });
          }
        }

        if (ocrTextParts.length === 0) {
          throw new Error("لم يُنتج OCR أي نص — تأكد من أن الملف يحتوي على محتوى مقروء.");
        }

        const combinedText_ocr = ocrTextParts.join("\n\n─────────────────────────────────\n\n");
        outputFileId = await saveOCRText(
          inputFile.userId, combinedText_ocr, baseName_ocr, outputFormat_ocr, params.outputFilename
        );
        break;
      }

      case "extract_page_ranges": {
        // Extract page ranges. mode: "separate" (default) → zip of PDFs, "combined" → single merged PDF
        const pdfDoc_epr = await PDFDocument.load(inputBuffer);
        const totalPg_epr = pdfDoc_epr.getPageCount();
        const mode_epr = String(params.mode || "separate").toLowerCase();

        // Parse a single range/page spec into 0-indexed page numbers
        const parseSegment = (seg: string): number[] => {
          return seg.split(/[,\s]+/).flatMap((part) => {
            const range = part.trim().match(/^(\d+)-(\d+)$/);
            if (range) {
              const from = parseInt(range[1], 10);
              const to = parseInt(range[2], 10);
              return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => Math.min(from, to) + i);
            }
            return [parseInt(part.trim(), 10)];
          }).filter((n) => !isNaN(n) && n > 0).map((p) => Math.min(Math.max(0, p - 1), totalPg_epr - 1));
        };

        // Sanitize a label to safe basename characters only (prevent path traversal)
        const safeLabel = (raw: string, fallback: string): string => {
          const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^[._-]+/, "").slice(0, 80);
          return cleaned || fallback;
        };

        // Typed range item — narrowed from unknown without any casts
        interface RangeObj { from?: unknown; to?: unknown; label?: unknown }
        const isRangeObj = (v: unknown): v is RangeObj =>
          typeof v === "object" && v !== null && ("from" in v || "to" in v);

        // Accept ranges as: array of {from,to,label?} objects, comma-separated string, or pages string
        interface RangeSegment { pages: number[]; label: string }
        let segments: RangeSegment[] = [];

        if (Array.isArray(params.ranges)) {
          // Structured array: [{from: 1, to: 3, label?: "intro"}, ...] or ["1-3", "5-7"]
          segments = (params.ranges as unknown[]).map((r, i) => {
            if (isRangeObj(r)) {
              const from = Number(r.from ?? 1);
              const to = Number(r.to ?? from);
              const pages: number[] = [];
              for (let p = from; p <= to; p++) pages.push(Math.min(Math.max(0, p - 1), totalPg_epr - 1));
              const lbl = safeLabel(String(r.label || ""), `range${i + 1}`);
              return { pages, label: lbl };
            }
            // Array of strings like ["1-3", "5-7"]
            const seg = String(r);
            return { pages: parseSegment(seg), label: safeLabel(seg.replace(/\s/g, ""), `range${i + 1}`) };
          }).filter((s) => s.pages.length > 0);
        } else {
          // String: "1-3;5-7;10" or "1-3,5-7,10"
          const rawStr = typeof params.ranges === "string"
            ? params.ranges
            : String(params.ranges ?? params.pages ?? "");
          // Split on semicolons or "and" separators
          const rawSegments = rawStr.split(/\s*;\s*|\s+and\s+/i);
          for (const rawSeg of rawSegments) {
            const clean = rawSeg.trim();
            if (!clean) continue;
            segments.push({ pages: parseSegment(clean), label: safeLabel(clean.replace(/\s/g, ""), `seg${segments.length + 1}`) });
          }
          // If only one segment, also detect multiple hyphenated ranges separated by commas
          if (segments.length <= 1) {
            const parts = rawStr.split(",").map((s) => s.trim()).filter(Boolean);
            const hyph = parts.filter((p) => p.includes("-"));
            if (hyph.length > 1) {
              segments = hyph.map((seg, i) => ({
                pages: parseSegment(seg),
                label: safeLabel(seg.replace(/\s/g, ""), `range${i + 1}`),
              })).filter((s) => s.pages.length > 0);
            }
          }
        }

        if (segments.length === 0) throw new Error("No valid page ranges provided");

        const baseName_epr = path.basename(inputFile.originalName, path.extname(inputFile.originalName));

        if (mode_epr === "combined") {
          // Merge all range pages into one PDF
          const combinedDoc = await PDFDocument.create();
          for (const seg of segments) {
            const copied = await combinedDoc.copyPages(pdfDoc_epr, seg.pages);
            copied.forEach((pg) => combinedDoc.addPage(pg));
          }
          const combinedBytes = await combinedDoc.save();
          const outName_c = params.outputFilename ? String(params.outputFilename) : `${baseName_epr}_combined.pdf`;
          outputFileId = await saveOutputFile(inputFile.userId, Buffer.from(combinedBytes), outName_c, "application/pdf");
        } else {
          // Separate: each segment → its own PDF, bundled in zip
          const zipDir_epr = path.join(UPLOADS_DIR, `tmp_${randomUUID()}`);
          fs.mkdirSync(zipDir_epr, { recursive: true });
          try {
            for (const seg of segments) {
              const rangeDoc = await PDFDocument.create();
              const copied = await rangeDoc.copyPages(pdfDoc_epr, seg.pages);
              copied.forEach((pg) => rangeDoc.addPage(pg));
              const rangeBytes = await rangeDoc.save();
              fs.writeFileSync(path.join(zipDir_epr, `pages_${seg.label}.pdf`), Buffer.from(rangeBytes));
            }
            const zipPath_epr = path.join(UPLOADS_DIR, `tmp_${randomUUID()}.zip`);
            await zipDirectory(zipDir_epr, zipPath_epr);
            const zipBuffer_epr = fs.readFileSync(zipPath_epr);
            fs.unlinkSync(zipPath_epr);
            const outName_epr = params.outputFilename ? String(params.outputFilename) : `${baseName_epr}_ranges.zip`;
            outputFileId = await saveOutputFile(inputFile.userId, zipBuffer_epr, outName_epr, "application/zip");
          } finally {
            fs.rmSync(zipDir_epr, { recursive: true, force: true });
          }
        }
        break;
      }


      case "extract_pages_as_images": {
        // Extract specific pages and convert each to a PNG image; single → PNG, multiple → ZIP
        // Accepts: pages string ("1,3,5-7"), structured ranges array [{from,to}], or defaults to all pages
        const pdfDoc_epi = await PDFDocument.load(inputBuffer);
        const totalPg_epi = pdfDoc_epi.getPageCount();

        const parsePageStr_epi = (str: string): number[] =>
          str.split(/[,\s]+/).flatMap((part) => {
            const range = part.trim().match(/^(\d+)-(\d+)$/);
            if (range) {
              const from = parseInt(range[1], 10);
              const to = parseInt(range[2], 10);
              return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => Math.min(from, to) + i);
            }
            return [parseInt(part.trim(), 10)];
          }).filter((n) => !isNaN(n) && n > 0);

        let requestedPages_epi: number[];
        if (Array.isArray(params.ranges) && params.ranges.length > 0) {
          // Structured [{from,to}] or ["1-3","5-7"] array
          requestedPages_epi = (params.ranges as unknown[]).flatMap((r) => {
            if (typeof r === "object" && r !== null && ("from" in r || "to" in r)) {
              const ro = r as { from?: unknown; to?: unknown };
              const from = Number(ro.from ?? 1);
              const to = Number(ro.to ?? from);
              return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => Math.min(from, to) + i);
            }
            return parsePageStr_epi(String(r));
          }).filter((n) => !isNaN(n) && n > 0);
        } else if (params.pages) {
          const str = typeof params.pages === "string" ? params.pages : Array.isArray(params.pages) ? (params.pages as unknown[]).join(",") : String(params.pages);
          requestedPages_epi = parsePageStr_epi(str);
        } else {
          requestedPages_epi = Array.from({ length: totalPg_epi }, (_, i) => i + 1);
        }
        const baseName_epi = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const dpi = String(params.dpi || 150);

        const imgDir_epi = path.join(UPLOADS_DIR, `tmp_${randomUUID()}`);
        fs.mkdirSync(imgDir_epi, { recursive: true });
        try {
          for (const pg of requestedPages_epi) {
            const result = spawnSync(
              "pdftoppm",
              ["-r", dpi, "-png", "-f", String(pg), "-l", String(pg), inputFile.filePath, path.join(imgDir_epi, "page")],
              { stdio: "pipe", timeout: 120000 }
            );
            if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || `pdftoppm failed on page ${pg}`);
          }

          const pngFiles = fs.readdirSync(imgDir_epi).filter((f) => f.endsWith(".png")).sort();
          if (pngFiles.length === 0) throw new Error("No images were generated");

          if (pngFiles.length === 1) {
            const pngBuf = fs.readFileSync(path.join(imgDir_epi, pngFiles[0]));
            const outName_epi = params.outputFilename
              ? String(params.outputFilename).replace(/\.[^.]+$/, ".png")
              : `${baseName_epi}_page${requestedPages_epi[0]}.png`;
            outputFileId = await saveOutputFile(inputFile.userId, pngBuf, outName_epi, "image/png");
          } else {
            const zipPath_epi = path.join(UPLOADS_DIR, `tmp_${randomUUID()}.zip`);
            await zipDirectory(imgDir_epi, zipPath_epi);
            const zipBuf = fs.readFileSync(zipPath_epi);
            fs.unlinkSync(zipPath_epi);
            const outName_epi = params.outputFilename
              ? String(params.outputFilename).replace(/\.[^.]+$/, ".zip")
              : `${baseName_epi}_pages_images.zip`;
            outputFileId = await saveOutputFile(inputFile.userId, zipBuf, outName_epi, "application/zip");
          }
        } finally {
          fs.rmSync(imgDir_epi, { recursive: true, force: true });
        }
        break;
      }

      case "convert_image": {
        const targetFormat = String(params.format || "jpg").toLowerCase().replace(/^\./, "");
        const mimeMap: Record<string, string> = {
          jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
          gif: "image/gif", webp: "image/webp", bmp: "image/bmp",
          tiff: "image/tiff", tif: "image/tiff",
        };
        const outMime = mimeMap[targetFormat] || `image/${targetFormat}`;
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const outExt = targetFormat === "jpeg" ? "jpg" : targetFormat;
        const outputName = params.outputFilename ? String(params.outputFilename) : `${baseName}.${outExt}`;
        const outputBuffer = withTempFile(`.${outExt}`, (tmp) => {
          const result = spawnSync("magick", [inputFile.filePath, "-quality", "95", tmp], { stdio: "pipe" });
          if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "Image conversion failed");
        });
        outputFileId = await saveOutputFile(inputFile.userId, outputBuffer, outputName, outMime);
        break;
      }

      case "remove_background": {
        // AI-powered background removal using rembg
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const outputName = params.outputFilename ? String(params.outputFilename) : `${baseName}_nobg.png`;
        const outputBuffer = withTempFile(".png", (tmp) => {
          try {
            // Use rembg CLI binary directly
            const rembgBin = "/home/runner/workspace/.pythonlibs/bin/rembg";
            const result = spawnSync(rembgBin, ["i", inputFile.filePath, tmp], {
              encoding: "utf-8",
              timeout: 300000, // 5 min timeout for first model download
              maxBuffer: 50 * 1024 * 1024, // 50MB buffer
            });
            if (result.error) {
              throw result.error;
            }
            if (result.status !== 0) {
              throw new Error(result.stderr?.trim() || "rembg background removal failed");
            }
          } catch (err) {
            throw new Error(err instanceof Error ? err.message : "rembg background removal failed");
          }
        });
        outputFileId = await saveOutputFile(inputFile.userId, outputBuffer, outputName, "image/png");
        break;
      }

      case "grayscale_image": {
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const outExt = path.extname(inputFile.originalName).slice(1) || "jpg";
        const outputName = params.outputFilename ? String(params.outputFilename) : `${baseName}_bw.${outExt}`;
        const mime = inputFile.mimeType || "image/jpeg";
        const outputBuffer = withTempFile(`.${outExt}`, (tmp) => {
          const result = spawnSync("magick", [inputFile.filePath, "-colorspace", "Gray", tmp], { stdio: "pipe" });
          if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "Grayscale conversion failed");
        });
        outputFileId = await saveOutputFile(inputFile.userId, outputBuffer, outputName, mime);
        break;
      }

      case "resize_image": {
        const width = params.width ? String(params.width) : "";
        const height = params.height ? String(params.height) : "";
        const geometry = width && height ? `${width}x${height}` : width ? `${width}` : `x${height}`;
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const outExt = path.extname(inputFile.originalName).slice(1) || "jpg";
        const outputName = params.outputFilename ? String(params.outputFilename) : `${baseName}_resized.${outExt}`;
        const mime = inputFile.mimeType || "image/jpeg";
        const outputBuffer = withTempFile(`.${outExt}`, (tmp) => {
          const result = spawnSync("magick", [inputFile.filePath, "-resize", geometry, tmp], { stdio: "pipe" });
          if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "Resize failed");
        });
        outputFileId = await saveOutputFile(inputFile.userId, outputBuffer, outputName, mime);
        break;
      }

      case "blur_image": {
        const radius = String(params.radius || "0");
        const sigma = String(params.sigma || "5");
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const outExt = path.extname(inputFile.originalName).slice(1) || "jpg";
        const outputName = params.outputFilename ? String(params.outputFilename) : `${baseName}_blurred.${outExt}`;
        const mime = inputFile.mimeType || "image/jpeg";
        const outputBuffer = withTempFile(`.${outExt}`, (tmp) => {
          const result = spawnSync("magick", [inputFile.filePath, "-blur", `${radius}x${sigma}`, tmp], { stdio: "pipe" });
          if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "Blur failed");
        });
        outputFileId = await saveOutputFile(inputFile.userId, outputBuffer, outputName, mime);
        break;
      }

      case "sharpen_image": {
        const sharpSigma = String(params.sigma || "3");
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const outExt = path.extname(inputFile.originalName).slice(1) || "jpg";
        const outputName = params.outputFilename ? String(params.outputFilename) : `${baseName}_sharp.${outExt}`;
        const mime = inputFile.mimeType || "image/jpeg";
        const outputBuffer = withTempFile(`.${outExt}`, (tmp) => {
          const result = spawnSync("magick", [inputFile.filePath, "-unsharp", `0x${sharpSigma}`, tmp], { stdio: "pipe" });
          if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "Sharpen failed");
        });
        outputFileId = await saveOutputFile(inputFile.userId, outputBuffer, outputName, mime);
        break;
      }

      case "flip_image": {
        const direction = String(params.direction || "horizontal");
        const flipArg = direction === "vertical" ? "-flip" : "-flop";
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const outExt = path.extname(inputFile.originalName).slice(1) || "jpg";
        const outputName = params.outputFilename ? String(params.outputFilename) : `${baseName}_flipped.${outExt}`;
        const mime = inputFile.mimeType || "image/jpeg";
        const outputBuffer = withTempFile(`.${outExt}`, (tmp) => {
          const result = spawnSync("magick", [inputFile.filePath, flipArg, tmp], { stdio: "pipe" });
          if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "Flip failed");
        });
        outputFileId = await saveOutputFile(inputFile.userId, outputBuffer, outputName, mime);
        break;
      }

      case "rotate_image": {
        const rotDeg = String(params.degrees || "90");
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const outExt = path.extname(inputFile.originalName).slice(1) || "jpg";
        const outputName = params.outputFilename ? String(params.outputFilename) : `${baseName}_rotated.${outExt}`;
        const mime = inputFile.mimeType || "image/jpeg";
        const outputBuffer = withTempFile(`.${outExt}`, (tmp) => {
          const result = spawnSync("magick", [inputFile.filePath, "-rotate", rotDeg, tmp], { stdio: "pipe" });
          if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "Rotate failed");
        });
        outputFileId = await saveOutputFile(inputFile.userId, outputBuffer, outputName, mime);
        break;
      }

      case "brightness_contrast_image": {
        const brightness = String(params.brightness || "0");
        const contrast = String(params.contrast || "0");
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const outExt = path.extname(inputFile.originalName).slice(1) || "jpg";
        const outputName = params.outputFilename ? String(params.outputFilename) : `${baseName}_adjusted.${outExt}`;
        const mime = inputFile.mimeType || "image/jpeg";
        const outputBuffer = withTempFile(`.${outExt}`, (tmp) => {
          const result = spawnSync("magick", [inputFile.filePath, "-brightness-contrast", `${brightness}x${contrast}`, tmp], { stdio: "pipe" });
          if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "Brightness/contrast adjustment failed");
        });
        outputFileId = await saveOutputFile(inputFile.userId, outputBuffer, outputName, mime);
        break;
      }

      case "crop_image": {
        const cropWidth = String(params.width || "100");
        const cropHeight = String(params.height || "100");
        const offsetX = String(params.x || "0");
        const offsetY = String(params.y || "0");
        const geometry = `${cropWidth}x${cropHeight}+${offsetX}+${offsetY}`;
        const baseName = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const outExt = path.extname(inputFile.originalName).slice(1) || "jpg";
        const outputName = params.outputFilename ? String(params.outputFilename) : `${baseName}_cropped.${outExt}`;
        const mime = inputFile.mimeType || "image/jpeg";
        const outputBuffer = withTempFile(`.${outExt}`, (tmp) => {
          const result = spawnSync("magick", [inputFile.filePath, "-crop", geometry, "+repage", tmp], { stdio: "pipe" });
          if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "Crop failed");
        });
        outputFileId = await saveOutputFile(inputFile.userId, outputBuffer, outputName, mime);
        break;
      }

      case "images_to_pdf": {
        const sharpLib = (await import("sharp")).default;
        const doc = await PDFDocument.create();

        // Normalize EXIF orientation on each image so phone photos don't appear rotated.
        const addImage = async (buf: Buffer, mime: string) => {
          const isPng = mime === "image/png";
          const isJpeg = mime === "image/jpeg" || mime === "image/jpg";
          if (!isPng && !isJpeg) return false;
          const normalized = await sharpLib(buf)
            .rotate() // applies EXIF orientation and strips the tag
            .toFormat(isPng ? "png" : "jpeg")
            .toBuffer();
          const img = isPng
            ? await doc.embedPng(normalized)
            : await doc.embedJpg(normalized);
          const pg = doc.addPage([img.width, img.height]);
          pg.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
          return true;
        };

        const firstOk = await addImage(inputBuffer, inputFile.mimeType);
        if (!firstOk) {
          throw new Error("images_to_pdf requires PNG or JPEG images");
        }

        if (params.additionalFiles && Array.isArray(params.additionalFiles)) {
          for (const fileId of params.additionalFiles) {
            const [additionalFile] = await db.select().from(filesTable).where(eq(filesTable.id, fileId));
            if (!additionalFile) continue;
            const additionalBuffer = fs.readFileSync(additionalFile.filePath);
            await addImage(additionalBuffer, additionalFile.mimeType);
          }
        }

        const merged = await doc.save();
        outputFileId = await saveOutputFile(
          inputFile.userId,
          Buffer.from(merged),
          params.outputFilename ? String(params.outputFilename) : "combined_images.pdf",
          "application/pdf"
        );
        break;
      }

      case "pptx_to_pdf":
      case "docx_to_pdf": {
        const loHome_pp = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
        const loOutDir_pp = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
        fs.mkdirSync(loHome_pp, { recursive: true });
        fs.mkdirSync(loOutDir_pp, { recursive: true });
        try {
          const { outputPath: pdfPath, error } = libreOfficeConvert(inputFile.filePath, "pdf", loHome_pp, loOutDir_pp);
          if (!pdfPath || error) throw new Error(error || "LibreOffice conversion failed");
          const pdfBuf = fs.readFileSync(pdfPath);
          const origStem = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          const outName = params.outputFilename ? String(params.outputFilename) : `${origStem}.pdf`;
          outputFileId = await saveOutputFile(inputFile.userId, pdfBuf, outName, "application/pdf");
        } finally {
          fs.rmSync(loHome_pp, { recursive: true, force: true });
          fs.rmSync(loOutDir_pp, { recursive: true, force: true });
        }
        break;
      }

      case "xlsx_to_pdf": {
        const loHome_xp = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
        const loOutDir_xp = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
        fs.mkdirSync(loHome_xp, { recursive: true });
        fs.mkdirSync(loOutDir_xp, { recursive: true });
        try {
          const { outputPath: pdfPath, error } = libreOfficeConvert(inputFile.filePath, "pdf", loHome_xp, loOutDir_xp);
          if (!pdfPath || error) throw new Error(error || "LibreOffice Excel→PDF conversion failed");
          const pdfBuf = fs.readFileSync(pdfPath);
          const origStem = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          const outName = params.outputFilename ? String(params.outputFilename) : `${origStem}.pdf`;
          outputFileId = await saveOutputFile(inputFile.userId, pdfBuf, outName, "application/pdf");
        } finally {
          fs.rmSync(loHome_xp, { recursive: true, force: true });
          fs.rmSync(loOutDir_xp, { recursive: true, force: true });
        }
        break;
      }

      case "xlsx_to_csv": {
        // Parse the workbook with SheetJS and export each sheet as a separate CSV
        const wb = XLSX.readFile(inputFile.filePath);
        const sheetNames = wb.SheetNames;
        const origStem = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        if (sheetNames.length === 1) {
          // Single sheet: return plain CSV
          const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheetNames[0]]);
          const csvBuf = Buffer.from(csv, "utf-8");
          const outName = params.outputFilename ? String(params.outputFilename) : `${origStem}.csv`;
          outputFileId = await saveOutputFile(inputFile.userId, csvBuf, outName, "text/csv");
        } else {
          // Multiple sheets: ZIP all CSVs, one per sheet
          const zipPath = path.join(UPLOADS_DIR, `tmp_${randomUUID()}.zip`);
          const tmpCsvDir = path.join(UPLOADS_DIR, `tmp_${randomUUID()}`);
          fs.mkdirSync(tmpCsvDir, { recursive: true });
          try {
            for (const sheetName of sheetNames) {
              const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheetName]);
              const safeName = sheetName.replace(/[^a-zA-Z0-9_-]/g, "_");
              fs.writeFileSync(path.join(tmpCsvDir, `${safeName}.csv`), csv, "utf-8");
            }
            await zipDirectory(tmpCsvDir, zipPath);
            const zipBuf = fs.readFileSync(zipPath);
            const outName = params.outputFilename ? String(params.outputFilename) : `${origStem}_sheets.zip`;
            outputFileId = await saveOutputFile(inputFile.userId, zipBuf, outName, "application/zip");
          } finally {
            fs.rmSync(tmpCsvDir, { recursive: true, force: true });
            if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
          }
        }
        break;
      }

      case "docx_to_txt": {
        // Convert DOCX to plain text via LibreOffice
        const loHome_dt = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
        const loOutDir_dt = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
        fs.mkdirSync(loHome_dt, { recursive: true });
        fs.mkdirSync(loOutDir_dt, { recursive: true });
        try {
          const result = spawnSync(
            "soffice",
            ["--headless", "--norestore", "--convert-to", "txt:Text", "--outdir", loOutDir_dt, inputFile.filePath],
            { stdio: "pipe", env: { ...process.env, HOME: loHome_dt }, timeout: 120000 }
          );
          if (result.status !== 0) throw new Error(result.stderr?.toString().trim() || "LibreOffice DOCX→TXT conversion failed");
          const produced = fs.readdirSync(loOutDir_dt).find((f) => f.endsWith(".txt"));
          if (!produced) throw new Error("LibreOffice did not produce a .txt file");
          const txtBuf = fs.readFileSync(path.join(loOutDir_dt, produced));
          const origStem = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          const outName = params.outputFilename ? String(params.outputFilename) : `${origStem}.txt`;
          outputFileId = await saveOutputFile(inputFile.userId, txtBuf, outName, "text/plain");
        } finally {
          fs.rmSync(loHome_dt, { recursive: true, force: true });
          fs.rmSync(loOutDir_dt, { recursive: true, force: true });
        }
        break;
      }

      case "pdf_to_docx": {
        // Alias: same as pdf_to_word
        const loHome_pd = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
        const loOutDir_pd = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
        fs.mkdirSync(loHome_pd, { recursive: true });
        fs.mkdirSync(loOutDir_pd, { recursive: true });
        try {
          const { outputPath: docxPath, error } = libreOfficeConvert(inputFile.filePath, "docx", loHome_pd, loOutDir_pd);
          if (!docxPath || error) throw new Error(error || "LibreOffice PDF→DOCX conversion failed");
          const docxBuf = fs.readFileSync(docxPath);
          const origStem = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          const outName = params.outputFilename ? String(params.outputFilename) : `${origStem}.docx`;
          outputFileId = await saveOutputFile(inputFile.userId, docxBuf, outName, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        } finally {
          fs.rmSync(loHome_pd, { recursive: true, force: true });
          fs.rmSync(loOutDir_pd, { recursive: true, force: true });
        }
        break;
      }

      case "pptx_to_png": {
        // Convert each slide to PNG via LibreOffice, then ZIP if multiple
        const loHome_pn = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
        const loOutDir_pn = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
        fs.mkdirSync(loHome_pn, { recursive: true });
        fs.mkdirSync(loOutDir_pn, { recursive: true });
        try {
          const loResult = spawnSync(
            "soffice",
            ["--headless", "--norestore", "--convert-to", "png", "--outdir", loOutDir_pn, inputFile.filePath],
            { stdio: "pipe", env: { ...process.env, HOME: loHome_pn }, timeout: 120000 }
          );
          if (loResult.status !== 0) throw new Error(loResult.stderr?.toString().trim() || "LibreOffice PPTX→PNG conversion failed");
          const pngFiles = fs.readdirSync(loOutDir_pn).filter((f) => f.endsWith(".png")).sort();
          if (pngFiles.length === 0) throw new Error("No PNG slides produced");
          const origStem = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          if (pngFiles.length === 1) {
            const pngBuf = fs.readFileSync(path.join(loOutDir_pn, pngFiles[0]));
            const outName = params.outputFilename ? String(params.outputFilename) : `${origStem}_slide1.png`;
            outputFileId = await saveOutputFile(inputFile.userId, pngBuf, outName, "image/png");
          } else {
            const zipPath = path.join(UPLOADS_DIR, `tmp_${randomUUID()}.zip`);
            await zipDirectory(loOutDir_pn, zipPath);
            const zipBuf = fs.readFileSync(zipPath);
            fs.unlinkSync(zipPath);
            const outName = params.outputFilename ? String(params.outputFilename) : `${origStem}_slides.zip`;
            outputFileId = await saveOutputFile(inputFile.userId, zipBuf, outName, "application/zip");
          }
        } finally {
          fs.rmSync(loHome_pn, { recursive: true, force: true });
          fs.rmSync(loOutDir_pn, { recursive: true, force: true });
        }
        break;
      }

      case "pdf_to_png": {
        // PDF pages → PNG images (alias for pdf_to_jpg but always PNG output)
        const baseName_png = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        const parsePageList_png = (raw: unknown): number[] => {
          if (!raw) return [];
          const str = typeof raw === "string" ? raw : Array.isArray(raw) ? (raw as unknown[]).join(",") : String(raw);
          return str.split(/[,\s]+/).flatMap((part) => {
            const range = part.match(/^(\d+)-(\d+)$/);
            if (range) {
              const from = parseInt(range[1], 10);
              const to = parseInt(range[2], 10);
              return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => Math.min(from, to) + i);
            }
            return [parseInt(part.trim(), 10)];
          }).filter((n) => !isNaN(n) && n > 0);
        };
        const requestedPages_png = parsePageList_png(params.pages);
        const tmpDir_png = withTempDir((dir) => {
          if (requestedPages_png.length > 0) {
            for (const pg of requestedPages_png) {
              const r = spawnSync("pdftoppm", ["-r", "150", "-png", "-f", String(pg), "-l", String(pg), inputFile.filePath, path.join(dir, "page")], { stdio: "pipe" });
              if (r.status !== 0) throw new Error(r.stderr?.toString().trim() || `pdftoppm failed on page ${pg}`);
            }
          } else {
            const r = spawnSync("pdftoppm", ["-r", "150", "-png", inputFile.filePath, path.join(dir, "page")], { stdio: "pipe" });
            if (r.status !== 0) throw new Error(r.stderr?.toString().trim() || "pdftoppm failed");
          }
        });
        try {
          const pngFiles_p = fs.readdirSync(tmpDir_png).filter((f) => f.endsWith(".png")).sort();
          if (pngFiles_p.length === 1) {
            const buf = fs.readFileSync(path.join(tmpDir_png, pngFiles_p[0]));
            const outName = params.outputFilename ? String(params.outputFilename).replace(/\.[^.]+$/, "") + ".png" : `${baseName_png}_page.png`;
            outputFileId = await saveOutputFile(inputFile.userId, buf, outName, "image/png");
          } else {
            const zipPath_p = path.join(UPLOADS_DIR, `tmp_${randomUUID()}.zip`);
            await zipDirectory(tmpDir_png, zipPath_p);
            const zipBuf = fs.readFileSync(zipPath_p);
            fs.unlinkSync(zipPath_p);
            const outName = params.outputFilename ? String(params.outputFilename).replace(/\.[^.]+$/, "") + ".zip" : `${baseName_png}_pages.zip`;
            outputFileId = await saveOutputFile(inputFile.userId, zipBuf, outName, "application/zip");
          }
        } finally {
          fs.rmSync(tmpDir_png, { recursive: true, force: true });
        }
        break;
      }

      case "merge_pptx": {
        // Convert primary PPTX to PDF, then merge additional PPTXs → output merged PDF
        const loHome_mp = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
        const loOutDir_mp = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
        fs.mkdirSync(loHome_mp, { recursive: true });
        fs.mkdirSync(loOutDir_mp, { recursive: true });
        try {
          const { outputPath: pdfPath1, error: err1 } = libreOfficeConvert(inputFile.filePath, "pdf", loHome_mp, loOutDir_mp);
          if (!pdfPath1 || err1) throw new Error(err1 || "Failed to convert primary PPTX to PDF");
          const mergedDoc = await PDFDocument.load(fs.readFileSync(pdfPath1));
          if (params.additionalFiles && Array.isArray(params.additionalFiles)) {
            for (const fileId of params.additionalFiles) {
              const [addFile] = await db.select().from(filesTable).where(eq(filesTable.id, fileId));
              if (addFile) {
                const loHome_mp2 = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
                const loOutDir_mp2 = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
                fs.mkdirSync(loHome_mp2, { recursive: true });
                fs.mkdirSync(loOutDir_mp2, { recursive: true });
                try {
                  const { outputPath: pdfPath2, error: err2 } = libreOfficeConvert(addFile.filePath, "pdf", loHome_mp2, loOutDir_mp2);
                  if (pdfPath2 && !err2) {
                    const addDoc = await PDFDocument.load(fs.readFileSync(pdfPath2));
                    const copiedPages = await mergedDoc.copyPages(addDoc, addDoc.getPageIndices());
                    copiedPages.forEach((page) => mergedDoc.addPage(page));
                  }
                } finally {
                  fs.rmSync(loHome_mp2, { recursive: true, force: true });
                  fs.rmSync(loOutDir_mp2, { recursive: true, force: true });
                }
              }
            }
          }
          const merged = await mergedDoc.save();
          const origStem_mp = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          const outName_mp = params.outputFilename ? String(params.outputFilename) : `merged_${origStem_mp}.pdf`;
          outputFileId = await saveOutputFile(inputFile.userId, Buffer.from(merged), outName_mp, "application/pdf");
        } finally {
          fs.rmSync(loHome_mp, { recursive: true, force: true });
          fs.rmSync(loOutDir_mp, { recursive: true, force: true });
        }
        break;
      }

      case "pptx_extract_slides": {
        // Use python-pptx to extract specified slides and output as PPTX
        const tmpDir_es = path.join(UPLOADS_DIR, `pptx_es_${randomUUID()}`);
        fs.mkdirSync(tmpDir_es, { recursive: true });
        try {
          const rawSlides_es = String(params.slides ?? params.pages ?? "1");
          const outPptx_es = path.join(tmpDir_es, "output.pptx");
          const pyScript_es = `
import sys
from pptx import Presentation
prs = Presentation(sys.argv[1])
total = len(prs.slides)
nums = []
for part in sys.argv[3].split(','):
    part = part.strip()
    if '-' in part:
        a,b = part.split('-',1)
        nums.extend(range(int(a),int(b)+1))
    elif part:
        nums.append(int(part))
keep = set(n for n in nums if 1<=n<=total)
if not keep:
    raise SystemExit("No valid slide numbers")
xml_slides = prs.slides._sldIdLst
all_ids = list(xml_slides)
for i,sld_id in enumerate(all_ids):
    if (i+1) not in keep:
        xml_slides.remove(sld_id)
prs.save(sys.argv[2])
`.trim();
          const pyFile_es = path.join(tmpDir_es, "extract.py");
          fs.writeFileSync(pyFile_es, pyScript_es);
          const pyResult_es = spawnSync("python3", [pyFile_es, inputFile.filePath, outPptx_es, rawSlides_es], { encoding: "utf8" });
          if (pyResult_es.status !== 0) throw new Error(pyResult_es.stderr || "python-pptx extraction failed");
          const pptxBuf_es = fs.readFileSync(outPptx_es);
          const origStem_es = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          let outName_es = params.outputFilename ? String(params.outputFilename) : `${origStem_es}_slides.pptx`;
          if (!outName_es.toLowerCase().endsWith(".pptx")) {
            outName_es = outName_es.replace(/\.[^.]+$/, "") + ".pptx";
          }
          outputFileId = await saveOutputFile(inputFile.userId, pptxBuf_es, outName_es, "application/vnd.openxmlformats-officedocument.presentationml.presentation");
        } finally {
          fs.rmSync(tmpDir_es, { recursive: true, force: true });
        }
        break;
      }

      case "pptx_delete_slides": {
        // Use python-pptx to delete specified slides and output as PPTX
        const tmpDir_del = path.join(UPLOADS_DIR, `pptx_del_${randomUUID()}`);
        fs.mkdirSync(tmpDir_del, { recursive: true });
        try {
          const rawSlides_del = String(params.slides ?? params.pages ?? "");
          const outPptx_del = path.join(tmpDir_del, "output.pptx");
          const pyScript_del = `
import sys
from pptx import Presentation
prs = Presentation(sys.argv[1])
total = len(prs.slides)
to_delete = set()
for part in sys.argv[3].split(','):
    part = part.strip()
    if '-' in part:
        a,b = part.split('-',1)
        to_delete.update(range(int(a),int(b)+1))
    elif part:
        to_delete.add(int(part))
to_delete = set(n for n in to_delete if 1<=n<=total)
if len(to_delete) >= total:
    raise SystemExit("Cannot delete all slides")
xml_slides = prs.slides._sldIdLst
all_ids = list(xml_slides)
for i,sld_id in reversed(list(enumerate(all_ids))):
    if (i+1) in to_delete:
        xml_slides.remove(sld_id)
prs.save(sys.argv[2])
`.trim();
          const pyFile_del = path.join(tmpDir_del, "delete.py");
          fs.writeFileSync(pyFile_del, pyScript_del);
          const pyResult_del = spawnSync("python3", [pyFile_del, inputFile.filePath, outPptx_del, rawSlides_del], { encoding: "utf8" });
          if (pyResult_del.status !== 0) throw new Error(pyResult_del.stderr || "python-pptx deletion failed");
          const pptxBuf_del = fs.readFileSync(outPptx_del);
          const origStem_del = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          let outName_del = params.outputFilename ? String(params.outputFilename) : `${origStem_del}_edited.pptx`;
          if (!outName_del.toLowerCase().endsWith(".pptx")) {
            outName_del = outName_del.replace(/\.[^.]+$/, "") + ".pptx";
          }
          outputFileId = await saveOutputFile(inputFile.userId, pptxBuf_del, outName_del, "application/vnd.openxmlformats-officedocument.presentationml.presentation");
        } finally {
          fs.rmSync(tmpDir_del, { recursive: true, force: true });
        }
        break;
      }

      case "pptx_to_docx": {
        // Convert PPTX to Word DOCX via LibreOffice
        const loHome_pd2 = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
        const loOutDir_pd2 = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
        fs.mkdirSync(loHome_pd2, { recursive: true });
        fs.mkdirSync(loOutDir_pd2, { recursive: true });
        try {
          const { outputPath: docxPath_pd2, error: err_pd2 } = libreOfficeConvert(inputFile.filePath, "docx", loHome_pd2, loOutDir_pd2);
          if (!docxPath_pd2 || err_pd2) throw new Error(err_pd2 || "LibreOffice PPTX→DOCX conversion failed");
          const docxBuf_pd2 = fs.readFileSync(docxPath_pd2);
          const origStem_pd2 = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          const outName_pd2 = params.outputFilename ? String(params.outputFilename) : `${origStem_pd2}.docx`;
          outputFileId = await saveOutputFile(inputFile.userId, docxBuf_pd2, outName_pd2, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        } finally {
          fs.rmSync(loHome_pd2, { recursive: true, force: true });
          fs.rmSync(loOutDir_pd2, { recursive: true, force: true });
        }
        break;
      }

      case "pptx_to_jpg": {
        // Convert PPTX slides to JPG via LibreOffice; supports optional slides param
        const loHome_pj = path.join(UPLOADS_DIR, `lo_home_${randomUUID()}`);
        const loOutDir_pj = path.join(UPLOADS_DIR, `lo_out_${randomUUID()}`);
        fs.mkdirSync(loHome_pj, { recursive: true });
        fs.mkdirSync(loOutDir_pj, { recursive: true });
        try {
          const loResult_pj = spawnSync(
            "soffice",
            ["--headless", "--norestore", "--convert-to", "jpg", "--outdir", loOutDir_pj, inputFile.filePath],
            { stdio: "pipe", env: { ...process.env, HOME: loHome_pj }, timeout: 120000 }
          );
          if (loResult_pj.status !== 0) throw new Error(loResult_pj.stderr?.toString().trim() || "LibreOffice PPTX→JPG conversion failed");
          const parseSlideList_pj = (raw: unknown): number[] | null => {
            if (!raw) return null;
            const str = typeof raw === "string" ? raw : String(raw);
            const nums = str.split(/[,;\s]+/).flatMap((part) => {
              const range = part.match(/^(\d+)-(\d+)$/);
              if (range) {
                const from = parseInt(range[1], 10);
                const to = parseInt(range[2], 10);
                return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => Math.min(from, to) + i);
              }
              return [parseInt(part.trim(), 10)];
            }).filter((n) => !isNaN(n) && n >= 1);
            return nums.length > 0 ? nums : null;
          };
          let jpgFiles_pj = fs.readdirSync(loOutDir_pj).filter((f) => f.toLowerCase().endsWith(".jpg") || f.toLowerCase().endsWith(".jpeg")).sort();
          const requestedSlides_pj = parseSlideList_pj(params.slides);
          if (requestedSlides_pj) {
            jpgFiles_pj = jpgFiles_pj.filter((_, i) => requestedSlides_pj.includes(i + 1));
          }
          if (jpgFiles_pj.length === 0) throw new Error("No JPG slides produced");
          const origStem_pj = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
          if (jpgFiles_pj.length === 1) {
            const jpgBuf = fs.readFileSync(path.join(loOutDir_pj, jpgFiles_pj[0]));
            const outName_pj = params.outputFilename ? String(params.outputFilename) : `${origStem_pj}_slide.jpg`;
            outputFileId = await saveOutputFile(inputFile.userId, jpgBuf, outName_pj, "image/jpeg");
          } else {
            const zipPath_pj = path.join(UPLOADS_DIR, `tmp_${randomUUID()}.zip`);
            const tmpJpgDir = path.join(UPLOADS_DIR, `tmp_${randomUUID()}`);
            fs.mkdirSync(tmpJpgDir, { recursive: true });
            try {
              for (const f of jpgFiles_pj) fs.copyFileSync(path.join(loOutDir_pj, f), path.join(tmpJpgDir, f));
              await zipDirectory(tmpJpgDir, zipPath_pj);
              const zipBuf_pj = fs.readFileSync(zipPath_pj);
              const outName_pj = params.outputFilename ? String(params.outputFilename) : `${origStem_pj}_slides.zip`;
              outputFileId = await saveOutputFile(inputFile.userId, zipBuf_pj, outName_pj, "application/zip");
            } finally {
              fs.rmSync(tmpJpgDir, { recursive: true, force: true });
              if (fs.existsSync(zipPath_pj)) fs.unlinkSync(zipPath_pj);
            }
          }
        } finally {
          fs.rmSync(loHome_pj, { recursive: true, force: true });
          fs.rmSync(loOutDir_pj, { recursive: true, force: true });
        }
        break;
      }

      case "blank_pdf_form": {
        // Blank filled-in values from a form/invoice PDF, keeping labels and structure.
        // Strategy 1 (digital PDF): pdftotext -bbox → AI text classification → pdf-lib white rectangles
        // Strategy 2 (scanned PDF fallback): pdftoppm → GPT Vision → sharp white-out → rebuild PDF
        const baseName_blank = path.basename(inputFile.originalName, path.extname(inputFile.originalName));
        let blankedBuffer: Buffer | null = null;

        // ── Strategy 1: Text-based extraction (digital PDFs) ─────────────────────
        const bboxPath = path.join(UPLOADS_DIR, `tmp_${randomUUID()}.html`);
        let usedTextStrategy = false;
        try {
          const ptResult = spawnSync(
            "pdftotext", ["-bbox", inputFile.filePath, bboxPath],
            { stdio: "pipe", timeout: 60000 }
          );
          if (ptResult.status === 0 && fs.existsSync(bboxPath)) {
            const bboxHtml = fs.readFileSync(bboxPath, "utf8");

            // Parse page dimensions
            const pageInfos: Array<{ width: number; height: number }> = [];
            const pageDimRx = /<page width="([\d.]+)" height="([\d.]+)"/g;
            let pdm: RegExpExecArray | null;
            while ((pdm = pageDimRx.exec(bboxHtml)) !== null) {
              pageInfos.push({ width: parseFloat(pdm[1]), height: parseFloat(pdm[2]) });
            }

            // Parse words with bounding boxes per page
            interface WordBox {
              text: string; page: number;
              xMin: number; yMin: number; xMax: number; yMax: number;
              pageHeight: number;
            }
            const wordsList: WordBox[] = [];
            const pageBlockRx = /<page width="[\d.]+" height="[\d.]+">([\s\S]*?)<\/page>/g;
            let pageIdx = 0;
            let pb: RegExpExecArray | null;
            while ((pb = pageBlockRx.exec(bboxHtml)) !== null) {
              const pi = pageInfos[pageIdx] || { width: 612, height: 792 };
              const wordRx = /<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g;
              let wm: RegExpExecArray | null;
              while ((wm = wordRx.exec(pb[1])) !== null) {
                const text = wm[5].trim();
                if (text) {
                  wordsList.push({
                    text, page: pageIdx,
                    xMin: parseFloat(wm[1]), yMin: parseFloat(wm[2]),
                    xMax: parseFloat(wm[3]), yMax: parseFloat(wm[4]),
                    pageHeight: pi.height,
                  });
                }
              }
              pageIdx++;
            }

            if (wordsList.length >= 30) {
              // Group words into logical text lines (within 4pt vertical proximity, same page)
              interface TextLine {
                page: number; text: string;
                xMin: number; yMin: number; xMax: number; yMax: number;
                pageHeight: number;
              }
              const lines: TextLine[] = [];
              for (const w of wordsList) {
                const existing = lines.find(
                  (l) => l.page === w.page && Math.abs(l.yMin - w.yMin) < 4
                );
                if (existing) {
                  existing.text += " " + w.text;
                  existing.xMin = Math.min(existing.xMin, w.xMin);
                  existing.xMax = Math.max(existing.xMax, w.xMax);
                  existing.yMin = Math.min(existing.yMin, w.yMin);
                  existing.yMax = Math.max(existing.yMax, w.yMax);
                } else {
                  lines.push({
                    page: w.page, text: w.text,
                    xMin: w.xMin, yMin: w.yMin, xMax: w.xMax, yMax: w.yMax,
                    pageHeight: w.pageHeight,
                  });
                }
              }

              // Ask AI to classify each line as "value" (remove) or "label" (keep)
              const blocksForAI = lines.map((l, i) => ({
                idx: i, page: l.page + 1, y: Math.round(l.yMin),
                text: l.text.slice(0, 300),
              }));

              const classPrompt = `You analyze a form/document/invoice PDF. Text lines are extracted with their positions.
Classify each line as "value" (filled-in user data to REMOVE) or "label" (structural fixed text to KEEP).

REMOVE (value) examples: personal names, email addresses, LinkedIn/GitHub/website URLs, phone numbers, UUIDs/codes/IDs, filled-in dates, currency amounts, typed answers to questions, selected options, personal descriptions, submitted text, free-text responses.

KEEP (label) examples: field names/labels ("Name:", "Email:", "GitHub profile link", "How long have you used X?", "Address:"), headings, section titles, instructions, company names, navigation links, footer text, structural text, empty placeholders.

KEY RULE: If a line IS a QUESTION or FIELD NAME → KEEP it. If it is the ANSWER or USER INPUT to that question → REMOVE it.

Lines:
${JSON.stringify(blocksForAI)}

Return ONLY valid JSON: {"values": [0, 3, 7, ...]} — array of idx numbers to remove.`;

              const aiCl = createAIClient();
              const classResp = await aiCl.chat.completions.create({
                model: process.env.AZURE_OPENAI_DEPLOYMENT_NAME || "gpt-4o",
                messages: [{ role: "user", content: classPrompt }],
                response_format: { type: "json_object" },
                temperature: 0,
              });

              let valueIndices = new Set<number>();
              try {
                const parsed = JSON.parse(classResp.choices[0]?.message?.content || "{}");
                if (Array.isArray(parsed.values)) {
                  valueIndices = new Set(parsed.values.map(Number));
                }
              } catch { /* keep empty set on parse failure */ }

              // Draw white rectangles over value lines in pdf-lib
              const pdfDoc_blank = await PDFDocument.load(inputBuffer);
              const pdfPages_blank = pdfDoc_blank.getPages();
              const padding = 2;
              for (const [li, line] of lines.entries()) {
                if (!valueIndices.has(li)) continue;
                const page = pdfPages_blank[line.page];
                if (!page) continue;
                const { height: pH } = page.getSize();
                // pdftotext: top-left origin. pdf-lib: bottom-left origin.
                page.drawRectangle({
                  x: line.xMin - padding,
                  y: pH - line.yMax - padding,
                  width: line.xMax - line.xMin + padding * 2,
                  height: line.yMax - line.yMin + padding * 2,
                  color: rgb(1, 1, 1),
                  opacity: 1,
                });
              }
              blankedBuffer = Buffer.from(await pdfDoc_blank.save());
              usedTextStrategy = true;
            }
          }
        } finally {
          if (fs.existsSync(bboxPath)) fs.unlinkSync(bboxPath);
        }

        // ── Strategy 2: Vision-based (scanned PDF or low text content) ───────────
        if (!usedTextStrategy) {
          const sharp = (await import("sharp")).default;
          const tmpImgDir_blank = path.join(UPLOADS_DIR, `tmp_${randomUUID()}`);
          fs.mkdirSync(tmpImgDir_blank, { recursive: true });
          try {
            spawnSync(
              "pdftoppm",
              ["-r", "150", "-png", inputFile.filePath, path.join(tmpImgDir_blank, "page")],
              { stdio: "pipe", timeout: 120000 }
            );
            const imgFiles = fs.readdirSync(tmpImgDir_blank)
              .filter((f) => /\.png$/i.test(f)).sort();

            const processedImgs: Buffer[] = [];
            const aiCl = createAIClient();

            for (const imgFile of imgFiles) {
              const imgBuf = fs.readFileSync(path.join(tmpImgDir_blank, imgFile));
              const b64 = imgBuf.toString("base64");

              const vResp = await aiCl.chat.completions.create({
                model: process.env.AZURE_OPENAI_DEPLOYMENT_NAME || "gpt-4o",
                messages: [{
                  role: "user",
                  content: [
                    {
                      type: "text",
                      text: `This is a page from a form/invoice/document PDF. Identify all filled-in values to BLANK OUT to create a reusable blank template.
BLANK OUT: filled names, typed input text, written answers, filled/checked checkboxes or circles, URLs, phone numbers, IDs, dates, amounts, any variable or personal data.
KEEP: empty form field boxes/lines, field labels, headings, instructions, blank signature lines, empty checkboxes, all structural elements.
Return ONLY valid JSON: {"regions": [{"x": 0.1, "y": 0.2, "width": 0.3, "height": 0.02}]}
Coordinates are fractions 0.0–1.0 of image dimensions. Top-left is (0,0).`,
                    },
                    { type: "image_url", image_url: { url: `data:image/png;base64,${b64}`, detail: "high" } },
                  ],
                }],
                response_format: { type: "json_object" },
                temperature: 0,
              });

              let regions: Array<{ x: number; y: number; width: number; height: number }> = [];
              try {
                const vj = JSON.parse(vResp.choices[0]?.message?.content || "{}");
                if (Array.isArray(vj.regions)) regions = vj.regions;
              } catch { /* no regions */ }

              const meta = await sharp(imgBuf).metadata();
              const iw = meta.width || 800;
              const ih = meta.height || 1100;
              const composites: Array<{ input: Buffer; left: number; top: number }> = [];

              for (const r of regions) {
                const rx = Math.max(0, Math.round(r.x * iw));
                const ry = Math.max(0, Math.round(r.y * ih));
                const rw = Math.max(1, Math.min(Math.round(r.width * iw), iw - rx));
                const rh = Math.max(1, Math.min(Math.round(r.height * ih), ih - ry));
                const whiteRect = await sharp({
                  create: { width: rw, height: rh, channels: 3, background: { r: 255, g: 255, b: 255 } },
                }).png().toBuffer();
                composites.push({ input: whiteRect, left: rx, top: ry });
              }

              const processed = composites.length > 0
                ? await sharp(imgBuf).composite(composites).png().toBuffer()
                : imgBuf;
              processedImgs.push(processed);
            }

            if (processedImgs.length > 0) {
              const outPdf = await PDFDocument.create();
              for (const imgBuf of processedImgs) {
                const pngImg = await outPdf.embedPng(imgBuf);
                const { width: iw, height: ih } = pngImg.scale(1);
                const pg = outPdf.addPage([iw, ih]);
                pg.drawImage(pngImg, { x: 0, y: 0, width: iw, height: ih });
              }
              blankedBuffer = Buffer.from(await outPdf.save());
            }
          } finally {
            fs.rmSync(tmpImgDir_blank, { recursive: true, force: true });
          }
        }

        if (!blankedBuffer) {
          throw new Error("تعذّر تفريغ النموذج — لم يُنتج الملف أي محتوى قابل للمعالجة.");
        }

        const outName_blank = params.outputFilename
          ? String(params.outputFilename)
          : `${baseName_blank}_فارغ.pdf`;
        outputFileId = await saveOutputFile(inputFile.userId, blankedBuffer, outName_blank, "application/pdf");
        break;
      }

      default: {
        const passthrough = await pdfDoc_passthrough(inputBuffer);
        outputFileId = await saveOutputFile(
          inputFile.userId,
          passthrough,
          params.outputFilename ? String(params.outputFilename) : `processed_${inputFile.originalName}`,
          "application/pdf"
        );
        break;
      }
    }

    // Auto-link output file as a version of the input for single-file transformations.
    // Also record which tool produced this version so the UI can show provenance.
    const VERSIONED_TOOLS = new Set([
      "compress_pdf", "protect_pdf", "unlock_pdf", "rotate_pdf",
      "delete_pages", "watermark_pdf", "number_pages", "ocr_pdf",
      "split_pdf", "extract_pages", "extract_page_ranges",
      "highlight_text", "highlight_text_docx", "redact_pdf",
      "pdf_to_word", "pdf_to_docx", "pdf_to_jpg",
      "word_to_pdf", "docx_to_pdf", "pptx_to_pdf", "xlsx_to_pdf",
    ]);
    const TOOL_VERSION_LABELS: Record<string, string> = {
      compress_pdf: "Compressed",
      protect_pdf: "Protected",
      unlock_pdf: "Unlocked",
      rotate_pdf: "Rotated",
      delete_pages: "Pages Deleted",
      watermark_pdf: "Watermarked",
      number_pages: "Page Numbers Added",
      ocr_pdf: "OCR Applied",
      split_pdf: "Split",
      extract_pages: "Pages Extracted",
      extract_page_ranges: "Pages Extracted",
      highlight_text: "Highlighted",
      highlight_text_docx: "Highlighted",
      redact_pdf: "Redacted",
      pdf_to_word: "Converted to Word",
      pdf_to_docx: "Converted to DOCX",
      pdf_to_jpg: "Converted to JPG",
      word_to_pdf: "Converted from Word",
      docx_to_pdf: "Converted from DOCX",
      pptx_to_pdf: "Converted from PPTX",
      xlsx_to_pdf: "Converted from XLSX",
    };
    if (outputFileId && VERSIONED_TOOLS.has(toolId)) {
      const toolLabel = TOOL_VERSION_LABELS[toolId] ?? toolId;
      const dateLabel = new Date().toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
      await db.update(filesTable)
        .set({ parentFileId: inputFile.id, versionLabel: `${toolLabel} · ${dateLabel}` })
        .where(eq(filesTable.id, outputFileId));
    }

    await db.update(jobsTable).set({
      status: "completed",
      outputFileId,
    }).where(eq(jobsTable.id, jobId));

  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    await db.update(jobsTable).set({
      status: "failed",
      errorMessage,
    }).where(eq(jobsTable.id, jobId));
  } finally {
    release();
  }
}

async function pdfDoc_passthrough(buffer: Buffer): Promise<Buffer> {
  const pdfDoc = await PDFDocument.load(buffer);
  const saved = await pdfDoc.save();
  return Buffer.from(saved);
}

// ── Full-text extraction for search indexing ──────────────────────────────
// Returns plain text for a file (PDF / DOCX / PPTX / XLSX / TXT / images via OCR).
// Returns null for unsupported types. Caps result to ~500 KB of text.
const TEXT_CAP_BYTES = 500_000;

export async function extractFileText(filePath: string, mimeType: string): Promise<string | null> {
  if (!fs.existsSync(filePath)) return null;
  const mt = mimeType.toLowerCase();

  // Plain text
  if (mt.startsWith("text/") || mt === "application/json") {
    try {
      const buf = fs.readFileSync(filePath);
      const text = buf.subarray(0, TEXT_CAP_BYTES).toString("utf8");
      return text.trim() || null;
    } catch { return null; }
  }

  // PDF: pdftotext (fast for digital), fall back to OCR for scans
  if (mt === "application/pdf") {
    const tmpTxt = path.join(UPLOADS_DIR, `idx_${randomUUID()}.txt`);
    try {
      const r = spawnSync("pdftotext", ["-layout", "-enc", "UTF-8", filePath, tmpTxt], { stdio: "pipe", timeout: 45000 });
      if (r.status === 0 && fs.existsSync(tmpTxt)) {
        const text = fs.readFileSync(tmpTxt, "utf8").trim();
        if (text.length > 80) return text.slice(0, TEXT_CAP_BYTES);
      }
    } catch { /* fall through */ }
    finally { if (fs.existsSync(tmpTxt)) try { fs.unlinkSync(tmpTxt); } catch { /* */ } }

    // OCR fallback for scanned PDFs (first 8 pages only — keep cost bounded)
    const tmpImgDir = path.join(UPLOADS_DIR, `idx_${randomUUID()}`);
    fs.mkdirSync(tmpImgDir, { recursive: true });
    try {
      spawnSync("pdftoppm", ["-r", "200", "-png", "-l", "8", filePath, path.join(tmpImgDir, "page")], { stdio: "pipe", timeout: 120000 });
      const imgs = fs.readdirSync(tmpImgDir).filter((f) => /\.png$/i.test(f)).sort();
      const parts: string[] = [];
      for (const img of imgs) {
        const out = path.join(UPLOADS_DIR, `idx_${randomUUID()}`);
        try {
          const r = spawnSync("tesseract", [path.join(tmpImgDir, img), out, "-l", "eng+ara", "--oem", "3", "--psm", "3"], { stdio: "pipe", timeout: 60000 });
          const tf = `${out}.txt`;
          if (r.status === 0 && fs.existsSync(tf)) {
            parts.push(fs.readFileSync(tf, "utf8").trim());
            fs.unlinkSync(tf);
          }
        } catch { /* skip page */ }
      }
      // Join with form-feed (\f) so downstream search can identify page boundaries
      // — same separator pdftotext uses for digital PDFs.
      const joined = parts.join("\f").trim();
      return joined ? joined.slice(0, TEXT_CAP_BYTES) : null;
    } catch { return null; }
    finally { fs.rmSync(tmpImgDir, { recursive: true, force: true }); }
  }

  // DOCX / PPTX / XLSX / DOC / PPT / XLS → LibreOffice → txt
  const officeMatch = /(officedocument|msword|ms-excel|ms-powerpoint|wordprocessing|presentation|spreadsheet)/.test(mt);
  if (officeMatch) {
    const loHome = path.join(UPLOADS_DIR, `idx_home_${randomUUID()}`);
    const loOut = path.join(UPLOADS_DIR, `idx_out_${randomUUID()}`);
    fs.mkdirSync(loHome, { recursive: true });
    fs.mkdirSync(loOut, { recursive: true });
    try {
      const conv = libreOfficeConvert(filePath, "txt", loHome, loOut);
      if (conv.outputPath && fs.existsSync(conv.outputPath)) {
        const text = fs.readFileSync(conv.outputPath, "utf8").trim();
        return text ? text.slice(0, TEXT_CAP_BYTES) : null;
      }
      return null;
    } catch { return null; }
    finally {
      fs.rmSync(loHome, { recursive: true, force: true });
      fs.rmSync(loOut, { recursive: true, force: true });
    }
  }

  // Images → OCR
  if (mt.startsWith("image/")) {
    const out = path.join(UPLOADS_DIR, `idx_${randomUUID()}`);
    try {
      const r = spawnSync("tesseract", [filePath, out, "-l", "eng+ara", "--oem", "3", "--psm", "3"], { stdio: "pipe", timeout: 60000 });
      const tf = `${out}.txt`;
      if (r.status === 0 && fs.existsSync(tf)) {
        const text = fs.readFileSync(tf, "utf8").trim();
        fs.unlinkSync(tf);
        return text ? text.slice(0, TEXT_CAP_BYTES) : null;
      }
      return null;
    } catch { return null; }
  }

  return null;
}

// Kick off background indexing for a file. Updates `extracted_text` and `indexing_status`.
// Non-blocking; errors are swallowed but recorded as `failed`.
//
// Concurrency control: extractFileText() uses spawnSync + sync FS calls for
// pdftotext/tesseract/LibreOffice. Running many of these in parallel would
// pin the event loop and starve API request handlers, so we bound to
// INDEX_CONCURRENCY at a time via a tiny FIFO queue. Excess work is queued
// (not dropped) so /files/reindex can safely fan out an entire backlog.
const _indexingInFlight = new Set<number>();
const _indexQueue: Array<() => void> = [];
let _indexActive = 0;
const INDEX_CONCURRENCY = Math.max(
  1,
  parseInt(process.env["FILE_INDEX_CONCURRENCY"] ?? "2", 10) || 2,
);

function _drainIndexQueue(): void {
  while (_indexActive < INDEX_CONCURRENCY && _indexQueue.length > 0) {
    const job = _indexQueue.shift()!;
    _indexActive++;
    job();
  }
}

export function indexFileAsync(fileId: number, filePath: string, mimeType: string): void {
  if (_indexingInFlight.has(fileId)) return;
  _indexingInFlight.add(fileId);

  const run = (): void => {
    // Defer to the next tick so spawnSync inside extractFileText cannot
    // block the current request's response.
    setImmediate(() => {
      void (async () => {
        try {
          const text = await extractFileText(filePath, mimeType);
          if (text === null) {
            await db.update(filesTable).set({
              extractedText: null,
              indexingStatus: "unsupported",
            }).where(eq(filesTable.id, fileId));
          } else {
            await db.update(filesTable).set({
              extractedText: text,
              indexingStatus: "completed",
            }).where(eq(filesTable.id, fileId));
          }
        } catch {
          try {
            await db.update(filesTable).set({ indexingStatus: "failed" }).where(eq(filesTable.id, fileId));
          } catch { /* ignore */ }
        } finally {
          _indexingInFlight.delete(fileId);
          _indexActive--;
          _drainIndexQueue();
        }
      })();
    });
  };

  _indexQueue.push(run);
  _drainIndexQueue();
}

