import React, { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";

type FeatherIconName = ComponentProps<typeof Feather>["name"];

const TOOL_LABELS: Record<string, { label: string; icon: FeatherIconName }> = {
  compress_pdf: { label: "Compress PDF", icon: "minimize-2" },
  protect_pdf: { label: "Password-protect PDF", icon: "lock" },
  unlock_pdf: { label: "Unlock PDF", icon: "unlock" },
  rotate_pdf: { label: "Rotate PDF", icon: "rotate-cw" },
  merge_pdf: { label: "Merge PDFs", icon: "git-merge" },
  split_pdf: { label: "Split PDF", icon: "scissors" },
  extract_pages: { label: "Extract pages", icon: "copy" },
  delete_pages: { label: "Delete pages", icon: "trash-2" },
  watermark_pdf: { label: "Watermark PDF", icon: "droplet" },
  number_pages: { label: "Number pages", icon: "hash" },
  highlight_text: { label: "Highlight PDF", icon: "edit-3" },
  highlight_text_docx: { label: "Highlight DOCX", icon: "edit-3" },
};

const DOCX_TOOLS = new Set(["highlight_text_docx"]);
const ANNOTATION_TOOLS = new Set(["highlight_text", "highlight_text_docx"]);

type Phase = "idle" | "submitting" | "polling" | "done" | "failed";
type JobStatus = "queued" | "processing" | "completed" | "failed" | null;

interface AnnotationSummary {
  count: number;
  word: string;
  color: string;
}

interface ToolReadyCardProps {
  tool: string;
  fileId: number;
  params: Record<string, unknown>;
  domain: string;
  annotationSummary?: AnnotationSummary | null;
  onDone?: (jobId: number, outputFileId: number | null) => void;
  /** Restore from a previous completed or in-progress job */
  initialJobId?: number;
  /** Skip polling and render done state immediately */
  initialPhase?: "idle" | "done";
  /** Output file id from a previously completed job — skips the status fetch */
  initialOutputFileId?: number;
}

export function ToolReadyCard({
  tool,
  fileId,
  params,
  domain,
  annotationSummary,
  onDone,
  initialJobId,
  initialPhase,
  initialOutputFileId,
}: ToolReadyCardProps) {
  const colors = useColors();

  const derivedInitialPhase: Phase = (() => {
    if (initialPhase === "done") return "done";
    if (initialJobId) return "polling";
    return "idle";
  })();

  const [phase, setPhase] = useState<Phase>(derivedInitialPhase);
  const [jobStatus, setJobStatus] = useState<JobStatus>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outputFileId, setOutputFileId] = useState<number | null>(
    initialOutputFileId ?? null,
  );
  const [downloading, setDownloading] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const restoredRef = useRef(false);
  const info: { label: string; icon: FeatherIconName } =
    TOOL_LABELS[tool] ?? { label: tool, icon: "cpu" };

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => () => stopPolling(), []);

  useEffect(() => {
    if (!initialJobId || restoredRef.current) return;
    restoredRef.current = true;

    // When restoring a known-completed job with the output file id already
    // available, we are already in "done" state with outputFileId set — nothing
    // to fetch.
    if (initialPhase === "done" && initialOutputFileId != null) return;

    (async () => {
      try {
        const res = await globalThis.fetch(
          `https://${domain}/api/jobs/${initialJobId}`,
          { credentials: "include" },
        );
        if (!res.ok) {
          // Keep existing phase; do not regress a persisted "done" to "idle"
          if (initialPhase !== "done") setPhase("idle");
          return;
        }
        const job = (await res.json()) as {
          id: number;
          status: string;
          outputFileId?: number | null;
          errorMessage?: string | null;
        };
        if (job.status === "completed") {
          setOutputFileId(job.outputFileId ?? null);
          setJobStatus("completed");
          setPhase("done");
        } else if (job.status === "failed") {
          // Only override if we weren't already showing a completed state
          if (initialPhase !== "done") {
            setJobStatus("failed");
            setErrorMsg(job.errorMessage ?? "Processing failed.");
            setPhase("failed");
          }
        } else {
          // queued / processing — resume live polling
          startPolling(initialJobId);
        }
      } catch {
        // Transient error: keep existing phase (don't regress "done" → "idle")
        if (initialPhase !== "done") setPhase("idle");
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialJobId, domain, initialPhase, initialOutputFileId]);

  const startPolling = (jobId: number) => {
    stopPolling();
    setPhase("polling");
    setJobStatus("queued");
    pollRef.current = setInterval(async () => {
      try {
        const res = await globalThis.fetch(`https://${domain}/api/jobs/${jobId}`, {
          credentials: "include",
        });
        if (!res.ok) return;
        const job = (await res.json()) as {
          id: number;
          status: string;
          outputFileId?: number | null;
          errorMessage?: string | null;
        };

        if (job.status === "processing" || job.status === "queued") {
          setJobStatus(job.status as JobStatus);
        } else if (job.status === "completed") {
          stopPolling();
          setJobStatus("completed");
          setOutputFileId(job.outputFileId ?? null);
          setPhase("done");
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onDone?.(job.id, job.outputFileId ?? null);
        } else if (job.status === "failed") {
          stopPolling();
          setJobStatus("failed");
          setPhase("failed");
          setErrorMsg(job.errorMessage ?? "Processing failed. Please try again.");
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
      } catch {
        // keep polling — transient network error
      }
    }, 2500);
  };

  const handleStart = async () => {
    setPhase("submitting");
    setErrorMsg(null);
    setJobStatus(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await globalThis.fetch(`https://${domain}/api/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ toolId: tool, inputFileId: fileId, parameters: params }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const job = (await res.json()) as { id: number };
      startPolling(job.id);
    } catch (err: unknown) {
      setPhase("failed");
      setErrorMsg(err instanceof Error ? err.message : "Could not start job");
    }
  };

  const handleDownload = async () => {
    if (!outputFileId || !domain) return;
    setDownloading(true);
    const isDocx = DOCX_TOOLS.has(tool);
    const mimeType = isDocx
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : "application/pdf";
    const ext = isDocx ? "docx" : "pdf";
    try {
      const url = `https://${domain}/api/files/${outputFileId}/download`;
      const response = await globalThis.fetch(url, { credentials: "include" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = await response.arrayBuffer();
      const base64 = Buffer.from(buffer).toString("base64");
      const localUri = `${FileSystem.cacheDirectory ?? ""}result_${outputFileId}.${ext}`;
      await FileSystem.writeAsStringAsync(localUri, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(localUri, {
          mimeType,
          dialogTitle: "Download result",
          UTI: isDocx
            ? "org.openxmlformats.wordprocessingml.document"
            : "com.adobe.pdf",
        });
      } else {
        Alert.alert("Not available", "Sharing is not available on this device");
      }
    } catch (err: unknown) {
      Alert.alert("Download failed", err instanceof Error ? err.message : "Could not download");
    } finally {
      setDownloading(false);
    }
  };

  const isAnnotation = ANNOTATION_TOOLS.has(tool);

  const pollingLabel =
    jobStatus === "processing" ? "Processing…" : "Queued…";

  return (
    <View style={[styles.card, { backgroundColor: colors.glassBackground, borderColor: colors.glassBorder }]}>
      <View style={styles.row}>
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.iconWrap}
        >
          <Feather name={info.icon} size={14} color="#fff" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.foreground }]}>{info.label}</Text>
          {phase === "polling" && (
            <Text style={[styles.subLabel, { color: colors.mutedForeground }]}>{pollingLabel}</Text>
          )}
          {phase === "failed" && errorMsg && (
            <Text style={[styles.subLabel, { color: colors.destructive }]}>{errorMsg}</Text>
          )}
        </View>
      </View>

      {phase === "idle" && (
        <Pressable
          onPress={handleStart}
          style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
        >
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.btnGrad}
          >
            <Text style={styles.btnText}>Start</Text>
          </LinearGradient>
        </Pressable>
      )}

      {(phase === "submitting" || phase === "polling") && (
        <ActivityIndicator size="small" color={colors.gradientStart} />
      )}

      {phase === "failed" && (
        <Pressable
          onPress={() => { setPhase("idle"); setErrorMsg(null); setJobStatus(null); }}
          style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={[styles.retryBtn, { borderColor: colors.border }]}>
            <Text style={[styles.retryText, { color: colors.primary }]}>Retry</Text>
          </View>
        </Pressable>
      )}

      {phase === "done" && (
        <View style={styles.doneActions}>
          {isAnnotation && annotationSummary && (
            <View style={[styles.annotationSummary, { backgroundColor: colors.muted }]}>
              <Feather name="edit-3" size={12} color={colors.primary} />
              <Text style={[styles.annotationText, { color: colors.foreground }]}>
                {annotationSummary.count} occurrence{annotationSummary.count !== 1 ? "s" : ""} of{" "}
                <Text style={{ fontFamily: "Inter_600SemiBold" }}>"{annotationSummary.word}"</Text>
                {annotationSummary.color ? ` highlighted in ${annotationSummary.color}` : ""}
              </Text>
            </View>
          )}
          {outputFileId ? (
            <Pressable
              onPress={handleDownload}
              disabled={downloading}
              style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
            >
              <LinearGradient
                colors={[colors.gradientStart, colors.gradientEnd]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.btnGrad}
              >
                {downloading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Feather name="download" size={13} color="#fff" />
                    <Text style={styles.btnText}>Download / Share</Text>
                  </>
                )}
              </LinearGradient>
            </Pressable>
          ) : (
            <View style={[styles.doneChip, { backgroundColor: "#22c55e22" }]}>
              <Feather name="check" size={13} color="#22c55e" />
              <Text style={[styles.doneText, { color: "#22c55e" }]}>Done</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 13, fontFamily: "Inter_500Medium" },
  subLabel: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  btnGrad: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minWidth: 80,
  },
  btnText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  retryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  retryText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  doneActions: { alignItems: "flex-end", gap: 6 },
  doneChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  doneText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  annotationSummary: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    maxWidth: 200,
  },
  annotationText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
    flex: 1,
  },
});
