import { HandDetectionEngine, requestCamera } from "./engine.js";
import { drawHands, detectGestureSimple } from "./draw.js";

const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const loadingState = document.getElementById("loadingState");
const permissionState = document.getElementById("permissionState");
const errorState = document.getElementById("errorState");
const errorTitle = document.getElementById("errorTitle");
const errorMsg = document.getElementById("errorMsg");

const requestCamBtn = document.getElementById("requestCamBtn");
const retryBtn = document.getElementById("retryBtn");

const fpsDisplay = document.getElementById("fpsDisplay");
const handCountDisplay = document.getElementById("handCount");
const detectionBadge = document.getElementById("detectionBadge");

const aiToggle = document.getElementById("aiToggle");
const intervalSlider = document.getElementById("intervalSlider");
const smoothSlider = document.getElementById("smoothSlider");
const sizeSlider = document.getElementById("sizeSlider");
const skeletonToggle = document.getElementById("skeletonToggle");
const dotsToggle = document.getElementById("dotsToggle");
const mirrorToggle = document.getElementById("mirrorToggle");

const intervalLabel = document.getElementById("intervalLabel");
const smoothLabel = document.getElementById("smoothLabel");
const sizeLabel = document.getElementById("sizeLabel");

const statDetections = document.getElementById("statDetections");
const statFrames = document.getElementById("statFrames");
const statMaxHands = document.getElementById("statMaxHands");
const statUptime = document.getElementById("statUptime");

const gl0 = document.getElementById("gl0");
const gl1 = document.getElementById("gl1");


let engine = new HandDetectionEngine();
let accentColor = "#00ffb3";
let prevLandmarks = null;
let maxHandsSeen = 0;

const intervalLabels = [
  "Every frame", "Every 2 frames", "Every 3 frames",
  "Every 4 frames", "Every 5 frames", "Every 6 frames"
];

async function init() {
  showState("loading");

  const ok = await engine.init();
  if (!ok) {
    showState("error");
    errorTitle.textContent = "AI Model Failed";
    errorMsg.textContent = "Could not load the hand detection model. Check your internet connection.";
    return;
  }

  await startCamera();
}

async function startCamera() {
  showState("loading");

  const { stream, error } = await requestCamera();

  if (error) {
    if (error.raw.name === "NotAllowedError" || error.raw.name === "PermissionDeniedError") {
      showState("permission");
    } else {
      showState("error");
      errorTitle.textContent = error.title;
      errorMsg.textContent = error.message;
    }
    return;
  }

  video.srcObject = stream;
  video.addEventListener("loadedmetadata", () => {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    showState("none");
    detectionBadge.classList.remove("hidden");
    startDetection();
  }, { once: true });
}

function startDetection() {
  engine.onResults = (data) => {
    const { results, fps, frames, detections, uptime } = data;

    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }

    if (mirrorToggle.checked) {
      ctx.save();
      ctx.scale(-1, 1);
      ctx.translate(-canvas.width, 0);
    }

    const smoothFactor = parseFloat(smoothSlider.value) / 100 * 0.9;
    const newPrev = drawHands(ctx, results, {
      width: canvas.width,
      height: canvas.height,
      dotSize: parseInt(sizeSlider.value),
      showSkeleton: skeletonToggle.checked,
      showDots: dotsToggle.checked,
      accentColor,
      smoothFactor,
      prevLandmarks,
    });
    if (newPrev) prevLandmarks = newPrev;

    if (mirrorToggle.checked) ctx.restore();

    fpsDisplay.textContent = `${fps} fps`;
    const handCount = results.landmarks ? results.landmarks.length : 0;
    handCountDisplay.textContent = `${handCount} hand${handCount !== 1 ? "s" : ""}`;

    statDetections.textContent = detections;
    statFrames.textContent = frames;
    statUptime.textContent = `${uptime}s`;
    if (handCount > maxHandsSeen) {
      maxHandsSeen = handCount;
      statMaxHands.textContent = maxHandsSeen;
    }

    if (results.landmarks && results.landmarks.length > 0) {
      results.landmarks.forEach((lm, i) => {
        const gesture = detectGestureSimple(lm);
        if (i === 0) gl0.textContent = gesture || "—";
        if (i === 1) gl1.textContent = gesture || "—";
      });
      if (results.landmarks.length < 2) gl1.textContent = "—";
    } else {
      gl0.textContent = "—";
      gl1.textContent = "—";
    }

    detectionBadge.style.display = aiToggle.checked ? "flex" : "none";
  };

  engine.startLoop(video, {
    enabled: () => aiToggle.checked,
    intervalFrames: () => parseInt(intervalSlider.value),
  });
}

intervalSlider.addEventListener("input", () => {
  intervalLabel.textContent = intervalLabels[parseInt(intervalSlider.value)];
});

smoothSlider.addEventListener("input", () => {
  smoothLabel.textContent = `${smoothSlider.value}%`;
});

sizeSlider.addEventListener("input", () => {
  sizeLabel.textContent = `${sizeSlider.value}px`;
});

mirrorToggle.addEventListener("change", () => {
  video.classList.toggle("mirrored", mirrorToggle.checked);
  canvas.classList.toggle("mirrored", mirrorToggle.checked);
});

document.querySelectorAll(".theme-pill").forEach(pill => {
  pill.addEventListener("click", () => {
    document.querySelectorAll(".theme-pill").forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    const theme = pill.dataset.theme;
    document.body.dataset.theme = theme;
    accentColor = getComputedStyle(document.body).getPropertyValue("--accent").trim();
  });
});

requestCamBtn.addEventListener("click", startCamera);
retryBtn.addEventListener("click", startCamera);

function showState(state) {
  loadingState.classList.toggle("hidden", state !== "loading");
  permissionState.classList.toggle("hidden", state !== "permission");
  errorState.classList.toggle("hidden", state !== "error");
  video.style.display = state === "none" ? "block" : "none";
  canvas.style.display = state === "none" ? "block" : "none";
  if (state !== "none") detectionBadge.classList.add("hidden");
}

init();
