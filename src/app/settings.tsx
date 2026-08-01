import { useCallback, useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useCameraPermissions, useMicrophonePermissions } from "expo-camera";

import { router } from "expo-router";

import { Button, C, Card, FONT } from "@/theme/ui";
import {
  HIDDEN_RECORDER_AVAILABLE,
  TRIGGER_LABEL,
  disableTrigger,
  enableTrigger,
  isTriggerEnabled,
  startHidden,
  stopHidden,
} from "@/lib/hiddenRecorder";
import { Platform } from "react-native";

export default function Settings() {
  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const [armed, setArmed] = useState(false);
  const [working, setWorking] = useState(false);

  useFocusEffect(
    useCallback(() => {
      isTriggerEnabled().then(setArmed);
    }, [])
  );

  async function toggle(next: boolean) {
    if (!HIDDEN_RECORDER_AVAILABLE) {
      Alert.alert(
        "Native build required",
        "The Guardian trigger needs a dev/production build (not Expo Go). See the README to build with EAS or `expo run:android`."
      );
      return;
    }
    setWorking(true);
    try {
      if (next) {
        const cam = camPerm?.granted || (await requestCam()).granted;
        const mic = micPerm?.granted || (await requestMic()).granted;
        if (!cam) {
          Alert.alert("Camera required", "Grant camera access to arm the Guardian.");
          return;
        }
        await enableTrigger({ pressCount: 3, windowMs: 2000, maxDurationMs: 60000 });
        setArmed(true);
        Alert.alert(
          "Guardian armed",
          `Triple-press the ${TRIGGER_LABEL} anytime to start a silent recording.${
            mic ? "" : "\n\n(Recording without audio — mic was not granted.)"
          }`
        );
      } else {
        await disableTrigger();
        setArmed(false);
      }
    } catch (e: any) {
      Alert.alert("Guardian error", e?.message ?? "Could not update the Guardian.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={s.c}>
      <Card style={{ gap: 8 }}>
        <Text style={s.title}>Account</Text>
        <Text style={s.body}>
          Log in from the Custos app itself (Google or passkey inside the main
          screen). When you&apos;re logged in there, hidden recordings are
          attributed to your wallet — otherwise they&apos;re anchored to the
          shared guest bucket.
        </Text>
        <Button label="Back to app" variant="ghost" onPress={() => router.replace("/")} />
        <Button
          label="Pending uploads"
          variant="ghost"
          onPress={() => router.push("/pending")}
        />
      </Card>

      <Card style={{ gap: 12 }}>
        <View style={s.rowBetween}>
          <Text style={s.title}>Hidden Guardian</Text>
          <Switch
            value={armed}
            onValueChange={toggle}
            disabled={working}
            trackColor={{ true: C.accent, false: "#334" }}
            thumbColor="#fff"
          />
        </View>
        <Text style={s.body}>
          When armed, triple-press the {TRIGGER_LABEL} to silently record — no
          preview, no need to open the app. The clip is pinned to IPFS and
          anchored on-chain automatically.
        </Text>
        {!HIDDEN_RECORDER_AVAILABLE && (
          <Text style={s.warn}>
            {Platform.OS === "ios"
              ? "iOS can't intercept the power button; it uses a volume-button trigger and records in-app (foreground) only."
              : "Requires a native build — not available in Expo Go."}
          </Text>
        )}
      </Card>

      {HIDDEN_RECORDER_AVAILABLE && (
        <Card style={{ gap: 10 }}>
          <Text style={s.title}>Test the recorder</Text>
          <Text style={s.body}>
            Fire a manual hidden recording to confirm the upload pipeline works.
          </Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button label="Start" onPress={() => startHidden().catch(() => {})} style={{ flex: 1 }} />
            <Button
              label="Stop"
              variant="danger"
              onPress={() => stopHidden().catch(() => {})}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      )}

      <Card style={{ gap: 10 }}>
        <Text style={s.title}>Permissions</Text>
        <PermRow label="Camera" granted={!!camPerm?.granted} onPress={requestCam} />
        <PermRow label="Microphone" granted={!!micPerm?.granted} onPress={requestMic} />
        <Button
          label="Open system settings"
          variant="ghost"
          onPress={() => Linking.openSettings()}
        />
      </Card>

      <Card style={{ gap: 8 }}>
        <Text style={s.title}>Consent & legality</Text>
        <Text style={s.body}>
          Recording laws vary by place. You are responsible for using Custos
          lawfully — some jurisdictions require consent to record audio or in
          private spaces. Evidence anchored on-chain is timestamped and
          tamper-evident, but is not legal advice.
        </Text>
      </Card>
    </ScrollView>
  );
}

function PermRow({
  label,
  granted,
  onPress,
}: {
  label: string;
  granted: boolean;
  onPress: () => void;
}) {
  return (
    <View style={s.rowBetween}>
      <Text style={s.body}>{label}</Text>
      {granted ? (
        <Text style={{ color: C.success, fontWeight: "700" }}>Granted</Text>
      ) : (
        <Button label="Grant" variant="ghost" onPress={onPress} style={{ height: 40 }} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  c: { padding: 20, gap: 16 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: C.text, fontSize: 18, fontWeight: "800", fontFamily: FONT.body },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20, flexShrink: 1, fontFamily: FONT.body },
  warn: { color: C.accent, fontSize: 13, lineHeight: 19, fontFamily: FONT.body },
});
