import { requireNativeModule } from "expo-modules-core";

/**
 * Native `HiddenRecorder` module (Android: power-button trigger + hidden
 * background recording via a foreground CameraX service; iOS: volume-button
 * trigger). Returned object is an EventEmitter — use `.addListener(name, cb)`.
 *
 * Throws if the native module isn't linked (e.g. Expo Go). Callers in
 * src/lib/hiddenRecorder.ts wrap this in a try/catch so JS still runs.
 */
export default requireNativeModule("HiddenRecorder");
