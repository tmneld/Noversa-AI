import React, { useState, useEffect, useRef, useCallback } from "react";
import { X, Download, ExternalLink, MessageSquare, Plus, Trash2, ChevronLeft, ChevronRight, StickyNote, Highlighter, Loader2, ZoomIn, ZoomOut, History, ChevronDown, User, Send, GitBranch } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Annotation {
  id: number;
  fileId: number;
  userId: number;
  type: "highlight" | "sticky_note";
  content: string;
  color: string;
  pageNumber: number | null;
  quote: string | null;
  createdAt: string;
  updatedAt: string;
}

interface FileComment {
  id: number;
  fileId: number;
  userId: number;
  body: string;
  parentId: number | null;
  createdAt: string;
  updatedAt: string;
  authorName: string | null;
  authorEmail: string | null;
}

interface FileVersion {
  id: number;
  original_name: string;
  display_name: string | null;
  version_label: string | null;
  parent_file_id: number | null;
  created_at: string;
  size_bytes: number;
  mime_type: string;
}

interface SelectionPopup {
  x: number;
  y: number;
  text: string;
  pageNumber: number;
}

interface PdfPreviewModalProps {
  fileId: number | null;
  filename?: string;
  onClose: () => void;
  initialPage?: number;
}

type PanelMode = "annotations" | "comments" | null;

const COLOR_OPTIONS = [
  { value: "yellow", label: "أصفر", bg: "bg-yellow-400" },
  { value: "green", label: "أخضر", bg: "bg-green-400" },
  { value: "blue", label: "أزرق", bg: "bg-blue-400" },
  { value: "red", label: "أحمر", bg: "bg-red-400" },
  { value: "orange", label: "برتقالي", bg: "bg-orange-400" },
  { value: "purple", label: "بنفسجي", bg: "bg-purple-400" },
];

const COLOR_BORDER: Record<string, string> = {
  yellow: "border-yellow-400/40 bg-yellow-400/10",
  green: "border-green-400/40 bg-green-400/10",
  blue: "border-blue-400/40 bg-blue-400/10",
  red: "border-red-400/40 bg-red-400/10",
  orange: "border-orange-400/40 bg-orange-400/10",
  purple: "border-purple-400/40 bg-purple-400/10",
};

const COLOR_DOT: Record<string, string> = {
  yellow: "bg-yellow-400",
  green: "bg-green-400",
  blue: "bg-blue-400",
  red: "bg-red-400",
  orange: "bg-orange-400",
  purple: "bg-purple-400",
};

function extOf(filename?: string): string {
  if (!filename) return "";
  const m = filename.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : "";
}
function isPdf(filename?: string): boolean {
  const e = extOf(filename);
  return !e || e === "pdf";
}
function isImage(filename?: string): boolean {
  return ["png", "jpg", "jpeg", "gif", "webp", "bmp", "tiff", "tif", "svg"].includes(extOf(filename));
}
function isDownloadOnly(filename?: string): boolean {
  return ["zip", "docx", "doc", "pptx", "ppt", "xlsx", "xls", "csv", "txt"].includes(extOf(filename));
}
function formatBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}
function timeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function initials(name: string | null, email: string | null): string {
  if (name) return name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  if (email) return email[0].toUpperCase();
  return "?";
}

export function PdfPreviewModal({ fileId, filename, onClose, initialPage }: PdfPreviewModalProps) {
  const isOpen = fileId !== null;
  const shouldUsePdfViewer = isPdf(filename);
  const shouldUseImageViewer = isImage(filename);
  const downloadOnly = isDownloadOnly(filename);

  // PDF viewer state
  const [pdfBlob, setPdfBlob] = useState<string | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(initialPage ?? 1);
  const [scale, setScale] = useState(1.2);
  const [pdfLoadError, setPdfLoadError] = useState<null | "encrypted" | "generic">(null);
  const pdfContainerRef = useRef<HTMLDivElement>(null);

  // Panel mode
  const [panelMode, setPanelMode] = useState<PanelMode>(null);

  // Annotations state
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [loadingAnnotations, setLoadingAnnotations] = useState(false);
  const [addingAnnotation, setAddingAnnotation] = useState(false);
  const [savingAnnotation, setSavingAnnotation] = useState(false);
  const [deletingAnnotationId, setDeletingAnnotationId] = useState<number | null>(null);
  const [saveAnnotationError, setSaveAnnotationError] = useState<string | null>(null);
  const [deleteAnnotationError, setDeleteAnnotationError] = useState<string | null>(null);

  // Annotation form
  const [newType, setNewType] = useState<"highlight" | "sticky_note">("sticky_note");
  const [newContent, setNewContent] = useState("");
  const [newColor, setNewColor] = useState("yellow");
  const [newPage, setNewPage] = useState("");
  const [newQuote, setNewQuote] = useState("");

  // Text selection popup
  const [selectionPopup, setSelectionPopup] = useState<SelectionPopup | null>(null);
  const currentPageRef = useRef(1);
  useEffect(() => { currentPageRef.current = currentPage; }, [currentPage]);

  // Comments state
  const [comments, setComments] = useState<FileComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [deletingCommentId, setDeletingCommentId] = useState<number | null>(null);
  const [replyToId, setReplyToId] = useState<number | null>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);

  // Version history state
  const [versions, setVersions] = useState<FileVersion[]>([]);
  const [showVersions, setShowVersions] = useState(false);
  const versionsRef = useRef<HTMLDivElement>(null);
  // Which version is currently being previewed (may differ from fileId prop)
  const [viewingVersionId, setViewingVersionId] = useState<number | null>(fileId);
  const [restoringVersionId, setRestoringVersionId] = useState<number | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  // Mention autocomplete
  const [collaborators, setCollaborators] = useState<Array<{ id: number; name: string | null; email: string }>>([]);
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const mentionMenuRef = useRef<HTMLDivElement>(null);

  // Active file ID — may be a historical version the user chose to preview
  const activeFileId = viewingVersionId ?? fileId;
  const url = activeFileId ? `${BASE_URL}/api/files/${activeFileId}/download` : "";

  // Reset viewingVersionId when the modal's root fileId changes
  useEffect(() => {
    setViewingVersionId(fileId);
    setRestoreError(null);
  }, [fileId]);

  // Fetch PDF as blob
  useEffect(() => {
    if (!activeFileId || !shouldUsePdfViewer) return;
    setPdfBlob(null);
    setPdfLoadError(null);
    setCurrentPage(initialPage ?? 1);
    fetch(url, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error("Failed to fetch PDF");
        return r.blob();
      })
      .then((blob) => {
        const objectUrl = URL.createObjectURL(blob);
        setPdfBlob(objectUrl);
      })
      .catch(() => setPdfLoadError("generic"));
    return () => {
      setPdfBlob((prev) => { if (prev) URL.revokeObjectURL(prev); return null; });
    };
  }, [activeFileId, url, shouldUsePdfViewer]);

  // Fetch annotations when annotations panel is opened
  useEffect(() => {
    if (!fileId || panelMode !== "annotations") return;
    setLoadingAnnotations(true);
    fetch(`${BASE_URL}/api/files/${fileId}/annotations`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Annotation[]) => setAnnotations(data))
      .catch(() => setAnnotations([]))
      .finally(() => setLoadingAnnotations(false));
  }, [fileId, panelMode]);

  // Fetch comments when comments panel is opened (use activeFileId so historical
  // version previews load that version's comments, not the root file's).
  useEffect(() => {
    if (!activeFileId || panelMode !== "comments") return;
    setLoadingComments(true);
    fetch(`${BASE_URL}/api/files/${activeFileId}/comments`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data: FileComment[]) => setComments(data))
      .catch(() => setComments([]))
      .finally(() => setLoadingComments(false));
    // Also fetch collaborators for @mention autocomplete
    fetch(`${BASE_URL}/api/files/${activeFileId}/collaborators`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then(setCollaborators)
      .catch(() => setCollaborators([]));
  }, [activeFileId, panelMode]);

  // Fetch versions whenever modal opens for a file
  useEffect(() => {
    if (!fileId) { setVersions([]); return; }
    fetch(`${BASE_URL}/api/files/${fileId}/versions`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data: FileVersion[]) => setVersions(data))
      .catch(() => setVersions([]));
  }, [fileId]);

  // Close version dropdown on outside click
  useEffect(() => {
    if (!showVersions) return;
    const handler = (e: MouseEvent) => {
      if (versionsRef.current && !versionsRef.current.contains(e.target as Node)) {
        setShowVersions(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showVersions]);

  // Text selection handler
  const handleMouseUp = useCallback((e: MouseEvent) => {
    const selection = window.getSelection();
    const text = selection?.toString().trim();
    if (!text || text.length < 2) {
      setSelectionPopup(null);
      return;
    }
    if (!pdfContainerRef.current) return;
    const anchorNode = selection?.anchorNode;
    if (!anchorNode || !pdfContainerRef.current.contains(anchorNode as Node)) return;
    const range = selection?.getRangeAt(0);
    if (!range) return;
    const rect = range.getBoundingClientRect();
    const containerRect = pdfContainerRef.current.getBoundingClientRect();
    setSelectionPopup({
      x: rect.left + rect.width / 2 - containerRect.left,
      y: rect.top - containerRect.top - 8,
      text,
      pageNumber: currentPageRef.current,
    });
  }, []);

  useEffect(() => {
    const container = pdfContainerRef.current;
    if (!container) return;
    container.addEventListener("mouseup", handleMouseUp);
    return () => container.removeEventListener("mouseup", handleMouseUp);
  }, [handleMouseUp, pdfBlob]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectionPopup(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleQuickHighlight = (popup: SelectionPopup) => {
    setPanelMode("annotations");
    setAddingAnnotation(true);
    setNewType("highlight");
    setNewQuote(popup.text);
    setNewContent(`تظليل من الصفحة ${popup.pageNumber}`);
    setNewPage(String(popup.pageNumber));
    setNewColor("yellow");
    setSelectionPopup(null);
    window.getSelection()?.removeAllRanges();
  };

  const handleQuickNote = (popup: SelectionPopup) => {
    setPanelMode("annotations");
    setAddingAnnotation(true);
    setNewType("sticky_note");
    setNewQuote(popup.text);
    setNewContent("");
    setNewPage(String(popup.pageNumber));
    setNewColor("yellow");
    setSelectionPopup(null);
    window.getSelection()?.removeAllRanges();
  };

  const handleSaveAnnotation = async () => {
    if (!fileId || !newContent.trim()) return;
    setSavingAnnotation(true);
    setSaveAnnotationError(null);
    try {
      const body: Record<string, unknown> = {
        type: newType,
        content: newContent.trim(),
        color: newColor,
      };
      if (newPage.trim()) body.pageNumber = parseInt(newPage.trim(), 10);
      if (newQuote.trim()) body.quote = newQuote.trim();
      const res = await fetch(`${BASE_URL}/api/files/${fileId}/annotations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "فشل الحفظ" }));
        throw new Error(err.error || "فشل الحفظ");
      }
      const annotation: Annotation = await res.json();
      setAnnotations((prev) => [annotation, ...prev]);
      setNewContent("");
      setNewPage("");
      setNewQuote("");
      setSaveAnnotationError(null);
      setAddingAnnotation(false);
    } catch (err: any) {
      setSaveAnnotationError(err.message || "تعذّر حفظ التعليق.");
    } finally {
      setSavingAnnotation(false);
    }
  };

  const handleDeleteAnnotation = async (id: number) => {
    setDeletingAnnotationId(id);
    setDeleteAnnotationError(null);
    try {
      const res = await fetch(`${BASE_URL}/api/annotations/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("فشل الحذف");
      setAnnotations((prev) => prev.filter((a) => a.id !== id));
    } catch {
      setDeleteAnnotationError("تعذّر حذف التعليق. حاول مرة أخرى.");
    } finally {
      setDeletingAnnotationId(null);
    }
  };

  const openAnnotationForm = () => {
    setAddingAnnotation(true);
    setNewType("sticky_note");
    setNewContent("");
    setNewColor("yellow");
    setNewPage(currentPage > 1 ? String(currentPage) : "");
    setNewQuote("");
  };

  // Comment handlers
  const handlePostComment = async () => {
    if (!activeFileId || !commentBody.trim()) return;
    setPostingComment(true);
    setCommentError(null);
    try {
      const res = await fetch(`${BASE_URL}/api/files/${activeFileId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: commentBody.trim(), parentId: replyToId ?? null }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Failed to post" }));
        throw new Error(err.error || "Failed to post comment");
      }
      const newComment: FileComment = await res.json();
      setComments((prev) => [...prev, newComment]);
      setCommentBody("");
      setReplyToId(null);
    } catch (err: any) {
      setCommentError(err.message || "Could not post comment. Please try again.");
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (id: number) => {
    setDeletingCommentId(id);
    try {
      const res = await fetch(`${BASE_URL}/api/comments/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete");
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch {
    } finally {
      setDeletingCommentId(null);
    }
  };

  const togglePanel = (mode: "annotations" | "comments") => {
    setPanelMode((prev) => (prev === mode ? null : mode));
    if (mode === "annotations") setAddingAnnotation(false);
    if (mode === "comments") { setReplyToId(null); }
  };

  // Version restore handler
  const handleRestoreVersion = async (versionId: number) => {
    if (!fileId) return;
    setRestoringVersionId(versionId);
    setRestoreError(null);
    try {
      const res = await fetch(`${BASE_URL}/api/files/${fileId}/restore/${versionId}`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Restore failed" }));
        throw new Error(err.error || "Restore failed");
      }
      const newFile: FileVersion = await res.json();
      // Refresh versions list and switch to the restored version
      const updated = await fetch(`${BASE_URL}/api/files/${fileId}/versions`, { credentials: "include" });
      if (updated.ok) setVersions(await updated.json());
      setViewingVersionId(newFile.id);
      setShowVersions(false);
    } catch (err: any) {
      setRestoreError(err.message || "Could not restore version");
    } finally {
      setRestoringVersionId(null);
    }
  };

  // Mention autocomplete helpers
  const mentionSuggestions = collaborators.filter((c) => {
    const q = mentionQuery.toLowerCase();
    return !q || c.email.toLowerCase().includes(q) || (c.name?.toLowerCase() ?? "").includes(q);
  }).slice(0, 5);

  const insertMention = (user: { name: string | null; email: string }) => {
    const cursor = commentInputRef.current?.selectionStart ?? commentBody.length;
    const beforeCursor = commentBody.slice(0, cursor);
    const afterCursor = commentBody.slice(cursor);
    const replaced = beforeCursor.replace(/@[\w.]*$/, `@${user.email} `);
    setCommentBody(replaced + afterCursor);
    setShowMentionMenu(false);
    setTimeout(() => commentInputRef.current?.focus(), 0);
  };

  const handleCommentBodyChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setCommentBody(val);
    const cursor = e.target.selectionStart ?? val.length;
    const beforeCursor = val.slice(0, cursor);
    const match = beforeCursor.match(/@([\w.]*)$/);
    if (match) {
      setMentionQuery(match[1]);
      setShowMentionMenu(true);
    } else {
      setShowMentionMenu(false);
    }
  };

  const hasMultipleVersions = versions.length > 1;
  const currentVersionIndex = versions.findIndex((v) => v.id === (viewingVersionId ?? fileId));
  const versionLabel = currentVersionIndex >= 0 ? `v${currentVersionIndex + 1}` : null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="pdf-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" />

          <motion.div
            key="pdf-modal-content"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="relative z-10 w-full max-w-5xl h-[90vh] flex flex-col rounded-2xl overflow-hidden border border-white/10 shadow-2xl shadow-black/60 bg-[#0f1117]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08] bg-white/[0.03] flex-shrink-0 gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center flex-shrink-0">
                  <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                  </svg>
                </div>
                <span className="text-sm font-semibold text-white truncate" dir="auto">
                  {filename || "معاينة الملف"}
                </span>

                {/* Version badge + dropdown */}
                {hasMultipleVersions && (
                  <div className="relative flex-shrink-0" ref={versionsRef}>
                    <button
                      onClick={() => setShowVersions((v) => !v)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors border ${
                        showVersions
                          ? "bg-violet-600/20 border-violet-500/40 text-violet-300"
                          : "text-slate-400 hover:text-white border-white/[0.08] hover:bg-white/[0.06]"
                      }`}
                    >
                      <GitBranch className="w-3 h-3" />
                      {versionLabel ?? "Version"}
                      <ChevronDown className="w-3 h-3" />
                    </button>

                    <AnimatePresence>
                      {showVersions && (
                        <motion.div
                          initial={{ opacity: 0, y: -4, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -4, scale: 0.96 }}
                          transition={{ duration: 0.12 }}
                          className="absolute left-0 top-full mt-1.5 w-72 bg-[#1a1d2e] border border-white/10 rounded-xl shadow-2xl shadow-black/50 overflow-hidden z-50"
                        >
                          <div className="px-3 py-2 border-b border-white/[0.06]">
                            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Version History</p>
                          </div>
                          <div className="max-h-64 overflow-y-auto">
                            {restoreError && (
                              <div className="px-3 py-2 bg-red-900/20 border-b border-red-500/20">
                                <p className="text-[11px] text-red-400">{restoreError}</p>
                              </div>
                            )}
                            {versions.map((v, idx) => {
                              const isViewingThis = v.id === (viewingVersionId ?? fileId);
                              const isOriginalCurrent = v.id === fileId;
                              return (
                                <div
                                  key={v.id}
                                  className={`px-3 py-2.5 flex items-center gap-2.5 ${
                                    isViewingThis ? "bg-indigo-600/10 border-l-2 border-indigo-500" : "hover:bg-white/[0.04] border-l-2 border-transparent"
                                  }`}
                                >
                                  <div className="flex-shrink-0 w-6 h-6 rounded-md bg-white/[0.06] flex items-center justify-center">
                                    <span className="text-[10px] font-bold text-slate-400">v{idx + 1}</span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-medium text-white truncate">
                                      {v.version_label || v.display_name || v.original_name}
                                    </p>
                                    <p className="text-[10px] text-slate-500 mt-0.5">
                                      {new Date(v.created_at).toLocaleDateString()} · {formatBytes(v.size_bytes)}
                                    </p>
                                  </div>
                                  {isViewingThis ? (
                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                      <span className="text-[10px] font-medium text-indigo-400">Viewing</span>
                                      <a
                                        href={`${BASE_URL}/api/files/${v.id}/download`}
                                        download
                                        onClick={(e) => e.stopPropagation()}
                                        className="text-[10px] text-slate-400 hover:text-sky-300 transition-colors px-1.5 py-0.5 rounded hover:bg-sky-500/10"
                                        title="Download this version"
                                      >
                                        ↓
                                      </a>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                      <button
                                        onClick={(e) => { e.stopPropagation(); setViewingVersionId(v.id); setShowVersions(false); }}
                                        className="text-[10px] text-slate-400 hover:text-indigo-300 transition-colors px-1.5 py-0.5 rounded hover:bg-indigo-500/10"
                                      >
                                        Preview
                                      </button>
                                      {!isOriginalCurrent && (
                                        <button
                                          onClick={(e) => { e.stopPropagation(); handleRestoreVersion(v.id); }}
                                          disabled={restoringVersionId === v.id}
                                          className="text-[10px] text-slate-400 hover:text-emerald-300 transition-colors px-1.5 py-0.5 rounded hover:bg-emerald-500/10 disabled:opacity-40"
                                        >
                                          {restoringVersionId === v.id ? "…" : "Restore"}
                                        </button>
                                      )}
                                      <a
                                        href={`${BASE_URL}/api/files/${v.id}/download`}
                                        download
                                        onClick={(e) => e.stopPropagation()}
                                        className="text-[10px] text-slate-400 hover:text-sky-300 transition-colors px-1.5 py-0.5 rounded hover:bg-sky-500/10"
                                        title="Download this version"
                                      >
                                        ↓
                                      </a>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {/* Annotations toggle */}
                {shouldUsePdfViewer && (
                  <button
                    onClick={() => togglePanel("annotations")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                      panelMode === "annotations"
                        ? "bg-amber-600/20 border-amber-500/40 text-amber-300"
                        : "text-slate-300 hover:text-white hover:bg-white/[0.08] border-white/[0.08]"
                    }`}
                    title="Annotations"
                  >
                    <Highlighter className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Annotations</span>
                    {annotations.length > 0 && (
                      <span className="bg-amber-500/40 text-amber-200 rounded-full px-1.5 text-[10px] font-bold">
                        {annotations.length}
                      </span>
                    )}
                  </button>
                )}

                {/* Comments toggle */}
                <button
                  onClick={() => togglePanel("comments")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                    panelMode === "comments"
                      ? "bg-indigo-600/20 border-indigo-500/40 text-indigo-300"
                      : "text-slate-300 hover:text-white hover:bg-white/[0.08] border-white/[0.08]"
                  }`}
                  title="Comments"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Comments</span>
                  {comments.length > 0 && (
                    <span className="bg-indigo-500/40 text-indigo-200 rounded-full px-1.5 text-[10px] font-bold">
                      {comments.length}
                    </span>
                  )}
                </button>

                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors border border-white/[0.08]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Open</span>
                </a>
                <a
                  href={url}
                  download={filename || "output.pdf"}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </a>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 flex overflow-hidden">
              {/* PDF / content viewer area */}
              <div className="flex-1 flex flex-col overflow-hidden relative">
                {shouldUsePdfViewer ? (
                  <>
                    {/* PDF controls */}
                    {numPages > 0 && (
                      <div className="flex items-center justify-between px-4 py-2 border-b border-white/[0.05] bg-white/[0.02] flex-shrink-0">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={currentPage <= 1}
                            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <span className="text-xs text-slate-400">
                            {currentPage} / {numPages}
                          </span>
                          <button
                            onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                            disabled={currentPage >= numPages}
                            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setScale((s) => Math.max(0.6, s - 0.2))}
                            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                          >
                            <ZoomOut className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-[11px] text-slate-500 w-10 text-center">
                            {Math.round(scale * 100)}%
                          </span>
                          <button
                            onClick={() => setScale((s) => Math.min(2.5, s + 0.2))}
                            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                          >
                            <ZoomIn className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {panelMode === null && (
                          <span className="text-[10px] text-slate-600 italic hidden sm:block">
                            Select text to annotate
                          </span>
                        )}
                      </div>
                    )}

                    {/* PDF pages */}
                    <div
                      ref={pdfContainerRef}
                      className="flex-1 overflow-auto bg-[#1a1d2e] flex flex-col items-center py-4 relative select-text"
                    >
                      {/* Text selection popup */}
                      <AnimatePresence>
                        {selectionPopup && (
                          <motion.div
                            initial={{ opacity: 0, y: 4, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 4, scale: 0.95 }}
                            transition={{ duration: 0.12 }}
                            style={{
                              position: "absolute",
                              left: selectionPopup.x - 72,
                              top: selectionPopup.y - 44,
                              zIndex: 100,
                            }}
                            className="flex items-center gap-1 bg-[#1e2235] border border-white/20 rounded-xl px-1.5 py-1.5 shadow-xl shadow-black/50"
                          >
                            <button
                              onMouseDown={(e) => { e.preventDefault(); handleQuickHighlight(selectionPopup); }}
                              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-amber-300 hover:bg-amber-400/20 transition-colors"
                            >
                              <Highlighter className="w-3 h-3" />
                              Highlight
                            </button>
                            <div className="w-px h-4 bg-white/10" />
                            <button
                              onMouseDown={(e) => { e.preventDefault(); handleQuickNote(selectionPopup); }}
                              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-indigo-300 hover:bg-indigo-400/20 transition-colors"
                            >
                              <StickyNote className="w-3 h-3" />
                              Annotate
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {pdfLoadError ? (
                        <div className="flex flex-col items-center justify-center h-full text-center px-8 gap-3">
                          {pdfLoadError === "encrypted" ? (
                            <>
                              <p className="text-slate-300 text-sm">This file is password-protected and cannot be previewed.</p>
                              <a
                                href={url}
                                download={filename || undefined}
                                className="px-4 py-2 rounded-lg bg-indigo-500 text-white text-sm hover:bg-indigo-600 transition-colors"
                              >
                                Download File
                              </a>
                            </>
                          ) : (
                            <p className="text-slate-500 text-sm">Could not load file. Try opening in a new tab.</p>
                          )}
                        </div>
                      ) : !pdfBlob ? (
                        <div className="flex items-center justify-center h-full">
                          <Loader2 className="w-8 h-8 text-slate-600 animate-spin" />
                        </div>
                      ) : (
                        <Document
                          file={pdfBlob}
                          onLoadSuccess={({ numPages }) => setNumPages(numPages)}
                          onLoadError={(err: unknown) => {
                            const name = (err as { name?: string })?.name ?? "";
                            const msg = String((err as { message?: string })?.message ?? "");
                            const isEncrypted =
                              name === "PasswordException" ||
                              /password/i.test(msg) ||
                              /encrypted/i.test(msg);
                            setPdfLoadError(isEncrypted ? "encrypted" : "generic");
                          }}
                          onPassword={() => setPdfLoadError("encrypted")}
                          loading={
                            <div className="flex items-center justify-center h-64">
                              <Loader2 className="w-8 h-8 text-slate-600 animate-spin" />
                            </div>
                          }
                        >
                          <Page
                            pageNumber={currentPage}
                            scale={scale}
                            renderTextLayer={true}
                            renderAnnotationLayer={true}
                            className="shadow-2xl shadow-black/50"
                          />
                        </Document>
                      )}
                    </div>
                  </>
                ) : shouldUseImageViewer ? (
                  <div className="flex-1 relative bg-[#1a1d2e] flex items-center justify-center overflow-auto p-6">
                    <img
                      src={url}
                      alt={filename || "Image Preview"}
                      className="max-w-full max-h-full object-contain shadow-2xl shadow-black/50"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                      }}
                    />
                  </div>
                ) : downloadOnly ? (
                  <div className="flex-1 relative bg-[#1a1d2e] flex flex-col items-center justify-center text-center px-8 gap-4">
                    <p className="text-slate-300 text-sm">
                      {filename ? `"${filename}" cannot be previewed in the browser.` : "This file cannot be previewed."}
                    </p>
                    <a
                      href={url}
                      download={filename || undefined}
                      className="px-4 py-2 rounded-lg bg-indigo-500 text-white text-sm hover:bg-indigo-600 transition-colors"
                    >
                      Download File
                    </a>
                  </div>
                ) : (
                  <div className="flex-1 relative bg-[#1a1d2e]">
                    <iframe
                      src={url}
                      className="absolute inset-0 w-full h-full border-0"
                      title={filename || "File Preview"}
                    />
                  </div>
                )}
              </div>

              {/* Side panel — Annotations or Comments */}
              <AnimatePresence>
                {panelMode !== null && (
                  <motion.div
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 300, opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    className="flex-shrink-0 h-full border-l border-white/[0.08] bg-[#0f1117] flex flex-col overflow-hidden"
                  >
                    {/* Panel tabs */}
                    <div className="px-3 pt-3 pb-0 border-b border-white/[0.06] flex-shrink-0">
                      <div className="flex gap-1">
                        {shouldUsePdfViewer && (
                          <button
                            onClick={() => setPanelMode("annotations")}
                            className={`flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-medium transition-colors border-b-2 ${
                              panelMode === "annotations"
                                ? "text-amber-300 border-amber-500 bg-amber-500/5"
                                : "text-slate-500 hover:text-white border-transparent hover:border-white/20"
                            }`}
                          >
                            <Highlighter className="w-3 h-3" />
                            Annotations
                            {annotations.length > 0 && (
                              <span className="bg-white/10 text-slate-400 rounded-full px-1.5 text-[10px]">
                                {annotations.length}
                              </span>
                            )}
                          </button>
                        )}
                        <button
                          onClick={() => setPanelMode("comments")}
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-medium transition-colors border-b-2 ${
                            panelMode === "comments"
                              ? "text-indigo-300 border-indigo-500 bg-indigo-500/5"
                              : "text-slate-500 hover:text-white border-transparent hover:border-white/20"
                          }`}
                        >
                          <MessageSquare className="w-3 h-3" />
                          Comments
                          {comments.length > 0 && (
                            <span className="bg-white/10 text-slate-400 rounded-full px-1.5 text-[10px]">
                              {comments.length}
                            </span>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Annotations panel */}
                    {panelMode === "annotations" && (
                      <>
                        <div className="px-4 py-2.5 border-b border-white/[0.04] flex items-center justify-between flex-shrink-0">
                          <span className="text-[11px] text-slate-500">Highlights &amp; sticky notes</span>
                          <button
                            onClick={openAnnotationForm}
                            className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-indigo-300 hover:text-white hover:bg-indigo-600/30 transition-colors border border-indigo-500/30"
                          >
                            <Plus className="w-3 h-3" />
                            Add
                          </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-3 space-y-3">
                          <AnimatePresence>
                            {addingAnnotation && (
                              <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                className="rounded-xl border border-indigo-500/30 bg-indigo-600/10 p-3 space-y-2.5"
                              >
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => setNewType("sticky_note")}
                                    className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                      newType === "sticky_note"
                                        ? "bg-indigo-600/40 text-indigo-200 border border-indigo-500/50"
                                        : "text-slate-400 hover:text-white border border-white/[0.08]"
                                    }`}
                                  >
                                    <StickyNote className="w-3 h-3" />
                                    Note
                                  </button>
                                  <button
                                    onClick={() => setNewType("highlight")}
                                    className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                      newType === "highlight"
                                        ? "bg-amber-600/30 text-amber-200 border border-amber-500/40"
                                        : "text-slate-400 hover:text-white border border-white/[0.08]"
                                    }`}
                                  >
                                    <Highlighter className="w-3 h-3" />
                                    Highlight
                                  </button>
                                </div>

                                {newQuote ? (
                                  <div className="bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2">
                                    <p className="text-[10px] text-slate-500 mb-1">Selected text:</p>
                                    <p className="text-xs text-slate-300 italic line-clamp-3" dir="auto">"{newQuote}"</p>
                                  </div>
                                ) : null}

                                <textarea
                                  value={newContent}
                                  onChange={(e) => setNewContent(e.target.value)}
                                  placeholder={newType === "sticky_note" ? "Write your note…" : "Describe the highlight…"}
                                  rows={3}
                                  autoFocus
                                  className="w-full bg-white/[0.05] border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 resize-none focus:outline-none focus:border-indigo-500/50 focus:bg-white/[0.08] transition-colors"
                                />

                                <input
                                  type="number"
                                  value={newPage}
                                  onChange={(e) => setNewPage(e.target.value)}
                                  placeholder={`Page number (current: ${currentPage})`}
                                  min={1}
                                  max={numPages || undefined}
                                  className="w-full bg-white/[0.05] border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500/50 transition-colors"
                                />

                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] text-slate-500">Color:</span>
                                  {COLOR_OPTIONS.map((c) => (
                                    <button
                                      key={c.value}
                                      onClick={() => setNewColor(c.value)}
                                      title={c.label}
                                      className={`w-5 h-5 rounded-full ${c.bg} transition-all ${
                                        newColor === c.value ? "ring-2 ring-white ring-offset-1 ring-offset-[#0f1117] scale-110" : "opacity-60 hover:opacity-100"
                                      }`}
                                    />
                                  ))}
                                </div>

                                <div className="flex gap-2">
                                  <button
                                    onClick={() => { setAddingAnnotation(false); setNewQuote(""); setNewContent(""); setSaveAnnotationError(null); }}
                                    className="flex-1 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white border border-white/[0.08] hover:border-white/20 transition-colors"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={handleSaveAnnotation}
                                    disabled={!newContent.trim() || savingAnnotation}
                                    className="flex-1 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1.5"
                                  >
                                    {savingAnnotation ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                                    Save
                                  </button>
                                </div>
                                {saveAnnotationError && (
                                  <p className="text-xs text-red-400 mt-1">{saveAnnotationError}</p>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {loadingAnnotations ? (
                            <div className="flex items-center justify-center py-8">
                              <Loader2 className="w-5 h-5 text-slate-500 animate-spin" />
                            </div>
                          ) : annotations.length === 0 && !addingAnnotation ? (
                            <div className="flex flex-col items-center justify-center py-10 text-center px-4">
                              <div className="w-10 h-10 rounded-xl bg-white/[0.04] flex items-center justify-center mb-3">
                                <Highlighter className="w-5 h-5 text-slate-600" />
                              </div>
                              <p className="text-xs text-slate-500 leading-relaxed">
                                Select text in the PDF to highlight it, or click "Add" to write a note.
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {annotations.map((annotation) => (
                                <motion.div
                                  key={annotation.id}
                                  initial={{ opacity: 0, x: 8 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  className={`rounded-xl border p-3 ${COLOR_BORDER[annotation.color] || COLOR_BORDER.yellow}`}
                                >
                                  <div className="flex items-start justify-between gap-2 mb-1.5">
                                    <div className="flex items-center gap-1.5">
                                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${COLOR_DOT[annotation.color] || COLOR_DOT.yellow}`} />
                                      {annotation.type === "highlight" ? (
                                        <Highlighter className="w-3 h-3 text-slate-400" />
                                      ) : (
                                        <StickyNote className="w-3 h-3 text-slate-400" />
                                      )}
                                      {annotation.pageNumber && (
                                        <button
                                          onClick={() => setCurrentPage(annotation.pageNumber!)}
                                          className="text-[10px] text-slate-500 hover:text-indigo-400 transition-colors"
                                        >
                                          p.{annotation.pageNumber}
                                        </button>
                                      )}
                                    </div>
                                    <button
                                      onClick={() => handleDeleteAnnotation(annotation.id)}
                                      disabled={deletingAnnotationId === annotation.id}
                                      className="p-1 rounded-md text-slate-600 hover:text-red-400 hover:bg-red-400/10 transition-colors flex-shrink-0"
                                    >
                                      {deletingAnnotationId === annotation.id ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <Trash2 className="w-3 h-3" />
                                      )}
                                    </button>
                                  </div>
                                  {annotation.quote && (
                                    <p className="text-[11px] text-slate-400 italic border-l-2 border-current pl-2 mb-1.5 leading-relaxed line-clamp-2" dir="auto">
                                      "{annotation.quote}"
                                    </p>
                                  )}
                                  <p className="text-xs text-slate-200 leading-relaxed" dir="auto">
                                    {annotation.content}
                                  </p>
                                  <p className="text-[10px] text-slate-600 mt-1.5">
                                    {new Date(annotation.createdAt).toLocaleDateString()}
                                  </p>
                                </motion.div>
                              ))}
                            </div>
                          )}
                          {deleteAnnotationError && (
                            <p className="text-xs text-red-400 mt-2">{deleteAnnotationError}</p>
                          )}
                        </div>
                      </>
                    )}

                    {/* Comments panel */}
                    {panelMode === "comments" && (
                      <>
                        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
                          {loadingComments ? (
                            <div className="flex items-center justify-center py-8">
                              <Loader2 className="w-5 h-5 text-slate-500 animate-spin" />
                            </div>
                          ) : comments.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 text-center px-4">
                              <div className="w-10 h-10 rounded-xl bg-white/[0.04] flex items-center justify-center mb-3">
                                <MessageSquare className="w-5 h-5 text-slate-600" />
                              </div>
                              <p className="text-xs text-slate-500 leading-relaxed">
                                No comments yet. Add a comment below. Use @email to notify collaborators.
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {comments.filter((c) => c.parentId === null).map((comment) => {
                                const replies = comments.filter((c) => c.parentId === comment.id);
                                return (
                                  <div key={comment.id}>
                                    <CommentBubble
                                      comment={comment}
                                      onDelete={() => handleDeleteComment(comment.id)}
                                      deletingId={deletingCommentId}
                                      onReply={() => {
                                        setReplyToId(comment.id);
                                        setTimeout(() => commentInputRef.current?.focus(), 100);
                                      }}
                                    />
                                    {replies.length > 0 && (
                                      <div className="ml-4 mt-1.5 space-y-1.5 border-l border-white/[0.06] pl-3">
                                        {replies.map((reply) => (
                                          <CommentBubble
                                            key={reply.id}
                                            comment={reply}
                                            onDelete={() => handleDeleteComment(reply.id)}
                                            deletingId={deletingCommentId}
                                            isReply
                                          />
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Comment composer */}
                        <div className="flex-shrink-0 border-t border-white/[0.06] p-3 space-y-2">
                          {replyToId !== null && (
                            <div className="flex items-center justify-between bg-white/[0.04] rounded-lg px-2.5 py-1.5">
                              <span className="text-[11px] text-slate-400">
                                Replying to comment
                              </span>
                              <button
                                onClick={() => setReplyToId(null)}
                                className="text-slate-500 hover:text-white transition-colors"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          <div className="relative flex gap-2 items-end">
                            {/* @mention autocomplete dropdown */}
                            {showMentionMenu && mentionSuggestions.length > 0 && (
                              <div
                                ref={mentionMenuRef}
                                className="absolute bottom-full left-0 mb-1 w-56 bg-[#1a1d2e] border border-white/10 rounded-xl shadow-xl shadow-black/50 overflow-hidden z-50"
                              >
                                {mentionSuggestions.map((user) => (
                                  <button
                                    key={user.id}
                                    onMouseDown={(e) => { e.preventDefault(); insertMention(user); }}
                                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/[0.06] transition-colors text-left"
                                  >
                                    <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0">
                                      {initials(user.name, user.email)}
                                    </div>
                                    <div className="min-w-0">
                                      {user.name && (
                                        <p className="text-[11px] font-medium text-white truncate">{user.name}</p>
                                      )}
                                      <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                            <textarea
                              ref={commentInputRef}
                              value={commentBody}
                              onChange={handleCommentBodyChange}
                              onKeyDown={(e) => {
                                if (e.key === "Escape") { setShowMentionMenu(false); return; }
                                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                                  e.preventDefault();
                                  handlePostComment();
                                }
                              }}
                              placeholder="Add a comment… @email to mention"
                              rows={2}
                              className="flex-1 bg-white/[0.05] border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 resize-none focus:outline-none focus:border-indigo-500/50 focus:bg-white/[0.07] transition-colors"
                            />
                            <button
                              onClick={handlePostComment}
                              disabled={!commentBody.trim() || postingComment}
                              className="flex-shrink-0 p-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors"
                            >
                              {postingComment ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          {commentError && (
                            <p className="text-xs text-red-400">{commentError}</p>
                          )}
                          <p className="text-[10px] text-slate-600">⌘+Enter to send · @name to mention</p>
                        </div>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CommentBubble({
  comment,
  onDelete,
  deletingId,
  onReply,
  isReply = false,
}: {
  comment: FileComment;
  onDelete: () => void;
  deletingId: number | null;
  onReply?: () => void;
  isReply?: boolean;
}) {
  const avatar = initials(comment.authorName, comment.authorEmail);
  const displayName = comment.authorName || comment.authorEmail || "Unknown";
  const isDeleting = deletingId === comment.id;

  const renderBody = (body: string) => {
    const parts = body.split(/(@[\w.+-]+@[\w.-]+\.[a-z]{2,}|@\w+)/g);
    return parts.map((part, i) =>
      part.startsWith("@") ? (
        <span key={i} className="text-indigo-400 font-medium">{part}</span>
      ) : part
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="group flex gap-2"
    >
      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-[10px] font-bold text-white mt-0.5">
        {avatar}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="text-[11px] font-semibold text-slate-300 truncate">{displayName}</span>
          <span className="text-[10px] text-slate-600 flex-shrink-0">{timeAgo(comment.createdAt)}</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed break-words">
          {renderBody(comment.body)}
        </p>
        <div className="flex items-center gap-2 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {onReply && !isReply && (
            <button
              onClick={onReply}
              className="text-[10px] text-slate-500 hover:text-indigo-400 transition-colors"
            >
              Reply
            </button>
          )}
          <button
            onClick={onDelete}
            disabled={isDeleting}
            className="text-[10px] text-slate-600 hover:text-red-400 transition-colors"
          >
            {isDeleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
