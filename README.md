# BRINEWICK — Tidal Salt-Flats Survival

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/HasanAsgap/brinewick-survival-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/HasanAsgap/brinewick-survival-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete survival game for the make.fun bounty
[best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200).
You are the **Wick-Keeper**, shipwrecked on tidal salt-flats among amber-kelp
shoals. Gather by day, keep the Tide-Brazier lit by night — and spend
Glow-Kelp wisely, because it is food, fire and ward-material all at once.

## How to play

Serve locally and open in desktop Chrome:

```sh
node serve.ts
# http://localhost:8080
```

- **WASD** move (8-way) · **Space** Wade-Dash (i-frames + ripple)
- **Left click** harvest a node / swing the Barbed Harpoon toward the mouse
- **Right click** throw the harpoon (or cancel building)
- **F** burn Glow-Kelp into the Brazier (+35% FIRE) · **E** cook Kelp-Stew at a lit Brazier
- **1–4** pick a structure, click to place (ghost preview + effect radius)
- **Q** craft Barbed Harpoon · **T** craft Wick-Torch · **6** eat stew · **5** eat raw crabmeat
- **R** restart after death

## The world

- **4 resources:** Driftwood, Saltshard, Glow-Kelp, Shellplate / Crabmeat
- **4 structures:** Tide-Brazier, Salt-Barricade, Prism-Ward, Tide-Trap (dawn harvest)
- **3 creatures:** Mire-Crab (day, territorial), Gloom-Ray (night, fears light),
  Brine-Hulk (night, smashes structures)
- **3 weathers:** Clear, Salt Squall (Brazier burns 1.6× faster), Brine Fog (short sight)
- **4 phases:** Dawn / Day / Dusk / Night, shown on the brass Astrolabe in the HUD
- **The Kelp dilemma:** Glow-Kelp is stew, Brazier fuel and Prism-Ward material —
  the HUD marks all three uses with the same kelp icon, so the trade-off is
  always visible. Raw Crabmeat feeds you but poisons you; Kelp-Stew heals.

## Tech

- 14 source files, 0 external libraries, 0 build step, 0 network requests.
- All art is procedural canvas 2D (pre-baked texture tiles, 2.5D extrusion);
  all sound is synthesized WebAudio. Everything runs offline from `game/`.
- Deterministic screenshot hooks: `?shot=cover|gather|squall|dawn&seed=7`
  (see `SHOTS.md`).

## Credits

Built by HASAN ASGAP for make.fun. Original idea, art, sounds and names.
License: MIT.
