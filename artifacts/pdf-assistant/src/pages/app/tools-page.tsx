import React from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { 
  FileText, Scissors, FileType2, Lock, Unlock, Zap, Image, Files, RotateCw, Trash2, EyeOff,
  Presentation, Table2, FileSpreadsheet, FileImage, ScanLine, Layers, Crop, Sun, Droplets, Maximize2,
  FlipHorizontal, AlignJustify, Eraser, ArrowRight
} from "lucide-react";
import { useLocation } from "wouter";
import { useCreateOpenaiConversation } from "@workspace/api-client-react";
import { motion } from "framer-motion";

const CATEGORIES = [
  {
    name: "Organize",
    emoji: "📑",
    color: "from-blue-500 to-indigo-600",
    iconColor: "text-blue-400",
    bgColor: "from-blue-500/15 to-indigo-600/10",
    borderHover: "hover:border-blue-500/30",
    tools: [
      { name: "Merge PDF", icon: Files, desc: "Combine multiple PDFs into one file", prompt: "I want to merge multiple PDFs into one", example: "3 files → 1 PDF" },
      { name: "Split PDF", icon: Scissors, desc: "Extract pages or separate a PDF", prompt: "Split my PDF", example: "24-page PDF → 3 docs" },
      { name: "Rotate PDF", icon: RotateCw, desc: "Rotate pages left or right", prompt: "Rotate my PDF pages", example: "Sideways → upright" },
      { name: "Delete Pages", icon: Trash2, desc: "Remove unwanted pages from a PDF", prompt: "Delete pages from my PDF", example: "20 pages → 15 pages" },
    ]
  },
  {
    name: "Convert — PDF",
    emoji: "🔄",
    color: "from-violet-500 to-purple-600",
    iconColor: "text-violet-400",
    bgColor: "from-violet-500/15 to-purple-600/10",
    borderHover: "hover:border-violet-500/30",
    tools: [
      { name: "PDF to Word", icon: FileText, desc: "Convert PDF to editable DOCX", prompt: "Convert my PDF to Word document", example: "PDF → editable .docx" },
      { name: "PDF to JPG", icon: FileImage, desc: "Convert each page to a JPG image", prompt: "Convert my PDF pages to JPG images", example: "5-page PDF → 5 JPGs" },
      { name: "PDF to PNG", icon: Image, desc: "Convert each page to a PNG image", prompt: "Convert my PDF pages to PNG images", example: "5-page PDF → 5 PNGs" },
      { name: "Word to PDF", icon: FileType2, desc: "Convert DOC/DOCX to PDF", prompt: "Convert my Word document to PDF", example: ".docx → print-ready PDF" },
    ]
  },
  {
    name: "Convert — Office",
    emoji: "🏢",
    color: "from-emerald-500 to-teal-600",
    iconColor: "text-emerald-400",
    bgColor: "from-emerald-500/15 to-teal-600/10",
    borderHover: "hover:border-emerald-500/30",
    tools: [
      { name: "PowerPoint to PDF", icon: Presentation, desc: "Convert PPTX presentation to PDF", prompt: "Convert my PowerPoint to PDF", example: ".pptx → shareable PDF" },
      { name: "PowerPoint to PNG", icon: FileImage, desc: "Export each slide as a PNG image", prompt: "Convert my PowerPoint slides to PNG images", example: "10 slides → 10 PNGs" },
      { name: "Excel to PDF", icon: FileSpreadsheet, desc: "Convert XLSX spreadsheet to PDF", prompt: "Convert my Excel spreadsheet to PDF", example: ".xlsx → formatted PDF" },
      { name: "Excel to CSV", icon: Table2, desc: "Export each sheet as a separate CSV", prompt: "Convert my Excel file to CSV", example: "3 sheets → 3 CSVs" },
      { name: "Word to Text", icon: FileText, desc: "Extract plain text from DOC/DOCX files", prompt: "Convert my Word document to plain text", example: ".docx → plain .txt" },
      { name: "PDF to DOCX", icon: FileType2, desc: "Convert PDF to an editable Word document", prompt: "Convert my PDF to a Word DOCX file", example: "PDF → editable Word" },
    ]
  },
  {
    name: "Security & Edit",
    emoji: "🔐",
    color: "from-amber-500 to-orange-600",
    iconColor: "text-amber-400",
    bgColor: "from-amber-500/15 to-orange-600/10",
    borderHover: "hover:border-amber-500/30",
    tools: [
      { name: "Protect PDF", icon: Lock, desc: "Add a password to your PDF", prompt: "Add password protection to my PDF", example: "Open → 🔒 password-locked" },
      { name: "Unlock PDF", icon: Unlock, desc: "Remove passwords from PDFs", prompt: "Remove the password from my PDF", example: "🔒 locked → 🔓 unlocked" },
      { name: "Redact PDF", icon: EyeOff, desc: "Permanently blackout sensitive text", prompt: "Redact sensitive content from my PDF", example: "Sensitive text → ████" },
      { name: "AI OCR", icon: ScanLine, desc: "Make scanned PDFs text-searchable", prompt: "Extract text from my scanned PDF using OCR", example: "Image scan → searchable text" },
    ]
  },
  {
    name: "Image Tools",
    emoji: "🖼️",
    color: "from-rose-500 to-pink-600",
    iconColor: "text-rose-400",
    bgColor: "from-rose-500/15 to-pink-600/10",
    borderHover: "hover:border-rose-500/30",
    tools: [
      { name: "Remove Background", icon: Eraser, desc: "AI-powered background removal", prompt: "Remove the background from my image", example: "Photo → transparent PNG" },
      { name: "Convert Image", icon: Layers, desc: "Convert between PNG, JPG, WebP, GIF…", prompt: "Convert my image format", example: "PNG → WebP (−60% size)" },
      { name: "Resize Image", icon: Maximize2, desc: "Scale image to specific dimensions", prompt: "Resize my image", example: "4K → 800×600 px" },
      { name: "Crop Image", icon: Crop, desc: "Trim image to a specific area", prompt: "Crop my image", example: "1920×1080 → 800×800" },
      { name: "Grayscale", icon: FileText, desc: "Convert image to black & white", prompt: "Convert my image to grayscale", example: "Color → monochrome" },
      { name: "Blur Image", icon: Droplets, desc: "Apply a blur effect to an image", prompt: "Blur my image", example: "Sharp → soft blur" },
      { name: "Sharpen Image", icon: Sun, desc: "Enhance and sharpen image clarity", prompt: "Sharpen my image", example: "Blurry → crisp & clear" },
      { name: "Flip Image", icon: FlipHorizontal, desc: "Mirror image horizontally or vertically", prompt: "Flip my image", example: "→ mirror-flipped" },
    ]
  },
  {
    name: "Advanced",
    emoji: "⚡",
    color: "from-cyan-500 to-sky-600",
    iconColor: "text-cyan-400",
    bgColor: "from-cyan-500/15 to-sky-600/10",
    borderHover: "hover:border-cyan-500/30",
    tools: [
      { name: "Watermark PDF", icon: FileText, desc: "Add custom text watermark overlay", prompt: "Add a watermark to my PDF", example: "PDF → branded watermark" },
      { name: "Page Numbers", icon: AlignJustify, desc: "Add page numbers to your PDF", prompt: "Add page numbers to my PDF", example: "Unnumbered → Page 1/24" },
      { name: "Images to PDF", icon: Files, desc: "Merge multiple images into one PDF", prompt: "Merge my images into a single PDF", example: "8 images → 1 PDF" },
      { name: "OCR Image", icon: Zap, desc: "Extract text from any image or photo", prompt: "Extract text from my image using OCR", example: "Photo of text → plain text" },
    ]
  }
];

export default function ToolsPage() {
  const [, setLocation] = useLocation();
  const createChat = useCreateOpenaiConversation();

  const handleUseTool = async (prompt: string, toolName: string) => {
    try {
      const chat = await createChat.mutateAsync({ data: { title: `Tool: ${toolName}` } });
      setLocation(`/chat?id=${chat.id}&msg=${encodeURIComponent(prompt)}`);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto p-6 md:p-10">
        <div className="max-w-6xl mx-auto space-y-12 pb-20">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <h1 className="text-3xl font-display font-bold text-white mb-2">Tools Library</h1>
            <p className="text-muted-foreground text-lg">
              Explore all available capabilities — PDF, Office, and image processing. Click any card to start with the AI.
            </p>
          </motion.div>

          {CATEGORIES.map((cat, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06, duration: 0.4 }}
              className="space-y-5"
            >
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${cat.color} flex items-center justify-center text-base shadow-lg`}>
                  {cat.emoji}
                </span>
                {cat.name}
                <span className="text-sm font-normal text-white/30">({cat.tools.length})</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {cat.tools.map((tool, i) => (
                  <motion.button
                    key={i}
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.06 + i * 0.03 }}
                    onClick={() => handleUseTool(tool.prompt, tool.name)}
                    className={`glass-card p-5 rounded-2xl text-left border border-white/8 ${cat.borderHover} transition-all duration-300 group relative overflow-hidden`}
                  >
                    {/* Hover glow overlay */}
                    <div className={`absolute inset-0 bg-gradient-to-br ${cat.color} opacity-0 group-hover:opacity-[0.07] rounded-2xl transition-opacity duration-300 pointer-events-none`} />
                    {/* Arrow */}
                    <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-all duration-200 translate-x-1 group-hover:translate-x-0">
                      <ArrowRight className={`w-3.5 h-3.5 ${cat.iconColor}`} />
                    </div>
                    <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${cat.color} opacity-80 group-hover:opacity-100 flex items-center justify-center mb-4 group-hover:scale-110 transition-all duration-300 shadow-lg`}>
                      <tool.icon className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-sm font-bold text-white mb-1.5">{tool.name}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed group-hover:text-white/55 transition-colors line-clamp-2">
                      {tool.desc}
                    </p>
                    {/* Before/after example — slides up on hover */}
                    <div className="mt-3 overflow-hidden max-h-0 group-hover:max-h-12 transition-all duration-300 ease-out">
                      <div className={`flex items-center gap-1.5 text-[11px] font-semibold ${cat.iconColor} bg-white/5 rounded-lg px-2.5 py-1.5 border border-white/8`}>
                        <span className="opacity-70">e.g.</span>
                        <span className="opacity-90">{tool.example}</span>
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
