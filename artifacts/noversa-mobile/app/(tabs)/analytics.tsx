import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  I18nManager,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useGetAccountDashboard,
  useListOrgs,
  useListOrgTeams,
  useGetTeamDashboard,
  useGetOrgDashboard,
  getGetTeamDashboardQueryKey,
  getGetOrgDashboardQueryKey,
  getListOrgTeamsQueryKey,
} from "@workspace/api-client-react";
import type {
  DashboardActivity,
  DashboardToolUsage,
  TeamMemberActivity,
  MonthlyJobCount,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const RTL = I18nManager.isRTL;
const SCREEN_WIDTH = Dimensions.get("window").width;

const TOOL_LABELS: Record<string, string> = {
  compress_pdf: "Compress",
  merge_pdf: "Merge",
  split_pdf: "Split",
  protect_pdf: "Protect",
  unlock_pdf: "Unlock",
  rotate_pdf: "Rotate",
  watermark_pdf: "Watermark",
  number_pages: "Numbering",
  extract_pages: "Extract",
  delete_pages: "Del Pages",
  redact_pdf: "Redact",
  annotate_pdf: "Annotate",
  pdf_to_word: "→ Word",
  pdf_to_jpg: "→ JPG",
  word_to_pdf: "→ PDF",
  images_to_pdf: "Img→PDF",
  remove_bg: "Rm BG",
  ai_ocr: "OCR",
};

const TABS = ["Account", "Team", "Org"] as const;
type TabId = (typeof TABS)[number];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const s = Math.floor(ms / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

function AnimatedBar({ ratio, color, delay }: { ratio: number; color: string; delay: number }) {
  const width = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const t = setTimeout(() => {
      Animated.spring(width, { toValue: ratio, useNativeDriver: false, tension: 60, friction: 8 }).start();
    }, delay);
    return () => clearTimeout(t);
  }, [ratio, delay]);
  return (
    <Animated.View
      style={{
        height: 8,
        borderRadius: 4,
        backgroundColor: color,
        width: width.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
      }}
    />
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
  gradient,
  colors,
}: {
  icon: string;
  label: string;
  value: string;
  sub?: string;
  gradient: readonly [string, string];
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.statIconWrap}>
        <Feather name={icon as never} size={16} color="#fff" />
      </LinearGradient>
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {sub ? <Text style={[styles.statSub, { color: colors.mutedForeground }]}>{sub}</Text> : null}
    </View>
  );
}

function ToolBar({
  item,
  max,
  index,
  colors,
}: {
  item: DashboardToolUsage;
  max: number;
  index: number;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.toolRow, { flexDirection: RTL ? "row-reverse" : "row" }]}>
      <Text style={[styles.toolLabel, { color: colors.foreground }]} numberOfLines={1}>
        {TOOL_LABELS[item.toolId] ?? item.toolId}
      </Text>
      <View style={styles.toolBarTrack}>
        <AnimatedBar ratio={max > 0 ? item.count / max : 0} color={colors.gradientStart} delay={index * 60} />
      </View>
      <Text style={[styles.toolCount, { color: colors.mutedForeground }]}>{item.count}</Text>
    </View>
  );
}

function ActivityRow({ item, colors }: { item: DashboardActivity; colors: ReturnType<typeof useColors> }) {
  const isFile = item.type === "file";
  const statusColor =
    item.status === "completed" ? "#10B981" : item.status === "failed" ? colors.destructive : colors.mutedForeground;
  return (
    <View
      style={[
        styles.activityRow,
        { backgroundColor: colors.card, borderColor: colors.border, flexDirection: RTL ? "row-reverse" : "row" },
      ]}
    >
      <View style={[styles.activityIcon, { backgroundColor: isFile ? colors.gradientStart + "22" : colors.gradientEnd + "22" }]}>
        <Feather name={isFile ? "file-text" : "zap"} size={14} color={isFile ? colors.gradientStart : colors.gradientEnd} />
      </View>
      <View style={[styles.activityBody, { alignItems: RTL ? "flex-end" : "flex-start" }]}>
        <Text style={[styles.activityName, { color: colors.foreground }]} numberOfLines={1}>{item.name}</Text>
        {item.status ? <Text style={[styles.activityStatus, { color: statusColor }]}>{item.status}</Text> : null}
      </View>
      <Text style={[styles.activityTime, { color: colors.mutedForeground }]}>{formatRelative(item.createdAt)}</Text>
    </View>
  );
}

function EmptyDash({ label, colors }: { label: string; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.emptyWrap}>
      <LinearGradient
        colors={[colors.gradientStart + "22", colors.gradientEnd + "22"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.emptyIcon}
      >
        <Feather name="bar-chart-2" size={28} color={colors.gradientStart} />
      </LinearGradient>
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{label}</Text>
    </View>
  );
}

function LoadingView({ colors }: { colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.loadingView}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

function ErrorView({ message, onRetry, colors }: { message: string; onRetry: () => void; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.loadingView}>
      <Feather name="alert-circle" size={28} color={colors.destructive} />
      <Text style={[styles.errorText, { color: colors.foreground }]}>{message}</Text>
      <Pressable onPress={onRetry} style={[styles.retryBtn, { borderColor: colors.border }]}>
        <Text style={[styles.retryText, { color: colors.primary }]}>Retry</Text>
      </Pressable>
    </View>
  );
}

function AccountView({ colors, bottomPad }: { colors: ReturnType<typeof useColors>; bottomPad: number }) {
  const { data, isLoading, isError, refetch } = useGetAccountDashboard();

  if (isLoading) return <LoadingView colors={colors} />;
  if (isError) return <ErrorView message="Could not load account data" onRetry={refetch} colors={colors} />;

  const jobs = data?.jobsByStatus;
  const totalJobs = jobs ? jobs.completed + jobs.failed + jobs.processing + jobs.queued : 0;
  const successRate = totalJobs > 0 ? Math.round((jobs!.completed / totalJobs) * 100) : 0;
  const topTools = (data?.toolUsage ?? []).slice(0, 8);
  const maxToolCount = topTools.reduce((m, t) => Math.max(m, t.count), 0);
  const recentActivity = (data?.recentActivity ?? []).slice(0, 10);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.statsGrid}>
        <StatCard icon="file" label="Files" value={String(data?.fileCount ?? 0)} gradient={[colors.gradientStart, colors.gradientEnd]} colors={colors} />
        <StatCard icon="database" label="Storage" value={formatBytes(data?.storageBytesUsed ?? 0)} gradient={["#3B82F6", "#6366F1"]} colors={colors} />
        <StatCard icon="check-circle" label="Completed" value={String(jobs?.completed ?? 0)} gradient={["#10B981", "#059669"]} colors={colors} />
        <StatCard icon="percent" label="Success rate" value={`${successRate}%`} sub={`${totalJobs} total`} gradient={["#F59E0B", "#D97706"]} colors={colors} />
      </View>

      {jobs && totalJobs > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Jobs by status</Text>
          {([
            { key: "completed", label: "Completed", color: "#10B981" },
            { key: "failed", label: "Failed", color: colors.destructive },
            { key: "processing", label: "Processing", color: "#3B82F6" },
            { key: "queued", label: "Queued", color: "#F59E0B" },
          ] as const).map(({ key, label, color }) => (
            <View key={key} style={[styles.jobRow, { flexDirection: RTL ? "row-reverse" : "row" }]}>
              <View style={[styles.jobDot, { backgroundColor: color }]} />
              <Text style={[styles.jobLabel, { color: colors.foreground }]}>{label}</Text>
              <View style={styles.jobBarTrack}>
                <AnimatedBar ratio={totalJobs > 0 ? jobs[key] / totalJobs : 0} color={color} delay={0} />
              </View>
              <Text style={[styles.jobCount, { color: colors.mutedForeground }]}>{jobs[key]}</Text>
            </View>
          ))}
        </View>
      )}

      {topTools.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Top tools used</Text>
          {topTools.map((t, i) => <ToolBar key={t.toolId} item={t} max={maxToolCount} index={i} colors={colors} />)}
        </View>
      )}

      {recentActivity.length > 0 && (
        <View>
          <Text style={[styles.sectionHeader, { color: colors.foreground }]}>Recent activity</Text>
          {recentActivity.map((a, i) => <ActivityRow key={i} item={a} colors={colors} />)}
        </View>
      )}

      {!data || (topTools.length === 0 && recentActivity.length === 0) ? (
        <EmptyDash label="No activity yet" colors={colors} />
      ) : null}
    </ScrollView>
  );
}

function TeamView({
  colors,
  bottomPad,
  orgId,
  orgName,
}: {
  colors: ReturnType<typeof useColors>;
  bottomPad: number;
  orgId: number | null;
  orgName: string;
}) {
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);

  const { data: teams, isLoading: teamsLoading } = useListOrgTeams(orgId ?? 0, {
    query: {
      enabled: orgId != null,
      queryKey: getListOrgTeamsQueryKey(orgId ?? 0),
    },
  });

  const teamId = selectedTeamId ?? (teams && teams.length > 0 ? teams[0].id : null);

  const { data: dash, isLoading: dashLoading, isError, refetch } = useGetTeamDashboard(teamId ?? 0, {
    query: {
      enabled: teamId != null,
      queryKey: getGetTeamDashboardQueryKey(teamId ?? 0),
    },
  });

  if (orgId == null) return <EmptyDash label="No organization found" colors={colors} />;
  if (teamsLoading) return <LoadingView colors={colors} />;
  if (!teams || teams.length === 0) return <EmptyDash label="No teams in this org" colors={colors} />;
  if (dashLoading) return <LoadingView colors={colors} />;
  if (isError) return <ErrorView message="Could not load team data" onRetry={refetch} colors={colors} />;

  const activity: TeamMemberActivity[] = dash?.memberActivity ?? [];

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
      showsVerticalScrollIndicator={false}
    >
      {teams.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pickerRow}>
          {teams.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => setSelectedTeamId(t.id)}
              style={[
                styles.pickerChip,
                {
                  backgroundColor: (selectedTeamId ?? teams[0].id) === t.id ? colors.primary : colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.pickerChipText, { color: (selectedTeamId ?? teams[0].id) === t.id ? "#fff" : colors.foreground }]}>
                {t.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View style={styles.statsGrid}>
        <StatCard icon="file" label="Files" value={String(dash?.fileCount ?? 0)} gradient={[colors.gradientStart, colors.gradientEnd]} colors={colors} />
        <StatCard icon="database" label="Storage" value={formatBytes(dash?.storageBytesUsed ?? 0)} gradient={["#3B82F6", "#6366F1"]} colors={colors} />
        <StatCard icon="message-circle" label="Convos" value={String(dash?.conversationCount ?? 0)} gradient={["#10B981", "#059669"]} colors={colors} />
        <StatCard icon="users" label="Members" value={String(activity.length)} gradient={["#F59E0B", "#D97706"]} colors={colors} />
      </View>

      {activity.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Member activity</Text>
          {activity.map((m) => (
            <View key={m.userId} style={[styles.memberRow, { flexDirection: RTL ? "row-reverse" : "row" }]}>
              <View style={[styles.memberAvatar, { backgroundColor: colors.gradientStart + "22" }]}>
                <Text style={[styles.memberInitial, { color: colors.gradientStart }]}>{m.name[0].toUpperCase()}</Text>
              </View>
              <View style={[styles.memberBody, { alignItems: RTL ? "flex-end" : "flex-start" }]}>
                <Text style={[styles.memberName, { color: colors.foreground }]}>{m.name}</Text>
                {m.lastActive ? (
                  <Text style={[styles.memberSub, { color: colors.mutedForeground }]}>
                    Last active {formatRelative(m.lastActive)}
                  </Text>
                ) : null}
              </View>
              <View style={[styles.memberBadge, { backgroundColor: colors.primary + "22" }]}>
                <Text style={[styles.memberBadgeText, { color: colors.primary }]}>{m.jobCount}</Text>
                <Text style={[styles.memberBadgeLabel, { color: colors.mutedForeground }]}>jobs</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {!dash ? <EmptyDash label="No team data yet" colors={colors} /> : null}
    </ScrollView>
  );
}

function OrgView({
  colors,
  bottomPad,
  orgId,
}: {
  colors: ReturnType<typeof useColors>;
  bottomPad: number;
  orgId: number | null;
}) {
  const { data: dash, isLoading, isError, refetch } = useGetOrgDashboard(orgId ?? 0, {
    query: {
      enabled: orgId != null,
      queryKey: getGetOrgDashboardQueryKey(orgId ?? 0),
    },
  });

  if (orgId == null) return <EmptyDash label="No organization found" colors={colors} />;
  if (isLoading) return <LoadingView colors={colors} />;
  if (isError) return <ErrorView message="Could not load org data" onRetry={refetch} colors={colors} />;

  const topTools = (dash?.topTools ?? []).slice(0, 8);
  const maxToolCount = topTools.reduce((m, t) => Math.max(m, t.count), 0);
  const monthly: MonthlyJobCount[] = (dash?.monthlyJobs ?? []).slice(-6);
  const maxMonthly = monthly.reduce((m, j) => Math.max(m, j.count), 0);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.statsGrid}>
        <StatCard icon="file" label="Files" value={String(dash?.fileCount ?? 0)} gradient={[colors.gradientStart, colors.gradientEnd]} colors={colors} />
        <StatCard icon="database" label="Storage" value={formatBytes(dash?.storageBytesUsed ?? 0)} gradient={["#3B82F6", "#6366F1"]} colors={colors} />
        <StatCard icon="users" label="Members" value={String(dash?.memberCount ?? 0)} gradient={["#10B981", "#059669"]} colors={colors} />
        <StatCard icon="layers" label="Months" value={String(monthly.length)} sub="job trend" gradient={["#F59E0B", "#D97706"]} colors={colors} />
      </View>

      {monthly.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Monthly jobs (last {monthly.length}mo)</Text>
          {monthly.map((m, i) => (
            <View key={m.month} style={[styles.jobRow, { flexDirection: RTL ? "row-reverse" : "row" }]}>
              <Text style={[styles.monthLabel, { color: colors.foreground }]}>{m.month.slice(0, 7)}</Text>
              <View style={styles.jobBarTrack}>
                <AnimatedBar ratio={maxMonthly > 0 ? m.count / maxMonthly : 0} color={colors.gradientStart} delay={i * 60} />
              </View>
              <Text style={[styles.jobCount, { color: colors.mutedForeground }]}>{m.count}</Text>
            </View>
          ))}
        </View>
      )}

      {topTools.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Top tools (org-wide)</Text>
          {topTools.map((t, i) => <ToolBar key={t.toolId} item={t} max={maxToolCount} index={i} colors={colors} />)}
        </View>
      )}

      {!dash ? <EmptyDash label="No org data yet" colors={colors} /> : null}
    </ScrollView>
  );
}

export default function AnalyticsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 + 50 : insets.bottom + 50;

  const [activeTab, setActiveTab] = useState<number>(0);
  const scrollRef = useRef<ScrollView>(null);
  const tabIndicator = useRef(new Animated.Value(0)).current;

  const { data: orgs } = useListOrgs();
  const firstOrg = orgs && orgs.length > 0 ? orgs[0] : null;

  const goToTab = useCallback((index: number) => {
    setActiveTab(index);
    scrollRef.current?.scrollTo({ x: index * SCREEN_WIDTH, animated: true });
    Animated.spring(tabIndicator, {
      toValue: index,
      useNativeDriver: true,
      tension: 90,
      friction: 10,
    }).start();
  }, [tabIndicator]);

  const handleScroll = useCallback((e: { nativeEvent: { contentOffset: { x: number } } }) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    if (idx !== activeTab) {
      setActiveTab(idx);
      Animated.spring(tabIndicator, {
        toValue: idx,
        useNativeDriver: true,
        tension: 90,
        friction: 10,
      }).start();
    }
  }, [activeTab, tabIndicator]);

  const tabW = (SCREEN_WIDTH - 32) / 3;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Analytics</Text>
        {firstOrg ? (
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]} numberOfLines={1}>
            {firstOrg.name}
          </Text>
        ) : null}
      </View>

      <View style={[styles.tabBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Animated.View
          style={[
            styles.tabIndicator,
            {
              backgroundColor: colors.primary,
              width: tabW - 8,
              transform: [
                {
                  translateX: tabIndicator.interpolate({
                    inputRange: [0, 1, 2],
                    outputRange: [4, tabW + 4, tabW * 2 + 4],
                  }),
                },
              ],
            },
          ]}
        />
        {TABS.map((tab, i) => (
          <Pressable key={tab} onPress={() => goToTab(i)} style={[styles.tabBtn, { width: tabW }]}>
            <Text
              style={[
                styles.tabBtnText,
                { color: activeTab === i ? "#fff" : colors.mutedForeground, zIndex: 1 },
              ]}
            >
              {tab}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        style={{ flex: 1 }}
        scrollEnabled={true}
      >
        <View style={{ width: SCREEN_WIDTH }}>
          <AccountView colors={colors} bottomPad={bottomPad} />
        </View>
        <View style={{ width: SCREEN_WIDTH }}>
          <TeamView colors={colors} bottomPad={bottomPad} orgId={firstOrg?.id ?? null} orgName={firstOrg?.name ?? ""} />
        </View>
        <View style={{ width: SCREEN_WIDTH }}>
          <OrgView colors={colors} bottomPad={bottomPad} orgId={firstOrg?.id ?? null} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 13, fontFamily: "Inter_400Regular" },
  tabBar: {
    marginHorizontal: 16,
    marginVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    height: 40,
    position: "relative",
    overflow: "hidden",
  },
  tabIndicator: {
    position: "absolute",
    height: 32,
    borderRadius: 8,
    top: 4,
  },
  tabBtn: {
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  tabBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  content: { padding: 16, gap: 16 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  statCard: {
    flex: 1,
    minWidth: "44%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 8,
    alignItems: RTL ? "flex-end" : "flex-start",
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { fontSize: 22, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  statSub: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: -4 },
  section: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 12 },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  sectionHeader: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 8, marginTop: 4, paddingHorizontal: 2 },
  jobRow: { alignItems: "center", gap: 8 },
  jobDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  jobLabel: { fontSize: 13, fontFamily: "Inter_400Regular", width: 82 },
  jobBarTrack: { flex: 1 },
  jobCount: { fontSize: 13, fontFamily: "Inter_500Medium", width: 28, textAlign: "right" },
  monthLabel: { fontSize: 12, fontFamily: "Inter_400Regular", width: 72 },
  toolRow: { alignItems: "center", gap: 8 },
  toolLabel: { fontSize: 12, fontFamily: "Inter_400Regular", width: 72 },
  toolBarTrack: { flex: 1 },
  toolCount: { fontSize: 12, fontFamily: "Inter_500Medium", width: 28, textAlign: "right" },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
  },
  activityIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  activityBody: { flex: 1, gap: 2 },
  activityName: { fontSize: 13, fontFamily: "Inter_500Medium" },
  activityStatus: { fontSize: 11, fontFamily: "Inter_400Regular", textTransform: "capitalize" },
  activityTime: { fontSize: 11, fontFamily: "Inter_400Regular", flexShrink: 0 },
  memberRow: { alignItems: "center", gap: 10 },
  memberAvatar: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  memberInitial: { fontSize: 16, fontFamily: "Inter_700Bold" },
  memberBody: { flex: 1, gap: 2 },
  memberName: { fontSize: 14, fontFamily: "Inter_500Medium" },
  memberSub: { fontSize: 11, fontFamily: "Inter_400Regular" },
  memberBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, alignItems: "center" },
  memberBadgeText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  memberBadgeLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },
  pickerRow: { gap: 8, paddingBottom: 4 },
  pickerChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  pickerChipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  emptyWrap: { alignItems: "center", paddingTop: 32, gap: 12 },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  loadingView: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 32 },
  errorText: { fontSize: 16, fontFamily: "Inter_500Medium", textAlign: "center" },
  retryBtn: { paddingHorizontal: 20, paddingVertical: 9, borderRadius: 20, borderWidth: 1 },
  retryText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
