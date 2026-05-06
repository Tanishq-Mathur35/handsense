const MEDIAPIPE_VISION_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17]
];

export const FINGERTIPS = [4, 8, 12, 16, 20];

export class HandDetectionEngine {
  constructor() {
    this.handLandmarker = null;
    this.isReady = false;
    this.isRunning = false;
    this._animFrame = null;
    this.onResults = null;
    this.onError = null;
    this.onReady = null;
    this._lastDetectTime = 0;
    this._frameCount = 0;
    this._detectCount = 0;
    this._startTime = Date.now();
    this._fpsHistory = [];
    this._lastFpsTime = performance.now();
  }

  async init() {
    try {
      const { FilesetResolver, HandLandmarker } = await import(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs"
      );

      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_VISION_URL);

      this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      this.isReady = true;
      if (this.onReady) this.onReady();
      return true;
    } catch (err) {
      console.error("[HandSense] Engine init failed:", err);
      try {
        const { FilesetResolver, HandLandmarker } = await import(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs"
        );
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_VISION_URL);
        this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
          runningMode: "VIDEO",
          numHands: 2,
        });
        this.isReady = true;
        if (this.onReady) this.onReady();
        return true;
      } catch (err2) {
        if (this.onError) this.onError(err2);
        return false;
      }
    }
  }

  startLoop(video, opts = {}) {
    if (!this.isReady) return;
    this.isRunning = true;
    this._frameCount = 0;
    this._detectCount = 0;
    this._startTime = Date.now();
    this._lastResults = null;

    const loop = () => {
      if (!this.isRunning) return;
      this._animFrame = requestAnimationFrame(loop);

      const now = performance.now();
      this._frameCount++;

      this._fpsHistory.push(now);
      this._fpsHistory = this._fpsHistory.filter(t => now - t < 1000);

      if (!opts.enabled || !opts.enabled()) {
        return;
      }

      const interval = opts.intervalFrames ? opts.intervalFrames() : 0;
      if (this._frameCount % (interval + 1) !== 0) return;

      if (video.readyState < 2) return;

      try {
        const results = this.handLandmarker.detectForVideo(video, now);
        this._detectCount++;
        this._lastResults = results;
        if (this.onResults) {
          this.onResults({
            results,
            fps: this._fpsHistory.length,
            frames: this._frameCount,
            detections: this._detectCount,
            uptime: Math.floor((Date.now() - this._startTime) / 1000),
          });
        }
      } catch (_) { }
    };

    this._animFrame = requestAnimationFrame(loop);
  }

  stopLoop() {
    this.isRunning = false;
    if (this._animFrame) cancelAnimationFrame(this._animFrame);
  }

  get fps() { return this._fpsHistory.length; }
}

export async function requestCamera(constraints = {}) {
  const defaults = { video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio: false };
  const merged = { ...defaults, ...constraints };

  try {
    const stream = await navigator.mediaDevices.getUserMedia(merged);
    return { stream, error: null };
  } catch (err) {
    let title = "Camera Error";
    let message = err.message || "Could not access camera.";

    if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
      title = "Permission Denied";
      message = "Camera access was denied. Please allow camera permission in your browser settings and try again.";
    } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
      title = "No Camera Found";
      message = "No camera was detected on this device. Please connect a camera and try again.";
    } else if (err.name === "NotReadableError" || err.name === "TrackStartError") {
      title = "Camera In Use";
      message = "Your camera is already in use by another application. Close it and try again.";
    } else if (err.name === "OverconstrainedError") {
      title = "Camera Settings Issue";
      message = "Could not match the required camera settings. Trying with default settings...";
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        return { stream, error: null };
      } catch (_) { }
    } else if (err.name === "SecurityError") {
      title = "Security Error";
      message = "Camera access is blocked by a security policy. Make sure you're on HTTPS.";
    }

    return { stream: null, error: { title, message, raw: err } };
  }
}
