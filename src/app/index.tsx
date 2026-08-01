import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView, WebViewNavigation } from "react-native-webview";
import { useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { router } from "expo-router";

import { Brand, C, FONT } from "@/theme/ui";
import { CONFIG } from "@/lib/config";
import { walletState } from "@/lib/walletState";

/**
 * Bridge injected into the web app so the native shell can learn the logged-in
 * wallet address (for hidden-cam attribution) and so the page can open the
 * native Guardian screen. The web app should call
 * `window.CustosNative.setAddress(addr)` when its Privy address changes; as a
 * fallback we also poll `window.__CUSTOS_ADDRESS__`.
 */
const BRIDGE = `
(function () {
  if (window.__custosBridge) return;
  window.__custosBridge = true;
  function post(msg) {
    try { window.ReactNativeWebView.postMessage(JSON.stringify(msg)); } catch (e) {}
  }
  window.CustosNative = {
    setAddress: function (a) { post({ type: 'wallet', address: a || null }); },
    openGuardian: function () { post({ type: 'guardian' }); },
  };
  var last = null;
  setInterval(function () {
    try {
      var a = window.__CUSTOS_ADDRESS__ || null;
      if (a !== last) { last = a; post({ type: 'wallet', address: a }); }
    } catch (e) {}
  }, 1500);
  post({ type: 'ready' });
})();
true;
`;

export default function Home() {
  const ref = useRef<WebView>(null);
  const [loading, setLoading] = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);
  const [errored, setErrored] = useState(false);
  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();

  // The web recorder uses getUserMedia; the OS permission must be held by the
  // app before the WebView can grant camera/mic to the page. Video recording
  // needs BOTH camera and mic — request them sequentially so Android shows both
  // prompts (firing them together can drop the second dialog).
  useEffect(() => {
    (async () => {
      if (!camPerm?.granted) await requestCam();
      if (!micPerm?.granted) await requestMic();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Android hardware back navigates the web history first.
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack) {
        ref.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack]);

  function onMessage(event: { nativeEvent: { data: string } }) {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === "wallet") walletState.setAddress(data.address || null);
      if (data.type === "guardian") router.push("/settings");
    } catch {
      // ignore non-JSON messages
    }
  }

  // Keep http(s) navigations in the WebView; hand off other schemes to the OS.
  function onShouldStart(req: WebViewNavigation) {
    if (/^https?:\/\//i.test(req.url)) return true;
    Linking.openURL(req.url).catch(() => {});
    return false;
  }

  return (
    <SafeAreaView style={s.root} edges={["top", "bottom"]}>
      {errored ? (
        <View style={s.center}>
          <Brand>CUSTOS</Brand>
          <Text style={s.msg}>Couldn&apos;t reach {CONFIG.WEB_URL}.</Text>
          <Pressable
            style={s.retry}
            onPress={() => {
              setErrored(false);
              setLoading(true);
              ref.current?.reload();
            }}
          >
            <Text style={s.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <WebView
            ref={ref}
            source={{ uri: CONFIG.WEB_URL }}
            style={{ flex: 1, backgroundColor: C.bg }}
            // Camera / mic for the web recorder (getUserMedia).
            mediaCapturePermissionGrantType="grant"
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            // Login / storage.
            javaScriptEnabled
            domStorageEnabled
            thirdPartyCookiesEnabled
            sharedCookiesEnabled
            allowsBackForwardNavigationGestures
            originWhitelist={["*"]}
            injectedJavaScriptBeforeContentLoaded={BRIDGE}
            onMessage={onMessage}
            onShouldStartLoadWithRequest={onShouldStart}
            onNavigationStateChange={(nav) => setCanGoBack(nav.canGoBack)}
            onLoadEnd={() => setLoading(false)}
            onError={() => {
              setErrored(true);
              setLoading(false);
            }}
            onHttpError={() => setLoading(false)}
          />
          {loading && (
            <View style={s.overlay} pointerEvents="none">
              <Brand>CUSTOS</Brand>
              <ActivityIndicator color={C.accent} size="large" />
            </View>
          )}
        </>
      )}

      {/* Native Guardian (hidden-cam) control — the one feature not on the web. */}
      <Pressable style={s.fab} onPress={() => router.push("/settings")} hitSlop={10}>
        <Text style={s.fabIcon}>◉</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 },
  msg: { color: C.textDim, fontSize: 15, textAlign: "center", fontFamily: FONT.body },
  retry: {
    backgroundColor: C.accent,
    paddingHorizontal: 24,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  retryText: { color: "#02121A", fontWeight: "700", fontFamily: FONT.body },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
  },
  fab: {
    position: "absolute",
    right: 16,
    bottom: 28,
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: "rgba(18,18,18,0.85)",
    borderWidth: 1,
    borderColor: C.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  fabIcon: { color: C.accent, fontSize: 20, marginTop: -1 },
});
