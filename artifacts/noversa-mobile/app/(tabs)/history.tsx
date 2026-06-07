import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, router } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  listOpenaiConversations,
  createOpenaiConversation,
  deleteOpenaiConversation,
} from "@workspace/api-client-react";
import type { OpenaiConversation } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

function formatDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return d.toLocaleDateString([], { weekday: "long" });
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: diffDays > 365 ? "numeric" : undefined });
}

export default function HistoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [conversations, setConversations] = useState<OpenaiConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 + 50 : insets.bottom + 50;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const convs = await listOpenaiConversations();
      setConversations(convs);
    } catch {
      // keep previous
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleNewChat = async () => {
    if (creating) return;
    setCreating(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const conv = await createOpenaiConversation({ title: "New Chat" });
      router.push({ pathname: "/(tabs)", params: { convId: conv.id } });
    } catch {
      Alert.alert("Error", "Could not create a new conversation.");
    } finally {
      setCreating(false);
    }
  };

  const handleOpenConv = (conv: OpenaiConversation) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/(tabs)", params: { convId: conv.id } });
  };

  const handleDelete = (conv: OpenaiConversation) => {
    Alert.alert(
      "Delete conversation",
      `Delete "${conv.title}"? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeletingId(conv.id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            try {
              await deleteOpenaiConversation(conv.id);
              setConversations((prev) => prev.filter((c) => c.id !== conv.id));
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch {
              Alert.alert("Error", "Could not delete this conversation.");
            } finally {
              setDeletingId(null);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>History</Text>
        <Pressable
          onPress={handleNewChat}
          disabled={creating}
          style={({ pressed }) => [{ opacity: pressed || creating ? 0.7 : 1 }]}
        >
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.newBtn}
          >
            {creating ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="plus" size={16} color="#fff" />
            )}
            <Text style={styles.newBtnText}>New chat</Text>
          </LinearGradient>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : conversations.length === 0 ? (
        <View style={styles.center}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="message-square" size={28} color={colors.mutedForeground} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No conversations yet</Text>
          <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
            Start a new chat to process your documents
          </Text>
          <Pressable
            onPress={handleNewChat}
            disabled={creating}
            style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1, marginTop: 20 }]}
          >
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientEnd]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.newBtn}
            >
              <Feather name="plus" size={16} color="#fff" />
              <Text style={styles.newBtnText}>Start a new chat</Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(c) => String(c.id)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: bottomPad }}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleOpenConv(item)}
              style={({ pressed }) => [
                styles.convCard,
                {
                  backgroundColor: pressed ? colors.card + "cc" : colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <LinearGradient
                colors={[colors.gradientStart + "22", colors.gradientEnd + "22"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.convIcon}
              >
                <Feather name="message-square" size={16} color={colors.gradientStart} />
              </LinearGradient>

              <View style={styles.convBody}>
                <Text style={[styles.convTitle, { color: colors.foreground }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={[styles.convDate, { color: colors.mutedForeground }]}>
                  {formatDate(item.createdAt)}
                </Text>
              </View>

              <View style={styles.convActions}>
                {deletingId === item.id ? (
                  <ActivityIndicator size="small" color={colors.destructive} />
                ) : (
                  <Pressable
                    onPress={() => handleDelete(item)}
                    hitSlop={10}
                    style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Feather name="trash-2" size={15} color={colors.mutedForeground} />
                  </Pressable>
                )}
                <Feather name="chevron-right" size={16} color={colors.mutedForeground} style={{ marginLeft: 4 }} />
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  newBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  newBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#fff" },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", marginBottom: 6, textAlign: "center" },
  emptySubtitle: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  convCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  convIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  convBody: { flex: 1, gap: 3 },
  convTitle: { fontSize: 14, fontFamily: "Inter_500Medium", lineHeight: 20 },
  convDate: { fontSize: 12, fontFamily: "Inter_400Regular" },
  convActions: { flexDirection: "row", alignItems: "center" },
  deleteBtn: { padding: 4 },
});
