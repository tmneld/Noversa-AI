import React, { useState } from "react";
import { useParams, useLocation } from "wouter";
import { AppLayout } from "@/components/layout/app-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetOrgTeam,
  useGetOrg,
  useUpdateOrgTeam,
  useDeleteOrgTeam,
  useListOrgTeamMembers,
  useListOrgMembers,
  useAddOrgTeamMember,
  useRemoveOrgTeamMember,
  useListOrgTeamLinkInvites,
  useDeleteOrgTeamLinkInvite,
  useGetMe,
} from "@workspace/api-client-react";
import { Users, Crown, Shield, Trash2, UserPlus, ChevronLeft, Link2, Copy, Check, Loader2, AlertTriangle, RefreshCw } from "lucide-react";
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

function roleBadge(role: string) {
  const colors: Record<string, string> = {
    lead: "bg-amber-500/10 text-amber-300 border-amber-500/20",
    member: "bg-white/5 text-white/40 border-white/10",
  };
  const icons: Record<string, React.ReactNode> = {
    lead: <Crown className="w-3 h-3" />,
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${colors[role] ?? colors.member}`}>
      {icons[role]}{role}
    </span>
  );
}

export default function TeamSettingsPage() {
  const params = useParams<{ orgId: string; teamId: string }>();
  const orgId = parseInt(params.orgId, 10);
  const teamId = parseInt(params.teamId, 10);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: me } = useGetMe();
  const { data: org } = useGetOrg(orgId);
  const { data: team, isLoading } = useGetOrgTeam(orgId, teamId);
  const { data: teamMembers = [] } = useListOrgTeamMembers(orgId, teamId);
  const { data: orgMembers = [] } = useListOrgMembers(orgId);

  const updateTeam = useUpdateOrgTeam();
  const deleteTeam = useDeleteOrgTeam();
  const addMember = useAddOrgTeamMember();
  const removeMember = useRemoveOrgTeamMember();
  const deleteLinkInvite = useDeleteOrgTeamLinkInvite();

  const { data: linkInvites = [] } = useListOrgTeamLinkInvites(orgId, teamId);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nameInit, setNameInit] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [generatingTeamLink, setGeneratingTeamLink] = useState(false);
  const [teamInviteLink, setTeamInviteLink] = useState<string | null>(null);
  const [copiedTeamLink, setCopiedTeamLink] = useState(false);
  const [copiedLinkId, setCopiedLinkId] = useState<number | null>(null);

  React.useEffect(() => {
    if (team && !nameInit) {
      setName(team.name);
      setDescription(team.description ?? "");
      setNameInit(true);
    }
  }, [team, nameInit]);

  const teamMemberIds = new Set(teamMembers.map((m) => m.userId));
  const nonMembers = orgMembers.filter((m) => !teamMemberIds.has(m.userId));

  const isOrgAdmin = ["owner", "admin"].includes(org?.role ?? "");

  const handleUpdateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateTeam.mutateAsync({ id: orgId, teamId, data: { name, description: description || undefined } });
      queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/teams/${teamId}`] });
      toast({ title: "Team updated" });
    } catch (err: any) {
      toast({ title: "Failed to update", description: err.message, variant: "destructive" });
    }
  };

  const handleDeleteTeam = async () => {
    try {
      await deleteTeam.mutateAsync({ id: orgId, teamId });
      queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/teams`] });
      toast({ title: "Team deleted" });
      navigate(`/org/${orgId}/settings`);
    } catch (err: any) {
      toast({ title: "Failed to delete", description: err.message, variant: "destructive" });
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    try {
      await addMember.mutateAsync({ id: orgId, teamId, data: { userId: parseInt(selectedUserId, 10) } });
      queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/teams/${teamId}/members`] });
      setSelectedUserId("");
      toast({ title: "Member added" });
    } catch (err: any) {
      toast({ title: "Failed to add member", description: err.message, variant: "destructive" });
    }
  };

  if (isLoading) return <AppLayout><div className="flex items-center justify-center h-full text-white/40">Loading…</div></AppLayout>;
  if (!team) return <AppLayout><div className="flex items-center justify-center h-full text-white/40">Team not found.</div></AppLayout>;

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto p-6 md:p-10">
        <div className="max-w-2xl mx-auto space-y-8 pb-20">
          <div className="space-y-2">
            <button
              onClick={() => navigate(`/org/${orgId}/settings`)}
              className="flex items-center gap-1 text-sm text-white/40 hover:text-white/70 transition-colors mb-2"
            >
              <ChevronLeft className="w-4 h-4" /> Back to {org?.name}
            </button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-display font-bold text-white">{team.name}</h1>
                <p className="text-muted-foreground text-sm">Team Settings</p>
              </div>
            </div>
          </div>

          {isOrgAdmin && (
            <div className="glass p-6 rounded-2xl space-y-4">
              <h2 className="text-base font-bold text-white border-b border-white/10 pb-3">General</h2>
              <form onSubmit={handleUpdateTeam} className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-muted-foreground">Team Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} className="bg-white/5 border-white/10 focus:border-primary" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-muted-foreground">Description</Label>
                  <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" className="bg-white/5 border-white/10 focus:border-primary" />
                </div>
                <Button type="submit" disabled={updateTeam.isPending} className="bg-primary hover:bg-primary/90">
                  {updateTeam.isPending ? "Saving…" : "Save Changes"}
                </Button>
              </form>
            </div>
          )}

          <div className="glass p-6 rounded-2xl space-y-4">
            <h2 className="text-base font-bold text-white border-b border-white/10 pb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" /> Team Members ({teamMembers.length})
            </h2>
            <div className="space-y-2">
              {teamMembers.map((m: any) => (
                <div key={m.id} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary/40 to-accent/40 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                    {m.name?.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white truncate">{m.name}</p>
                    <p className="text-[11px] text-white/40 truncate">{m.email}</p>
                  </div>
                  {roleBadge(m.role)}
                  {isOrgAdmin && (
                    <button
                      onClick={() => removeMember.mutate({ id: orgId, teamId, userId: m.userId }, {
                        onSuccess: () => queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/teams/${teamId}/members`] }),
                      })}
                      className="p-1 rounded hover:bg-white/10 text-white/30 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {teamMembers.length === 0 && <p className="text-sm text-white/30 italic">No members yet.</p>}
            </div>

            {isOrgAdmin && nonMembers.length > 0 && (
              <form onSubmit={handleAddMember} className="flex gap-2 pt-2 border-t border-white/10">
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="flex-1 bg-white/5 border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
                >
                  <option value="">Select org member…</option>
                  {nonMembers.map((m: any) => (
                    <option key={m.userId} value={m.userId}>{m.name} ({m.email})</option>
                  ))}
                </select>
                <Button type="submit" disabled={addMember.isPending || !selectedUserId} className="bg-primary hover:bg-primary/90 gap-1.5">
                  <UserPlus className="w-4 h-4" /> Add
                </Button>
              </form>
            )}
            {isOrgAdmin && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <p className="text-xs text-white/40 font-medium">Team invite link — anyone with the link joins this team</p>
                {teamInviteLink ? (
                  <div className="flex gap-2">
                    <input
                      readOnly
                      value={teamInviteLink}
                      className="flex-1 bg-white/5 border border-white/10 rounded-md px-3 py-2 text-xs text-white/70 outline-none"
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      className="shrink-0 gap-1.5 hover:bg-white/10"
                      onClick={async () => {
                        await navigator.clipboard.writeText(teamInviteLink);
                        setCopiedTeamLink(true);
                        setTimeout(() => setCopiedTeamLink(false), 2000);
                      }}
                    >
                      {copiedTeamLink ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="gap-1.5 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white"
                    disabled={generatingTeamLink}
                    onClick={async () => {
                      setGeneratingTeamLink(true);
                      try {
                        const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");
                        const res = await fetch(`${BASE_URL}/api/orgs/${orgId}/teams/${teamId}/invite-link`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          credentials: "include",
                          body: JSON.stringify({}),
                        });
                        if (!res.ok) throw new Error(await res.text());
                        const data = await res.json();
                        setTeamInviteLink(data.inviteUrl);
                        await navigator.clipboard.writeText(data.inviteUrl);
                        setCopiedTeamLink(true);
                        queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/teams/${teamId}/link-invites`] });
                        toast({ title: "Team invite link copied!", description: "Anyone with this link can join the team." });
                        setTimeout(() => setCopiedTeamLink(false), 2000);
                      } catch (err: any) {
                        toast({ title: "Failed to generate link", description: err.message, variant: "destructive" });
                      } finally {
                        setGeneratingTeamLink(false);
                      }
                    }}
                  >
                    {generatingTeamLink ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                    Generate team invite link
                  </Button>
                )}
              </div>
            )}
          </div>

          {isOrgAdmin && linkInvites.length > 0 && (
            <div className="glass p-6 rounded-2xl space-y-3">
              <h2 className="text-base font-bold text-white border-b border-white/10 pb-3 flex items-center gap-2">
                <Link2 className="w-4 h-4 text-primary" /> Active Link Invites ({linkInvites.length})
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
                          setCopiedLinkId(inv.id);
                          setTimeout(() => setCopiedLinkId(null), 2000);
                        }}
                        className="p-1.5 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors"
                        title="Copy link"
                      >
                        {copiedLinkId === inv.id ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    {isExpired && (
                      <button
                        onClick={async () => {
                          try {
                            const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");
                            const res = await fetch(`${BASE_URL}/api/orgs/${orgId}/teams/${teamId}/invite-link`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              credentials: "include",
                              body: JSON.stringify({}),
                            });
                            if (!res.ok) throw new Error(await res.text());
                            const data = await res.json();
                            await navigator.clipboard.writeText(data.inviteUrl);
                            queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/teams/${teamId}/link-invites`] });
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
                      onClick={() => {
                        deleteLinkInvite.mutate({ id: orgId, teamId, inviteId: inv.id }, {
                          onSuccess: () => {
                            queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/teams/${teamId}/link-invites`] });
                            toast({ title: "Invite link revoked" });
                          },
                          onError: (err: any) => toast({ title: "Failed to revoke", description: err.message, variant: "destructive" }),
                        });
                      }}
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

          {me && teamMembers.some((m: any) => m.userId === me.id) && (
            <div className="glass p-6 rounded-2xl space-y-4 border border-amber-500/20">
              <h2 className="text-base font-bold text-amber-400 border-b border-white/10 pb-3">Leave Team</h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-white font-medium">Leave {team.name}</p>
                  <p className="text-xs text-white/40">You will be removed from this team.</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                  onClick={async () => {
                    try {
                      await removeMember.mutateAsync({ id: orgId, teamId, userId: me.id });
                      queryClient.invalidateQueries({ queryKey: [`/api/orgs/${orgId}/teams/${teamId}/members`] });
                      toast({ title: "You left the team" });
                      navigate(`/org/${orgId}/settings`);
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

          {isOrgAdmin && (
            <div className="glass p-6 rounded-2xl border border-rose-500/20 space-y-4">
              <h2 className="text-base font-bold text-rose-400 border-b border-white/10 pb-3">Danger Zone</h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-white font-medium">Delete Team</p>
                  <p className="text-xs text-white/40">Remove this team permanently.</p>
                </div>
                <Button variant="destructive" size="sm" onClick={() => setDeleteConfirm(true)}>Delete</Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <AlertDialogContent className="bg-card border-white/10 text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {team.name}?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              This will permanently delete the team and all its memberships.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/5 border-white/10 text-foreground hover:bg-white/10">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteTeam} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
