import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";

export interface CompressionOption {
  level: "light" | "balanced" | "maximum";
  label: string;
  size: string;
}

interface CompressionPickerCardProps {
  options: CompressionOption[];
  fileId: number;
  domain: string;
  outputFilename?: string;
  onDone?: (jobId: number) => void;
}

export function CompressionPickerCard({
  options,
  fileId,
  domain,
  outputFilename,
  onDone,
}: CompressionPickerCardProps) {
  const colors = useColors();
  const [selected, setSelected] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);

  const handleSelect = async (level: string) => {
    setSelected(level);
    setRunning(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await globalThis.fetch(`https://${domain}/api/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          toolId: "compress_pdf",
          inputFileId: fileId,
          parameters: {
            compressionLevel: level,
            outputFilename: outputFilename ?? "compressed.pdf",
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
      const msg = err instanceof Error ? err.message : "Could not start compression";
      Alert.alert("Error", msg);
      setSelected(null);
    } finally {
      setRunning(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.glassBackground, borderColor: colors.glassBorder }]}>
      <Text style={[styles.heading, { color: colors.mutedForeground }]}>Choose compression level</Text>
      <View style={styles.options}>
        {options.map((opt) => {
          const isSelected = selected === opt.level;
          return (
            <Pressable
              key={opt.level}
              onPress={() => !done && !running && handleSelect(opt.level)}
              disabled={done || running}
              style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1, flex: 1 }]}
            >
              {isSelected && running ? (
                <View style={[styles.optionBtn, { borderColor: colors.gradientStart, backgroundColor: colors.gradientStart + "22" }]}>
                  <ActivityIndicator size="small" color={colors.gradientStart} />
                </View>
              ) : isSelected && done ? (
                <LinearGradient
                  colors={[colors.gradientStart, colors.gradientEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.optionBtn}
                >
                  <Text style={styles.optionLabelActive}>{opt.label}</Text>
                  <Text style={styles.optionSizeActive}>{opt.size}</Text>
                </LinearGradient>
              ) : (
                <View style={[styles.optionBtn, { borderColor: colors.border, backgroundColor: colors.card }]}>
                  <Text style={[styles.optionLabel, { color: colors.foreground }]}>{opt.label}</Text>
                  <Text style={[styles.optionSize, { color: colors.mutedForeground }]}>{opt.size}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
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
  heading: { fontSize: 12, fontFamily: "Inter_500Medium" },
  options: { flexDirection: "row", gap: 8 },
  optionBtn: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    alignItems: "center",
    gap: 4,
  },
  optionLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  optionSize: { fontSize: 11, fontFamily: "Inter_400Regular" },
  optionLabelActive: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#fff" },
  optionSizeActive: { fontSize: 11, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.8)" },
});
