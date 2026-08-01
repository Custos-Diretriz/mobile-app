package com.custosdiretriz.hiddenrecorder

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * JS-facing surface for the hidden recorder.
 *
 * Arming the trigger starts [HiddenCameraService] as a foreground service that
 * watches for rapid screen on/off toggles (the power button). Because the
 * service is already foregrounded when armed, starting the camera on trigger
 * is not a background-start and isn't blocked on Android 12+.
 */
class HiddenRecorderModule : Module() {

  private val context: Context
    get() = appContext.reactContext
      ?: throw IllegalStateException("HiddenRecorder: no React context")

  override fun definition() = ModuleDefinition {
    Name("HiddenRecorder")

    Events("onRecordingSaved", "onRecordingError", "onTriggerDetected")

    Function("isAvailable") { true }

    AsyncFunction("isTriggerEnabled") { HiddenCameraService.isRunning }

    AsyncFunction("enableTrigger") { options: Map<String, Any?> ->
      launchService(
        pressCount = (options["pressCount"] as? Number)?.toInt() ?: 3,
        windowMs = (options["windowMs"] as? Number)?.toLong() ?: 2000L,
        maxDurationMs = (options["maxDurationMs"] as? Number)?.toLong() ?: 60000L,
        autoRecord = false
      )
    }

    AsyncFunction("disableTrigger") {
      context.stopService(Intent(context, HiddenCameraService::class.java))
    }

    // Manual start (still routed through the foreground service).
    AsyncFunction("startRecording") {
      launchService(3, 2000L, 60000L, autoRecord = true)
    }

    AsyncFunction("stopRecording") {
      context.startService(
        Intent(context, HiddenCameraService::class.java).apply {
          action = HiddenCameraService.ACTION_STOP_RECORDING
        }
      )
    }

    OnCreate {
      HiddenCameraService.eventDispatcher = { name, payload -> sendEvent(name, payload) }
    }

    OnDestroy {
      HiddenCameraService.eventDispatcher = null
    }
  }

  private fun launchService(
    pressCount: Int,
    windowMs: Long,
    maxDurationMs: Long,
    autoRecord: Boolean
  ) {
    val intent = Intent(context, HiddenCameraService::class.java).apply {
      action = HiddenCameraService.ACTION_ARM
      putExtra("pressCount", pressCount)
      putExtra("windowMs", windowMs)
      putExtra("maxDurationMs", maxDurationMs)
      putExtra("autoRecord", autoRecord)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      context.startForegroundService(intent)
    } else {
      context.startService(intent)
    }
  }
}
