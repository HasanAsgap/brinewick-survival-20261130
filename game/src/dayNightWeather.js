// BRINEWICK — dayNightWeather.js
// The clock: 4 phases (DAWN / DAY / DUSK / NIGHT) and 3 weathers
// (CLEAR / Salt SQUALL / Brine FOG). Weather is mechanical, not decoration:
// SQUALL burns Brazier fuel 1.6x faster, FOG shrinks sight range.

import { DAY_LENGTH, PHASES, WEATHERS, clamp } from './config.js';

export function makeClock(seedDay = 1) {
  return {
    t: 0, // seconds since run start
    day: seedDay,
    phase: 'DAY',
    phaseT: 0, // 0..1 inside the current phase
    weather: 'CLEAR',
    weatherT: 0,
    weatherDur: 40,
    squallFuelMult: 1.6,
    fogSight: 0.55,
  };
}

// Advance the clock; returns true when a new day dawns.
export function tickClock(clock, dt, rng) {
  clock.t = dt + clock.t;
  const cycle = clock.t % DAY_LENGTH;
  const quarter = DAY_LENGTH / 4;
  const idx = Math.floor(cycle / quarter);
  const nextPhase = PHASES[idx];
  const day = Math.floor(clock.t / DAY_LENGTH) + 1;
  const dawned = day !== clock.day;
  clock.day = day;
  clock.phase = nextPhase;
  clock.phaseT = (cycle % quarter) / quarter;
  clock.weatherT += dt;
  if (clock.weatherT >= clock.weatherDur) {
    clock.weatherT = 0;
    clock.weatherDur = 30 + rng() * 35;
    // Nights lean foggy, days lean clear; squalls strike at dusk.
    const roll = rng();
    if (clock.phase === 'NIGHT') clock.weather = roll < 0.45 ? 'FOG' : roll < 0.7 ? 'SQUALL' : 'CLEAR';
    else if (clock.phase === 'DUSK') clock.weather = roll < 0.4 ? 'SQUALL' : roll < 0.75 ? 'FOG' : 'CLEAR';
    else clock.weather = roll < 0.6 ? 'CLEAR' : roll < 0.85 ? 'SQUALL' : 'FOG';
  }
  return dawned;
}

export function isNight(clock) { return clock.phase === 'NIGHT'; }
export function isDark(clock) { return clock.phase === 'NIGHT' || clock.phase === 'DUSK'; }

// 0 = full daylight, 1 = deep night. Drives sky tint + lightmap darkness.
export function darkness(clock) {
  if (clock.phase === 'DAY') return 0.08;
  if (clock.phase === 'DAWN') return 0.32 - 0.24 * clock.phaseT;
  if (clock.phase === 'DUSK') return 0.3 + 0.45 * clock.phaseT;
  return 0.86;
}

export function fuelMultiplier(clock) {
  return clock.weather === 'SQUALL' ? clock.squallFuelMult : 1;
}

export function sightMultiplier(clock) {
  if (clock.weather === 'FOG') return clock.fogSight;
  return isNight(clock) ? 0.62 : 1;
}

// Sky gradient stops for the current phase + weather.
export function skyStops(clock) {
  const fog = clock.weather === 'FOG';
  const squall = clock.weather === 'SQUALL';
  switch (clock.phase) {
    case 'DAWN': return fog ? ['#d9a08a', '#8a7a8a'] : ['#f2b27a', '#c97b8a'];
    case 'DAY': return squall ? ['#7fa8a0', '#5f8a8f'] : fog ? ['#b8c4b8', '#8fa08f'] : ['#7fd4c9', '#c9e8d4'];
    case 'DUSK': return squall ? ['#8a5a6b', '#4a3a5a'] : ['#e8862e', '#7a4a6b'];
    default: return fog ? ['#232a4a', '#141a33'] : ['#141a3a', '#0a0e22'];
  }
}

export function weatherLabel(clock) {
  if (clock.weather === 'SQUALL') return 'SQUALL';
  if (clock.weather === 'FOG') return 'FOG';
  return clock.phase;
}
