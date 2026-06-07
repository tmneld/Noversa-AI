import React, { useState, useEffect, useRef, KeyboardEvent } from "react";
import { motion } from "framer-motion";
import { AppLayout } from "@/components/layout/app-layout";
import {
  useListJobs,
  useListTeamJobs,
  useListFiles,
  useDeleteFile,
  useUpdateFile,
  useCreateFileShare,
  useGetSharedWithMe,
  getGetSharedWithMeQueryKey,
  useMarkShareSeen,
  useSearchFiles,
  useReindexFiles,
  useBulkDeleteFiles,
  useBulkUpdateFiles,
  getSearchFilesQueryKey,
  type Job,
  type UserFile,
} from "@workspace/api-client-react";
import { useOrgContext } from "@/contexts/org-context";
import { useSearch, useLocation } from "wouter";
import { format } from "date-fns";
import {
  FileText,
  FileImage,
  File,
  Download,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  Users,
  Link2,
  AlertTriangle,
  Files,
  Search,
  ArrowUpDown,
  MoreHorizontal,
  Trash2,
  Pencil,
  Tag,
  Check,
  Lock,
  Share2,
  X,
  CheckSquare,
  Square,
  Eye,
  MessageSquarePlus,
  ExternalLink,
  Archive,
  Undo2,
  GitBranch,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileShareDialog } from "@/components/files/file-share-dialog";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const TAG_COLORS = [
  "bg-blue-500/20 text-blue-300 border-blue-500/30",
  "bg-violet-500/20 text-violet-300 border-violet-500/30",
  "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  "bg-amber-500/20 text-amber-300 border-amber-500/30",
  "bg-rose-500/20 text-rose-300 border-rose-500/30",
  "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
];

function tagColor(tag: string): string {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = (hash * 31 + tag.charCodeAt(i)) >>> 0;
  return TAG_COLORS[hash % TAG_COLORS.length];
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  if (mimeType === "application/pdf") return <FileText className="w-4 h-4 text-rose-400 flex-shrink-0" />;
  if (mimeType.startsWith("image/")) return <FileImage className="w-4 h-4 text-sky-400 flex-shrink-0" />;
  return <File className="w-4 h-4 text-indigo-400 flex-shrink-0" />;
}

function VersionBadge({ parentFileId, versionLabel }: { parentFileId?: number | null; versionLabel?: string | null }) {
  if (!parentFileId) return null;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-violet-500/10 text-violet-400 border border-violet-500/20">
      <GitBranch className="w-2.5 h-2.5" />
      {versionLabel ?? "Version"}
    </span>
  );
}

function ShareStatusBadge({ status }: { status: string | null | undefined }) {
  if (!status || status === "none") return null;
  if (status === "expired") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-destructive/10 text-destructive border border-destructive/20">
        <AlertTriangle className="w-2.5 h-2.5" />
        Link expired
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
      <Link2 className="w-2.5 h-2.5" />
      Shared
    </span>
  );
}

type SortOption = "newest" | "oldest" | "name-az" | "largest";
const SORT_LABELS: Record<SortOption, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  "name-az": "Name A–Z",
  largest: "Largest",
};

function FilePreviewModal({ file, open, onClose, initialPage, highlight }: { file: UserFile | null; open: boolean; onClose: () => void; initialPage?: number | null; highlight?: string | null }) {
  if (!file) return null;
  const baseUrl = `${BASE_URL}/api/files/${file.id}/download`;
  const isImage = file.mimeType.startsWith("image/");
  const isPDF = file.mimeType === "application/pdf";
  const displayName = file.displayName ?? file.originalName;
  // PDF viewers honour #page=N&search=... fragment params
  const pdfFragment = (() => {
    const parts: string[] = [];
    if (initialPage && initialPage > 0) parts.push(`page=${initialPage}`);
    if (highlight && highlight.trim()) parts.push(`search=${encodeURIComponent(highlight.trim())}`);
    return parts.length ? `#${parts.join("&")}` : "";
  })();
  const url = baseUrl + (isPDF ? pdfFragment : "");

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-4xl w-full bg-card border-white/10 text-foreground p-0 overflow-hidden">
        <DialogHeader className="p-4 pb-2 border-b border-white/10">
          <DialogTitle className="flex items-center gap-2 text-sm font-medium truncate">
            <FileTypeIcon mimeType={file.mimeType} />
            <span className="truncate">{displayName}</span>
          </DialogTitle>
        </DialogHeader>
        <div className="overflow-auto" style={{ maxHeight: "75vh" }}>
          {isImage ? (
            <div className="flex items-center justify-center p-4 bg-black/20">
              <img
                src={url}
                alt={displayName}
                className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-2xl"
              />
            </div>
          ) : isPDF ? (
            <iframe
              src={url}
              title={displayName}
              className="w-full border-0"
              style={{ height: "70vh" }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-4 py-16 text-muted-foreground">
              <File className="w-16 h-16 opacity-30" />
              <p className="text-sm">Preview not available for this file type.</p>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-sm transition-colors"
              >
                <Download className="w-4 h-4" /> Download to view
              </a>
            </div>
          )}
        </div>
        <div className="p-3 border-t border-white/10 flex justify-end gap-2">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white text-xs transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open in new tab
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function IndexedBadge({ status }: { status?: string | null }) {
  if (!status || status === "pending") {
    return (
      <span title="Indexing for search…" className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
        <Loader2 className="w-2.5 h-2.5 animate-spin" /> Indexing
      </span>
    );
  }
  if (status === "completed") {
    return (
      <span title="Searchable by content" className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
        <Search className="w-2.5 h-2.5" /> Searchable
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span title="Indexing failed" className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-destructive/10 text-destructive border border-destructive/20">
        <XCircle className="w-2.5 h-2.5" /> Index failed
      </span>
    );
  }
  return null;
}

function FileManagementRow({
  file,
  allTags,
  onShare,
  onDelete,
  onPreview,
  onOpenInChat,
  onSetParent,
  uploaderName,
  selected,
  onToggleSelect,
}: {
  file: UserFile;
  allTags: string[];
  onShare: (file: UserFile, tab: "link" | "users") => void;
  onDelete: (file: UserFile) => void;
  onPreview: (file: UserFile) => void;
  onOpenInChat: (file: UserFile) => void;
  onSetParent?: (file: UserFile) => void;
  uploaderName?: string;
  selected?: boolean;
  onToggleSelect?: (id: number, opts?: { shiftKey?: boolean }) => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const createShareMutation = useCreateFileShare();
  const updateFileMutation = useUpdateFile();

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(file.displayName ?? file.originalName);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const [isTagging, setIsTagging] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [localTags, setLocalTags] = useState<string[]>(file.tags ?? []);
  const tagInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setLocalTags(file.tags ?? []); }, [file.tags]);
  useEffect(() => {
    if (isRenaming) {
      setRenameValue(file.displayName ?? file.originalName);
      setTimeout(() => renameInputRef.current?.select(), 0);
    }
  }, [isRenaming]);
  useEffect(() => { if (isTagging) setTimeout(() => tagInputRef.current?.focus(), 0); }, [isTagging]);

  const handleDownload = () => window.open(`${BASE_URL}/api/files/${file.id}/download`, "_blank");

  const handleCopyLink = async () => {
    try {
      const result = await createShareMutation.mutateAsync({ id: file.id, data: {} });
      const token = result.shareToken;
      if (!token) throw new Error("No token returned");
      const shareUrl = `${window.location.origin}${BASE_URL}/share/${token}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({ title: "Link copied!", description: "Share link copied to clipboard." });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Failed to copy link", variant: "destructive" });
    }
  };

  const commitRename = async () => {
    const trimmed = renameValue.trim();
    const newName = trimmed === file.originalName || trimmed === "" ? null : trimmed;
    setIsRenaming(false);
    if (newName === (file.displayName ?? null)) return;
    try {
      await updateFileMutation.mutateAsync({ id: file.id, data: { displayName: newName } });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
    } catch {
      toast({ title: "Rename failed", variant: "destructive" });
    }
  };

  const handleRenameKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") { e.preventDefault(); commitRename(); }
    if (e.key === "Escape") setIsRenaming(false);
  };

  const addTag = (tag: string) => {
    const trimmed = tag.trim().toLowerCase().replace(/\s+/g, "-");
    if (!trimmed || localTags.includes(trimmed)) return;
    setLocalTags((prev) => [...prev, trimmed]);
  };
  const removeTag = (tag: string) => setLocalTags((prev) => prev.filter((t) => t !== tag));

  const handleTagInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(tagInput); setTagInput(""); }
    if (e.key === "Escape") commitTags();
    if (e.key === "Backspace" && tagInput === "" && localTags.length > 0) setLocalTags((prev) => prev.slice(0, -1));
  };

  const commitTags = async () => {
    setIsTagging(false);
    setTagInput("");
    if (JSON.stringify(localTags) === JSON.stringify(file.tags ?? [])) return;
    try {
      await updateFileMutation.mutateAsync({ id: file.id, data: { tags: localTags } });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
    } catch {
      toast({ title: "Failed to save tags", variant: "destructive" });
    }
  };

  const suggestions = allTags.filter((t) => !localTags.includes(t) && t.includes(tagInput.toLowerCase()));
  const displayName = file.displayName ?? file.originalName;

  return (
    <div
      className={`glass p-4 rounded-xl flex items-start gap-3 hover:bg-white/5 transition-colors group ${selected ? "ring-1 ring-primary/40 bg-primary/5" : ""}`}
      onClick={(e) => onToggleSelect?.(file.id, { shiftKey: e.shiftKey })}
    >
      {/* Checkbox */}
      <button
        className="mt-1 shrink-0 text-white/30 hover:text-primary transition-colors"
        onClick={(e) => { e.stopPropagation(); onToggleSelect?.(file.id, { shiftKey: e.shiftKey }); }}
        aria-label={selected ? "Deselect" : "Select"}
      >
        {selected
          ? <CheckSquare className="w-4 h-4 text-primary" />
          : <Square className="w-4 h-4" />
        }
      </button>
      <div className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center shrink-0 mt-0.5">
        <FileTypeIcon mimeType={file.mimeType} />
      </div>
      <div className="flex-1 min-w-0">
        {isRenaming ? (
          <input
            ref={renameInputRef}
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={commitRename}
            onKeyDown={handleRenameKey}
            className="w-full text-sm bg-white/10 border border-primary/40 rounded px-2 py-0.5 text-foreground outline-none focus:border-primary"
          />
        ) : (
          <p className="text-sm font-medium text-white truncate">{displayName}</p>
        )}
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <span className="text-xs text-muted-foreground">
            {formatBytes(file.sizeBytes)} · {format(new Date(file.createdAt), "MMM d, yyyy")}
            {uploaderName && <span className="ml-1">· by {uploaderName}</span>}
          </span>
          <ShareStatusBadge status={file.publicShareStatus} />
          <IndexedBadge status={file.indexingStatus} />
          <VersionBadge parentFileId={(file as any).parentFileId} versionLabel={(file as any).versionLabel} />
        </div>
        {localTags.length > 0 && !isTagging && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {localTags.map((tag) => (
              <span key={tag} className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${tagColor(tag)}`}>
                {tag}
              </span>
            ))}
          </div>
        )}
        {isTagging && (
          <div className="mt-1.5 space-y-1.5">
            <div className="flex flex-wrap gap-1">
              {localTags.map((tag) => (
                <span key={tag} className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${tagColor(tag)}`}>
                  {tag}
                  <button onClick={() => removeTag(tag)} className="hover:opacity-70 ml-0.5"><X className="w-2.5 h-2.5" /></button>
                </span>
              ))}
            </div>
            <input
              ref={tagInputRef}
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagInputKey}
              onBlur={commitTags}
              placeholder="Add tag, press Enter"
              className="w-full text-xs bg-white/10 border border-primary/40 rounded px-2 py-0.5 text-foreground outline-none focus:border-primary placeholder:text-white/30"
            />
            {suggestions.length > 0 && tagInput && (
              <div className="flex flex-wrap gap-1">
                {suggestions.slice(0, 5).map((s) => (
                  <button
                    key={s}
                    onMouseDown={(e) => { e.preventDefault(); addTag(s); setTagInput(""); }}
                    className={`text-[10px] px-1.5 py-0.5 rounded-full border ${tagColor(s)} opacity-70 hover:opacity-100`}
                  >
                    + {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0 mt-0.5">
        <button
          onClick={(e) => { e.stopPropagation(); onPreview(file); }}
          className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-indigo-400 transition-colors"
          title="Preview"
        >
          <Eye className="w-4 h-4" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onOpenInChat(file); }}
          className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-emerald-400 transition-colors"
          title="Open in Chat"
        >
          <MessageSquarePlus className="w-4 h-4" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); handleDownload(); }}
          className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors"
          title="Download"
        >
          <Download className="w-4 h-4" />
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.stopPropagation()}
              className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-white/10 text-muted-foreground transition-all"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 bg-card border-white/10 text-foreground z-[200]">
            <DropdownMenuItem onClick={() => onPreview(file)} className="gap-2 cursor-pointer">
              <Eye className="w-4 h-4" /> Preview
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onOpenInChat(file)} className="gap-2 cursor-pointer text-emerald-400 focus:text-emerald-400 focus:bg-emerald-500/10">
              <MessageSquarePlus className="w-4 h-4" /> Open in Chat
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-white/5" />
            <DropdownMenuItem onClick={() => setIsRenaming(true)} className="gap-2 cursor-pointer">
              <Pencil className="w-4 h-4" /> Rename
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setIsTagging(true)} className="gap-2 cursor-pointer">
              <Tag className="w-4 h-4" /> Edit Tags
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-white/5" />
            <DropdownMenuItem onClick={handleCopyLink} className="gap-2 cursor-pointer" disabled={createShareMutation.isPending}>
              {copied ? <Check className="w-4 h-4 text-green-400" /> : <Link2 className="w-4 h-4" />}
              {copied ? "Copied!" : "Copy Share Link"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onShare(file, "link")} className="gap-2 cursor-pointer">
              <Lock className="w-4 h-4" /> Protect with Password
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onShare(file, "users")} className="gap-2 cursor-pointer">
              <Share2 className="w-4 h-4" /> Share with User
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-white/5" />
            {onSetParent && (
              <DropdownMenuItem onClick={() => onSetParent(file)} className="gap-2 cursor-pointer">
                <GitBranch className="w-4 h-4" /> Set as version of…
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator className="bg-white/5" />
            <DropdownMenuItem
              onClick={() => onDelete(file)}
              className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

const TOOL_CATEGORY_LABELS: Record<string, string> = {
  compress_pdf: "Compressed",
  merge_pdf: "Merged",
  merge_all_to_pdf: "Merged",
  split_pdf: "Split",
  extract_pages: "Extracted",
  extract_page_ranges: "Extracted",
  extract_pages_as_images: "Extracted",
  delete_pages: "Trimmed",
  protect_pdf: "Protected",
  unlock_pdf: "Unlocked",
  rotate_pdf: "Rotated",
  watermark_pdf: "Watermarked",
  number_pages: "Numbered",
  pdf_to_word: "Converted",
  pdf_to_docx: "Converted",
  pdf_to_jpg: "Converted",
  word_to_pdf: "Converted",
  docx_to_pdf: "Converted",
  pptx_to_pdf: "Converted",
  xlsx_to_pdf: "Converted",
  xlsx_to_csv: "Converted",
  docx_to_txt: "Converted",
  images_to_pdf: "Converted",
  convert_image: "Converted",
  ocr_pdf: "OCR'd",
  ocr_image: "OCR'd",
  ocr_pptx: "OCR'd",
  redact_pdf: "Redacted",
  remove_background: "Edited",
  grayscale_image: "Edited",
  resize_image: "Edited",
  blur_image: "Edited",
  sharpen_image: "Edited",
  flip_image: "Edited",
  rotate_image: "Edited",
  crop_image: "Edited",
  highlight_text: "Highlighted",
  highlight_text_docx: "Highlighted",
};
const TOOL_CATEGORY_EMOJIS: Record<string, string> = {
  Compressed: "🗜️", Merged: "📎", Split: "✂️", Extracted: "📤",
  Trimmed: "✂️", Protected: "🔒", Unlocked: "🔓", Rotated: "🔄",
  Watermarked: "💧", Numbered: "🔢", Converted: "🔁", "OCR'd": "🔍", Redacted: "🖊️",
};

function FilesTab() {
  const { data: files, isLoading: filesLoading } = useListFiles();
  const { data: jobs } = useListJobs();
  const { data: sharedWithMeData, isLoading: sharedLoading } = useGetSharedWithMe({
    query: { queryKey: getGetSharedWithMeQueryKey(), refetchInterval: 30_000 },
  });
  const markShareSeen = useMarkShareSeen();
  const queryClient = useQueryClient();
  const deleteFileMutation = useDeleteFile();
  const { toast } = useToast();

  const [, setLocation] = useLocation();
  const [shareDialogFile, setShareDialogFile] = useState<{ file: UserFile; tab: "link" | "users" } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserFile | null>(null);
  const [setParentTarget, setSetParentTarget] = useState<UserFile | null>(null);
  const [setParentQuery, setSetParentQuery] = useState("");
  const [setParentLoading, setSetParentLoading] = useState(false);
  const [previewFile, setPreviewFile] = useState<UserFile | null>(null);
  const [previewMeta, setPreviewMeta] = useState<{ page: number | null; highlight: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkTagOpen, setBulkTagOpen] = useState(false);
  const [bulkTagInput, setBulkTagInput] = useState("");
  const [bulkTagMode, setBulkTagMode] = useState<"add" | "remove">("add");
  const [isZipping, setIsZipping] = useState(false);
  const [smartFilter, setSmartFilter] = useState<string | null>(null);
  const bulkDeleteFiles = useBulkDeleteFiles();
  const bulkUpdateFiles = useBulkUpdateFiles();
  // Shift-click range select: remember the anchor row in filteredFiles order.
  const lastSelectedIndexRef = useRef<number | null>(null);
  // Undo deferral: while a delete toast is showing, this timer is pending.
  const pendingDeleteRef = useRef<{ ids: number[]; timer: ReturnType<typeof setTimeout> } | null>(null);

  // Server-side content search (kicks in at 2+ chars, debounced)
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 250);
    return () => clearTimeout(id);
  }, [searchQuery]);

  const contentSearchEnabled = debouncedQuery.length >= 2;
  const { data: searchData, isFetching: isSearching } = useSearchFiles(
    { q: debouncedQuery, limit: 25 },
    {
      query: {
        queryKey: getSearchFilesQueryKey({ q: debouncedQuery, limit: 25 }),
        enabled: contentSearchEnabled,
        staleTime: 30_000,
      },
    },
  );

  const reindexMutation = useReindexFiles();
  const handleReindex = async () => {
    try {
      const r = await reindexMutation.mutateAsync();
      toast({ title: `Queued ${r.queued} files for indexing` });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
    } catch {
      toast({ title: "Reindex failed", variant: "destructive" });
    }
  };

  const handleOpenInChat = (file: UserFile) => {
    const name = encodeURIComponent(file.displayName ?? file.originalName);
    const mime = encodeURIComponent(file.mimeType);
    setLocation(`/chat?preloadFileIds=${file.id}&preloadFileNames=${name}&preloadFileMimes=${mime}`);
  };

  const handleSetParent = async (childFile: UserFile, parentFile: UserFile) => {
    setSetParentLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/files/${childFile.id}/set-parent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ parentFileId: parentFile.id }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Failed" }));
        throw new Error(err.error || "Could not set parent");
      }
      toast({ title: "Version linked", description: `"${childFile.displayName ?? childFile.originalName}" is now a version of "${parentFile.displayName ?? parentFile.originalName}".` });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      setSetParentTarget(null);
      setSetParentQuery("");
    } catch (err: any) {
      toast({ title: "Failed to link version", description: err.message, variant: "destructive" });
    } finally {
      setSetParentLoading(false);
    }
  };

  const isLoading = filesLoading || sharedLoading;

  const sharedItems = sharedWithMeData?.items ?? [];

  const allTags = Array.from(new Set((files ?? []).flatMap((f) => f.tags ?? []))).sort();

  // Build a map of outputFileId → operation category derived from job tool IDs
  const outputFileCategories = React.useMemo(() => {
    const map = new Map<number, string>();
    for (const job of (jobs ?? [])) {
      if (job.outputFileId && job.toolId) {
        const cat = TOOL_CATEGORY_LABELS[job.toolId];
        if (cat) map.set(job.outputFileId, cat);
      }
    }
    return map;
  }, [jobs]);

  type SmartFilterDef = { key: string; label: string; emoji: string; match: (f: UserFile) => boolean };

  // Job-operation based smart filters — only shown when at least one file matches
  const JOB_SMART_FILTERS: SmartFilterDef[] = React.useMemo(() => {
    const categories = new Set(outputFileCategories.values());
    return Array.from(categories).map((cat) => ({
      key: `op:${cat}`,
      label: cat,
      emoji: TOOL_CATEGORY_EMOJIS[cat] ?? "🛠️",
      match: (f: UserFile) => outputFileCategories.get(f.id) === cat,
    }));
  }, [outputFileCategories]);

  // Fallback: file-type based filters for non-output files
  const FILE_TYPE_FILTERS: SmartFilterDef[] = [
    { key: "type:pdf",    label: "PDF",    emoji: "📄", match: (f) => f.mimeType === "application/pdf" },
    { key: "type:image",  label: "Images", emoji: "🖼️", match: (f) => f.mimeType.startsWith("image/") },
    { key: "type:office", label: "Office", emoji: "📝", match: (f) =>
      ["application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document",
       "application/vnd.ms-powerpoint","application/vnd.openxmlformats-officedocument.presentationml.presentation",
       "application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"].includes(f.mimeType) },
  ];

  // Show job-based filters first; fall back to file-type ones when no job filters exist
  const SMART_FILTERS: SmartFilterDef[] = JOB_SMART_FILTERS.length > 0 ? JOB_SMART_FILTERS : FILE_TYPE_FILTERS;

  const filteredFiles = (() => {
    let list = files ?? [];
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((f) =>
        (f.displayName ?? f.originalName).toLowerCase().includes(q) ||
        f.originalName.toLowerCase().includes(q)
      );
    }
    if (smartFilter) {
      const sf = SMART_FILTERS.find((f) => f.key === smartFilter);
      if (sf) list = list.filter(sf.match);
      else list = list.filter((f) => (f.tags ?? []).includes(smartFilter));
    }
    return [...list].sort((a, b) => {
      if (sortBy === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === "oldest") return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === "name-az") return (a.displayName ?? a.originalName).localeCompare(b.displayName ?? b.originalName);
      if (sortBy === "largest") return b.sizeBytes - a.sizeBytes;
      return 0;
    });
  })();

  const toggleSelect = (id: number, opts?: { shiftKey?: boolean }) => {
    const idx = filteredFiles.findIndex((f) => f.id === id);
    if (opts?.shiftKey && lastSelectedIndexRef.current != null && idx >= 0) {
      const [a, b] = [lastSelectedIndexRef.current, idx].sort((x, y) => x - y);
      const rangeIds = filteredFiles.slice(a, b + 1).map((f) => f.id);
      // Use the anchor's current state to decide whether the range turns on or off.
      const turningOn = !selectedIds.has(filteredFiles[lastSelectedIndexRef.current].id) || !selectedIds.has(id);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const rid of rangeIds) {
          if (turningOn) next.add(rid); else next.delete(rid);
        }
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
      });
    }
    if (idx >= 0) lastSelectedIndexRef.current = idx;
  };

  const allFilteredSelected = filteredFiles.length > 0 && filteredFiles.every((f) => selectedIds.has(f.id));
  const someSelected = selectedIds.size > 0;

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredFiles.map((f) => f.id)));
    }
  };

  // Soft-delete UX: hide selection immediately, fire the actual DELETE after a
  // 5s grace window so the user can press Undo on the toast.
  const handleBulkDeleteConfirm = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBulkDeleteOpen(false);
    setSelectedIds(new Set());

    // Optimistic UI: remove from the cached file list so rows disappear instantly.
    queryClient.setQueryData(["/api/files"], (old: UserFile[] | undefined) =>
      Array.isArray(old) ? old.filter((f) => !ids.includes(f.id)) : old,
    );

    const commit = async () => {
      pendingDeleteRef.current = null;
      try {
        const r = await bulkDeleteFiles.mutateAsync({ data: { ids } });
        if (r.failed?.length) {
          toast({ title: `Deleted ${r.deleted}, ${r.failed.length} failed`, variant: "destructive" });
        }
      } catch {
        toast({ title: "Bulk delete failed", variant: "destructive" });
      } finally {
        queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      }
    };

    const timer = setTimeout(commit, 5000);
    pendingDeleteRef.current = { ids, timer };

    toast({
      title: `${ids.length} file${ids.length !== 1 ? "s" : ""} deleted`,
      description: "Will be removed in 5s.",
      action: (
        <button
          onClick={() => {
            const pending = pendingDeleteRef.current;
            if (!pending) return;
            clearTimeout(pending.timer);
            pendingDeleteRef.current = null;
            queryClient.invalidateQueries({ queryKey: ["/api/files"] });
            toast({ title: "Delete undone" });
          }}
          className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-foreground"
        >
          <Undo2 className="w-3 h-3" /> Undo
        </button>
      ) as any,
    });
  };

  // Stream ZIP from server. Uses a hidden form POST so the browser's download
  // UI handles the binary response (status, file-save dialog) for free.
  const handleDownloadZip = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setIsZipping(true);
    try {
      // Stream-to-disk via browser navigation — avoids buffering the
      // full archive in JS memory for very large selections.
      const a = document.createElement("a");
      a.href = `${BASE_URL}/api/files/zip?ids=${ids.join(",")}`;
      a.download = `files-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast({ title: `ZIP download started (${ids.length} file${ids.length !== 1 ? "s" : ""})` });
    } catch (e) {
      toast({ title: "ZIP download failed", description: String((e as Error).message ?? e), variant: "destructive" });
    } finally {
      setIsZipping(false);
    }
  };

  const handleBulkTagSubmit = async () => {
    const tag = bulkTagInput.trim().toLowerCase().replace(/\s+/g, "-");
    const ids = Array.from(selectedIds);
    if (!tag || ids.length === 0) return;
    try {
      const r = await bulkUpdateFiles.mutateAsync({
        data: bulkTagMode === "add" ? { ids, addTags: [tag] } : { ids, removeTags: [tag] },
      });
      toast({ title: `${bulkTagMode === "add" ? "Tagged" : "Untagged"} ${r.updated} file${r.updated !== 1 ? "s" : ""}` });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      setBulkTagOpen(false);
      setBulkTagInput("");
    } catch {
      toast({ title: "Bulk tag failed", variant: "destructive" });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteFileMutation.mutateAsync({ id: deleteTarget.id });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      toast({ title: "File deleted", description: `"${deleteTarget.displayName ?? deleteTarget.originalName}" has been removed.` });
    } catch {
      toast({ title: "Error", description: "Could not delete file", variant: "destructive" });
    } finally {
      setDeleteTarget(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-20 glass rounded-xl animate-pulse bg-white/5" />
        ))}
      </div>
    );
  }

  const hasFiles = files && files.length > 0;
  const noResults = hasFiles && filteredFiles.length === 0;

  const availableSmartFilters = SMART_FILTERS.filter((sf) =>
    (files ?? []).some(sf.match)
  );
  const tagFilters = allTags.slice(0, 5);
  const showFilterBar = hasFiles && (availableSmartFilters.length > 0 || tagFilters.length > 0);

  return (
    <div className="space-y-5">
      {/* Search + Sort controls */}
      {hasFiles && (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25 pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search names or content inside files…"
              className="pl-9 pr-8 bg-white/5 border-white/10 focus:border-primary text-sm"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/50 hover:text-white shrink-0">
                <ArrowUpDown className="w-3.5 h-3.5" />
                {SORT_LABELS[sortBy]}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 bg-card border-white/10 text-foreground z-[200]">
              {(Object.keys(SORT_LABELS) as SortOption[]).map((opt) => (
                <DropdownMenuItem
                  key={opt}
                  onClick={() => setSortBy(opt)}
                  className={`text-sm cursor-pointer gap-2 ${sortBy === opt ? "text-primary bg-primary/10" : ""}`}
                >
                  {SORT_LABELS[opt]}
                  {sortBy === opt && <Check className="w-3.5 h-3.5 ml-auto" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReindex}
            disabled={reindexMutation.isPending}
            title="Re-index files for content search"
            className="gap-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/50 hover:text-white shrink-0"
          >
            {reindexMutation.isPending
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <Search className="w-3.5 h-3.5" />}
            Re-index
          </Button>
        </div>
      )}

      {/* Content search results */}
      {contentSearchEnabled && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">
              Content matches
              {searchData && <span className="font-normal normal-case tracking-normal"> ({searchData.total})</span>}
            </p>
            {isSearching && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
          </div>
          {searchData && searchData.hits.length === 0 ? (
            <div className="text-xs text-muted-foreground px-3 py-2 glass rounded-lg">
              No content matches for "{debouncedQuery}".
            </div>
          ) : (
            <div className="space-y-1.5">
              {(searchData?.hits ?? []).map((hit) => (
                <button
                  key={hit.file.id}
                  onClick={() => {
                    setPreviewFile(hit.file as UserFile);
                    setPreviewMeta({ page: hit.page ?? null, highlight: debouncedQuery });
                  }}
                  className="w-full text-left glass p-3 rounded-lg hover:bg-white/5 transition-colors flex items-start gap-3"
                >
                  <div className="w-8 h-8 rounded-md bg-white/5 flex items-center justify-center shrink-0 mt-0.5">
                    <FileTypeIcon mimeType={hit.file.mimeType} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-white truncate">
                        {hit.file.displayName ?? hit.file.originalName}
                      </p>
                      {hit.page != null && (
                        <span className="shrink-0 text-[10px] font-medium text-primary bg-primary/10 border border-primary/20 rounded px-1.5 py-0.5">
                          p.{hit.page}
                        </span>
                      )}
                    </div>
                    <p
                      className="text-xs text-muted-foreground mt-1 line-clamp-2 [&_mark]:bg-amber-300/30 [&_mark]:text-amber-100 [&_mark]:rounded [&_mark]:px-0.5"
                      dangerouslySetInnerHTML={{ __html: hit.snippet || "—" }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Smart Tags filter bar */}
      {showFilterBar && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <motion.button
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={() => setSmartFilter(null)}
            className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-200 ${
              smartFilter === null
                ? "bg-primary/20 border-primary/40 text-primary shadow-sm shadow-primary/10"
                : "bg-white/5 border-white/10 text-white/50 hover:text-white hover:border-white/20"
            }`}
          >
            All
            <span className="text-[10px] font-normal opacity-60">({(files ?? []).length})</span>
          </motion.button>
          {availableSmartFilters.map((sf, i) => {
            const count = (files ?? []).filter(sf.match).length;
            return (
              <motion.button
                key={sf.key}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => setSmartFilter(smartFilter === sf.key ? null : sf.key)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-200 ${
                  smartFilter === sf.key
                    ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300 shadow-sm shadow-indigo-500/10"
                    : "bg-white/5 border-white/10 text-white/50 hover:text-white hover:border-white/20"
                }`}
              >
                <span>{sf.emoji}</span>
                {sf.label}
                <span className="text-[10px] font-normal opacity-60">({count})</span>
              </motion.button>
            );
          })}
          {tagFilters.map((tag, i) => {
            const count = (files ?? []).filter((f) => (f.tags ?? []).includes(tag)).length;
            return (
              <motion.button
                key={tag}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: (availableSmartFilters.length + i) * 0.04 }}
                onClick={() => setSmartFilter(smartFilter === tag ? null : tag)}
                className={`flex-shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-200 ${
                  smartFilter === tag
                    ? "bg-violet-500/20 border-violet-500/40 text-violet-300"
                    : `${tagColor(tag)} opacity-80 hover:opacity-100`
                }`}
              >
                # {tag}
                <span className="text-[10px] opacity-60">({count})</span>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* My Files */}
      <div>
        {hasFiles && (
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">
                My Files {filteredFiles.length > 0 && <span className="font-normal normal-case tracking-normal">({filteredFiles.length})</span>}
              </p>
              {/* Select All toggle */}
              {filteredFiles.length > 0 && (
                <button
                  onClick={toggleSelectAll}
                  className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white/80 transition-colors"
                >
                  {allFilteredSelected
                    ? <><CheckSquare className="w-3.5 h-3.5 text-primary" /> Deselect All</>
                    : <><Square className="w-3.5 h-3.5" /> Select All</>
                  }
                </button>
              )}
            </div>

            {hasFiles && filteredFiles.length > 1 && (
              <span className="text-[10px] text-white/30 italic">Tip: shift-click to select a range</span>
            )}
          </div>
        )}
        {!hasFiles ? (
          <div className="text-center py-16 glass-card rounded-3xl border-dashed">
            <Files className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">No files yet</h3>
            <p className="text-muted-foreground">Files you upload will appear here.</p>
          </div>
        ) : noResults ? (
          <div className="text-center py-12 glass rounded-2xl">
            <p className="text-muted-foreground">No files matching "{searchQuery}".</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredFiles.map((file) => (
              <FileManagementRow
                key={file.id}
                file={file}
                allTags={allTags}
                onShare={(f, tab) => setShareDialogFile({ file: f, tab })}
                onDelete={setDeleteTarget}
                onPreview={setPreviewFile}
                onOpenInChat={handleOpenInChat}
                onSetParent={(f) => { setSetParentTarget(f); setSetParentQuery(""); }}
                selected={selectedIds.has(file.id)}
                onToggleSelect={toggleSelect}
              />
            ))}
          </div>
        )}
      </div>

      {/* Shared with Me */}
      {sharedItems.length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold mb-3">
            Shared with Me <span className="font-normal normal-case tracking-normal">({sharedItems.length})</span>
          </p>
          <div className="space-y-2">
            {sharedItems.map((item) => (
              <div
                key={item.shareId}
                className="glass p-4 rounded-xl flex items-center gap-4 hover:bg-white/5 transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-violet-500/10 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-violet-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {item.isNew && <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />}
                    <p className={`text-sm font-medium truncate ${item.isNew ? "text-white" : "text-white/80"}`}>
                      {item.file.originalName}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatBytes(item.file.sizeBytes)} · from {item.ownerName} · {format(new Date(item.file.createdAt), "MMM d, yyyy")}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="shrink-0 gap-1.5 text-muted-foreground hover:text-foreground hover:bg-white/10"
                  onClick={() => {
                    if (item.isNew) {
                      queryClient.setQueryData(getGetSharedWithMeQueryKey(), (old: any) => {
                        if (!old) return old;
                        return {
                          ...old,
                          newCount: Math.max(0, old.newCount - 1),
                          items: old.items.map((it: any) => it.shareId === item.shareId ? { ...it, isNew: false } : it),
                        };
                      });
                      markShareSeen.mutate({ shareId: item.shareId }, {
                        onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSharedWithMeQueryKey() }),
                      });
                    }
                    window.open(`${BASE_URL}/api/files/shared-with-me/${item.shareId}/download`, "_blank");
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* File Preview Modal */}
      <FilePreviewModal
        file={previewFile}
        open={!!previewFile}
        onClose={() => { setPreviewFile(null); setPreviewMeta(null); }}
        initialPage={previewMeta?.page ?? null}
        highlight={previewMeta?.highlight ?? null}
      />

      {/* Share Dialog */}
      {shareDialogFile && (
        <FileShareDialog
          file={shareDialogFile.file}
          initialTab={shareDialogFile.tab}
          open={!!shareDialogFile}
          onOpenChange={(open) => { if (!open) setShareDialogFile(null); }}
        />
      )}

      {/* Floating bulk action bar — appears anchored to bottom of viewport */}
      {someSelected && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-3 py-2 rounded-2xl bg-card/95 border border-primary/30 shadow-2xl backdrop-blur-xl"
        >
          <span className="px-2 text-xs font-semibold text-primary">
            {selectedIds.size} selected
          </span>
          <button
            onClick={handleDownloadZip}
            disabled={isZipping}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-foreground text-xs font-medium transition-colors disabled:opacity-50"
          >
            {isZipping
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <Archive className="w-3.5 h-3.5" />}
            {isZipping ? "Zipping…" : "Download ZIP"}
          </button>
          <button
            onClick={() => { setBulkTagMode("add"); setBulkTagInput(""); setBulkTagOpen(true); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-foreground text-xs font-medium transition-colors"
          >
            <Tag className="w-3.5 h-3.5" /> Tag
          </button>
          <button
            disabled
            title="Folder support coming next"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 text-white/30 text-xs font-medium cursor-not-allowed"
          >
            <Files className="w-3.5 h-3.5" /> Move
          </button>
          <button
            onClick={() => setBulkDeleteOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-destructive/10 hover:bg-destructive/20 border border-destructive/20 text-destructive text-xs font-medium transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white/80 transition-colors"
            title="Clear selection"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}

      {/* Bulk Tag Dialog */}
      <AlertDialog open={bulkTagOpen} onOpenChange={(open) => { if (!open) { setBulkTagOpen(false); setBulkTagInput(""); } }}>
        <AlertDialogContent className="bg-card border-white/10 text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>{bulkTagMode === "add" ? "Add tag" : "Remove tag"} on {selectedIds.size} files</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              The tag will be {bulkTagMode === "add" ? "added to" : "removed from"} every selected file you own.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex gap-2 items-center">
            <select
              value={bulkTagMode}
              onChange={(e) => setBulkTagMode(e.target.value as "add" | "remove")}
              className="bg-white/5 border border-white/10 rounded-lg px-2 py-2 text-xs text-foreground"
            >
              <option value="add" className="bg-[#0f1117]">Add</option>
              <option value="remove" className="bg-[#0f1117]">Remove</option>
            </select>
            <Input
              autoFocus
              value={bulkTagInput}
              onChange={(e) => setBulkTagInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && bulkTagInput.trim()) { e.preventDefault(); handleBulkTagSubmit(); } }}
              placeholder="e.g. invoice"
              className="bg-white/5 border-white/10 focus:border-primary text-sm"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/5 border-white/10 hover:bg-white/10 text-foreground">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleBulkTagSubmit(); }}
              disabled={!bulkTagInput.trim() || bulkUpdateFiles.isPending}
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              {bulkUpdateFiles.isPending ? "Saving…" : bulkTagMode === "add" ? "Add tag" : "Remove tag"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Delete Confirmation */}
      <AlertDialog open={bulkDeleteOpen} onOpenChange={(open) => { if (!open) setBulkDeleteOpen(false); }}>
        <AlertDialogContent className="bg-card border-white/10 text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedIds.size} Files</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              Are you sure you want to delete {selectedIds.size} file{selectedIds.size !== 1 ? "s" : ""}? All share links will also be removed. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/5 border-white/10 hover:bg-white/10 text-foreground">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkDeleteConfirm}
              className="bg-destructive hover:bg-destructive/90 text-white"
            >
              {`Delete ${selectedIds.size} files`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Set as version of… Dialog */}
      <Dialog open={!!setParentTarget} onOpenChange={(open) => { if (!open) { setSetParentTarget(null); setSetParentQuery(""); } }}>
        <DialogContent className="max-w-md bg-card border-white/10 text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <GitBranch className="w-4 h-4 text-violet-400" />
              Set as version of…
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <p className="text-xs text-muted-foreground">
              Choose which file "<span className="font-medium text-foreground">{setParentTarget?.displayName ?? setParentTarget?.originalName}</span>" is a version of.
            </p>
            <input
              type="text"
              placeholder="Search files…"
              value={setParentQuery}
              onChange={(e) => setSetParentQuery(e.target.value)}
              className="w-full text-xs bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2 text-foreground placeholder-muted-foreground outline-none focus:border-violet-500/40"
              autoFocus
            />
            <div className="max-h-56 overflow-y-auto space-y-1">
              {(files ?? [])
                .filter((f) =>
                  f.id !== setParentTarget?.id &&
                  (setParentQuery === "" ||
                    (f.displayName ?? f.originalName).toLowerCase().includes(setParentQuery.toLowerCase()))
                )
                .slice(0, 12)
                .map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setParentTarget && handleSetParent(setParentTarget, f)}
                    disabled={setParentLoading}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/[0.06] transition-colors text-left disabled:opacity-50"
                  >
                    <FileTypeIcon mimeType={f.mimeType} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{f.displayName ?? f.originalName}</p>
                      <p className="text-[10px] text-muted-foreground">{formatBytes(f.sizeBytes ?? 0)}</p>
                    </div>
                  </button>
                ))}
              {(files ?? []).filter((f) => f.id !== setParentTarget?.id && (setParentQuery === "" || (f.displayName ?? f.originalName).toLowerCase().includes(setParentQuery.toLowerCase()))).length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">No matching files</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent className="bg-card border-white/10 text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete File</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              Are you sure you want to delete "{deleteTarget?.displayName ?? deleteTarget?.originalName}"? This will also remove all share links for this file. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/5 border-white/10 hover:bg-white/10 text-foreground">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive hover:bg-destructive/90 text-white"
              disabled={deleteFileMutation.isPending}
            >
              {deleteFileMutation.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function JobStatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'completed':
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"><CheckCircle2 className="w-3.5 h-3.5" /> Completed</span>;
    case 'failed':
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-destructive/10 text-destructive border border-destructive/20"><XCircle className="w-3.5 h-3.5" /> Failed</span>;
    case 'processing':
    case 'queued':
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20"><Loader2 className="w-3.5 h-3.5 animate-spin" /> {status}</span>;
    default:
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-gray-500/10 text-gray-400">{status}</span>;
  }
}

function JobList({ jobs, onDownload }: { jobs: Job[] | undefined; onDownload: (id: number) => void }) {
  if (!jobs || jobs.length === 0) {
    return (
      <div className="text-center py-20 glass-card rounded-3xl border-dashed">
        <Clock className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-white mb-2">No jobs yet</h3>
        <p className="text-muted-foreground">Processed files will appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {jobs.map((job) => (
        <div key={job.id} className="glass p-5 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:bg-white/5 transition-colors">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <FileText className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h4 className="font-semibold text-white text-lg flex items-center gap-3">
                {job.toolId}
                <JobStatusBadge status={job.status} />
              </h4>
              <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {format(new Date(job.createdAt), "MMM d, yyyy h:mm a")}</span>
              </div>
              {job.errorMessage && (
                <p className="text-sm text-destructive mt-2 bg-destructive/10 p-2 rounded-md border border-destructive/20">{job.errorMessage}</p>
              )}
            </div>
          </div>
          {job.status === 'completed' && job.outputFileId && (
            <Button
              onClick={() => onDownload(job.outputFileId as number)}
              className="bg-white/10 hover:bg-white/20 text-white w-full md:w-auto"
              variant="ghost"
            >
              <Download className="w-4 h-4 mr-2" /> Download Result
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}

function TeamJobsTab({ teamId, onDownload }: { teamId: number; onDownload: (id: number) => void }) {
  const { data: jobs, isLoading } = useListTeamJobs(teamId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-24 glass rounded-2xl animate-pulse bg-white/5" />
        ))}
      </div>
    );
  }

  if (!jobs || jobs.length === 0) {
    return (
      <div className="text-center py-20 glass-card rounded-3xl border-dashed">
        <Users className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-white mb-2">No team jobs yet</h3>
        <p className="text-muted-foreground">Jobs run on team files will appear here.</p>
      </div>
    );
  }

  return <JobList jobs={jobs} onDownload={onDownload} />;
}

export default function HistoryPage() {
  const { data: jobs, isLoading } = useListJobs();
  const { activeTeamId } = useOrgContext();
  const search = useSearch();
  const initialTab = new URLSearchParams(search).get("tab");
  const [activeTab, setActiveTab] = useState<"jobs" | "team-jobs" | "files">(
    initialTab === "files" ? "files" : "jobs"
  );

  useEffect(() => {
    const tab = new URLSearchParams(search).get("tab");
    if (tab === "files") setActiveTab("files");
  }, [search]);

  const handleDownload = (fileId: number) => {
    window.location.href = `/api/files/${fileId}/download`;
  };

  const tabs = [
    { id: "jobs" as const, label: "My Jobs" },
    ...(activeTeamId ? [{ id: "team-jobs" as const, label: "Team Jobs" }] : []),
    { id: "files" as const, label: "My Files" },
  ];

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto p-6 md:p-10">
        <div className="max-w-5xl mx-auto space-y-8">
          <div>
            <h1 className="text-3xl font-display font-bold text-white mb-2">History</h1>
            <p className="text-muted-foreground text-lg">
              View past PDF operations, download processed files, and manage your files.
            </p>
          </div>

          <div className="flex gap-2 border-b border-white/10">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? "text-primary border-b-2 border-primary -mb-px"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "team-jobs" && activeTeamId ? (
            <TeamJobsTab teamId={activeTeamId} onDownload={handleDownload} />
          ) : activeTab === "files" ? (
            <FilesTab />
          ) : isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-24 glass rounded-2xl animate-pulse bg-white/5" />
              ))}
            </div>
          ) : (
            <JobList jobs={jobs} onDownload={handleDownload} />
          )}
        </div>
      </div>
    </AppLayout>
  );
}
