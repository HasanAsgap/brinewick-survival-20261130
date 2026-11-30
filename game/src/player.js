// BRINEWICK — player.js
// The Wick-Keeper: WASD 8-way movement, Space Wade-Dash (i-frames + ripple),
// LMB harvest / harpoon swing, RMB throw harpoon, F fuel Brazier, E cook,
// 1-4 build with ghost preview. Hunger drains; starving drains HP.

import { PLAYER, RESOURCES, clamp, dist } from './config.js';
import { nearestNode, removeNode } from './world.js';
import { sfxPickup, sfxSwing, sfxDash, sfxHurt, sfxCook, sfxBuild } from './audio.js';

export function makePlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, dir: 0, moving: false,
    hp: 100, hunger: 80, maxHp: 100, maxHunger: 100,
    inv: { driftwood: 3, saltshard: 2, glowkelp: 2, shellplate: 0, crabmeat: 0, stew: 0, torch: 0 },
    hasHarpoon: true, hasTorch: false,
    swingT: 0, swingDur: PLAYER.swingTime, swingAngle: 0,
    dashT: 0, dashCd: 0, invulnT: 0, hurtT: 0,
    throwCd: 0, throw: null, // flying harpoon {x,y,angle,dist}
    buildSel: 0, // 0..3 index into STRUCTURES order
    nearBrazier: null,
  };
}

export function addItem(p, key, n, state) {
  p.inv[key] = (p.inv[key] || 0) + n;
  state.toasts.push({ text: `+${n} ${RESOURCES[key].name}`, x: p.x, y: p.y - 56, t: 1.4, color: RESOURCES[key].color });
}

export function spendItems(p, cost) {
  for (const k of Object.keys(cost)) if ((p.inv[k] || 0) < cost[k]) return false;
  for (const k of Object.keys(cost)) p.inv[k] -= cost[k];
  return true;
}

export function hurtPlayer(state, dmg, sx, sy) {
  const p = state.player;
  if (p.invulnT > 0 || state.gameOver) return;
  p.hp = Math.max(0, p.hp - dmg);
  p.hurtT = 0.35;
  p.invulnT = 0.5;
  const a = Math.atan2(p.y - sy, p.x - sx);
  p.x += Math.cos(a) * 14; p.y += Math.sin(a) * 14;
  state.floaters.push({ text: `-${dmg}`, x: p.x, y: p.y - 60, t: 1, color: '#ff5a4a', big: true });
  state.shake = 7;
  sfxHurt(state.audio);
  if (p.hp <= 0) {
    state.gameOver = true;
    state.deathCause = 'The brine took the Keeper.';
  }
}

export function updatePlayer(state, dt, input) {
  const p = state.player;
  if (state.gameOver) return;
  const k = input.keys;
  let mx = (k.d ? 1 : 0) - (k.a ? 1 : 0);
  let my = (k.s ? 1 : 0) - (k.w ? 1 : 0);
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (len > 0) { mx /= len; my /= len; }
  // Dash.
  p.dashCd = Math.max(0, p.dashCd - dt);
  if (input.dashQueued && p.dashCd <= 0 && len > 0) {
    p.dashT = PLAYER.dashTime;
    p.dashCd = PLAYER.dashCooldown;
    p.invulnT = Math.max(p.invulnT, 0.22);
    p.vx = mx * PLAYER.dashSpeed; p.vy = my * PLAYER.dashSpeed;
    state.particles.push({ kind: 'ripple', x: p.x, y: p.y, t: 0.5, max: 0.5 });
    sfxDash(state.audio);
  }
  input.dashQueued = false;
  if (p.dashT > 0) {
    p.dashT -= dt;
  } else {
    const sp = PLAYER.speed;
    p.vx += (mx * sp - p.vx) * Math.min(1, dt * 10);
    p.vy += (my * sp - p.vy) * Math.min(1, dt * 10);
  }
  p.x = clamp(p.x + p.vx * dt, 30, state.worldW - 30);
  p.y = clamp(p.y + p.vy * dt, 30, state.worldH - 30);
  p.dir = Math.atan2(input.mouseWY - p.y, input.mouseWX - p.x);
  // Timers.
  p.swingT = Math.max(0, p.swingT - dt);
  p.invulnT = Math.max(0, p.invulnT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.throwCd = Math.max(0, p.throwCd - dt);
  // Hunger drains; starving eats HP.
  p.hunger = Math.max(0, p.hunger - dt * 0.55);
  if (p.hunger <= 0) { p.hp = Math.max(0, p.hp - dt * 2.2); if (p.hp <= 0 && !state.gameOver) { state.gameOver = true; state.deathCause = 'Starved on the salt-flats.'; } }
  else if (p.hunger > 60 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + dt * 0.6);
  // Thrown harpoon flight.
  if (p.throw) {
    const th = p.throw;
    th.x += Math.cos(th.angle) * 620 * dt;
    th.y += Math.sin(th.angle) * 620 * dt;
    th.dist += 620 * dt;
    let hit = false;
    for (const cr of state.creatures) {
      if (dist(th.x, th.y, cr.x, cr.y) < 34) {
        const crit = Math.random() < 0.25;
        damageCreature(state, cr, crit ? 34 : 26, crit);
        hit = true;
        break;
      }
    }
    if (hit || th.dist > 340) p.throw = null;
  }
  // Nearest lit Brazier for F/E prompts.
  p.nearBrazier = null;
  for (const s of state.structures) {
    if (s.type === 'brazier' && dist(p.x, p.y, s.x, s.y) < 130) { p.nearBrazier = s; break; }
  }
  // Magnet pickups.
  for (const pk of state.pickups) {
    const d = dist(p.x, p.y, pk.x, pk.y);
    if (d < 150) {
      const a = Math.atan2(p.y - pk.y, p.x - pk.x);
      pk.x += Math.cos(a) * (220 - d) * dt * 2.2;
      pk.y += Math.sin(a) * (220 - d) * dt * 2.2;
    }
    if (d < 26) {
      addItem(p, pk.key, pk.n, state);
      pk.dead = true;
      sfxPickup(state.audio);
    }
  }
  state.pickups = state.pickups.filter((pk) => !pk.dead);
}

// LMB: swing harpoon — harvests a node or hits a creature in the arc.
export function swingHarpoon(state) {
  const p = state.player;
  if (state.gameOver || p.swingT > 0) return;
  p.swingT = p.swingDur;
  p.swingAngle = p.dir;
  sfxSwing(state.audio);
  // Hit creatures in the arc.
  for (const cr of [...state.creatures]) {
    const d = dist(p.x, p.y, cr.x, cr.y);
    if (d > PLAYER.reach + 30) continue;
    let da = Math.atan2(cr.y - p.y, cr.x - p.x) - p.dir;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    if (Math.abs(da) < PLAYER.swingArc / 2 + 0.3) damageCreature(state, cr, PLAYER.harpoonDamage, false);
  }
  // Harvest the nearest node in reach.
  const node = nearestNode(state.world, p.x, p.y, PLAYER.reach + 26);
  if (node) {
    node.hp -= 1;
    state.particles.push({ kind: 'shard', x: node.x, y: node.y - 20, t: 0.5, max: 0.5, color: '#eef3f6' });
    if (node.hp <= 0) {
      harvestNode(state, node);
      removeNode(state.world, node);
    } else {
      state.floaters.push({ text: `${node.hp}/${node.maxHp}`, x: node.x, y: node.y - 60, t: 0.7, color: '#f4ead2' });
    }
  }
}

export function harvestNode(state, node) {
  const p = state.player;
  const yieldMap = { driftwood: ['driftwood', 2], saltshard: ['saltshard', 2], glowkelp: ['glowkelp', 2], crabnest: ['shellplate', 1] };
  const [key, n] = yieldMap[node.kind] || ['driftwood', 1];
  state.pickups.push({ key, n, x: node.x, y: node.y - 10 });
  if (node.kind === 'crabnest') state.pickups.push({ key: 'crabmeat', n: 1, x: node.x + 12, y: node.y });
  sfxPickup(state.audio);
}

// RMB: throw the harpoon (or cancel build ghost).
export function throwHarpoon(state) {
  const p = state.player;
  if (state.gameOver || p.throw || p.throwCd > 0 || !p.hasHarpoon) return;
  p.throw = { x: p.x, y: p.y, angle: p.dir, dist: 0 };
  p.throwCd = 0.9;
  sfxSwing(state.audio);
}

export function damageCreature(state, cr, dmg, crit) {
  cr.hp -= dmg;
  cr.flashT = 0.14;
  cr.hitStop = 0.04;
  const a = Math.atan2(cr.y - state.player.y, cr.x - state.player.x);
  cr.x += Math.cos(a) * (crit ? 26 : 14);
  cr.y += Math.sin(a) * (crit ? 26 : 14);
  state.floaters.push({ text: crit ? `-${dmg} CRIT` : `-${dmg}`, x: cr.x, y: cr.y - 52, t: 0.9, color: crit ? '#ffd23e' : '#fff', big: crit });
  state.particles.push({ kind: 'hit', x: cr.x, y: cr.y - 16, t: 0.3, max: 0.3, color: '#ffd23e' });
  state.shake = Math.max(state.shake, crit ? 6 : 3);
  if (crit) sfxCrit(state.audio); else sfxHit(state.audio);
  if (cr.hp <= 0) {
    cr.dead = true;
    state.nightKills = (state.nightKills || 0) + 1;
    const drops = cr.kind === 'crab' ? [['shellplate', 1], ['crabmeat', 1]] : cr.kind === 'ray' ? [['glowkelp', 1]] : [['saltshard', 2], ['shellplate', 1]];
    for (const [key, n] of drops) state.pickups.push({ key, n, x: cr.x + (Math.random() - 0.5) * 30, y: cr.y + (Math.random() - 0.5) * 20 });
  }
}

// F: burn Glow-Kelp (or Driftwood in a pinch) into the nearest Brazier.
export function fuelBrazier(state) {
  const p = state.player;
  const b = p.nearBrazier;
  if (!b) return;
  if ((p.inv.glowkelp || 0) > 0) {
    p.inv.glowkelp -= 1;
    b.fire = clamp(b.fire + 35, 0, 100);
    state.toasts.push({ text: 'Burned Glow-Kelp  +35 FIRE', x: p.x, y: p.y - 56, t: 1.4, color: '#ff9a2e' });
    sfxBuild(state.audio);
  } else if ((p.inv.driftwood || 0) > 0) {
    p.inv.driftwood -= 1;
    b.fire = clamp(b.fire + 18, 0, 100);
    state.toasts.push({ text: 'Burned Driftwood  +18 FIRE', x: p.x, y: p.y - 56, t: 1.4, color: '#8a6b4a' });
    sfxBuild(state.audio);
  }
}

// E: cook Kelp-Stew at a lit Brazier (1 Glow-Kelp + 1 Crabmeat).
export function cookStew(state) {
  const p = state.player;
  const b = p.nearBrazier;
  if (!b || b.fire < 5) return;
  if ((p.inv.glowkelp || 0) < 1 || (p.inv.crabmeat || 0) < 1) return;
  p.inv.glowkelp -= 1; p.inv.crabmeat -= 1;
  addItem(p, 'stew', 1, state);
  sfxCook(state.audio);
}

// Eat stew / raw crabmeat directly (keys 6/7 handled by HUD hotbar click too).
export function eatItem(state, key) {
  const p = state.player;
  if (key === 'stew' && (p.inv.stew || 0) > 0) {
    p.inv.stew -= 1;
    p.hunger = clamp(p.hunger + 45, 0, p.maxHunger);
    p.hp = clamp(p.hp + 30, 0, p.maxHp);
    state.toasts.push({ text: 'Kelp-Stew  +45 HUNGER  +30 HP', x: p.x, y: p.y - 56, t: 1.4, color: '#ffb347' });
    sfxCook(state.audio);
  } else if (key === 'crabmeat' && (p.inv.crabmeat || 0) > 0) {
    p.inv.crabmeat -= 1;
    p.hunger = clamp(p.hunger + 22, 0, p.maxHunger);
    p.hp = Math.max(0, p.hp - 10);
    state.toasts.push({ text: 'Raw Crabmeat  +22 HUNGER  -10 HP', x: p.x, y: p.y - 56, t: 1.4, color: '#e4572e' });
  }
}
