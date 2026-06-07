import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";

export default function SplashScreen() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [splashDone, setSplashDone] = React.useState(false);
  const logoScale = useRef(new Animated.Value(0.6)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const taglineTranslate = useRef(new Animated.Value(12)).current;
  const ringScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          useNativeDriver: true,
          tension: 70,
          friction: 6,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(taglineOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(taglineTranslate, {
          toValue: 0,
          useNativeDriver: true,
          tension: 80,
          friction: 8,
        }),
      ]),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(ringScale, { toValue: 1.12, duration: 1200, useNativeDriver: true }),
        Animated.timing(ringScale, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ]),
    ).start();

    const timer = setTimeout(() => setSplashDone(true), 2200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (splashDone && !isLoading) {
      router.replace(user ? "/(tabs)" : "/(auth)/login");
    }
  }, [splashDone, isLoading, user]);

  return (
    <LinearGradient
      colors={["#0D0F16", "#14102A", "#0D0F16"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <View style={styles.center}>
        <Animated.View
          style={[
            styles.logoWrap,
            { opacity: logoOpacity, transform: [{ scale: logoScale }] },
          ]}
        >
          <Animated.View
            style={[styles.ring, { transform: [{ scale: ringScale }] }]}
          >
            <LinearGradient
              colors={["#745BF1", "#BF5BF1"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <LinearGradient
            colors={["#745BF1", "#BF5BF1"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logo}
          >
            <Feather name="zap" size={32} color="#fff" />
          </LinearGradient>
        </Animated.View>

        <Animated.View
          style={[
            styles.textWrap,
            {
              opacity: taglineOpacity,
              transform: [{ translateY: taglineTranslate }],
            },
          ]}
        >
          <Text style={styles.title}>Noversa AI</Text>
          <Text style={styles.tagline}>Your intelligent PDF assistant</Text>
        </Animated.View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 28 },
  logoWrap: { alignItems: "center", justifyContent: "center" },
  ring: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 30,
    opacity: 0.25,
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: { alignItems: "center", gap: 8 },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: "#F8FAFC",
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#94A3B8",
  },
});
