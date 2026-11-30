# SHOTS.md — BRINEWICK screenshot plan

Capture in desktop Chrome at **1280×800**, JPEG quality 88–90, each
**≤ 220 KiB**. Serve with `node serve.ts`, open the URL, wait for the
frozen shot frame, screenshot the canvas area only. No title screen, no
modal — every shot is real active gameplay. HUD must stay readable at
250×156 px (HP/Hunger bars 26 px tall, Astrolabe 104 px, slots 58×58 px).

| # | File | URL | Scene |
|---|------|-----|-------|
| 01 | `01-cover-night-brazier.jpg` | `http://localhost:8080/?shot=cover&seed=7` | COVER — Night 2, thin fog, indigo vs amber. Lit Tide-Brazier + 3 Salt-Barricades + Prism-Ward beaming. Keeper slashing a Gloom-Ray (−26). Brine-Hulk at the wall with slam ring. HP 76/100, HUNGER 58/100, WARM, FIRE 64%. |
| 02 | `02-day-gather-tide.jpg` | `http://localhost:8080/?shot=gather&seed=7` | Day 2, CLEAR. Keeper mining a Saltshard node (+2 Saltshard) beside Glow-Kelp and Driftwood. Mire-Crab with red charge cone. HP 92/100, HUNGER 74/100. |
| 03 | `03-dusk-squall-build.jpg` | `http://localhost:8080/?shot=squall&seed=7` | Day 2, DUSK, Salt Squall. Slanted rain, copper-purple sky. Brazier FIRE 26% (SQUALL 1.6×). Ghost preview of Prism-Ward + radius. Craft panel shows Glow-Kelp's 3 uses. HP 84/100, HUNGER 41/100. Prompt [F] Burn Kelp vs [E] Cook Stew. |
| 04 | `04-dawn-combat-trap.jpg` | `http://localhost:8080/?shot=dawn&seed=7` | Day 3, DAWN, Brine Fog. Wade-Dash past a Brine-Hulk slam ring (−14 thorn reflect). Thrown harpoon crits a Mire-Crab (−34 CRIT, drops Crabmeat + Shellplate). Tide-Trap harvest. HP 68/100, HUNGER 52/100. |

## Contact-sheet audit (before submit)

Lay the 4 shots out like the judge view (cover 768×480 on top, 3× 250×156
below) and check without zooming: HP/Hunger readable, day/night readable,
gathering visible, something built visible, a threat visible, the kelp
dilemma visible in shot 03. Re-shoot any shot that fails.
