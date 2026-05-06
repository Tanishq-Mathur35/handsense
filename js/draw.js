import { HAND_CONNECTIONS, FINGERTIPS } from "./engine.js";

const GESTURE_NAMES = {
  None: "Open Hand",
  Closed_Fist: "Fist ✊",
  Open_Palm: "Open Palm 🖐",
  Pointing_Up: "Pointing ☝️",
  Thumb_Up: "Thumbs Up 👍",
  Thumb_Down: "Thumbs Down 👎",
  Victory: "Victory ✌️",
  ILoveYou: "I Love You 🤟",
};

export function getGestureName(raw) {
  return GESTURE_NAMES[raw] || raw || "—";
}

export function drawHands(ctx, results, opts = {}) {
  const {
    width,
    height,
    dotSize = 6,
    showSkeleton = true,
    showDots = true,
    accentColor = "#00ffb3",
    smoothFactor = 0,
    prevLandmarks = null,
  } = opts;

  ctx.clearRect(0, 0, width, height);

  if (!results || !results.landmarks || results.landmarks.length === 0) {
    return null;
  }

  const alpha = smoothFactor;
  const smoothed = [];

  results.landmarks.forEach((landmarks, hi) => {
    let blended = landmarks;
    if (alpha > 0 && prevLandmarks && prevLandmarks[hi]) {
      blended = landmarks.map((lm, i) => {
        const prev = prevLandmarks[hi][i];
        if (!prev) return lm;
        return {
          x: lerp(lm.x, prev.x, alpha),
          y: lerp(lm.y, prev.y, alpha),
          z: lerp(lm.z || 0, prev.z || 0, alpha),
        };
      });
    }
    smoothed.push(blended);

    const hColor = hi === 0 ? accentColor : tintColor(accentColor, 40);

    if (showSkeleton) {
      HAND_CONNECTIONS.forEach(([a, b]) => {
        const pa = blended[a];
        const pb = blended[b];
        if (!pa || !pb) return;

        const grd = ctx.createLinearGradient(
          pa.x * width, pa.y * height,
          pb.x * width, pb.y * height
        );
        grd.addColorStop(0, hColor + "cc");
        grd.addColorStop(1, hColor + "44");

        ctx.beginPath();
        ctx.moveTo(pa.x * width, pa.y * height);
        ctx.lineTo(pb.x * width, pb.y * height);
        ctx.strokeStyle = grd;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.stroke();
      });
    }

    if (showDots) {
      blended.forEach((lm, idx) => {
        const x = lm.x * width;
        const y = lm.y * height;
        const isTip = FINGERTIPS.includes(idx);
        const isWrist = idx === 0;
        const r = isTip ? dotSize * 1.4 : isWrist ? dotSize * 1.2 : dotSize * 0.9;

        if (isTip) {
          ctx.beginPath();
          ctx.arc(x, y, r + 6, 0, Math.PI * 2);
          ctx.fillStyle = hColor + "22";
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? hColor : hColor + "aa";
        ctx.fill();

        if (isTip) {
          ctx.beginPath();
          ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
        }
      });
    }

    drawHandBBox(ctx, blended, width, height, hColor);
  });

  return smoothed;
}

function drawHandBBox(ctx, landmarks, w, h, color) {
  const xs = landmarks.map(l => l.x * w);
  const ys = landmarks.map(l => l.y * h);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const pad = 14;

  ctx.beginPath();
  ctx.roundRect(
    minX - pad, minY - pad,
    (maxX - minX) + pad * 2,
    (maxY - minY) + pad * 2,
    10
  );
  ctx.strokeStyle = color + "40";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function tintColor(hex, shift) {
  return hex;
}

export function detectGestureSimple(landmarks) {
  if (!landmarks || landmarks.length === 0) return null;

  const lm = landmarks;
  const thumbUp = lm[4].y < lm[3].y;
  const indexUp = lm[8].y < lm[6].y;
  const middleUp = lm[12].y < lm[10].y;
  const ringUp = lm[16].y < lm[14].y;
  const pinkyUp = lm[20].y < lm[18].y;

  const extendedCount = [thumbUp, indexUp, middleUp, ringUp, pinkyUp].filter(Boolean).length;

  if (extendedCount === 0) return "Fist ✊";
  if (extendedCount === 5) return "Open Palm 🖐";
  if (indexUp && !middleUp && !ringUp && !pinkyUp) return "Pointing ☝️";
  if (indexUp && middleUp && !ringUp && !pinkyUp) return "Victory ✌️";
  if (thumbUp && !indexUp && !middleUp && !ringUp && !pinkyUp) return "Thumbs Up 👍";
  if (!thumbUp && !indexUp && !middleUp && !ringUp && !pinkyUp) return "Thumbs Down 👎";

  return "—";
}
