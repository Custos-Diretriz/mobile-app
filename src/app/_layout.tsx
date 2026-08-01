// Polyfills for ethers (used by the on-chain reads in the native screens).
import "react-native-get-random-values";
import "@ethersproject/shims";

import { useEffect } from "react";
import { Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { Platform } from "react-native";

import { C, FONT } from "@/theme/ui";
import { flushPending } from "@/lib/pipeline";
import { initHiddenRecorder } from "@/lib/hiddenRecorder";
import { DEFAULT_CHAIN_KEY } from "@/lib/chains";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    [FONT.body]: require("../../assets/fonts/Onest-Regular.ttf"),
    [FONT.brand]: require("../../assets/fonts/LondrinaOutline-Regular.ttf"),
  });

  useEffect(() => {
    // Wire native hidden-recorder events to the shared upload pipeline.
    initHiddenRecorder({
      chainKey: DEFAULT_CHAIN_KEY,
      onTrigger: () => {
        // iOS (and manual) trigger: open the in-app recorder immediately.
        if (Platform.OS === "ios") router.push("/record?auto=1");
      },
      onError: (m) => console.warn("Hidden recorder:", m),
    });

    // Retry anything a previous session couldn't finish sending on-chain.
    flushPending().catch(() => {});
  }, []);

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.bg },
          headerTintColor: C.text,
          headerTitleStyle: { fontWeight: "800", fontFamily: FONT.body },
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        {/* The embedded web app — full screen, no native header. */}
        <Stack.Screen name="index" options={{ headerShown: false }} />
        {/* Native-only surfaces (not on the web). */}
        <Stack.Screen name="record" options={{ title: "Record Evidence" }} />
        <Stack.Screen name="settings" options={{ title: "Guardian & Settings" }} />
        <Stack.Screen name="pending" options={{ title: "Pending Uploads" }} />
        {/* evidence stays registered but is superseded by the web dashboard. */}
        <Stack.Screen name="evidence" options={{ title: "My Evidence" }} />
      </Stack>
    </>
  );
}
