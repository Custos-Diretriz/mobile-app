package com.custosdiretriz.hiddenrecorder

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.camera.core.CameraSelector
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.video.FileOutputOptions
import androidx.camera.video.Quality
import androidx.camera.video.QualitySelector
import androidx.camera.video.Recorder
import androidx.camera.video.Recording
import androidx.camera.video.VideoCapture
import androidx.camera.video.VideoRecordEvent
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleService
import java.io.File
import java.text.SimpleDateFormat
import java.util.ArrayDeque
import java.util.Date
import java.util.Locale

/**
 * Foreground service that:
 *   1. listens for rapid SCREEN_ON/SCREEN_OFF toggles (the power button), and
 *   2. records video from the back camera with NO preview surface, saving an
 *      mp4 to app-private storage and emitting its uri to JS for upload.
 *
 * Android requires a persistent notification while a camera/mic foreground
 * service runs — that's the law here, "hidden" means no camera preview, not an
 * invisible process. The notification copy is deliberately low-key.
 */
class HiddenCameraService : LifecycleService() {

  companion object {
    const val ACTION_ARM = "com.custosdiretriz.hiddenrecorder.ARM"
    const val ACTION_STOP_RECORDING = "com.custosdiretriz.hiddenrecorder.STOP"
    const val CHANNEL_ID = "custos_guardian"
    const val NOTIF_ID = 4711

    @Volatile
    var isRunning = false

    /** Bridge to the Expo module so the service can emit JS events. */
    @Volatile
    var eventDispatcher: ((String, Bundle) -> Unit)? = null
  }

  private var pressCount = 3
  private var windowMs = 2000L
  private var maxDurationMs = 60000L

  private val toggleTimestamps = ArrayDeque<Long>()
  private val mainHandler = Handler(Looper.getMainLooper())

  private var videoCapture: VideoCapture<Recorder>? = null
  private var recording: Recording? = null
  private val autoStop = Runnable { stopRecording() }

  private val screenReceiver = object : BroadcastReceiver() {
    override fun onReceive(ctx: Context?, intent: Intent?) {
      when (intent?.action) {
        Intent.ACTION_SCREEN_ON, Intent.ACTION_SCREEN_OFF -> onPowerToggle()
      }
    }
  }

  override fun onCreate() {
    super.onCreate()
    createChannel()
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_ON)
      addAction(Intent.ACTION_SCREEN_OFF)
    }
    ContextCompat.registerReceiver(
      this, screenReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED
    )
    isRunning = true
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    super.onStartCommand(intent, flags, startId)
    when (intent?.action) {
      ACTION_STOP_RECORDING -> stopRecording()
      else -> {
        intent?.let {
          pressCount = it.getIntExtra("pressCount", pressCount)
          windowMs = it.getLongExtra("windowMs", windowMs)
          maxDurationMs = it.getLongExtra("maxDurationMs", maxDurationMs)
          startAsForeground()
          if (it.getBooleanExtra("autoRecord", false)) startRecording()
        }
      }
    }
    return START_STICKY
  }

  // ---- power-button gesture ----------------------------------------------

  private fun onPowerToggle() {
    val now = System.currentTimeMillis()
    toggleTimestamps.addLast(now)
    while (toggleTimestamps.isNotEmpty() && now - toggleTimestamps.first() > windowMs) {
      toggleTimestamps.removeFirst()
    }
    // Each power press flips the screen state once; N presses ≈ N toggles.
    if (toggleTimestamps.size >= pressCount) {
      toggleTimestamps.clear()
      dispatch("onTriggerDetected", Bundle())
      if (recording == null) startRecording() else stopRecording()
    }
  }

  // ---- recording ----------------------------------------------------------

  private fun startRecording() {
    if (recording != null) return
    val future = ProcessCameraProvider.getInstance(this)
    future.addListener({
      try {
        val provider = future.get()
        val recorder = Recorder.Builder()
          .setQualitySelector(QualitySelector.from(Quality.HD))
          .build()
        val capture = VideoCapture.withOutput(recorder)
        provider.unbindAll()
        // No Preview use case is bound → no visible camera surface.
        provider.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, capture)
        videoCapture = capture

        val file = File(filesDir, "custos-hidden-${timestamp()}.mp4")
        var pending = capture.output.prepareRecording(
          this, FileOutputOptions.Builder(file).build()
        )
        if (hasAudioPermission()) pending = pending.withAudioEnabled()

        recording = pending.start(ContextCompat.getMainExecutor(this)) { event ->
          if (event is VideoRecordEvent.Finalize) {
            if (event.hasError()) {
              dispatch("onRecordingError", Bundle().apply {
                putString("message", "recording error code ${event.error}")
              })
            } else {
              dispatch("onRecordingSaved", Bundle().apply {
                putString("uri", "file://${file.absolutePath}")
              })
            }
            recording = null
          }
        }
        updateNotification("Recording…")
        mainHandler.removeCallbacks(autoStop)
        mainHandler.postDelayed(autoStop, maxDurationMs)
      } catch (e: Exception) {
        dispatch("onRecordingError", Bundle().apply {
          putString("message", e.message ?: "camera error")
        })
      }
    }, ContextCompat.getMainExecutor(this))
  }

  private fun stopRecording() {
    mainHandler.removeCallbacks(autoStop)
    recording?.stop()
    recording = null
    updateNotification("Guardian active")
  }

  // ---- foreground notification -------------------------------------------

  private fun startAsForeground() {
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      var t = ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
      if (hasAudioPermission()) t = t or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
      t
    } else {
      0
    }
    ServiceCompat.startForeground(this, NOTIF_ID, buildNotification("Guardian active"), type)
  }

  private fun buildNotification(text: String): Notification =
    NotificationCompat.Builder(this, CHANNEL_ID)
      .setContentTitle("Custos")
      .setContentText(text)
      .setSmallIcon(android.R.drawable.ic_menu_camera)
      .setOngoing(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .build()

  private fun updateNotification(text: String) {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    nm.notify(NOTIF_ID, buildNotification(text))
  }

  private fun createChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID, "Custos Guardian", NotificationManager.IMPORTANCE_LOW
      ).apply { description = "Keeps evidence capture ready." }
      (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager)
        .createNotificationChannel(channel)
    }
  }

  // ---- helpers ------------------------------------------------------------

  private fun hasAudioPermission() =
    ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) ==
      PackageManager.PERMISSION_GRANTED

  private fun timestamp() =
    SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(Date())

  private fun dispatch(name: String, payload: Bundle) {
    mainHandler.post { eventDispatcher?.invoke(name, payload) }
  }

  override fun onDestroy() {
    mainHandler.removeCallbacks(autoStop)
    try {
      unregisterReceiver(screenReceiver)
    } catch (_: Exception) {}
    recording?.stop()
    recording = null
    isRunning = false
    super.onDestroy()
  }
}
