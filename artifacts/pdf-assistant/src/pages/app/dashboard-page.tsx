import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import {
  useGetAccountDashboard,
  getGetAccountDashboardQueryKey,
  useGetTeamDashboard,
  getGetTeamDashboardQueryKey,
  useGetOrgDashboard,
  getGetOrgDashboardQueryKey,
  useListOrgs,
  useListMyOrgTeams,
  getListMyOrgTeamsQueryKey,
} from "@workspace/api-client-react";
import { useOrgContext } from "@/contexts/org-context";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import {
  Files,
  HardDrive,
  Zap,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Users,
  MessageSquare,
  TrendingUp,
  Activity,
  Building2,
  Sparkles,
  Download,
  ChevronDown,
  Bell,
  AlertTriangle,
  CheckCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { format, parseISO } from "date-fns";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");
const STORAGE_LIMIT = 5 * 1024 * 1024 * 1024;
const TOOL_LABELS: Record<string, string> = {
  compress_pdf: "Compress",
  protect_pdf: "Protect",
  unlock_pdf: "Unlock",
  rotate_pdf: "Rotate",
  merge_pdf: "Merge",
  split_pdf: "Split",
  extract_pages: "Extract",
  delete_pages: "Delete Pages",
  watermark_pdf: "Watermark",
  number_pages: "Page Nos.",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color = "text-primary",
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="glass-card rounded-2xl p-5 flex items-start gap-4">
      <div className={`mt-0.5 p-2.5 rounded-xl bg-white/5 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-foreground leading-tight">{value}</p>
        <p className="text-sm text-muted-foreground mt-0.5">{label}</p>
        {sub && <p className="text-xs text-white/30 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function StorageBar({ bytes }: { bytes: number }) {
  const pct = Math.min((bytes / STORAGE_LIMIT) * 100, 100);
  const color = pct >= 95 ? "bg-destructive" : pct >= 80 ? "bg-amber-500" : "bg-primary";
  const textColor = pct >= 95 ? "text-destructive" : pct >= 80 ? "text-amber-400" : "text-primary";
  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">Storage Used</span>
        </div>
        <span className={`text-sm font-semibold ${textColor}`}>
          {formatBytes(bytes)} / {formatBytes(STORAGE_LIMIT)}
        </span>
      </div>
      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
        <div
          className={`h-full ${color} rounded-full transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[11px] text-white/30 mt-2">{pct.toFixed(1)}% of 5 GB soft limit used</p>
    </div>
  );
}

const chartTooltipStyle = {
  contentStyle: {
    background: "rgba(15,15,20,0.95)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: "10px",
    color: "#e2e8f0",
    fontSize: 12,
  },
  labelStyle: { color: "#94a3b8" },
};

function AiInsightsCard({ data }: { data: { jobsByStatus: { completed: number; failed: number; processing: number; queued: number }; toolUsage: Array<{ toolId: string; count: number }>; fileCount: number } }) {
  const total = data.jobsByStatus.completed + data.jobsByStatus.failed + data.jobsByStatus.processing + data.jobsByStatus.queued;
  const topTool = data.toolUsage.length > 0
    ? (TOOL_LABELS[data.toolUsage[0].toolId] ?? data.toolUsage[0].toolId)
    : null;
  const successRate = total > 0 ? Math.round((data.jobsByStatus.completed / total) * 100) : 100;

  let insight = "";
  if (total === 0) {
    insight = "No jobs run yet — start by uploading a file and asking the AI to process it!";
  } else if (topTool) {
    insight = `You've run ${total} job${total !== 1 ? "s" : ""} with a ${successRate}% success rate. Your most-used tool is "${topTool}" — you're becoming a power user!`;
  } else {
    insight = `You've processed ${total} job${total !== 1 ? "s" : ""} so far. Keep going — the more you use it, the smarter your workflow becomes.`;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative overflow-hidden rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-500/10 via-indigo-500/8 to-transparent p-5"
    >
      <div className="absolute top-0 right-0 w-40 h-40 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
      <div className="relative flex items-start gap-3">
        <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/30">
          <Sparkles className="w-[18px] h-[18px] text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-violet-300 uppercase tracking-widest mb-1">AI Insights</p>
          <p className="text-sm text-white/80 leading-relaxed">{insight}</p>
          {total > 0 && (
            <div className="flex items-center gap-4 mt-3">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-xs text-white/50">{data.jobsByStatus.completed} completed</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-primary" />
                <span className="text-xs text-white/50">{data.fileCount} files stored</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function ExportMenu({
  scope,
  teamId,
  orgId,
  from,
  to,
}: {
  scope: "account" | "team" | "org";
  teamId?: number;
  orgId?: number;
  from?: string;
  to?: string;
}) {
  const [open, setOpen] = useState(false);

  const getUrl = (format: "csv" | "pdf") => {
    const params = new URLSearchParams({ format, scope });
    if (teamId) params.set("teamId", String(teamId));
    if (orgId) params.set("orgId", String(orgId));
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    return `${BASE_URL}/api/dashboard/export?${params.toString()}`;
  };

  const handleExport = (format: "csv" | "pdf") => {
    const a = document.createElement("a");
    a.href = getUrl(format);
    a.download = "";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setOpen(false);
  };

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen((p) => !p)}
        className="text-muted-foreground hover:text-foreground gap-1.5"
      >
        <Download className="w-3.5 h-3.5" />
        Export
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </Button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -4 }}
              transition={{ duration: 0.12 }}
              className="absolute right-0 top-full mt-1 z-20 w-44 rounded-xl border border-white/10 bg-[#0f0f14] shadow-xl overflow-hidden"
            >
              <button
                onClick={() => handleExport("csv")}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left text-foreground hover:bg-white/5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                Download CSV
              </button>
              <button
                onClick={() => handleExport("pdf")}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left text-foreground hover:bg-white/5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-rose-400" />
                Download PDF
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function AlertsPanel({ orgId }: { orgId: number }) {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${BASE_URL}/api/orgs/${orgId}/alerts?resolved=false`, { credentials: "include" });
      if (r.ok) setAlerts(await r.json());
    } catch {}
    setLoading(false);
  };

  useEffect(() => { void load(); }, [orgId]);

  const handleResolve = async (alertId: number) => {
    setResolving(alertId);
    try {
      await fetch(`${BASE_URL}/api/orgs/${orgId}/alerts/${alertId}/resolve`, {
        method: "POST",
        credentials: "include",
      });
      setAlerts((prev) => prev.filter((a) => a.id !== alertId));
    } catch {}
    setResolving(null);
  };

  if (loading) return <div className="h-16 rounded-2xl bg-white/5 animate-pulse" />;
  if (alerts.length === 0) return null;

  return (
    <div className="glass-card rounded-2xl overflow-hidden border border-amber-500/20">
      <div className="flex items-center gap-2.5 px-5 py-3.5 bg-amber-500/5 border-b border-amber-500/10">
        <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
        <span className="text-sm font-semibold text-amber-300">
          {alerts.length} Active Alert{alerts.length !== 1 ? "s" : ""}
        </span>
      </div>
      <div className="divide-y divide-white/5">
        {alerts.map((a) => (
          <div key={a.id} className="flex items-start gap-3 px-5 py-3.5">
            <div className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${a.severity === "critical" ? "bg-rose-400" : "bg-amber-400"}`} />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-foreground leading-snug">{a.message}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {new Date(a.createdAt).toLocaleString()} · <span className={a.severity === "critical" ? "text-rose-400" : "text-amber-400"}>{a.severity}</span>
              </p>
            </div>
            <button
              onClick={() => handleResolve(a.id)}
              disabled={resolving === a.id}
              className="flex-shrink-0 p-1.5 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-emerald-400 transition-colors disabled:opacity-40"
              title="Resolve alert"
            >
              {resolving === a.id ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCheck className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function AccountTab() {
  const { data, isLoading, refetch, isFetching } = useGetAccountDashboard({
    query: { queryKey: getGetAccountDashboardQueryKey(), refetchInterval: 60_000 },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-white/5 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/5" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const totalJobs =
    data.jobsByStatus.completed + data.jobsByStatus.failed + data.jobsByStatus.processing + data.jobsByStatus.queued;

  const toolChartData = data.toolUsage.map((t) => ({
    name: TOOL_LABELS[t.toolId] ?? t.toolId,
    count: t.count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">My Account</h2>
        <div className="flex items-center gap-2">
          <ExportMenu scope="account" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="text-muted-foreground hover:text-foreground gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <AiInsightsCard data={data} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Files} label="Total Files" value={data.fileCount} color="text-sky-400" />
        <StatCard icon={Zap} label="Jobs Run" value={totalJobs} color="text-violet-400" />
        <StatCard
          icon={CheckCircle2}
          label="Completed"
          value={data.jobsByStatus.completed}
          color="text-emerald-400"
        />
        <StatCard
          icon={XCircle}
          label="Failed"
          value={data.jobsByStatus.failed}
          color="text-destructive"
        />
      </div>

      <StorageBar bytes={data.storageBytesUsed} />

      {toolChartData.length > 0 && (
        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Top Tools Used</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={toolChartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip {...chartTooltipStyle} />
              <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {data.recentActivity.length > 0 && (
        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Recent Activity</h3>
          <div className="space-y-2">
            {data.recentActivity.map((a, i) => (
              <div key={i} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
                <div className="p-1.5 rounded-lg bg-white/5 flex-shrink-0">
                  {a.type === "file" ? (
                    <Files className="w-3.5 h-3.5 text-sky-400" />
                  ) : (
                    <Zap className="w-3.5 h-3.5 text-violet-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-foreground truncate">{TOOL_LABELS[a.name] ?? a.name}</p>
                  {a.status && (
                    <p className="text-[10px] text-muted-foreground capitalize">{a.status}</p>
                  )}
                </div>
                <p className="text-[10px] text-white/30 flex-shrink-0 whitespace-nowrap">
                  {format(parseISO(a.createdAt), "MMM d, HH:mm")}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TeamTab({ teamId }: { teamId: number }) {
  const { data, isLoading, refetch, isFetching } = useGetTeamDashboard(teamId, {
    query: { queryKey: getGetTeamDashboardQueryKey(teamId), refetchInterval: 60_000 },
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-pulse">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/5" />
        ))}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Team Overview</h2>
        <div className="flex items-center gap-2">
          <ExportMenu scope="team" teamId={teamId} />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="text-muted-foreground hover:text-foreground gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={Files} label="Team Files" value={data.fileCount} color="text-sky-400" />
        <StatCard
          icon={HardDrive}
          label="Storage Used"
          value={formatBytes(data.storageBytesUsed)}
          color="text-amber-400"
        />
        <StatCard
          icon={MessageSquare}
          label="Shared Chats"
          value={data.conversationCount}
          color="text-indigo-400"
        />
      </div>

      {data.memberActivity.length > 0 && (
        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Member Activity</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-white/5">
                  <th className="pb-3 font-medium">Member</th>
                  <th className="pb-3 font-medium text-center">Jobs Run</th>
                  <th className="pb-3 font-medium text-right">Last Active</th>
                </tr>
              </thead>
              <tbody>
                {data.memberActivity
                  .sort((a, b) => b.jobCount - a.jobCount)
                  .map((m) => (
                    <tr key={m.userId} className="border-b border-white/5 last:border-0">
                      <td className="py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-accent/50 to-primary/50 flex items-center justify-center text-xs font-semibold text-white flex-shrink-0">
                            {m.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-foreground truncate">{m.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 text-center">
                        <span className="inline-flex items-center justify-center w-8 h-6 rounded-md bg-primary/10 text-primary text-xs font-semibold">
                          {m.jobCount}
                        </span>
                      </td>
                      <td className="py-2.5 text-right text-xs text-muted-foreground">
                        {m.lastActive
                          ? format(parseISO(m.lastActive), "MMM d, HH:mm")
                          : "—"}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function OrgTab({ orgId }: { orgId: number }) {
  const { data, isLoading, refetch, isFetching } = useGetOrgDashboard(orgId, {
    query: { queryKey: getGetOrgDashboardQueryKey(orgId), refetchInterval: 60_000 },
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-pulse">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/5" />
        ))}
      </div>
    );
  }

  if (!data) return null;

  const monthChartData = data.monthlyJobs.map((m) => ({
    month: format(parseISO(`${m.month}-01`), "MMM yy"),
    count: m.count,
  }));

  const toolChartData = data.topTools.map((t) => ({
    name: TOOL_LABELS[t.toolId] ?? t.toolId,
    count: t.count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Organization Overview</h2>
        <div className="flex items-center gap-2">
          <ExportMenu scope="org" orgId={orgId} />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="text-muted-foreground hover:text-foreground gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <AlertsPanel orgId={orgId} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={Files} label="Team Files" value={data.fileCount} color="text-sky-400" />
        <StatCard
          icon={HardDrive}
          label="Team Storage"
          value={formatBytes(data.storageBytesUsed)}
          color="text-amber-400"
        />
        <StatCard
          icon={Users}
          label="Members"
          value={data.memberCount}
          color="text-emerald-400"
        />
      </div>

      {monthChartData.length > 0 && (
        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Monthly Jobs (12 months)</h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={monthChartData} margin={{ top: 0, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="month" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip {...chartTooltipStyle} />
              <Line
                type="monotone"
                dataKey="count"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                dot={{ fill: "hsl(var(--primary))", r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {toolChartData.length > 0 && (
        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Top Tools Across Org</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={toolChartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip {...chartTooltipStyle} />
              <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

type TabKey = "account" | "team" | "org";

export default function DashboardPage() {
  const { activeOrgId, activeTeamId } = useOrgContext();
  const { data: orgs = [] } = useListOrgs();

  const resolvedOrgId = activeOrgId ?? (orgs.length > 0 ? orgs[0].id : null);

  const myOrgId = resolvedOrgId ?? 0;
  const { data: myTeams = [] } = useListMyOrgTeams(myOrgId, {
    query: { queryKey: getListMyOrgTeamsQueryKey(myOrgId), enabled: resolvedOrgId !== null },
  });

  const resolvedTeamId =
    (activeTeamId && myTeams.some((t) => t.id === activeTeamId) ? activeTeamId : null) ??
    (myTeams.length > 0 ? myTeams[0].id : null);

  const resolvedOrg = orgs.find((o) => o.id === resolvedOrgId) ?? null;
  const resolvedTeam = myTeams.find((t) => t.id === resolvedTeamId) ?? null;

  const tabs: { key: TabKey; label: string; icon: React.ElementType; available: boolean }[] = [
    { key: "account", label: "My Account", icon: Activity, available: true },
    { key: "team", label: "Team", icon: Users, available: myTeams.length > 0 },
    { key: "org", label: "Organization", icon: Building2, available: orgs.length > 0 },
  ];

  const availableTabs = tabs.filter((t) => t.available);
  const [activeTab, setActiveTab] = useState<TabKey>("account");
  const [alertCount, setAlertCount] = useState(0);

  // Fetch unread alert count for dot indicator
  useEffect(() => {
    const fetchAlertCount = async () => {
      try {
        const r = await fetch(`${BASE_URL}/api/alerts/unread-count`, { credentials: "include" });
        if (r.ok) {
          const data = await r.json();
          setAlertCount(data.count ?? 0);
        }
      } catch {}
    };
    void fetchAlertCount();
    const interval = setInterval(fetchAlertCount, 60_000);
    return () => clearInterval(interval);
  }, []);

  const effectiveTab = availableTabs.some((t) => t.key === activeTab) ? activeTab : "account";

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto">
        <div className="max-w-5xl mx-auto px-6 py-8">
          <div className="mb-8 flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-2">Analytics</h1>
              <p className="text-muted-foreground">Usage insights across your account, teams, and organization.</p>
            </div>
            {alertCount > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-medium">
                <Bell className="w-3.5 h-3.5" />
                {alertCount} alert{alertCount !== 1 ? "s" : ""} need attention
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-white/5 rounded-xl mb-8 w-fit">
            {availableTabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`relative flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  effectiveTab === tab.key
                    ? "bg-primary/20 text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
                {tab.key === "org" && alertCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400" />
                )}
              </button>
            ))}
          </div>

          {effectiveTab === "account" && <AccountTab />}
          {effectiveTab === "team" && resolvedTeamId && <TeamTab teamId={resolvedTeamId} />}
          {effectiveTab === "org" && resolvedOrgId && <OrgTab orgId={resolvedOrgId} />}
        </div>
      </div>
    </AppLayout>
  );
}
