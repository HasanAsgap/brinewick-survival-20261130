// BRINEWICK — sprites.js
// All art is procedural canvas 2D. Neon fix #1: pre-baked offscreen texture
// tiles at startup, 2.5D vertical extrusion, warm dark outline (#1e1916) and
// a one-sided rim highlight on every object — never flat circles or boxes.

import { INK, PALETTE, makeRng } from './config.js';

// ---- pre-baked terrain tiles -------------------------------------------------
export function bakeGroundTiles() {
  const tiles = {};
  tiles.sand = bakeTile(256, (c, rng) => {
    c.fillStyle = '#e8dcc0'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const g = 200 + Math.floor(rng() * 40);
      c.fillStyle = `rgba(${g},${g - 18},${g - 70},0.5)`;
      c.fillRect(rng() * 256, rng() * 256, 1 + rng() * 3, 1 + rng() * 2);
    }
    // Salt cracks.
    c.strokeStyle = 'rgba(120,100,70,0.35)'; c.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      c.beginPath();
      let x = rng() * 256, y = rng() * 256;
      c.moveTo(x, y);
      for (let j = 0; j < 5; j++) { x += (rng() - 0.5) * 40; y += (rng() - 0.5) * 40; c.lineTo(x, y); }
      c.stroke();
    }
  });
  tiles.mud = bakeTile(256, (c, rng) => {
    c.fillStyle = '#8a6f52'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = `rgba(${60 + rng() * 40 | 0},${45 + rng() * 30 | 0},${30 + rng() * 20 | 0},0.5)`;
      c.beginPath(); c.arc(rng() * 256, rng() * 256, 1 + rng() * 3, 0, 7); c.fill();
    }
  });
  tiles.water = bakeTile(256, (c, rng) => {
    const g = c.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#5fb8ad'); g.addColorStop(1, '#2e7f8f');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      c.beginPath();
      const y = rng() * 256;
      c.moveTo(0, y);
      for (let x = 0; x <= 256; x += 16) c.lineTo(x, y + Math.sin(x / 30 + i) * 4);
      c.stroke();
    }
  });
  return tiles;
}

function bakeTile(size, draw) {
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const c = cv.getContext('2d');
  draw(c, makeRng(1234 + size));
  return cv;
}

// ---- shared drawing helpers --------------------------------------------------
export function outline(c) { c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = 'round'; }

// Draw an extruded 2.5D blob: top face + side wall + rim light on one side.
export function extrudeBlob(c, x, y, rx, ry, height, topColor, sideColor, rimColor) {
  c.fillStyle = sideColor;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI);
  c.rect(x - rx, y - height, rx * 2, height);
  c.fill();
  c.fillStyle = topColor;
  c.beginPath(); c.ellipse(x, y - height, rx, ry, 0, 0, Math.PI * 2); c.fill();
  outline(c);
  c.beginPath(); c.ellipse(x, y - height, rx, ry, 0, 0, Math.PI * 2); c.stroke();
  // Rim highlight, upper-left.
  c.strokeStyle = rimColor; c.lineWidth = 2;
  c.beginPath(); c.ellipse(x, y - height, rx - 1, ry - 1, 0, Math.PI * 0.9, Math.PI * 1.7); c.stroke();
}

// Contact shadow stretched with the sun (long at dawn/dusk, short at noon).
export function contactShadow(c, x, y, rx, sunAngle, dark) {
  const len = dark ? 10 : 26 - 14 * Math.abs(Math.cos(sunAngle));
  c.fillStyle = dark ? 'rgba(0,0,0,0.45)' : 'rgba(30,20,10,0.28)';
  c.beginPath();
  c.ellipse(x + Math.cos(sunAngle) * len * 0.5, y + 4, rx + len * 0.4, rx * 0.32, 0, 0, Math.PI * 2);
  c.fill();
}

// ---- resource node art --------------------------------------------------------
export function drawNode(c, node, t) {
  const { kind, x, y } = node;
  contactShadow(c, x, y, 26, 0.6, false);
  if (kind === 'driftwood') {
    c.save(); c.translate(x, y); c.rotate(-0.25);
    c.fillStyle = '#8a6b4a';
    c.beginPath(); c.roundRect(-34, -12, 68, 22, 9); c.fill(); outline(c); c.stroke();
    c.fillStyle = '#6b4f33';
    c.beginPath(); c.roundRect(-20, -16, 40, 8, 4); c.fill();
    c.strokeStyle = '#d9a441'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, -12, 30, 9, 0, Math.PI, Math.PI * 2); c.stroke();
    c.restore();
  } else if (kind === 'saltshard') {
    for (const [dx, h, w] of [[-14, 34, 12], [0, 48, 15], [15, 28, 11]]) {
      c.fillStyle = '#eef3f6';
      c.beginPath();
      c.moveTo(x + dx - w, y); c.lineTo(x + dx, y - h); c.lineTo(x + dx + w, y); c.closePath();
      c.fill(); outline(c); c.stroke();
      c.fillStyle = 'rgba(180,220,235,0.7)';
      c.beginPath(); c.moveTo(x + dx, y - h); c.lineTo(x + dx + w, y); c.lineTo(x + dx + w * 0.4, y - 4); c.closePath(); c.fill();
    }
  } else if (kind === 'glowkelp') {
    const sway = Math.sin(t * 1.4 + x * 0.05) * 6;
    for (let i = -1; i <= 1; i++) {
      const bx = x + i * 14;
      const glow = 0.5 + 0.5 * Math.sin(t * 2 + i * 2);
      c.strokeStyle = `rgba(255,154,46,${0.35 + glow * 0.4})`;
      c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(bx, y); c.quadraticCurveTo(bx + sway * 0.5, y - 30, bx + sway, y - 52 - i * i * -4); c.stroke();
      c.strokeStyle = '#e8862e'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(bx, y); c.quadraticCurveTo(bx + sway * 0.5, y - 30, bx + sway, y - 52); c.stroke();
    }
    c.fillStyle = 'rgba(255,179,71,0.9)';
    c.beginPath(); c.arc(x + sway, y - 54, 4 + Math.sin(t * 3) * 1.5, 0, 7); c.fill();
  } else if (kind === 'crabnest') {
    extrudeBlob(c, x, y, 30, 16, 14, '#a85a3a', '#6b3a26', '#e8a06a');
    c.fillStyle = '#1e1916';
    for (const dx of [-12, 0, 12]) { c.beginPath(); c.arc(x + dx, y - 16, 3, 0, 7); c.fill(); }
  }
}

// ---- creature art --------------------------------------------------------------
export function drawCreature(c, cr, t) {
  const { kind, x, y, hp, max } = cr;
  const wob = Math.sin(t * 6 + x) * 2;
  contactShadow(c, x, y, 24, 0.9, cr.kind === 'ray');
  if (kind === 'crab') {
    c.save(); c.translate(x, y + wob * 0.3);
    extrudeBlob(c, 0, 0, 26, 15, 12, '#c96f4a', '#7a3a22', '#f2a06a');
    // Six asymmetric legs.
    c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const yy = -6 + i * 6;
      c.beginPath(); c.moveTo(-20, yy); c.lineTo(-36, yy + 8); c.stroke();
      c.beginPath(); c.moveTo(20, yy); c.lineTo(36, yy + 8); c.stroke();
    }
    // One giant glowing claw.
    c.fillStyle = '#e4572e';
    c.beginPath(); c.arc(30, -8, 11, 0, 7); c.fill(); outline(c); c.stroke();
    c.fillStyle = '#ffd23e';
    c.beginPath(); c.arc(30, -8, 4, 0, 7); c.fill();
    // Eyes.
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(-8, -14, 4, 0, 7); c.arc(8, -14, 4, 0, 7); c.fill();
    c.fillStyle = INK;
    c.beginPath(); c.arc(-8, -14, 2, 0, 7); c.arc(8, -14, 2, 0, 7); c.fill();
    c.restore();
  } else if (kind === 'ray') {
    const flap = Math.sin(t * 4) * 8;
    c.save(); c.translate(x, y); c.globalAlpha = 0.85;
    c.fillStyle = '#2e4a6b';
    c.beginPath();
    c.moveTo(0, -14);
    c.quadraticCurveTo(34, -26 - flap, 44, 0);
    c.quadraticCurveTo(30, 16, 0, 10);
    c.quadraticCurveTo(-30, 16, -44, 0);
    c.quadraticCurveTo(-34, -26 - flap, 0, -14);
    c.fill(); outline(c); c.stroke();
    // Whip tail.
    c.strokeStyle = '#2e4a6b'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, 10); c.quadraticCurveTo(6, 34, -4 + Math.sin(t * 5) * 8, 52); c.stroke();
    // Three cyan eyes.
    c.fillStyle = PALETTE.cyanGlow;
    for (const dx of [-12, 0, 12]) { c.beginPath(); c.arc(dx, -4, 3.5, 0, 7); c.fill(); }
    c.restore();
  } else {
    // Brine-Hulk: barnacled rock golem, orange-magenta core cracks.
    c.save(); c.translate(x, y);
    extrudeBlob(c, 0, 0, 34, 24, 30, '#5a6b8f', '#333f5e', '#8fa3c9');
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    c.strokeStyle = `rgba(217,79,112,${0.5 + pulse * 0.5})`; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-14, -34); c.lineTo(-4, -22); c.lineTo(-12, -12); c.stroke();
    c.beginPath(); c.moveTo(12, -36); c.lineTo(6, -20); c.lineTo(16, -10); c.stroke();
    c.fillStyle = `rgba(255,120,60,${0.6 + pulse * 0.4})`;
    c.beginPath(); c.arc(0, -24, 6, 0, 7); c.fill();
    // Barnacle bumps.
    c.fillStyle = '#d9cfc0';
    for (const [dx, dy] of [[-22, -18], [20, -26], [26, -6], [-26, -4]]) {
      c.beginPath(); c.arc(dx, dy, 4, 0, 7); c.fill();
    }
    // Fists.
    c.fillStyle = '#46557a';
    c.beginPath(); c.arc(-34, 2, 11, 0, 7); c.arc(34, 2, 11, 0, 7); c.fill();
    outline(c);
    c.beginPath(); c.arc(-34, 2, 11, 0, 7); c.stroke();
    c.beginPath(); c.arc(34, 2, 11, 0, 7); c.stroke();
    c.restore();
  }
  // HP bar when hurt.
  if (hp < max) {
    c.fillStyle = 'rgba(30,25,22,0.7)';
    c.fillRect(x - 24, y - 62, 48, 7);
    c.fillStyle = hp / max > 0.5 ? '#7fc96b' : '#e4572e';
    c.fillRect(x - 23, y - 61, 46 * (hp / max), 5);
  }
}

// ---- the Wick-Keeper ------------------------------------------------------------
export function drawPlayer(c, p, t, aimAngle) {
  const { x, y } = p;
  const bob = Math.sin(t * 8) * (p.moving ? 2 : 0.5);
  contactShadow(c, x, y, 20, 0.6, false);
  c.save(); c.translate(x, y - bob * 0.4);
  // Copper lantern staff, swaying.
  const sway = Math.sin(t * 2.2) * 0.08;
  c.save(); c.rotate(sway);
  c.strokeStyle = '#7a4a1f'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(14, 6); c.lineTo(20, -44); c.stroke();
  const flick = 0.75 + 0.25 * Math.sin(t * 9);
  c.fillStyle = `rgba(242,201,107,${0.9 * flick})`;
  c.beginPath(); c.arc(20, -48, 8, 0, 7); c.fill();
  c.strokeStyle = INK; c.lineWidth = 2;
  c.beginPath(); c.arc(20, -48, 8, 0, 7); c.stroke();
  c.restore();
  // Storm hat.
  c.fillStyle = '#8a6b2e';
  c.beginPath(); c.ellipse(0, -34, 20, 6, 0, 0, Math.PI * 2); c.fill(); outline(c); c.stroke();
  c.beginPath(); c.moveTo(-11, -34); c.quadraticCurveTo(0, -58, 11, -34); c.closePath(); c.fill(); outline(c); c.stroke();
  // Rust-yellow robe, 2.5D extruded.
  extrudeBlob(c, 0, -6, 15, 10, 22, '#d9a441', '#8a6b1f', '#f2c96b');
  // Face + beard shadow.
  c.fillStyle = '#f4d9b0';
  c.beginPath(); c.arc(0, -30, 7, 0, 7); c.fill(); outline(c); c.stroke();
  // Harpoon arm toward aim.
  const ax = Math.cos(aimAngle), ay = Math.sin(aimAngle);
  c.strokeStyle = '#5a4632'; c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, -16); c.lineTo(ax * 20, -16 + ay * 20); c.stroke();
  // Swing arc smear.
  if (p.swingT > 0) {
    const prog = 1 - p.swingT / p.swingDur;
    const a0 = aimAngle - 1.1 + prog * 2.2;
    c.strokeStyle = 'rgba(255,240,200,0.85)'; c.lineWidth = 7;
    c.beginPath(); c.arc(0, -14, 46, a0 - 0.5, a0 + 0.5); c.stroke();
    c.strokeStyle = 'rgba(217,164,65,0.7)'; c.lineWidth = 3;
    c.beginPath(); c.arc(0, -14, 52, a0 - 0.4, a0 + 0.4); c.stroke();
  }
  // Harpoon in hand.
  c.save(); c.translate(ax * 22, -16 + ay * 22); c.rotate(aimAngle);
  c.strokeStyle = '#b87333'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-18, 0); c.lineTo(26, 0); c.stroke();
  c.fillStyle = '#eef3f6';
  c.beginPath(); c.moveTo(26, 0); c.lineTo(36, -5); c.lineTo(36, 5); c.closePath(); c.fill();
  c.restore();
  // Dash ripple.
  if (p.dashT > 0) {
    c.strokeStyle = 'rgba(127,212,201,0.8)'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(0, 4, 30 + (0.16 - p.dashT) * 120, 12, 0, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
}
