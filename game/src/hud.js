// BRINEWICK — hud.js
// Copper-and-driftwood HUD in the same art as the world (Neon fix #3):
// at most 18% of the screen, one-word bold labels, the middle 65% clean.
// Top-left: HP + HUNGER bars + status badge. Top-right: Astrolabe
// (sun/moon dial) + day + weather. Bottom: 7-slot hotbar + Build Dock.
// The Glow-Kelp dilemma is explicit: the same kelp icon marks Fuel, Stew
// and Ward in the Build/Craft Dock.

import { RESOURCES, STRUCTURES, BUILD_ORDER, CRAFT, clamp } from './config.js';
import { costText } from './structures.js';

const HOTBAR = ['driftwood', 'saltshard', 'glowkelp', 'shellplate', 'crabmeat', 'stew', 'torch'];

function panel(c, x, y, w, h) {
  c.fillStyle = 'rgba(46,32,18,0.82)';
  c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill();
  c.strokeStyle = '#b87333'; c.lineWidth = 3; c.stroke();
  c.strokeStyle = '#d9a441'; c.lineWidth = 1;
  c.beginPath(); c.roundRect(x + 3, y + 3, w - 6, h - 6, 6); c.stroke();
  // Brass rivets.
  c.fillStyle = '#d9a441';
  for (const [rx, ry] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) {
    c.beginPath(); c.arc(rx, ry, 2.5, 0, 7); c.fill();
  }
}

function bar(c, x, y, w, h, frac, fill, label, text) {
  c.fillStyle = 'rgba(20,14,8,0.9)';
  c.beginPath(); c.roundRect(x, y, w, h, 5); c.fill();
  c.fillStyle = fill;
  c.beginPath(); c.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4, 4); c.fill();
  c.strokeStyle = '#1e1916'; c.lineWidth = 2;
  c.beginPath(); c.roundRect(x, y, w, h, 5); c.stroke();
  c.fillStyle = '#f4ead2';
  c.font = 'bold 15px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillText(label, x + 8, y + h / 2 + 1);
  c.textAlign = 'right';
  c.fillText(text, x + w - 8, y + h / 2 + 1);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
}

export function drawIcon(c, icon, x, y, s) {
  c.save(); c.translate(x, y);
  if (icon === 'wood') {
    c.fillStyle = '#8a6b4a';
    c.beginPath(); c.roundRect(-s * 0.5, -s * 0.18, s, s * 0.36, 3); c.fill();
    c.strokeStyle = '#1e1916'; c.lineWidth = 2; c.stroke();
  } else if (icon === 'crystal') {
    c.fillStyle = '#eef3f6';
    c.beginPath(); c.moveTo(0, -s * 0.5); c.lineTo(s * 0.32, s * 0.3); c.lineTo(-s * 0.32, s * 0.3); c.closePath(); c.fill();
    c.strokeStyle = '#1e1916'; c.lineWidth = 2; c.stroke();
  } else if (icon === 'kelp') {
    c.strokeStyle = '#ff9a2e'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-s * 0.2, s * 0.4); c.quadraticCurveTo(0, 0, s * 0.2, -s * 0.45); c.stroke();
    c.fillStyle = '#ffb347';
    c.beginPath(); c.arc(s * 0.2, -s * 0.45, s * 0.14, 0, 7); c.fill();
  } else if (icon === 'shell') {
    c.fillStyle = '#c96f4a';
    c.beginPath(); c.arc(0, s * 0.1, s * 0.38, Math.PI, 0); c.closePath(); c.fill();
    c.strokeStyle = '#1e1916'; c.lineWidth = 2; c.stroke();
  } else if (icon === 'meat') {
    c.fillStyle = '#e4572e';
    c.beginPath(); c.ellipse(0, 0, s * 0.36, s * 0.26, 0.4, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#1e1916'; c.lineWidth = 2; c.stroke();
  } else if (icon === 'stew') {
    c.fillStyle = '#7a4a1f';
    c.beginPath(); c.arc(0, s * 0.08, s * 0.36, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#1e1916'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#ffb347';
    c.beginPath(); c.arc(0, s * 0.08, s * 0.24, 0, Math.PI * 2); c.fill();
  } else if (icon === 'torch') {
    c.strokeStyle = '#7a4a1f'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, s * 0.4); c.lineTo(0, -s * 0.2); c.stroke();
    c.fillStyle = '#f2c96b';
    c.beginPath(); c.arc(0, -s * 0.3, s * 0.2, 0, 7); c.fill();
  }
  c.restore();
}

function drawAstrolabe(c, clock, x, y, r) {
  // Brass ring, sun/moon dial showing phase + day.
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(46,32,18,0.85)';
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#d9a441'; c.lineWidth = 3;
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#b87333'; c.lineWidth = 1;
  c.beginPath(); c.arc(0, 0, r - 8, 0, Math.PI * 2); c.stroke();
  const phaseIdx = ['DAWN', 'DAY', 'DUSK', 'NIGHT'].indexOf(clock.phase);
  const ang = -Math.PI / 2 + (phaseIdx + clock.phaseT) * (Math.PI / 2);
  const px = Math.cos(ang) * (r - 18), py = Math.sin(ang) * (r - 18);
  if (clock.phase === 'NIGHT' || clock.phase === 'DUSK') {
    c.fillStyle = '#e8e4d4';
    c.beginPath(); c.arc(px, py, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(46,32,18,0.9)';
    c.beginPath(); c.arc(px + 4, py - 2, 7, 0, Math.PI * 2); c.fill();
  } else {
    c.fillStyle = '#f2c96b';
    c.beginPath(); c.arc(px, py, 10, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#f2c96b'; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      c.beginPath();
      c.moveTo(px + Math.cos(a) * 13, py + Math.sin(a) * 13);
      c.lineTo(px + Math.cos(a) * 17, py + Math.sin(a) * 17);
      c.stroke();
    }
  }
  c.fillStyle = '#f4ead2';
  c.font = 'bold 13px sans-serif'; c.textAlign = 'center';
  c.fillText(`DAY ${clock.day}`, 0, r + 16);
  c.font = 'bold 12px sans-serif';
  c.fillText(clock.phase, 0, r + 32);
  c.restore();
}

export function statusBadge(state) {
  const p = state.player;
  const clock = state.clock;
  if (p.hunger < 25) return { text: 'STARVING', color: '#e4572e' };
  if (clock.weather === 'SQUALL') return { text: 'SQUALL', color: '#7fb8d9' };
  const b = state.structures.find((s) => s.type === 'brazier');
  if (b && b.fire < 25) return { text: 'FIRE LOW', color: '#ff9a2e' };
  if (clock.phase === 'NIGHT') return { text: 'NIGHT', color: '#8fa3c9' };
  return { text: 'WARM', color: '#7fc96b' };
}

export function drawHUD(c, state) {
  const p = state.player;
  const clock = state.clock;
  const W = 1280, H = 800;
  // Top-left vitals.
  panel(c, 14, 12, 300, 96);
  bar(c, 26, 22, 276, 26, p.hp / p.maxHp, p.hp > 40 ? '#c96f4a' : '#e4572e', 'HP', `${Math.round(p.hp)}/100`);
  bar(c, 26, 54, 276, 26, p.hunger / p.maxHunger, p.hunger > 40 ? '#d9a441' : '#e4572e', 'HUNGER', `${Math.round(p.hunger)}/100`);
  const badge = statusBadge(state);
  c.fillStyle = badge.color;
  c.beginPath(); c.roundRect(26, 84, 96, 18, 6); c.fill();
  c.fillStyle = '#1e1916'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center';
  c.fillText(badge.text, 74, 97);
  const brazier = state.structures.find((s) => s.type === 'brazier');
  if (brazier) {
    c.fillStyle = '#f4ead2'; c.textAlign = 'left';
    c.fillText(`FIRE ${Math.round(brazier.fire)}%`, 132, 97);
    if (clock.weather === 'SQUALL') { c.fillStyle = '#7fb8d9'; c.fillText('1.6x', 196, 97); }
  }
  c.textAlign = 'left';
  // Top-right astrolabe + weather.
  drawAstrolabe(c, clock, W - 70, 64, 52);
  panel(c, W - 218, 128, 204, 30);
  c.fillStyle = '#f4ead2'; c.font = 'bold 14px sans-serif'; c.textAlign = 'center';
  c.fillText(`${clock.phase}  •  ${clock.weather}`, W - 116, 148);
  // Bottom hotbar (7 slots).
  const slot = 58, gap = 6;
  const bw = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
  const bx = (W - bw) / 2;
  const by = H - 76;
  panel(c, bx - 10, by - 10, bw + 20, slot + 20);
  HOTBAR.forEach((key, i) => {
    const x = bx + i * (slot + gap), y = by;
    c.fillStyle = 'rgba(20,14,8,0.85)';
    c.beginPath(); c.roundRect(x, y, slot, slot, 6); c.fill();
    c.strokeStyle = '#b87333'; c.lineWidth = 2; c.stroke();
    drawIcon(c, RESOURCES[key].icon, x + slot / 2, y + slot / 2 - 4, 30);
    c.fillStyle = '#f4ead2'; c.font = 'bold 14px sans-serif'; c.textAlign = 'right';
    c.fillText(String(p.inv[key] || 0), x + slot - 6, y + slot - 6);
    c.fillStyle = '#d9a441'; c.font = 'bold 10px sans-serif'; c.textAlign = 'left';
    c.fillText(String(i + 1), x + 4, y + 13);
  });
  // Build Dock: 4 structures, same kelp icon on Fuel / Stew / Ward.
  const dockW = 4 * 92 + 3 * 8;
  const dx = 14, dy = H - 178;
  panel(c, dx, dy, dockW + 20, 92);
  c.fillStyle = '#f4ead2'; c.font = 'bold 13px sans-serif'; c.textAlign = 'left';
  c.fillText('BUILD  [1-4]  •  LMB place  •  RMB cancel', dx + 12, dy + 18);
  BUILD_ORDER.forEach((type, i) => {
    const x = dx + 12 + i * 100, y = dy + 28;
    const def = STRUCTURES[type];
    const afford = Object.entries(def.cost).every(([k, v]) => (p.inv[k] || 0) >= v);
    c.fillStyle = p.buildSel === i ? 'rgba(217,164,65,0.35)' : 'rgba(20,14,8,0.6)';
    c.beginPath(); c.roundRect(x, y, 92, 52, 6); c.fill();
    c.strokeStyle = p.buildSel === i ? '#f2c96b' : '#b87333'; c.lineWidth = 2; c.stroke();
    c.fillStyle = afford ? '#f4ead2' : '#ff8a7a';
    c.font = 'bold 12px sans-serif'; c.textAlign = 'center';
    c.fillText(def.name, x + 46, y + 16);
    c.font = '11px sans-serif';
    c.fillText(costText(def.cost), x + 46, y + 34);
    // Kelp icon marks every recipe that spends Glow-Kelp.
    if (def.cost.glowkelp) drawIcon(c, 'kelp', x + 80, y + 46, 14);
  });
  // Craft strip: Harpoon / Torch / Stew — kelp icon again on Stew.
  const cx = W - 14 - 300, cy = H - 178;
  panel(c, cx, cy, 300, 92);
  c.fillStyle = '#f4ead2'; c.font = 'bold 13px sans-serif'; c.textAlign = 'left';
  c.fillText('CRAFT  [Q] Harpoon  [T] Torch', cx + 12, cy + 18);
  const crafts = [
    { label: 'Harpoon', cost: CRAFT.harpoon.cost, key: 'q' },
    { label: 'Torch', cost: CRAFT.torch.cost, key: 't' },
    { label: 'Stew (at Brazier)', cost: CRAFT.stew.cost, key: 'e' },
  ];
  crafts.forEach((cr, i) => {
    const y = cy + 34 + i * 18;
    const afford = Object.entries(cr.cost).every(([k, v]) => (p.inv[k] || 0) >= v);
    c.fillStyle = afford ? '#f4ead2' : '#ff8a7a';
    c.font = '12px sans-serif';
    c.fillText(`${cr.label}: ${costText(cr.cost)}`, cx + 12, y);
    if (cr.cost.glowkelp) drawIcon(c, 'kelp', cx + 282, y - 4, 13);
  });
  // Context prompts near the player.
  // Prompt bar sits above the hotbar (hotbar top edge is y=714), so it must
  // not overlap the slots.
  if (p.nearBrazier) {
    const b = p.nearBrazier;
    c.fillStyle = 'rgba(46,32,18,0.9)';
    const px = 640 - 190, py = 668;
    c.beginPath(); c.roundRect(px, py, 380, 30, 8); c.fill();
    c.strokeStyle = '#d9a441'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#f4ead2'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center';
    c.fillText('[F] Burn Kelp  (+35% FIRE)    [E] Cook Stew  (+45 HUNGER)', 640, py + 20);
    c.textAlign = 'left';
  }
  // Toasts + floating damage numbers (world-space, drawn by main.js).
  // Game over overlay.
  if (state.gameOver) {
    c.fillStyle = 'rgba(10,10,20,0.72)';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#f4ead2'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center';
    c.fillText('THE BRINE TOOK YOU', W / 2, H / 2 - 40);
    c.font = '20px sans-serif';
    c.fillText(state.deathCause || '', W / 2, H / 2 + 4);
    c.fillText(`You survived to Day ${clock.day} — ${state.nightKills || 0} creatures slain`, W / 2, H / 2 + 36);
    c.fillStyle = '#f2c96b'; c.font = 'bold 22px sans-serif';
    c.fillText('Press R to keep the wick lit', W / 2, H / 2 + 84);
    c.textAlign = 'left';
  }
}
