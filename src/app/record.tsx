import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  CameraView,
  CameraType,
  useCameraPermissions,
  useMicrophonePermissions,
} from "expo-camera";
import { useLocalSearchParams, router } from "expo-router";

import { Button, C, FONT } from "@/theme/ui";
import { secureEvidence } from "@/lib/pipeline";
import { DEFAULT_CHAIN_KEY } from "@/lib/chains";

type Mode = "video" | "picture";

export default function Record() {
  const { auto } = useLocalSearchParams<{ auto?: string }>();
  const cameraRef = useRef<CameraView>(null);
  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();

  const [facing, setFacing] = useState<CameraType>("back");
  const [mode, setMode] = useState<Mode>("video");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  // When the trigger opens the recorder, the user picks a lens; we start
  // recording only once the camera has switched to it.
  const [autoStartFacing, setAutoStartFacing] = useState<CameraType | null>(null);
  const askedRef = useRef(false);

  // Request permissions on mount.
  useEffect(() => {
    if (!camPerm?.granted) requestCam();
    if (!micPerm?.granted) requestMic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Opened by the hidden-recorder trigger (iOS/foreground): ask which lens to
  // use, then hand off to the effect below to start once it's applied.
  useEffect(() => {
    if (auto !== "1" || !camPerm?.granted || askedRef.current) return;
    askedRef.current = true;
    setMode("video");
    Alert.alert(
      "Hidden recording",
      "Which camera do you want to record with?",
      [
        { text: "Front", onPress: () => setAutoStartFacing("front") },
        { text: "Back", onPress: () => setAutoStartFacing("back") },
      ],
      { cancelable: false }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, camPerm?.granted]);

  // Start recording once the chosen lens is actually active on the camera.
  useEffect(() => {
    if (!autoStartFacing) return;
    if (facing !== autoStartFacing) {
      setFacing(autoStartFacing);
      return;
    }
    if (!recording) {
      setAutoStartFacing(null);
      startVideo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartFacing, facing, recording]);

  async function upload(uri: string, isVideo: boolean) {
    setBusy("Securing evidence on-chain…");
    try {
      const { ipfsHash, txHash } = await secureEvidence({
        uri,
        name: `custos-${Date.now()}.${isVideo ? "mp4" : "jpg"}`,
        mimeType: isVideo ? "video/mp4" : "image/jpeg",
        chainKey: DEFAULT_CHAIN_KEY,
      });
      setBusy(null);
      Alert.alert(
        "Evidence secured",
        `Pinned to IPFS (${ipfsHash.slice(0, 10)}…)${
          txHash ? `\nAnchored: ${txHash.slice(0, 10)}…` : "\nQueued for anchoring."
        }`,
        [{ text: "View", onPress: () => router.replace("/evidence") }, { text: "OK" }]
      );
    } catch (e: any) {
      setBusy(null);
      Alert.alert(
        "Saved locally",
        `Couldn't reach the network — evidence is queued and will upload automatically.\n\n${e?.message ?? ""}`
      );
    }
  }

  async function startVideo() {
    if (!cameraRef.current || recording) return;
    setRecording(true);
    try {
      const video = await cameraRef.current.recordAsync();
      if (video?.uri) await upload(video.uri, true);
    } catch (e: any) {
      Alert.alert("Recording error", e?.message ?? "Could not record.");
    } finally {
      setRecording(false);
    }
  }

  function stopVideo() {
    cameraRef.current?.stopRecording();
  }

  async function takePhoto() {
    if (!cameraRef.current) return;
    const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
    if (photo?.uri) await upload(photo.uri, false);
  }

  if (!camPerm) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }

  if (!camPerm.granted) {
    return (
      <View style={[s.center, { padding: 24, gap: 16 }]}>
        <Text style={s.msg}>Custos needs camera access to record evidence.</Text>
        <Button label="Grant camera access" onPress={requestCam} />
      </View>
    );
  }

  return (
    <View style={s.root}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        mode={mode}
        videoQuality="1080p"
      />

      {recording && (
        <View style={s.recPill}>
          <View style={s.recDot} />
          <Text style={s.recText}>REC</Text>
        </View>
      )}

      <View style={s.controls}>
        <View style={s.modeRow}>
          <ModeTab label="Video" active={mode === "video"} onPress={() => setMode("video")} />
          <ModeTab label="Photo" active={mode === "picture"} onPress={() => setMode("picture")} />
        </View>

        <View style={s.actionRow}>
          <Pressable
            style={s.smallBtn}
            onPress={() => setFacing((f) => (f === "back" ? "front" : "back"))}
          >
            <Text style={s.smallBtnText}>Flip</Text>
          </Pressable>

          <Pressable
            onPress={
              mode === "video" ? (recording ? stopVideo : startVideo) : takePhoto
            }
            style={[s.shutter, recording && s.shutterRec]}
          />

          <View style={s.smallBtn} />
        </View>
      </View>

      {busy && (
        <View style={s.overlay}>
          <ActivityIndicator color={C.accent} size="large" />
          <Text style={s.overlayText}>{busy}</Text>
        </View>
      )}
    </View>
  );
}

function ModeTab({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[s.modeTab, active && s.modeTabActive]}>
      <Text style={[s.modeTabText, active && { color: C.text }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.bg },
  msg: { color: C.text, fontSize: 16, textAlign: "center", lineHeight: 22, fontFamily: FONT.body },
  controls: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 24,
    paddingBottom: 40,
    gap: 20,
  },
  modeRow: { flexDirection: "row", alignSelf: "center", gap: 8 },
  modeTab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  modeTabActive: { backgroundColor: "rgba(255,255,255,0.15)" },
  modeTabText: { color: C.textDim, fontWeight: "700", fontFamily: FONT.body },
  actionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  smallBtn: {
    width: 64,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  smallBtnText: { color: C.text, fontWeight: "700", fontFamily: FONT.body },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 999,
    backgroundColor: "#fff",
    borderWidth: 5,
    borderColor: "rgba(255,255,255,0.4)",
  },
  shutterRec: { backgroundColor: C.danger },
  recPill: {
    position: "absolute",
    top: 20,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  recDot: { width: 10, height: 10, borderRadius: 999, backgroundColor: C.danger },
  recText: { color: "#fff", fontWeight: "800", letterSpacing: 1 },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.overlay,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  overlayText: { color: C.text, fontSize: 15, fontFamily: FONT.body },
});
