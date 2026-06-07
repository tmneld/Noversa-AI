import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import { SymbolView } from "expo-symbols";
import type { SymbolViewProps } from "expo-symbols";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { Animated, Platform, StyleSheet, View, useColorScheme } from "react-native";

import { useColors } from "@/hooks/useColors";

type SFSymbolName = SymbolViewProps["name"];
type FeatherIconName = ComponentProps<typeof Feather>["name"];

function NativeTabLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "bubble.left", selected: "bubble.left.fill" }} />
        <Label>Chat</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="files">
        <Icon sf={{ default: "folder", selected: "folder.fill" }} />
        <Label>Files</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tools">
        <Icon sf={{ default: "wrench", selected: "wrench.fill" }} />
        <Label>Tools</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="analytics">
        <Icon sf={{ default: "chart.bar", selected: "chart.bar.fill" }} />
        <Label>Analytics</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="history">
        <Icon sf={{ default: "clock", selected: "clock.fill" }} />
        <Label>History</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="clarity">
        <Icon sf={{ default: "sparkles", selected: "sparkles" }} />
        <Label>CalmFlow</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <Icon sf={{ default: "person", selected: "person.fill" }} />
        <Label>Profile</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

interface GradientTabIconProps {
  iosName: SFSymbolName;
  featherName: FeatherIconName;
  focused: boolean;
  gradientStart: string;
  gradientEnd: string;
  inactiveTint: string;
  isIOS: boolean;
}

function GradientTabIcon({
  iosName,
  featherName,
  focused,
  gradientStart,
  gradientEnd,
  inactiveTint,
  isIOS,
}: GradientTabIconProps) {
  const indicatorOpacity = useRef(new Animated.Value(focused ? 1 : 0)).current;
  const indicatorScaleX = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(indicatorOpacity, {
        toValue: focused ? 1 : 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(indicatorScaleX, {
        toValue: focused ? 1 : 0,
        useNativeDriver: true,
        tension: 90,
        friction: 7,
      }),
    ]).start();
  }, [focused, indicatorOpacity, indicatorScaleX]);

  return (
    <View style={styles.iconWrap}>
      {focused ? (
        <LinearGradient
          colors={[gradientStart, gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.iconGradientBg}
        >
          {isIOS ? (
            <SymbolView name={iosName} tintColor="#fff" size={20} />
          ) : (
            <Feather name={featherName} size={20} color="#fff" />
          )}
        </LinearGradient>
      ) : isIOS ? (
        <SymbolView name={iosName} tintColor={inactiveTint} size={22} />
      ) : (
        <Feather name={featherName} size={22} color={inactiveTint} />
      )}
      <Animated.View
        style={[
          styles.activeIndicator,
          {
            backgroundColor: gradientStart,
            opacity: indicatorOpacity,
            transform: [{ scaleX: indicatorScaleX }],
          },
        ]}
      />
    </View>
  );
}

function ClassicTabLayout() {
  const colors = useColors();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        headerShown: false,
        tabBarShowLabel: true,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: isIOS ? "transparent" : colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
          height: isWeb ? 84 : 62,
          paddingBottom: isWeb ? 16 : 8,
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.card }]} />
          ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Chat",
          tabBarIcon: ({ focused }) => (
            <GradientTabIcon
              iosName="bubble.left"
              featherName="message-circle"
              focused={focused}
              gradientStart={colors.gradientStart}
              gradientEnd={colors.gradientEnd}
              inactiveTint={colors.mutedForeground}
              isIOS={isIOS}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="files"
        options={{
          title: "Files",
          tabBarIcon: ({ focused }) => (
            <GradientTabIcon
              iosName="folder"
              featherName="folder"
              focused={focused}
              gradientStart={colors.gradientStart}
              gradientEnd={colors.gradientEnd}
              inactiveTint={colors.mutedForeground}
              isIOS={isIOS}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          title: "Tools",
          tabBarIcon: ({ focused }) => (
            <GradientTabIcon
              iosName="wrench"
              featherName="tool"
              focused={focused}
              gradientStart={colors.gradientStart}
              gradientEnd={colors.gradientEnd}
              inactiveTint={colors.mutedForeground}
              isIOS={isIOS}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: "Analytics",
          tabBarIcon: ({ focused }) => (
            <GradientTabIcon
              iosName="chart.bar"
              featherName="bar-chart-2"
              focused={focused}
              gradientStart={colors.gradientStart}
              gradientEnd={colors.gradientEnd}
              inactiveTint={colors.mutedForeground}
              isIOS={isIOS}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "History",
          tabBarIcon: ({ focused }) => (
            <GradientTabIcon
              iosName="clock"
              featherName="clock"
              focused={focused}
              gradientStart={colors.gradientStart}
              gradientEnd={colors.gradientEnd}
              inactiveTint={colors.mutedForeground}
              isIOS={isIOS}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="clarity"
        options={{
          title: "CalmFlow",
          tabBarIcon: ({ focused }) => (
            <GradientTabIcon
              iosName="sparkles"
              featherName="zap"
              focused={focused}
              gradientStart={colors.gradientStart}
              gradientEnd={colors.gradientEnd}
              inactiveTint={colors.mutedForeground}
              isIOS={isIOS}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ focused }) => (
            <GradientTabIcon
              iosName="person"
              featherName="user"
              focused={focused}
              gradientStart={colors.gradientStart}
              gradientEnd={colors.gradientEnd}
              inactiveTint={colors.mutedForeground}
              isIOS={isIOS}
            />
          ),
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}

const styles = StyleSheet.create({
  iconWrap: {
    alignItems: "center",
    gap: 4,
    paddingTop: 2,
  },
  iconGradientBg: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  activeIndicator: {
    width: 20,
    height: 3,
    borderRadius: 2,
  },
});
