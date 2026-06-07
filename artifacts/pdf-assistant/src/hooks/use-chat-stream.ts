import { useState, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetOpenaiConversationQueryKey } from "@workspace/api-client-react";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

export interface ToolReadyPayload {
  tool: string;
  params: Record<string, unknown>;
  fileId: number | null;
  fileIds: number[];
}

export interface CitationEntry {
  fileId: number;
  page?: number;
}

export type CitationMap = Record<string, CitationEntry>;

export function useChatStream(conversationId: number | undefined) {
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [toolReady, setToolReady] = useState<ToolReadyPayload | null>(null);
  const [citations, setCitations] = useState<CitationMap>({});
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const queryClient = useQueryClient();

  const clearToolReady = useCallback(() => setToolReady(null), []);
  const clearSuggestions = useCallback(() => setSuggestions([]), []);

  const sendMessage = useCallback(
    async (content: string, fileId?: number, overrideConversationId?: number, fileIds?: number[]) => {
      const activeConversationId = overrideConversationId ?? conversationId;
      if (!activeConversationId) return;

      setIsStreaming(true);
      setStreamingContent("");
      setError(null);
      setToolReady(null);
      setCitations({});
      setSuggestions([]);

      abortControllerRef.current = new AbortController();

      try {
        const body: Record<string, unknown> = { content };
        if (fileIds && fileIds.length > 1) {
          body.fileIds = fileIds;
        } else if (fileId) {
          body.fileId = fileId;
        }
        const res = await fetch(`${BASE_URL}/api/openai/conversations/${activeConversationId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body),
          signal: abortControllerRef.current.signal,
        });

        if (!res.ok) {
          throw new Error(`Failed to send message: ${res.statusText}`);
        }

        if (!res.body) throw new Error("No readable stream available");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let currentText = "";
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const dataStr = line.slice(6).trim();
            if (!dataStr) continue;

            try {
              const data = JSON.parse(dataStr);
              if (data.done) {
                break;
              }
              if (data.error) {
                setError(data.error);
              }
              if (data.content) {
                currentText += data.content;
                setStreamingContent(currentText);
              }
              if (data.toolReady) {
                setToolReady({
                  tool: data.toolReady.tool,
                  params: data.toolReady.params || {},
                  fileId: data.fileId ?? null,
                  fileIds: Array.isArray(data.fileIds) ? data.fileIds : (data.fileId ? [data.fileId] : []),
                });
              }
              if (data.citations && typeof data.citations === "object") {
                setCitations(data.citations as CitationMap);
              }
              if (data.suggestions && Array.isArray(data.suggestions)) {
                setSuggestions(data.suggestions as string[]);
              }
            } catch (e) {
              console.warn("Failed to parse SSE chunk", e, dataStr);
            }
          }
        }
      } catch (err: any) {
        if (err.name !== "AbortError") {
          setError(err.message || "An error occurred during streaming");
          console.error("Stream error:", err);
        }
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
        queryClient.invalidateQueries({
          queryKey: getGetOpenaiConversationQueryKey(activeConversationId),
        });
      }
    },
    [conversationId, queryClient]
  );

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
    }
  }, []);

  return {
    sendMessage,
    stopStreaming,
    isStreaming,
    streamingContent,
    error,
    toolReady,
    clearToolReady,
    citations,
    suggestions,
    clearSuggestions,
  };
}
