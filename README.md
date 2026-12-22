# BEMEA Christmas Quest: The Oxford Tower Mystery

*Two Offices. Ten Challenges. One Legendary Christmas Treasure.*

A first-person 3D Christmas adventure for the BEMEA team, built for desktop browsers.
It is fully playable, with ten levels across two fictionalised offices, 26 interactive colleagues, NOVA (the Christmas Copilot), a magical transformation of the offices as you progress, a cinematic finale, name + PIN saves you can continue later, and a shared leaderboard (once a backend is configured).

> Private internal experience. All story content, customers, invoices, figures and codes are fictional. Office layouts are creative interpretations, **not** the real Oxford Tower floor plans. Character appearances are fictional placeholders.

---

## What's new in v1.1 (BEMEA branding + party edition)

- **Real BEMEA logo** on the loading screen, main menu, reception wall (backlit, with a brand-colour glow), treasure-chamber wall, final score card and the downloadable screenshot. The source file is `src/assets/bemea-logo.png`; `src/brand/brand.js` builds a white-text version for dark screens automatically.
- **Brand palette everywhere:** the logo's four arc colours (#F24F22, #80BA00, #00A4EE, #FFB900) drive the fairy lights, fireworks, confetti, finale names, title and buttons.
- **Glowing 3D BEMEA arcs** on the reception desk light up one by one as players complete the Office 903 levels.
- **New finale moment:** giant brand arcs ignite around the logo in the treasure chamber ("Empowering Tomorrow!") before the chest opens.
- **Big-screen party leaderboard:** open the game with `?board` at the end of the address (for example `https://…/index.html?board`) on the TV at the Christmas party. It shows a podium and places 4–10, refreshes every 20 s, rotates through the four awards and makes new finishers glow.
- **Fixes:** a white haze could stay over the screen after skipping the intro; colleagues no longer repeat a problem after it is solved, and everyone has a party line once the treasure is found; the main menu fits shorter laptop screens.

## Characters, lighting and camera (v1.4)

- **People** are built in code as one skinned mesh each (`src/world/figure.js`) and animated live rather than from recorded clips (`src/world/character.js`): breathing, blinking, eye movement, typing, turning to greet you, talking with gestures, waving, and a walk cycle with planted feet. A lighter mesh on the same skeleton is used at a distance.
- **Workshop helpers**: elves Tinsel, Pepper and Nutmeg walk their rounds and wave. They are scenery, not colleagues, and have no part in the quest.
- **Light** (`src/world/postfx.js`): shadows that follow the player, contact shading, reflections on the marble floors, anti-aliasing and a colour grade.
- **Camera**: turns to whoever is speaking, narrows the lens and softens the background; footsteps, head movement and sprinting affect the view. Reduced motion in Settings switches these movements off.
- **Graphics setting**: *Auto* starts on Medium and measures the frame rate. A fast PC moves up to High; a slower one first draws the 3D view at 80% then 67% resolution with all effects, and only then falls back to Low (no effects). Menus and text always stay sharp.
- In the shaders use `textureLod`, not `texture2D`: the latter made Windows drivers evaluate every loop for every pixel and roughly doubled the frame time.

## Saving and continuing (v1.3)

Players choose a display name and a **4-digit PIN** when they start. Progress saves automatically, so they can simply close the game and later choose **Continue Game**, enter their name and PIN, and carry on where they stopped (the clock carries on too).

- On the same computer it works offline: each name has its own save, so colleagues can share a PC.
- With the Supabase leaderboard switched on, progress is also saved online, so a player can continue on **another computer**. The PIN is checked by the server and stored only as a bcrypt hash; after 8 wrong PINs a name is locked for 15 minutes.
- Only one computer at a time can carry on with a run: continuing on a new computer moves the run there.
- To unlock a name early, run `delete from public.pin_attempts where name_key = lower('<name>');` in the SQL editor.

## Stage mini-games (v1.2)

Each level's key is earned by solving one timed mini-game, themed on Microsoft business applications and modern work tools. Every colleague gets exactly the same puzzles (they are seeded), so times are comparable on the leaderboard.

| Level | Game | Theme |
|---|---|---|
| 1 | Word Hunt (guess a five-letter word in six tries) | Microsoft 365 |
| 2 | Four by Four (sort 16 tiles into four groups) | Dynamics 365 Finance |
| 3 | One-Stroke Route (one line through every square, numbers in order) | Warehouse picking |
| 4 | Mini Crossword | Power Platform |
| 5 | Word Hunt | Identity and access |
| 6 | Four by Four | Dynamics 365 Sales and Customer Insights |
| 7 | One-Stroke Route | Security sweep |
| 8 | Mini Crossword | Business Central |
| 9 | Word Hunt | Copilot Studio |
| 10 | Four by Four, grand finale | Microsoft 365, Power Platform, Azure |

The games can't be closed until solved, because the key depends on them. Each one has a hint button that always leads to a solution, at the normal hint cost (−100 points and that level's no-hint bonus). The crosswords are kept short (six everyday words) and show a word bank with every answer; each word turns green once it is right. Change the words, groups and clues in `src/game/stagegames.js`.

## Share it with the team (GitHub + Supabase)

1. **Leaderboard (Supabase, about 5 minutes).** Create a free project, open *SQL editor*, paste and run `supabase/schema.sql`. Then copy two values: the **Project URL** (Project home page, or *Connect*) and the **publishable key** (*Project Settings › API Keys*, starts with `sb_publishable_`). Never use a secret or service-role key. Supabase is retiring the older "anon" keys in early 2027; the game accepts either.
2. **GitHub repository.** Keep it **private** (it contains colleague names and roles). In *Settings › Secrets and variables › Actions › Secrets*, add `VITE_SUPABASE_URL` (the Project URL) and `VITE_SUPABASE_ANON_KEY` (the publishable key).
3. **Build.** Every push to `main` runs `.github/workflows/build.yml`: unit tests, then a build. No Node is needed on your laptop.
4. **Share.** Pick one:
   - **One file (simplest):** open the latest run under *Actions*, download the `bemea-christmas-quest` artifact and share `bemea-christmas-quest.html` in Teams or OneDrive. Colleagues double-click it; scores go to the shared leaderboard.
   - **Web link:** set the repository variable `DEPLOY_PAGES` to `true` and choose *Settings › Pages › Source: GitHub Actions*. Anyone with the link can open a GitHub Pages site, even from a private repository, so treat the link as internal. For company sign-in, host `dist/` on Azure Static Web Apps restricted to the BEMEA Entra ID tenant instead (section 7).
5. **Party night:** put `…?board` on the big screen.
6. **Keep it awake:** free Supabase projects pause after about a week without activity. Open the dashboard or play one round the day before the party.

---

## 1. Quick start

| Goal | Command |
|---|---|
| Install | `npm install` |
| Develop (hot reload) | `npm run dev` → http://localhost:5173 |
| Production build (for hosting) | `npm run build` → `dist/` |
| One-file portable build | `npm run build:single` → `dist-single/index.html` (opens by double-click, no server needed) |
| Unit tests | `npm test` |
| End-to-end playthrough | `npm run build && python -m http.server 8765 -d dist & python tests/e2e.py shots` (needs Python Playwright + Chromium) |

Requirements: Node 18+ (tested on Node 24). The game runs in current desktop Chrome, Edge, Firefox and Safari with WebGL 2 and hardware acceleration.

## 2. Controls

| Key | Action |
|---|---|
| W A S D | Move |
| Mouse (pointer lock) / Arrow keys / mouse drag | Look around |
| Shift | Walk faster |
| E (or Space/Enter in dialogue) | Interact / continue |
| H | Hints (−100 points each) |
| M | Map |
| I | Inventory |
| Esc / P | Pause (settings, “I’m stuck”, restart level, restart adventure, reset save) |

Accessibility: arrow-key look, adjustable sensitivity and invert-Y, text size, reduced-motion mode, an optional golden objective beacon, keyboard-operable puzzles and menus (focus trap, visible focus), retry-anything puzzles, three progressive hints per level, and an “I’m stuck” teleport.

## 3. The ten levels

| # | Level | Location | Characters | Core mechanic | Reward |
|---|---|---|---|---|---|
| 1 | The Christmas Support Ticket | 903 Reception | Jilna | Scavenger hunt (3 clues + drawer envelope), ticket form, light sequence | Golden Key |
| 2 | The Dynamics 365 Finance Vault | 903 Operations | Altaf, Sohail | Ledger reconciliation + vault keypad | Silver Key |
| 3 | The Supply Chain Christmas Crisis | 903 Operations | Zeshan, Daniel | Scan-and-sort mini warehouse + dispatch | Emerald Key |
| 4 | The Power Platform Meltdown | 903 Operations | Tanver, Supriya, Muteeb, Shilpa P, Henna, Arslan | Rotate-the-pipes flow repair, e-Invoice validation, CRM matching | Sapphire Key |
| 5 | The Azure Christmas Cloud | 903 Finance & HR | Shilpa N, Swetha, Mubeen | Collect 3 fragments, colleague-role matching, latency-budget network routing | Crystal Key |
| 6 | Close the Christmas Deal | 903 Sales & Marketing | Clay, Fafroune, Angel, Tasneem, Fazil | Asset hunt, poster tile-swap, pipeline stage gates | Ruby Key |
| 7 | The Entra ID Elevator | 903 Lift lobby | NOVA | Hidden symbols + fictional 3-factor check + floor select | Diamond Key |
| 8 | The Business Central Christmas Rescue | 207 | Sairam, Akhil, Zakir, Jawad | Document hunt, order matching, stock reconciliation | Platinum Key |
| 9 | The HR and Legal Approval | 207 | Claire, Mir, Umair | Leave calculation, clause selection, approval ordering, secret code | Royal Key |
| 10 | The Legendary BEMEA Christmas Treasure | Secret chamber | NOVA | Key ordering + combined-clue final challenge → finale | Legendary Key |

Extras: 10 hidden presents (+100 each), four discoverable Easter eggs (Clay’s sales target, Sairam’s Santa hat, the Power BI delivery tracker, the Azure consumption alert), a surprise lift announcement, and NOVA’s occasional jokes.

## 4. Scoring (deterministic)

`total = max(0, 1000×levels + 250×levels-without-hints + 100×presents − 100×hints + completionBonus)`.
The completion bonus is 2,000 at 30:00 or faster, falls linearly to 0 at 90:00, and is awarded only when all 10 levels are completed. The clock keeps running during puzzles and the stage mini-games.
Leaderboard tie-break: higher score → fewer hints → faster time → earlier submission.
Time counts active play (dialogue and puzzles included; menus, pauses and cinematics excluded).

## 5. Architecture

```
src/
  main.js                  boot, menus, HUD, map, inventory, hints, pause, finale, test API (?test)
  config/employees.js      ONE record per employee (name, roles, look, optional GLB model)
  core/store.js            game state + localStorage save/settings
  core/scoring.js          pure scoring + tie-break rules (unit-tested, mirrored in SQL)
  core/audio.js            Web Audio synth: original music + all SFX (no audio files)
  world/kit.js             PBR materials, static-geometry batching, AABB colliders, prefabs
  world/textures.js        procedural canvas textures + live screen designs
  world/effects.js         sky, skyline, snow, holograms, data streams, fairy lights, NOVA, keys, particles
  world/figure.js          builds each person as one skinned mesh; two-bone IK for arms and legs
  world/character.js       live animation: idle/typing/talk/wave/celebrate, gaze, walking helpers
  world/postfx.js          scene pass: contact shading, floor reflections, depth of field, colour grade
  world/props.js           doors, drawers, signs, gifts, lift
  world/office903.js       Office 903 + anchors used by the level logic
  world/office207.js       Office 207 + secret treasure chamber
  game/game.js             engine: renderer, bloom, office loading, interaction, cinematics, lift transition, finale
  game/player.js           first-person controller + collision
  game/levels.js           objectives, hints, dialogue, interactions, completion moments for all 10 levels
  game/puzzles.js          reusable puzzle library (form, sequence, keypad, match, select, number, warehouse, pipes, network, poster, pipeline, identity, floor)
  leaderboard/leaderboard.js  Supabase RPC client + clearly-labelled local demo fallback
supabase/schema.sql        tables, RLS lockdown, server-side validation + scoring, admin snippets
tests/                     unit tests, Playwright end-to-end playthrough, screenshot tours
```

### Technology decisions (and deviations from the preferred stack)

| Preferred | Used | Why |
|---|---|---|
| Three.js | **Three.js r170** | Core renderer, PBR, shadows, bloom post-processing |
| GSAP | **GSAP 3** | Cinematic timelines, doors, vault, chest, lift |
| Vite | **Vite 6** | Build, plus a single-file build for easy private sharing |
| Web Audio API | **Web Audio API** | All music and SFX synthesised (original, no licensing risk) |
| Local storage | **localStorage** | Saves + settings |
| Supabase | **Supabase via PostgREST RPC (plain `fetch`)** | No SDK needed; all writes go through validated SQL functions |
| React Three Fiber, Drei, React, Zustand, Tailwind | **Not used** | An imperative Three.js engine with a small custom store and CSS kept the bundle small (~265 kB gzipped total), avoided version-compatibility risk, and made every system directly testable. The modules are separated so a later R3F port is possible. |
| Rapier physics | **Not used** | A first-person walk-around only needs wall collision; circle-vs-AABB collision is deterministic and was verified in tests. |
| GLB/GLTF assets | **Loader supported, procedural placeholders shipped** | No approved art or likeness assets exist yet. Set `model: 'models/<id>.glb'` in `employees.js` to swap in a rigged model (clips named Idle/Talk/Wave/Celebrate) with no gameplay changes. |

Performance design: static furniture merged into one draw call per material, instanced skyline/fairy lights, only one office in memory at a time (the lift transition disposes Office 903 and builds Office 207), distance-culled NPC animation, ~8 fps canvas-screen refresh, Low/Medium/High/Auto graphics (Auto drops to Low after measuring frame rate; software renderers start on Low).

## 6. Shared leaderboard setup (Supabase)

1. Create a Supabase project (the free tier is enough for an internal event). **Cost approval:** confirm the plan before using a paid tier.
2. In the SQL editor, run `supabase/schema.sql`.
3. Copy `.env.example` to `.env` and set:
   - `VITE_SUPABASE_URL` = your project URL
   - `VITE_SUPABASE_ANON_KEY` = the **anon public** key (never the service-role key)
4. Rebuild (`npm run build`). The leaderboard banner disappears when the backend is reachable.

Security model: RLS blocks direct table access; the browser can only call `start_run`, `submit_run`, `get_leaderboard`, `delete_my_entry`. The server records the start time, clamps the reported time between 4 minutes and the server-measured wall-clock time, recalculates the score, requires a per-run secret token, and rate-limits run starts. This deters casual tampering; it cannot stop someone determined to script a browser.
Privacy: only a self-chosen display name (2–24 characters) is stored. Players can remove their own entry from the final screen; admin removal snippets are at the end of `schema.sql`.

Without these variables the game uses a **local demonstration leaderboard** stored only in that browser, labelled “DEMONSTRATION MODE”, with sample rows tagged “Demo”.

## 7. Hosting for private sharing

`dist/` is a static site. Suitable options: Azure Static Web Apps (restrict access to the BEMEA Entra ID tenant via built-in authentication and role rules), SharePoint/Teams-linked internal hosting, or any static host behind company SSO. The page includes `noindex, nofollow`. The single-file build can also be shared directly (for example, through OneDrive or Teams); in that case the leaderboard works only if it was built with the Supabase variables.
**Do not deploy publicly without approval.**

## 8. Customising

- **Employees:** edit `src/config/employees.js` (names, roles, palette, `model`); desk positions are in `src/world/office*.js` and `NPC_PLACEMENTS` in `src/game/game.js`. Long roles wrap onto two lines on the name labels.
- **Dialogue and hints:** `src/game/levels.js`.
- **Puzzle answers/data:** `src/game/levels.js` and `src/game/puzzles.js`.
- **Layout:** `src/world/office903.js`, `src/world/office207.js`.
