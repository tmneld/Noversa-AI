import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  useGetFileShares,
  useCreateFileShare,
  useDeleteFileShare,
  getGetFileSharesQueryKey,
  type UserFile,
  type FileShareEntry,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Link2,
  Copy,
  Lock,
  Unlock,
  UserPlus,
  Trash2,
  Check,
  Loader2,
  Clock,
  X,
  AlertTriangle,
  ShieldOff,
  MessageSquare,
} from "lucide-react";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

interface FileShareDialogProps {
  file: UserFile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: "link" | "users";
}

function formatExpiry(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toLocalDatetimeValue(dateStr: string): string {
  const d = new Date(dateStr);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function nowPlusHours(h: number): string {
  const d = new Date(Date.now() + h * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isShareExpired(share: FileShareEntry): boolean {
  return !!share.expiresAt && new Date(share.expiresAt) < new Date();
}

function ShareLinkRow({
  share,
  onRevoke,
  onCopy,
  copiedId,
}: {
  share: FileShareEntry;
  onRevoke: (shareId: number) => void;
  onCopy: (token: string, shareId: number) => void;
  copiedId: number | null;
}) {
  const expired = isShareExpired(share);
  const shareUrl = `${window.location.origin}${BASE_URL}/share/${share.shareToken}`;

  return (
    <div
      className={`border rounded-xl p-3 space-y-2.5 transition-colors ${
        expired
          ? "border-white/5 bg-white/2 opacity-60"
          : "border-white/10 bg-white/5"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {expired ? (
            <AlertTriangle className="w-3.5 h-3.5 text-destructive shrink-0" />
          ) : (
            <Link2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          )}
          <span
            className={`text-xs font-mono truncate ${
              expired ? "line-through text-muted-foreground" : "text-muted-foreground"
            }`}
          >
            {shareUrl}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!expired && (
            <Button
              size="icon"
              variant="ghost"
              className="w-7 h-7 text-muted-foreground hover:text-foreground hover:bg-white/10"
              onClick={() => onCopy(share.shareToken, share.id)}
              title="Copy link"
            >
              {copiedId === share.id ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="w-7 h-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            onClick={() => onRevoke(share.id)}
            title="Revoke link"
          >
            <ShieldOff className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
            expired
              ? "bg-destructive/10 text-destructive border border-destructive/20"
              : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
          }`}
        >
          {expired ? "Expired" : "Active"}
        </span>
        {share.expiresAt ? (
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {expired ? "Expired" : "Expires"} {formatExpiry(share.expiresAt)}
          </span>
        ) : (
          <span>Never expires</span>
        )}
        {share.hasPassword && (
          <span className="flex items-center gap-1 text-amber-400">
            <Lock className="w-3 h-3" />
            Password protected
          </span>
        )}
      </div>
    </div>
  );
}

export function FileShareDialog({ file, open, onOpenChange, initialTab = "link" }: FileShareDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"link" | "users">(initialTab);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Expiry state (for creating new link or updating existing)
  const [showExpiryPicker, setShowExpiryPicker] = useState(false);
  const [expiryValue, setExpiryValue] = useState("");

  // Reset tab + state when dialog opens
  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setShowExpiryPicker(false);
      setExpiryValue("");
    }
  }, [open, initialTab]);

  const { data: shareSettings, isLoading } = useGetFileShares(file.id, {
    query: { enabled: open, queryKey: getGetFileSharesQueryKey(file.id) },
  });

  const createShare = useCreateFileShare();
  const deleteShare = useDeleteFileShare();

  const invalidateShares = () =>
    queryClient.invalidateQueries({ queryKey: getGetFileSharesQueryKey(file.id) });

  // All public link shares (sorted: active first, then expired by creation date)
  const publicShares = (shareSettings?.shares ?? [])
    .filter((s) => s.sharedWithUserId == null)
    .sort((a, b) => {
      const aExpired = isShareExpired(a);
      const bExpired = isShareExpired(b);
      if (aExpired !== bExpired) return aExpired ? 1 : -1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // The active (non-expired) public link, if any
  const activePublicShare = publicShares.find((s) => !isShareExpired(s)) ?? null;

  const handleGenerateLink = async () => {
    try {
      await createShare.mutateAsync({ id: file.id, data: {} });
      invalidateShares();
      toast({ title: "Share link generated" });
    } catch {
      toast({ title: "Error", description: "Could not generate share link", variant: "destructive" });
    }
  };

  const handleCopyLink = (token: string, shareId: number) => {
    const url = `${window.location.origin}${BASE_URL}/share/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedId(shareId);
    toast({ title: "Copied!", description: "Share link copied to clipboard" });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRevokeLink = async (shareId: number) => {
    try {
      await deleteShare.mutateAsync({ id: file.id, shareId });
      invalidateShares();
      toast({ title: "Link revoked", description: "The share link has been removed" });
    } catch {
      toast({ title: "Error", description: "Could not revoke share link", variant: "destructive" });
    }
  };

  const handleSetPassword = async () => {
    if (!password.trim()) {
      toast({ title: "Enter a password", variant: "destructive" });
      return;
    }
    try {
      await createShare.mutateAsync({ id: file.id, data: { password } });
      invalidateShares();
      setPassword("");
      setShowPassword(false);
      toast({ title: "Password set", description: "The share link is now password-protected" });
    } catch {
      toast({ title: "Error", description: "Could not set password", variant: "destructive" });
    }
  };

  const handleClearPassword = async () => {
    try {
      await createShare.mutateAsync({ id: file.id, data: { password: null } });
      invalidateShares();
      toast({ title: "Password removed" });
    } catch {
      toast({ title: "Error", description: "Could not remove password", variant: "destructive" });
    }
  };

  const handleSetExpiry = async () => {
    if (!expiryValue) {
      toast({ title: "Pick a date and time", variant: "destructive" });
      return;
    }
    const isoExpiry = new Date(expiryValue).toISOString();
    if (new Date(isoExpiry) <= new Date()) {
      toast({ title: "Expiry must be in the future", variant: "destructive" });
      return;
    }
    try {
      await createShare.mutateAsync({ id: file.id, data: { expiresAt: isoExpiry } });
      invalidateShares();
      setShowExpiryPicker(false);
      setExpiryValue("");
      toast({ title: "Expiry set", description: `Link expires ${formatExpiry(isoExpiry)}` });
    } catch {
      toast({ title: "Error", description: "Could not set expiry", variant: "destructive" });
    }
  };

  const handleClearExpiry = async () => {
    try {
      await createShare.mutateAsync({ id: file.id, data: { expiresAt: null } });
      invalidateShares();
      toast({ title: "Expiry removed", description: "Link is now permanent" });
    } catch {
      toast({ title: "Error", description: "Could not remove expiry", variant: "destructive" });
    }
  };

  const handleShareWithUser = async () => {
    if (!emailInput.trim()) return;
    try {
      await createShare.mutateAsync({ id: file.id, data: { sharedWithEmail: emailInput.trim() } });
      invalidateShares();
      setEmailInput("");
      toast({ title: "Shared!", description: `File shared with ${emailInput}` });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not share with user";
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  };

  const handleRemoveUserShare = async (shareId: number) => {
    try {
      await deleteShare.mutateAsync({ id: file.id, shareId });
      invalidateShares();
      toast({ title: "Share removed" });
    } catch {
      toast({ title: "Error", description: "Could not remove share", variant: "destructive" });
    }
  };

  const userShares = shareSettings?.shares.filter((s) => s.sharedWithUserId != null) ?? [];
  const currentExpiry = activePublicShare?.expiresAt ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card border-white/10 text-foreground">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Share "{file.originalName}"</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "link" | "users")}>
            <TabsList className="w-full bg-white/5 mb-4">
              <TabsTrigger value="link" className="flex-1">
                <Link2 className="w-3.5 h-3.5 mr-1.5" />
                Share Link
                {publicShares.length > 0 && (
                  <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-white/10 text-muted-foreground font-medium">
                    {publicShares.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="users" className="flex-1">
                <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                Share with User
              </TabsTrigger>
            </TabsList>

            <TabsContent value="link" className="space-y-4 mt-0">
              {/* Existing share links list */}
              {publicShares.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">
                    {publicShares.length === 1 ? "Share link" : `Share links (${publicShares.length})`}
                  </p>
                  {publicShares.map((share) => (
                    <ShareLinkRow
                      key={share.id}
                      share={share}
                      onRevoke={handleRevokeLink}
                      onCopy={handleCopyLink}
                      copiedId={copiedId}
                    />
                  ))}
                </div>
              )}

              {/* Controls for the active link (expiry, password) */}
              {activePublicShare && (
                <>
                  {/* Expiry section */}
                  <div className="border border-white/10 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className={`w-4 h-4 ${currentExpiry ? "text-amber-400" : "text-muted-foreground"}`} />
                        <span>
                          {currentExpiry
                            ? `Expires ${formatExpiry(currentExpiry)}`
                            : "Never expires"}
                        </span>
                      </div>
                      {currentExpiry && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-7 px-2"
                          onClick={handleClearExpiry}
                          disabled={createShare.isPending}
                        >
                          <X className="w-3.5 h-3.5 mr-1" />
                          Remove
                        </Button>
                      )}
                    </div>

                    {!showExpiryPicker && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full bg-white/5 border-white/10 hover:bg-white/10 text-sm"
                        onClick={() => {
                          setExpiryValue(currentExpiry ? toLocalDatetimeValue(currentExpiry) : nowPlusHours(24));
                          setShowExpiryPicker(true);
                        }}
                      >
                        <Clock className="w-3.5 h-3.5 mr-1.5" />
                        {currentExpiry ? "Change expiry" : "Set expiry date"}
                      </Button>
                    )}

                    {showExpiryPicker && (
                      <div className="space-y-2">
                        <input
                          type="datetime-local"
                          value={expiryValue}
                          min={nowPlusHours(0)}
                          onChange={(e) => setExpiryValue(e.target.value)}
                          className="w-full text-sm bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground outline-none focus:border-primary [color-scheme:dark]"
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            className="flex-1"
                            onClick={handleSetExpiry}
                            disabled={createShare.isPending || !expiryValue}
                          >
                            {createShare.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Set Expiry"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => { setShowExpiryPicker(false); setExpiryValue(""); }}
                          >
                            Cancel
                          </Button>
                        </div>
                        <div className="flex gap-1.5">
                          {[
                            { label: "1 hour", h: 1 },
                            { label: "24 hours", h: 24 },
                            { label: "7 days", h: 24 * 7 },
                            { label: "30 days", h: 24 * 30 },
                          ].map(({ label, h }) => (
                            <button
                              key={h}
                              onClick={() => setExpiryValue(nowPlusHours(h))}
                              className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors"
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Comments visibility section */}
                  <div className="border border-white/10 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm">
                        <MessageSquare className={`w-4 h-4 ${(shareSettings as any)?.commentsVisible ? "text-violet-400" : "text-muted-foreground"}`} />
                        <div>
                          <span>{(shareSettings as any)?.commentsVisible ? "Comments visible" : "Comments hidden"}</span>
                          <p className="text-[11px] text-muted-foreground mt-0.5">Let link recipients read comments on this file</p>
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          const next = !((shareSettings as any)?.commentsVisible ?? false);
                          await createShare.mutateAsync({ id: file.id, data: { commentsVisible: next } as any });
                          invalidateShares();
                        }}
                        disabled={createShare.isPending}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none disabled:opacity-50 ${
                          (shareSettings as any)?.commentsVisible ? "bg-violet-600" : "bg-white/10"
                        }`}
                      >
                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${(shareSettings as any)?.commentsVisible ? "translate-x-4" : "translate-x-0.5"}`} />
                      </button>
                    </div>
                  </div>

                  {/* Password section */}
                  <div className="border border-white/10 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm">
                        {shareSettings?.hasPassword ? (
                          <Lock className="w-4 h-4 text-amber-400" />
                        ) : (
                          <Unlock className="w-4 h-4 text-muted-foreground" />
                        )}
                        <span>
                          {shareSettings?.hasPassword ? "Password protected" : "No password"}
                        </span>
                      </div>
                      {shareSettings?.hasPassword && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 h-7 px-2"
                          onClick={handleClearPassword}
                          disabled={createShare.isPending}
                        >
                          Remove
                        </Button>
                      )}
                    </div>

                    {!shareSettings?.hasPassword && (
                      showPassword ? (
                        <div className="flex gap-2">
                          <Input
                            placeholder="Enter password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="bg-white/5 border-white/10 text-sm"
                            onKeyDown={(e) => e.key === "Enter" && handleSetPassword()}
                          />
                          <Button
                            size="sm"
                            onClick={handleSetPassword}
                            disabled={createShare.isPending}
                            className="shrink-0"
                          >
                            {createShare.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Set"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => { setShowPassword(false); setPassword(""); }}
                            className="shrink-0"
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full bg-white/5 border-white/10 hover:bg-white/10 text-sm"
                          onClick={() => setShowPassword(true)}
                        >
                          <Lock className="w-3.5 h-3.5 mr-1.5" />
                          Add password protection
                        </Button>
                      )
                    )}
                  </div>
                </>
              )}

              {/* Generate link button — shown when no active public link exists */}
              {!activePublicShare && (
                <div className={publicShares.length > 0 ? "" : "text-center py-6"}>
                  {publicShares.length === 0 && (
                    <>
                      <Link2 className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                      <p className="text-sm text-muted-foreground mb-4">
                        Generate a public link anyone can use to download this file.
                      </p>
                    </>
                  )}
                  <Button
                    onClick={handleGenerateLink}
                    disabled={createShare.isPending}
                    className={`gap-2 ${publicShares.length > 0 ? "w-full" : ""}`}
                  >
                    {createShare.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                    Generate New Share Link
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="users" className="space-y-4 mt-0">
              <div className="flex gap-2">
                <Input
                  placeholder="Enter user's email address"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="bg-white/5 border-white/10 text-sm"
                  onKeyDown={(e) => e.key === "Enter" && handleShareWithUser()}
                />
                <Button
                  onClick={handleShareWithUser}
                  disabled={!emailInput.trim() || createShare.isPending}
                  className="shrink-0 gap-1.5"
                >
                  {createShare.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  Share
                </Button>
              </div>

              {userShares.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">Shared with</p>
                  {userShares.map((share) => (
                    <div key={share.id} className="flex items-center justify-between p-2.5 rounded-lg bg-white/5 border border-white/5">
                      <span className="text-sm text-foreground">{share.sharedWithUserEmail}</span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="w-7 h-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleRemoveUserShare(share.id)}
                        disabled={deleteShare.isPending}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No users have been added yet.
                </p>
              )}
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
