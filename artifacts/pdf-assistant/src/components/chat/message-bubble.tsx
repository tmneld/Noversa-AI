import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Sparkles, FileText, FileSpreadsheet, Presentation, File, Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import type { OpenaiMessage } from "@workspace/api-client-react";
import type { CitationMap } from "@/hooks/use-chat-stream";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

interface AttachedFileInfo {
  id: number;
  filename: string;
}

function parseAttachedFiles(content: string): AttachedFileInfo[] {
  const regex = /\[User uploaded a file with ID: (\d+), filename: ([^\],]+)/g;
  const results: AttachedFileInfo[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(content)) !== null) {
    results.push({ id: parseInt(m[1], 10), filename: m[2].trim() });
  }
  return results;
}

function stripFileTags(content: string): string {
  return content.replace(/\[User uploaded a file with ID: \d+[^\]]*\]/g, "").trim();
}

function isImageFile(filename: string): boolean {
  return /\.(png|jpe?g|gif|webp|bmp|tiff?|svg)$/i.test(filename);
}

function isPdfFile(filename: string): boolean {
  return /\.pdf$/i.test(filename);
}

function FileIcon({ filename }: { filename: string }) {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (["pdf"].includes(ext)) return <FileText className="w-4 h-4 text-red-300" />;
  if (["xlsx", "xls", "csv"].includes(ext)) return <FileSpreadsheet className="w-4 h-4 text-green-300" />;
  if (["pptx", "ppt"].includes(ext)) return <Presentation className="w-4 h-4 text-orange-300" />;
  if (["doc", "docx"].includes(ext)) return <FileText className="w-4 h-4 text-blue-300" />;
  return <File className="w-4 h-4 text-slate-300" />;
}

function PdfThumbnailChip({
  file,
  onPreview,
}: {
  file: AttachedFileInfo;
  onPreview?: (fileId: number, filename: string) => void;
}) {
  const [thumbError, setThumbError] = useState(false);
  const thumbUrl = `${BASE_URL}/api/files/${file.id}/thumbnail?page=1`;

  if (thumbError) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 max-w-[200px]">
        <FileIcon filename={file.filename} />
        <span className="text-xs text-white/90 truncate leading-tight" dir="auto">{file.filename}</span>
      </div>
    );
  }

  return (
    <button
      onClick={() => onPreview?.(file.id, file.filename)}
      className="relative rounded-xl overflow-hidden border border-white/20 shadow-md flex-shrink-0 bg-black/20 group"
      style={{ width: 72, height: 88 }}
      title={file.filename}
    >
      <img
        src={thumbUrl}
        alt={file.filename}
        className="w-full h-full object-cover"
        loading="lazy"
        onError={() => setThumbError(true)}
      />
      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
        <span className="text-[9px] text-white font-medium text-center px-1 leading-tight" dir="auto">
          {file.filename.slice(0, 20)}
        </span>
      </div>
    </button>
  );
}

function FileChip({
  file,
  onPreview,
}: {
  file: AttachedFileInfo;
  onPreview?: (fileId: number, filename: string) => void;
}) {
  if (isImageFile(file.filename)) {
    return (
      <button
        onClick={() => onPreview?.(file.id, file.filename)}
        className="relative rounded-xl overflow-hidden border border-white/20 shadow-md w-20 h-20 flex-shrink-0 bg-black/20 group"
        title={file.filename}
      >
        <img
          src={`${BASE_URL}/api/files/${file.id}/download`}
          alt={file.filename}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <span className="text-[9px] text-white font-medium text-center px-1 leading-tight">{file.filename.slice(0, 20)}</span>
        </div>
      </button>
    );
  }

  if (isPdfFile(file.filename)) {
    return <PdfThumbnailChip file={file} onPreview={onPreview} />;
  }

  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 max-w-[200px]">
      <FileIcon filename={file.filename} />
      <span className="text-xs text-white/90 truncate leading-tight" dir="auto">{file.filename}</span>
    </div>
  );
}

function parseOptions(content: string): { options: string[]; text: string } {
  const regex = /\[OPTIONS:(\[[\s\S]*?\])\]/;
  const match = content.match(regex);
  if (!match) return { options: [], text: content };
  try {
    const options = JSON.parse(match[1]) as string[];
    const text = content.replace(match[0], "").replace(/\n{3,}/g, "\n\n").trim();
    return { options, text };
  } catch {
    return { options: [], text: content.replace(match[0] ?? "", "").trim() };
  }
}

// Split text at [n] citation markers and return segments interleaved with citation buttons
function renderTextWithCitations(
  text: string,
  citations: CitationMap,
  onCitationClick?: (fileId: number, page?: number) => void,
): React.ReactNode {
  if (!onCitationClick || Object.keys(citations).length === 0) return text;
  const parts = text.split(/(\[\d+(?:,?\s*p(?:ages?|\.)?\.?\s*\d+)?\])/g);
  if (parts.length <= 1) return text;
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[(\d+)(?:,?\s*p(?:ages?|\.)?\.?\s*(\d+))?\]$/);
        if (m) {
          const num = m[1];
          const pg = m[2] ? parseInt(m[2], 10) : undefined;
          const cit = citations[num];
          if (cit) {
            return (
              <sup key={i} className="inline">
                <button
                  onClick={() => onCitationClick(cit.fileId, pg ?? cit.page)}
                  className="text-indigo-400 hover:text-indigo-300 font-semibold text-[10px] px-0.5 hover:underline transition-colors align-super"
                  title={`Open source file${(pg ?? cit.page) ? ` at page ${pg ?? cit.page}` : ""}`}
                >
                  [{num}]
                </button>
              </sup>
            );
          }
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
}

interface MessageBubbleProps {
  message: Pick<OpenaiMessage, "role" | "content">;
  isStreaming?: boolean;
  userInitial?: string;
  showChoices?: boolean;
  onChoiceSelect?: (choice: string) => void;
  citations?: CitationMap;
  onCitationClick?: (fileId: number, page?: number) => void;
  onFilePreview?: (fileId: number, filename: string) => void;
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 px-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-current opacity-60"
          animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard not available
    }
  };

  return (
    <button
      onClick={handleCopy}
      className="flex-shrink-0 p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-colors"
      title={copied ? "تم النسخ!" : "نسخ الرد"}
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-400" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
    </button>
  );
}

export function MessageBubble({
  message,
  isStreaming,
  userInitial = "U",
  showChoices,
  onChoiceSelect,
  citations = {},
  onCitationClick,
  onFilePreview,
}: MessageBubbleProps) {
  const isUser = message.role === "user";
  const isEmpty = !message.content && isStreaming;

  const rawContent = message.content || "";
  const attachedFiles = isUser ? parseAttachedFiles(rawContent) : [];
  const strippedContent = isUser ? stripFileTags(rawContent) : rawContent;

  const { options, text: displayContent } = isUser
    ? { options: [], text: strippedContent }
    : parseOptions(strippedContent);

  const shouldShowChoices = showChoices && options.length > 0 && !isStreaming;

  const imageFiles = attachedFiles.filter((f) => isImageFile(f.filename));
  const nonImageFiles = attachedFiles.filter((f) => !isImageFile(f.filename));

  const hasCitations = !isUser && Object.keys(citations).length > 0 && !!onCitationClick;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className={cn(
        "flex w-full px-4 md:px-8 py-2",
        isUser ? "justify-end" : "justify-start"
      )}
    >
      <div className={cn(
        "flex items-end gap-2.5 max-w-[76%]",
        isUser ? "flex-row-reverse" : "flex-row"
      )}>
        {/* Avatar */}
        <motion.div
          className="flex-shrink-0 mb-1"
          whileHover={{ scale: 1.08 }}
          transition={{ type: "spring", stiffness: 500, damping: 25 }}
        >
          {isUser ? (
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 via-violet-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold shadow-lg shadow-indigo-500/30 border border-white/15 ring-1 ring-inset ring-white/10">
              {userInitial}
            </div>
          ) : (
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-700 flex items-center justify-center shadow-lg shadow-indigo-500/30 border border-white/10 ring-1 ring-inset ring-white/10">
              <Sparkles className="w-4 h-4 text-white/90" />
            </div>
          )}
        </motion.div>

        {/* Bubble + choices + copy button */}
        <div className={cn("flex flex-col gap-2", isUser ? "items-end" : "items-start")}>
          <div className={cn(
            "relative rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-lg",
            isUser
              ? "bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 text-white rounded-br-sm shadow-indigo-500/25 border border-indigo-400/10"
              : "bg-white/[0.04] backdrop-blur-sm border border-white/[0.07] text-slate-100 rounded-bl-sm shadow-black/40 ring-1 ring-inset ring-white/[0.03]"
          )}>
            {/* Image thumbnails grid */}
            {imageFiles.length > 0 && (
              <div className={cn(
                "mb-2 flex flex-wrap gap-2",
                imageFiles.length === 1 ? "justify-end" : ""
              )}>
                {imageFiles.map((f) => (
                  <FileChip key={f.id} file={f} onPreview={onFilePreview} />
                ))}
              </div>
            )}

            {/* Non-image file chips (PDFs get thumbnail treatment) */}
            {nonImageFiles.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {nonImageFiles.map((f) => (
                  <FileChip key={f.id} file={f} onPreview={onFilePreview} />
                ))}
              </div>
            )}

            {isEmpty ? (
              <TypingDots />
            ) : (
              <div className={cn(
                "prose max-w-none text-sm",
                isUser
                  ? "prose-invert prose-p:text-white/95 prose-strong:text-white prose-code:text-white/80 prose-pre:bg-black/20"
                  : "prose-invert prose-p:text-slate-100 prose-strong:text-white prose-code:bg-white/10 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-pre:bg-black/30"
              )}>
                {displayContent && (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={hasCitations ? {
                      p: ({ children }) => (
                        <p>
                          {React.Children.map(children, (child) => {
                            if (typeof child !== "string") return child;
                            return renderTextWithCitations(child, citations, onCitationClick);
                          })}
                        </p>
                      ),
                      li: ({ children }) => (
                        <li>
                          {React.Children.map(children, (child) => {
                            if (typeof child !== "string") return child;
                            return renderTextWithCitations(child, citations, onCitationClick);
                          })}
                        </li>
                      ),
                    } : undefined}
                  >
                    {displayContent}
                  </ReactMarkdown>
                )}
                {isStreaming && message.content && (
                  <span className="inline-block w-0.5 h-3.5 ml-0.5 bg-current animate-pulse align-middle rounded-full opacity-80" />
                )}
              </div>
            )}
          </div>

          {/* Interactive choice buttons */}
          {shouldShowChoices && onChoiceSelect && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.25 }}
              className="flex flex-wrap gap-2 max-w-sm"
            >
              {options.map((opt, i) => (
                <button
                  key={i}
                  onClick={() => onChoiceSelect(opt)}
                  className="px-3.5 py-2 rounded-xl text-sm font-medium border border-indigo-500/40 bg-indigo-500/10 text-indigo-200 hover:bg-indigo-500/25 hover:border-indigo-400/60 hover:text-white transition-all duration-150 shadow-sm"
                  dir="auto"
                >
                  {opt}
                </button>
              ))}
            </motion.div>
          )}

          {/* Copy button — only for AI messages that have text and are not streaming */}
          {!isUser && displayContent && !isStreaming && (
            <div className="px-1">
              <CopyButton text={displayContent} />
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
