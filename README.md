# ✋ HandSense — Browser Hand Detection Demo

A clean, modern hand detection demo that runs entirely in your browser using Google's MediaPipe AI.

## 📁 Project Structure

```bash
detection/
├── index.html          ← Main demo page (live detection)
├── pointer.html        ← Pointer control arena
├── css/
│   ├── style.css       ← Shared styles (dark theme, controls)
│   └── pointer.css     ← Pointer page specific styles
├── js/
│   ├── engine.js       ← MediaPipe wrapper + camera helper
│   ├── draw.js         ← Canvas drawing utilities
│   ├── main.js         ← Main demo page logic
│   └── pointer.js      ← Pointer page logic
└── README.md
```

## 🚀 How to Run

### Option 1 — Simple local server (recommended)

Any static file server works. Examples:

```bash
# Python 3
python3 -m http.server 8080
# Then open: http://localhost:8080

# Node.js (npx)
npx serve .
# Then open: http://localhost:3000

# VS Code Live Server extension
# Right-click index.html → Open with Live Server
```

### Option 2 — Direct file open

Open `index.html` directly in Chrome or Edge. Note: Firefox may block camera access on `file://` URLs — use a local server instead.

> ⚠️ **Important:** Camera access requires either `localhost` or an `https://` origin. Opening files directly as `file://` may not work in all browsers.

---

## 🎯 Features

### index.html — Live Detection Demo

| Feature | Description |
|---------|-------------|
| Real-time detection | Up to 2 hands at 30fps |
| AI toggle | Turn detection on/off while keeping camera live |
| Detection speed slider | From every frame to every 6 frames (saves CPU) |
| Trail smoothing | Blend landmarks between frames for silky visuals |
| Landmark size | Adjust dot radius |
| Color themes | Neon / Fire / Ice / Gold |
| Show/hide skeleton | Toggle bone connections |
| Show/hide landmarks | Toggle dot markers |
| Mirror toggle | Flip video horizontally |
| Live stats | FPS, detections, max hands, uptime |
| Gesture display | Simple gesture name per hand |
| Permission handling | Friendly messages for all error types |

### pointer.html — Pointer Control Arena

| Feature | Description |
|---------|-------------|
| Index finger cursor | Your fingertip moves a virtual cursor |
| Border zone slider | Dead-zone to prevent edge drift (0–30%) |
| Sensitivity | Scale cursor movement (0.5×–3×) |
| Cursor smoothing | Lerp factor for fluid movement |
| Pinch to click | Thumb + index pinch = click |
| Pop Balloons mode | Use cursor to pop floating targets |
| Air Draw mode | Pinch to draw on a canvas in the air |
| Mirror mode | Symmetric finger art |
| Score counter | Track balloon pops |

---

## 🛠 Technology

- **MediaPipe HandLandmarker** — `@mediapipe/tasks-vision@0.10.14` via jsDelivr CDN
- **Model**: `hand_landmarker.task` (float16) — served by Google Cloud Storage
- **WebAssembly** — runs near-native speed in the browser
- **ES Modules** — no build step required
- **Fonts**: Syne + Space Mono via Google Fonts

---

## 🔒 Privacy

Everything runs 100% on your device:
- No video is uploaded or recorded
- No data is sent to any server
- The AI model is downloaded once from Google's CDN (cached after first load)

---

## 🌐 Browser Support

| Browser | Support |
|---------|---------|
| Chrome 90+ | ✅ Full |
| Edge 90+ | ✅ Full |
| Firefox 90+ | ✅ Full |
| Safari 15.4+ | ✅ Full |
| Chrome Android | ✅ Full |
| Safari iOS 15.4+ | ✅ Full |

---

## 📐 Hand Landmarks

MediaPipe detects 21 landmarks per hand:

```
               8   12  16  20
               |   |   |   |
               7   11  15  19
           4   6   10  14  18
           |   5   9   13  17
           3    \ /    |  /
           2     0-----+
           1    (wrist)
```

Landmarks 0 = wrist, 4/8/12/16/20 = fingertips.

---

## 💡 Tips

- **Performance**: Use "Detection Speed" slider on lower-end devices
- **Accuracy**: Good lighting facing your hand improves detection
- **Border Zone**: Increase if your cursor jumps to edges
- **Pointer**: Keep your hand within the center ~60% of frame for best results
