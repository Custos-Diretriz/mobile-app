import { Platform } from "react-native";
import { secureEvidence } from "./pipeline";

/**
 * Thin wrapper around the native `hidden-recorder` module (modules/).
 *
 * The native module is only present in a dev/production build (not Expo Go).
 * Everything here degrades safely to a no-op with `available: false` so the
 * JS app always runs, and the UI can show "native build required".
 */

type Sub = { remove: () => void };

interface NativeHiddenRecorder {
  isAvailable(): boolean;
  isTriggerEnabled(): Promise<boolean>;
  enableTrigger(opts: {
    pressCount: number;
    windowMs: number;
    maxDurationMs: number;
  }): Promise<void>;
  disableTrigger(): Promise<void>;
  startRecording(): Promise<void>;
  stopRecording(): Promise<void>;
  addListener(event: string, cb: (payload: any) => void): Sub;
}

let native: NativeHiddenRecorder | null = null;
try {
  // Loaded lazily so a missing native module doesn't crash JS.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  native = require("../../modules/hidden-recorder").default as NativeHiddenRecorder;
} catch {
  native = null;
}

export const HIDDEN_RECORDER_AVAILABLE =
  Platform.OS === "android" && !!native && native.isAvailable?.();

/** iOS gets a volume-button trigger instead of power (Apple blocks power). */
export const TRIGGER_LABEL =
  Platform.OS === "ios" ? "volume button (3× press)" : "power button (3× press)";

let wired = false;

/**
 * Wire the native "recording saved" event to the shared upload pipeline so a
 * hidden capture is pinned to IPFS + anchored on-chain exactly like a normal
 * recording. Call once at app startup.
 */
export function initHiddenRecorder(opts?: {
  chainKey?: string;
  onSecured?: (info: { ipfsHash: string; txHash?: string }) => void;
  onError?: (message: string) => void;
  /** Fires on the trigger gesture. On iOS the app must then open the
   *  in-app recorder, since iOS can't record hidden in the background. */
  onTrigger?: () => void;
}) {
  if (!native || wired) return;
  wired = true;

  if (opts?.onTrigger) {
    native.addListener("onTriggerDetected", () => opts.onTrigger?.());
  }

  native.addListener("onRecordingSaved", async (payload: { uri: string }) => {
    try {
      const info = await secureEvidence({
        uri: payload.uri,
        name: `custos-hidden-${Date.now()}.mp4`,
        mimeType: "video/mp4",
        chainKey: opts?.chainKey,
        hidden: true,
        reason: "power-button-trigger",
      });
      opts?.onSecured?.(info);
    } catch (e: any) {
      opts?.onError?.(e?.message || "Hidden recording upload failed");
    }
  });

  native.addListener("onRecordingError", (payload: { message: string }) => {
    opts?.onError?.(payload?.message || "Hidden recording failed");
  });
}

export async function isTriggerEnabled(): Promise<boolean> {
  if (!native) return false;
  try {
    return await native.isTriggerEnabled();
  } catch {
    return false;
  }
}

export async function enableTrigger(opts?: {
  pressCount?: number;
  windowMs?: number;
  maxDurationMs?: number;
}) {
  if (!native) throw new Error("Native hidden recorder not available in this build.");
  await native.enableTrigger({
    pressCount: opts?.pressCount ?? 3,
    windowMs: opts?.windowMs ?? 2000,
    maxDurationMs: opts?.maxDurationMs ?? 60000,
  });
}

export async function disableTrigger() {
  if (!native) return;
  await native.disableTrigger();
}

/** Manually start/stop a hidden recording (used for testing the pipeline). */
export async function startHidden() {
  if (!native) throw new Error("Native hidden recorder not available.");
  await native.startRecording();
}
export async function stopHidden() {
  if (!native) return;
  await native.stopRecording();
}
