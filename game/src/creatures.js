// BRINEWICK — creatures.js
// Three threats, three silhouettes, three telegraphs:
// Mire-Crab (day, territorial, red charge cone), Gloom-Ray (night, fears
// light, cyan eye-beam), Brine-Hulk (night, smashes structures, slam ring).

import { CREATURES, clamp, dist, angleTo, rangeRng } from './config.js';
import { hurtPlayer } from './player.js';
import { sfxSlam, sfxRay } from './audio.js';

export function spawnCreature(state, kind, x, y) {
  const def = CREATURES[kind];
  const cr = {
    kind, x, y, hp: def.hp, max: def.hp,
    speed: def.speed, damage: def.damage,
    state: 'hunt', stateT: 0, tx: x, ty: y,
    flashT: 0, hitStop: 0, slowT: 0, telegraphT: 0, slamT: 0,
    dead: false,
  };
  state.creatures.push(cr);
  return cr;
}

// Night spawner: threat scales with the night number.
export function nightSpawner(state, dt) {
  const clock = state.clock;
  if (clock.phase !== 'NIGHT' && clock.phase !== 'DUSK') return;
  state.spawnT -= dt;
  if (state.spawnT > 0) return;
  const night = clock.day;
  state.spawnT = Math.max(2.2, 7 - night * 0.7);
  const p = state.player;
  const ang = rangeRng(state.rng, 0, Math.PI * 2);
  const r = rangeRng(state.rng, 620, 820);
  const x = clamp(p.x + Math.cos(ang) * r, 40, state.worldW - 40);
  const y = clamp(p.y + Math.sin(ang) * r, 40, state.worldH - 40);
  if (clock.phase === 'DUSK') { spawnCreature(state, 'crab', x, y); return; }
  const roll = state.rng();
  if (night >= 3 && roll < 0.3) spawnCreature(state, 'hulk', x, y);
  else if (roll < 0.65) spawnCreature(state, 'ray', x, y);
  else spawnCreature(state, 'crab', x, y);
}

// Daytime crabs wander near their nests and defend them.
export function daySpawner(state, dt) {
  state.daySpawnT -= dt;
  if (state.daySpawnT > 0) return;
  state.daySpawnT = 9;
  const crabs = state.creatures.filter((c) => c.kind === 'crab').length;
  if (crabs >= 4) return;
  const nests = state.world.nodes.filter((n) => n.kind === 'crabnest');
  if (!nests.length) return;
  const nest = nests[Math.floor(state.rng() * nests.length)];
  spawnCreature(state, 'crab', nest.x + rangeRng(state.rng, -60, 60), nest.y + rangeRng(state.rng, -40, 40));
}

function nearestBrazierOrPlayer(state, cr) {
  const p = state.player;
  let bx = p.x, by = p.y, bd = dist(cr.x, cr.y, p.x, p.y), target = 'player';
  for (const s of state.structures) {
    if (s.type !== 'barricade' && s.type !== 'brazier') continue;
    const d = dist(cr.x, cr.y, s.x, s.y);
    if (d < bd) { bx = s.x; by = s.y; bd = d; target = s; }
  }
  return { x: bx, y: by, d: bd, target };
}

export function updateCreatures(state, dt) {
  const p = state.player;
  for (const cr of state.creatures) {
    if (cr.dead) continue;
    cr.flashT = Math.max(0, cr.flashT - dt);
    cr.slowT = Math.max(0, cr.slowT - dt);
    if (cr.hitStop > 0) { cr.hitStop -= dt; continue; }
    const spd = cr.speed * (cr.slowT > 0 ? 0.45 : 1);
    // Gloom-Rays flee bright Brazier light.
    if (cr.kind === 'ray') {
      let lit = null;
      for (const s of state.structures) {
        if (s.type === 'brazier' && s.fire > 25 && dist(cr.x, cr.y, s.x, s.y) < 210) { lit = s; break; }
      }
      if (lit || p.hasTorch) {
        const fx = lit ? lit.x : p.x, fy = lit ? lit.y : p.y;
        const a = angleTo(fx, fy, cr.x, cr.y);
        cr.x += Math.cos(a) * spd * dt;
        cr.y += Math.sin(a) * spd * dt;
        continue;
      }
    }
    const tgt = nearestBrazierOrPlayer(state, cr);
    const d = tgt.d;
    if (cr.kind === 'hulk' && tgt.target !== 'player' && d < 90) {
      // Telegraph the slam, then smash.
      cr.telegraphT += dt;
      if (cr.telegraphT > 0.9) {
        cr.telegraphT = 0;
        sfxSlam(state.audio);
        state.shake = 9;
        state.particles.push({ kind: 'slamring', x: cr.x, y: cr.y, t: 0.5, max: 0.5 });
        if (tgt.target !== 'player') {
          tgt.target.hp -= 40;
          state.floaters.push({ text: '-40', x: tgt.target.x, y: tgt.target.y - 50, t: 0.9, color: '#ff8a7a' });
          // Thorn reflect from salt barricades.
          if (tgt.target.type === 'barricade') {
            cr.hp -= 14;
            state.floaters.push({ text: '-14 thorns', x: cr.x, y: cr.y - 60, t: 0.9, color: '#eef3f6' });
            if (cr.hp <= 0) cr.dead = true;
          }
        }
        if (dist(p.x, p.y, cr.x, cr.y) < 110) hurtPlayer(state, cr.damage, cr.x, cr.y);
      }
      continue;
    }
    if (d > 46) {
      const a = angleTo(cr.x, cr.y, tgt.x, tgt.y);
      cr.x += Math.cos(a) * spd * dt;
      cr.y += Math.sin(a) * spd * dt;
      cr.telegraphT = 0;
    } else {
      // In range: telegraph then strike.
      cr.telegraphT += dt;
      const windup = cr.kind === 'crab' ? 0.5 : 0.7;
      if (cr.telegraphT > windup) {
        cr.telegraphT = 0;
        if (tgt.target === 'player') hurtPlayer(state, cr.damage, cr.x, cr.y);
        else {
          tgt.target.hp -= cr.damage;
          state.floaters.push({ text: `-${cr.damage}`, x: tgt.target.x, y: tgt.target.y - 50, t: 0.8, color: '#ff8a7a' });
        }
        if (cr.kind === 'ray') sfxRay(state.audio);
      }
    }
  }
  state.creatures = state.creatures.filter((c) => !c.dead);
}

// Telegraph overlays: red cone (crab), cyan eye-beam (ray), slam ring (hulk).
export function drawTelegraphs(c, state) {
  const p = state.player;
  for (const cr of state.creatures) {
    if (cr.telegraphT <= 0) continue;
    if (cr.kind === 'crab') {
      const a = angleTo(cr.x, cr.y, p.x, p.y);
      c.fillStyle = 'rgba(228,87,46,0.35)';
      c.beginPath();
      c.moveTo(cr.x, cr.y);
      c.arc(cr.x, cr.y, 90, a - 0.35, a + 0.35);
      c.closePath(); c.fill();
    } else if (cr.kind === 'ray') {
      c.strokeStyle = 'rgba(89,230,210,0.6)'; c.lineWidth = 3;
      c.setLineDash([8, 6]);
      c.beginPath(); c.moveTo(cr.x, cr.y - 8); c.lineTo(p.x, p.y - 10); c.stroke();
      c.setLineDash([]);
    } else if (cr.kind === 'hulk') {
      const prog = cr.telegraphT / 0.9;
      c.strokeStyle = `rgba(255,90,40,${0.4 + prog * 0.6})`; c.lineWidth = 4;
      c.beginPath(); c.arc(cr.x, cr.y, 40 + prog * 70, 0, Math.PI * 2); c.stroke();
    }
  }
}
