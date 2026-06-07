import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { fetch } from "expo/fetch";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useFocusEffect, useLocalSearchParams, router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as DocumentPicker from "expo-document-picker";
import {
  createOpenaiConversation,
  listOpenaiConversations,
  listOpenaiMessages,
  updateOpenaiConversation,
} from "@workspace/api-client-react";
import type { OpenaiMessage } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/hooks/useLanguage";
import { useAuth } from "@/contexts/AuthContext";
import { loadJobHistory, saveJobHistoryEntry } from "@/utils/jobHistory";
import { ToolReadyCard } from "@/components/ToolReadyCard";
import { MergePageRangeCard } from "@/components/MergePageRangeCard";
import { CompressionPickerCard } from "@/components/CompressionPickerCard";
import type { CompressionOption } from "@/components/CompressionPickerCard";
import { EmptyState } from "@/components/EmptyState";
import { ConversationListModal } from "@/components/ConversationListModal";
import { OptionsCard, parseOptions } from "@/components/OptionsCard";
import type { OpenaiConversation } from "@workspace/api-client-react";

interface DisplayMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
  attachedFileName?: string;
  isNew?: boolean;
  toolReady?: ToolReadyPayload | null;
  resolvedFileId?: number | null;
  resolvedFileIds?: number[];
  contextFileId?: number | null;
  completedJobId?: number | null;
  completedOutputFileId?: number | null;
}

interface AttachedFile {
  name: string;
  uri: string;
  mimeType: string;
  size: number;
  uploadedId?: number;
}

interface ToolReadyPayload {
  tool: string;
  params: Record<string, unknown>;
  fileId?: number;
  fileIds?: number[];
}

interface AnnotationSummary {
  count: number;
  word: string;
  color: string;
}

function parseAnnotationSummary(content: string): AnnotationSummary | null {
  const m = content.match(
    /(\d+)\s+occurrences?\s+of\s+['"]?([^'"\n,]+?)['"]?\s+highlighted\s+in\s+(\w+)/i,
  );
  if (m) return { count: parseInt(m[1], 10), word: m[2].trim(), color: m[3] };
  const m2 = content.match(/annotated\s+(\d+)\s+instances?\s+of\s+['"]?([^'"\n.]+?)['"]?/i);
  if (m2) return { count: parseInt(m2[1], 10), word: m2[2].trim(), color: "yellow" };
  return null;
}

function parseCompressionOptions(content: string): CompressionOption[] | null {
  const light = content.match(/[Ll]ight[^0-9\n]*?(\d+(?:\.\d+)?)\s*([KMG]B)/);
  const balanced = content.match(/[Bb]alanced[^0-9\n]*?(\d+(?:\.\d+)?)\s*([KMG]B)/);
  const maximum = content.match(/[Mm]ax(?:imum)?[^0-9\n]*?(\d+(?:\.\d+)?)\s*([KMG]B)/);
  if (!light || !balanced || !maximum) return null;
  return [
    { level: "light", label: "Light", size: `${light[1]} ${light[2]}` },
    { level: "balanced", label: "Balanced", size: `${balanced[1]} ${balanced[2]}` },
    { level: "maximum", label: "Maximum", size: `${maximum[1]} ${maximum[2]}` },
  ];
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  return fallback;
}

function AnimatedBubble({
  children,
  isNew,
}: {
  children: React.ReactNode;
  isNew: boolean;
}) {
  const translateY = useRef(new Animated.Value(isNew ? 18 : 0)).current;
  const opacity = useRef(new Animated.Value(isNew ? 0 : 1)).current;

  useEffect(() => {
    if (!isNew) return;
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 90,
        friction: 8,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

function PulsingTypingIndicator({ colors }: { colors: ReturnType<typeof useColors> }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
    ).start();
    return () => pulse.stopAnimation();
  }, []);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });

  return (
    <Animated.View style={[styles.thinkingRow, { transform: [{ scale }] }]}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.thinkingDot, { backgroundColor: colors.gradientStart }]} />
      ))}
    </Animated.View>
  );
}

function MessageBubble({
  msg,
  colors,
  domain,
  lastFileId,
  onJobDone,
  onOptionSelect,
}: {
  msg: DisplayMessage;
  colors: ReturnType<typeof useColors>;
  domain: string;
  lastFileId: React.MutableRefObject<number | null>;
  onJobDone?: (msgId: string, jobId: number, outputFileId: number | null) => void;
  onOptionSelect?: (option: string) => void;
}) {
  const isUser = msg.role === "user";

  const toolReady = !isUser ? (msg.toolReady ?? null) : null;
  const annotationSummary = !isUser ? parseAnnotationSummary(msg.content) : null;
  const compressionOptions = !isUser && !toolReady ? parseCompressionOptions(msg.content) : null;
  const { options: inlineOptions, text: cleanContent } =
    !isUser && !toolReady && !compressionOptions && !msg.streaming
      ? parseOptions(msg.content)
      : { options: [], text: msg.content };
  const displayContent = inlineOptions.length > 0 ? cleanContent : msg.content;
  const fileId = msg.resolvedFileId ?? lastFileId.current ?? 0;
  const mergeFileIds: number[] | null =
    toolReady?.tool === "merge_pdf" && msg.resolvedFileIds && msg.resolvedFileIds.length > 1
      ? msg.resolvedFileIds
      : null;
  const isMergeMulti = mergeFileIds !== null && mergeFileIds.length > 1;

  return (
    <AnimatedBubble isNew={!!msg.isNew}>
      <View style={[styles.bubbleRow, isUser && styles.bubbleRowUser]}>
        {!isUser && (
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatar}
          >
            <Feather name="zap" size={12} color="#fff" />
          </LinearGradient>
        )}

        <View style={styles.bubbleContent}>
          {isUser ? (
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientEnd]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.bubble]}
            >
              {msg.attachedFileName && (
                <View style={[styles.attachedChipInBubble, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
                  <Feather name="file-text" size={12} color="#fff" />
                  <Text style={[styles.attachedChipInBubbleText, { color: "#fff" }]} numberOfLines={1}>
                    {msg.attachedFileName}
                  </Text>
                </View>
              )}
              <Text style={[styles.bubbleText, { color: "#fff" }]}>{msg.content}</Text>
            </LinearGradient>
          ) : (
            <View
              style={[
                styles.bubble,
                {
                  backgroundColor: colors.glassBackground,
                  borderColor: colors.glassBorder,
                  borderWidth: 1,
                },
              ]}
            >
              {msg.streaming && displayContent === "" ? (
                <PulsingTypingIndicator colors={colors} />
              ) : (
                <Text style={[styles.bubbleText, { color: colors.foreground }]}>
                  {displayContent}
                </Text>
              )}
            </View>
          )}

          {toolReady && isMergeMulti && !msg.streaming && mergeFileIds && (
            <MergePageRangeCard fileIds={mergeFileIds} domain={domain} />
          )}

          {toolReady && !isMergeMulti && fileId > 0 && !msg.streaming && (
            <ToolReadyCard
              tool={toolReady.tool}
              fileId={fileId}
              params={toolReady.params as Record<string, unknown>}
              domain={domain}
              annotationSummary={annotationSummary}
              initialJobId={msg.completedJobId ?? undefined}
              initialPhase={msg.completedJobId ? "done" : undefined}
              initialOutputFileId={msg.completedOutputFileId ?? undefined}
              onDone={(jobId, outputFileId) => onJobDone?.(msg.id, jobId, outputFileId)}
            />
          )}

          {compressionOptions && !msg.streaming && (msg.contextFileId ?? lastFileId.current) && (
            <CompressionPickerCard
              options={compressionOptions}
              fileId={(msg.contextFileId ?? lastFileId.current) as number}
              domain={domain}
            />
          )}

          {inlineOptions.length > 0 && onOptionSelect && (
            <OptionsCard options={inlineOptions} onSelect={onOptionSelect} />
          )}
        </View>
      </View>
    </AnimatedBubble>
  );
}

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { lang } = useLanguage();
  const { prompt: promptParam, convId: convIdParam } = useLocalSearchParams<{ prompt?: string; convId?: string }>();
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState("");
  const [convId, setConvId] = useState<number | null>(null);
  const [convTitle, setConvTitle] = useState("New Chat");
  const [loadingConv, setLoadingConv] = useState(true);
  const [sending, setSending] = useState(false);
  const [attachedFile, setAttachedFile] = useState<AttachedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showConvList, setShowConvList] = useState(false);
  const [creatingConv, setCreatingConv] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const lastFileId = useRef<number | null>(null);
  const convIdRef = useRef<number | null>(null);
  const initializedRef = useRef(false);
  const lastToolReadyRef = useRef<{
    toolReady: ToolReadyPayload;
    resolvedFileId: number | null;
    resolvedFileIds: number[];
  } | null>(null);
  const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "";

  const initConversation = useCallback(async () => {
    setLoadingConv(true);
    try {
      const convs = await listOpenaiConversations();
      let id: number;
      let title = "New Chat";
      if (convs.length > 0) {
        id = convs[0].id;
        title = convs[0].title;
      } else {
        const conv = await createOpenaiConversation({ title: "New Chat" });
        id = conv.id;
        title = conv.title;
      }
      setConvId(id);
      setConvTitle(title);
      convIdRef.current = id;

      const [msgs, jobHistory] = await Promise.all([
        listOpenaiMessages(id),
        loadJobHistory(id),
      ]);
      const displayMsgs: DisplayMessage[] = msgs.map((m: OpenaiMessage) => {
        const hist = jobHistory[String(m.id)];
        return {
          id: String(m.id),
          role: m.role as "user" | "assistant",
          content: m.content,
          isNew: false,
          completedJobId: hist?.jobId ?? null,
          completedOutputFileId: hist?.outputFileId ?? null,
        };
      });
      setMessages(displayMsgs);
    } catch (err: unknown) {
      Alert.alert("Connection error", "Could not load your conversation. Check your connection and try again.");
      console.warn("Failed to load conversation:", err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingConv(false);
    }
  }, []);

  const loadConversation = useCallback(async (id: number, title?: string) => {
    setConvId(id);
    setConvTitle(title ?? "New Chat");
    convIdRef.current = id;
    lastFileId.current = null;
    lastToolReadyRef.current = null;
    setMessages([]);
    try {
      const [msgs, jobHistory] = await Promise.all([
        listOpenaiMessages(id),
        loadJobHistory(id),
      ]);
      const displayMsgs: DisplayMessage[] = msgs.map((m: OpenaiMessage) => {
        const hist = jobHistory[String(m.id)];
        return {
          id: String(m.id),
          role: m.role as "user" | "assistant",
          content: m.content,
          isNew: false,
          completedJobId: hist?.jobId ?? null,
          completedOutputFileId: hist?.outputFileId ?? null,
        };
      });
      setMessages(displayMsgs);
    } catch {
      Alert.alert("Error", "Could not load this conversation. Please try again.");
    }
  }, []);

  const handleSelectConversation = useCallback(
    async (conv: OpenaiConversation) => {
      setShowConvList(false);
      if (conv.id === convIdRef.current) return;
      await loadConversation(conv.id, conv.title);
    },
    [loadConversation],
  );

  const handleNewChatFromHeader = useCallback(async () => {
    if (creatingConv) return;
    setCreatingConv(true);
    try {
      const conv = await createOpenaiConversation({ title: "New Chat" });
      setConvId(conv.id);
      setConvTitle("New Chat");
      convIdRef.current = conv.id;
      lastFileId.current = null;
      lastToolReadyRef.current = null;
      setMessages([]);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      Alert.alert("Error", "Could not create a new conversation.");
    } finally {
      setCreatingConv(false);
    }
  }, [creatingConv]);

  const handleNewChatFromModal = useCallback(
    async (conv: OpenaiConversation) => {
      setShowConvList(false);
      setConvId(conv.id);
      setConvTitle("New Chat");
      convIdRef.current = conv.id;
      lastFileId.current = null;
      lastToolReadyRef.current = null;
      setMessages([]);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    },
    [],
  );

  const syncMessages = useCallback(async () => {
    const id = convIdRef.current;
    if (!id) return;
    try {
      const msgs = await listOpenaiMessages(id);
      setMessages((prev) => {
        const toolReadyMap = new Map(
          prev.map((m) => [
            m.id,
            {
              toolReady: m.toolReady,
              resolvedFileId: m.resolvedFileId,
              resolvedFileIds: m.resolvedFileIds,
              contextFileId: m.contextFileId,
              completedJobId: m.completedJobId,
              completedOutputFileId: m.completedOutputFileId,
            },
          ]),
        );
        return msgs.map((m: OpenaiMessage) => {
          const existing = toolReadyMap.get(String(m.id));
          return {
            id: String(m.id),
            role: m.role as "user" | "assistant",
            content: m.content,
            isNew: false,
            toolReady: existing?.toolReady,
            resolvedFileId: existing?.resolvedFileId,
            resolvedFileIds: existing?.resolvedFileIds,
            contextFileId: existing?.contextFileId,
            completedJobId: existing?.completedJobId,
            completedOutputFileId: existing?.completedOutputFileId,
          };
        });
      });
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    initConversation().then(() => { initializedRef.current = true; });
  }, [user, initConversation]);

  useFocusEffect(
    useCallback(() => {
      if (!initializedRef.current) return;
      syncMessages();
    }, [syncMessages]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!promptParam) return;
      setInput(promptParam);
      inputRef.current?.focus();
      router.setParams({ prompt: undefined });
    }, [promptParam]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!convIdParam) return;
      const id = parseInt(convIdParam, 10);
      if (!isNaN(id) && id !== convIdRef.current) {
        loadConversation(id);
      }
      router.setParams({ convId: undefined });
    }, [convIdParam, loadConversation]),
  );

  const handleOptionSelect = useCallback(
    (option: string) => {
      setInput(option);
      inputRef.current?.focus();
    },
    [],
  );

  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "application/octet-stream", "image/*"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      setAttachedFile({
        name: asset.name,
        uri: asset.uri,
        mimeType: asset.mimeType ?? "application/octet-stream",
        size: asset.size ?? 0,
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      if (!domain) {
        Alert.alert("Error", "Domain not configured");
        return;
      }

      setUploading(true);
      setUploadProgress(0);
      try {
        const formData = new FormData();
        formData.append("file", {
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType ?? "application/octet-stream",
        } as unknown as Blob);

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", `https://${domain}/api/files`);
          xhr.withCredentials = true;
          xhr.upload.addEventListener("progress", (e) => {
            if (e.lengthComputable) {
              setUploadProgress(Math.round((e.loaded / e.total) * 100));
            }
          });
          xhr.addEventListener("load", () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                const uploaded = JSON.parse(xhr.responseText) as { id: number; originalName: string };
                lastFileId.current = uploaded.id;
                setAttachedFile((prev) => (prev ? { ...prev, uploadedId: uploaded.id } : null));
                setUploadProgress(100);
                resolve();
              } catch {
                reject(new Error("Invalid server response"));
              }
            } else {
              try {
                const err = JSON.parse(xhr.responseText) as { error?: string };
                reject(new Error(err.error ?? `HTTP ${xhr.status}`));
              } catch {
                reject(new Error(`HTTP ${xhr.status}`));
              }
            }
          });
          xhr.addEventListener("error", () => reject(new Error("Network error")));
          xhr.send(formData);
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (err: unknown) {
        Alert.alert("Upload failed", getErrorMessage(err, "Could not upload file"));
        setAttachedFile(null);
      } finally {
        setUploading(false);
      }
    } catch (err: unknown) {
      Alert.alert("Error", getErrorMessage(err, "Could not open file picker"));
    }
  };

  const clearAttachment = () => {
    setAttachedFile(null);
  };

  const canSend = (input.trim().length > 0 || attachedFile !== null) && !sending && !uploading;

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if ((!text && !attachedFile) || sending || !convId || !domain) return;
    if (attachedFile && !attachedFile.uploadedId) {
      Alert.alert("Please wait", "Your file is still uploading.");
      return;
    }

    const isFirstMessage = messages.length === 0;
    const streamConvId = convId;
    const fileId = attachedFile?.uploadedId ?? null;
    const fileName = attachedFile?.name;
    const displayText = text || `Process this file: ${fileName ?? "uploaded file"}`;

    setInput("");
    setAttachedFile(null);
    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (isFirstMessage && convId) {
      const rawTitle = text || fileName || "New Chat";
      const autoTitle = rawTitle.trim().slice(0, 40) + (rawTitle.trim().length > 40 ? "…" : "");
      setConvTitle(autoTitle);
      updateOpenaiConversation(convId, { title: autoTitle }).catch(() => {});
    }

    const userMsg: DisplayMessage = {
      id: Date.now().toString(),
      role: "user",
      content: displayText,
      attachedFileName: fileName,
      isNew: true,
    };
    const assistantMsgId = (Date.now() + 1).toString();
    const assistantMsg: DisplayMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      streaming: true,
      isNew: true,
      contextFileId: lastFileId.current,
    };

    setMessages((prev) => [assistantMsg, userMsg, ...prev]);

    try {
      const body: { content: string; fileId?: number; locale?: string } = {
        content: displayText,
        locale: lang,
      };
      if (fileId !== null) body.fileId = fileId;

      const res = await fetch(`https://${domain}/api/openai/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "include",
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No reader");

      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6);
          try {
            const parsed = JSON.parse(raw) as {
              content?: string;
              done?: boolean;
              error?: string;
              toolReady?: ToolReadyPayload;
              fileId?: number | null;
              fileIds?: number[];
            };
            if (parsed.content) {
              accumulated += parsed.content;
              const snap = accumulated;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: snap, streaming: true } : m,
                ),
              );
            }
            if (parsed.toolReady) {
              const tr = parsed.toolReady;
              const fid = parsed.fileId ?? null;
              const fids = parsed.fileIds ?? [];
              if (fid !== null) lastFileId.current = fid;
              lastToolReadyRef.current = { toolReady: tr, resolvedFileId: fid, resolvedFileIds: fids };
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, toolReady: tr, resolvedFileId: fid, resolvedFileIds: fids }
                    : m,
                ),
              );
            }
            if (parsed.done) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, streaming: false } : m,
                ),
              );
            }
          } catch {}
        }
      }
      try {
        const serverMsgs = await listOpenaiMessages(streamConvId);
        const toolReadyData = lastToolReadyRef.current;
        lastToolReadyRef.current = null;
        if (convIdRef.current !== streamConvId) return;
        setMessages(
          serverMsgs.map((m: OpenaiMessage, idx: number) => {
            const base: DisplayMessage = {
              id: String(m.id),
              role: m.role as "user" | "assistant",
              content: m.content,
              isNew: idx >= serverMsgs.length - 2,
            };
            if (idx === serverMsgs.length - 1 && m.role === "assistant") {
              return {
                ...base,
                contextFileId: toolReadyData?.resolvedFileId ?? lastFileId.current,
                ...(toolReadyData && {
                  toolReady: toolReadyData.toolReady,
                  resolvedFileId: toolReadyData.resolvedFileId,
                  resolvedFileIds: toolReadyData.resolvedFileIds,
                }),
              };
            }
            return base;
          }),
        );
      } catch {
        // keep optimistic state on sync failure
      }
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : "Something went wrong. Please try again.";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId ? { ...m, content: msg, streaming: false } : m,
        ),
      );
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }, [input, attachedFile, sending, convId, domain, messages]);

  const handleJobDone = useCallback(
    (msgId: string, jobId: number, outputFileId: number | null) => {
      const convId = convIdRef.current;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, completedJobId: jobId, completedOutputFileId: outputFileId }
            : m,
        ),
      );
      if (convId) {
        void saveJobHistoryEntry(convId, msgId, { jobId, outputFileId });
      }
    },
    [],
  );

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  if (loadingConv) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerLogo}
        >
          <Feather name="zap" size={14} color="#fff" />
        </LinearGradient>
        <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
          {convTitle}
        </Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => setShowConvList(true)}
            hitSlop={8}
            style={({ pressed }) => [styles.headerBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="clock" size={18} color={colors.mutedForeground} />
          </Pressable>
          <Pressable
            onPress={handleNewChatFromHeader}
            disabled={creatingConv}
            hitSlop={8}
            style={({ pressed }) => [
              styles.headerBtn,
              styles.headerNewBtn,
              { backgroundColor: colors.gradientStart + "18", opacity: pressed || creatingConv ? 0.6 : 1 },
            ]}
          >
            {creatingConv ? (
              <ActivityIndicator size="small" color={colors.gradientStart} />
            ) : (
              <Feather name="plus" size={18} color={colors.gradientStart} />
            )}
          </Pressable>
        </View>
      </View>

      <ConversationListModal
        visible={showConvList}
        currentConvId={convId}
        onSelect={handleSelectConversation}
        onNewChat={handleNewChatFromModal}
        onClose={() => setShowConvList(false)}
      />

      {messages.length === 0 ? (
        <EmptyState
          icon="zap"
          title="What can I help you with?"
          subtitle="Ask me to compress, convert, OCR, edit or transform your PDFs, images, Word, Excel & PowerPoint files. Attach a file to get started."
        />
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => (
            <MessageBubble
              msg={item}
              colors={colors}
              domain={domain}
              lastFileId={lastFileId}
              onJobDone={handleJobDone}
              onOptionSelect={handleOptionSelect}
            />
          )}
          inverted
          contentContainerStyle={{ padding: 16 }}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      )}

      <View
        style={[
          styles.inputBar,
          {
            borderTopColor: colors.border,
            backgroundColor: colors.background,
            paddingBottom: bottomPad + 8,
          },
        ]}
      >
        {attachedFile && (
          <View style={[styles.attachmentChip, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="file-text" size={14} color={colors.primary} style={{ marginRight: 6 }} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[styles.attachmentChipText, { color: colors.foreground }]} numberOfLines={1}>
                {attachedFile.name}
              </Text>
              {uploading && (
                <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                  <LinearGradient
                    colors={[colors.gradientStart, colors.gradientEnd]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.progressFill, { width: `${uploadProgress}%` }]}
                  />
                </View>
              )}
            </View>
            {!uploading && (
              <Pressable onPress={clearAttachment} hitSlop={8} style={{ marginLeft: 6 }}>
                <Feather name="x" size={14} color={colors.mutedForeground} />
              </Pressable>
            )}
          </View>
        )}

        <View style={[styles.inputWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable
            onPress={handlePickFile}
            disabled={sending || uploading}
            hitSlop={4}
            style={({ pressed }) => [styles.attachBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather
              name="paperclip"
              size={20}
              color={attachedFile ? colors.primary : colors.mutedForeground}
            />
          </Pressable>

          <TextInput
            ref={inputRef}
            style={[styles.textInput, { color: colors.foreground }]}
            placeholder="Ask about PDFs, images, Word, Excel…"
            placeholderTextColor={colors.mutedForeground}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={2000}
            returnKeyType="default"
          />
          <Pressable
            onPress={sendMessage}
            disabled={!canSend}
            style={({ pressed }) => [styles.sendBtn, { opacity: pressed ? 0.7 : 1 }]}
          >
            <LinearGradient
              colors={canSend ? [colors.gradientStart, colors.gradientEnd] : [colors.muted, colors.muted]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.sendGrad}
            >
              <Feather name="send" size={16} color="#fff" />
            </LinearGradient>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLogo: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", flex: 1 },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerBtn: {
    padding: 6,
    borderRadius: 8,
  },
  headerNewBtn: {
    borderRadius: 8,
  },
  bubbleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginBottom: 12,
  },
  bubbleRowUser: { flexDirection: "row-reverse" },
  bubbleContent: { maxWidth: "78%", gap: 0 },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    gap: 6,
  },
  attachedChipInBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  attachedChipInBubbleText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    flexShrink: 1,
  },
  bubbleText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
  },
  thinkingRow: {
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
    paddingVertical: 4,
  },
  thinkingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  inputBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  attachmentChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    flexShrink: 1,
  },
  attachmentChipText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: 3,
    borderRadius: 2,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  attachBtn: { alignSelf: "flex-end", paddingBottom: 2 },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
    paddingTop: 0,
    paddingBottom: 0,
  },
  sendBtn: { alignSelf: "flex-end" },
  sendGrad: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
