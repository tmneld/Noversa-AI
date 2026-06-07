import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createOpenaiConversation, listOpenaiConversations } from "@workspace/api-client-react";
import type { OpenaiConversation } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

interface ConversationListModalProps {
  visible: boolean;
  currentConvId: number | null;
  onSelect: (conv: OpenaiConversation) => void;
  onNewChat: (conv: OpenaiConversation) => void;
  onClose: () => void;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function ConversationListModal({
  visible,
  currentConvId,
  onSelect,
  onNewChat,
  onClose,
}: ConversationListModalProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [conversations, setConversations] = useState<OpenaiConversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const convs = await listOpenaiConversations();
      setConversations(convs);
    } catch {
      // keep previous state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) load();
  }, [visible, load]);

  const handleNewChat = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const conv = await createOpenaiConversation({ title: "New Chat" });
      onNewChat(conv);
    } catch {
      // ignore
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              paddingBottom: insets.bottom + 16,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
              Conversations
            </Text>
            <Pressable
              onPress={handleNewChat}
              disabled={creating}
              style={({ pressed }) => [
                styles.newChatBtn,
                {
                  opacity: pressed || creating ? 0.7 : 1,
                },
              ]}
            >
              <LinearGradient
                colors={[colors.gradientStart, colors.gradientEnd]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.newChatGrad}
              >
                {creating ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Feather name="plus" size={16} color="#fff" />
                )}
                <Text style={styles.newChatText}>New chat</Text>
              </LinearGradient>
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : conversations.length === 0 ? (
            <View style={styles.loadingWrap}>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                No conversations yet
              </Text>
            </View>
          ) : (
            <FlatList
              data={conversations}
              keyExtractor={(c) => String(c.id)}
              style={styles.list}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isActive = item.id === currentConvId;
                return (
                  <Pressable
                    onPress={() => onSelect(item)}
                    style={({ pressed }) => [
                      styles.convItem,
                      {
                        backgroundColor: isActive
                          ? colors.gradientStart + "18"
                          : pressed
                            ? colors.card
                            : "transparent",
                        borderColor: isActive ? colors.gradientStart + "40" : "transparent",
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.convIcon,
                        {
                          backgroundColor: isActive
                            ? colors.gradientStart + "22"
                            : colors.card,
                        },
                      ]}
                    >
                      <Feather
                        name="message-square"
                        size={15}
                        color={isActive ? colors.gradientStart : colors.mutedForeground}
                      />
                    </View>
                    <View style={styles.convBody}>
                      <Text
                        style={[
                          styles.convTitle,
                          {
                            color: isActive ? colors.gradientStart : colors.foreground,
                            fontFamily: isActive ? "Inter_600SemiBold" : "Inter_400Regular",
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                    </View>
                    <Text style={[styles.convDate, { color: colors.mutedForeground }]}>
                      {formatDate(item.createdAt)}
                    </Text>
                    {isActive && (
                      <Feather name="check" size={14} color={colors.gradientStart} style={{ marginLeft: 4 }} />
                    )}
                  </Pressable>
                );
              }}
            />
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    maxHeight: "75%",
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  sheetTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
  },
  newChatBtn: {},
  newChatGrad: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  newChatText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  list: {
    paddingHorizontal: 12,
  },
  convItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 4,
  },
  convIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  convBody: {
    flex: 1,
  },
  convTitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  convDate: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    flexShrink: 0,
  },
});
