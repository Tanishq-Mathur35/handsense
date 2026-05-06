import { HandDetectionEngine, requestCamera } from "./engine.js";
import { drawHands } from "./draw.js";

const pipVideo = document.getElementById("pipVideo");
const pipCanvas = document.getElementById("pipCanvas");
const ctx = pipCanvas.getContext("2d");

const pipLoading = document.getElementById("pipLoading");
const pipPermission = document.getElementById("pipPermission");
const pipError = document.getElementById("pipError");
const pipErrMsg = document.getElementById("pipErrMsg");
const pipCamBtn = document.getElementById("pipCamBtn");
const pipRetryBtn = document.getElementById("pipRetryBtn");
const pipFps = document.getElementById("pipFps");

const handCursor = document.getElementById("handCursor");
const cursorLabel = document.getElementById("cursorLabel");
const pinchIndicator = document.getElementById("pinchIndicator");
const arenaStatus = document.getElementById("arenaStatus");
const pointerArena = document.getElementById("pointerArena");
const drawCanvas = document.getElementById("drawCanvas");
const drawCtx = drawCanvas.getContext("2d");
const scoreVal = document.getElementById("scoreVal");
const resetScore = document.getElementById("resetScore");
const borderOverlay = document.getElementById("borderOverlay");
const borderLabel = document.getElementById("borderLabel");

const borderSlider = document.getElementById("borderSlider");
const sensitivitySlider = document.getElementById("sensitivitySlider");
const sensitivityLabel = document.getElementById("sensitivityLabel");
const pointerSmoothSlider = document.getElementById("pointerSmoothSlider");
const pointerSmoothLabel = document.getElementById("pointerSmoothLabel");
const pinchToggle = document.getElementById("pinchToggle");
const pipAiToggle = document.getElementById("pipAiToggle");

const modeBalloons = document.getElementById("modeBalloons");
const modeDrawing = document.getElementById("modeDrawing");
const modeMirror = document.getElementById("modeMirror");

let engine = new HandDetectionEngine();
let cursorX = -200, cursorY = -200;
let smoothX = -200, smoothY = -200;
let score = 0;
let prevLandmarks = null;
let currentMode = "balloons";
let isPinching = false;
let wasHoveringTarget = null;
let drawColor = "#00ffb3";
let isDrawing = false;
let lastDrawX = null, lastDrawY = null;
const PINCH_THRESHOLD = 0.06;

async function init() {
  pipLoading.classList.remove("hidden");

  const ok = await engine.init();
  if (!ok) {
    showPipState("error");
    pipErrMsg.textContent = "Could not load AI model.";
    return;
  }

  await startCamera();
}

async function startCamera() {
  showPipState("loading");
  const { stream, error } = await requestCamera();

  if (error) {
    if (error.raw.name === "NotAllowedError") {
      showPipState("permission");
    } else {
      showPipState("error");
      pipErrMsg.textContent = error.message;
    }
    return;
  }

  pipVideo.srcObject = stream;
  pipVideo.addEventListener("loadedmetadata", () => {
    pipCanvas.width = pipVideo.videoWidth;
    pipCanvas.height = pipVideo.videoHeight;
    showPipState("none");
    startDetection();
    setupArena();
  }, { once: true });
}

function startDetection() {
  engine.onResults = ({ results, fps }) => {
    pipFps.textContent = `${fps} fps`;

    if (pipCanvas.width !== pipVideo.videoWidth) {
      pipCanvas.width = pipVideo.videoWidth;
      pipCanvas.height = pipVideo.videoHeight;
    }

    const newPrev = drawHands(ctx, results, {
      width: pipCanvas.width,
      height: pipCanvas.height,
      dotSize: 4,
      showSkeleton: true,
      showDots: true,
      accentColor: "#00ffb3",
      smoothFactor: 0.2,
      prevLandmarks,
    });
    if (newPrev) prevLandmarks = newPrev;

    if (!results || !results.landmarks || results.landmarks.length === 0) {
      arenaStatus.textContent = "Show your hand to the camera…";
      hideCursor();
      return;
    }

    const lm = results.landmarks[0];
    const indexTip = lm[8];
    const thumbTip = lm[4];

    const border = parseFloat(borderSlider.value) / 100;
    const bLeft = border, bRight = 1 - border;
    const bTop = border, bBottom = 1 - border;

    const rawX = indexTip.x;
    const rawY = indexTip.y;

    const mappedX = Math.max(0, Math.min(1, (rawX - bLeft) / (bRight - bLeft)));
    const mappedY = Math.max(0, Math.min(1, (rawY - bTop) / (bBottom - bTop)));

    const arenaRect = pointerArena.getBoundingClientRect();
    const sensitivity = parseFloat(sensitivitySlider.value);

    cursorX = arenaRect.left + (1 - mappedX) * arenaRect.width * sensitivity;
    cursorY = arenaRect.top + mappedY * arenaRect.height * sensitivity;

    cursorX = Math.max(arenaRect.left, Math.min(arenaRect.right, cursorX));
    cursorY = Math.max(arenaRect.top, Math.min(arenaRect.bottom, cursorY));

    const smooth = parseFloat(pointerSmoothSlider.value) / 100;
    smoothX += (cursorX - smoothX) * (1 - smooth);
    smoothY += (cursorY - smoothY) * (1 - smooth);

    showCursor();
    handCursor.style.left = smoothX + "px";
    handCursor.style.top = smoothY + "px";

    const dx = thumbTip.x - indexTip.x;
    const dy = thumbTip.y - indexTip.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const pinching = dist < PINCH_THRESHOLD;

    if (pinchToggle.checked) {
      if (pinching && !isPinching) {
        isPinching = true;
        onPinch(smoothX, smoothY);
        handCursor.classList.add("clicking");
        showPinchIndicator();
      } else if (!pinching && isPinching) {
        isPinching = false;
        handCursor.classList.remove("clicking");
      }
    }

    cursorLabel.textContent = pinching ? "👌" : "☝️";
    arenaStatus.textContent = `Hand detected · index @ (${(mappedX * 100).toFixed(0)}%, ${(mappedY * 100).toFixed(0)}%)`;

    if (currentMode === "drawing") {
      handleDraw(smoothX, smoothY, arenaRect, pinching);
    } else if (currentMode === "balloons") {
      handleBalloonHover(smoothX, smoothY);
    } else if (currentMode === "mirror") {
      handleMirror(lm, arenaRect);
    }
  };

  engine.startLoop(pipVideo, {
    enabled: () => pipAiToggle.checked,
    intervalFrames: () => 0,
  });
}

function onPinch(x, y) {
  if (currentMode === "balloons") {
    const targets = document.querySelectorAll(".target.balloon:not(.popped-done)");
    for (const t of targets) {
      const r = t.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        popBalloon(t);
        return;
      }
    }
    for (const btn of [modeBalloons, modeDrawing, modeMirror]) {
      const r = btn.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        btn.click();
        return;
      }
    }
  }
}

function showPinchIndicator() {
  pinchIndicator.classList.remove("hidden");
  clearTimeout(showPinchIndicator._t);
  showPinchIndicator._t = setTimeout(() => pinchIndicator.classList.add("hidden"), 600);
}

function handleBalloonHover(x, y) {
  const targets = document.querySelectorAll(".target.balloon:not(.popped-done)");
  let hovering = null;
  for (const t of targets) {
    const r = t.getBoundingClientRect();
    const over = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    t.classList.toggle("hover-active", over);
    if (over) hovering = t;
  }

  for (const btn of [modeBalloons, modeDrawing, modeMirror, resetScore]) {
    const r = btn.getBoundingClientRect();
    const over = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    btn.classList.toggle("hover-active", over);
  }
}

function popBalloon(target) {
  const points = parseInt(target.dataset.points) || 10;
  target.classList.add("popped");
  score += points;
  scoreVal.textContent = score;

  const r = target.getBoundingClientRect();
  const arenaR = pointerArena.getBoundingClientRect();
  const popup = document.createElement("div");
  popup.className = "score-popup";
  popup.textContent = `+${points}`;
  popup.style.left = (r.left - arenaR.left + r.width / 2 - 20) + "px";
  popup.style.top = (r.top - arenaR.top) + "px";
  pointerArena.appendChild(popup);

  setTimeout(() => {
    target.classList.add("popped-done");
    target.style.display = "none";
    popup.remove();
    setTimeout(() => {
      target.classList.remove("popped", "popped-done");
      target.style.display = "";
    }, 2000 + Math.random() * 2000);
  }, 400);
}

function handleDraw(x, y, arenaRect, pinching) {
  if (!pinching) {
    isDrawing = false;
    lastDrawX = null;
    lastDrawY = null;
    return;
  }

  const lx = x - arenaRect.left;
  const ly = y - arenaRect.top;

  if (!isDrawing) {
    isDrawing = true;
    drawCtx.beginPath();
    drawCtx.moveTo(lx, ly);
    lastDrawX = lx;
    lastDrawY = ly;
  } else {
    drawCtx.lineTo(lx, ly);
    drawCtx.strokeStyle = drawColor;
    drawCtx.lineWidth = 4;
    drawCtx.lineCap = "round";
    drawCtx.lineJoin = "round";
    drawCtx.stroke();
    drawCtx.beginPath();
    drawCtx.moveTo(lx, ly);
    lastDrawX = lx;
    lastDrawY = ly;
  }
}

let mirrorCanvas = null;
let mirrorCtx = null;

function handleMirror(landmarks, arenaRect) {
  if (!mirrorCanvas) return;
  mirrorCtx.clearRect(0, 0, mirrorCanvas.width, mirrorCanvas.height);

  const scale = Math.min(arenaRect.width, arenaRect.height) * 0.6;
  const cx = mirrorCanvas.width / 2;
  const cy = mirrorCanvas.height / 2;

  const FINGERTIPS = [4, 8, 12, 16, 20];
  mirrorCtx.strokeStyle = "#00ffb3aa";
  mirrorCtx.lineWidth = 2;

  FINGERTIPS.forEach((ti, i) => {
    const lm = landmarks[ti];
    if (!lm) return;
    const x = cx + (lm.x - 0.5) * scale * -1;
    const y = cy + (lm.y - 0.5) * scale;

    const mx = cx - (lm.x - 0.5) * scale * -1;

    mirrorCtx.beginPath();
    mirrorCtx.arc(x, y, 8, 0, Math.PI * 2);
    mirrorCtx.fillStyle = `hsl(${i * 72}, 80%, 60%)`;
    mirrorCtx.fill();

    mirrorCtx.beginPath();
    mirrorCtx.arc(mx, y, 8, 0, Math.PI * 2);
    mirrorCtx.fillStyle = `hsl(${i * 72}, 80%, 60%)dd`;
    mirrorCtx.fill();

    mirrorCtx.beginPath();
    mirrorCtx.moveTo(x, y);
    mirrorCtx.lineTo(mx, y);
    mirrorCtx.strokeStyle = `hsla(${i * 72}, 80%, 60%, 0.3)`;
    mirrorCtx.stroke();
  });
}

function setMode(mode) {
  currentMode = mode;
  [modeBalloons, modeDrawing, modeMirror].forEach(b => b.classList.remove("active"));

  const targets = document.querySelector(".targets-grid");
  drawCanvas.classList.remove("active");

  if (mirrorCanvas) {
    mirrorCanvas.classList.remove("active");
    mirrorCanvas.style.display = "none";
  }

  if (mode === "balloons") {
    modeBalloons.classList.add("active");
    targets.style.display = "flex";
    if (mirrorCanvas) mirrorCanvas.style.display = "none";
  } else if (mode === "drawing") {
    modeDrawing.classList.add("active");
    targets.style.display = "none";
    drawCanvas.classList.add("active");
    arenaStatus.textContent = "Pinch to draw — release to lift the pen!";
    drawCanvas.width = pointerArena.clientWidth;
    drawCanvas.height = pointerArena.clientHeight;
  } else if (mode === "mirror") {
    modeMirror.classList.add("active");
    targets.style.display = "none";
    arenaStatus.textContent = "Move your fingers to create symmetric patterns!";
    if (!mirrorCanvas) {
      mirrorCanvas = document.createElement("canvas");
      mirrorCanvas.className = "mirror-mode-canvas";
      pointerArena.appendChild(mirrorCanvas);
      mirrorCtx = mirrorCanvas.getContext("2d");
    }
    mirrorCanvas.width = pointerArena.clientWidth;
    mirrorCanvas.height = pointerArena.clientHeight;
    mirrorCanvas.style.display = "block";
    mirrorCanvas.classList.add("active");
  }
}

modeBalloons.addEventListener("click", () => setMode("balloons"));
modeDrawing.addEventListener("click", () => setMode("drawing"));
modeMirror.addEventListener("click", () => setMode("mirror"));

function setupArena() {
  setMode("balloons");
  resizeArena();
}

function resizeArena() {
  drawCanvas.width = pointerArena.clientWidth;
  drawCanvas.height = pointerArena.clientHeight;
}
window.addEventListener("resize", resizeArena);

resetScore.addEventListener("click", () => {
  score = 0;
  scoreVal.textContent = "0";
});

borderSlider.addEventListener("input", () => {
  const v = borderSlider.value;
  borderLabel.textContent = v + "%";
  borderOverlay.style.setProperty("--bz", v + "%");
  borderOverlay.style.borderWidth = v + "%";
});

sensitivitySlider.addEventListener("input", () => {
  sensitivityLabel.textContent = parseFloat(sensitivitySlider.value).toFixed(1) + "×";
});

pointerSmoothSlider.addEventListener("input", () => {
  pointerSmoothLabel.textContent = pointerSmoothSlider.value + "%";
});

pipCamBtn.addEventListener("click", startCamera);
pipRetryBtn.addEventListener("click", startCamera);

function showCursor() { handCursor.classList.remove("hidden"); }
function hideCursor() { handCursor.classList.add("hidden"); }

function showPipState(state) {
  pipLoading.classList.toggle("hidden", state !== "loading");
  pipPermission.classList.toggle("hidden", state !== "permission");
  pipError.classList.toggle("hidden", state !== "error");
  pipVideo.style.visibility = state === "none" ? "visible" : "hidden";
  pipCanvas.style.visibility = state === "none" ? "visible" : "hidden";
}

init();
