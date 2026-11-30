// BRINEWICK — main.js
// Entry point: game loop, input, shot hooks, rendering order.
// A tidal salt-flats survival game. You are the Wick-Keeper: gather by day,
// keep the Tide-Brazier lit by night, and spend Glow-Kelp wisely — it is
// food, fire and ward-material all at once.

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_LENGTH,
  makeRng, readShotParams, clamp, dist,
} from './config.js';
import { makeClock, tickClock, darkness, skyStops, weatherLabel } from './dayNightWeather.js';
import { makeWorld, nearestNode, drawGround, dawnRespawn } from './world.js';
import { makePlayer, updatePlayer, swingHarpoon, throwHarpoon, fuelBrazier, cookStew, eatItem } from './player.js';
import { makeStructures, updateStructures, drawStructure, drawGhost, tryBuild, BUILD_ORDER } from './structures.js';
import { spawnCreature, nightSpawner, daySpawner, updateCreatures, drawTelegraphs } from './creatures.js';
import { makeCamera, updateCamera, offscreenIndicators, worldToScreen } from './camera.js';
import { makeLightmap, renderLighting, gatherLights } from './lighting.js';
import { drawNode, drawCreature, drawPlayer } from './sprites.js';
import { drawHUD } from './hud.js';
import { makeAudio, unlockAudio, sfxDawn } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = readShotParams();
const rng = makeRng(params.seed);

const state = {
  seed: params.seed,
  rng,
  clock: makeClock(1),
  world: null,
  worldW: WORLD_W,
  worldH: WORLD_H,
  player: null,
  structures: [],
  creatures: [],
  particles: [],
  floaters: [],
  pickups: [],
  toasts: [],
  cam: makeCamera(),
  audio: makeAudio(),
  lightmap: makeLightmap(VIEW_W, VIEW_H),
  input: { keys: {}, mouseX: VIEW_W / 2, mouseY: VIEW_H / 2, mouseWX: 0, mouseWY: 0, dashQueued: false },
  gameOver: false,
  deathCause: '',
  nightKills: 0,
  spawnT: 5,
  daySpawnT: 4,
  justDawned: false,
  shake: 0,
  elapsed: 0,
  shot: params.shot,
};

function resetGame() {
  state.world = makeWorld(state.seed);
  const camp = state.world.camp;
  state.player = makePlayer(camp.x + 60, camp.y + 40);
  state.structures = makeStructures(camp.x, camp.y);
  state.creatures = [];
  state.particles = [];
  state.floaters = [];
  state.pickups = [];
  state.toasts = [];
  state.clock = makeClock(1);
  state.gameOver = false;
  state.deathCause = '';
  state.nightKills = 0;
  state.spawnT = 5;
  state.daySpawnT = 4;
  state.elapsed = 0;
  state.cam.x = clamp(state.player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  state.cam.y = clamp(state.player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  if (state.shot) applyShot(state.shot);
}

// ---- deterministic shot staging (?shot=...&seed=7) -----------------------------
function applyShot(name) {
  const p = state.player;
  const camp = state.world.camp;
  const brazier = state.structures[0];
  const sRng = makeRng(state.seed * 31 + name.length * 7);
  if (name === 'cover') {
    // Night 2, thin fog, lit base, keeper slashing a Gloom-Ray, Hulk at the wall.
    state.clock.t = DAY_LENGTH * 1 + DAY_LENGTH * 0.82;
    state.clock.day = 2; state.clock.phase = 'NIGHT'; state.clock.weather = 'FOG';
    p.hp = 76; p.hunger = 58;
    p.inv = { driftwood: 4, saltshard: 3, glowkelp: 2, shellplate: 2, crabmeat: 1, stew: 1, torch: 0 };
    brazier.fire = 64;
    state.structures.push(
      { type: 'barricade', x: camp.x - 120, y: camp.y - 60, hp: 160, maxHp: 160, fire: 0, cool: 0 },
      { type: 'barricade', x: camp.x - 130, y: camp.y + 40, hp: 120, maxHp: 160, fire: 0, cool: 0 },
      { type: 'barricade', x: camp.x - 60, y: camp.y - 120, hp: 160, maxHp: 160, fire: 0, cool: 0 },
      { type: 'ward', x: camp.x + 90, y: camp.y - 90, hp: 90, maxHp: 90, fire: 0, cool: 0, beam: { x: camp.x + 180, y: camp.y - 140, t: 0.3 } },
    );
    p.x = camp.x + 40; p.y = camp.y + 30;
    p.swingT = 0.16; p.swingDur = 0.28; p.swingAngle = 0.6;
    const ray = spawnCreature(state, 'ray', camp.x + 190, camp.y - 60);
    ray.hp = 14; ray.flashT = 0.14;
    state.floaters.push({ text: '-26', x: ray.x, y: ray.y - 52, t: 0.9, color: '#fff', big: true });
    const hulk = spawnCreature(state, 'hulk', camp.x - 210, camp.y - 40);
    hulk.telegraphT = 0.55;
    state.particles.push({ kind: 'flame', x: brazier.x, y: brazier.y - 30, t: 0.8, max: 0.8 });
  } else if (name === 'gather') {
    // Day 2 clear: mining a Saltshard node beside Glow-Kelp + Driftwood.
    state.clock.t = DAY_LENGTH * 1 + DAY_LENGTH * 0.1;
    state.clock.day = 2; state.clock.phase = 'DAY'; state.clock.weather = 'CLEAR';
    p.hp = 92; p.hunger = 74;
    p.inv = { driftwood: 2, saltshard: 1, glowkelp: 1, shellplate: 0, crabmeat: 0, stew: 0, torch: 0 };
    const node = state.world.nodes.find((n) => n.kind === 'saltshard');
    if (node) { node.x = p.x + 70; node.y = p.y - 20; node.hp = 1; }
    const kelp = state.world.nodes.find((n) => n.kind === 'glowkelp');
    if (kelp) { kelp.x = p.x + 150; kelp.y = p.y + 40; }
    const wood = state.world.nodes.find((n) => n.kind === 'driftwood');
    if (wood) { wood.x = p.x - 120; wood.y = p.y + 70; }
    const crab = spawnCreature(state, 'crab', p.x + 260, p.y - 60);
    crab.telegraphT = 0.3;
    state.floaters.push({ text: '+2 Saltshard', x: p.x + 70, y: p.y - 80, t: 1.2, color: '#eef3f6' });
    brazier.fire = 40;
    state.structures.push({ type: 'trap', x: camp.x + 220, y: camp.y + 150, hp: 80, maxHp: 80, fire: 0, cool: 0, yield: 1 });
  } else if (name === 'squall') {
    // Dusk + Salt Squall: low fire, ghost Prism-Ward, the kelp dilemma.
    state.clock.t = DAY_LENGTH * 1 + DAY_LENGTH * 0.55;
    state.clock.day = 2; state.clock.phase = 'DUSK'; state.clock.weather = 'SQUALL';
    p.hp = 84; p.hunger = 41;
    p.inv = { driftwood: 3, saltshard: 4, glowkelp: 3, shellplate: 2, crabmeat: 1, stew: 0, torch: 0 };
    p.buildSel = 2; // Prism-Ward ghost
    brazier.fire = 26;
    state.input.mouseWX = camp.x + 150; state.input.mouseWY = camp.y - 80;
    for (let i = 0; i < 26; i++) {
      state.particles.push({ kind: 'rain', x: camp.x + (sRng() - 0.5) * 900, y: camp.y + (sRng() - 0.5) * 600, t: 0.6, max: 0.6 });
    }
  } else if (name === 'dawn') {
    // Dawn fog, day 3: dash past a hulk slam, thrown harpoon crits a crab.
    state.clock.t = DAY_LENGTH * 2 + DAY_LENGTH * 0.02;
    state.clock.day = 3; state.clock.phase = 'DAWN'; state.clock.weather = 'FOG';
    p.hp = 68; p.hunger = 52;
    p.inv = { driftwood: 2, saltshard: 2, glowkelp: 1, shellplate: 1, crabmeat: 1, stew: 1, torch: 0 };
    p.dashT = 0.08;
    brazier.fire = 48;
    const bar = { type: 'barricade', x: camp.x - 100, y: camp.y - 40, hp: 120, maxHp: 160, fire: 0, cool: 0 };
    state.structures.push(bar);
    const hulk = spawnCreature(state, 'hulk', camp.x - 170, camp.y - 40);
    hulk.telegraphT = 0.8;
    state.particles.push({ kind: 'slamring', x: hulk.x, y: hulk.y, t: 0.5, max: 0.5 });
    state.floaters.push({ text: '-14 thorns', x: hulk.x, y: hulk.y - 60, t: 0.9, color: '#eef3f6' });
    const crab = spawnCreature(state, 'crab', camp.x + 220, camp.y + 60);
    crab.hp = 21;
    p.throw = { x: p.x + 60, y: p.y + 20, angle: 0.4, dist: 120 };
    state.floaters.push({ text: '-34 CRIT', x: crab.x, y: crab.y - 52, t: 0.9, color: '#ffd23e', big: true });
    state.pickups.push({ key: 'crabmeat', n: 1, x: crab.x + 20, y: crab.y + 10 });
    state.pickups.push({ key: 'shellplate', n: 1, x: crab.x - 16, y: crab.y + 14 });
    const trap = { type: 'trap', x: camp.x + 200, y: camp.y + 160, hp: 80, maxHp: 80, fire: 0, cool: 0, yield: 2 };
    state.structures.push(trap);
    state.toasts.push({ text: 'Tide-Trap yielded +2 Crabmeat', x: trap.x, y: trap.y - 60, t: 1.6, color: '#e4572e' });
  }
}

// ---- input ----------------------------------------------------------------------
const keyMap = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd' };
window.addEventListener('keydown', (e) => {
  unlockAudio(state.audio);
  if (e.code in keyMap) state.input.keys[keyMap[e.code]] = true;
  if (e.code === 'Space') { state.input.dashQueued = true; e.preventDefault(); }
  if (e.code === 'KeyF') fuelBrazier(state);
  if (e.code === 'KeyE') cookStew(state);
  if (e.code === 'KeyQ') craftHarpoon();
  if (e.code === 'KeyT') craftTorch();
  if (e.code === 'Digit6') eatItem(state, 'stew');
  if (e.code === 'Digit5') eatItem(state, 'crabmeat');
  if (e.code.startsWith('Digit')) {
    const n = Number(e.code.slice(5));
    if (n >= 1 && n <= 4) state.player.buildSel = n - 1;
  }
  if (e.code === 'KeyR' && state.gameOver) resetGame();
});
window.addEventListener('keyup', (e) => {
  if (e.code in keyMap) state.input.keys[keyMap[e.code]] = false;
});
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  state.input.mouseX = (e.clientX - r.left) * (VIEW_W / r.width);
  state.input.mouseY = (e.clientY - r.top) * (VIEW_H / r.height);
});
canvas.addEventListener('mousedown', (e) => {
  unlockAudio(state.audio);
  if (state.gameOver) { resetGame(); return; }
  if (e.button === 0) {
    // Left click: place selected structure if the ghost is valid and near a
    // buildable spot, otherwise swing the harpoon.
    const type = BUILD_ORDER[state.player.buildSel];
    const wx = state.input.mouseWX, wy = state.input.mouseWY;
    if (dist(wx, wy, state.player.x, state.player.y) < 190 && tryBuild(state, type, wx, wy)) return;
    swingHarpoon(state);
  } else if (e.button === 2) {
    throwHarpoon(state);
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function craftHarpoon() {
  const p = state.player;
  const c = { driftwood: 2, saltshard: 2, shellplate: 1 };
  if (Object.entries(c).every(([k, v]) => (p.inv[k] || 0) >= v)) {
    for (const [k, v] of Object.entries(c)) p.inv[k] -= v;
    p.hasHarpoon = true;
    state.toasts.push({ text: 'Crafted Barbed Harpoon', x: p.x, y: p.y - 56, t: 1.4, color: '#d9a441' });
  }
}
function craftTorch() {
  const p = state.player;
  if ((p.inv.driftwood || 0) >= 1 && (p.inv.glowkelp || 0) >= 1 && !p.hasTorch) {
    p.inv.driftwood -= 1; p.inv.glowkelp -= 1;
    p.hasTorch = true;
    state.toasts.push({ text: 'Crafted Wick-Torch', x: p.x, y: p.y - 56, t: 1.4, color: '#f2c96b' });
  }
}

// ---- update ---------------------------------------------------------------------
function update(dt) {
  state.elapsed += dt;
  const clock = state.clock;
  state.justDawned = tickClock(clock, dt, state.rng);
  if (state.justDawned) {
    dawnRespawn(state.world, state.rng, 5);
    sfxDawn(state.audio);
  }
  state.input.mouseWX = state.cam.x + state.input.mouseX;
  state.input.mouseWY = state.cam.y + state.input.mouseY;
  updatePlayer(state, dt, state.input);
  updateStructures(state, dt);
  updateCreatures(state, dt);
  nightSpawner(state, dt);
  daySpawner(state, dt);
  updateCamera(state.cam, state.player.x, state.player.y, state.input.mouseWX, state.input.mouseWY, dt, WORLD_W, WORLD_H);
  state.shake = Math.max(0, state.shake - dt * 22);
  // Particles.
  for (const pt of state.particles) pt.t -= dt;
  state.particles = state.particles.filter((pt) => pt.t > 0);
  for (const f of state.floaters) { f.t -= dt; f.y -= 26 * dt; }
  state.floaters = state.floaters.filter((f) => f.t > 0);
  for (const t of state.toasts) { t.t -= dt; t.y -= 18 * dt; }
  state.toasts = state.toasts.filter((t) => t.t > 0);
}

// ---- render ---------------------------------------------------------------------
function render() {
  const clock = state.clock;
  const dark = darkness(clock);
  const stops = skyStops(clock);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, stops[0]); g.addColorStop(1, stops[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cam = state.cam;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, state.world, cam.x, cam.y, VIEW_W, VIEW_H, dark);
  // Nodes.
  for (const n of state.world.nodes) {
    if (n.x < cam.x - 80 || n.x > cam.x + VIEW_W + 80 || n.y < cam.y - 80 || n.y > cam.y + VIEW_H + 80) continue;
    drawNode(ctx, n, state.elapsed);
    if (n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(30,25,22,0.7)';
      ctx.fillRect(n.x - 20, n.y - 66, 40, 6);
      ctx.fillStyle = '#f4ead2';
      ctx.fillRect(n.x - 19, n.y - 65, 38 * (n.hp / n.maxHp), 4);
    }
  }
  // Structures, creatures, pickups, player — sorted by y for a 2.5D feel.
  const drawables = [];
  for (const s of state.structures) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, state.elapsed) });
  for (const cr of state.creatures) {
    drawables.push({
      y: cr.y,
      draw: () => {
        if (cr.flashT > 0) { ctx.save(); ctx.globalAlpha = 0.6; ctx.filter = 'brightness(2.2)'; }
        drawCreature(ctx, cr, state.elapsed);
        if (cr.flashT > 0) ctx.restore();
      },
    });
  }
  for (const pk of state.pickups) {
    drawables.push({
      y: pk.y,
      draw: () => {
        const bob = Math.sin(state.elapsed * 4 + pk.x) * 3;
        ctx.fillStyle = 'rgba(255,243,176,0.5)';
        ctx.beginPath(); ctx.arc(pk.x, pk.y - 10 + bob, 12, 0, 7); ctx.fill();
        ctx.fillStyle = '#1e1916';
        ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(pk.n > 1 ? `x${pk.n}` : '', pk.x + 14, pk.y - 8 + bob);
      },
    });
  }
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, state.elapsed, state.player.dir) });
  // Thrown harpoon.
  if (state.player.throw) {
    const th = state.player.throw;
    drawables.push({
      y: th.y,
      draw: () => {
        ctx.save(); ctx.translate(th.x, th.y); ctx.rotate(th.angle);
        ctx.strokeStyle = '#b87333'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(26, 0); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,240,200,0.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); c_move(ctx, -18, 0); ctx.stroke();
        ctx.restore();
      },
    });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  drawTelegraphs(ctx, state);
  // Particles.
  for (const pt of state.particles) drawParticle(ctx, pt);
  // Floating numbers + toasts (world space).
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = clamp(f.t, 0, 1);
    ctx.fillStyle = f.color;
    ctx.font = f.big ? 'bold 20px sans-serif' : 'bold 15px sans-serif';
    ctx.fillText(f.text, f.x, f.y);
  }
  for (const t of state.toasts) {
    ctx.globalAlpha = clamp(t.t, 0, 1);
    ctx.fillStyle = t.color;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  // Ghost build preview (skip while a shot is staged, except squall).
  if (!state.shot || state.shot === 'squall') drawGhost(ctx, state);
  // Rain streaks in a squall.
  if (clock.weather === 'SQUALL') drawRain(ctx, cam);
  // Fog drift.
  if (clock.weather === 'FOG') drawFog(ctx, cam);
  ctx.restore();
  // Night lightmap over everything world-space.
  renderLighting(state.lightmap, ctx, cam.x, cam.y, VIEW_W, VIEW_H, dark, gatherLights(state), state.elapsed);
  // Off-screen threat arrows.
  const inds = offscreenIndicators(cam, state.creatures);
  for (const ind of inds) {
    ctx.save();
    ctx.translate(ind.x, ind.y); ctx.rotate(ind.ang);
    ctx.globalAlpha = ind.pulse;
    ctx.fillStyle = ind.kind === 'ray' ? '#59e6d2' : '#e4572e';
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  drawHUD(ctx, state);
}

function c_move(c, x, y) { c.moveTo(x, y); c.lineTo(x + 44, y); }

function drawParticle(c, pt) {
  const k = pt.t / pt.max;
  if (pt.kind === 'ripple' || pt.kind === 'slamring') {
    c.strokeStyle = `rgba(127,212,201,${k * 0.9})`;
    c.lineWidth = 3;
    c.beginPath(); c.ellipse(pt.x, pt.y, 30 + (1 - k) * 90, 12 + (1 - k) * 30, 0, 0, Math.PI * 2); c.stroke();
  } else if (pt.kind === 'shard' || pt.kind === 'hit') {
    c.fillStyle = pt.color;
    c.globalAlpha = k;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + pt.t;
      c.fillRect(pt.x + Math.cos(a) * (1 - k) * 26 - 2, pt.y + Math.sin(a) * (1 - k) * 18 - 2, 4, 4);
    }
    c.globalAlpha = 1;
  } else if (pt.kind === 'build') {
    c.strokeStyle = `rgba(217,164,65,${k})`; c.lineWidth = 3;
    c.beginPath(); c.arc(pt.x, pt.y, (1 - k) * 60 + 10, 0, Math.PI * 2); c.stroke();
  } else if (pt.kind === 'flame') {
    c.fillStyle = `rgba(255,170,60,${k * 0.8})`;
    c.beginPath(); c.arc(pt.x, pt.y, 20 * k + 6, 0, 7); c.fill();
  } else if (pt.kind === 'rain') {
    c.strokeStyle = 'rgba(200,220,230,0.5)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(pt.x, pt.y); c.lineTo(pt.x - 14, pt.y + 30); c.stroke();
  }
}

function drawRain(c, cam) {
  c.save();
  c.strokeStyle = 'rgba(200,220,230,0.4)'; c.lineWidth = 1.5;
  const t = state.elapsed * 900;
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137 + t) % (VIEW_W + 60)) - 30;
    const y = ((i * 211 + t * 1.7) % (VIEW_H + 40)) - 20;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - 12, y + 26); c.stroke();
  }
  c.restore();
}

function drawFog(c, cam) {
  c.save();
  for (let i = 0; i < 5; i++) {
    const fx = ((i * 397 + state.elapsed * 12) % (VIEW_W + 400)) - 200;
    const fy = 120 + i * 130;
    const g = c.createRadialGradient(fx, fy, 10, fx, fy, 220);
    g.addColorStop(0, 'rgba(200,205,220,0.14)');
    g.addColorStop(1, 'rgba(200,205,220,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(fx, fy, 220, 0, 7); c.fill();
  }
  c.restore();
}

// ---- boot + loop ------------------------------------------------------------------
resetGame();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // In shot mode the scene is frozen: render one deterministic frame.
  if (state.shot) {
    render();
    return;
  }
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Keep the shot frame alive if the tab repaints (deterministic: same state).
if (state.shot) {
  setInterval(() => { if (state.shot) render(); }, 500);
}
