// BRINEWICK — lighting.js
// Night lightmap: an offscreen composite canvas darkens the world, then
// warm radial gradients are punched out around every light (Brazier, torch,
// Prism-Ward beams, Glow-Kelp) with flicker. Cheap, no WebGL.

export function makeLightmap(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  return { canvas: cv, ctx: cv.getContext('2d') };
}

export function renderLighting(lightmap, c, camX, camY, viewW, viewH, dark, lights, t) {
  if (dark < 0.12) return;
  const lc = lightmap.ctx;
  lc.clearRect(0, 0, viewW, viewH);
  lc.globalCompositeOperation = 'source-over';
  lc.fillStyle = `rgba(8,10,28,${Math.min(0.82, dark)})`;
  lc.fillRect(0, 0, viewW, viewH);
  lc.globalCompositeOperation = 'destination-out';
  for (const L of lights) {
    const sx = L.x - camX, sy = L.y - camY;
    if (sx < -L.r || sx > viewW + L.r || sy < -L.r || sy > viewH + L.r) continue;
    const flick = L.flicker ? 0.9 + 0.1 * Math.sin(t * 9 + L.x) * Math.sin(t * 13 + L.y) : 1;
    const r = L.r * flick;
    const g = lc.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    lc.fillStyle = g;
    lc.beginPath(); lc.arc(sx, sy, r, 0, Math.PI * 2); lc.fill();
  }
  c.drawImage(lightmap.canvas, 0, 0);
  // Warm tint halo over the lit areas.
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const L of lights) {
    if (!L.warm) continue;
    const sx = L.x - camX, sy = L.y - camY;
    const r = L.r * 0.7;
    const g = c.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, 'rgba(255,170,60,0.10)');
    g.addColorStop(1, 'rgba(255,170,60,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

// Collect every light source in the scene for this frame.
export function gatherLights(state) {
  const lights = [];
  for (const s of state.structures) {
    if (s.type === 'brazier' && s.fire > 2) lights.push({ x: s.x, y: s.y - 20, r: 150 + s.fire * 1.1, flicker: true, warm: true });
    if (s.type === 'ward') lights.push({ x: s.x, y: s.y - 30, r: 120, flicker: false, warm: false });
  }
  const p = state.player;
  lights.push({ x: p.x, y: p.y - 20, r: p.hasTorch ? 150 : 105, flicker: true, warm: true });
  for (const n of state.world.nodes) {
    if (n.kind === 'glowkelp') lights.push({ x: n.x, y: n.y - 30, r: 46, flicker: false, warm: false });
  }
  return lights;
}
