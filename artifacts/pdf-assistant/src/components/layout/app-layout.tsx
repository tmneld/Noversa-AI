import React, { ReactNode, useEffect, useRef, useState, KeyboardEvent } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { 
  MessageSquare, 
  History, 
  Wrench, 
  Settings, 
  LogOut, 
  Plus,
  Wind,
  FileCode2,
  FileText,
  FileImage,
  File,
  MoreHorizontal,
  Download,
  Link2,
  Lock,
  Share2,
  Trash2,
  ChevronDown,
  ChevronRight,
  Users,
  Check,
  Pencil,
  Tag,
  X,
  Building2,
  ExternalLink,
    Upload,
    BarChart2,
    HardDrive,
    CheckSquare,
    Square,
    Layers,
    Zap,
    Search,
    ArrowUpDown,
    Archive,
    Undo2,
} from "lucide-react";
import {
  useGetMe,
  useLogout,
  useCreateOpenaiConversation,
  useListFiles,
  useSearchFiles,
  getSearchFilesQueryKey,
  useDeleteFile,
  useBulkDeleteFiles,
  useBulkUpdateFiles,
  useGetSharedWithMe,
  useMarkShareSeen,
  getGetSharedWithMeQueryKey,
  useCreateFileShare,
  useUpdateFile,
  useListOrgs,
  useListOrgTeams,
  useListTeamFiles,
  useListTeamConversations,
  useUploadFile,
  useGetAccountDashboard,
  getGetAccountDashboardQueryKey,
  getListTeamFilesQueryKey,
  type UserFile,
  type OpenaiConversation,
} from "@workspace/api-client-react";
import { useOrgContext } from "@/contexts/org-context";
import { useUnreadShareCount } from "@/hooks/use-unread-share-count";
import { useLanguage } from "@/contexts/language-context";
import { useQueryClient } from "@tanstack/react-query";
import { 
  Sidebar, 
  SidebarContent, 
  SidebarGroup, 
  SidebarGroupContent, 
  SidebarGroupLabel, 
  SidebarMenu, 
  SidebarMenuButton, 
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  SidebarHeader,
  SidebarFooter
} from "@/components/ui/sidebar";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { FileShareDialog } from "@/components/files/file-share-dialog";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

type InternalNavItem = { key: "nav.chat" | "nav.analytics" | "nav.tools" | "nav.history" | "nav.settings"; url: string; icon: React.ElementType; href?: never; label?: never };
type ExternalNavItem = { href: string; label: string; icon: React.ElementType; key?: never; url?: never };
type NavItem = InternalNavItem | ExternalNavItem;

const NAV_KEYS: NavItem[] = [
  { key: "nav.chat",      url: "/chat",      icon: MessageSquare },
  { href: "/latex/", label: "LaTeX Editor",  icon: FileCode2 },
  { href: "/clarity/", label: "CalmFlow",    icon: Wind },
  { key: "nav.analytics", url: "/dashboard", icon: BarChart2 },
  { key: "nav.tools",     url: "/tools",     icon: Wrench },
  { key: "nav.history",   url: "/history",   icon: History },
  { key: "nav.settings",  url: "/profile",   icon: Settings },
];

const TAG_COLORS = [
  "bg-blue-500/20 text-blue-300 border-blue-500/30",
  "bg-violet-500/20 text-violet-300 border-violet-500/30",
  "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  "bg-amber-500/20 text-amber-300 border-amber-500/30",
  "bg-rose-500/20 text-rose-300 border-rose-500/30",
  "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  "bg-pink-500/20 text-pink-300 border-pink-500/30",
  "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
];

function tagColor(tag: string): string {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = (hash * 31 + tag.charCodeAt(i)) >>> 0;
  return TAG_COLORS[hash % TAG_COLORS.length];
}

function TagChip({ tag, onRemove }: { tag: string; onRemove?: () => void }) {
  return (
    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-medium border ${tagColor(tag)}`}>
      {tag}
      {onRemove && (
        <button onClick={onRemove} className="hover:opacity-70 ml-0.5">
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </span>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  if (mimeType === "application/pdf")
    return <FileText className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />;
  if (mimeType.startsWith("image/"))
    return <FileImage className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" />;
  return <File className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />;
}

const BATCH_TOOLS = [
  { id: "compress_pdf", label: "Compress PDF" },
  { id: "pdf_to_jpg", label: "PDF → JPG images" },
  { id: "pdf_to_png", label: "PDF → PNG images" },
  { id: "pdf_to_docx", label: "PDF → DOCX" },
  { id: "pdf_to_word", label: "PDF → Word (DOCX)" },
  { id: "word_to_pdf", label: "Word → PDF" },
  { id: "docx_to_pdf", label: "Word → PDF" },
  { id: "docx_to_txt", label: "Word → Plain Text" },
  { id: "pptx_to_pdf", label: "PowerPoint → PDF" },
  { id: "pptx_to_png", label: "PowerPoint → PNG slides" },
  { id: "xlsx_to_pdf", label: "Excel → PDF" },
  { id: "xlsx_to_csv", label: "Excel → CSV (per sheet)" },
  { id: "watermark_pdf", label: "Add Watermark" },
  { id: "rotate_pdf", label: "Rotate PDF 90°" },
  { id: "ocr_pdf", label: "OCR (Extract Text)" },
];

function FileRow({ file, allTags, onShare, onDelete, uploaderName, batchMode, isSelected, onToggle }: {
  file: UserFile;
  allTags: string[];
  onShare: (file: UserFile, tab: "link" | "users") => void;
  onDelete: (file: UserFile) => void;
  uploaderName?: string;
  batchMode?: boolean;
  isSelected?: boolean;
  onToggle?: (opts?: { shiftKey?: boolean }) => void;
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

  useEffect(() => {
    setLocalTags(file.tags ?? []);
  }, [file.tags]);

  useEffect(() => {
    if (isRenaming) {
      setRenameValue(file.displayName ?? file.originalName);
      setTimeout(() => renameInputRef.current?.select(), 0);
    }
  }, [isRenaming]);

  useEffect(() => {
    if (isTagging) setTimeout(() => tagInputRef.current?.focus(), 0);
  }, [isTagging]);

  const handleDownload = () => {
    window.open(`${BASE_URL}/api/files/${file.id}/download`, "_blank");
  };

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
      if (file.teamId) queryClient.invalidateQueries({ queryKey: getListTeamFilesQueryKey(file.teamId) });
    } catch {
      toast({ title: "Rename failed", variant: "destructive" });
    }
  };

  const handleRenameKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") { e.preventDefault(); commitRename(); }
    if (e.key === "Escape") { setIsRenaming(false); }
  };

  const addTag = (tag: string) => {
    const trimmed = tag.trim().toLowerCase().replace(/\s+/g, "-");
    if (!trimmed || localTags.includes(trimmed)) return;
    setLocalTags((prev) => [...prev, trimmed]);
  };

  const removeTag = (tag: string) => setLocalTags((prev) => prev.filter((t) => t !== tag));

  const handleTagInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tagInput);
      setTagInput("");
    }
    if (e.key === "Escape") { commitTags(); }
    if (e.key === "Backspace" && tagInput === "" && localTags.length > 0) {
      setLocalTags((prev) => prev.slice(0, -1));
    }
  };

  const commitTags = async () => {
    setIsTagging(false);
    setTagInput("");
    if (JSON.stringify(localTags) === JSON.stringify(file.tags ?? [])) return;
    try {
      await updateFileMutation.mutateAsync({ id: file.id, data: { tags: localTags } });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      if (file.teamId) queryClient.invalidateQueries({ queryKey: getListTeamFilesQueryKey(file.teamId) });
    } catch {
      toast({ title: "Failed to save tags", variant: "destructive" });
    }
  };

  const suggestions = allTags.filter((t) => !localTags.includes(t) && t.includes(tagInput.toLowerCase()));
  const displayName = file.displayName ?? file.originalName;

  return (
    <div className="group">
      <motion.div
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        className={`flex items-start gap-2 px-2 py-1.5 rounded-lg transition-colors ${batchMode ? "cursor-pointer hover:bg-white/8" : "hover:bg-white/5"} ${isSelected ? "bg-primary/10 border border-primary/20" : ""}`}
        onClick={batchMode ? (e) => onToggle?.({ shiftKey: e.shiftKey }) : undefined}
      >
        <div className="mt-0.5 flex-shrink-0">
          {batchMode ? (
            isSelected
              ? <CheckSquare className="w-3.5 h-3.5 text-primary flex-shrink-0" />
              : <Square className="w-3.5 h-3.5 text-white/30 flex-shrink-0" />
          ) : (
            <FileTypeIcon mimeType={file.mimeType} />
          )}
        </div>
        <div className="flex-1 min-w-0">
          {isRenaming ? (
            <input
              ref={renameInputRef}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={commitRename}
              onKeyDown={handleRenameKey}
              className="w-full text-xs bg-white/10 border border-primary/40 rounded px-1 py-0.5 text-foreground outline-none focus:border-primary"
              autoComplete="off"
            />
          ) : (
            <p className="text-xs text-foreground truncate leading-tight" title={displayName}>
              {displayName}
            </p>
          )}
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {formatBytes(file.sizeBytes)} · {formatDate(file.createdAt)}
            {uploaderName && <span className="ml-1">· by {uploaderName}</span>}
          </p>
          {localTags.length > 0 && !isTagging && (
            <div className="flex flex-wrap gap-1 mt-1">
              {localTags.map((tag) => (
                <TagChip key={tag} tag={tag} />
              ))}
            </div>
          )}
          {isTagging && (
            <div className="mt-1.5 space-y-1.5">
              <div className="flex flex-wrap gap-1">
                {localTags.map((tag) => (
                  <TagChip key={tag} tag={tag} onRemove={() => removeTag(tag)} />
                ))}
              </div>
              <input
                ref={tagInputRef}
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagInputKey}
                onBlur={commitTags}
                placeholder="Add tag, press Enter"
                className="w-full text-[10px] bg-white/10 border border-primary/40 rounded px-1.5 py-0.5 text-foreground outline-none focus:border-primary placeholder:text-white/30"
              />
              {suggestions.length > 0 && tagInput && (
                <div className="flex flex-wrap gap-1">
                  {suggestions.slice(0, 5).map((s) => (
                    <button
                      key={s}
                      onMouseDown={(e) => { e.preventDefault(); addTag(s); setTagInput(""); }}
                      className={`text-[9px] px-1.5 py-0.5 rounded-full border ${tagColor(s)} opacity-70 hover:opacity-100`}
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        {!batchMode && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-1 rounded-md opacity-0 group-hover:opacity-100 hover:bg-white/10 transition-all duration-150 mt-0.5 flex-shrink-0">
                <MoreHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 bg-card border-white/10 text-foreground z-[200]">
              <DropdownMenuItem onClick={handleDownload} className="gap-2 cursor-pointer">
                <Download className="w-4 h-4" />
                Download
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => { setIsRenaming(true); }}
                className="gap-2 cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => { setIsTagging(true); }}
                className="gap-2 cursor-pointer"
              >
                <Tag className="w-4 h-4" />
                Edit Tags
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-white/5" />
              <DropdownMenuItem onClick={handleCopyLink} className="gap-2 cursor-pointer" disabled={createShareMutation.isPending}>
                {copied ? <Check className="w-4 h-4 text-green-400" /> : <Link2 className="w-4 h-4" />}
                {copied ? "Copied!" : "Copy Share Link"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onShare(file, "link")} className="gap-2 cursor-pointer">
                <Lock className="w-4 h-4" />
                Protect with Password
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onShare(file, "users")} className="gap-2 cursor-pointer">
                <Share2 className="w-4 h-4" />
                Share with User
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-white/5" />
              <DropdownMenuItem
                onClick={() => onDelete(file)}
                className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </motion.div>
    </div>
  );
}

function MyFilesShortcut() {
  const { data: files } = useListFiles();
  const { t } = useLanguage();
  const count = files?.length ?? 0;
  return (
    <div className="px-3 mt-2">
      <Link
        href="/history?tab=files"
        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-muted-foreground hover:bg-white/5 hover:text-foreground transition-colors group"
      >
        <FileText className="w-4 h-4 flex-shrink-0 text-muted-foreground/70 group-hover:text-foreground transition-colors" />
        <span className="text-sm flex-1">{t("sidebar.myFiles")}</span>
        {count > 0 && (
          <span className="text-[10px] font-medium text-white/30 bg-white/10 rounded-full px-1.5 py-0.5 leading-none">
            {count}
          </span>
        )}
        <ExternalLink className="w-3 h-3 text-white/20 group-hover:text-white/40 transition-colors flex-shrink-0" />
      </Link>
    </div>
  );
}

function OrgSwitcherSection() {
  const { data: orgs = [] } = useListOrgs();
  const { activeOrgId, activeTeamId, setActiveOrgId, setActiveTeamId } = useOrgContext();
  const [teamsOpen, setTeamsOpen] = useState(false);

  const activeOrg = orgs.find((o) => o.id === activeOrgId) ?? null;

  const { data: teams = [] } = useListOrgTeams(activeOrgId ?? 0);

  return (
    <div className="px-3 pb-2 border-b border-white/5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors mb-1 text-left">
            <div className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${activeOrg ? "bg-primary/20" : "bg-white/10"}`}>
              <Building2 className={`w-3.5 h-3.5 ${activeOrg ? "text-primary" : "text-white/30"}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white truncate leading-tight">
                {activeOrg ? activeOrg.name : "Personal"}
              </p>
              <p className="text-[10px] text-white/30 leading-tight">
                {activeOrg ? activeOrg.role : "workspace"}
              </p>
            </div>
            <ChevronDown className="w-3 h-3 text-white/20 flex-shrink-0" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56 bg-card border-white/10 text-foreground z-[200]">
          <DropdownMenuItem
            onClick={() => setActiveOrgId(null)}
            className={`gap-2 cursor-pointer ${activeOrgId === null ? "bg-primary/10 text-primary" : ""}`}
          >
            <div className="w-5 h-5 rounded bg-white/10 flex items-center justify-center flex-shrink-0">
              <Users className="w-3 h-3 text-white/50" />
            </div>
            مساحة شخصية
          </DropdownMenuItem>
          {orgs.map((org) => (
            <DropdownMenuItem
              key={org.id}
              onClick={() => setActiveOrgId(org.id)}
              className={`gap-2 cursor-pointer ${activeOrgId === org.id ? "bg-primary/10 text-primary" : ""}`}
            >
              <div className="w-5 h-5 rounded bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Building2 className="w-3 h-3 text-primary" />
              </div>
              <span className="flex-1 truncate">{org.name}</span>
              <span className="text-[10px] text-white/30 uppercase">{org.role}</span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator className="bg-white/5" />
          <DropdownMenuItem asChild className="gap-2 cursor-pointer">
            <Link href="/org/new">
              <Plus className="w-4 h-4" />
              مؤسسة جديدة
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {activeOrg && (
        <div className="space-y-0.5">
          {teams.length > 0 && (
            <>
              <button
                onClick={() => setTeamsOpen((v) => !v)}
                className="flex items-center gap-1 w-full px-1.5 py-1 text-[10px] text-white/30 hover:text-white/50 transition-colors"
              >
                {teamsOpen ? <ChevronDown className="w-2.5 h-2.5" /> : <ChevronRight className="w-2.5 h-2.5" />}
                Teams
              </button>
              {teamsOpen && (
                <div className="space-y-0.5 ml-1">
                  <button
                    onClick={() => setActiveTeamId(null)}
                    className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg hover:bg-white/5 transition-colors ${!activeTeamId ? "text-primary font-medium" : "text-white/40"}`}
                  >
                    All teams
                  </button>
                  {teams.map((team) => (
                    <button
                      key={team.id}
                      onClick={() => setActiveTeamId(team.id)}
                      className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg hover:bg-white/5 transition-colors flex items-center gap-2 ${activeTeamId === team.id ? "text-primary font-medium" : "text-white/40"}`}
                    >
                      <Users className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">{team.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <Link
            href={`/org/${activeOrg.id}/settings`}
            className="flex items-center gap-1 px-1.5 py-1 text-[10px] text-white/25 hover:text-white/50 transition-colors"
          >
            <ExternalLink className="w-2.5 h-2.5" />
            Manage organization
          </Link>
        </div>
      )}
    </div>
  );
}

type SortOption = "newest" | "oldest" | "name-az" | "largest";

const SORT_LABELS: Record<SortOption, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  "name-az": "Name A–Z",
  largest: "Largest",
};

function MyFilesSection({ onShare, onDelete }: {
  onShare: (file: UserFile, tab: "link" | "users") => void;
  onDelete: (file: UserFile) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const { data: files, isLoading } = useListFiles();

  // Debounced server-side full-text search (kicks in at 2+ chars).
  // When active, replaces the local name-only filter with /api/files/search
  // hits that include snippet + page metadata.
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 250);
    return () => clearTimeout(id);
  }, [searchQuery]);
  const ftsEnabled = debouncedQuery.length >= 2;
  const { data: ftsData, isFetching: isFtsLoading } = useSearchFiles(
    { q: debouncedQuery, limit: 15 },
    {
      query: {
        queryKey: getSearchFilesQueryKey({ q: debouncedQuery, limit: 15 }),
        enabled: ftsEnabled,
        staleTime: 30_000,
      },
    },
  );

  const [batchMode, setBatchMode] = useState(false);
  const [batchSelectedIds, setBatchSelectedIds] = useState<Set<number>>(new Set());
  const [batchTool, setBatchTool] = useState(BATCH_TOOLS[0].id);
  const [batchProcessing, setBatchProcessing] = useState(false);
  const [batchZipping, setBatchZipping] = useState(false);
  const [batchTagInput, setBatchTagInput] = useState("");
  const [batchTagOpen, setBatchTagOpen] = useState(false);

  const bulkDeleteMutation = useBulkDeleteFiles();
  const bulkUpdateMutation = useBulkUpdateFiles();
  const queryClient = useQueryClient();
  const pendingBatchDeleteRef = useRef<{ ids: number[]; timer: ReturnType<typeof setTimeout> } | null>(null);

  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const createConvMutation = useCreateOpenaiConversation();

  const handleBatchZip = () => {
    const ids = Array.from(batchSelectedIds);
    if (ids.length === 0) return;
    setBatchZipping(true);
    try {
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
      setTimeout(() => setBatchZipping(false), 400);
    }
  };

  // Same soft-delete + undo behaviour as /history page.
  const handleBatchDelete = () => {
    const ids = Array.from(batchSelectedIds);
    if (ids.length === 0) return;
    setBatchSelectedIds(new Set());
    queryClient.setQueryData(["/api/files"], (old: UserFile[] | undefined) =>
      Array.isArray(old) ? old.filter((f) => !ids.includes(f.id)) : old,
    );
    const commit = async () => {
      pendingBatchDeleteRef.current = null;
      try {
        const r = await bulkDeleteMutation.mutateAsync({ data: { ids } });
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
    pendingBatchDeleteRef.current = { ids, timer };
    toast({
      title: `${ids.length} file${ids.length !== 1 ? "s" : ""} deleted`,
      description: "Will be removed in 5s.",
      action: (
        <button
          onClick={() => {
            const pending = pendingBatchDeleteRef.current;
            if (!pending) return;
            clearTimeout(pending.timer);
            pendingBatchDeleteRef.current = null;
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

  const handleBatchAddTag = async () => {
    const tag = batchTagInput.trim().toLowerCase().replace(/\s+/g, "-");
    const ids = Array.from(batchSelectedIds);
    if (!tag || ids.length === 0) return;
    try {
      const r = await bulkUpdateMutation.mutateAsync({ data: { ids, addTags: [tag] } });
      toast({ title: `Tagged ${r.updated} file${r.updated !== 1 ? "s" : ""}` });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      setBatchTagOpen(false);
      setBatchTagInput("");
    } catch {
      toast({ title: "Bulk tag failed", variant: "destructive" });
    }
  };

  const lastBatchIndexRef = useRef<number | null>(null);
  const visibleFileIdsRef = useRef<number[]>([]);
  const visibleFilesSnapshotRef = useRef<UserFile[] | null>(null);

  const toggleBatchFile = (id: number, opts?: { shiftKey?: boolean }) => {
    const visible = visibleFileIdsRef.current;
    const idx = visible.indexOf(id);
    setBatchSelectedIds((prev) => {
      const next = new Set(prev);
      if (opts?.shiftKey && lastBatchIndexRef.current != null && idx !== -1) {
        const a = Math.min(lastBatchIndexRef.current, idx);
        const b = Math.max(lastBatchIndexRef.current, idx);
        const targetState = !prev.has(id);
        for (let i = a; i <= b; i++) {
          const fid = visible[i];
          if (fid == null) continue;
          if (targetState) next.add(fid);
          else next.delete(fid);
        }
      } else {
        if (next.has(id)) next.delete(id);
        else next.add(id);
      }
      return next;
    });
    if (idx !== -1) lastBatchIndexRef.current = idx;
  };

  const selectAllBatchVisible = () => {
    const visible = visibleFileIdsRef.current;
    if (visible.length === 0) return;
    setBatchSelectedIds((prev) =>
      visible.every((id) => prev.has(id))
        ? new Set()
        : new Set(visible),
    );
  };

  const handleBatchProcess = async () => {
    if (batchSelectedIds.size === 0 || !batchTool) return;
    setBatchProcessing(true);
    try {
      const jobRequests = Array.from(batchSelectedIds).map((fileId) => ({ toolId: batchTool, inputFileId: fileId }));
      const res = await fetch(`${BASE_URL}/api/jobs/batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ jobs: jobRequests }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      const jobIds: number[] = (data.jobs || []).map((j: { id: number }) => j.id);
      const conv = await createConvMutation.mutateAsync({ data: { title: `Batch: ${batchTool.replace(/_/g, " ")}` } });
      setBatchMode(false);
      setBatchSelectedIds(new Set());
      setLocation(`/chat?id=${conv.id}&batchJobIds=${jobIds.join(",")}&batchTool=${encodeURIComponent(batchTool)}`);
    } catch {
      toast({ title: "Batch failed", description: "Could not submit batch jobs.", variant: "destructive" });
    } finally {
      setBatchProcessing(false);
    }
  };

  const allTags = Array.from(new Set((files ?? []).flatMap((f) => f.tags ?? []))).sort();

  const visibleFiles: UserFile[] = (() => {
    let list: UserFile[] = files ?? [];
    if (activeTag) list = list.filter((f) => (f.tags ?? []).includes(activeTag));
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((f) =>
        (f.displayName ?? f.originalName).toLowerCase().includes(q) ||
        f.originalName.toLowerCase().includes(q)
      );
    }
    list = [...list].sort((a, b) => {
      if (sortBy === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === "oldest") return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === "name-az") return (a.displayName ?? a.originalName).localeCompare(b.displayName ?? b.originalName);
      if (sortBy === "largest") return b.sizeBytes - a.sizeBytes;
      return 0;
    });
    return list;
  })();

  if (isLoading) {
    return (
      <div className="px-4 space-y-2 mt-2">
        <Skeleton className="h-4 w-20 bg-white/5" />
        <Skeleton className="h-8 w-full bg-white/5" />
        <Skeleton className="h-8 w-full bg-white/5" />
      </div>
    );
  }

  const hasFiles = files && files.length > 0;
  const noResults = hasFiles && visibleFiles.length === 0;

  // Sync the visible-id ref so shift-click range select and select-all
  // operate on the currently rendered slice (filtered/searched/sorted).
  visibleFileIdsRef.current = visibleFiles.map((f) => f.id);
  visibleFilesSnapshotRef.current = visibleFiles;

  return (
    <div className="px-2 mt-2">
      <div className="flex items-center">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1.5 flex-1 px-2 py-1.5 text-white/40 text-xs font-semibold tracking-wider uppercase hover:text-white/60 transition-colors"
        >
          {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          My Files
          <span className="ml-auto text-white/30 font-normal normal-case tracking-normal">
            {files?.length ?? 0}
          </span>
        </button>
        {files && files.length > 0 && (
          <button
            onClick={() => { setBatchMode((v) => !v); setBatchSelectedIds(new Set()); }}
            title={batchMode ? "Exit batch select" : "Batch select files"}
            className={`p-1.5 rounded-md transition-colors text-[9px] font-medium flex items-center gap-1 mr-1 ${batchMode ? "bg-primary/20 text-primary" : "text-white/30 hover:text-primary hover:bg-white/5"}`}
          >
            <Layers className="w-3 h-3" />
            {batchMode ? "Done" : "Select"}
          </button>
        )}
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {/* Search + Sort row */}
            {hasFiles && (
              <div className="flex items-center gap-1.5 mt-1.5 px-1">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-white/25 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search files…"
                    className="w-full text-[10px] bg-white/5 border border-white/10 rounded-lg pl-6 pr-6 py-1 text-foreground placeholder:text-white/25 outline-none focus:border-primary/40 focus:bg-white/8 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      className="flex-shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-white/40 hover:text-white/60 hover:bg-white/8 transition-colors"
                      title={`Sort: ${SORT_LABELS[sortBy]}`}
                    >
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-40 bg-card border-white/10 text-foreground z-[200]">
                    {(Object.keys(SORT_LABELS) as SortOption[]).map((opt) => (
                      <DropdownMenuItem
                        key={opt}
                        onClick={() => setSortBy(opt)}
                        className={`text-xs cursor-pointer gap-2 ${sortBy === opt ? "text-primary bg-primary/10" : ""}`}
                      >
                        {SORT_LABELS[opt]}
                        {sortBy === opt && <Check className="w-3 h-3 ml-auto" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}

            {/* Tag filter bar */}
            {!batchMode && allTags.length > 0 && (
              <div className="flex items-center gap-1 overflow-x-auto pb-1 mt-1.5 px-1 scrollbar-none">
                <button
                  onClick={() => setActiveTag(null)}
                  className={`flex-shrink-0 text-[9px] px-2 py-0.5 rounded-full border transition-colors ${
                    activeTag === null
                      ? "bg-primary/20 text-primary border-primary/30"
                      : "bg-white/5 text-white/40 border-white/10 hover:text-white/60"
                  }`}
                >
                  All
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                    className={`flex-shrink-0 text-[9px] px-2 py-0.5 rounded-full border transition-colors ${
                      activeTag === tag
                        ? tagColor(tag)
                        : "bg-white/5 text-white/40 border-white/10 hover:text-white/60"
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}

            {!hasFiles ? (
              <p className="px-3 py-2 text-[10px] text-white/25 italic">
                Files you upload will appear here.
              </p>
            ) : ftsEnabled ? (
              // Server-side full-text search results (filename + extracted content)
              isFtsLoading && !ftsData ? (
                <p className="px-3 py-2 text-[10px] text-white/40 italic">Searching content…</p>
              ) : (ftsData?.hits?.length ?? 0) === 0 ? (
                <p className="px-3 py-2 text-[10px] text-white/25 italic">
                  No files matching "{searchQuery}".
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto space-y-0.5 pr-1 mt-1">
                  {(ftsData?.hits ?? []).map((hit, i) => {
                    // Click-through: open the file in a new tab with the PDF
                    // viewer focused on the matched page + highlighted term
                    // (mirrors history-page FilePreviewModal behaviour).
                    const openHit = () => {
                      const isPdf = hit.file.mimeType === "application/pdf";
                      const frag: string[] = [];
                      if (isPdf && hit.page && hit.page > 0) frag.push(`page=${hit.page}`);
                      if (isPdf && debouncedQuery) frag.push(`search=${encodeURIComponent(debouncedQuery)}`);
                      const url = `${BASE_URL}/api/files/${hit.file.id}/download${frag.length ? `#${frag.join("&")}` : ""}`;
                      window.open(url, "_blank", "noopener,noreferrer");
                    };
                    return (
                      <motion.div
                        key={hit.file.id}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.04 }}
                      >
                        <div className="cursor-pointer" onClick={batchMode ? undefined : openHit}>
                          <FileRow
                            file={hit.file as UserFile}
                            allTags={allTags}
                            onShare={onShare}
                            onDelete={onDelete}
                            batchMode={batchMode}
                            isSelected={batchSelectedIds.has(hit.file.id)}
                            onToggle={(opts) => toggleBatchFile(hit.file.id, opts)}
                          />
                        </div>
                        {(hit.snippet || hit.page != null) && (
                          <button
                            type="button"
                            onClick={openHit}
                            className="block w-full text-left pl-7 pr-2 pb-1.5 -mt-0.5 hover:bg-white/[0.02] rounded"
                          >
                            {hit.page != null && (
                              <span className="inline-block mr-1 text-[8px] font-medium text-primary bg-primary/10 border border-primary/20 rounded px-1 py-px align-middle">
                                p.{hit.page}
                              </span>
                            )}
                            {hit.snippet && (
                              <span
                                className="text-[9px] text-white/45 leading-snug [&_mark]:bg-amber-300/30 [&_mark]:text-amber-100 [&_mark]:rounded [&_mark]:px-0.5"
                                dangerouslySetInnerHTML={{ __html: hit.snippet }}
                              />
                            )}
                          </button>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )
            ) : noResults ? (
              <p className="px-3 py-2 text-[10px] text-white/25 italic">
                {activeTag ? `No files with tag "${activeTag}".` : "No files."}
              </p>
            ) : (
              <div className="max-h-64 overflow-y-auto space-y-0.5 pr-1 mt-1">
                {visibleFiles.map((file, i) => (
                  <motion.div
                    key={file.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.04 }}
                  >
                    <FileRow
                      file={file}
                      allTags={allTags}
                      onShare={onShare}
                      onDelete={onDelete}
                      batchMode={batchMode}
                      isSelected={batchSelectedIds.has(file.id)}
                      onToggle={(opts) => toggleBatchFile(file.id, opts)}
                    />
                  </motion.div>
                ))}
              </div>
            )}

            {/* Batch action bar */}
            <AnimatePresence>
              {batchMode && batchSelectedIds.size > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="mt-2 mx-1 rounded-xl border border-primary/30 bg-primary/5 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-semibold text-primary flex items-center gap-1.5">
                      <Zap className="w-3 h-3" />
                      {batchSelectedIds.size} file{batchSelectedIds.size > 1 ? "s" : ""} selected
                    </p>
                    <button
                      onClick={selectAllBatchVisible}
                      className="text-[9px] text-white/50 hover:text-primary underline-offset-2 hover:underline"
                      title="Select / deselect all visible"
                    >
                      {visibleFileIdsRef.current.length > 0 && visibleFileIdsRef.current.every((id) => batchSelectedIds.has(id))
                        ? "Deselect all"
                        : "Select all"}
                    </button>
                  </div>
                  <p className="text-[9px] text-white/30 italic -mt-1">Tip: shift-click for range</p>
                  <select
                    value={batchTool}
                    onChange={(e) => setBatchTool(e.target.value)}
                    className="w-full bg-white/10 border border-white/10 rounded-lg px-2 py-1.5 text-[10px] text-foreground outline-none focus:border-primary/50"
                  >
                    {BATCH_TOOLS.map((t) => (
                      <option key={t.id} value={t.id} className="bg-[#0f1117] text-foreground">
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-1.5">
                    <button
                      onClick={handleBatchProcess}
                      disabled={batchProcessing}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-[10px] font-semibold transition-colors disabled:opacity-50"
                    >
                      {batchProcessing ? (
                        <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Zap className="w-3 h-3" />
                      )}
                      Process All
                    </button>
                    <button
                      onClick={() => { setBatchMode(false); setBatchSelectedIds(new Set()); }}
                      className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/60 text-[10px] transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                  {/* Bulk file management: ZIP / Tag / Delete */}
                  <div className="flex gap-1.5 pt-1.5 border-t border-white/5">
                    <button
                      onClick={handleBatchZip}
                      disabled={batchZipping}
                      className="flex-1 flex items-center justify-center gap-1 py-1 rounded-md bg-white/5 hover:bg-white/10 text-white/80 text-[10px] transition-colors disabled:opacity-50"
                      title="Download selected files as a ZIP"
                    >
                      {batchZipping
                        ? <div className="w-2.5 h-2.5 border border-white border-t-transparent rounded-full animate-spin" />
                        : <Archive className="w-2.5 h-2.5" />}
                      ZIP
                    </button>
                    <button
                      onClick={() => { setBatchTagInput(""); setBatchTagOpen(true); }}
                      className="flex-1 flex items-center justify-center gap-1 py-1 rounded-md bg-white/5 hover:bg-white/10 text-white/80 text-[10px] transition-colors"
                    >
                      <Tag className="w-2.5 h-2.5" /> Tag
                    </button>
                    <button
                      disabled
                      title="Folder support coming next"
                      className="flex-1 flex items-center justify-center gap-1 py-1 rounded-md bg-white/5 text-white/30 text-[10px] cursor-not-allowed"
                    >
                      <File className="w-2.5 h-2.5" /> Move
                    </button>
                    <button
                      onClick={handleBatchDelete}
                      className="flex-1 flex items-center justify-center gap-1 py-1 rounded-md bg-destructive/10 hover:bg-destructive/20 text-destructive text-[10px] transition-colors"
                    >
                      <Trash2 className="w-2.5 h-2.5" /> Delete
                    </button>
                  </div>
                  {batchTagOpen && (
                    <div className="pt-1.5 border-t border-white/5 space-y-1.5">
                      <input
                        autoFocus
                        value={batchTagInput}
                        onChange={(e) => setBatchTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && batchTagInput.trim()) { e.preventDefault(); handleBatchAddTag(); }
                          if (e.key === "Escape") { setBatchTagOpen(false); setBatchTagInput(""); }
                        }}
                        placeholder="Tag name"
                        className="w-full bg-white/10 border border-white/10 rounded-md px-2 py-1 text-[10px] text-foreground placeholder:text-white/30 outline-none focus:border-primary/50"
                      />
                      <div className="flex gap-1.5">
                        <button
                          onClick={handleBatchAddTag}
                          disabled={!batchTagInput.trim() || bulkUpdateMutation.isPending}
                          className="flex-1 py-1 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-[10px] font-semibold disabled:opacity-50"
                        >
                          {bulkUpdateMutation.isPending ? "Saving…" : "Add tag"}
                        </button>
                        <button
                          onClick={() => { setBatchTagOpen(false); setBatchTagInput(""); }}
                          className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/15 text-white/60 text-[10px]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SharedWithMeSection() {
  const [expanded, setExpanded] = useState(false);
  const [openDetailId, setOpenDetailId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { t } = useLanguage();
  const { data: sharedData, isLoading } = useGetSharedWithMe({
    query: { queryKey: getGetSharedWithMeQueryKey(), refetchInterval: 30_000 },
  });
  const markShareSeen = useMarkShareSeen();

  const newCount = sharedData?.newCount ?? 0;
  const items = sharedData?.items ?? [];

  const handleToggleDetail = (shareId: number, isNew: boolean) => {
    const isOpening = openDetailId !== shareId;
    setOpenDetailId(isOpening ? shareId : null);
    if (isOpening && isNew) {
      // Optimistic update: immediately mark the item as seen in the cache
      // so the badge and new-dot disappear without waiting for the network.
      queryClient.setQueryData(getGetSharedWithMeQueryKey(), (old: { items: { shareId: number; isNew: boolean }[]; newCount: number } | undefined) => {
        if (!old) return old;
        return {
          ...old,
          newCount: Math.max(0, old.newCount - 1),
          items: old.items.map((it) =>
            it.shareId === shareId ? { ...it, isNew: false } : it
          ),
        };
      });
      markShareSeen.mutate({ shareId }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetSharedWithMeQueryKey() });
        },
      });
    }
  };

  const handleDownload = (shareId: number) => {
    window.open(`${BASE_URL}/api/files/shared-with-me/${shareId}/download`, "_blank");
  };

  if (isLoading) return null;

  return (
    <div className="px-2 mt-2">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center gap-1.5 w-full px-2 py-1.5 text-white/40 text-xs font-semibold tracking-wider uppercase hover:text-white/60 transition-colors"
      >
        {expanded ? (
          <ChevronDown className="w-3 h-3" />
        ) : (
          <ChevronRight className="w-3 h-3" />
        )}
        {t("sidebar.sharedWithMe")}
        <span className="ml-auto flex items-center gap-1.5">
          <AnimatePresence>
            {newCount > 0 && (
              <motion.span
                key="unread-badge"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 20 }}
                className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-primary text-[9px] font-bold text-primary-foreground leading-none"
              >
                {newCount}
              </motion.span>
            )}
          </AnimatePresence>
          <span className="text-white/30 font-normal normal-case tracking-normal">
            {items.length}
          </span>
        </span>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {items.length === 0 ? (
              <p className="px-3 py-2 text-[10px] text-white/25 italic">
                Files shared with you will appear here.
              </p>
            ) : (
              <div className="max-h-64 overflow-y-auto space-y-0.5 pr-1 mt-1">
                {items.map((item, i) => {
                  const isDetailOpen = openDetailId === item.shareId;
                  return (
                    <motion.div
                      key={item.shareId}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.04 }}
                    >
                      <div
                        className={`flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5 group cursor-pointer relative transition-colors ${isDetailOpen ? "bg-white/5" : ""}`}
                        onClick={() => handleToggleDetail(item.shareId, item.isNew)}
                      >
                        {item.isNew && (
                          <span className="absolute left-0.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-primary" />
                        )}
                        <FileText className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs truncate leading-tight ${item.isNew ? "text-foreground font-medium" : "text-foreground/80"}`} title={item.file.originalName}>
                            {item.file.originalName}
                          </p>
                          <p className="text-[10px] text-muted-foreground">from {item.ownerName}</p>
                        </div>
                        <ChevronDown className={`w-3 h-3 text-white/20 flex-shrink-0 transition-transform duration-150 ${isDetailOpen ? "rotate-180" : ""}`} />
                      </div>
                      <AnimatePresence>
                        {isDetailOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.15 }}
                            className="overflow-hidden"
                          >
                            <div className="mx-2 mb-1 px-2.5 py-2 rounded-lg bg-white/3 border border-white/8 space-y-1.5">
                              <div className="space-y-0.5">
                                <p className="text-[10px] text-white/40 uppercase tracking-wider font-semibold">Size</p>
                                <p className="text-[11px] text-foreground/80">{formatBytes(item.file.sizeBytes)}</p>
                              </div>
                              <div className="space-y-0.5">
                                <p className="text-[10px] text-white/40 uppercase tracking-wider font-semibold">Shared</p>
                                <p className="text-[11px] text-foreground/80">{formatDate(item.file.createdAt)}</p>
                              </div>
                              <button
                                onClick={(e) => { e.stopPropagation(); handleDownload(item.shareId); }}
                                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary text-[10px] font-semibold transition-colors"
                              >
                                <Download className="w-3 h-3" />
                                Download
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TeamFilesSection({ teamId, onShare, onDelete }: {
  teamId: number;
  onShare: (file: UserFile, tab: "link" | "users") => void;
  onDelete: (file: UserFile) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const { data: files, isLoading } = useListTeamFiles(teamId);
  const { activeOrgId } = useOrgContext();
  const { data: teams = [] } = useListOrgTeams(activeOrgId ?? 0);
  const teamName = teams.find((t) => t.id === teamId)?.name ?? "Team";
  const uploadMutation = useUploadFile();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadMutation.mutateAsync({ data: { file, teamId } });
      queryClient.invalidateQueries({ queryKey: getListTeamFilesQueryKey(teamId) });
      toast({ title: "Uploaded", description: `"${file.name}" added to ${teamName}.` });
    } catch {
      toast({ title: "Upload failed", description: "Could not upload file to team.", variant: "destructive" });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const allTags = Array.from(new Set((files ?? []).flatMap((f) => f.tags ?? []))).sort();

  if (isLoading) {
    return (
      <div className="px-4 space-y-2 mt-2">
        <Skeleton className="h-4 w-24 bg-white/5" />
        <Skeleton className="h-8 w-full bg-white/5" />
      </div>
    );
  }

  return (
    <div className="px-2 mt-2">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={handleFileChange}
      />
      <div className="flex items-center gap-1">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1.5 flex-1 px-2 py-1.5 text-white/40 text-xs font-semibold tracking-wider uppercase hover:text-white/60 transition-colors"
        >
          {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          Team Files
          <span className="ml-auto text-white/30 font-normal normal-case tracking-normal">
            {files?.length ?? 0}
          </span>
        </button>
        <button
          onClick={handleUploadClick}
          disabled={uploadMutation.isPending}
          title={`Upload to ${teamName}`}
          className="flex items-center gap-1 px-1.5 py-1 rounded text-white/30 hover:text-primary hover:bg-white/5 transition-colors text-[10px] font-medium"
        >
          <Upload className="w-3 h-3" />
          <span className="hidden sm:inline truncate max-w-[6rem]">{teamName}</span>
        </button>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {!files || files.length === 0 ? (
              <p className="px-3 py-2 text-[10px] text-white/25 italic">
                No files yet. Upload a PDF to share with {teamName}.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto space-y-0.5 pr-1 mt-1">
                {files.map((file, i) => (
                  <motion.div
                    key={file.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.04 }}
                  >
                    <FileRow
                      file={file}
                      allTags={allTags}
                      onShare={onShare}
                      onDelete={onDelete}
                      uploaderName={file.uploaderName ?? undefined}
                    />
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TeamConversationsSection({ teamId }: { teamId: number }) {
  const [, setLocation] = useLocation();
  const [expanded, setExpanded] = useState(true);
  const { data: convs, isLoading } = useListTeamConversations(teamId);

  const grouped: { memberName: string; convs: OpenaiConversation[] }[] = React.useMemo(() => {
    if (!convs) return [];
    const map = new Map<string, OpenaiConversation[]>();
    for (const conv of convs as OpenaiConversation[]) {
      const key = conv.memberName ?? "Unknown";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(conv);
    }
    return Array.from(map.entries()).map(([memberName, convList]) => ({ memberName, convs: convList }));
  }, [convs]);

  if (isLoading) {
    return (
      <div className="px-4 space-y-2 mt-2">
        <Skeleton className="h-4 w-28 bg-white/5" />
        <Skeleton className="h-6 w-full bg-white/5" />
      </div>
    );
  }

  return (
    <div className="px-2 mt-2">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center gap-1.5 w-full px-2 py-1.5 text-white/40 text-xs font-semibold tracking-wider uppercase hover:text-white/60 transition-colors"
      >
        {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        Team Chats
        <span className="ml-auto text-white/30 font-normal normal-case tracking-normal">
          {convs?.length ?? 0}
        </span>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {grouped.length === 0 ? (
              <p className="px-3 py-2 text-[10px] text-white/25 italic">
                Team conversations will appear here.
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto pr-1 mt-1">
                {grouped.map(({ memberName, convs: memberConvs }) => (
                  <div key={memberName} className="mb-1">
                    <p className="px-2 pt-1 pb-0.5 text-[9px] font-semibold text-white/25 uppercase tracking-wider truncate">
                      {memberName}
                    </p>
                    {memberConvs.map((conv, i) => (
                      <motion.div
                        key={conv.id}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.04 }}
                        onClick={() => setLocation(`/chat?id=${conv.id}`)}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5 cursor-pointer group"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-indigo-400/70 flex-shrink-0" />
                        <p className="text-xs text-foreground/80 truncate leading-tight flex-1" title={conv.title}>
                          {conv.title}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024 * 1024;

function StorageIndicator() {
  const { data } = useGetAccountDashboard({ query: { queryKey: getGetAccountDashboardQueryKey(), refetchInterval: 60_000, staleTime: 30_000 } });
  if (!data) return null;
  const bytes = data.storageBytesUsed;
  const pct = Math.min((bytes / STORAGE_LIMIT_BYTES) * 100, 100);
  const barColor = pct >= 95 ? "bg-destructive" : pct >= 80 ? "bg-amber-500" : "bg-primary/70";
  const textColor = pct >= 95 ? "text-destructive" : pct >= 80 ? "text-amber-400" : "text-white/30";
  const mb = (bytes / (1024 * 1024)).toFixed(0);
  const gbLimit = 5;
  return (
    <div className="mb-1">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5 text-white/30">
          <HardDrive className="w-3 h-3" />
          <span className="text-[10px]">Storage</span>
        </div>
        <span className={`text-[10px] font-medium ${textColor}`}>
          {Number(mb) >= 1024 ? `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB` : `${mb} MB`} / {gbLimit} GB
        </span>
      </div>
      <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
        <div className={`h-full ${barColor} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data: user, isLoading: isUserLoading } = useGetMe();
  const logoutMutation = useLogout();
  const createChatMutation = useCreateOpenaiConversation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useLanguage();

  const { activeTeamId } = useOrgContext();
  const unreadShareCount = useUnreadShareCount();

  const [shareDialogFile, setShareDialogFile] = useState<UserFile | null>(null);
  const [shareDialogTab, setShareDialogTab] = useState<"link" | "users">("link");
  const [deleteConfirmFile, setDeleteConfirmFile] = useState<UserFile | null>(null);
  const deleteFileMutation = useDeleteFile();

  const handleSidebarShare = (file: UserFile, tab: "link" | "users") => {
    setShareDialogTab(tab);
    setShareDialogFile(file);
  };
  const handleSidebarDelete = (file: UserFile) => setDeleteConfirmFile(file);
  const confirmSidebarDelete = async () => {
    if (!deleteConfirmFile) return;
    try {
      await deleteFileMutation.mutateAsync({ id: deleteConfirmFile.id });
      toast({ title: "File deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
    } catch {
      toast({ title: "Failed to delete file", variant: "destructive" });
    } finally {
      setDeleteConfirmFile(null);
    }
  };

  useEffect(() => {
    if (!isUserLoading && !user) {
      setLocation("/login");
    }
  }, [isUserLoading, user, setLocation]);

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
      queryClient.clear();
      setLocation("/login");
    } catch (error) {
      toast({ title: "Error", description: "Failed to logout", variant: "destructive" });
    }
  };

  const handleNewChat = async () => {
    try {
      const chat = await createChatMutation.mutateAsync({
        data: {
          title: t("sidebar.newConversation"),
          ...(activeTeamId ? { teamId: activeTeamId } : {}),
        },
      });
      setLocation(`/chat?id=${chat.id}`);
    } catch (error) {
      toast({ title: "خطأ", description: "تعذّر إنشاء المحادثة", variant: "destructive" });
    }
  };


  if (isUserLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
          <p className="text-muted-foreground animate-pulse">{t("sidebar.loading")}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
          <p className="text-muted-foreground animate-pulse">{t("sidebar.loading")}</p>
        </div>
      </div>
    );
  }

  const style = {
    "--sidebar-width": "18rem",
    "--sidebar-width-icon": "4rem",
  } as React.CSSProperties;

  return (
    <SidebarProvider style={style}>
      <div className="flex h-screen w-full bg-background overflow-hidden selection:bg-primary/30">
        <Sidebar className="border-r border-white/5 bg-gray-950/90 backdrop-blur-xl">
          <SidebarHeader className="p-4 pb-0">
            <div className="flex items-center gap-3 mb-3">
              <img src={`${import.meta.env.BASE_URL}images/noversa-logo.png`} alt="Noversa AI" className="h-12 w-auto" />
            </div>
            <OrgSwitcherSection />
            <div className="pt-3 pb-2">
              <Button 
                onClick={handleNewChat}
                disabled={createChatMutation.isPending}
                className="w-full justify-start gap-2 bg-white/5 hover:bg-white/10 border border-white/5 shadow-none text-foreground transition-all duration-300"
                variant="outline"
              >
                {createChatMutation.isPending ? (
                  <div className="w-4 h-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                ) : (
                  <Plus className="w-4 h-4 text-primary" />
                )}
                {t("sidebar.newConversation")}
              </Button>
            </div>
          </SidebarHeader>
          
          <SidebarContent className="overflow-y-auto">
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {NAV_KEYS.map((item) => {
                    if ("href" in item && item.href) {
                      // External nav item (e.g. LaTeX Editor)
                      const ext = item as ExternalNavItem;
                      return (
                        <SidebarMenuItem key={ext.label}>
                          <SidebarMenuButton asChild>
                            <a href={ext.href} className="flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group text-muted-foreground hover:bg-white/5 hover:text-foreground">
                              <ext.icon className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 text-muted-foreground/70" />
                              <span>{ext.label}</span>
                            </a>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    }
                    // Internal nav item
                    const int = item as InternalNavItem;
                    return (
                      <SidebarMenuItem key={int.key}>
                        <SidebarMenuButton asChild isActive={location.startsWith(int.url)}>
                          <Link href={int.url} className={clsx(
                            "flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group relative overflow-hidden",
                            location.startsWith(int.url)
                              ? "bg-primary/10 text-primary font-medium"
                              : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                          )}>
                            {location.startsWith(int.url) && (
                              <motion.div
                                layoutId="active-nav"
                                className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-r-full"
                              />
                            )}
                            <int.icon className={clsx(
                              "w-5 h-5 transition-transform duration-200 group-hover:scale-110",
                              location.startsWith(int.url) ? "text-primary" : "text-muted-foreground/70"
                            )} />
                            <span>{t(int.key)}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <div className="mt-1">
              {activeTeamId && (
                <TeamConversationsSection teamId={activeTeamId} />
              )}
              <MyFilesSection onShare={handleSidebarShare} onDelete={handleSidebarDelete} />
            </div>
          </SidebarContent>

          <SidebarFooter className="p-4 border-t border-white/5">
            <div className="flex items-center justify-between mb-3">
              <Link href="/profile" className="flex items-center gap-3 overflow-hidden flex-1 min-w-0 rounded-lg p-1 -m-1 hover:bg-white/5 transition-colors cursor-pointer">
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-accent/50 to-primary/50 flex items-center justify-center flex-shrink-0 text-white font-semibold shadow-inner border border-white/10">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col truncate">
                  <span className="text-sm font-medium text-foreground truncate">{user.name}</span>
                  <span className="text-xs text-muted-foreground truncate">{user.email}</span>
                </div>
              </Link>
              <Button 
                variant="ghost" 
                size="icon" 
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                onClick={handleLogout}
                disabled={logoutMutation.isPending}
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
            <StorageIndicator />
          </SidebarFooter>
        </Sidebar>

        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex lg:hidden items-center justify-between p-4 border-b border-white/5 bg-gradient-to-r from-gray-950/90 via-gray-900/80 to-background/80 backdrop-blur-md sticky top-0 z-50">
            <div className="flex items-center gap-3">
              <div className="relative">
                <SidebarTrigger className="text-foreground" />
                <AnimatePresence>
                  {unreadShareCount > 0 && (
                    <motion.span
                      key="unread-dot"
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 400, damping: 20 }}
                      className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-primary border-2 border-background pointer-events-none"
                    />
                  )}
                </AnimatePresence>
              </div>
              <img src={`${import.meta.env.BASE_URL}images/noversa-logo.png`} alt="Noversa AI" className="h-7 w-auto" />
            </div>
          </header>
          
          <main className="flex-1 overflow-hidden relative">
            <motion.div
              key={location}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="h-full"
            >
              {children}
            </motion.div>
          </main>
        </div>
      </div>

      {shareDialogFile && (
        <FileShareDialog
          file={shareDialogFile}
          initialTab={shareDialogTab}
          open={!!shareDialogFile}
          onOpenChange={(open) => { if (!open) setShareDialogFile(null); }}
        />
      )}

      <AlertDialog open={!!deleteConfirmFile} onOpenChange={(open) => { if (!open) setDeleteConfirmFile(null); }}>
        <AlertDialogContent className="bg-card border-white/10 text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete file?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              {deleteConfirmFile?.displayName ?? deleteConfirmFile?.originalName} will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/5 border-white/10 hover:bg-white/10 text-foreground">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); confirmSidebarDelete(); }}
              className="bg-destructive hover:bg-destructive/90 text-white"
              disabled={deleteFileMutation.isPending}
            >
              {deleteFileMutation.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarProvider>
  );
}

function clsx(...classes: (string | boolean | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}
