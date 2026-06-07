import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useLocation, useSearch } from "wouter";
import Editor, { OnMount, Monaco } from "@monaco-editor/react";
import type * as monacoEditor from "monaco-editor";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { MonacoBinding } from "y-monaco";
import { useAuth } from "@/hooks/useAuth";
import { api, streamLatexAI, type LatexDocument } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  Sigma,
  ChevronLeft,
  Save,
  Users,
  Bot,
  X,
  Send,
  Loader2,
  Eye,
  EyeOff,
  RefreshCw,
  CheckCheck,
  Download,
  Share2,
  FileText,
  Search,
  Keyboard,
  HelpCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SettingsPanel, loadSettings, saveSettings, applyAccentCssVars, type NoversaSettings } from "@/components/SettingsPanel";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

// LaTeX token provider for Monaco
const LATEX_TOKENS: monacoEditor.languages.IMonarchLanguage = {
  tokenizer: {
    root: [
      [/%.*$/, "comment"],
      [/\\[a-zA-Z]+\*?/, "keyword"],
      [/\{/, "delimiter.curly"],
      [/\}/, "delimiter.curly"],
      [/\[/, "delimiter.square"],
      [/\]/, "delimiter.square"],
      [/\$\$[\s\S]*?\$\$/, "string"],
      [/\$[^$]*\$/, "string"],
      [/[0-9]+/, "number"],
      [/[a-zA-Z]/, "identifier"],
    ],
  },
};

export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const docId = parseInt(id ?? "0", 10);
  const search = useSearch();
  const shareToken = new URLSearchParams(search).get("token") ?? undefined;
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const [doc, setDoc] = useState<LatexDocument | null>(null);
  const [docLoading, setDocLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "unsaved">("saved");
  const [showPreview, setShowPreview] = useState(true);
  const [showChat, setShowChat] = useState(true);
  const [previewHtml, setPreviewHtml] = useState("");
  const [compiling, setCompiling] = useState(false);
  const [connectedUsers, setConnectedUsers] = useState(0);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const [settings, setSettings] = useState<NoversaSettings>(() => loadSettings());
  const settingsRef = useRef<NoversaSettings>(settings);
  useEffect(() => { settingsRef.current = settings; }, [settings]);

  const [activeMobileTab, setActiveMobileTab] = useState<"editor" | "preview" | "ai">("editor");
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [docStats, setDocStats] = useState({ lines: 0, words: 0, chars: 0 });
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [showReplaceInput, setShowReplaceInput] = useState(false);
  const [findMatchCount, setFindMatchCount] = useState(0);
  const [currentMatchIdx, setCurrentMatchIdx] = useState(0);
  const findInputRef = useRef<HTMLInputElement>(null);
  const decorCollectionRef = useRef<monacoEditor.editor.IEditorDecorationsCollection | null>(null);

  const editorRef = useRef<monacoEditor.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const ydocRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const bindingRef = useRef<MonacoBinding | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewRef = useRef<HTMLIFrameElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auth guard
  useEffect(() => {
    if (!loading && !user) navigate("/login");
  }, [user, loading]);

  // Load document
  useEffect(() => {
    if (!user || !docId) return;
    api.getDocument(docId, shareToken)
      .then((d) => {
        setDoc(d);
        setTitle(d.title);
      })
      .catch(() => {
        toast({ title: "Document not found", variant: "destructive" });
        navigate("/");
      })
      .finally(() => setDocLoading(false));
  }, [user, docId]);

  // Download the current LaTeX.js preview as a PDF via the browser print dialog
  const downloadPdf = useCallback(() => {
    if (!previewHtml) {
      toast({ title: "Compile your document first before downloading as PDF", variant: "destructive" });
      return;
    }
    // Open the rendered HTML in a new window and trigger the system print-to-PDF dialog
    const win = window.open("", "_blank");
    if (!win) {
      toast({ title: "Pop-up blocked — allow pop-ups to download PDF", variant: "destructive" });
      return;
    }
    win.document.write(previewHtml);
    win.document.close();
    // Give the LaTeX.js scripts time to finish rendering before triggering print
    win.addEventListener("load", () => {
      setTimeout(() => {
        win.focus();
        win.print();
      }, 800);
    });
  }, [previewHtml, toast]);

  // Export document as Word (.docx) with proper OMML equations.
  // Pipeline: LaTeX math → KaTeX MathML → custom MathML→OMML converter →
  //           injected into docx XML via JSZip post-processing.
  const downloadWord = useCallback(async () => {
    const content = editorRef.current?.getValue() ?? "";
    if (!content.trim()) {
      toast({ title: "Editor is empty", variant: "destructive" });
      return;
    }
    try {
      const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = await import("docx");
      const JSZip = (await import("jszip")).default;
      const { renderToString: katexRender } = await import("katex") as any;

      // ── Math store: all math collected during doc building ──────────────
      const mathStore: { latex: string; display: boolean }[] = [];
      let mathIdx = 0;
      function mathToken(latex: string, display: boolean): string {
        const tok = display ? `NVRXB${mathIdx}` : `NVRXI${mathIdx}`;
        mathStore.push({ latex, display });
        mathIdx++;
        return tok;
      }

      // ── MathML → OMML converter (runs in browser with DOMParser) ────────
      const M_NS = "http://schemas.openxmlformats.org/officeDocument/2006/math";

      function escX(s: string) {
        return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      }

      function convNode(node: Element): string {
        const tag = node.localName;
        const ch = Array.from(node.children).filter(
          (c) => c.localName !== "annotation" && c.localName !== "annotation-xml"
        );
        switch (tag) {
          case "math":
          case "semantics":
            return convChildren(node);
          case "mrow":
          case "mstyle":
          case "mpadded":
          case "menclose":
            return convChildren(node);
          case "mi": {
            const t = node.textContent ?? "";
            const sty = t.length === 1 && /[a-zA-Z]/.test(t) ? "i" : "p";
            return `<m:r><m:rPr><m:sty m:val="${sty}"/></m:rPr><m:t>${escX(t)}</m:t></m:r>`;
          }
          case "mn":
            return `<m:r><m:rPr><m:sty m:val="p"/></m:rPr><m:t>${escX(node.textContent ?? "")}</m:t></m:r>`;
          case "mo":
            return `<m:r><m:t xml:space="preserve"> ${escX(node.textContent ?? "")} </m:t></m:r>`;
          case "mtext":
            return `<m:r><m:rPr><m:sty m:val="p"/></m:rPr><m:t>${escX(node.textContent ?? "")}</m:t></m:r>`;
          case "mspace":
            return `<m:r><m:t xml:space="preserve"> </m:t></m:r>`;
          case "mfrac":
            if (ch.length < 2) return "";
            return `<m:f><m:num>${convNode(ch[0])}</m:num><m:den>${convNode(ch[1])}</m:den></m:f>`;
          case "msup":
            if (ch.length < 2) return "";
            return `<m:sSup><m:e>${convNode(ch[0])}</m:e><m:sup>${convNode(ch[1])}</m:sup></m:sSup>`;
          case "msub":
            if (ch.length < 2) return "";
            return `<m:sSub><m:e>${convNode(ch[0])}</m:e><m:sub>${convNode(ch[1])}</m:sub></m:sSub>`;
          case "msubsup":
            if (ch.length < 3) return "";
            return `<m:sSubSup><m:e>${convNode(ch[0])}</m:e><m:sub>${convNode(ch[1])}</m:sub><m:sup>${convNode(ch[2])}</m:sup></m:sSubSup>`;
          case "msqrt":
            return `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${ch.map(convNode).join("")}</m:e></m:rad>`;
          case "mroot":
            if (ch.length < 2) return "";
            return `<m:rad><m:deg>${convNode(ch[1])}</m:deg><m:e>${convNode(ch[0])}</m:e></m:rad>`;
          case "munder":
            if (ch.length < 2) return "";
            return `<m:limLow><m:e>${convNode(ch[0])}</m:e><m:lim>${convNode(ch[1])}</m:lim></m:limLow>`;
          case "mover":
            if (ch.length < 2) return "";
            return `<m:limUpp><m:e>${convNode(ch[0])}</m:e><m:lim>${convNode(ch[1])}</m:lim></m:limUpp>`;
          case "munderover":
            if (ch.length < 3) return "";
            return `<m:limLow><m:e><m:limUpp><m:e>${convNode(ch[0])}</m:e><m:lim>${convNode(ch[2])}</m:lim></m:limUpp></m:e><m:lim>${convNode(ch[1])}</m:lim></m:limLow>`;
          case "mtable": {
            const rows = Array.from(node.querySelectorAll("mtr"));
            return `<m:m>${rows.map((r) => `<m:mr>${Array.from(r.querySelectorAll("mtd")).map((td) => `<m:e>${Array.from(td.children).map((c) => convNode(c as Element)).join("")}</m:e>`).join("")}</m:mr>`).join("")}</m:m>`;
          }
          default:
            return node.textContent ? `<m:r><m:t>${escX(node.textContent)}</m:t></m:r>` : "";
        }
      }

      // Process siblings: when a nary operator (Σ Π ∫ …) is followed by more
      // siblings, absorb those siblings as the n-ary body (<m:e>).
      function convChildren(parent: Element): string {
        const kids = Array.from(parent.children).filter(
          (c) => c.localName !== "annotation" && c.localName !== "annotation-xml"
        );
        const naryOps = "∑∏∫∬∭∮⨁⨂⊕⊗⊙⋀⋁⋂⋃";
        let out = "";
        let i = 0;
        while (i < kids.length) {
          const kid = kids[i];
          const kt = kid.localName;
          if (kt === "munderover" || kt === "munder" || kt === "mover") {
            const kch = Array.from(kid.children);
            const base = (kch[0]?.textContent ?? "").trim();
            if (naryOps.includes(base)) {
              const body = kids.slice(i + 1).map((c) => convNode(c as Element)).join("");
              const sub = kt !== "mover" && kch[1] ? convNode(kch[1] as Element) : "";
              const sup = kt === "munderover" && kch[2] ? convNode(kch[2] as Element) : kt === "mover" && kch[1] ? convNode(kch[1] as Element) : "";
              const supHide = kt === "munder" ? `<m:supHide m:val="1"/>` : "";
              const subHide = kt === "mover" ? `<m:subHide m:val="1"/>` : "";
              out += `<m:nary><m:naryPr><m:chr m:val="${escX(base)}"/><m:limLoc m:val="undOvr"/>${supHide}${subHide}</m:naryPr><m:sub>${sub}</m:sub><m:sup>${sup}</m:sup><m:e>${body}</m:e></m:nary>`;
              i = kids.length;
              continue;
            }
          }
          out += convNode(kid as Element);
          i++;
        }
        return out;
      }

      function latexToOmml(latex: string): string {
        try {
          const html = katexRender(latex.trim(), { output: "mathml", throwOnError: false });
          const doc = new DOMParser().parseFromString(html, "text/html");
          const mathEl = doc.querySelector("math");
          if (!mathEl) return `<m:r><m:t>${escX(latex)}</m:t></m:r>`;
          return convChildren(mathEl);
        } catch {
          return `<m:r><m:t>${escX(latex)}</m:t></m:r>`;
        }
      }

      // ── Document structure helpers ───────────────────────────────────────
      function stripInline(text: string): string {
        return text
          .replace(/\\textbf\{([^}]*)\}/g, "$1")
          .replace(/\\textit\{([^}]*)\}/g, "$1")
          .replace(/\\emph\{([^}]*)\}/g, "$1")
          .replace(/\\texttt\{([^}]*)\}/g, "$1")
          .replace(/\\text\{([^}]*)\}/g, "$1")
          .replace(/\\\w+(\{[^}]*\})*/g, "")
          .replace(/\$\$[^$]+\$\$/g, "")
          .replace(/\$[^$]+\$/g, "")
          .replace(/[{}]/g, "")
          .trim();
      }

      function buildRuns(text: string): InstanceType<typeof TextRun>[] {
        const runs: InstanceType<typeof TextRun>[] = [];
        const parts = text.split(/(\$[^$\n]+?\$)/);
        for (const part of parts) {
          const mm = part.match(/^\$([^$\n]+?)\$$/);
          if (mm) {
            runs.push(new TextRun({ text: mathToken(mm[1], false) }));
            continue;
          }
          let remaining = part;
          const pattern = /\\(textbf|textit|emph)\{([^}]*)\}/g;
          let lastIdx = 0;
          let m: RegExpExecArray | null;
          while ((m = pattern.exec(remaining)) !== null) {
            if (m.index > lastIdx) {
              const plain = remaining.slice(lastIdx, m.index).replace(/\\[a-zA-Z]+(\{[^}]*\})*/g, "").replace(/[{}]/g, "");
              if (plain) runs.push(new TextRun({ text: plain }));
            }
            runs.push(new TextRun({ text: m[2], bold: m[1] === "textbf", italics: m[1] === "textit" || m[1] === "emph" }));
            lastIdx = m.index + m[0].length;
          }
          const tail = remaining.slice(lastIdx).replace(/\\[a-zA-Z]+(\{[^}]*\})*/g, "").replace(/[{}]/g, "");
          if (tail) runs.push(new TextRun({ text: tail }));
        }
        return runs.length ? runs : [new TextRun({ text: "" })];
      }

      // ── Build document paragraphs ────────────────────────────────────────
      const titleMatch = content.match(/\\title\{([^}]+)\}/);
      const authorMatch = content.match(/\\author\{([^}]+)\}/);
      const children: InstanceType<typeof Paragraph>[] = [];

      if (titleMatch) children.push(new Paragraph({ text: stripInline(titleMatch[1]), heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER }));
      if (authorMatch) children.push(new Paragraph({ children: [new TextRun({ text: stripInline(authorMatch[1]), italics: true })], alignment: AlignmentType.CENTER }));
      if (titleMatch || authorMatch) children.push(new Paragraph({ text: "" }));

      const lines = content.split("\n");
      const hasDocumentEnv = content.includes("\\begin{document}");
      let inDocument = !hasDocumentEnv;
      let inItemize = false, inEnumerate = false, enumCount = 0;
      let paraLines: string[] = [];
      // Math environments regex — covers all common display math environments
      const MATH_ENV_OPEN  = /\\begin\{(equation|align|aligned|gather|multline|eqnarray|alignat|flalign|split)\*?\}/;
      const MATH_ENV_CLOSE = /\\end\{(equation|align|aligned|gather|multline|eqnarray|alignat|flalign|split)\*?\}/;

      let inMathEnv = false, mathLines: string[] = [];
      // State for \[...\] display math (may span multiple lines)
      let inDisplayMath = false, displayLines: string[] = [];

      function emitDisplayMath(src: string) {
        if (!src.trim()) return;
        children.push(new Paragraph({
          children: [new TextRun({ text: mathToken(src.trim(), true) })],
          alignment: AlignmentType.CENTER,
        }));
      }

      function flushPara() {
        const text = paraLines.join(" ").trim();
        if (!text) { paraLines = []; return; }
        // Strip only leftover \[...\] fragments (should not reach here, but
        // guard against edge cases).  Do NOT strip $$...$$ — they are valid
        // display math that must be converted to OMML tokens below.
        const cleaned = text.replace(/\\\[[^\]]*?\\\]/g, "").trim();
        if (!cleaned) { paraLines = []; return; }
        const segments = cleaned.split(/(\$\$[\s\S]*?\$\$)/);
        const runs: InstanceType<typeof TextRun>[] = [];
        for (const seg of segments) {
          const dm = seg.match(/^\$\$([\s\S]*?)\$\$$/);
          if (dm) {
            runs.push(new TextRun({ text: mathToken(dm[1].trim(), true) }));
          } else {
            runs.push(...buildRuns(seg));
          }
        }
        children.push(new Paragraph({ children: runs }));
        paraLines = [];
      }

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.includes("\\begin{document}")) { inDocument = true; continue; }
        if (trimmed.includes("\\end{document}")) break;
        if (!inDocument) continue;
        if (trimmed.startsWith("%")) continue;
        if (!hasDocumentEnv && (trimmed.startsWith("\\documentclass") || trimmed.startsWith("\\usepackage"))) continue;

        // ── \[...\] display math ────────────────────────────────────────────
        // Single-line: \[ ... \]
        const singleDisplay = trimmed.match(/^\\\[(.+?)\\\]$/);
        if (singleDisplay) {
          flushPara();
          emitDisplayMath(singleDisplay[1]);
          continue;
        }
        // Opening \[ (content may follow on same line)
        if (!inDisplayMath && /^\\\[/.test(trimmed) && !/\\\]/.test(trimmed)) {
          flushPara();
          inDisplayMath = true;
          displayLines = [];
          const after = trimmed.replace(/^\\\[/, "").trim();
          if (after) displayLines.push(after);
          continue;
        }
        if (inDisplayMath) {
          if (/\\\]/.test(trimmed)) {
            inDisplayMath = false;
            const before = trimmed.replace(/\\\].*$/, "").trim();
            if (before) displayLines.push(before);
            emitDisplayMath(displayLines.join(" "));
            displayLines = [];
          } else {
            displayLines.push(trimmed);
          }
          continue;
        }

        // ── Named display math environments ─────────────────────────────────
        if (MATH_ENV_OPEN.test(trimmed)) {
          flushPara(); inMathEnv = true; mathLines = [];
          const inner = trimmed.replace(MATH_ENV_OPEN, "").replace(MATH_ENV_CLOSE, "").trim();
          if (inner) mathLines.push(inner);
          continue;
        }
        if (inMathEnv) {
          if (MATH_ENV_CLOSE.test(trimmed)) {
            inMathEnv = false;
            const mathSrc = mathLines.join(" ").trim();
            if (mathSrc) {
              children.push(new Paragraph({
                children: [new TextRun({ text: mathToken(mathSrc, true) })],
                alignment: AlignmentType.CENTER,
              }));
            }
            mathLines = [];
          } else { mathLines.push(trimmed); }
          continue;
        }

        if (trimmed.includes("\\begin{itemize}") || trimmed.includes("\\begin{enumerate}")) {
          flushPara();
          inItemize = trimmed.includes("\\begin{itemize}");
          inEnumerate = trimmed.includes("\\begin{enumerate}");
          enumCount = 0; continue;
        }
        if (trimmed.includes("\\end{itemize}") || trimmed.includes("\\end{enumerate}")) {
          inItemize = false; inEnumerate = false; enumCount = 0;
          children.push(new Paragraph({ text: "" })); continue;
        }
        if ((inItemize || inEnumerate) && trimmed.startsWith("\\item")) {
          const itemText = stripInline(trimmed.replace(/^\\item\s*/, ""));
          if (inEnumerate) { enumCount++; children.push(new Paragraph({ text: `${enumCount}. ${itemText}`, indent: { left: 720 } })); }
          else { children.push(new Paragraph({ text: `• ${itemText}`, indent: { left: 720 } })); }
          continue;
        }

        const secMatch = trimmed.match(/^\\section\*?\{([^}]+)\}/);
        const subMatch = trimmed.match(/^\\subsection\*?\{([^}]+)\}/);
        const subsubMatch = trimmed.match(/^\\subsubsection\*?\{([^}]+)\}/);
        const paraMatch = trimmed.match(/^\\paragraph\*?\{([^}]+)\}/);

        if (secMatch) { flushPara(); children.push(new Paragraph({ text: stripInline(secMatch[1]), heading: HeadingLevel.HEADING_1 })); }
        else if (subMatch) { flushPara(); children.push(new Paragraph({ text: stripInline(subMatch[1]), heading: HeadingLevel.HEADING_2 })); }
        else if (subsubMatch) { flushPara(); children.push(new Paragraph({ text: stripInline(subsubMatch[1]), heading: HeadingLevel.HEADING_3 })); }
        else if (paraMatch) { flushPara(); children.push(new Paragraph({ text: stripInline(paraMatch[1]), heading: HeadingLevel.HEADING_4 })); }
        else if (trimmed === "" || trimmed === "\\\\") { flushPara(); children.push(new Paragraph({ text: "" })); }
        else if (!trimmed.startsWith("\\maketitle") && !trimmed.startsWith("\\tableofcontents") && !trimmed.startsWith("\\usepackage") && !trimmed.startsWith("\\documentclass")) {
          paraLines.push(trimmed);
        }
      }
      flushPara();

      // ── Pack docx, then inject OMML via JSZip ────────────────────────────
      const doc = new Document({ sections: [{ children }] });
      // toBlob() is the browser-safe packer path; convert to ArrayBuffer for JSZip
      const docBlob = await Packer.toBlob(doc);
      const docArrayBuffer = await docBlob.arrayBuffer();
      const zip = await JSZip.loadAsync(docArrayBuffer);
      const docXmlFile = zip.file("word/document.xml");
      if (!docXmlFile) throw new Error("word/document.xml not found in docx zip");
      const xmlText = await docXmlFile.async("string");

      // Parse document.xml as XML
      const xmlDoc = new DOMParser().parseFromString(xmlText, "application/xml");
      const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

      function findAncestor(el: Element, localName: string): Element | null {
        let cur = el.parentElement;
        while (cur) { if (cur.localName === localName) return cur; cur = cur.parentElement; }
        return null;
      }

      // Snapshot of <w:t> nodes (DOM walk order), then mutate safely
      const tNodes = Array.from(xmlDoc.getElementsByTagNameNS(W_NS, "t"));
      for (const tNode of tNodes) {
        const text = tNode.textContent ?? "";
        const bm = text.match(/^NVRXB(\d+)$/);
        const im = text.match(/^NVRXI(\d+)$/);
        if (!bm && !im) continue;

        const entry = mathStore[Number((bm ?? im)![1])];
        const omml = latexToOmml(entry.latex);

        if (bm) {
          // Replace entire <w:p> with a centered paragraph containing <m:oMath>
          const para = findAncestor(tNode, "p");
          if (!para) continue;
          const wrapper = new DOMParser().parseFromString(
            `<root xmlns:w="${W_NS}" xmlns:m="${M_NS}"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><m:oMath>${omml}</m:oMath></w:p></root>`,
            "application/xml"
          );
          const newPara = wrapper.documentElement.firstElementChild;
          if (newPara) para.parentNode?.replaceChild(xmlDoc.importNode(newPara, true), para);
        } else {
          // Replace <w:r> run with inline <m:oMath>
          const run = findAncestor(tNode, "r");
          if (!run) continue;
          const wrapper = new DOMParser().parseFromString(
            `<root xmlns:m="${M_NS}"><m:oMath>${omml}</m:oMath></root>`,
            "application/xml"
          );
          const oMath = wrapper.documentElement.firstElementChild;
          if (oMath) run.parentNode?.replaceChild(xmlDoc.importNode(oMath, true), run);
        }
      }

      const newXml = new XMLSerializer().serializeToString(xmlDoc);
      zip.file("word/document.xml", newXml);
      const blob = await zip.generateAsync({
        type: "blob",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title || "document"}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Word document downloaded" });
    } catch (err) {
      console.error(err);
      toast({ title: "Failed to export Word document", variant: "destructive" });
    }
  }, [title, toast]);

  // Compile LaTeX to HTML preview.
  // Strategy: extract ALL math BEFORE LaTeX.js sees the source (LaTeX.js cannot parse
  // math commands like \left, \frac, Greek letters, etc.).  Replace each math block with
  // a unique token text node.  After LaTeX.js renders the structure, walk the DOM, find
  // every token and replace it with KaTeX-rendered HTML.
  const compilePreview = useCallback(async (content: string) => {
    setCompiling(true);
    try {
      // --- Phase 1: extract math and replace with plain-text tokens ---
      type MathEntry = { token: string; math: string; display: boolean };
      const mathStore: MathEntry[] = [];
      let idx = 0;

      function storeMath(math: string, display: boolean): string {
        const token = `NVRX${idx++}MATH`;
        mathStore.push({ token, math, display });
        return token;
      }

      let src = content;

      // Extraction order matters: outer delimiters first so that
      // $$\begin{aligned}...\end{aligned}$$ is captured as ONE block,
      // not double-tokenised (aligned first, then $$ around the token).
      //
      // Priority: $$  →  \[..\]  →  named envs  →  \(..\)  →  $

      // $$...$$  (display, may contain \begin{aligned} etc.)
      src = src.replace(/\$\$([\s\S]*?)\$\$/g, (_m, inner) => storeMath(inner.trim(), true));
      // \[...\]  (display)
      src = src.replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner) => storeMath(inner.trim(), true));
      // Named display environments NOT already tokenised by $$
      const envs = "equation|align|gather|multline|eqnarray|aligned|alignat|flalign|split";
      src = src.replace(
        new RegExp(`\\\\begin\\{(${envs})\\*?\\}([\\s\\S]*?)\\\\end\\{(${envs})\\*?\\}`, "g"),
        (_m, _e1, inner) => storeMath(inner.trim(), true)
      );
      // \(...\)  (inline)
      src = src.replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner) => storeMath(inner.trim(), false));
      // $...$  (inline, single dollar not inside a word)
      src = src.replace(/(?<![\\$])\$([^$\n]+?)\$/g, (_m, inner) => storeMath(inner.trim(), false));

      const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
  <script src="https://cdn.jsdelivr.net/npm/latex.js@0.12.6/dist/latex.min.js"><\/script>
  <script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"><\/script>
  <style>
    body { font-family: 'Computer Modern', Georgia, serif; background: #fff; color: #111; padding: 40px; max-width: 800px; margin: 0 auto; font-size: 16px; line-height: 1.6; }
    .katex-display { overflow-x: auto; overflow-y: hidden; margin: 1em 0; }
    h2 { font-size: 1.4em; margin-top: 1.6em; }
    h3 { font-size: 1.2em; margin-top: 1.4em; }
    h4 { font-size: 1.05em; margin-top: 1.2em; }
    .parse-warning { background: #fffbe6; border: 1px solid #f0d080; color: #7a5c00; padding: 6px 12px; border-radius: 4px; font-size: 13px; margin-bottom: 16px; font-family: sans-serif; }
  </style>
</head>
<body>
<div id="output"></div>
<script>
(function() {
  var src = ${JSON.stringify(src)};
  var mathStore = ${JSON.stringify(mathStore)};
  var output = document.getElementById('output');

  // ── Fallback renderer ────────────────────────────────────────────────────
  // Used when LaTeX.js cannot parse the document (e.g. \\usepackage,
  // \\newcommand, custom environments).  Converts basic structure to HTML
  // while preserving math tokens so renderTokens() can still inject KaTeX.
  function simpleFallback(source) {
    // Strip preamble up to \\begin{document} (inclusive)
    var body = source.replace(/^[\\s\\S]*?\\\\begin\\{document\\}/, '');
    // Strip \\end{document}
    body = body.replace(/\\\\end\\{document\\}[\\s\\S]*$/, '');
    // Sections → headings
    body = body.replace(/\\\\section\\*?\\{([^}]*)\\}/g, '<h2>$1</h2>');
    body = body.replace(/\\\\subsection\\*?\\{([^}]*)\\}/g, '<h3>$1</h3>');
    body = body.replace(/\\\\subsubsection\\*?\\{([^}]*)\\}/g, '<h4>$1</h4>');
    // Basic text formatting
    body = body.replace(/\\\\textbf\\{([^}]*)\\}/g, '<strong>$1</strong>');
    body = body.replace(/\\\\textit\\{([^}]*)\\}/g, '<em>$1</em>');
    body = body.replace(/\\\\emph\\{([^}]*)\\}/g, '<em>$1</em>');
    body = body.replace(/\\\\underline\\{([^}]*)\\}/g, '<u>$1</u>');
    // Lists
    body = body.replace(/\\\\begin\\{itemize\\}([\\s\\S]*?)\\\\end\\{itemize\\}/g,
      function(_, inner) { return '<ul>' + inner.replace(/\\\\item\\s*/g, '<li>') + '</ul>'; });
    body = body.replace(/\\\\begin\\{enumerate\\}([\\s\\S]*?)\\\\end\\{enumerate\\}/g,
      function(_, inner) { return '<ol>' + inner.replace(/\\\\item\\s*/g, '<li>') + '</ol>'; });
    // Double newlines → paragraphs
    body = body.replace(/\\n\\n+/g, '</p><p>');
    body = '<p>' + body + '</p>';
    // Strip remaining LaTeX commands and braces, but keep token text intact
    body = body.replace(/\\\\[a-zA-Z]+\\*?(?:\\{[^}]*\\}|\\[[^\\]]*\\])*/g, '');
    body = body.replace(/[{}]/g, '');
    return body;
  }

  // ── Step 1: render LaTeX structure ──────────────────────────────────────
  var usedFallback = false;
  try {
    var generator = new latexjs.HtmlGenerator({ hyphenate: false });
    var parser = latexjs.parse(src, { generator });
    output.appendChild(parser.domFragment());
  } catch(e) {
    usedFallback = true;
    var warning = document.createElement('div');
    warning.className = 'parse-warning';
    warning.textContent = '⚠ LaTeX.js could not parse this document fully — showing simplified preview. (' + e.message + ')';
    output.appendChild(warning);
    var content = document.createElement('div');
    content.innerHTML = simpleFallback(src);
    output.appendChild(content);
  }

  // ── Step 2: walk DOM, find token text nodes, replace with KaTeX HTML ────
  function renderTokens(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    var n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function(node) {
      var text = node.textContent;
      for (var i = 0; i < mathStore.length; i++) {
        var entry = mathStore[i];
        var pos = text.indexOf(entry.token);
        if (pos === -1) continue;
        var wrapper = document.createElement(entry.display ? 'div' : 'span');
        try {
          wrapper.innerHTML = katex.renderToString(entry.math, {
            displayMode: entry.display,
            throwOnError: false,
            trust: true,
            macros: { '\\\\R': '\\\\mathbb{R}', '\\\\N': '\\\\mathbb{N}', '\\\\Z': '\\\\mathbb{Z}' },
          });
        } catch(e2) {
          wrapper.textContent = entry.math;
          wrapper.style.fontStyle = 'italic';
          wrapper.style.fontFamily = 'monospace';
        }
        var before = document.createTextNode(text.slice(0, pos));
        var after  = document.createTextNode(text.slice(pos + entry.token.length));
        var parent = node.parentNode;
        parent.insertBefore(before, node);
        parent.insertBefore(wrapper, node);
        parent.replaceChild(after, node);
        node = after;
        text = after.textContent;
      }
    });
  }
  renderTokens(output);
})();
<\/script>
</body>
</html>`;
      setPreviewHtml(html);
    } finally {
      setCompiling(false);
    }
  }, []);

  // Save document content
  const saveContent = useCallback(async (content: string, titleOverride?: string) => {
    setSaveStatus("saving");
    try {
      await api.updateDocument(docId, { content, title: titleOverride ?? title });
      setSaveStatus("saved");
    } catch {
      setSaveStatus("unsaved");
    }
  }, [docId, title]);

  // Monaco editor setup with Yjs collaboration
  const handleEditorMount: OnMount = useCallback((editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Register LaTeX language
    monaco.languages.register({ id: "latex" });
    monaco.languages.setMonarchTokensProvider("latex", LATEX_TOKENS as any);
    monaco.languages.setLanguageConfiguration("latex", {
      comments: { lineComment: "%" },
      brackets: [["{", "}"], ["[", "]"], ["(", ")"]],
      autoClosingPairs: [
        { open: "{", close: "}" },
        { open: "[", close: "]" },
        { open: "(", close: ")" },
        { open: "$", close: "$" },
      ],
    });

    // Register LaTeX completions
    monaco.languages.registerCompletionItemProvider("latex", {
      triggerCharacters: ["\\"],
      provideCompletionItems(_model: monacoEditor.editor.ITextModel, position: monacoEditor.Position) {
        const range = {
          startLineNumber: position.lineNumber,
          startColumn: position.column - 1,
          endLineNumber: position.lineNumber,
          endColumn: position.column,
        };
        const cmds = [
          "\\section", "\\subsection", "\\subsubsection", "\\paragraph",
          "\\begin", "\\end", "\\textbf", "\\textit", "\\emph",
          "\\includegraphics", "\\label", "\\ref", "\\cite",
          "\\frac", "\\sum", "\\int", "\\prod", "\\sqrt",
          "\\alpha", "\\beta", "\\gamma", "\\delta", "\\epsilon",
          "\\theta", "\\lambda", "\\mu", "\\sigma", "\\omega",
          "\\Gamma", "\\Delta", "\\Theta", "\\Lambda", "\\Omega",
          "\\forall", "\\exists", "\\in", "\\notin", "\\subset",
          "\\cdot", "\\times", "\\div", "\\pm", "\\infty",
          "\\left", "\\right", "\\hat", "\\bar", "\\vec",
          "\\mathbb", "\\mathbf", "\\mathcal", "\\mathrm",
          "\\newline", "\\newpage", "\\hline", "\\vspace", "\\hspace",
          "\\item", "\\enumerate", "\\itemize", "\\description",
          "\\documentclass", "\\usepackage", "\\maketitle",
          "\\tableofcontents", "\\bibliography", "\\bibliographystyle",
        ];
        return {
          suggestions: cmds.map((cmd) => ({
            label: cmd,
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: cmd.slice(1),
            range,
          })),
        };
      },
    });

    // Apply dark theme
    monaco.editor.defineTheme("latex-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "keyword", foreground: "79b8ff", fontStyle: "bold" },
        { token: "comment", foreground: "6a9955", fontStyle: "italic" },
        { token: "string", foreground: "ce9178" },
        { token: "number", foreground: "b5cea8" },
        { token: "delimiter.curly", foreground: "ffd700" },
        { token: "delimiter.square", foreground: "da70d6" },
      ],
      colors: {
        "editor.background": "#0d1117",
        "editor.foreground": "#e6edf3",
        "editorLineNumber.foreground": "#3d444d",
        "editor.lineHighlightBackground": "#161b22",
        "editorCursor.foreground": "#79b8ff",
      },
    });
    // Apply saved theme on mount
    const savedTheme =
      settingsRef.current.theme === "light" ? "vs" :
      settingsRef.current.theme === "high-contrast" ? "hc-black" :
      "latex-dark";
    monaco.editor.setTheme(savedTheme);
    editor.updateOptions({ fontSize: settingsRef.current.fontSize });

    // Set initial content from doc
    const model = editor.getModel();
    if (model && doc) {
      monaco.editor.setModelLanguage(model, "latex");
    }

    // Set up Yjs collaboration
    const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsHost = window.location.host;
    const ydoc = new Y.Doc();
    ydocRef.current = ydoc;

    // Use y-websocket params option so the token is passed as a proper query
    // string parameter (baseUrl/roomname?token=...) rather than embedded in the
    // path before the room name which would produce a malformed URL.
    const provider = new WebsocketProvider(
      `${wsProtocol}//${wsHost}/api/latex/collab`,
      String(docId),
      ydoc,
      { params: shareToken ? { token: shareToken } : {} },
    );
    providerRef.current = provider;

    // Set up awareness (presence) — count only OTHER users, not yourself
    const awareness = provider.awareness;
    const awarenessChangeHandler = () => {
      // Subtract 1 to exclude the local user's own state
      setConnectedUsers(Math.max(0, awareness.getStates().size - 1));
    };
    awareness.on("change", awarenessChangeHandler);

    provider.on("status", ({ status }: { status: string }) => {
      if (status === "connected") {
        awareness.setLocalStateField("user", {
          name: user?.name ?? "Anonymous",
          color: "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0"),
        });
        awarenessChangeHandler();
      } else if (status === "disconnected") {
        setConnectedUsers(0);
      }
    });

    const yText = ydoc.getText("content");
    const binding = new MonacoBinding(
      yText,
      editor.getModel()!,
      new Set([editor]),
      provider.awareness,
    );
    bindingRef.current = binding;

    // If Yjs doc is empty and we have saved content, seed it
    provider.on("sync", (synced: boolean) => {
      if (synced && yText.length === 0 && doc?.content) {
        yText.insert(0, doc.content);
      }
    });

    // Live document statistics
    const updateStats = () => {
      const val = editor.getValue() ?? "";
      setDocStats({
        lines: val.split("\n").length,
        chars: val.length,
        words: val.replace(/\\[a-zA-Z]+/g, " ").replace(/[^a-zA-Z0-9\s'-]/g, " ").trim().split(/\s+/).filter(Boolean).length,
      });
    };
    updateStats();

    // Auto-save with debounce (respects autoSave setting)
    editor.onDidChangeModelContent(() => {
      setSaveStatus("unsaved");
      updateStats();
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        if (!settingsRef.current.autoSave) return;
        const content = editor.getValue();
        saveContent(content);
      }, 2000);
    });

    // Intercept Ctrl+H and Ctrl+F to open the custom find/replace panel
    // This suppresses Monaco's built-in find widget for those shortcuts
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyH, () => {
      setShowFindReplace(v => {
        if (!v) setTimeout(() => findInputRef.current?.focus(), 50);
        return !v;
      });
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyF, () => {
      setShowFindReplace(v => {
        if (!v) setTimeout(() => findInputRef.current?.focus(), 50);
        return !v;
      });
    });

    // Initial compile
    if (doc?.content) {
      compilePreview(doc.content);
    }
  }, [doc, docId, user, saveContent, compilePreview]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      bindingRef.current?.destroy();
      providerRef.current?.destroy();
      ydocRef.current?.destroy();
    };
  }, []);

  // Apply accent color CSS variables globally on mount and whenever it changes
  useEffect(() => {
    applyAccentCssVars(settings.accentColor);
  }, [settings.accentColor]);

  // Apply initial accent vars on mount (before any change)
  useEffect(() => {
    applyAccentCssVars(loadSettings().accentColor);
  }, []);

  // Apply settings to Monaco when they change
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    const monacoTheme =
      settings.theme === "light" ? "vs" :
      settings.theme === "high-contrast" ? "hc-black" :
      "latex-dark";
    monaco.editor.setTheme(monacoTheme);
    const lineHeightMap = { compact: 1.4, normal: 1.7, relaxed: 2.1 };
    editor.updateOptions({
      fontSize: settings.fontSize,
      fontFamily: settings.fontFamily,
      tabSize: settings.tabSize,
      wordWrap: settings.wordWrap ? "on" : "off",
      lineHeight: lineHeightMap[settings.lineHeight] * settings.fontSize,
      minimap: { enabled: settings.showMinimap ?? false },
      lineNumbers: (settings.lineNumbers ?? "on") as monacoEditor.editor.LineNumbersType,
    });
  }, [settings.theme, settings.fontSize, settings.fontFamily, settings.tabSize, settings.wordWrap, settings.lineHeight, settings.showMinimap, settings.lineNumbers]);


  // Run find — update decorations and match count
  const runFind = useCallback((query: string, jumpToIdx?: number) => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const model = editor?.getModel();
    if (!editor || !monaco || !model) { setFindMatchCount(0); setCurrentMatchIdx(0); return; }

    if (!query) {
      decorCollectionRef.current?.clear();
      setFindMatchCount(0);
      setCurrentMatchIdx(0);
      return;
    }

    const matches = model.findMatches(query, false, false, false, null, false);
    setFindMatchCount(matches.length);

    const targetIdx = jumpToIdx !== undefined ? jumpToIdx : 0;
    setCurrentMatchIdx(matches.length ? targetIdx : 0);

    // Build decorations: all matches dimly, current match brightly
    if (!decorCollectionRef.current) {
      decorCollectionRef.current = editor.createDecorationsCollection([]);
    }
    decorCollectionRef.current.set(
      matches.map((m, i) => ({
        range: m.range,
        options: {
          className: i === targetIdx ? "find-match-current" : "find-match",
          inlineClassName: i === targetIdx ? "find-match-current" : "find-match",
        },
      }))
    );

    // Reveal current match
    if (matches[targetIdx]) {
      editor.revealRangeInCenterIfOutsideViewport(matches[targetIdx].range);
      editor.setSelection(matches[targetIdx].range);
    }
  }, []);

  // Navigate between matches
  const goToMatch = useCallback((dir: "next" | "prev") => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const model = editor?.getModel();
    if (!editor || !monaco || !model || !findQuery) return;
    const matches = model.findMatches(findQuery, false, false, false, null, false);
    if (!matches.length) return;
    const next = dir === "next"
      ? (currentMatchIdx + 1) % matches.length
      : (currentMatchIdx - 1 + matches.length) % matches.length;
    runFind(findQuery, next);
  }, [findQuery, currentMatchIdx, runFind]);

  // Replace current match
  const doReplace = useCallback(() => {
    const editor = editorRef.current;
    const model = editor?.getModel();
    if (!editor || !model || !findQuery) return;
    const matches = model.findMatches(findQuery, false, false, false, null, false);
    if (!matches[currentMatchIdx]) return;
    editor.executeEdits("find-replace", [{ range: matches[currentMatchIdx].range, text: replaceQuery }]);
    // After replace, re-run find; clamp index to valid range (matches shrink by 1)
    const nextIdx = Math.max(0, Math.min(currentMatchIdx, matches.length - 2));
    setTimeout(() => runFind(findQuery, nextIdx), 0);
  }, [findQuery, replaceQuery, currentMatchIdx, runFind]);

  // Replace all matches
  const doReplaceAll = useCallback(() => {
    const editor = editorRef.current;
    const model = editor?.getModel();
    if (!editor || !model || !findQuery) return;
    const matches = model.findMatches(findQuery, false, false, false, null, false);
    if (!matches.length) return;
    // Apply edits in reverse order to preserve ranges
    const edits = [...matches].reverse().map(m => ({ range: m.range, text: replaceQuery }));
    editor.executeEdits("find-replace-all", edits);
    decorCollectionRef.current?.clear();
    setFindMatchCount(0);
    setCurrentMatchIdx(0);
    toast({ title: `Replaced ${matches.length} occurrence${matches.length !== 1 ? "s" : ""}` });
  }, [findQuery, replaceQuery, toast]);

  // Toggle find panel; focus input when opening
  const toggleFindReplace = useCallback(() => {
    setShowFindReplace(v => {
      if (v) {
        decorCollectionRef.current?.clear();
        setFindMatchCount(0);
        setCurrentMatchIdx(0);
        return false;
      }
      setTimeout(() => findInputRef.current?.focus(), 50);
      return true;
    });
  }, []);

  // Escape key closes find panel
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && showFindReplace) {
        decorCollectionRef.current?.clear();
        setShowFindReplace(false);
        setFindMatchCount(0);
        setCurrentMatchIdx(0);
        editorRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [showFindReplace]);

  // Re-run find when query changes
  useEffect(() => {
    if (showFindReplace) runFind(findQuery, 0);
    else decorCollectionRef.current?.clear();
  }, [findQuery, showFindReplace, runFind]);

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  async function handleCompile() {
    const content = editorRef.current?.getValue() ?? "";
    await compilePreview(content);
  }

  async function handleManualSave() {
    const content = editorRef.current?.getValue() ?? "";
    await saveContent(content);
    toast({ title: "Saved" });
  }

  async function handleTitleSave() {
    setEditingTitle(false);
    if (!title.trim()) return;
    const content = editorRef.current?.getValue() ?? doc?.content ?? "";
    await saveContent(content, title.trim());
  }

  async function handleChatSend() {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg: ChatMessage = { role: "user", content: chatInput.trim() };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput("");
    setChatLoading(true);

    const assistantMsg: ChatMessage = { role: "assistant", content: "" };
    setChatMessages((prev) => [...prev, assistantMsg]);

    try {
      const context = editorRef.current?.getValue();
      const msgs = [...chatMessages, userMsg].map((m) => ({ role: m.role, content: m.content }));
      for await (const chunk of streamLatexAI(msgs, context)) {
        assistantMsg.content += chunk;
        setChatMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { ...assistantMsg };
          return updated;
        });
      }
    } catch {
      setChatMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = { role: "assistant", content: "Sorry, an error occurred." };
        return updated;
      });
    } finally {
      setChatLoading(false);
    }
  }

  function extractCodeBlock(content: string): string | null {
    const match = content.match(/```latex\n([\s\S]*?)```/);
    return match ? match[1] : null;
  }

  function applyCodeBlockReplace(content: string) {
    const code = extractCodeBlock(content);
    if (code && editorRef.current) {
      editorRef.current.setValue(code);
      toast({ title: "Replaced editor content" });
    }
  }

  function applyCodeBlockAppend(content: string) {
    const code = extractCodeBlock(content);
    if (code && editorRef.current) {
      const current = editorRef.current.getValue();
      editorRef.current.setValue(current + "\n\\newpage\n" + code);
      toast({ title: "Appended to document" });
    }
  }

  if (loading || docLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-950">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
      </div>
    );
  }

  const themeClasses =
    settings.theme === "light" ? "bg-white text-gray-900" :
    settings.theme === "high-contrast" ? "bg-black text-white" :
    "bg-gray-950 text-white";

  const headerClasses =
    settings.theme === "light" ? "bg-gray-100 border-gray-200" :
    settings.theme === "high-contrast" ? "bg-gray-950 border-gray-700" :
    "bg-gray-900 border-gray-800";

  const chatPanelClasses =
    settings.theme === "light" ? "bg-gray-50" :
    settings.theme === "high-contrast" ? "bg-gray-900" :
    "bg-gray-900";

  return (
    <div className={cn("h-screen flex flex-col overflow-hidden", themeClasses)}>
      {/* Toolbar */}
      <header className={cn("h-12 border-b flex items-center px-3 gap-2 shrink-0", headerClasses)}>
        <Button
          variant="ghost"
          size="sm"
          className="text-gray-400 hover:text-white h-8 px-2"
          onClick={() => navigate("/")}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="flex items-center gap-1.5">
          <Sigma className="h-4 w-4" style={{ color: "var(--accent-400, #818cf8)" }} />
        </div>

        {/* Title */}
        {editingTitle ? (
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleTitleSave}
            onKeyDown={(e) => e.key === "Enter" && handleTitleSave()}
            className="h-7 text-sm bg-gray-800 border-gray-600 text-white w-48"
          />
        ) : (
          <button
            onClick={() => setEditingTitle(true)}
            className="text-sm font-medium text-gray-200 hover:text-white hover:bg-gray-800 px-2 py-1 rounded"
          >
            {title}
          </button>
        )}

        {/* Save status */}
        <div className={cn("flex items-center gap-1 text-xs", {
          "text-green-400": saveStatus === "saved",
          "text-yellow-400": saveStatus === "unsaved",
          "text-gray-400": saveStatus === "saving",
        })}>
          {saveStatus === "saving" ? <Loader2 className="h-3 w-3 animate-spin" /> :
           saveStatus === "saved" ? <CheckCheck className="h-3 w-3" /> :
           <span>●</span>}
          <span className="hidden sm:inline">{saveStatus}</span>
        </div>

        <div className="flex-1" />

        {/* Collaboration users */}
        <div className="flex items-center gap-1 text-xs text-gray-400 mr-2">
          <Users className="h-3.5 w-3.5" />
          <span>{connectedUsers}</span>
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs text-gray-400 hover:text-white gap-1.5"
          onClick={handleCompile}
          disabled={compiling}
          title="Compile (Ctrl+Enter)"
        >
          {compiling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">Compile</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs text-gray-400 hover:text-white gap-1.5"
          onClick={handleManualSave}
          title="Save (Ctrl+S)"
        >
          <Save className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Save</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs text-gray-400 hover:text-white gap-1.5"
          onClick={downloadPdf}
          title="Download as PDF"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">PDF</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs text-gray-400 hover:text-white gap-1.5"
          onClick={downloadWord}
          title="Export as Word (.docx)"
        >
          <FileText className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Word</span>
        </Button>
        {/* Copy share link — only shown for document owners */}
        {doc && doc.userId === user?.id && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs text-gray-400 hover:text-white gap-1.5"
            title="Copy share link"
            onClick={async () => {
              try {
                const { shareToken: token } = await api.getShareToken(docId);
                const url = `${window.location.origin}/latex/documents/${docId}?token=${encodeURIComponent(token)}`;
                await navigator.clipboard.writeText(url);
                toast({ title: "Share link copied to clipboard" });
              } catch {
                toast({ title: "Failed to copy share link", variant: "destructive" });
              }
            }}
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Share</span>
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className={cn("h-8 text-xs gap-1.5 hidden sm:flex", showPreview ? "text-indigo-400" : "text-gray-400")}
          onClick={() => setShowPreview((v) => !v)}
          title="Toggle preview"
        >
          {showPreview ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          Preview
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className={cn("h-8 text-xs gap-1.5", showFindReplace ? "text-indigo-400" : "text-gray-400")}
          onClick={toggleFindReplace}
          title="Find & Replace (Ctrl+H)"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Find</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className={cn("h-8 text-xs gap-1.5", showChat ? "text-indigo-400" : "text-gray-400")}
          onClick={() => setShowChat((v) => !v)}
        >
          <Bot className="h-3.5 w-3.5" />
          AI
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-2 text-gray-400 hover:text-white"
          onClick={() => setShowShortcuts(true)}
          title="Keyboard shortcuts"
        >
          <HelpCircle className="h-4 w-4" />
        </Button>
        <SettingsPanel
          settings={settings}
          email={user?.email}
          onSettingsChange={(updated) => {
            setSettings(updated);
            saveSettings(updated);
          }}
        />
      </header>

      {/* Custom Find & Replace panel */}
      {showFindReplace && (
        <div className={cn("shrink-0 border-b px-3 py-2 flex flex-col gap-2", headerClasses)} style={{ borderColor: "var(--accent-600, #4f46e5)" }}>
          {/* Find row */}
          <div className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-gray-500 shrink-0" />
            <input
              ref={findInputRef}
              value={findQuery}
              onChange={(e) => setFindQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.shiftKey ? goToMatch("prev") : goToMatch("next"); }
                if (e.key === "Escape") toggleFindReplace();
              }}
              placeholder="Find…"
              className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-0.5 text-xs text-white placeholder:text-gray-500 outline-none focus:border-indigo-500"
              style={{ minWidth: 0 }}
            />
            {/* Match count */}
            <span className="text-xs text-gray-500 whitespace-nowrap shrink-0 w-16 text-right">
              {findQuery ? (findMatchCount === 0 ? "No results" : `${currentMatchIdx + 1} of ${findMatchCount}`) : ""}
            </span>
            {/* Prev / Next */}
            <button onClick={() => goToMatch("prev")} disabled={!findMatchCount} className="h-6 w-6 flex items-center justify-center rounded text-gray-400 hover:text-white hover:bg-gray-700 disabled:opacity-30 text-xs">‹</button>
            <button onClick={() => goToMatch("next")} disabled={!findMatchCount} className="h-6 w-6 flex items-center justify-center rounded text-gray-400 hover:text-white hover:bg-gray-700 disabled:opacity-30 text-xs">›</button>
            {/* Toggle Replace */}
            <button
              onClick={() => setShowReplaceInput(v => !v)}
              className={cn("text-xs px-2 py-0.5 rounded border transition-colors", showReplaceInput ? "border-indigo-500 text-indigo-300 bg-indigo-900/30" : "border-gray-700 text-gray-400 hover:border-gray-500")}
            >
              Replace
            </button>
            {/* Close */}
            <button onClick={toggleFindReplace} className="h-6 w-6 flex items-center justify-center rounded text-gray-500 hover:text-white hover:bg-gray-700">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {/* Replace row */}
          {showReplaceInput && (
            <div className="flex items-center gap-2 pl-5">
              <input
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") doReplace(); if (e.key === "Escape") toggleFindReplace(); }}
                placeholder="Replace with…"
                className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-0.5 text-xs text-white placeholder:text-gray-500 outline-none focus:border-indigo-500"
                style={{ minWidth: 0 }}
              />
              <button
                onClick={doReplace}
                disabled={!findMatchCount}
                className="text-xs px-2 py-0.5 rounded border border-gray-700 text-gray-300 hover:border-gray-500 hover:text-white disabled:opacity-30 transition-colors"
              >
                Replace
              </button>
              <button
                onClick={doReplaceAll}
                disabled={!findMatchCount}
                className="text-xs px-2 py-0.5 rounded border border-gray-700 text-gray-300 hover:border-gray-500 hover:text-white disabled:opacity-30 transition-colors"
              >
                All
              </button>
            </div>
          )}
        </div>
      )}

      {/* Keyboard shortcuts modal */}
      {showShortcuts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setShowShortcuts(false)}>
          <div className="bg-gray-900 border border-gray-700 rounded-xl shadow-2xl p-6 w-96 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-white font-semibold">
                <Keyboard className="h-4 w-4 text-indigo-400" />
                Keyboard Shortcuts
              </div>
              <button onClick={() => setShowShortcuts(false)} className="text-gray-400 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-1 text-sm">
              {[
                ["Ctrl + S", "Save document"],
                ["Ctrl + Enter", "Compile preview"],
                ["Ctrl + H", "Find & Replace"],
                ["Ctrl + /", "Toggle line comment"],
                ["Ctrl + Z", "Undo"],
                ["Ctrl + Y / Ctrl + Shift + Z", "Redo"],
                ["Ctrl + Shift + F", "Format document"],
                ["Ctrl + D", "Select next occurrence"],
                ["Alt + ↑ / ↓", "Move line up/down"],
                ["Ctrl + G", "Go to line"],
                ["Ctrl + F", "Find"],
                ["F11", "Toggle fullscreen"],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between py-1.5 border-b border-gray-800">
                  <span className="text-gray-400 text-xs">{desc}</span>
                  <kbd className="text-xs bg-gray-800 border border-gray-600 rounded px-1.5 py-0.5 text-gray-200 font-mono whitespace-nowrap">{key}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main content — desktop: side-by-side panels; mobile: single active panel */}
      <div className="flex flex-1 overflow-hidden">
        {/* Monaco editor */}
        <div className={cn(
          "flex flex-col overflow-hidden border-r border-gray-800",
          /* Mobile: only show when active tab is editor */
          "max-sm:w-full",
          activeMobileTab !== "editor" && "max-sm:hidden",
          /* Desktop: width based on which panels are visible */
          {
            "sm:w-full": !showPreview && !showChat,
            "sm:w-1/2": showPreview && !showChat,
            "sm:w-1/3": showPreview && showChat,
            "sm:w-2/3": !showPreview && showChat,
          }
        )}>
          <Editor
            language="latex"
            theme="latex-dark"
            onMount={handleEditorMount}
            options={{
              fontSize: settings.fontSize,
              fontFamily: settings.fontFamily,
              lineNumbers: (settings.lineNumbers ?? "on") as monacoEditor.editor.LineNumbersType,
              wordWrap: settings.wordWrap ? "on" : "off",
              minimap: { enabled: settings.showMinimap ?? false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: settings.tabSize,
              lineHeight: ({ compact: 1.4, normal: 1.7, relaxed: 2.1 }[settings.lineHeight]) * settings.fontSize,
              renderWhitespace: "none",
              suggestOnTriggerCharacters: true,
            }}
          />
          {/* Stats bar */}
          <div className={cn("shrink-0 flex items-center gap-4 px-3 py-0.5 text-xs border-t", settings.theme === "light" ? "bg-gray-100 border-gray-200 text-gray-500" : "bg-gray-900 border-gray-800 text-gray-500")}>
            <span>{docStats.lines} lines</span>
            <span>{docStats.words} words</span>
            <span>{docStats.chars} chars</span>
          </div>
        </div>

        {/* Preview pane */}
        {showPreview && (
          <div className={cn(
            "flex flex-col overflow-hidden border-r border-gray-800 bg-white",
            "max-sm:w-full",
            activeMobileTab !== "preview" && "max-sm:hidden",
            {
              "sm:w-1/2": !showChat,
              "sm:w-1/3": showChat,
            }
          )}>
            <div className="text-xs text-gray-500 bg-gray-100 border-b border-gray-200 px-3 py-1.5 flex items-center justify-between">
              <span>Preview</span>
              {compiling && <Loader2 className="h-3 w-3 animate-spin text-indigo-500" />}
            </div>
            <iframe
              ref={previewRef}
              className="flex-1 w-full border-0"
              srcDoc={previewHtml || "<html><body style='font-family:serif;padding:40px;color:#666'>Click Compile to preview your document</body></html>"}
              sandbox="allow-scripts"
              title="LaTeX Preview"
            />
          </div>
        )}

        {/* AI Chat panel */}
        {showChat && (
          <div className={cn(
            "flex flex-col overflow-hidden",
            "max-sm:w-full",
            activeMobileTab !== "ai" && "max-sm:hidden",
            chatPanelClasses,
            showPreview ? "sm:w-1/3" : "sm:w-full sm:max-w-md"
          )}>
            <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-200">
                <Bot className="h-4 w-4" style={{ color: "var(--accent-400, #818cf8)" }} />
                NovaTeX AI
              </div>
              <button onClick={() => setShowChat(false)} className="text-gray-500 hover:text-gray-300 sm:block hidden">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-sm">
              {chatMessages.length === 0 && (
                <div className="text-gray-500 text-center text-xs py-6">
                  <Bot className="h-8 w-8 mx-auto mb-2 text-gray-700" />
                  Ask NovaTeX AI to help with LaTeX syntax, equations, formatting, or document structure.
                </div>
              )}
              {chatMessages.map((msg, i) => (
                <div key={i} className={cn("max-w-full", msg.role === "user" ? "flex justify-end" : "")}>
                  {msg.role === "user" ? (
                    <div className="text-white px-3 py-2 rounded-xl rounded-tr-sm max-w-[85%] text-xs leading-relaxed" style={{ backgroundColor: "var(--accent-600, #4f46e5)" }}>
                      {msg.content}
                    </div>
                  ) : (
                    <div>
                      <div className="bg-gray-800 text-gray-200 px-3 py-2 rounded-xl rounded-tl-sm text-xs leading-relaxed whitespace-pre-wrap font-mono">
                        {msg.content || <Loader2 className="h-3 w-3 animate-spin inline" />}
                      </div>
                      {msg.content.includes("```latex") && (
                        <div className="flex flex-wrap gap-2 mt-1.5">
                          <button
                            onClick={() => applyCodeBlockAppend(msg.content)}
                            className="text-xs px-2 py-1 rounded-md bg-gray-800 border border-gray-700 text-indigo-300 hover:bg-indigo-900/40 hover:border-indigo-600 transition-colors"
                          >
                            + Append to document
                          </button>
                          <button
                            onClick={() => applyCodeBlockReplace(msg.content)}
                            className="text-xs px-2 py-1 rounded-md bg-gray-800 border border-gray-700 text-gray-400 hover:bg-gray-700 hover:text-white transition-colors"
                          >
                            Replace document
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Input */}
            <div className="p-3 border-t border-gray-800">
              <div className="flex gap-2">
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleChatSend()}
                  placeholder="Ask NovaTeX AI about LaTeX..."
                  className="text-xs bg-gray-800 border-gray-700 text-white placeholder:text-gray-500 h-8"
                  disabled={chatLoading}
                />
                <Button
                  size="sm"
                  className="h-8 w-8 p-0 shrink-0 hover:opacity-90"
                  style={{ backgroundColor: "var(--accent-600, #4f46e5)" }}
                  onClick={handleChatSend}
                  disabled={chatLoading || !chatInput.trim()}
                >
                  {chatLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile bottom tab bar — only visible on small screens */}
      <div className="sm:hidden shrink-0 flex border-t border-gray-800 bg-gray-900">
        <button
          onClick={() => setActiveMobileTab("editor")}
          className={cn("flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px] transition-colors", activeMobileTab === "editor" ? "text-indigo-400" : "text-gray-500")}
        >
          <FileText className="h-4 w-4" />
          Editor
        </button>
        <button
          onClick={() => { setActiveMobileTab("preview"); if (!showPreview) setShowPreview(true); }}
          className={cn("flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px] transition-colors", activeMobileTab === "preview" ? "text-indigo-400" : "text-gray-500")}
        >
          <Eye className="h-4 w-4" />
          Preview
        </button>
        <button
          onClick={() => { setActiveMobileTab("ai"); if (!showChat) setShowChat(true); }}
          className={cn("flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px] transition-colors", activeMobileTab === "ai" ? "text-indigo-400" : "text-gray-500")}
        >
          <Bot className="h-4 w-4" />
          AI
        </button>
      </div>
    </div>
  );
}
