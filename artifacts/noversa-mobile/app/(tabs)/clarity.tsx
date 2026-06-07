import React, { useRef } from "react";
import { Platform, StyleSheet, View, ActivityIndicator } from "react-native";
import { WebView } from "react-native-webview";
import { useColors } from "@/hooks/useColors";

const CLARITY_URL =
  Platform.OS === "web"
    ? "/clarity/"
    : `https://${process.env.EXPO_PUBLIC_DOMAIN ?? "localhost"}/clarity/`;

export default function ClarityScreen() {
  const colors = useColors();
  const webViewRef = useRef(null);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <WebView
        ref={webViewRef}
        source={{ uri: CLARITY_URL }}
        style={styles.webView}
        startInLoadingState
        renderLoading={() => (
          <View style={[styles.loader, { backgroundColor: colors.background }]}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        )}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        allowsBackForwardNavigationGestures
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webView: {
    flex: 1,
  },
  loader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
});
