import ExpoModulesCore
import AVFoundation
import MediaPlayer

/**
 * iOS fallback.
 *
 * Apple does not allow apps to intercept the power/side button, nor to record
 * the camera while backgrounded or with the screen locked. So on iOS the
 * "hidden" trigger is a rapid VOLUME-button gesture detected via KVO on the
 * audio session's output volume. On trigger we emit `onTriggerDetected`; the
 * JS layer opens the in-app recorder (foreground) to capture evidence.
 */
public class HiddenRecorderModule: Module {
  private var volumeView: MPVolumeView?
  private var observation: NSKeyValueObservation?
  private var timestamps: [Date] = []
  private var pressCount = 3
  private var windowMs: Double = 2000
  private var enabled = false

  public func definition() -> ModuleDefinition {
    Name("HiddenRecorder")

    Events("onRecordingSaved", "onRecordingError", "onTriggerDetected")

    // Background hidden recording is not possible on iOS; the trigger is.
    Function("isAvailable") { false }

    AsyncFunction("isTriggerEnabled") { self.enabled }

    AsyncFunction("enableTrigger") { (options: [String: Any]) in
      self.pressCount = (options["pressCount"] as? Int) ?? 3
      self.windowMs = (options["windowMs"] as? Double) ?? 2000
      DispatchQueue.main.async { self.startVolumeObserver() }
    }

    AsyncFunction("disableTrigger") {
      DispatchQueue.main.async { self.stopVolumeObserver() }
    }

    // Recording itself is handled in-app by expo-camera on iOS.
    AsyncFunction("startRecording") {
      self.sendEvent("onRecordingError", ["message": "Use the in-app recorder on iOS."])
    }
    AsyncFunction("stopRecording") { }
  }

  private func startVolumeObserver() {
    guard !enabled else { return }
    let session = AVAudioSession.sharedInstance()
    try? session.setActive(true)

    // A hidden MPVolumeView suppresses the system volume HUD.
    let view = MPVolumeView(frame: .zero)
    view.alpha = 0.0001
    volumeView = view

    observation = session.observe(\.outputVolume, options: [.new]) { [weak self] _, _ in
      self?.registerPress()
    }
    enabled = true
  }

  private func stopVolumeObserver() {
    observation?.invalidate()
    observation = nil
    volumeView = nil
    enabled = false
  }

  private func registerPress() {
    let now = Date()
    timestamps.append(now)
    timestamps = timestamps.filter { now.timeIntervalSince($0) * 1000 <= windowMs }
    if timestamps.count >= pressCount {
      timestamps.removeAll()
      sendEvent("onTriggerDetected", [:])
    }
  }
}
