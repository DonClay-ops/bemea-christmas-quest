# Testing Report: BEMEA Christmas Quest

Date: 18 Dec 2026 · Build: v1.0.0 · Test environment: Linux container, headless Chromium (build 1228) with **software WebGL (SwiftShader)**, Node 24, Vite 6.

## Summary

- **End-to-end playthrough: 34/34 checks passed.** One automated run covered all ten levels from a new game to the final screen without page errors.
- **Unit tests: 8/8 passed** (scoring, clamping, completion bonus, tie-breaks, time format).
- **Builds:** `npm run build` and `npm run build:single` both succeed. The single-file build loads from `file://`.
- **Not verifiable here:** real-GPU performance, pointer-lock behaviour, audio output, and the live Supabase backend (no credentials were available). See section 3.

## 1. Successfully tested (automated)

| Area | What was verified | Result |
|---|---|---|
| Boot | Loads, main menu shows, software GL detected and Low quality selected | ✅ |
| New game | Name entry → intro cinematic (skippable) → play mode, Level 1 | ✅ |
| Movement | W moves forward; reception desk, locked door and window walls block; opened door lets the player through | ✅ |
| Levels 1–10 | Every step triggered through the same handler as pressing **E**; every puzzle solved by clicking its real buttons/inputs | ✅ all 10 |
| Keys | Each level awards its key; all 10 tracked in order | ✅ |
| Employees | All 18 Office 903 character placements (17 people; Shilpa has two role placements) and all 7 Office 207 employees respond | ✅ |
| Lift transition | Level 7 lift ride disposes Office 903 and loads Office 207 | ✅ |
| Hidden presents | All 10 collected; counter and score update | ✅ |
| Hints | Reveal costs 100 points; counter increments | ✅ |
| Save & resume | Page reload → Continue restores level, keys, office, presents | ✅ |
| Restart level | Clears only current-level flags, items and key; earlier keys kept | ✅ |
| Level 10 | Chamber entry trigger, key ordering, final challenge, finale sequence | ✅ |
| Final screen | Player, time, score (15,150 matches the unit-tested formula), hints, presents, rank, replay/screenshot/share buttons | ✅ |
| Leaderboard (demo) | Player appears; “DEMONSTRATION MODE” banner shown; sample rows tagged “Demo” | ✅ |
| UI | Map, inventory, pause, settings and how-to-play modals open and close | ✅ |
| Page errors | No uncaught exceptions or console errors during the full run | ✅ |

Visual checks: screenshots of the menu, all office areas, the transformed (mid-game) offices, and the treasure chamber were reviewed. Lighting/bloom haze and a camera-inside-tree finale angle were found and fixed.

## 2. Defects found and fixed during testing

1. Game crashed while building the menu background before a save existed → interactions are now registered only once a run exists.
2. Bloom washed out the whole scene → threshold, exposure and lighting retuned.
3. GSAP lag-smoothing slowed cinematics to a crawl on slow frames → disabled so timing follows real time.
4. The play timer used the clamped animation step, which would favour slow PCs → it now uses real elapsed time, capped at 1 s per frame so a background tab does not count.
5. A race let a scripted start happen before the menu appeared → the test hook is now exposed after the menu.
6. Level 10 lacked its chamber-entry trigger → added trigger zones.
7. Restarting Level 7 kept the Diamond Key → restarting a level now also removes that level’s key.
8. An Esc keypress could immediately close a just-opened pause menu → 400 ms guard added.
9. The finale camera sat inside the giant tree → repositioned.

## 3. Requires manual verification (could not be tested here)

| Item | Why | How to verify |
|---|---|---|
| Frame rate on target PCs | Only software rendering was available (about 1 fps, dominated by browser compositing, not by game code). **The 60 fps target has not been measured.** | Play on 2–3 typical BEMEA laptops in Chrome/Edge at Auto quality; open Settings to see the measured fps |
| Pointer lock, mouse look, “click to continue” | Headless browsers do not grant pointer lock | Click into the game, look around, press Esc (pause opens), then Resume |
| Audio | No audio device | Check music, footsteps, chimes, volume sliders and mute |
| Shared leaderboard | No Supabase credentials | Run `schema.sql`, set env vars, rebuild, complete two runs from different PCs, test “Remove my entry” |
| Firefox and Safari | Only Chromium was automated | Play through Level 1 and the lift transition |
| Emoji glyphs | The test machine has no emoji font (shown as boxes in screenshots) | Confirm emoji render on Windows/macOS |
| Puzzle UX by real players | Automated solving proves solvability, not clarity | A 2–3 person pilot; note where hints are used most |
| Overall duration (20–30 min target) | Needs human players | Time the pilot runs |

## 4. Known limitations

- Characters and offices are procedural, stylised placeholders. There is no skeletal animation yet: placeholder rigs use code-driven limb animation, while the GLB loader is ready for approved models.
- No ambient occlusion pass (omitted for performance); shadows are enabled on High only.
- The preferred React/R3F/Rapier/Zustand/Tailwind stack was not used (see README §5 for the rationale).
- Leaderboard anti-cheat is basic (server-side clamps, recalculation, tokens and rate limits); a determined user could still script the browser.
- Both office builders ship in one ~265 kB gzipped bundle; only one office is in GPU memory at a time.
- There is no way back from Office 207 to Office 903 (the story is one-way). Both appear on the map.
- Desktop only; touch controls are not implemented.

## 5. Suggested future improvements

Approved character models with recorded animations, voice-over for NOVA, an ambient-occlusion option on High, touch controls, Microsoft Entra ID sign-in on the hosting layer, and an admin page for the leaderboard.
