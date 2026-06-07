import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";

interface OptionsCardProps {
  options: string[];
  onSelect: (option: string) => void;
}

export function OptionsCard({ options, onSelect }: OptionsCardProps) {
  const colors = useColors();

  if (!options.length) return null;

  const handlePress = (opt: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelect(opt);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {options.map((opt, i) => (
          <Pressable
            key={i}
            onPress={() => handlePress(opt)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: pressed
                  ? colors.gradientStart + "30"
                  : colors.gradientStart + "15",
                borderColor: pressed
                  ? colors.gradientStart + "80"
                  : colors.gradientStart + "40",
              },
            ]}
          >
            <Text style={[styles.chipText, { color: colors.gradientStart }]} numberOfLines={2}>
              {opt}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export function parseOptions(content: string): { options: string[]; text: string } {
  const regex = /\[OPTIONS:(\[[\s\S]*?\])\]/;
  const match = content.match(regex);
  if (!match) return { options: [], text: content };
  try {
    const options = JSON.parse(match[1]) as string[];
    const text = content.replace(match[0], "").replace(/\n{3,}/g, "\n\n").trim();
    return { options, text };
  } catch {
    return { options: [], text: content.replace(match[0] ?? "", "").trim() };
  }
}

const styles = StyleSheet.create({
  container: { marginTop: 8 },
  scroll: { gap: 8, paddingRight: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    maxWidth: 200,
  },
  chipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
  },
});
