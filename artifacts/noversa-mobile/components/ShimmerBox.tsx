import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import type { ViewStyle } from "react-native";
import { useColors } from "@/hooks/useColors";

interface ShimmerBoxProps {
  style?: ViewStyle;
  borderRadius?: number;
}

export function ShimmerBox({ style, borderRadius = 10 }: ShimmerBoxProps) {
  const colors = useColors();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 750, useNativeDriver: true }),
      ]),
    ).start();
  }, [anim]);

  const opacity = anim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.7] });

  return (
    <Animated.View
      style={[
        styles.shimmer,
        { backgroundColor: colors.muted, borderRadius, opacity },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  shimmer: { overflow: "hidden" },
});
