import React, { useState } from "react";
import { useParams, useLocation } from "wouter";
import { AppLayout } from "@/components/layout/app-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetOrg,
  useUpdateOrg,
  useDeleteOrg,
  useListOrgMembers,
  useUpdateOrgMember,
  useRemoveOrgMember,
  useCreateOrgInvite,
  useListOrgInvites,
  useDeleteOrgInvite,
  useListOrgLinkInvites,
  useDeleteOrgLinkInvite,
  useListOrgTeams,
  useCreateOrgTeam,
  useAddOrgMember,
  useGetMe,
} from "@workspace/api-client-react";
import {
  Building2,
  Users,
  UserPlus,
  Trash2,
  Shield,
  Crown,
  Link2,
  Copy,
  Check,
  Plus,
  ChevronRight,
  ExternalLink,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Bell,
  Activity,
  Download,
  Filter,
  Eye,
  Pencil,
  ChevronDown,
} from "lucide-react";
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

function roleBadge(role: string) {
  const display = role === "member" ? "editor" : role;
  const colors: Record<string, string> = {
    owner: "bg-amber-500/10 text-amber-300 border-amber-500/20",
    admin: "bg-blue-500/10 text-blue-300 border-blue-500/20",
    editor: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
    viewer: "bg-white/5 text-white/40 border-white/10",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${colors[display] ?? colors.viewer}`}>
      {roleIcon(display)}{display}
    </span>
  );
}

function roleIcon(role: string) {
  if (role === "owner") return <Crown className="w-3.5 h-3.5 text-amber-400" />;
  if (role === "admin") return <Shield className="w-3.5 h-3.5 text-blue-400" />;
  if (role === "editor") return <Pencil className="w-3 h-3 text-emerald-400" />;
  if (role === "viewer") return <Eye className="w-3 h-3 text-white/40" />;
  return null;
}

export default function OrgSettingsPage() {
  const params = useParams<{ id: string }>();
  const orgId = parseInt(params.id, 10);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: me } = useGetMe();
  const { data: org, isLoading } = useGetOrg(orgId);
  const { data: members = [] } = useListOrgMembers(orgId);
  const { data: invites = [] } = useListOrgInvites(orgId);
  const { data: linkInvites = [] } = useListOrgLinkInvites(orgId);
  const { data: teams = [] } = useListOrgTeams(orgId);

  const updateOrg = useUpdateOrg();
  const deleteOrg = useDeleteOrg();
  const updateMember = useUpdateOrgMember();
  const removeMember = useRemoveOrgMember();
  const createInvite = useCreateOrgInvite();
  const deleteInvite = useDeleteOrgInvite();
  const deleteLinkInvite = useDeleteOrgLinkInvite();
  const createTeam = useCreateOrgTeam();
  const addMember = useAddOrgMember();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [orgNameInit, setOrgNameInit] = useState(false);
  const [directEmail, setDirectEmail] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "editor" | "viewer">("editor");
  const [auditEvents, setAuditEvents] = useState<any[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditAction, setAuditAction] = useState("");
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [auditLoaded, setAuditLoaded] = useState(false);
  const [seatInfo, setSeatInfo] = useState<{ seatCount: number; seatsUsed: number } | null>(null);
  const [seatAdjust, setSeatAdjust] = useState<number | "">("");
  const [seatSaving, setSeatSaving] = useState(false);
  const [copiedToken, setCopiedToken] = useState<number | null>(null);
  const [generatingInviteLink, setGeneratingInviteLink] = useState(false);
  const [orgInviteLink, setOrgInviteLink] = useState<string | null>(null);
  const [copiedOrgLink, setCopiedOrgLink] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [showTeamForm, setShowTeamForm] = useState(false);
  const [alertEmailOptIn, setAlertEmailOptIn] = useState(false);
  const [savingAlertEmail, setSavingAlertEmail] = useState(false);

  React.useEffect(() => {
    if (org && !orgNameInit) {
      setName(org.name);
      setDescription(org.description ?? "");
      setLogoUrl(org.logoUrl ?? "");
      setAlertEmailOptIn((org as any).alertEmailOptIn ?? false);
      setSeatInfo({ seatCount: (org as any).seatCount ?? 5, seatsUsed: (org as any).seatsUsed ?? 0 });
      setOrgNameInit(true);
    }
  }, [org, orgNameInit]);

  const loadAudit = async () => {
    setAuditLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (auditAction) params.set("action", auditAction);
      if (auditFrom) params.set("from", auditFrom);
      if (auditTo) params.set("to", auditTo);
      const r = await fetch(`${BASE_URL}/api/orgs/${orgId}/audit?${params}`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed to load audit log");
      setAuditEvents(await r.json());
      setAuditLoaded(true);
    } catch (err: any) {
      toast({ title: "Failed to load audit log", description: err.message, variant: "destructive" });
    }
    setAuditLoading(false);
  };

  const exportAuditCsv = () => {
    const params = new URLSearchParams();
    if (auditAction) params.set("action", auditAction);
    if (auditFrom) params.set("from", auditFrom);
    if (auditTo) params.set("to", auditTo);
    window.open(`${BASE_URL}/api/orgs/${orgId}/audit/export.csv?${params}`, "_blank");
  };

  const handleAlertEmailToggle = async (next: boolean) => {
    setSavingAlertEmail(true);
    try {
      const r = await fetch(`${BASE_URL}/api/orgs/${orgId}/alert-email`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optIn: next }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "Failed");
      setAlertEmailOptIn(next);
      toast({ title: next ? "Alert emails enabled" : "Alert emails disabled" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setSavingAlertEmail(false);
  };

  const handleUpdateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateOrg.mutateAsync({ id: orgId, data: { name, description: description || undefined, logoUrl: logoUrl || null } });
      queryClient.invalidateQueries({ queryKey: ["/api/orgs"] });
      toast({ title: "Organization updated" });
    } catch (err: any) {
      toast({ title: "Failed to update", description: err.message, variant: "destructive" });
    }
  };

  const handleDeleteOrg = async () => {
    try {
      await deleteOrg.mutateAsync({ id: orgId });
      queryClient.invalidateQueries({ queryKey: ["/api/orgs"] });
      toast({ title: "Organization deleted" });
      navigate("/chat");
    } catch (err: any) {
      toast({ title: "Failed to delete", description: err.message, variant: "destructive" });
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const result = await createInvite.mutateAsync({ id: orgId, data: { email: inviteEmail, role: inviteRole as any } });
      queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/invites`] });
      await navigator.clipboard.writeText(result.inviteUrl);
      toast({ title: "Invite created!", description: "Link copied to clipboard. Share it with " + inviteEmail });
      setInviteEmail("");
    } catch (err: any) {
      if (err?.status === 402 || err?.response?.status === 402) {
        toast({ title: "Seat limit reached", description: `Your org has hit its seat limit. Contact your owner to purchase more seats.`, variant: "destructive" });
      } else {
        toast({ title: "Failed to create invite", description: err.message, variant: "destructive" });
      }
    }
  };

  const copyInviteLink = async (invite: any) => {
    const url = `${window.location.origin}${BASE_URL}/join/${invite.token}`;
    await navigator.clipboard.writeText(url);
    setCopiedToken(invite.id);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const team = await createTeam.mutateAsync({ id: orgId, data: { name: newTeamName } });
      queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/teams`] });
      toast({ title: "Team created!", description: team.name });
      setNewTeamName("");
      setShowTeamForm(false);
    } catch (err: any) {
      toast({ title: "Failed to create team", description: err.message, variant: "destructive" });
    }
  };

  if (isLoading) return <AppLayout><div className="flex items-center justify-center h-full text-white/40">Loading…</div></AppLayout>;
  if (!org) return <AppLayout><div className="flex items-center justify-center h-full text-white/40">Organization not found.</div></AppLayout>;

  const isAdmin = ["owner", "admin"].includes(org.role ?? "member");
  const isOwner = org.role === "owner";

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto p-6 md:p-10">
        <div className="max-w-3xl mx-auto space-y-8 pb-20">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold text-white">{org.name}</h1>
              <p className="text-muted-foreground text-sm">Organization Settings</p>
            </div>
          </div>

          {isAdmin && (
            <div className="glass p-6 rounded-2xl space-y-5">
              <h2 className="text-lg font-bold text-white border-b border-white/10 pb-3">General</h2>
              <form onSubmit={handleUpdateOrg} className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-muted-foreground">Organization Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} className="bg-white/5 border-white/10 focus:border-primary" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-muted-foreground">Description</Label>
                  <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional description" className="bg-white/5 border-white/10 focus:border-primary" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-muted-foreground">Logo URL</Label>
                  <div className="flex items-center gap-3">
                    {logoUrl && (
                      <img src={logoUrl} alt="Logo preview" className="w-10 h-10 rounded-lg object-cover border border-white/10 flex-shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                    )}
                    <Input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://example.com/logo.png" className="bg-white/5 border-white/10 focus:border-primary" />
                  </div>
                  <p className="text-xs text-white/30">Paste a public image URL to use as your org logo.</p>
                </div>
                <Button type="submit" disabled={updateOrg.isPending} className="bg-primary hover:bg-primary/90">
                  {updateOrg.isPending ? "Saving…" : "Save Changes"}
                </Button>
              </form>
            </div>
          )}

          <div className="glass p-6 rounded-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" /> Members ({members.length})
              </h2>
              {seatInfo && (
                <div className="flex items-center gap-2">
                  <div className="text-xs text-white/50">
                    <span className={seatInfo.seatsUsed >= seatInfo.seatCount ? "text-rose-400 font-semibold" : "text-white/70"}>
                      {seatInfo.seatsUsed}
                    </span>
                    <span className="text-white/30"> / {seatInfo.seatCount} seats</span>
                  </div>
                  {seatInfo.seatsUsed >= seatInfo.seatCount && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/25">
                      Limit reached
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="space-y-2">
              {members.map((m: any) => (
                <div key={m.id} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/40 to-accent/40 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                    {m.name?.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white font-medium truncate">{m.name}</p>
                    <p className="text-[11px] text-white/40 truncate">{m.email}</p>
                  </div>
                  {isAdmin && m.role !== "owner" && m.userId !== me?.id ? (
                    <select
                      value={m.role === "member" ? "editor" : m.role}
                      onChange={(e) => {
                        updateMember.mutate(
                          { id: orgId, userId: m.userId, data: { role: e.target.value as any } },
                          {
                            onSuccess: () => queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/members`] }),
                            onError: (err: any) => toast({ title: "Failed to update role", description: err.message, variant: "destructive" }),
                          }
                        );
                      }}
                      className="bg-white/5 border border-white/10 rounded px-1.5 py-0.5 text-xs text-white focus:outline-none focus:border-primary"
                    >
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  ) : (
                    roleBadge(m.role)
                  )}
                  {isAdmin && m.role !== "owner" && m.userId !== me?.id && (
                    <button
                      onClick={() => removeMember.mutate({ id: orgId, userId: m.userId }, {
                        onSuccess: () => queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/members`] }),
                        onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
                      })}
                      className="p-1 rounded hover:bg-white/10 text-white/30 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {isAdmin && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await addMember.mutateAsync({ id: orgId, data: { email: directEmail } });
                    queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/members`] });
                    toast({ title: "Member added", description: `${directEmail} is now a member.` });
                    setDirectEmail("");
                    setSeatInfo((prev) => prev ? { ...prev, seatsUsed: prev.seatsUsed + 1 } : prev);
                  } catch (err: any) {
                    if (err?.status === 402 || err?.response?.status === 402) {
                      toast({ title: "Seat limit reached", description: "Your org is at full capacity. Purchase additional seats to add more members.", variant: "destructive" });
                    } else {
                      toast({ title: "Failed to add member", description: err.message, variant: "destructive" });
                    }
                  }
                }}
                className="pt-2 border-t border-white/10 flex gap-2"
              >
                <Input
                  type="email"
                  required
                  placeholder="Add existing user by email…"
                  value={directEmail}
                  onChange={(e) => setDirectEmail(e.target.value)}
                  className="bg-white/5 border-white/10 focus:border-primary flex-1 text-sm"
                />
                <Button type="submit" size="sm" disabled={addMember.isPending} className="bg-primary hover:bg-primary/90 shrink-0">
                  <UserPlus className="w-3.5 h-3.5" />
                </Button>
              </form>
            )}
            {isAdmin && (
              <form onSubmit={handleInvite} className="pt-2 border-t border-white/10 flex gap-2">
                <Input
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="bg-white/5 border-white/10 focus:border-primary flex-1"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as "admin" | "editor" | "viewer")}
                  className="bg-white/5 border border-white/10 rounded-md px-2 text-sm text-white focus:outline-none focus:border-primary"
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                  <option value="admin">Admin</option>
                </select>
                <Button type="submit" disabled={createInvite.isPending} className="bg-primary hover:bg-primary/90 gap-1.5">
                  <UserPlus className="w-4 h-4" />
                  Invite
                </Button>
              </form>
            )}
            {isAdmin && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <p className="text-xs text-white/40 font-medium">Invite link — share with anyone (no email needed)</p>
                {orgInviteLink ? (
                  <div className="flex gap-2">
                    <Input
                      readOnly
                      value={orgInviteLink}
                      className="bg-white/5 border-white/10 text-xs flex-1 text-white/70"
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      className="shrink-0 gap-1.5 hover:bg-white/10"
                      onClick={async () => {
                        await navigator.clipboard.writeText(orgInviteLink);
                        setCopiedOrgLink(true);
                        setTimeout(() => setCopiedOrgLink(false), 2000);
                      }}
                    >
                      {copiedOrgLink ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="gap-1.5 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white"
                    disabled={generatingInviteLink}
                    onClick={async () => {
                      setGeneratingInviteLink(true);
                      try {
                        const res = await fetch(`${BASE_URL}/api/orgs/${orgId}/invite-link`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          credentials: "include",
                          body: JSON.stringify({ role: "editor" }),
                        });
                        if (!res.ok) throw new Error(await res.text());
                        const data = await res.json();
                        setOrgInviteLink(data.inviteUrl);
                        await navigator.clipboard.writeText(data.inviteUrl);
                        setCopiedOrgLink(true);
                        queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/link-invites`] });
                        toast({ title: "Invite link copied!", description: "Share it with anyone to join this org." });
                        setTimeout(() => setCopiedOrgLink(false), 2000);
                      } catch (err: any) {
                        toast({ title: "Failed to generate link", description: err.message, variant: "destructive" });
                      } finally {
                        setGeneratingInviteLink(false);
                      }
                    }}
                  >
                    {generatingInviteLink ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                    Generate invite link
                  </Button>
                )}
              </div>
            )}
          </div>

          {isAdmin && invites.filter((inv: any) => inv.email !== "").length > 0 && (
            <div className="glass p-6 rounded-2xl space-y-3">
              <h2 className="text-lg font-bold text-white border-b border-white/10 pb-3 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-primary" /> Pending Email Invites ({invites.filter((inv: any) => inv.email !== "").length})
              </h2>
              {invites.filter((inv: any) => inv.email !== "").map((inv: any) => (
                <div key={inv.id} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white font-medium truncate">{inv.email}</p>
                    <p className="text-[11px] text-white/40">
                      {inv.role} · Expires {new Date(inv.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={() => copyInviteLink(inv)}
                    className="p-1.5 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors"
                  >
                    {copiedToken === inv.id ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => deleteInvite.mutate({ id: orgId, inviteId: inv.id }, {
                      onSuccess: () => queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/invites`] }),
                    })}
                    className="p-1.5 rounded hover:bg-white/10 text-white/30 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {isAdmin && linkInvites.length > 0 && (
            <div className="glass p-6 rounded-2xl space-y-3">
              <h2 className="text-lg font-bold text-white border-b border-white/10 pb-3 flex items-center gap-2">
                <Link2 className="w-5 h-5 text-primary" /> Active Link Invites ({linkInvites.length})
              </h2>
              {(linkInvites as any[]).map((inv) => {
                const now = new Date();
                const expiresAt = inv.expiresAt ? new Date(inv.expiresAt) : null;
                const isExpired = expiresAt !== null && expiresAt < now;
                const isExpiringSoon = !isExpired && expiresAt !== null && (expiresAt.getTime() - now.getTime()) < 48 * 60 * 60 * 1000;
                const isUsed = !!inv.acceptedAt;
                return (
                  <div key={inv.id} className={`flex items-center gap-3 py-2 border-b border-white/5 last:border-0 ${isExpired ? "opacity-50" : ""}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className={`text-sm font-medium truncate font-mono ${isExpired ? "text-white/40 line-through" : "text-white"}`}>{inv.inviteUrl}</p>
                        {isExpiringSoon && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                            <AlertTriangle className="w-2.5 h-2.5" /> Expires soon
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-white/40 flex items-center gap-2 mt-0.5">
                        <span>{inv.role}</span>
                        <span>·</span>
                        {isUsed ? (
                          <span className="text-green-400">Used {new Date(inv.acceptedAt).toLocaleDateString()}</span>
                        ) : isExpired ? (
                          <span className="text-rose-400">Expired {expiresAt!.toLocaleDateString()}</span>
                        ) : isExpiringSoon ? (
                          <span className="text-amber-400">Expires {expiresAt!.toLocaleDateString()}</span>
                        ) : (
                          <span>Expires {expiresAt ? expiresAt.toLocaleDateString() : "never"}</span>
                        )}
                      </p>
                    </div>
                    {!isExpired && (
                      <button
                        onClick={async () => {
                          await navigator.clipboard.writeText(inv.inviteUrl);
                          setCopiedToken(inv.id);
                          setTimeout(() => setCopiedToken(null), 2000);
                        }}
                        className="p-1.5 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors"
                        title="Copy link"
                      >
                        {copiedToken === inv.id ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    {isExpired && (
                      <button
                        onClick={async () => {
                          try {
                            const res = await fetch(`${BASE_URL}/api/orgs/${orgId}/invite-link`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              credentials: "include",
                              body: JSON.stringify({ role: inv.role }),
                            });
                            if (!res.ok) throw new Error(await res.text());
                            const data = await res.json();
                            await navigator.clipboard.writeText(data.inviteUrl);
                            queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/link-invites`] });
                            toast({ title: "New invite link generated!", description: "Link copied to clipboard." });
                          } catch (err: any) {
                            toast({ title: "Failed to generate link", description: err.message, variant: "destructive" });
                          }
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 transition-colors shrink-0"
                        aria-label="Generate new invite link"
                      >
                        <RefreshCw className="w-3 h-3" /> Generate new
                      </button>
                    )}
                    <button
                      onClick={() => deleteLinkInvite.mutate({ id: orgId, inviteId: inv.id }, {
                        onSuccess: () => {
                          queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/link-invites`] });
                          toast({ title: "Invite link revoked" });
                        },
                        onError: (err: any) => toast({ title: "Failed to revoke", description: err.message, variant: "destructive" }),
                      })}
                      className="p-1.5 rounded hover:bg-white/10 text-white/30 hover:text-rose-400 transition-colors"
                      title="Revoke link"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="glass p-6 rounded-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Teams ({teams.length})
              </h2>
              {isAdmin && (
                <Button
                  size="sm"
                  onClick={() => setShowTeamForm((v) => !v)}
                  className="bg-white/10 hover:bg-white/20 text-white gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> New Team
                </Button>
              )}
            </div>

            {showTeamForm && (
              <form onSubmit={handleCreateTeam} className="flex gap-2">
                <Input
                  required
                  placeholder="Team name"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  className="bg-white/5 border-white/10 focus:border-primary flex-1"
                />
                <Button type="submit" disabled={createTeam.isPending} className="bg-primary hover:bg-primary/90">
                  Create
                </Button>
              </form>
            )}

            {teams.length === 0 ? (
              <p className="text-sm text-white/30 italic">No teams yet. Create one to group members by department.</p>
            ) : (
              <div className="space-y-1">
                {teams.map((team: any) => (
                  <button
                    key={team.id}
                    onClick={() => navigate(`/org/${orgId}/teams/${team.id}/settings`)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-left"
                  >
                    <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Users className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white font-medium">{team.name}</p>
                      {team.description && <p className="text-[11px] text-white/40 truncate">{team.description}</p>}
                    </div>
                    <ChevronRight className="w-4 h-4 text-white/20" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {org.role !== "owner" && me && (
            <div className="glass p-6 rounded-2xl space-y-4 border border-amber-500/20">
              <h2 className="text-lg font-bold text-amber-400 border-b border-white/10 pb-3">Leave Organization</h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-white font-medium">Leave {org.name}</p>
                  <p className="text-xs text-white/40">You will lose access to this organization's resources.</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                  onClick={async () => {
                    try {
                      await removeMember.mutateAsync({ id: orgId, userId: me.id });
                      queryClient.invalidateQueries({ queryKey: ["/api/orgs"] });
                      toast({ title: "You left the organization" });
                      navigate("/chat");
                    } catch (err: any) {
                      toast({ title: "Failed to leave", description: err.message, variant: "destructive" });
                    }
                  }}
                  disabled={removeMember.isPending}
                >
                  Leave
                </Button>
              </div>
            </div>
          )}

          {isAdmin && (
            <div className="glass p-6 rounded-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-primary" /> Activity Log
                </h2>
                <div className="flex items-center gap-2">
                  {auditLoaded && (
                    <Button size="sm" variant="ghost" className="gap-1.5 text-white/50 hover:text-white hover:bg-white/10 text-xs" onClick={exportAuditCsv}>
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="gap-1.5 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-xs" onClick={loadAudit} disabled={auditLoading}>
                    {auditLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : auditLoaded ? <RefreshCw className="w-3.5 h-3.5" /> : <Activity className="w-3.5 h-3.5" />}
                    {auditLoaded ? "Refresh" : "Load"}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <div className="flex items-center gap-1.5 text-white/40 text-xs">
                  <Filter className="w-3 h-3" /> Filter:
                </div>
                <select
                  value={auditAction}
                  onChange={(e) => setAuditAction(e.target.value)}
                  className="bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-primary"
                >
                  <option value="">All actions</option>
                  <option value="member.add">Member added</option>
                  <option value="member.remove">Member removed</option>
                  <option value="member.leave">Member left</option>
                  <option value="member.role_change">Role changed</option>
                  <option value="invite.create">Invite created</option>
                  <option value="invite.accept">Invite accepted</option>
                  <option value="team.create">Team created</option>
                  <option value="team.delete">Team deleted</option>
                  <option value="settings.update">Settings updated</option>
                  <option value="billing.seats_updated">Seats updated</option>
                </select>
                <input
                  type="date"
                  value={auditFrom}
                  onChange={(e) => setAuditFrom(e.target.value)}
                  placeholder="From"
                  className="bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-primary"
                />
                <span className="text-white/20 text-xs">→</span>
                <input
                  type="date"
                  value={auditTo}
                  onChange={(e) => setAuditTo(e.target.value)}
                  placeholder="To"
                  className="bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-primary"
                />
              </div>

              {!auditLoaded ? (
                <p className="text-sm text-white/30 italic text-center py-4">Click "Load" to view the activity log.</p>
              ) : auditEvents.length === 0 ? (
                <p className="text-sm text-white/30 italic text-center py-4">No activity found for the selected filters.</p>
              ) : (
                <div className="space-y-0.5 max-h-80 overflow-y-auto">
                  {auditEvents.map((evt) => (
                    <div key={evt.id} className="flex items-start gap-3 py-2 px-3 rounded-lg hover:bg-white/5 transition-colors">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary/60 mt-1.5 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-white">
                          <span className="font-medium text-white/80">{evt.actorName}</span>
                          {" "}
                          <span className="text-primary/80 font-mono">{evt.action}</span>
                          {evt.targetName && (
                            <span className="text-white/50"> → {evt.targetName}</span>
                          )}
                        </p>
                        <p className="text-[10px] text-white/30 mt-0.5">
                          {new Date(evt.createdAt).toLocaleString()}
                          {evt.targetType && <span className="ml-1 text-white/20">({evt.targetType})</span>}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {isAdmin && (
            <div className="glass p-6 rounded-2xl space-y-4 border border-violet-500/20">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-3">
                <Bell className="w-5 h-5 text-primary" /> Alerts &amp; Notifications
              </h2>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-white">Email admins on alert</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    When the alert engine detects a failed-rate spike, storage warning, or usage spike, notify all organization admins by email.
                  </p>
                </div>
                <button
                  onClick={() => handleAlertEmailToggle(!alertEmailOptIn)}
                  disabled={savingAlertEmail}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none disabled:opacity-50 flex-shrink-0 ${alertEmailOptIn ? "bg-primary" : "bg-white/10"}`}
                >
                  {savingAlertEmail ? (
                    <RefreshCw className="w-3.5 h-3.5 text-white absolute left-1/2 -translate-x-1/2 animate-spin" />
                  ) : (
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${alertEmailOptIn ? "translate-x-6" : "translate-x-1"}`} />
                  )}
                </button>
              </div>
              <p className="text-xs text-white/30">
                Alerts can be viewed and resolved on the <a href="/dashboard" className="text-primary underline underline-offset-2">Analytics dashboard</a>.
              </p>
            </div>
          )}

          {seatInfo && isAdmin && (
            <div className="glass p-6 rounded-2xl space-y-4 border border-violet-500/20">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-3">
                <Users className="w-5 h-5 text-primary" /> Seats &amp; Plan
              </h2>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-white font-medium">Current seats</p>
                  <p className="text-xs text-white/40 mt-0.5">Members occupying a seat: <span className="text-white/70 font-semibold">{seatInfo.seatsUsed}</span> of <span className="text-white/70 font-semibold">{seatInfo.seatCount}</span></p>
                </div>
                <div className={`px-3 py-1.5 rounded-lg text-sm font-bold ${seatInfo.seatsUsed >= seatInfo.seatCount ? "bg-rose-500/15 text-rose-400" : "bg-emerald-500/10 text-emerald-400"}`}>
                  {seatInfo.seatsUsed}/{seatInfo.seatCount}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                <p className="text-xs text-white/50 font-medium uppercase tracking-wide">Adjust seat count (admins &amp; owners)</p>
                <p className="text-xs text-white/30">Set the total number of seats your organization can fill. Reducing below current usage is not allowed.</p>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={seatInfo.seatsUsed}
                    placeholder={String(seatInfo.seatCount)}
                    value={seatAdjust}
                    onChange={(e) => setSeatAdjust(e.target.value === "" ? "" : Number(e.target.value))}
                    className="bg-white/5 border-white/10 focus:border-primary text-sm w-28"
                  />
                  <Button
                    size="sm"
                    disabled={seatSaving || seatAdjust === "" || seatAdjust === seatInfo.seatCount}
                    className="bg-primary hover:bg-primary/90 gap-1.5"
                    onClick={async () => {
                      if (seatAdjust === "" || typeof seatAdjust !== "number") return;
                      setSeatSaving(true);
                      try {
                        const r = await fetch(`${BASE_URL}/api/orgs/${orgId}/seats`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ seatCount: seatAdjust }),
                          credentials: "include",
                        });
                        if (!r.ok) {
                          const d = await r.json().catch(() => ({}));
                          throw new Error(d.error ?? "Failed to update seats");
                        }
                        const d = await r.json();
                        setSeatInfo({ seatCount: d.seatCount, seatsUsed: d.seatsUsed });
                        setSeatAdjust("");
                        toast({ title: "Seats updated", description: `Seat count is now ${d.seatCount}.` });
                      } catch (err: any) {
                        toast({ title: "Failed", description: err.message, variant: "destructive" });
                      } finally {
                        setSeatSaving(false);
                      }
                    }}
                  >
                    {seatSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Save"}
                  </Button>
                </div>
                <p className="text-[10px] text-white/20 italic">
                  Seat billing integration coming soon — seat count is adjustable by org owners.
                </p>
              </div>
            </div>
          )}

          {isAdmin && (
            <div className="glass p-6 rounded-2xl space-y-4 border border-rose-500/20">
              <h2 className="text-lg font-bold text-rose-400 border-b border-white/10 pb-3">Danger Zone</h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-white font-medium">Delete Organization</p>
                  <p className="text-xs text-white/40">This permanently deletes all teams and data. Cannot be undone.</p>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteConfirm(true)}
                >
                  Delete
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <AlertDialogContent className="bg-card border-white/10 text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {org.name}?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              This will permanently delete the organization, all its teams, and all associated data. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/5 border-white/10 text-foreground hover:bg-white/10">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteOrg} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete Forever
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
