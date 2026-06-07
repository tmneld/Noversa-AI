import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";

interface MergePageRangeCardProps {
  fileIds: number[];
  fileNames?: string[];
  domain: string;
  outputFilename?: string;
  onDone?: (jobId: number) => void;
}

export function MergePageRangeCard({
  fileIds,
  fileNames,
  domain,
  outputFilename = "merged.pdf",
  onDone,
}: MergePageRangeCardProps) {
  const colors = useColors();
  const [ranges, setRanges] = useState<string[]>(fileIds.map(() => "all pages"));
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const updateRange = (index: number, value: string) => {
    setRanges((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const handleMerge = async () => {
    setSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const pageRanges = ranges.map((r) => {
        const trimmed = r.trim().toLowerCase();
        if (trimmed === "all pages" || trimmed === "all" || trimmed === "") {
          return null;
        }
        return trimmed;
      });

      const res = await globalThis.fetch(`https://${domain}/api/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          toolId: "merge_pdf",
          inputFileId: fileIds[0],
          parameters: {
            fileIds,
            pageRanges,
            outputFilename,
          },
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }

      const job = (await res.json()) as { id: number };
      setDone(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onDone?.(job.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not merge files";
      Alert.alert("Error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.glassBackground, borderColor: colors.glassBorder }]}>
      <View style={styles.header}>
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.iconWrap}
        >
          <Feather name="git-merge" size={14} color="#fff" />
        </LinearGradient>
        <Text style={[styles.title, { color: colors.foreground }]}>Merge PDFs</Text>
      </View>

      <Text style={[styles.hint, { color: colors.mutedForeground }]}>
        Specify page ranges (e.g. 1-3, 5) or leave as "all pages"
      </Text>

      <ScrollView style={styles.inputList} scrollEnabled={false}>
        {fileIds.map((id, i) => (
          <View key={id} style={styles.inputRow}>
            <View style={[styles.fileLabel, { backgroundColor: colors.muted }]}>
              <Feather name="file-text" size={12} color={colors.mutedForeground} />
              <Text style={[styles.fileLabelText, { color: colors.mutedForeground }]} numberOfLines={1}>
                {fileNames?.[i] ?? `File ${i + 1}`}
              </Text>
            </View>
            <TextInput
              style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
              value={ranges[i]}
              onChangeText={(v) => updateRange(i, v)}
              placeholder="all pages"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              editable={!done && !submitting}
            />
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        {done ? (
          <View style={[styles.doneChip, { backgroundColor: "#22c55e22" }]}>
            <Feather name="check" size={13} color="#22c55e" />
            <Text style={[styles.doneText, { color: "#22c55e" }]}>Merge queued</Text>
          </View>
        ) : (
          <Pressable
            onPress={handleMerge}
            disabled={submitting}
            style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
          >
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientEnd]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.btnGrad}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.btnText}>Merge PDFs</Text>
              )}
            </LinearGradient>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginTop: 6,
    gap: 10,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  hint: { fontSize: 11, fontFamily: "Inter_400Regular", lineHeight: 16 },
  inputList: { gap: 8 },
  inputRow: { gap: 4, marginBottom: 6 },
  fileLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  fileLabelText: { fontSize: 11, fontFamily: "Inter_400Regular", maxWidth: 180 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  footer: { alignItems: "flex-end" },
  btnGrad: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 100,
  },
  btnText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  doneChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  doneText: { fontSize: 12, fontFamily: "Inter_500Medium" },
});
