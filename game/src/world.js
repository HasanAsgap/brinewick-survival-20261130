// BRINEWICK — world.js
// World generation: seeded scatter of the 4 gatherable resources, shallow
// tide pools, a base camp, and pre-baked ground texture tiles. Nodes carry
// hit points so mining shows a damage bar and falling shards.

import { WORLD_W, WORLD_H, makeRng, rangeRng, clamp } from './config.js';
import { bakeGroundTiles } from './sprites.js';

export function makeWorld(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const world = {
    seed,
    tiles: bakeGroundTiles(),
    nodes: [],
    pools: [],
    camp: { x: WORLD_W / 2, y: WORLD_H / 2 },
    deco: [],
  };
  // Tide pools (shallow water where traps go).
  for (let i = 0; i < 9; i++) {
    world.pools.push({
      x: rangeRng(rng, 200, WORLD_W - 200),
      y: rangeRng(rng, 200, WORLD_H - 200),
      rx: rangeRng(rng, 90, 190),
      ry: rangeRng(rng, 55, 110),
    });
  }
  const kinds = ['driftwood', 'saltshard', 'glowkelp', 'crabnest'];
  const counts = { driftwood: 26, saltshard: 24, glowkelp: 22, crabnest: 12 };
  for (const kind of kinds) {
    for (let i = 0; i < counts[kind]; i++) {
      let x = 0, y = 0, ok = false, tries = 0;
      while (!ok && tries++ < 40) {
        x = rangeRng(rng, 90, WORLD_W - 90);
        y = rangeRng(rng, 90, WORLD_H - 90);
        ok = Math.hypot(x - world.camp.x, y - world.camp.y) > 260;
        if (ok) for (const n of world.nodes) if (Math.hypot(n.x - x, n.y - y) < 110) { ok = false; break; }
      }
      world.nodes.push({ kind, x, y, hp: kind === 'saltshard' ? 3 : 2, maxHp: kind === 'saltshard' ? 3 : 2, bob: rng() * 6 });
    }
  }
  // Decorative kelp tufts + shells far from camp.
  for (let i = 0; i < 70; i++) {
    world.deco.push({ x: rangeRng(rng, 60, WORLD_W - 60), y: rangeRng(rng, 60, WORLD_H - 60), s: rangeRng(rng, 0.5, 1.4), k: rng() });
  }
  return world;
}

export function nearestNode(world, x, y, maxDist) {
  let best = null, bestD = maxDist;
  for (const n of world.nodes) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

export function inPool(world, x, y) {
  for (const p of world.pools) {
    const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry;
    if (dx * dx + dy * dy < 1) return p;
  }
  return null;
}

export function removeNode(world, node) {
  const i = world.nodes.indexOf(node);
  if (i >= 0) world.nodes.splice(i, 1);
}

// Respawn a few nodes each dawn so the map never runs dry.
export function dawnRespawn(world, rng, count) {
  const kinds = ['driftwood', 'saltshard', 'glowkelp'];
  for (let i = 0; i < count; i++) {
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const x = clamp(world.camp.x + (rng() - 0.5) * 1400, 90, WORLD_W - 90);
    const y = clamp(world.camp.y + (rng() - 0.5) * 1100, 90, WORLD_H - 90);
    world.nodes.push({ kind, x, y, hp: kind === 'saltshard' ? 3 : 2, maxHp: kind === 'saltshard' ? 3 : 2, bob: rng() * 6 });
  }
}

export function drawGround(c, world, camX, camY, viewW, viewH, dark) {
  const tile = 256;
  const x0 = Math.max(0, Math.floor(camX / tile) * tile);
  const y0 = Math.max(0, Math.floor(camY / tile) * tile);
  for (let y = y0; y < camY + viewH + tile; y += tile) {
    for (let x = x0; x < camX + viewW + tile; x += tile) {
      const hash = ((x / tile * 7 + y / tile * 13) % 3 + 3) % 3;
      const img = hash === 0 ? world.tiles.mud : world.tiles.sand;
      c.drawImage(img, x, y);
    }
  }
  // Tide pools on top of the sand.
  for (const p of world.pools) {
    c.save();
    c.beginPath(); c.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); c.clip();
    c.drawImage(world.tiles.water, p.x - p.rx, p.y - p.ry, p.rx * 2, p.ry * 2);
    c.restore();
    c.strokeStyle = 'rgba(244,234,210,0.5)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); c.stroke();
  }
  // Decorative kelp + shells.
  for (const d of world.deco) {
    if (d.x < camX - 40 || d.x > camX + viewW + 40 || d.y < camY - 40 || d.y > camY + viewH + 40) continue;
    if (d.k < 0.6) {
      c.strokeStyle = 'rgba(232,134,46,0.55)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(d.x, d.y); c.quadraticCurveTo(d.x + 4, d.y - 14 * d.s, d.x + 8, d.y - 24 * d.s); c.stroke();
    } else {
      c.fillStyle = 'rgba(244,234,210,0.8)';
      c.beginPath(); c.arc(d.x, d.y, 3 * d.s, 0, 7); c.fill();
    }
  }
  if (dark > 0.25) {
    c.fillStyle = `rgba(10,14,34,${(dark - 0.25) * 0.35})`;
    c.fillRect(camX, camY, viewW, viewH);
  }
}
