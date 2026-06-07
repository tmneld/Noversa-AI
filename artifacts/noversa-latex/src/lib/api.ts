const BASE = "/api";

export interface LatexDocument {
  id: number;
  userId: number;
  title: string;
  content: string;
  shareToken: string;
  createdAt: string;
  updatedAt: string;
}

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export const api = {
  listDocuments: () => req<LatexDocument[]>("GET", "/latex/documents"),
  createDocument: (data: { title: string; content: string }) =>
    req<LatexDocument>("POST", "/latex/documents", data),
  getDocument: (id: number, token?: string) =>
    req<LatexDocument>("GET", `/latex/documents/${id}${token ? `?token=${encodeURIComponent(token)}` : ""}`),
  updateDocument: (id: number, data: Partial<{ title: string; content: string; yjsState: string }>) =>
    req<LatexDocument>("PUT", `/latex/documents/${id}`, data),
  deleteDocument: (id: number) => req<void>("DELETE", `/latex/documents/${id}`),
  getShareToken: (id: number) => req<{ shareToken: string }>("GET", `/latex/documents/${id}/share-token`),
};

export async function* streamLatexAI(
  messages: Array<{ role: string; content: string }>,
  context?: string
): AsyncGenerator<string> {
  const res = await fetch(`${BASE}/latex/ai`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, context }),
  });
  if (!res.ok || !res.body) throw new Error(`AI error: ${res.status}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const data = line.slice(6);
        if (data === "[DONE]") return;
        try {
          const parsed = JSON.parse(data);
          if (parsed.content) yield parsed.content;
        } catch {
          // skip
        }
      }
    }
  }
}
