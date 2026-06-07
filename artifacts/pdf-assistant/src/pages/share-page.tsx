import React, { useState, useEffect } from "react";
import { useParams } from "wouter";
import { FileText, Download, Lock, Loader2, AlertCircle, MessageSquare, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

type ShareInfo = {
  filename: string;
  mimeType: string;
  sizeBytes: number | null;
  commentsVisible: boolean;
  hasPassword: boolean;
  expiresAt: string | null;
};

type PublicComment = {
  id: number;
  fileId: number;
  body: string;
  parentId: number | null;
  createdAt: string;
  authorName: string | null;
};

function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
}

export default function SharePage() {
  const { token } = useParams<{ token: string }>();
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "needs-password" | "downloading" | "done" | "error" | "expired">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [shareInfo, setShareInfo] = useState<ShareInfo | null>(null);
  const [comments, setComments] = useState<PublicComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(true);

  useEffect(() => {
    loadInfo();
  }, [token]);

  const buildQuery = (pw?: string) => pw ? `?password=${encodeURIComponent(pw)}` : "";

  const loadInfo = async (pw?: string) => {
    setStatus("loading");
    setErrorMsg("");
    try {
      const res = await fetch(`${BASE_URL}/api/share/${token}/info${buildQuery(pw)}`, { credentials: "include" });
      if (res.status === 401) { setStatus("needs-password"); return; }
      if (res.status === 403) { setStatus("needs-password"); setErrorMsg("Incorrect password. Please try again."); return; }
      if (res.status === 410) { setStatus("expired"); return; }
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: "Not found" }));
        setErrorMsg(data.error || "Share link not found or expired.");
        setStatus("error");
        return;
      }
      const info: ShareInfo = await res.json();
      setShareInfo(info);
      setStatus("ready");
      if (info.commentsVisible) {
        loadComments(pw);
      }
    } catch {
      setErrorMsg("Something went wrong. Please try again.");
      setStatus("error");
    }
  };

  const loadComments = async (pw?: string) => {
    setLoadingComments(true);
    try {
      const res = await fetch(`${BASE_URL}/api/share/${token}/comments${buildQuery(pw)}`, { credentials: "include" });
      if (res.ok) {
        const data: PublicComment[] = await res.json();
        setComments(data);
      }
    } catch {
      // Comments are supplementary — silently ignore failures
    } finally {
      setLoadingComments(false);
    }
  };

  const handleDownload = async (pw?: string) => {
    setStatus("downloading");
    setErrorMsg("");
    try {
      const url = `${BASE_URL}/api/share/${token}${buildQuery(pw)}`;
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 401) { setStatus("needs-password"); return; }
      if (res.status === 403) { setStatus("needs-password"); setErrorMsg("Incorrect password. Please try again."); return; }
      if (res.status === 410) { setStatus("expired"); return; }
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: "Not found" }));
        setErrorMsg(data.error || "Share link not found or expired.");
        setStatus("error");
        return;
      }
      const blob = await res.blob();
      const contentDisposition = res.headers.get("Content-Disposition") || "";
      const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
      const filename = filenameMatch ? decodeURIComponent(filenameMatch[1]) : (shareInfo?.filename ?? "download");
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      setStatus("ready");
    } catch {
      setErrorMsg("Something went wrong. Please try again.");
      setStatus("ready");
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    loadInfo(password);
  };

  return (
    <div className="dark min-h-screen bg-background text-foreground flex flex-col items-center justify-start p-6 pt-16">
      <div className="w-full max-w-lg">
        <div className="flex items-center gap-3 mb-10">
          <img
            src={`${BASE_URL}/images/noversa-logo.png`}
            alt="Noversa AI"
            className="h-10 w-auto"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
        </div>

        {/* Loading */}
        {status === "loading" && (
          <div className="glass-card rounded-2xl p-8 border border-white/10 shadow-2xl text-center">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="w-12 h-12 text-primary animate-spin" />
              <p className="text-muted-foreground">Loading shared file…</p>
            </div>
          </div>
        )}

        {/* Password Required */}
        {status === "needs-password" && (
          <div className="glass-card rounded-2xl p-8 border border-white/10 shadow-2xl text-center space-y-6">
            <div className="flex flex-col items-center gap-3">
              <div className="w-14 h-14 bg-amber-500/10 rounded-2xl flex items-center justify-center border border-amber-500/20">
                <Lock className="w-7 h-7 text-amber-400" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground mb-1">Password Required</h1>
                <p className="text-sm text-muted-foreground">This file is protected. Enter the password to access it.</p>
              </div>
            </div>
            {errorMsg && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {errorMsg}
              </div>
            )}
            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              <Input
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-white/5 border-white/10 text-center"
                autoFocus
              />
              <Button type="submit" className="w-full gap-2" disabled={!password.trim()}>
                <Download className="w-4 h-4" />
                Access File
              </Button>
            </form>
          </div>
        )}

        {/* Ready / Downloading */}
        {(status === "ready" || status === "downloading") && shareInfo && (
          <div className="space-y-4">
            {/* File card */}
            <div className="glass-card rounded-2xl p-6 border border-white/10 shadow-2xl">
              <div className="flex items-center gap-4 mb-5">
                <div className="w-12 h-12 bg-violet-500/10 rounded-xl flex items-center justify-center border border-violet-500/20 flex-shrink-0">
                  <FileText className="w-6 h-6 text-violet-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground truncate">{shareInfo.filename}</p>
                  {shareInfo.sizeBytes ? (
                    <p className="text-xs text-muted-foreground mt-0.5">{formatBytes(shareInfo.sizeBytes)}</p>
                  ) : null}
                </div>
              </div>
              <Button
                className="w-full gap-2"
                onClick={() => handleDownload(password || undefined)}
                disabled={status === "downloading"}
              >
                {status === "downloading" ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Downloading…</>
                ) : (
                  <><Download className="w-4 h-4" /> Download File</>
                )}
              </Button>
              {errorMsg && (
                <div className="flex items-center gap-2 p-3 mt-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {errorMsg}
                </div>
              )}
            </div>

            {/* Comments section (only when commentsVisible=true) */}
            {shareInfo.commentsVisible && (
              <div className="glass-card rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
                <button
                  onClick={() => setCommentsOpen((p) => !p)}
                  className="w-full flex items-center justify-between px-6 py-4 hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <MessageSquare className="w-4 h-4 text-violet-400" />
                    Comments
                    {comments.length > 0 && (
                      <span className="ml-1 text-xs text-muted-foreground font-normal">({comments.length})</span>
                    )}
                  </div>
                  {commentsOpen ? (
                    <ChevronUp className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-muted-foreground" />
                  )}
                </button>

                {commentsOpen && (
                  <div className="px-6 pb-5 border-t border-white/5">
                    {loadingComments ? (
                      <div className="flex items-center gap-2 text-muted-foreground text-xs py-4">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Loading comments…
                      </div>
                    ) : comments.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-4">No comments yet.</p>
                    ) : (
                      <div className="space-y-3 mt-4">
                        {comments.map((c) => (
                          <div key={c.id} className={`${c.parentId ? "ml-6 border-l border-white/5 pl-3" : ""}`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-medium text-foreground">{c.authorName ?? "Someone"}</span>
                              <span className="text-[10px] text-muted-foreground">{formatDate(c.createdAt)}</span>
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed">{c.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Expired */}
        {status === "expired" && (
          <div className="glass-card rounded-2xl p-8 border border-white/10 shadow-2xl text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-14 h-14 bg-amber-500/10 rounded-2xl flex items-center justify-center border border-amber-500/20">
                <AlertCircle className="w-7 h-7 text-amber-400" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground mb-1">Link Expired</h1>
                <p className="text-sm text-muted-foreground">
                  This share link has expired and is no longer available. Contact the file owner for a new link.
                </p>
              </div>
              <Button variant="outline" className="mt-2 bg-white/5 border-white/10 hover:bg-white/10" onClick={() => { window.location.href = BASE_URL + "/" || "/"; }}>
                Go to Homepage
              </Button>
            </div>
          </div>
        )}

        {/* Error */}
        {status === "error" && (
          <div className="glass-card rounded-2xl p-8 border border-white/10 shadow-2xl text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-14 h-14 bg-destructive/10 rounded-2xl flex items-center justify-center border border-destructive/20">
                <AlertCircle className="w-7 h-7 text-destructive" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground mb-1">Link Not Found</h1>
                <p className="text-sm text-muted-foreground">{errorMsg || "This share link is invalid or has been removed."}</p>
              </div>
              <Button variant="outline" className="mt-2 bg-white/5 border-white/10 hover:bg-white/10" onClick={() => { window.location.href = BASE_URL + "/" || "/"; }}>
                Go to Homepage
              </Button>
            </div>
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground mt-6">
          Powered by Noversa AI
        </p>
      </div>
    </div>
  );
}
