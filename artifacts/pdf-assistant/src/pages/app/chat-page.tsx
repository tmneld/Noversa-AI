import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useDropzone } from "react-dropzone";
import {
  Send, Paperclip, FileText, X, AlertCircle, Sparkles,
  Loader2, CheckCircle2, Download, XCircle,
  FileOutput, Lock, Scissors, Layers, ImageIcon, FileType2, RotateCcw,
  Eye, Link2, BookOpen, Check, Play
} from "lucide-react";
import { AppLayout } from "@/components/layout/app-layout";
import { MessageBubble } from "@/components/chat/message-bubble";
import { PdfPreviewModal } from "@/components/chat/pdf-preview-modal";
import { useChatStream, type CitationMap } from "@/hooks/use-chat-stream";
import {
  useGetOpenaiConversation,
  getGetOpenaiConversationQueryKey,
  useUploadFile,
  useCreateOpenaiConversation,
  useGetMe,
  useGetSharedWithMe,
  getGetSharedWithMeQueryKey,
  type UserFile,
} from "@workspace/api-client-react";
import { useOrgContext } from "@/contexts/org-context";
import { useQueryClient } from "@tanstack/react-query";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/contexts/language-context";

const PROMPT_ICONS: { icon: React.ElementType; color: string; key: "prompt.compress" | "prompt.protect" | "prompt.merge" | "prompt.extract" | "prompt.convert" | "prompt.images" }[] = [
  { icon: FileOutput, color: "text-blue-400",    key: "prompt.compress" },
  { icon: Lock,       color: "text-amber-400",   key: "prompt.protect"  },
  { icon: Layers,     color: "text-violet-400",  key: "prompt.merge"    },
  { icon: Scissors,   color: "text-rose-400",    key: "prompt.extract"  },
  { icon: FileType2,  color: "text-emerald-400", key: "prompt.convert"  },
  { icon: ImageIcon,  color: "text-cyan-400",    key: "prompt.images"   },
];

type JobStatus = "queued" | "processing" | "completed" | "failed";

interface ActiveJob {
  id: number;
  status: JobStatus;
  outputFileId?: number;
  outputFilename?: string;
  errorMessage?: string;
  toolLabel?: string;
  toolId?: string;
  dismissed?: boolean;
}

function getJobProgressText(toolId: string | undefined, status: "queued" | "processing"): string {
  const s = status === "queued";
  switch (toolId) {
    case "merge_pdf":
      return s ? "في الطابور — جاري تجهيز الدمج…" : "جاري دمج ملفات الـ PDF في ملف واحد…";
    case "merge_all_to_pdf":
      return s ? "في الطابور — جاري تجهيز الدمج…" : "جاري تحويل ودمج جميع الملفات في ملف PDF واحد…";
    case "images_to_pdf":
      return s ? "في الطابور — جاري تجهيز الدمج…" : "جاري دمج الصور في ملف PDF واحد…";
    case "compress_pdf":
      return s ? "في الطابور — جاري تجهيز الضغط…" : "جاري ضغط الـ PDF وتقليل حجمه…";
    case "pptx_to_pdf":
    case "docx_to_pdf":
    case "word_to_pdf":
      return s ? "في الطابور — جاري التحضير…" : "جاري تحويل الملف إلى PDF…";
    case "xlsx_to_pdf":
      return s ? "في الطابور — جاري التحضير…" : "جاري تحويل جدول الـ Excel إلى PDF…";
    case "split_pdf":
      return s ? "في الطابور — جاري التحضير…" : "جاري تقسيم ملف الـ PDF…";
    case "extract_pages":
    case "extract_page_ranges":
      return s ? "في الطابور — جاري التحضير…" : "جاري استخراج الصفحات المطلوبة…";
    case "delete_pages":
      return s ? "في الطابور — جاري التحضير…" : "جاري حذف الصفحات…";
    case "protect_pdf":
      return s ? "في الطابور — جاري التحضير…" : "جاري تشفير الملف وإضافة كلمة المرور…";
    case "unlock_pdf":
      return s ? "في الطابور — جاري التحضير…" : "جاري إزالة الحماية من الملف…";
    case "rotate_pdf":
      return s ? "في الطابور — جاري التحضير…" : "جاري تدوير الصفحات…";
    case "watermark_pdf":
      return s ? "في الطابور — جاري التحضير…" : "جاري إضافة العلامة المائية…";
    case "number_pages":
      return s ? "في الطابور — جاري التحضير…" : "جاري إضافة أرقام الصفحات…";
    case "highlight_text":
      return s ? "في الطابور — جاري التحضير…" : "جاري تظليل الكلمات في ملف الـ PDF…";
    case "highlight_text_docx":
      return s ? "في الطابور — جاري التحضير…" : "جاري تظليل الكلمات في ملف Word…";
    case "pdf_to_word":
    case "pdf_to_docx":
      return s ? "في الطابور — جاري التحضير…" : "جاري تحويل الـ PDF إلى Word…";
    case "pdf_to_jpg":
    case "pdf_to_png":
    case "extract_pages_as_images":
      return s ? "في الطابور — جاري التحضير…" : "جاري تحويل صفحات الـ PDF إلى صور…";
    case "pptx_to_jpg":
    case "pptx_to_png":
      return s ? "في الطابور — جاري التحضير…" : "جاري تحويل شرائح العرض إلى صور…";
    case "merge_pptx":
      return s ? "في الطابور — جاري التحضير…" : "جاري دمج ملفات الباوربوينت…";
    case "pptx_extract_slides":
      return s ? "في الطابور — جاري التحضير…" : "جاري استخراج الشرائح المطلوبة…";
    case "pptx_delete_slides":
      return s ? "في الطابور — جاري التحضير…" : "جاري حذف الشرائح المحددة…";
    case "pptx_to_docx":
      return s ? "في الطابور — جاري التحضير…" : "جاري تحويل العرض إلى Word…";
    case "blank_pdf_form":
      return s ? "في الطابور — جاري تحليل النموذج…" : "جاري تفريغ القيم المملوءة مع الحفاظ على الهيكل…";
    case "ocr_pdf":
      return s ? "في الطابور — جاري التحضير…" : "جاري قراءة النصوص بدقة عالية (300 DPI)…";
    case "ocr_image":
      return s ? "في الطابور — جاري التحضير…" : "جاري استخراج النصوص من الصورة بدقة عالية…";
    case "ocr_pptx":
      return s ? "في الطابور — جاري التحضير…" : "جاري استخراج النصوص من شرائح العرض…";
    case "convert_image":
      return s ? "في الطابور — جاري التحضير…" : "جاري تحويل صيغة الصورة…";
    case "remove_background":
      return s ? "في الطابور — جاري التحضير…" : "جاري إزالة خلفية الصورة…";
    case "resize_image":
      return s ? "في الطابور — جاري التحضير…" : "جاري تغيير حجم الصورة…";
    case "xlsx_to_csv":
      return s ? "في الطابور — جاري التحضير…" : "جاري تحويل جدول Excel إلى CSV…";
    default:
      return s ? "في الطابور — جاري التحضير…" : "جاري معالجة الملف…";
  }
}

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

interface PreloadedFile {
  id: number;
  name: string;
  mimeType: string;
}

export default function ChatPage() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const { activeTeamId } = useOrgContext();
  const searchParams = new URLSearchParams(window.location.search);
  const conversationIdParam = searchParams.get("id");
  const conversationId = conversationIdParam ? parseInt(conversationIdParam, 10) : undefined;
  const initialMsg = searchParams.get("msg") || searchParams.get("message") || "";

  const batchJobIdsParam = searchParams.get("batchJobIds");
  const batchToolParam = searchParams.get("batchTool") || "";

  // Files preloaded from My Files via "Open in Chat"
  const preloadFileIds = (searchParams.get("preloadFileIds") || "").split(",").map(Number).filter(Boolean);
  const preloadFileNames = (searchParams.get("preloadFileNames") || "").split(",").map(decodeURIComponent).filter(Boolean);
  const preloadFileMimes = (searchParams.get("preloadFileMimes") || "").split(",").map(decodeURIComponent).filter(Boolean);
  const initialPreloaded: PreloadedFile[] = preloadFileIds.map((id, i) => ({
    id,
    name: preloadFileNames[i] || `file-${id}`,
    mimeType: preloadFileMimes[i] || "application/octet-stream",
  }));

  const [input, setInput] = useState(initialMsg);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [preloadedServerFiles, setPreloadedServerFiles] = useState<PreloadedFile[]>(initialPreloaded);
  const [uploadedFileIds, setUploadedFileIds] = useState<number[]>(initialPreloaded.map((f) => f.id));
  const [uploadedFileNames, setUploadedFileNames] = useState<Map<number, string>>(
    () => new Map(initialPreloaded.map((f) => [f.id, f.name]))
  );
  const lastUploadedFileIdsRef = useRef<number[]>(initialPreloaded.map((f) => f.id));

  // Per-conversation memory of which files were last processed, used to pre-fill the
  // file picker on follow-up messages like "now rotate it too" after a job runs.
  const conversationLastFilesRef = useRef<Map<number, { ids: number[]; names: Record<number, string> }>>(new Map());
  const convoFilesStorageKey = (id: number) => `chat:lastFiles:${id}`;
  const rememberConversationFiles = useCallback((convoId: number | null | undefined, ids: number[], names: Map<number, string>) => {
    if (!convoId || ids.length === 0) return;
    const nameRec: Record<number, string> = {};
    for (const id of ids) {
      const n = names.get(id);
      if (n) nameRec[id] = n;
    }
    conversationLastFilesRef.current.set(convoId, { ids, names: nameRec });
    try {
      sessionStorage.setItem(convoFilesStorageKey(convoId), JSON.stringify({ ids, names: nameRec }));
    } catch { /* sessionStorage may be unavailable; in-memory fallback is fine */ }
  }, []);
  const readConversationFiles = useCallback((convoId: number | null | undefined): { ids: number[]; names: Record<number, string> } | null => {
    if (!convoId) return null;
    const inMem = conversationLastFilesRef.current.get(convoId);
    if (inMem) return inMem;
    try {
      const raw = sessionStorage.getItem(convoFilesStorageKey(convoId));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { ids: number[]; names: Record<number, string> };
      if (Array.isArray(parsed.ids) && parsed.ids.length > 0) {
        conversationLastFilesRef.current.set(convoId, parsed);
        return parsed;
      }
    } catch { /* ignore parse errors */ }
    return null;
  }, []);
  const [pendingUploadsCount, setPendingUploadsCount] = useState(0);
  const queuedSendRef = useRef(false);
  const [isSendQueued, setIsSendQueued] = useState(false);
  const [isCreatingConversation, setIsCreatingConversation] = useState(false);
  const [lastOutputFileId, setLastOutputFileId] = useState<number | null>(null);
  const [lastOutputFilename, setLastOutputFilename] = useState<string | null>(null);
  const [previewFileId, setPreviewFileId] = useState<number | null>(null);
  const [previewInitialPage, setPreviewInitialPage] = useState<number | undefined>(undefined);
  // Persists citations per assistant message so they survive across new sends
  const [citationsByMessageId, setCitationsByMessageId] = useState<Map<number, CitationMap>>(new Map());
  // Holds the latest stream citations until messages refetch and we can key by message ID
  const pendingCitationsRef = useRef<CitationMap>({});

  interface PendingToolReady {
    tool: string;
    cleanParams: Record<string, unknown>;
    availableFiles: Array<{ id: number; name: string }>;
    outputFilename: string;
    toolLabel: string;
  }
  const [pendingToolReady, setPendingToolReady] = useState<PendingToolReady | null>(null);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<number>>(new Set());
  const [previewFilename, setPreviewFilename] = useState<string | undefined>(undefined);
  const [sharingJobId, setSharingJobId] = useState<number | null>(null);

  const [jobs, setJobs] = useState<ActiveJob[]>(() => {
    if (!batchJobIdsParam) return [];
    const toolLabel = (batchToolParam || "batch").replace(/_/g, " ");
    return batchJobIdsParam
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n))
      .map((id) => ({ id, status: "queued" as const, toolLabel }));
  });
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: me } = useGetMe();
  const userInitial = me?.name ? me.name.charAt(0).toUpperCase() : "U";

  // Poll for new shared-with-me files every 30s and toast when the count increases
  const { data: sharedData } = useGetSharedWithMe({ query: { queryKey: getGetSharedWithMeQueryKey(), refetchInterval: 30_000 } });
  const prevNewCountRef = useRef<number | null>(null);
  useEffect(() => {
    const newCount = sharedData?.newCount ?? 0;
    if (prevNewCountRef.current !== null && newCount > prevNewCountRef.current) {
      const delta = newCount - prevNewCountRef.current;
      toast({
        title: `${delta} new file${delta > 1 ? "s" : ""} shared with you`,
        description: "Open the sidebar to view shared files.",
      });
    }
    prevNewCountRef.current = newCount;
  }, [sharedData?.newCount, toast]);

  const uploadMutation = useUploadFile();
  const createConversationMutation = useCreateOpenaiConversation();

  const { data: conversation, isLoading: isChatLoading, refetch: refetchConversation } =
    useGetOpenaiConversation(conversationId as number, {
      query: {
        queryKey: getGetOpenaiConversationQueryKey(conversationId as number),
        enabled: !!conversationId,
      },
    });

  const {
    sendMessage, isStreaming, streamingContent, error: streamError,
    toolReady, clearToolReady,
    citations, suggestions, clearSuggestions,
  } = useChatStream(conversationId);

  const autoScroll = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    autoScroll();
  }, [conversation?.messages, streamingContent, jobs, autoScroll]);

  // Core job-submission helper (shared by auto-submit and file picker)
  const submitJobsForIds = useCallback(
    (tool: string, cleanParams: Record<string, unknown>, idsToProcess: number[], outputFilename: string, toolLabel: string, isMerge: boolean) => {
      if (isMerge) {
        const inputFileId = idsToProcess[0];
        const additionalFiles: number[] = Array.isArray(cleanParams.additionalFiles) && (cleanParams.additionalFiles as number[]).length > 0
          ? (cleanParams.additionalFiles as number[])
          : idsToProcess.slice(1);
        const finalParams = { ...cleanParams, additionalFiles };
        fetch(`${BASE_URL}/api/jobs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ toolId: tool, inputFileId, conversationId, parameters: finalParams }),
        })
          .then(async (r) => { if (!r.ok) throw new Error(await r.text()); return r.json(); })
          .then((job) => {
            setJobs((prev) => [...prev, { id: job.id, status: "queued" as JobStatus, outputFilename, toolLabel, toolId: tool }]);
            rememberConversationFiles(conversationId, idsToProcess, uploadedFileNames);
            setAttachedFiles([]);
            setUploadedFileIds([]);
            setUploadedFileNames(new Map());
            setPreloadedServerFiles([]);
            lastUploadedFileIdsRef.current = [];
          })
          .catch((err) => toast({ title: "فشل بدء المعالجة", description: err.message, variant: "destructive" }));
        return;
      }

      const createJob = (inputFileId: number, idx: number) => {
        let jobOutputFilename = outputFilename;
        if (idsToProcess.length > 1) {
          const base = outputFilename.replace(/\.[^.]+$/, "");
          const ext = outputFilename.includes(".") ? outputFilename.slice(outputFilename.lastIndexOf(".")) : "";
          jobOutputFilename = `${base}_${idx + 1}${ext}`;
        }
        return fetch(`${BASE_URL}/api/jobs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ toolId: tool, inputFileId, conversationId, parameters: { ...cleanParams, outputFilename: jobOutputFilename } }),
        })
          .then(async (r) => { if (!r.ok) throw new Error(await r.text()); return r.json(); })
          .then((job) => {
            setJobs((prev) => [...prev, { id: job.id, status: "queued" as JobStatus, outputFilename: jobOutputFilename, toolLabel, toolId: tool }]);
          });
      };

      Promise.all(idsToProcess.map((fid, idx) => createJob(fid, idx)))
        .then(() => {
          rememberConversationFiles(conversationId, idsToProcess, uploadedFileNames);
          setAttachedFiles([]);
          setUploadedFileIds([]);
          setUploadedFileNames(new Map());
          setPreloadedServerFiles([]);
          lastUploadedFileIdsRef.current = [];
        })
        .catch((err) => toast({ title: "فشل بدء المعالجة", description: err.message, variant: "destructive" }));
    },
    [conversationId, toast, uploadedFileNames, rememberConversationFiles]
  );

  // Handle "Run" button from the file picker card
  const handleRunWithPicker = useCallback(() => {
    if (!pendingToolReady) return;
    const { tool, cleanParams, outputFilename, toolLabel } = pendingToolReady;
    const ids = Array.from(selectedFileIds);
    if (ids.length === 0) {
      toast({ title: "اختر ملفاً واحداً على الأقل", variant: "destructive" });
      return;
    }
    setPendingToolReady(null);
    setSelectedFileIds(new Set());
    submitJobsForIds(tool, cleanParams, ids, outputFilename, toolLabel, false);
  }, [pendingToolReady, selectedFileIds, submitJobsForIds, toast]);

  // Submit job(s) when toolReady arrives from the AI stream
  useEffect(() => {
    if (!toolReady) return;

    const { tool, params } = toolReady;

    // Fall back to persisted "last used files" for this conversation when current
    // upload state has been cleared after a previous job (Task #9).
    const remembered = readConversationFiles(conversationId);

    // All files known to the frontend in this conversation slot
    const knownIds: number[] =
      uploadedFileIds.length > 0
        ? uploadedFileIds
        : lastUploadedFileIdsRef.current.length > 0
        ? lastUploadedFileIdsRef.current
        : toolReady.fileIds.length > 0
        ? toolReady.fileIds
        : toolReady.fileId
        ? [toolReady.fileId]
        : remembered && remembered.ids.length > 0
        ? remembered.ids
        : lastOutputFileId
        ? [lastOutputFileId]
        : [];

    // Honor AI's explicit per-file selection in params.fileIds (e.g. "use only the big one")
    const aiSelectedIds: number[] = Array.isArray((params as any).fileIds)
      ? ((params as any).fileIds as unknown[])
          .map((v) => Number(v))
          .filter((n) => Number.isFinite(n) && n > 0)
      : [];

    // Did the AI explicitly opt in to fan-out (one job per file)?
    const aiApplyToAll = (params as any).applyToAll === true;

    // The pool of IDs we will actually process
    const allAvailableIds: number[] = aiSelectedIds.length > 0 ? aiSelectedIds : knownIds;

    // Strip control fields from the params we forward to the backend
    const cleanParams: Record<string, unknown> = { ...params };
    delete (cleanParams as any).fileIds;
    delete (cleanParams as any).applyToAll;

    clearToolReady();

    if (allAvailableIds.length === 0) {
      toast({
        title: "لا يوجد ملف مرفق",
        description: "يرجى رفع ملف أولاً قبل المعالجة.",
        variant: "destructive",
      });
      return;
    }

    const outputFilename = String(cleanParams.outputFilename || "output.pdf");
    const toolLabel = tool.replace(/_/g, " ");

    // Tools that ALWAYS produce ONE merged output from multiple inputs
    const MERGE_TOOLS = new Set(["images_to_pdf", "merge_pdf", "merge_pptx", "merge_all_to_pdf"]);
    const isMergeTool = MERGE_TOOLS.has(tool);
    const aiSetAdditionalFiles = Array.isArray(cleanParams.additionalFiles) && (cleanParams.additionalFiles as number[]).length > 0;

    // --- FILE PICKER: show chip selector when multiple files are known for non-merge tools ---
    // Always offer ALL uploaded files to the user; use aiSelectedIds / applyToAll only as pre-selection hints.
    if (!isMergeTool && !aiSetAdditionalFiles && knownIds.length > 1) {
      const nameMap = uploadedFileNames;
      const rememberedNames = remembered?.names ?? {};
      const availableFiles = knownIds.map((id) => ({
        id,
        name: nameMap.get(id) ?? rememberedNames[id] ?? `ملف #${id}`,
      }));
      // Pre-select based on AI hints: applyToAll → all, explicit fileIds → those IDs, otherwise → first
      const knownSet = new Set(knownIds);
      const defaultSelected: Set<number> = aiApplyToAll
        ? new Set(knownIds)
        : aiSelectedIds.length > 0
        ? new Set(aiSelectedIds.filter((id) => knownSet.has(id)))
        : new Set([knownIds[0]]);
      if (defaultSelected.size === 0) defaultSelected.add(knownIds[0]);
      setPendingToolReady({ tool, cleanParams, availableFiles, outputFilename, toolLabel });
      setSelectedFileIds(defaultSelected);
      return;
    }

    // --- MODE A: MERGE ---
    if (isMergeTool || aiSetAdditionalFiles) {
      submitJobsForIds(tool, cleanParams, allAvailableIds, outputFilename, toolLabel, true);
      return;
    }

    // --- MODE B: SINGLE or SEPARATE (fan-out only when AI explicitly opted in) ---
    const idsToProcess: number[] = aiApplyToAll ? allAvailableIds : [allAvailableIds[0]];
    submitJobsForIds(tool, cleanParams, idsToProcess, outputFilename, toolLabel, false);
  }, [toolReady, clearToolReady, uploadedFileIds, uploadedFileNames, lastOutputFileId, submitJobsForIds, toast, conversationId, readConversationFiles]);

  // Load past completed jobs for this conversation so download buttons persist across reloads
  useEffect(() => {
    if (!conversationId) return;
    fetch(`${BASE_URL}/api/jobs?conversationId=${conversationId}`, { credentials: "include" })
      .then((r) => r.ok ? r.json() : [])
      .then((pastJobs: Array<{ id: number; status: string; outputFileId?: number | null; outputFilename?: string | null; toolId?: string; errorMessage?: string | null }>) => {
        if (!Array.isArray(pastJobs) || pastJobs.length === 0) return;
        setJobs((prev) => {
          const existingIds = new Set(prev.map((j) => j.id));
          const toAdd: ActiveJob[] = pastJobs
            .filter((j) => !existingIds.has(j.id))
            .map((j) => ({
              id: j.id,
              status: (j.status as JobStatus) ?? "completed",
              outputFileId: j.outputFileId ?? undefined,
              outputFilename: j.outputFilename ?? undefined,
              errorMessage: j.errorMessage ?? undefined,
              toolLabel: j.toolId ? j.toolId.replace(/_/g, " ") : undefined,
              toolId: j.toolId ?? undefined,
            }));
          const merged = toAdd.length > 0 ? [...prev, ...toAdd] : prev;
          merged.sort((a, b) => a.id - b.id);
          return merged;
        });
        // Restore the most recent completed job's output as the working file
        const lastCompleted = [...pastJobs]
          .filter((j) => j.status === "completed" && j.outputFileId)
          .sort((a, b) => b.id - a.id)[0];
        if (lastCompleted?.outputFileId) {
          setLastOutputFileId(lastCompleted.outputFileId);
          setLastOutputFilename(lastCompleted.outputFilename ?? null);
        }
      })
      .catch(() => { /* ignore */ });
  }, [conversationId]);

  // Clear stale uploaded file IDs when switching conversations (prevents double-job on new conversation)
  useEffect(() => {
    setUploadedFileIds([]);
    setUploadedFileNames(new Map());
    setAttachedFiles([]);
    setPreloadedServerFiles([]);
    setPendingToolReady(null);
    setSelectedFileIds(new Set());
    lastUploadedFileIdsRef.current = [];
  }, [conversationId]);

  // Poll all active jobs until they finish
  useEffect(() => {
    const activeJobs = jobs.filter((j) => j.status === "queued" || j.status === "processing");
    if (activeJobs.length === 0) {
      if (pollTimerRef.current) { clearInterval(pollTimerRef.current); pollTimerRef.current = null; }
      return;
    }

    const poll = async () => {
      let anyDone = false;
      await Promise.all(
        activeJobs.map(async (j) => {
          try {
            const res = await fetch(`${BASE_URL}/api/jobs/${j.id}`, { credentials: "include" });
            if (!res.ok) return;
            const updated = await res.json();
            setJobs((prev) =>
              prev.map((pj) =>
                pj.id === j.id
                  ? { ...pj, status: updated.status, outputFileId: updated.outputFileId ?? undefined, errorMessage: updated.errorMessage ?? undefined }
                  : pj
              )
            );
            if (updated.status === "completed" || updated.status === "failed") {
              anyDone = true;
              if (updated.status === "completed" && updated.outputFileId) {
                setLastOutputFileId(updated.outputFileId);
                setLastOutputFilename(j.outputFilename ?? null);
              }
            }
          } catch { /* ignore */ }
        })
      );
      if (anyDone) refetchConversation();
    };

    poll();
    if (!pollTimerRef.current) {
      pollTimerRef.current = setInterval(poll, 2000);
    }
    return () => {
      if (pollTimerRef.current) { clearInterval(pollTimerRef.current); pollTimerRef.current = null; }
    };
  }, [jobs, refetchConversation]);

  const handleAttachFiles = (files: File[]) => {
    if (!files.length) return;

    const OFFICE_TYPES = [
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ];
    let validFiles: File[] = [];
    for (const file of files) {
      const isPDF = file.type.includes("pdf");
      const isImage = file.type.startsWith("image/");
      const isOffice = OFFICE_TYPES.includes(file.type) || /\.(doc|docx|ppt|pptx|xls|xlsx)$/i.test(file.name);
      if (isPDF || isImage || isOffice) {
        validFiles.push(file);
      }
    }

    if (validFiles.length === 0) {
      toast({
        title: "نوع الملف غير مدعوم",
        description: "يرجى رفع ملفات PDF أو Word أو صور.",
        variant: "destructive",
      });
      return;
    }

    setAttachedFiles((prev) => [...prev, ...validFiles]);
    // Clear the previous output file — user is starting fresh with a new upload
    setLastOutputFileId(null);
    setLastOutputFilename(null);

    // Upload all files in parallel.
    // IMPORTANT: use mutateAsync + .then/.catch so each Promise resolves independently.
    // Calling mutate() multiple times on the same hook cancels earlier callbacks in React Query.
    setPendingUploadsCount((c) => c + validFiles.length);
    for (const file of validFiles) {
      uploadMutation
        .mutateAsync({ data: { file, ...(activeTeamId ? { teamId: activeTeamId } : {}) } })
        .then((data: UserFile) => {
          setUploadedFileIds((prev) => [...prev, data.id]);
          setUploadedFileNames((prev) => new Map(prev).set(data.id, file.name));
          lastUploadedFileIdsRef.current = [...(lastUploadedFileIdsRef.current || []), data.id];
          queryClient.invalidateQueries({ queryKey: ["/api/files"] });
          setPendingUploadsCount((c) => Math.max(0, c - 1));
        })
        .catch(() => {
          toast({
            title: "Upload failed",
            description: `Failed to upload ${file.name}.`,
            variant: "destructive",
          });
          setAttachedFiles((prev) => prev.filter((f) => f.name !== file.name));
          setPendingUploadsCount((c) => Math.max(0, c - 1));
        });
    }
  };

  const onDrop = (acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) handleAttachFiles(acceptedFiles);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "image/png": [".png"],
      "image/jpeg": [".jpg", ".jpeg"],
      "image/gif": [".gif"],
      "image/webp": [".webp"],
      "image/bmp": [".bmp"],
      "image/tiff": [".tiff", ".tif"],
      "application/msword": [".doc"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/vnd.ms-powerpoint": [".ppt"],
      "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
      "application/vnd.ms-excel": [".xls"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
    },
    maxFiles: 10,
    noClick: true,
  });

  const isUploading = pendingUploadsCount > 0;

  const handleShareJob = useCallback(async (outputFileId: number) => {
    setSharingJobId(outputFileId);
    try {
      const res = await fetch(`${BASE_URL}/api/files/${outputFileId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error(await res.text());
      const share = await res.json() as { shareToken?: string };
      if (!share.shareToken) throw new Error("No token");
      const link = `${window.location.origin}${BASE_URL}/share/${share.shareToken}`;
      await navigator.clipboard.writeText(link);
      toast({ title: "تم نسخ الرابط!", description: "الرابط العام جاهز للمشاركة." });
    } catch {
      toast({ title: "فشل إنشاء الرابط", description: "حاول مرة أخرى.", variant: "destructive" });
    } finally {
      setSharingJobId(null);
    }
  }, [toast]);

  const sendSummarize = useCallback(async () => {
    const fileIds = uploadedFileIds.length > 0 ? uploadedFileIds : lastUploadedFileIdsRef.current;
    if (fileIds.length === 0 && !lastOutputFileId) return;
    if (isStreaming || isCreatingConversation) return;

    const primaryFileId = fileIds[0] ?? lastOutputFileId ?? undefined;
    let activeConversationId = conversationId;
    if (!activeConversationId) {
      setIsCreatingConversation(true);
      try {
        const newConversation = await createConversationMutation.mutateAsync({
          data: { title: "ملخص الملف", ...(activeTeamId ? { teamId: activeTeamId } : {}) },
        });
        activeConversationId = newConversation.id;
        setLocation(`/chat?id=${newConversation.id}`);
      } catch {
        toast({ title: "Error", description: "Could not start a new conversation.", variant: "destructive" });
        setIsCreatingConversation(false);
        return;
      } finally {
        setIsCreatingConversation(false);
      }
    }
    await sendMessage("لخّص هذا الملف بشكل مختصر وواضح مع أبرز النقاط.", primaryFileId, activeConversationId, fileIds.length > 0 ? fileIds : undefined);
  }, [uploadedFileIds, lastOutputFileId, isStreaming, isCreatingConversation, conversationId, activeTeamId, createConversationMutation, setLocation, toast, sendMessage]);

  // Use a ref so the auto-send useEffect always calls the latest handleSend
  const handleSendRef = useRef<() => void>(() => {});

  const handleSend = async () => {
    // If uploads still in progress, queue the send for when they finish
    if (isUploading) {
      if (input.trim() || attachedFiles.length > 0) {
        queuedSendRef.current = true;
        setIsSendQueued(true);
      }
      return;
    }
    if ((!input.trim() && uploadedFileIds.length === 0) || isStreaming || isCreatingConversation) return;

    const messageContent = input.trim() || (attachedFiles.length > 0 ? `معالجة ${attachedFiles.length} ملف: ${attachedFiles.map((f) => f.name).join(", ")}` : "");
    setInput("");
    const fileIdsToSend = uploadedFileIds;
    // Use last output file as input if no new file attached
    const primaryFileId = fileIdsToSend[0] ?? lastOutputFileId ?? undefined;

    let activeConversationId = conversationId;

    if (!activeConversationId) {
      setIsCreatingConversation(true);
      try {
        const newConversation = await createConversationMutation.mutateAsync({
          data: {
            title: messageContent.slice(0, 60),
            ...(activeTeamId ? { teamId: activeTeamId } : {}),
          },
        });
        activeConversationId = newConversation.id;
        setLocation(`/chat?id=${newConversation.id}`);
      } catch {
        toast({
          title: "Error",
          description: "Could not start a new conversation.",
          variant: "destructive",
        });
        setIsCreatingConversation(false);
        return;
      } finally {
        setIsCreatingConversation(false);
      }
    }

    clearSuggestions();
    await sendMessage(messageContent, primaryFileId, activeConversationId, uploadedFileIds.length > 0 ? uploadedFileIds : undefined);
  };

  // Keep ref in sync with latest handleSend on every render
  handleSendRef.current = handleSend;

  // Send a choice option directly as a message (no file, no input state needed)
  const sendChoice = useCallback(async (choice: string) => {
    if (isStreaming || isCreatingConversation) return;

    let activeConversationId = conversationId;
    if (!activeConversationId) {
      setIsCreatingConversation(true);
      try {
        const newConversation = await createConversationMutation.mutateAsync({
          data: { title: choice.slice(0, 60), ...(activeTeamId ? { teamId: activeTeamId } : {}) },
        });
        activeConversationId = newConversation.id;
        setLocation(`/chat?id=${newConversation.id}`);
      } catch {
        toast({ title: "Error", description: "Could not start a new conversation.", variant: "destructive" });
        setIsCreatingConversation(false);
        return;
      } finally {
        setIsCreatingConversation(false);
      }
    }

    const primaryFileId = lastOutputFileId ?? undefined;
    await sendMessage(choice, primaryFileId, activeConversationId, undefined);
  }, [isStreaming, isCreatingConversation, conversationId, activeTeamId, createConversationMutation, setLocation, toast, sendMessage, lastOutputFileId]);

  // When all uploads finish, auto-fire any queued send
  useEffect(() => {
    if (pendingUploadsCount === 0 && queuedSendRef.current) {
      queuedSendRef.current = false;
      setIsSendQueued(false);
      handleSendRef.current();
    }
  }, [pendingUploadsCount]);

  // Store citations from the stream into pendingCitationsRef while streaming
  useEffect(() => {
    if (Object.keys(citations).length > 0) {
      pendingCitationsRef.current = citations;
    }
  }, [citations]);

  // After messages refetch, commit pending citations keyed by the new assistant message ID.
  // Uses conversation?.messages directly to avoid a forward-reference to the `messages` const.
  const conversationMessages = conversation?.messages ?? [];
  useEffect(() => {
    if (Object.keys(pendingCitationsRef.current).length === 0) return;
    if (conversationMessages.length === 0) return;
    const last = conversationMessages[conversationMessages.length - 1];
    if (last?.role === "assistant") {
      setCitationsByMessageId((prev) => {
        if (prev.has(last.id)) return prev; // already stored
        const next = new Map(prev);
        next.set(last.id, pendingCitationsRef.current);
        pendingCitationsRef.current = {};
        return next;
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationMessages.length]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Only strip the [TOOL_READY:...] signal — file tags and OPTIONS are kept for MessageBubble to handle
  const stripToolReady = (text: string) =>
    text
      .replace(/\[TOOL_READY:\{.*?\}\]/gs, "")
      .trim();

  const messages = conversation?.messages ?? [];
  // Index of the last assistant message in the stored list (for showing interactive choices)
  const lastAssistantIdx = messages.reduce<number>((acc, msg, idx) => msg.role === "assistant" ? idx : acc, -1);

  return (
    <AppLayout>
      <div {...getRootProps()} className="flex flex-col h-full relative">
        <input {...getInputProps()} />

        {/* Drag overlay */}
        {isDragActive && (
          <div className="absolute inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center border-2 border-dashed border-primary rounded-xl m-4">
            <div className="text-center p-8 glass rounded-2xl animate-in zoom-in-95">
              <FileText className="w-16 h-16 text-primary mx-auto mb-4 animate-bounce" />
              <h3 className="text-2xl font-bold font-display text-white">{t("chat.dropHere")}</h3>
              <p className="text-muted-foreground mt-2">اتركه لإرفاقه بالرسالة</p>
            </div>
          </div>
        )}

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto scroll-smooth" ref={scrollRef}>
          {isChatLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            /* Empty state — personalized welcome */
            <div className="flex flex-col items-center justify-center h-full px-4 text-center max-w-2xl mx-auto">
              {/* Greeting */}
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="mb-2 flex items-center gap-2 text-xs font-medium text-white/30 uppercase tracking-widest"
              >
                <span>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</span>
              </motion.div>

              <motion.div
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="relative my-6"
              >
                <div className="w-20 h-20 bg-gradient-to-br from-indigo-500/30 to-violet-600/30 rounded-3xl flex items-center justify-center border border-white/10 shadow-2xl shadow-indigo-500/20">
                  <Sparkles className="w-10 h-10 text-indigo-300" />
                </div>
                <div className="absolute -inset-4 bg-gradient-to-br from-indigo-500/10 to-violet-600/10 rounded-[2.5rem] blur-2xl -z-10" />
              </motion.div>

              <motion.h1
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1, duration: 0.4 }}
                className="text-3xl md:text-4xl font-display font-bold text-white mb-2"
              >
                {me?.name
                  ? t("chat.greeting").replace("{name}", me.name.split(" ")[0])
                  : t("chat.emptyTitle")}
              </motion.h1>

              <motion.p
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.17, duration: 0.4 }}
                className="text-sm text-muted-foreground mb-8 max-w-sm leading-relaxed"
              >
                {t("chat.emptySubtitle")}
              </motion.p>

              <motion.div
                initial={{ y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.25, duration: 0.4 }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full"
              >
                {PROMPT_ICONS.map((prompt, i) => {
                  const Icon = prompt.icon;
                  const text = t(prompt.key);
                  const CHIP_GRADIENTS = [
                    "from-blue-500/10 to-blue-600/5 hover:from-blue-500/20 hover:border-blue-500/30",
                    "from-amber-500/10 to-amber-600/5 hover:from-amber-500/20 hover:border-amber-500/30",
                    "from-violet-500/10 to-violet-600/5 hover:from-violet-500/20 hover:border-violet-500/30",
                    "from-rose-500/10 to-rose-600/5 hover:from-rose-500/20 hover:border-rose-500/30",
                    "from-emerald-500/10 to-emerald-600/5 hover:from-emerald-500/20 hover:border-emerald-500/30",
                    "from-cyan-500/10 to-cyan-600/5 hover:from-cyan-500/20 hover:border-cyan-500/30",
                  ];
                  return (
                    <motion.button
                      key={i}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.28 + i * 0.05, duration: 0.3 }}
                      onClick={() => sendChoice(text)}
                      className={`flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-br ${CHIP_GRADIENTS[i]} border border-white/8 transition-all duration-200 text-start group`}
                    >
                      <div className={`w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-200`}>
                        <Icon className={`w-4 h-4 ${prompt.color}`} />
                      </div>
                      <p className="text-sm font-medium text-white/70 group-hover:text-white transition-colors leading-snug flex-1" dir="rtl">
                        {text}
                      </p>
                      <Send className="w-3.5 h-3.5 text-white/20 group-hover:text-white/50 transition-colors flex-shrink-0 opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transform duration-200" />
                    </motion.button>
                  );
                })}
              </motion.div>
            </div>
          ) : (
            /* Message list */
            <div className="pb-36 pt-6">
              <AnimatePresence initial={false}>
                {messages.map((msg, idx) => {
                  const prevRole = idx > 0 ? messages[idx - 1].role : null;
                  const isFirstInGroup = prevRole !== msg.role;
                  // Show interactive choices only on the last assistant message when not streaming
                  const isLastAssistant = idx === lastAssistantIdx && !isStreaming;
                  return (
                    <div key={msg.id} className={isFirstInGroup && idx > 0 ? "mt-3" : ""}>
                      <MessageBubble
                        message={{ ...msg, content: stripToolReady(msg.content || "") }}
                        userInitial={userInitial}
                        showChoices={isLastAssistant}
                        onChoiceSelect={isLastAssistant ? sendChoice : undefined}
                        citations={citationsByMessageId.get(msg.id) ?? (isLastAssistant ? citations : undefined)}
                        onCitationClick={(fileId, page) => {
                          setPreviewFileId(fileId);
                          setPreviewFilename(undefined);
                          setPreviewInitialPage(page);
                        }}
                        onFilePreview={(fileId, filename) => {
                          setPreviewFileId(fileId);
                          setPreviewFilename(filename);
                        }}
                      />
                    </div>
                  );
                })}
              </AnimatePresence>

              {/* Streaming AI response */}
              {isStreaming && (
                <div className={messages.length > 0 && messages[messages.length - 1]?.role !== "assistant" ? "mt-3" : ""}>
                  <MessageBubble
                    message={{ role: "assistant", content: stripToolReady(streamingContent) }}
                    isStreaming
                    userInitial={userInitial}
                    onFilePreview={(fileId, filename) => {
                      setPreviewFileId(fileId);
                      setPreviewFilename(filename);
                    }}
                  />
                </div>
              )}

              {/* File picker card — shown when the AI is ready but multiple files are available */}
              <AnimatePresence>
                {pendingToolReady && (
                  <motion.div
                    key="file-picker"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="px-4 md:px-8 py-2 mt-3 flex justify-start"
                  >
                    <div className="flex items-end gap-2.5 max-w-[80%]">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-700 flex items-center justify-center shadow-lg flex-shrink-0 mb-1">
                        <Sparkles className="w-4 h-4 text-white" />
                      </div>
                      <div className="rounded-2xl rounded-bl-sm border bg-[#1e2235] border-white/5 p-4 min-w-[260px] space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-indigo-300 uppercase tracking-wide mb-0.5">
                            {pendingToolReady.toolLabel}
                          </p>
                          <p className="text-sm text-slate-300" dir="rtl">
                            اختر الملف (أو الملفات) التي تريد تطبيق العملية عليها:
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {pendingToolReady.availableFiles.map((file) => {
                            const isSelected = selectedFileIds.has(file.id);
                            return (
                              <button
                                key={file.id}
                                onClick={() => {
                                  setSelectedFileIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(file.id)) {
                                      next.delete(file.id);
                                    } else {
                                      next.add(file.id);
                                    }
                                    return next;
                                  });
                                }}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all border ${
                                  isSelected
                                    ? "bg-indigo-500/25 border-indigo-500/50 text-indigo-200"
                                    : "bg-white/5 border-white/10 text-slate-400 hover:border-white/20 hover:text-slate-300"
                                }`}
                              >
                                {isSelected ? (
                                  <Check className="w-3 h-3 flex-shrink-0" />
                                ) : (
                                  <FileText className="w-3 h-3 flex-shrink-0" />
                                )}
                                <span className="max-w-[140px] truncate" dir="ltr">{file.name}</span>
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={handleRunWithPicker}
                            disabled={selectedFileIds.size === 0}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors shadow-lg shadow-indigo-500/20"
                          >
                            <Play className="w-3.5 h-3.5" />
                            تشغيل
                            {selectedFileIds.size > 1 && (
                              <span className="bg-white/20 rounded-md px-1.5 py-0.5 text-[10px] leading-none">
                                ×{selectedFileIds.size}
                              </span>
                            )}
                          </button>
                          <button
                            onClick={() => { setPendingToolReady(null); setSelectedFileIds(new Set()); }}
                            className="px-3 py-2 rounded-xl text-slate-400 hover:text-slate-300 text-sm transition-colors hover:bg-white/5"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Job status cards */}
              <AnimatePresence>
                {/* Grouped batch summary card (when jobs came from batch URL param) */}
                {batchJobIdsParam && jobs.length > 1 && (
                  <motion.div
                    key="batch-group"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="px-4 md:px-8 py-2 mt-3 flex justify-start"
                  >
                    <div className="flex items-end gap-2.5 max-w-[80%]">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-700 flex items-center justify-center shadow-lg flex-shrink-0 mb-1">
                        <Sparkles className="w-4 h-4 text-white" />
                      </div>
                      <div className="rounded-2xl rounded-bl-sm border bg-[#1e2235] border-white/5 p-4 min-w-[260px] space-y-2">
                        <div className="flex items-center justify-between gap-4">
                          <p className="text-xs font-semibold text-indigo-300 uppercase tracking-wide">
                            دُفعة: {(batchToolParam || "").replace(/_/g, " ")}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {jobs.filter((j) => j.status === "completed").length}/{jobs.length} منتهٍ
                          </p>
                        </div>
                        <div className="space-y-1.5">
                          {jobs.map((job) => (
                            <div key={job.id} className="flex items-center gap-2">
                              {job.status === "completed" ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                              ) : job.status === "failed" ? (
                                <XCircle className="w-3.5 h-3.5 text-destructive flex-shrink-0" />
                              ) : (
                                <Loader2 className="w-3.5 h-3.5 text-indigo-400 animate-spin flex-shrink-0" />
                              )}
                              <span className="text-xs text-slate-300 flex-1 truncate" dir="rtl">
                                {job.status === "queued" ? "في الطابور…" : job.status === "processing" ? "جاري المعالجة…" : job.status === "failed" ? "فشل" : "تم ✅"}
                              </span>
                              {job.status === "completed" && job.outputFileId && (
                                <a
                                  href={`${BASE_URL}/api/files/${job.outputFileId}/download`}
                                  download={job.outputFilename || "output"}
                                  className="text-[10px] text-emerald-400 hover:text-emerald-300 font-medium underline flex-shrink-0"
                                >
                                  تحميل
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                        {jobs.every((j) => j.status === "completed" || j.status === "failed") && (
                          <p className="text-xs text-muted-foreground pt-1 border-t border-white/5">
                            {jobs.filter((j) => j.status === "completed").length} نجح · {jobs.filter((j) => j.status === "failed").length} فشل
                          </p>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
                {/* Individual job cards (non-batch or single job) */}
                {(!batchJobIdsParam || jobs.length === 1) && jobs.map((job) => (
                  <motion.div
                    key={job.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="px-4 md:px-8 py-2 mt-3 flex justify-start"
                  >
                    <div className="flex items-end gap-2.5 max-w-[72%]">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-700 flex items-center justify-center shadow-lg flex-shrink-0 mb-1">
                        <Sparkles className="w-4 h-4 text-white" />
                      </div>
                      <div className={`rounded-2xl rounded-bl-sm border p-4 flex items-start gap-3 min-w-[220px] ${
                        job.status === "completed"
                          ? "bg-emerald-500/10 border-emerald-500/20"
                          : job.status === "failed"
                          ? "bg-destructive/10 border-destructive/20"
                          : "bg-[#1e2235] border-white/5"
                      }`}>
                        <div className="flex-shrink-0 mt-0.5">
                          {job.status === "completed" ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          ) : job.status === "failed" ? (
                            <XCircle className="w-5 h-5 text-destructive" />
                          ) : (
                            <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          {(job.status === "queued" || job.status === "processing") && (
                            <p className="text-sm font-medium text-slate-200 leading-relaxed" dir="rtl">
                              {getJobProgressText(job.toolId, job.status)}
                            </p>
                          )}
                          {job.status === "completed" && (
                            <div>
                              <p className="text-sm font-semibold text-emerald-400 mb-3">
                                ✅ تم! الملف جاهز للتحميل.
                              </p>
                              {job.outputFileId ? (
                                <div className="flex flex-wrap gap-2">
                                  <a
                                    href={`${BASE_URL}/api/files/${job.outputFileId}/download`}
                                    download={job.outputFilename || "output.pdf"}
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold transition-colors shadow-lg shadow-emerald-500/20"
                                  >
                                    <Download className="w-4 h-4" />
                                    تحميل
                                  </a>
                                  <button
                                    onClick={() => {
                                      setPreviewFileId(job.outputFileId!);
                                      setPreviewFilename(job.outputFilename);
                                    }}
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-500/30 text-indigo-300 hover:text-indigo-200 text-sm font-semibold transition-colors"
                                  >
                                    <Eye className="w-4 h-4" />
                                    معاينة
                                  </button>
                                  <button
                                    onClick={() => handleShareJob(job.outputFileId!)}
                                    disabled={sharingJobId === job.outputFileId}
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-sm font-semibold transition-colors disabled:opacity-50"
                                  >
                                    {sharingJobId === job.outputFileId ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                      <Link2 className="w-4 h-4" />
                                    )}
                                    مشاركة
                                  </button>
                                </div>
                              ) : (
                                <p className="text-xs text-muted-foreground">الملف غير متاح.</p>
                              )}
                            </div>
                          )}
                          {job.status === "failed" && (
                            <p className="text-sm text-destructive" dir="rtl">
                              {job.errorMessage
                                ? `فشلت المعالجة: ${job.errorMessage}`
                                : "فشلت المعالجة. حاول مرة أخرى."}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Suggestion chips — shown after a completed job run */}
              <AnimatePresence>
                {suggestions.length > 0 && !isStreaming && (
                  <motion.div
                    key="suggestion-chips"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.25 }}
                    className="px-4 md:px-8 py-2 mt-2 flex justify-start"
                  >
                    <div className="flex items-end gap-2.5 max-w-[80%]">
                      {/* spacer matching the avatar width */}
                      <div className="w-8 flex-shrink-0" />
                      <div className="flex flex-wrap gap-2">
                        {suggestions.map((s, i) => (
                          <motion.button
                            key={i}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: i * 0.06, type: "spring", stiffness: 380, damping: 28 }}
                            onClick={() => {
                              clearSuggestions();
                              sendChoice(s);
                            }}
                            className="group flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border border-indigo-500/30 bg-indigo-500/10 text-indigo-200 hover:bg-indigo-500/25 hover:border-indigo-400/50 hover:text-white transition-all duration-150 shadow-sm"
                            dir="auto"
                          >
                            <Sparkles className="w-3 h-3 opacity-60 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                            {s}
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Stream error */}
              {streamError && (
                <div className="px-4 md:px-8 py-2 mt-2">
                  <div className="rounded-xl bg-destructive/10 border border-destructive/20 text-destructive flex items-center gap-3 p-4 max-w-lg">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <p className="text-sm">{streamError}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input bar */}
        <div className="p-4 bg-gradient-to-t from-background via-background to-transparent absolute bottom-0 left-0 right-0">
          <div className="max-w-3xl mx-auto relative">
            {/* Attached files list */}
            <AnimatePresence>
              {(attachedFiles.length > 0 || preloadedServerFiles.length > 0) && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute bottom-full mb-3 left-0 max-h-48 overflow-y-auto glass-card p-3 rounded-xl border border-white/10 shadow-xl min-w-[300px]"
                >
                  {/* Preloaded server files (from My Files) */}
                  {preloadedServerFiles.map((file) => (
                    <div key={`pre-${file.id}`} className="flex items-center gap-3 mb-2 last:mb-0 pb-2 last:pb-0 border-b border-white/10 last:border-0">
                      <div className="p-2 bg-emerald-500/20 rounded-lg text-emerald-400">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium text-foreground truncate block">{file.name}</span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400" />من ملفاتي
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          setPreloadedServerFiles((prev) => prev.filter((f) => f.id !== file.id));
                          setUploadedFileIds((prev) => prev.filter((id) => id !== file.id));
                          lastUploadedFileIdsRef.current = lastUploadedFileIdsRef.current.filter((id) => id !== file.id);
                        }}
                        className="p-1 hover:bg-white/10 rounded-md transition-colors ml-2"
                        aria-label="Remove"
                      >
                        <X className="w-4 h-4 text-muted-foreground" />
                      </button>
                    </div>
                  ))}
                  {/* Newly uploaded files */}
                  {attachedFiles.map((file, idx) => (
                    <div key={idx} className="flex items-center gap-3 mb-2 last:mb-0 pb-2 last:pb-0 border-b border-white/10 last:border-0">
                      <div className="p-2 bg-indigo-500/20 rounded-lg text-indigo-400">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium text-foreground truncate block">
                          {file.name}
                        </span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          {isUploading && uploadedFileIds.length - preloadedServerFiles.length < attachedFiles.length
                            ? <><span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />{t("chat.uploading")}</>
                            : <><span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400" />{t("chat.ready")}</>}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          setAttachedFiles((prev) => prev.filter((_, i) => i !== idx));
                          setUploadedFileIds((prev) => prev.filter((_, i) => i !== preloadedServerFiles.length + idx));
                        }}
                        className="p-1 hover:bg-white/10 rounded-md transition-colors ml-2"
                        aria-label="Remove attachment"
                      >
                        <X className="w-4 h-4 text-muted-foreground" />
                      </button>
                    </div>
                  ))}
                  {isSendQueued && (
                    <div className="mt-2 pt-2 border-t border-white/10 flex items-center gap-2 text-xs text-indigo-400">
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                      الإرسال بعد انتهاء الرفع…
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Summarize quick action — shown when file ready and not streaming */}
            {(uploadedFileIds.length > 0 || lastOutputFileId) && !isStreaming && !isUploading && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="absolute bottom-full mb-3 right-0"
              >
                <button
                  onClick={sendSummarize}
                  disabled={isStreaming || isCreatingConversation}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 hover:text-violet-200 text-xs font-semibold transition-all shadow-lg disabled:opacity-50"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  لخّص هذا الملف
                </button>
              </motion.div>
            )}

            {/* Input field */}
            <div className="glass rounded-2xl p-2 flex items-end gap-2 focus-within:ring-2 ring-indigo-500/40 transition-all border border-white/8 shadow-2xl">
              <label className="p-3 text-muted-foreground hover:text-indigo-400 transition-colors cursor-pointer rounded-xl hover:bg-white/5 flex-shrink-0">
                <input
                  type="file"
                  multiple
                  className="hidden"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.webp,.bmp,.tiff,.tif"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length > 0) handleAttachFiles(files);
                    e.target.value = "";
                  }}
                />
                <Paperclip className="w-5 h-5" />
              </label>

              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t("chat.placeholder")}
                className="min-h-[44px] max-h-32 resize-none border-0 focus-visible:ring-0 bg-transparent text-base shadow-none p-3"
                rows={1}
              />

              <motion.button
                onClick={handleSend}
                disabled={
                  (!input.trim() && attachedFiles.length === 0 && preloadedServerFiles.length === 0) ||
                  isStreaming ||
                  isCreatingConversation
                }
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                className="rounded-xl w-12 h-12 bg-gradient-to-br from-indigo-600 to-violet-700 hover:from-indigo-500 hover:to-violet-600 text-white shadow-lg shadow-indigo-500/25 flex-shrink-0 mb-0.5 mr-0.5 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                aria-label="Send message"
              >
                {isStreaming || isCreatingConversation ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Send className="w-5 h-5 ml-0.5" />
                )}
              </motion.button>
            </div>

            <div className="text-center mt-2 text-xs text-muted-foreground/50 font-medium">
              الذكاء الاصطناعي قد يُخطئ. تحقق دائماً من المستندات المهمة.
            </div>
          </div>
        </div>
      </div>

      {/* PDF Preview Modal */}
      <PdfPreviewModal
        fileId={previewFileId}
        filename={previewFilename}
        initialPage={previewInitialPage}
        onClose={() => { setPreviewFileId(null); setPreviewFilename(undefined); setPreviewInitialPage(undefined); }}
      />
    </AppLayout>
  );
}
