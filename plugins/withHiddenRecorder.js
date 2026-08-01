const { withAndroidManifest } = require("expo/config-plugins");

const SERVICE_NAME = "com.custosdiretriz.hiddenrecorder.HiddenCameraService";

/**
 * Declares the hidden-recorder foreground service in AndroidManifest.
 *
 * The <service> can't come from app.json permissions, and declaring
 * foregroundServiceType here is required on Android 10+ (mandatory on 14+)
 * for a camera/microphone foreground service to be allowed to start.
 */
module.exports = function withHiddenRecorder(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (!app) return cfg;

    app.service = app.service || [];
    const exists = app.service.some(
      (s) => s.$?.["android:name"] === SERVICE_NAME
    );
    if (!exists) {
      app.service.push({
        $: {
          "android:name": SERVICE_NAME,
          "android:enabled": "true",
          "android:exported": "false",
          "android:foregroundServiceType": "camera|microphone",
        },
      });
    }
    return cfg;
  });
};
