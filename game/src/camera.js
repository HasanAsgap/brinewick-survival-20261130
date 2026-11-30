// BRINEWICK — camera.js
// Mouse look-ahead camera, screen shake, and off-screen threat indicators.
// The camera shows the danger before it arrives: it leans 15-20% toward the
// mouse, and creatures outside the frame get pulsing edge arrows.

import { VIEW_W, VIEW_H, clamp } from './config.js';

export function makeCamera() {
  return { x: 0, y: 0, shakeT: 0, shakeMag: 0, lookX: 0, lookY: 0 };
}

export function updateCamera(cam, px, py, mouseWX, mouseWY, dt, worldW, worldH) {
  const tx = px - VIEW_W / 2 + (mouseWX - px) * 0.18;
  const ty = py - VIEW_H / 2 + (mouseWY - py) * 0.18;
  const k = 1 - Math.pow(0.001, dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.x = clamp(cam.x, 0, Math.max(0, worldW - VIEW_W));
  cam.y = clamp(cam.y, 0, Math.max(0, worldH - VIEW_H));
  if (cam.shakeT > 0) cam.shakeT -= dt;
}

export function addShake(cam, mag) {
  cam.shakeMag = Math.max(cam.shakeMag, mag);
  cam.shakeT = 0.28;
}

export function shakeOffset(cam) {
  if (cam.shakeT <= 0) return { x: 0, y: 0 };
  const m = cam.shakeMag * (cam.shakeT / 0.28);
  return { x: (Math.random() - 0.5) * m, y: (Math.random() - 0.5) * m };
}

// Arrow markers for threats outside the viewport, drawn at the screen edge.
export function offscreenIndicators(cam, threats) {
  const out = [];
  for (const t of threats) {
    const sx = t.x - cam.x;
    const sy = t.y - cam.y;
    if (sx > -20 && sx < VIEW_W + 20 && sy > -20 && sy < VIEW_H + 20) continue;
    const cx = clamp(sx, 36, VIEW_W - 36);
    const cy = clamp(sy, 36, VIEW_H - 36);
    const ang = Math.atan2(sy - cy, sx - cx);
    out.push({ x: cx, y: cy, ang, kind: t.kind, pulse: 0.6 + 0.4 * Math.sin(Date.now() / 180) });
  }
  return out;
}

export function worldToScreen(cam, wx, wy) {
  const s = shakeOffset(cam);
  return { x: wx - cam.x + s.x, y: wy - cam.y + s.y };
}
