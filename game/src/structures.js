// BRINEWICK — structures.js
// The 4 buildables: Tide-Brazier (light + cooking + burns Gloom-Rays),
// Salt-Barricade (wall that reflects thorn damage), Prism-Ward (light-beam
// turret that slows the Brine-Hulk), Tide-Trap (dawn harvest in shallows).
// Placement uses a ghost preview + effect radius; keys 1-4 select.

import { STRUCTURES, clamp, dist, rangeRng } from './config.js';
import { spendItems } from './player.js';
import { inPool } from './world.js';
import { sfxBuild } from './audio.js';

export const BUILD_ORDER = ['brazier', 'barricade', 'ward', 'trap'];

export function makeStructures(campX, campY) {
  return [
    { type: 'brazier', x: campX, y: campY, hp: 120, maxHp: 120, fire: 70, cool: 0 },
  ];
}

export function ghostValid(state, type, x, y) {
  if (dist(x, y, state.player.x, state.player.y) > 190) return false;
  for (const s of state.structures) if (dist(x, y, s.x, s.y) < 70) return false;
  if (type === 'trap' && !inPool(state.world, x, y)) return false;
  if (type === 'brazier') {
    for (const s of state.structures) if (s.type === 'brazier') return false; // one heart-fire
  }
  return true;
}

export function tryBuild(state, type, x, y) {
  const p = state.player;
  const def = STRUCTURES[type];
  if (!ghostValid(state, type, x, y)) return false;
  if (!spendItems(p, def.cost)) {
    state.toasts.push({ text: `Need ${costText(def.cost)}`, x: p.x, y: p.y - 56, t: 1.4, color: '#ff5a4a' });
    return false;
  }
  const s = { type, x, y, hp: def.hp, maxHp: def.hp, fire: type === 'brazier' ? 60 : 0, cool: 0, yield: 0 };
  state.structures.push(s);
  state.particles.push({ kind: 'build', x, y: y - 20, t: 0.6, max: 0.6, color: '#d9a441' });
  sfxBuild(state.audio);
  return true;
}

export function costText(cost) {
  return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
}

export function updateStructures(state, dt) {
  const clock = state.clock;
  const burn = dt * (clock.weather === 'SQUALL' ? 1.6 : 1) * 1.4;
  for (const s of state.structures) {
    if (s.type === 'brazier') {
      s.fire = clamp(s.fire - burn, 0, 100);
      // A lit Brazier scorches Gloom-Rays that come too close.
      if (s.fire > 10) {
        for (const cr of state.creatures) {
          if (cr.kind === 'ray' && dist(cr.x, cr.y, s.x, s.y) < 150) {
            cr.hp -= dt * 14;
            if (cr.hp <= 0) cr.dead = true;
          }
        }
      }
    }
    if (s.type === 'ward') {
      s.cool -= dt;
      if (s.cool <= 0) {
        // Beam the nearest night creature in range; slow hulks.
        let best = null, bestD = 260;
        for (const cr of state.creatures) {
          const d = dist(cr.x, cr.y, s.x, s.y);
          if (d < bestD) { best = cr; bestD = d; }
        }
        if (best) {
          s.cool = 1.4;
          s.beam = { x: best.x, y: best.y, t: 0.35 };
          best.hp -= 12;
          if (best.kind === 'hulk') best.slowT = 2.5;
          if (best.hp <= 0) best.dead = true;
          state.particles.push({ kind: 'hit', x: best.x, y: best.y - 16, t: 0.3, max: 0.3, color: '#fff3b0' });
        }
      }
      if (s.beam) { s.beam.t -= dt; if (s.beam.t <= 0) s.beam = null; }
    }
    if (s.type === 'trap') {
      s.yield = Math.min(3, s.yield + dt * 0.02); // fills overnight
    }
  }
  // Traps yield at dawn.
  if (state.justDawned) {
    for (const s of state.structures) {
      if (s.type === 'trap') {
        const n = 1 + Math.floor(rangeRng(state.rng, 0, 2));
        state.pickups.push({ key: 'crabmeat', n, x: s.x, y: s.y - 14 });
        state.pickups.push({ key: 'glowkelp', n: 1, x: s.x + 16, y: s.y });
        state.toasts.push({ text: `Tide-Trap yielded +${n} Crabmeat`, x: s.x, y: s.y - 60, t: 1.6, color: '#e4572e' });
      }
    }
  }
  // Remove destroyed structures (barricades crumble; the Brazier can be rebuilt).
  state.structures = state.structures.filter((s) => {
    if (s.hp > 0) return true;
    state.particles.push({ kind: 'build', x: s.x, y: s.y - 20, t: 0.7, max: 0.7, color: '#8a6b4a' });
    return false;
  });
}

export function drawStructure(c, s, t) {
  const { x, y, type } = s;
  if (type === 'brazier') {
    // Stone ring + copper bowl + flame.
    c.fillStyle = '#7a7568';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      c.beginPath(); c.arc(x + Math.cos(a) * 26, y + Math.sin(a) * 12, 7, 0, 7); c.fill();
    }
    c.fillStyle = '#b87333';
    c.beginPath(); c.ellipse(x, y - 8, 24, 12, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#1e1916'; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(x, y - 8, 24, 12, 0, 0, Math.PI * 2); c.stroke();
    if (s.fire > 2) {
      const fl = 0.8 + 0.2 * Math.sin(t * 11 + x);
      const fh = 18 + s.fire * 0.35;
      const g = c.createRadialGradient(x, y - 26, 2, x, y - 26, 44);
      g.addColorStop(0, 'rgba(255,200,90,0.85)');
      g.addColorStop(1, 'rgba(255,120,30,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y - 26, 44, 0, 7); c.fill();
      c.fillStyle = `rgba(255,${140 + Math.floor(60 * fl)},40,0.95)`;
      c.beginPath();
      c.moveTo(x - 10, y - 10);
      c.quadraticCurveTo(x - 12, y - 26 - fh * 0.5, x, y - 16 - fh);
      c.quadraticCurveTo(x + 12, y - 26 - fh * 0.5, x + 10, y - 10);
      c.closePath(); c.fill();
      // Kelp badge above the Brazier: the fuel dilemma, visible in-world.
      c.fillStyle = 'rgba(30,25,22,0.85)';
      c.beginPath(); c.roundRect(x - 30, y - 78, 60, 18, 6); c.fill();
      c.fillStyle = '#ff9a2e';
      c.font = 'bold 12px sans-serif'; c.textAlign = 'center';
      c.fillText(`KELP ${Math.round(s.fire)}%`, x, y - 65);
    } else {
      c.fillStyle = 'rgba(30,25,22,0.7)';
      c.font = 'bold 11px sans-serif'; c.textAlign = 'center';
      c.fillText('COLD — [F] FUEL', x, y - 52);
    }
  } else if (type === 'barricade') {
    c.save(); c.translate(x, y); c.rotate(0.2);
    c.fillStyle = '#eef3f6';
    c.beginPath(); c.moveTo(-26, 8); c.lineTo(-26, -18); c.lineTo(26, -18); c.lineTo(26, 8); c.closePath(); c.fill();
    c.strokeStyle = '#1e1916'; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#b8d4de';
    for (let i = -1; i <= 1; i++) {
      c.beginPath(); c.moveTo(i * 16 - 5, -18); c.lineTo(i * 16, -32); c.lineTo(i * 16 + 5, -18); c.closePath(); c.fill();
    }
    c.restore();
    if (s.hp < s.maxHp) {
      c.fillStyle = 'rgba(30,25,22,0.7)'; c.fillRect(x - 22, y - 48, 44, 6);
      c.fillStyle = '#7fc96b'; c.fillRect(x - 21, y - 47, 42 * (s.hp / s.maxHp), 4);
    }
  } else if (type === 'ward') {
    c.fillStyle = '#c9dbe8';
    c.beginPath();
    c.moveTo(x - 12, y); c.lineTo(x - 16, y - 34); c.lineTo(x, y - 58); c.lineTo(x + 16, y - 34); c.lineTo(x + 12, y);
    c.closePath(); c.fill();
    c.strokeStyle = '#1e1916'; c.lineWidth = 2.5; c.stroke();
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    c.fillStyle = `rgba(255,243,176,${0.6 + pulse * 0.4})`;
    c.beginPath(); c.arc(x, y - 40, 6, 0, 7); c.fill();
    if (s.beam) {
      c.strokeStyle = 'rgba(255,243,176,0.9)'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(x, y - 40); c.lineTo(s.beam.x, s.beam.y - 10); c.stroke();
    }
  } else if (type === 'trap') {
    c.strokeStyle = '#7a4a1f'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(x, y, 26, 14, 0, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(x - 26, y); c.lineTo(x + 26, y); c.stroke();
    c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x, y + 14); c.stroke();
    c.fillStyle = 'rgba(127,212,201,0.5)';
    c.beginPath(); c.ellipse(x, y, 20, 10, 0, 0, Math.PI * 2); c.fill();
  }
}

export function drawGhost(c, state) {
  const p = state.player;
  const type = BUILD_ORDER[p.buildSel];
  const x = state.input.mouseWX, y = state.input.mouseWY;
  const ok = ghostValid(state, type, x, y);
  const def = STRUCTURES[type];
  c.save();
  c.globalAlpha = 0.75;
  c.strokeStyle = ok ? '#7fc96b' : '#e4572e'; c.lineWidth = 2; c.setLineDash([6, 4]);
  c.beginPath(); c.arc(x, y, def.radius, 0, Math.PI * 2); c.stroke();
  c.setLineDash([]);
  c.fillStyle = ok ? 'rgba(127,201,107,0.35)' : 'rgba(228,87,46,0.35)';
  c.beginPath(); c.arc(x, y, 30, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = ok ? '#f4ead2' : '#ff8a7a';
  c.font = 'bold 13px sans-serif'; c.textAlign = 'center';
  c.fillText(`${def.name} — ${costText(def.cost)}`, x, y - 44);
  if (!ok && type === 'trap') c.fillText('Needs shallow water', x, y - 28);
}
