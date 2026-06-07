import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { ComponentProps } from "react";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useChangePassword, useListFiles, useListJobs } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/contexts/AuthContext";
import { InputModal } from "@/components/InputModal";
import { ShimmerBox } from "@/components/ShimmerBox";

type FeatherName = ComponentProps<typeof Feather>["name"];

function getErrorMessage(error: unknown, fallback = "An error occurred"): string {
  if (error && typeof error === "object") {
    const e = error as Record<string, unknown>;
    if (e["data"] && typeof e["data"] === "object") {
      const d = e["data"] as Record<string, unknown>;
      if (typeof d["error"] === "string") return d["error"];
    }
    if (typeof e["message"] === "string") return e["message"];
  }
  return fallback;
}

function AnimatedCounter({ target }: { target: number }) {
  const [display, setDisplay] = useState(0);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    anim.setValue(0);
    const id = anim.addListener(({ value }) => setDisplay(Math.round(value)));
    Animated.timing(anim, {
      toValue: target,
      duration: 900,
      useNativeDriver: false,
    }).start();
    return () => anim.removeListener(id);
  }, [target]);

  return <>{display}</>;
}

function StatCard({
  icon,
  label,
  value,
  isLoading,
  colors,
}: {
  icon: FeatherName;
  label: string;
  value: string | number;
  isLoading?: boolean;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <LinearGradient
        colors={[colors.gradientStart + "30", colors.gradientEnd + "30"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.statIconWrap}
      >
        <Feather name={icon} size={16} color={colors.gradientStart} />
      </LinearGradient>
      {isLoading ? (
        <ShimmerBox style={{ width: 36, height: 28, marginVertical: 2 }} borderRadius={6} />
      ) : (
        <Text style={[styles.statValue, { color: colors.foreground }]}>
          {typeof value === "number" ? <AnimatedCounter target={value} /> : value}
        </Text>
      )}
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

function GradientAvatar({ initials, colors }: { initials: string; colors: ReturnType<typeof useColors> }) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.06, duration: 1800, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 1800, useNativeDriver: true }),
      ]),
    ).start();
    return () => pulse.stopAnimation();
  }, []);

  return (
    <Animated.View style={{ transform: [{ scale: pulse }] }}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.avatarRing}
      >
        <View style={[styles.avatarInner, { backgroundColor: colors.background }]}>
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>{initials}</Text>
          </LinearGradient>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { data: files, isLoading: filesLoading } = useListFiles();
  const { data: jobs, isLoading: jobsLoading } = useListJobs();
  const changePasswordMutation = useChangePassword();
  const [loggingOut, setLoggingOut] = useState(false);
  const [pwModal, setPwModal] = useState(false);
  const [pwValues, setPwValues] = useState(["", ""]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 + 50 : insets.bottom + 50;

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "?";

  const handleLogout = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          setLoggingOut(true);
          try {
            await logout();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } catch {
            setLoggingOut(false);
          }
        },
      },
    ]);
  };

  const handleChangePassword = () => {
    setPwValues(["", ""]);
    setPwModal(true);
  };

  const confirmChangePassword = async () => {
    const [currentPassword, newPassword] = pwValues;
    if (!currentPassword || !newPassword) {
      Alert.alert("Error", "Both fields are required");
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert("Error", "New password must be at least 8 characters");
      return;
    }
    setPwModal(false);
    try {
      await changePasswordMutation.mutateAsync({ data: { currentPassword, newPassword } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Success", "Password changed successfully");
    } catch (error: unknown) {
      Alert.alert("Error", getErrorMessage(error, "Failed to change password"));
    }
  };

  if (!user) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Profile</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.avatarSection}>
          <GradientAvatar initials={initials} colors={colors} />
          <Text style={[styles.userName, { color: colors.foreground }]}>{user.name}</Text>
          <Text style={[styles.userEmail, { color: colors.mutedForeground }]}>{user.email}</Text>
          <View style={[styles.roleBadge, { backgroundColor: colors.muted }]}>
            <Text style={[styles.roleText, { color: colors.mutedForeground }]}>
              {user.role ?? "User"}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <StatCard
            icon="file"
            label="Files"
            value={files?.length ?? 0}
            isLoading={filesLoading}
            colors={colors}
          />
          <StatCard
            icon="check-circle"
            label="Jobs Done"
            value={jobs?.filter((j) => j.status === "completed").length ?? 0}
            isLoading={jobsLoading}
            colors={colors}
          />
          <StatCard
            icon="layers"
            label="Total Jobs"
            value={jobs?.length ?? 0}
            isLoading={jobsLoading}
            colors={colors}
          />
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={handleChangePassword}
            style={({ pressed }) => [
              styles.actionRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: colors.muted }]}>
              <Feather name="lock" size={16} color={colors.foreground} />
            </View>
            <Text style={[styles.actionText, { color: colors.foreground }]}>Change password</Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </Pressable>

          <Pressable
            onPress={handleLogout}
            disabled={loggingOut}
            style={({ pressed }) => [
              styles.actionRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: colors.destructive + "22" }]}>
              {loggingOut ? (
                <ActivityIndicator size="small" color={colors.destructive} />
              ) : (
                <Feather name="log-out" size={16} color={colors.destructive} />
              )}
            </View>
            <Text style={[styles.actionText, { color: colors.destructive }]}>Sign out</Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <Text style={[styles.version, { color: colors.mutedForeground }]}>
          Noversa Mobile · v1.0
        </Text>
      </ScrollView>

      <InputModal
        visible={pwModal}
        title="Change password"
        fields={[
          {
            label: "Current password",
            placeholder: "Enter current password",
            secureTextEntry: true,
            autoCapitalize: "none",
          },
          {
            label: "New password",
            placeholder: "Min. 8 characters",
            secureTextEntry: true,
            autoCapitalize: "none",
          },
        ]}
        values={pwValues}
        onChangeValues={setPwValues}
        onConfirm={confirmChangePassword}
        onCancel={() => setPwModal(false)}
        confirmLabel="Change"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  content: { paddingHorizontal: 20, paddingTop: 28, gap: 24 },
  avatarSection: { alignItems: "center", gap: 10 },
  avatarRing: {
    width: 94,
    height: 94,
    borderRadius: 30,
    padding: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInner: {
    width: 88,
    height: 88,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    padding: 3,
  },
  avatar: {
    width: 82,
    height: 82,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 28, fontFamily: "Inter_700Bold", color: "#fff" },
  userName: { fontSize: 20, fontFamily: "Inter_700Bold" },
  userEmail: { fontSize: 14, fontFamily: "Inter_400Regular" },
  roleBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, marginTop: 2 },
  roleText: { fontSize: 12, fontFamily: "Inter_500Medium", textTransform: "capitalize" },
  statsRow: { flexDirection: "row", gap: 12 },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    alignItems: "center",
    gap: 8,
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { fontSize: 22, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },
  actions: { gap: 10 },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  actionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { flex: 1, fontSize: 15, fontFamily: "Inter_500Medium" },
  version: { textAlign: "center", fontSize: 12, fontFamily: "Inter_400Regular", paddingTop: 4 },
});
