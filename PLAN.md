# Deep Architectural & Gameplay Plan — Turkey Escape Game (`turkey-run-game-01`)

> **Target Repository:** `/home/farizrafiqi/makefun-runner/repos/mf-turkey-run-game`  
> **Bounty:** `turkey-run-game-01` ($250 USDC) — *Make the best turkey escape game*  
> **Rules Reference:** `/home/farizrafiqi/makefun-runner/work/turkeyrun/turkey-run-game-01-kit/RULES.txt`  
> **Planner:** Gemini 4 Hydrogen (High) · **Executor Target:** Gemini 3.8 Flash (High)

---

## 0. Current Architecture & Judge-Criteria Gap Analysis

### 0.1 Current Codebase Audit
After inspecting `main.ts`, `serve.ts`, `game/index.html`, `game/src/*.js`, `shots.json`, and `screenshots/*`:

| File | Current State | Critical Issues & Gaps |
| :--- | :--- | :--- |
| [`main.ts`](main.ts) | Copies `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR ?? '/output'` and writes deterministic `dossier.json` via `vendor/makefun-game.ts`. | Works and conforms to Node 22 caps (`text_max_bytes: 163840`, `screenshots.max: 4`, `max_bytes: 262144`). Update header comment to reflect upgraded features. **Never modify `vendor/makefun-game.ts`.** |
| [`game/index.html`](game/index.html) | Minimal canvas wrapper (`#game`, `#status`) loading `./src/main.js`. | **Bug on line 9:** `#game { ... display: knife; ... }` (invalid CSS `display` value!). Title and `aria-label` still say `"Turkey Dodge"`. |
| [`game/src/config.js`](game/src/config.js) | Holds `FIELD` (`1280x720, groundY: 660`), `STEP = 1/60`, `PLAYER` (flat horizontal `speed: 580`), `KNIFE`, `FORK`, `OVEN`, `CORN`, `PUMPKIN`, `PALETTE`. | No physics constants for jump/gravity/double-jump/flutter/duck, no farmer pursuer tuning, no multi-biome farm-to-kitchen stage themes, no hitbox insets. |
| [`game/src/input.js`](game/src/input.js) | Tracks `ArrowLeft/A`, `ArrowRight/D`, `Space/Enter` (`ACTION_CONFIRM`), `P/Escape` (`ACTION_PAUSE`), `pointerdown`. | Lacks `Jump` (`ArrowUp/KeyW/Space`), `Duck/Hide` (`ArrowDown/KeyS`), `Gobble` (`KeyG`), `Mute` (`KeyM`), hold-state tracking for flutter glide, and jump-buffer/edge-trigger flags. |
| [`game/src/world.js`](game/src/world.js) | Static-ground dodger: items fall vertically from `y = -height`; turkey only moves on X axis; `overlaps(item, player)` uses full un-inset AABBs; `distance` increments blindly with `dt * 30`. | **Missing core competition requirements:** No Farmer pursuer, no jump/duck/flutter/hide mechanics, no stage transition from farmyard to kitchen, no cover objects, no screen-shake/particle event stream, unforgiving raw bounding-box collisions. |
| [`game/src/audio.js`](game/src/audio.js) | Basic single-oscillator cues (`playGobble`, `playCorn`, `playPowerup`, `playHit`, `playOven`, `playGameOver`, `playDodge`, `playEscapeVictory`). | No noise buffer generator (missing realistic **wing flaps**, **oven collision sizzle**, dust/rustle), no mute toggle, no `playJump` / `playDoubleJump` / `playSpotted`, simple single-oscillator `playGameOver` instead of rich dirge. |
| [`game/src/render.js`](game/src/render.js) | Single file doing background sunset gradient, 28 drifting leaves, ground strip, item shapes, turkey drawing, HUD, and overlay panels. | No parallax layers, no farmyard-to-kitchen visual progression, no Farmer character or search cone, no particle system, no screen shake, no turkey squash/stretch/flap/duck poses, no floating score/alert popups. |
| [`game/src/shots.js`](game/src/shots.js) & [`screenshots/`](screenshots/) | `shots.json` defines 3 shots (`1-start.jpg`, `2-play.jpg`, `3-end.jpg`). | **CRITICAL:** `screenshots/*.jpg` in the repo are still the **unmodified starter kit images** ("Turkey Dodge" dark navy screen)! Since the AI judge evaluates entries primarily from the 1,536-token screenshot contact sheet + source outline, leaving starter screenshots causes immediate loss. |

### 0.2 Alignment With `RULES.txt` Judge Criteria
The AI judge (`z-ai/glm-5.3-flash`, pairwise comparison via `dossier-view/v1` contact sheet + declaration outline) ranks entries strictly in priority order:

1. **Criterion 1 — Complete Turkey Escape Game (in Screenshots):** Must visibly depict a turkey escaping becoming Thanksgiving dinner, **chased by the farmer**, dodging **the oven and the carving knife** (plus forks), with a **title screen**, **run in play with HUD (score, distance, lives)**, and **end screen (caught or escaped) with restart**.
2. **Criterion 2 — Fun and Depth:** Escapes requiring skill and choices (**dodging, jumping, hiding, outrunning**), a **farmer who chases, searches, and corners** the turkey, dangers and stages that **grow harder from the farmyard to the kitchen**, and a reason to run again.
3. **Criterion 3 — Feel and Polish:** Responsive controls (coyote time, jump buffer, forgiving hitboxes), clear feedback when **spotted, hit, caught, or escaped**, procedural sound, clean menus, fair narrow-escape tuning.
4. **Criterion 4 — Look and Originality:** Original Thanksgiving art (turkey, farmer, farmyard, kitchen), coherent autumn palette, comic timing, instant readability even when shrunk on the contact sheet.
5. **Criterion 5 — Structure:** Source split into single-responsibility files under `game/src/` with descriptive file and function names (since the judge reads only the file list and top declarations).

### 0.3 Hard Gate & Submission Constraints
- **Zero Network Requests:** 100% static files under `game/` or `data:` URIs. No external fonts, images, audio, CDNs, `eval`, `new Function`, cookies, or service workers.
- **Deterministic Build:** `node main.ts` must produce byte-identical `/output/dossier.json` across two consecutive runs (`MAKEFUN_OUTPUT_DIR=out node main.ts`).
- **Caps:** `game/` <= 993 entries and 48 MiB; `screenshots/` holds **3 or 4** valid PNG/JPEG files (each <= 256 KiB, long side <= 1280px, short side >= 480px); `text_max_bytes <= 163840`.
- **Keep `vendor/makefun-game.ts` byte-for-byte unchanged.**
- **Finalist Playtest:** Top 3 entries are played offline in desktop Chrome by humans with keyboard and mouse — gameplay must feel crisp, fair, and fun in live play, not just in screenshots.

---

## 1. Core Gameplay & Physics (`player.js` + `input.js` + `config.js`)

Transform the game from a static-floor vertical dodger into a **side-scrolling 2D Escape Runner-Dodger** (`1280x720`, `groundY = 636`). The world scrolls leftward at a dynamic `scrollSpeed` (scaling with stage and sprint state) while the turkey navigates horizontally across the screen (`x` in `[160, 1140]`) and vertically through the air.

### 1.1 Controls & Input Buffering (`game/src/input.js`)
Support both **keyboard** and **mouse/pointer** seamlessly:
- **Horizontal Move (`direction()` -> `-1 | 0 | 1`):** `ArrowLeft` / `KeyA` (pull back / slow relative to scroll to dodge falling cleavers) and `ArrowRight` / `KeyD` (sprint forward to outrun farmer & catch corn).
- **Jump / Double Jump (`jumpPressed` edge-flag + `jumpHeld` state):** `ArrowUp`, `KeyW`, `Space` (during gameplay), or Left Mouse / Touch upper-playfield tap.
- **Flutter Glide (`jumpHeld`):** Holding `ArrowUp` / `KeyW` / `Space` / Mouse while descending (`vy > 0`) in mid-air activates **Flutter Glide**.
- **Duck / Crouch-Hide (`duckHeld`):** `ArrowDown`, `KeyS`, or Right Mouse / Touch lower-third hold (`preventDefault()` on `contextmenu` inside canvas).
- **One-shot Actions (bitflags in `takeActions()`):**
  - `ACTION_CONFIRM` (`Space`, `Enter`, or click on Title/Game Over panels)
  - `ACTION_PAUSE` (`KeyP`, `Escape`)
  - `ACTION_JUMP` (queued per frame for jump buffer)
  - `ACTION_MUTE` (`KeyM` or clicking HUD mute icon)
  - `ACTION_GOBBLE` (`KeyG` — comic turkey taunt!)
- Clear all held states on window `blur`.

### 1.2 Jump, Double Jump, Flutter Glide & Duck Physics (`game/src/player.js`)
Constants in `config.js` (`PHYSICS`):
```js
export const PHYSICS = {
  gravity: 1950,           // px/s^2
  fallGravityMult: 1.25,   // snappier descent when not fluttering
  jumpCutMult: 0.48,       // variable jump height if jump released while vy < 0
  jumpVelocity: -690,      // primary jump impulse (~122px peak height)
  doubleJumpVelocity: -590,// mid-air second jump (~89px boost)
  flutterMaxFall: 140,     // terminal vy while holding jump in air
  flutterGravity: 420,     // reduced gravity during flutter glide
  flutterMaxTime: 1.35,    // max continuous glide stamina per jump cycle (seconds)
  coyoteTime: 0.10,        // grace period after leaving ground/platform
  jumpBuffer: 0.12,        // early press buffer before landing
  maxAirJumps: 1,          // 1 double jump after leaving ground
  duckHeight: 28,          // crouched height (standing height = 54)
  standHeight: 54,
  baseWidth: 72,
  minX: 165,               // keeps room on left for pursuing Farmer
  maxX: 1150,
  moveSpeed: 490,          // horizontal steering speed (px/s)
  airControlMult: 0.92,
  duckSpeedMult: 0.65,
  stumbleSlowTime: 0.75,   // brief scroll slowdown after hit
};
```

**State & Step Rules (`stepPlayer(player, input, dt)`):**
1. **Grounded / Coyote Check:**
   - If `player.y >= FIELD.groundY - player.height`: snap `y`, `vy = 0`, `grounded = true`, `coyoteTimer = PHYSICS.coyoteTime`, `airJumpsLeft = PHYSICS.maxAirJumps`, `flutterTimeLeft = PHYSICS.flutterMaxTime`, `isFluttering = false`.
   - Else: `grounded = false`, `coyoteTimer = Math.max(0, coyoteTimer - dt)`.
2. **Duck / Crouch-Hide:**
   - Can duck on ground (`isDucking = input.duckHeld && grounded`) OR fast-fall in air (`if (input.duckHeld && !grounded && vy < 420) vy += 1400 * dt`).
   - Adjust `player.height` smoothly or immediately from bottom anchor (`bottom = player.y + player.height`; set `height = isDucking ? PHYSICS.duckHeight : PHYSICS.standHeight`; `player.y = bottom - player.height`) so feet never clip into the floor!
3. **Jump & Double Jump Execution (with `jumpBufferTimer`):**
   - On `ACTION_JUMP`, set `jumpBufferTimer = PHYSICS.jumpBuffer`.
   - If `jumpBufferTimer > 0`:
     - **Primary Jump** if `grounded || coyoteTimer > 0`: `vy = PHYSICS.jumpVelocity`, `grounded = false`, `coyoteTimer = 0`, `jumpBufferTimer = 0`, `isDucking = false`, squash/stretch `(scaleX = 0.78, scaleY = 1.26)`, emit `EVENT_JUMP` + dust puff + 3 feathers.
     - **Double Jump** else if `airJumpsLeft > 0`: `vy = PHYSICS.doubleJumpVelocity`, `airJumpsLeft -= 1`, `jumpBufferTimer = 0`, `isDucking = false`, squash/stretch `(scaleX = 0.82, scaleY = 1.22)`, emit `EVENT_DOUBLE_JUMP` + wing flap burst (6 feathers).
4. **Variable Jump Height & Flutter Glide:**
   - If `!input.jumpHeld && player.vy < -180`, apply `player.vy *= Math.pow(PHYSICS.jumpCutMult, dt * 15)` (or immediate `vy *= 0.55` once on release).
   - If `!grounded && input.jumpHeld && player.vy > 0 && player.flutterTimeLeft > 0`:
     - `player.isFluttering = true`
     - `player.flutterTimeLeft = Math.max(0, player.flutterTimeLeft - dt)`
     - `player.vy = Math.min(PHYSICS.flutterMaxFall, player.vy + PHYSICS.flutterGravity * dt)`
     - Increment `player.flapTimer`; every `0.14s` emit `EVENT_FLUTTER_FLAP` (triggers subtle wing-flap audio + 1 drifting feather).
   - Else:
     - `player.isFluttering = false`
     - `const g = player.vy > 0 ? PHYSICS.gravity * PHYSICS.fallGravityMult : PHYSICS.gravity;`
     - `player.vy += g * dt;`
5. **Squash & Stretch Recovery:**
   - Lerp `player.scaleX` and `player.scaleY` back to `1.0` at `10 * dt`. On landing (`wasInAir && grounded`), set `(scaleX = 1.26, scaleY = 0.74)` and emit dust puff.

### 1.3 Responsive Forgiving Hitboxes (`getPlayerHitbox`, `getObstacleHitbox`)
Never collide using raw visual sprites. Compute tight axis-aligned hitboxes:
- **Player Hurtbox (`getPlayerHitbox(player)`):**
  - Standing: inset `x + 14`, `y + 8`, `width - 28` (`44px`), `height - 10` (`44px`).
  - Ducking: inset `x + 12`, `y + 6`, `width - 24` (`48px`), `height - 8` (`20px`) — low enough to cleanly slip under high Farmer's Forks (`y = groundY - 68` to `groundY - 40`)!
- **Collectible Pickup Box (`getPlayerPickupBox(player)`):**
  - Expanded by `+10px` on all sides so grabbing Golden Corn mid-flutter feels generous and rewarding.
- **Obstacle Hurtboxes (`getObstacleHitbox(item)`):**
  - `KIND_OVEN`: inset `10px` left/right, `8px` top (rounded iron corners never snag unfairly).
  - `KIND_CLEAVER`: only the steel blade bottom 65% counts; handle top 35% is non-lethal (`y + height * 0.35`, inset `6px` X).
  - `KIND_FORK`: inset `5px` on prongs; wooden handle shaft is forgiving.

---

## 2. Dynamic Obstacles, Farmer Pursuer, Stages & Collectibles

### 2.1 Four Progressive Stages: Farmyard -> Kitchen (`config.js` + `world.js`)
Progress is measured in escape distance (`0m` to `ESCAPE_GOAL_DISTANCE = 2500m`, ~`55–65 seconds` of intense skill-based play at ~`42 m/s` base pace, faster when sprinting right):

| Stage | Distance | Biome Name | Visual Palette & Backdrop | Hazard Mix & Cover |
| :--- | :--- | :--- | :--- | :--- |
| **1** | `0–600m` | **Autumn Farmyard** | Amber sunset, red barn & silo, wooden rail fence, haybales | Haybale cover, Thrown Forks (high/low), occasional Falling Cleaver |
| **2** | `600–1300m` | **Harvest Orchard** | Deep orange dusk, scarecrows, apple/maple trees, corn rows | Rolling/Sliding Ovens, Wobbling & Thrown Forks, Cleavers, Barrel cover |
| **3** | `1300–1950m` | **Pantry Threshold** | Warm hearth twilight, stone archway, hanging pots & shelves | Heavy Drop Ovens (with shadow telegraph), Faster Cleavers, Combo Fork volleys |
| **4** | `1950–2500m` | **Grand Kitchen** | Fiery stove glow, checkered tile floor, banquet table silhouettes | Synchronized Oven + Cleaver + Fork gauntlets; final dash to **Freedom Door** at `2500m` |

### 2.2 The Farmer Pursuer AI (`game/src/farmer.js`)
Addresses Criterion 1 & 2 (*"chased by the farmer... a farmer who chases, searches and corners the turkey"*):
- **Properties:**
  - `gap` (`0..100` normalized distance behind turkey, starts at `68`, rendered on left edge `farmer.x` mapped inversely from `gap`, e.g., `gap = 70 -> x = 38`, `gap = 15 -> x = 140` closing in on turkey!).
  - `state`: `'CHASE' | 'SEARCH' | 'SURGE' | 'STUNNED'`
  - `searchAngle` / `beamActive`: Sweeps a warm yellow **Search Cone** ahead from the Farmer's lantern (`x` spanning `180px..520px`).
  - `alertMeter` (`0..1`): Builds rapidly when the turkey stands upright inside the Search Cone; **halts/decays** when the turkey **Ducks (`↓/S`) behind a Haybale/Barrel Cover (`isHidden = true`)** or sprints outside the beam!
  - **Spotted Trigger (`alertMeter >= 1`):** Enters `SURGE` for `2.6s`, emits `EVENT_SPOTTED`, flashes `"SPOTTED!"` above Farmer, speeds up gap closure, and hurls a telegraphed **Farmer's Fork**!
  - **Cornering & Catching:** Taking damage reduces `gap` by `-22` (plus `-1` feather life). If `lives <= 0` OR `gap <= 0`, Farmer lunges and catches the turkey -> `EVENT_OVER` (`"CAUGHT FOR DINNER!"`).
  - **Outrunning:** Running on the right side (`player.x > 640`) and chaining Golden Corn combos (`combo >= 3`) slowly pushes `gap` back up toward `85`!

### 2.3 Dynamic Obstacles & Interactive Cover (`game/src/obstacles.js`)
Pool-allocated (`POOL_SIZE = 80`) for zero GC pressure:

1. **Roasting Ovens (`KIND_OVEN`)** — two clear patterns:
   - `OVEN_SLIDE`: Cast-iron oven with glowing grate rolling/sliding left along `groundY - 56` (`width: 92, height: 56`, speed `340..460 px/s`). Forces **Jump** or **Double-Jump + Flutter** over top! Emits trailing orange embers & steam puffs.
   - `OVEN_DROP`: Drops from top (`y = -60`) onto a lane with a pulsing red-orange **ground shadow telegraph** (`0.55s` warning before rapid drop) — forces horizontal reposition!
2. **Falling Cleavers (`KIND_CLEAVER`)**:
   - Wide shiny steel butcher's cleaver (`width: 44..64, height: 48`) that pauses briefly at top (`y = 26`, `telegraphTimer = 0.35s`) with a vertical shimmer line before slicing down (`speed: 360..540 px/s` + slight leftward scroll drift). Forces horizontal weave or timed jump-between!
3. **Farmer's Forks (`KIND_FORK`)** — two distinct skill checks:
   - `FORK_THROWN`: Thrown horizontally from the Farmer on the left (or kitchen counter on right) at **head height (`groundY - 62`)** with glint trail. Rewards **Duck (`↓/S`)** underneath or high **Double-Jump** over!
   - `FORK_WOBBLE`: Falling fork oscillating horizontally via `sin(phase)` (`wobbleAmp: 42`).
4. **Cover Props (`KIND_COVER` — Haybale in Stage 1–2, Oak Barrel in Stage 3–4)**:
   - Non-lethal prop scrolling across ground (`width: 78, height: 46`).
   - Passing through while **Ducking (`isDucking`)** sets `player.isHidden = true` for that frame -> renders subtle stealth outline + `"HIDDEN!"` popup + `+10` stealth bonus + drains Farmer `alertMeter`!
5. **Golden Corn & Bonus Multiplier (`KIND_CORN`)**:
   - Spawned in **choreographed patterns** (3-cob jump arcs over ovens, low crouch-lane lines under forks, or high flutter-glide trails!).
   - Collecting corn increments `state.cornCount`, increments `state.combo` (up to **`x8` multiplier**!), refreshes `state.comboTimer` (`3.2s`), awards `25 * state.combo` points, and triggers escalating chime + golden sparkle burst!
   - Close-call dodges (passing within `CLOSE_DODGE_MARGIN = 26px` of an active hazard without colliding) award `+20 * state.combo`, refresh `comboTimer`, and emit `EVENT_DODGE` (`"CLOSE!"`).
6. **Golden Pumpkin Feather Shield (`KIND_PUMPKIN`)**:
   - Spawns every `9–13s` on an elevated arc; grants `5.0s` Feather Shield (absorbs 1 hit with shatter burst + `+100 * combo` + slight speed boost pushing the Farmer back!).

---

## 3. Web Audio API Soundscape (`game/src/audio.js`)

Completely procedural, zero external files, offline-safe, with a global `muted` toggle (`toggleMute()`, `isMuted()`) and shared master gain node (`masterGain` -> `ctx.destination`) plus a reusable `getNoiseBuffer(ctx)` (1-second white noise buffer cached once).

| Function | Trigger | Synthesis Recipe |
| :--- | :--- | :--- |
| `playGobble()` | Start game, `G` key, victory flourish | 3-burst FM-modulated turkey gobble: `triangle` carrier (`340->580->310->540->270 Hz` over `0.32s`) + `sine` LFO (`26 Hz` depth `45 Hz`) through `bandpass` filter (`Q = 2.5`) for authentic warbling gobble timbre. |
| `playJump()` | Ground jump | Crisp `sine` + `triangle` chirp (`240 Hz -> 520 Hz` in `0.09s`), fast `0.11s` exponential decay. |
| `playDoubleJump()` | Air jump | Higher airy dual chirp (`380 Hz -> 760 Hz` in `0.10s`) layered with short filtered noise puff (`bandpass 1200 Hz`, `0.08s`). |
| `playWingFlap()` | Flutter glide ticks (throttled every `0.14s`) | Filtered noise burst (`bandpass 650 Hz -> 320 Hz`, `Q = 1.4`, `0.09s`, gain `0.14`) + soft low `sine` thump (`130 Hz -> 70 Hz`) for authentic flapping wings! |
| `playDuck()` | Entering crouch/slide | Soft downward sweep (`sine 280 Hz -> 110 Hz` in `0.08s`, low gain `0.10`). |
| `playCorn(combo)` | Collecting Golden Corn | Harmonic bell chime: fundamental `sine` (`587.33 * (1 + (combo - 1) * 0.12)` Hz, capped `2.4x`) + octave `triangle` overtone (`2x`), bright `0.18s` decay. |
| `playPowerup()` | Golden Pumpkin Shield | Ascending 4-note Thanksgiving fanfare (`A4, C#5, E5, A5`) with warm `triangle` + detuned shimmer. |
| `playSpotted()` | Farmer `alertMeter` hits `1.0` | Urgent two-tone whistle/alarm (`sawtooth` through `lowpass 1800 Hz`: `660 Hz -> 880 Hz` over `0.18s`). |
| `playDodge()` | Close call near hazard | Clean aerodynamic whoosh (`bandpass` noise sweep `1800 Hz -> 400 Hz`, `0.13s`). |
| `playHitSizzle(isOven)` | Collision with Oven / Cleaver / Fork | **Dual-layer impact + sizzle:** (1) `sawtooth` punch (`200 Hz -> 55 Hz` in `0.22s`), PLUS (2) `highpass` (`2800 Hz`) white-noise **sizzle** (`0.38s` decay, louder & longer `0.50s` when `isOven === true`, evoking hot roasting pan hiss!). |
| `playGameOverDirge()` | Caught for dinner (`lives === 0` or `gap <= 0`) | Somber descending minor/diminished dirge: 4 slow voices (`D4, C#4, C4, G3` at `0.22s` steps) using `triangle` + low octave `sawtooth` filtered at `700 Hz` for solemn comedy. |
| `playVictoryFanfare()` | Escaping at `2500m` | Triumphant 6-note major fanfare (`C4, E4, G4, C5, E5, G5` + sustained `C6` chord) followed by a celebratory `playGobble()`! |

---

## 4. Visual Polish, Parallax & Particle Systems (`particles.js` + `backdrop.js` + `sprites.js` + `render.js`)

### 4.1 Object-Pooled Particle & Popup Engine (`game/src/particles.js`)
Pre-allocate `PARTICLE_POOL = 220` and `POPUP_POOL = 24` objects:
- **Particle Types:**
  - `'feather'`: Drawn as rotated curved plume (`quadraticCurveTo` + quill line) in `PALETTE.turkeyTail` colors; tumbles with sinusoidal flutter (`vx`, `vy`, `gravity: 240`, `drag: 0.96`, `spin`).
    - Jump: `4` feathers; Double-Jump: `7` feathers; Flutter tick: `1` feather; Hit: `18` dramatic exploding feathers!
  - `'dust'`: Soft expanding tan/cream circles on takeoff, landing, and ducking.
  - `'ember'`: Glowing orange/gold sparks rising from Roasting Ovens and on Oven collision sizzle (`additive`-style bright core).
  - `'sparkle'`: 4-point star particles on Golden Corn / Pumpkin pickup.
- **Floating World Popups (`spawnPopup(x, y, text, color, scale)`):**
  - Renders crisp outlined floating badges (`+75 x3!`, `CLOSE!`, `HIDDEN!`, `SHIELD!`, `SPOTTED!`) drifting upward (`vy = -55`) with fade-out.

### 4.2 Screen Shake & Impact Vignette (`particles.js` / `render.js`)
- Track `shakeTrauma` (`0..1`, decays at `2.6 * dt`).
- Offset camera transform before `drawField`:
  `ox = (Math.sin(elapsed * 73) * 14) * shakeTrauma * shakeTrauma`, `oy = (Math.cos(elapsed * 91) * 14) * shakeTrauma * shakeTrauma`.
- Trigger levels:
  - Hit / Caught: `shakeTrauma = 0.85` + brief crimson vignette flash (`flashAlpha = 0.45`).
  - Shield Shatter / Oven Drop Thud: `shakeTrauma = 0.50`.
  - Spotted Surge: `shakeTrauma = 0.25` + amber border pulse.

### 4.3 Multi-Layer Thanksgiving Autumn Parallax (`game/src/backdrop.js`)
Smoothly interpolates color themes (`lerpColor`) based on `state.distance`:
- **Layer 0 (Sky & Sun/Hearth):** Gradient sky + large glowing Harvest Moon/Sun (Farmyard/Orchard) transitioning into warm glowing brick hearth window (Kitchen).
- **Layer 1 (`0.12x` scroll):** Rolling distant autumn hills & silhouettes of harvest trees / pantry shelves.
- **Layer 2 (`0.35x` scroll):** Midground red wooden barn & silo (Stage 1), orchard & scarecrows (Stage 2), pantry arches & hanging copper pots (Stage 3), grand stove & banquet silhouettes (Stage 4).
- **Layer 3 (`0.65x` scroll):** Drifting maple/oak autumn leaves (`32` leaves, stage-tinted) + distant wooden fence posts or kitchen wainscoting.
- **Layer 4 (`1.0x` scroll):** Textured ground strip (`groundY = 636` to `720`) — autumn dirt & golden grass blades in Stages 1–2 transitioning to warm checkerboard kitchen tiles in Stages 3–4!
- **Freedom Gate Landmark (`2460m..2500m`):** Visible open barn/forest exit archway bathed in golden sunlight approaching from the right as player nears `2500m`!

### 4.4 Procedural Character & Hazard Art (`game/src/sprites.js`)
Keep all drawing code crisp and readable at thumbnail scale (remember the judge's contact sheet shrinks screenshots!):
- **Turkey (`drawTurkey`):** Bold silhouette with dark outline (`#1c0d04`, `2.5px`) so it pops against every background; squash/stretch transform around feet; animated leg stride; animated flapping wings when `isFluttering`; crouched tucked posture when `isDucking` (plus subtle translucent stealth tint when `isHidden`); panicked wide eye + sweat drop when Farmer is in `SURGE`; golden pulsing Feather Shield ring when `shield > 0`.
- **Farmer (`drawFarmer`):** Classic comic Thanksgiving farmer on the left (`overalls`, plaid shirt, wide-brim straw hat, bushy mustache, boots, swinging lantern casting a translucent golden/red **Search Cone** polygon!). Emits `"!"` alert badge above hat when `SURGE` triggers.
- **Hazards & Collectibles:** High-contrast outlines on Knives/Cleavers (gleaming steel bevel + wooden riveted handle), Forks (3 sharp tines + aim trail), Roasting Ovens (cast-iron frame, glowing fiery window with heat shimmer & ground shadow telegraph), Haybales/Barrels (clearly marked safe cover with subtle `"HIDE ↓"` cue in Stage 1), Golden Corn (bright glowing aura + green husk), Golden Pumpkin (warm halo).
- **Crisp HUD (`render.js`):**
  - **Top-Left:** Score + animated **Corn Multiplier Badge (`x1`..`x8`)** with decaying combo bar.
  - **Top-Center:** Stage Name (`Stage 1: Farmyard` .. `Stage 4: Kitchen`) + **Escape Progress Bar (`0m -> 2500m`)** with tiny turkey icon & Freedom icon at the end, plus **Farmer Proximity Warning Bar** when Farmer closes in!
  - **Top-Right:** Turkey Feather Lives (drawn as stylized feathers, not plain circles!) + Active Shield timer + Sound Mute icon (`[M]`).

---

## 5. File-by-File Implementation Spec & Step-by-Step Instructions

### 5.1 Target Modular File Structure (`game/src/`)
Splitting into clean, single-responsibility modules optimizes **Criterion 5 (Structure)** in the `dossier-view/v1` outline:

```text
mf-turkey-run-game/
├── main.ts                 (Keep existing buildDossier flow, update top comments)
├── serve.ts                (Unchanged static dev server)
├── shots.json              (Update to 4 shots: 1-title, 2-farmyard, 3-kitchen, 4-end)
├── vendor/
│   └── makefun-game.ts     (DO NOT TOUCH!)
├── screenshots/            (Regenerate 4 real 1280x720 JPEG renders <= 256 KiB each)
│   ├── 1-title.jpg         (Cover image: rich title screen over live farmyard chase)
│   ├── 2-farmyard.jpg      (Active run: turkey fluttering/jumping, farmer chasing, corn)
│   ├── 3-kitchen.jpg       (Stage 4 Kitchen climax: oven, cleavers, fork, shield, particles)
│   └── 4-end.jpg           (End screen: Escaped or Caught summary + Restart CTA)
└── game/
    ├── index.html          (Fix CSS `display: block`, update title & aria-label)
    └── src/
        ├── main.js         (Entry loop, fixed STEP=1/60, input->world->audio/particles/render)
        ├── config.js       (All constants: FIELD, PHYSICS, FARMER, HAZARDS, STAGES, PALETTE)
        ├── random.js       (Seeded mulberry32 PRNG - keep intact)
        ├── input.js        (Keyboard + pointer: move, jump/flutter, duck, pause, mute, gobble)
        ├── audio.js        (Web Audio procedural synthesizer + noise buffer + mute)
        ├── player.js       (Turkey physics: jump, double jump, flutter, duck, hitboxes)
        ├── farmer.js       (Farmer pursuer AI: chase, search cone, spot alert, surge, catch)
        ├── obstacles.js    (Pooled ovens, cleavers, forks, cover props, corn, pumpkins)
        ├── particles.js    (Pooled feathers, dust, embers, sparkles, popups, screen shake)
        ├── world.js        (Master simulation state, collisions, scoring, stage progression)
        ├── backdrop.js     (4-layer parallax farmyard-to-kitchen scenery & leaves)
        ├── sprites.js      (Turkey, Farmer, Hazards, Collectibles, Cover vector rendering)
        ├── render.js       (Canvas scaling, camera shake, HUD, Title/Pause/End overlays)
        └── shots.js        (Deterministic scripted staging for the 4 showcase screenshots)
```

### 5.2 Exact Execution Steps for Executor Agent (Gemini 3.8 Flash High)

Execute the steps below **in exact order**. Do not skip verification steps.

#### Step 1 — Fix `game/index.html` and Expand `game/src/config.js`
1. Edit [`game/index.html`](game/index.html):
   - Change `display: knife;` on line 9 to `display: block;`.
   - Update `<title>` to `Turkey Escape` and `<canvas id="game" aria-label="...">` to describe arrow/WASD movement, jump/flutter, duck/hide, and dodging the farmer, ovens, and cleavers.
2. Rewrite [`game/src/config.js`](game/src/config.js):
   - Set `FIELD = { width: 1280, height: 720, groundY: 636 }`.
   - Export `STEP = 1 / 60`, `LIVES = 3`, `ESCAPE_GOAL_DISTANCE = 2500`, `POOL_SIZE = 80`, `CLOSE_DODGE_MARGIN = 26`.
   - Export `PHYSICS` (Section 1.2), `FARMER_CFG` (`startGap: 68, maxGap: 92, baseCloseRate: 0.9, surgeCloseRate: 6.5, surgeDuration: 2.6, hitGapPenalty: 22, outrunRecoverRate: 3.2, searchCycle: 5.5, searchDuration: 2.2`).
   - Export `CLEAVER`, `FORK`, `OVEN`, `COVER`, `CORN`, `PUMPKIN`, `COMBO` (`timeout: 3.2, maxMultiplier: 8`).
   - Export `STAGES` array of 4 biome objects (`minDist`, `name`, `skyTop`, `skyBottom`, `hillFar`, `hillNear`, `ground`, `groundTrim`, `accent`, `scrollSpeed`).
   - Export cohesive `PALETTE` with high-contrast outlines (`outline: '#1a0c04'`) and `BEST_KEY = 'turkey-escape.best'`.

#### Step 2 — Upgrade Input & Audio (`game/src/input.js`, `game/src/audio.js`)
1. Rewrite [`game/src/input.js`](game/src/input.js):
   - Export bitflags: `ACTION_CONFIRM = 1`, `ACTION_PAUSE = 2`, `ACTION_JUMP = 4`, `ACTION_MUTE = 8`, `ACTION_GOBBLE = 16`.
   - Track `left`, `right`, `jumpHeld`, `duckHeld`, and `actions`.
   - Map `ArrowUp`/`KeyW`/`Space` -> `jumpHeld = true` + queue `ACTION_JUMP` on non-repeat `keydown` (and `Space`/`Enter` also queues `ACTION_CONFIRM`).
   - Map `ArrowDown`/`KeyS` -> `duckHeld = true`.
   - Map `KeyM` -> `ACTION_MUTE`, `KeyG` -> `ACTION_GOBBLE`, `KeyP`/`Escape` -> `ACTION_PAUSE`.
   - Handle `pointerdown` / `pointerup` / `pointercancel`: right-click (`button === 2`) or bottom-25% canvas touch sets `duckHeld`; left-click/tap queues `ACTION_CONFIRM` + `ACTION_JUMP` and sets `jumpHeld`. Add `contextmenu` `preventDefault()` on canvas.
   - Return `{ direction, isJumpHeld, isDuckHeld, takeActions }`.
2. Rewrite [`game/src/audio.js`](game/src/audio.js):
   - Maintain `audioCtx`, `masterGain`, `noiseBuffer`, and `muted` boolean (`toggleMute()`, `isMuted()`).
   - Implement `getNoiseBuffer(ctx)` once (`ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)` filled with deterministic/random white noise).
   - Implement all 12 procedural cues defined in **Section 3**: `initAudio`, `playGobble`, `playJump`, `playDoubleJump`, `playWingFlap`, `playDuck`, `playCorn`, `playPowerup`, `playSpotted`, `playDodge`, `playHitSizzle`, `playGameOverDirge`, `playVictoryFanfare`.

#### Step 3 — Implement Core Simulation Modules (`player.js`, `farmer.js`, `obstacles.js`, `particles.js`, `world.js`)
1. Create `game/src/player.js`:
   - Export `createPlayer()`, `resetPlayer(player)`, `stepPlayer(player, inputState, dt)`, `getPlayerHitbox(player)`, `getPlayerPickupBox(player)`.
   - Include `EVENT_JUMP`, `EVENT_DOUBLE_JUMP`, `EVENT_FLUTTER_FLAP`, `EVENT_LAND`, `EVENT_DUCK` bitflags (or define unified `EVENT_*` constants in `config.js` / `world.js` cleanly with no circular imports!). *Tip: put all `EVENT_*` and `KIND_*` constants in `config.js` to avoid any circular dependency!*
2. Create `game/src/farmer.js`:
   - Export `createFarmer()`, `resetFarmer(farmer)`, `stepFarmer(farmer, player, state, random, dt)`.
   - Implement `CHASE`, `SEARCH`, `SURGE` state machine, searchlight cone geometry (`getSearchCone(farmer)`), `alertMeter` buildup (blocked when `player.isHidden`), and callback/signal to trigger a thrown `FORK_THROWN` when entering `SURGE`.
3. Create `game/src/obstacles.js`:
   - Export `createPool()`, `resetPool(items)`, `spawnWave(items, state, random)`, `spawnThrownFork(items, farmerX, random)`, `stepItems(items, state, player, dt)`, `getObstacleHitbox(item)`.
   - Implement `KIND_CLEAVER` (with telegraph timer), `KIND_FORK` (`FORK_THROWN` & `FORK_WOBBLE`), `KIND_OVEN` (`OVEN_SLIDE` & `OVEN_DROP` with ground telegraph), `KIND_COVER` (Haybale/Barrel), `KIND_CORN` (spawned in arcs/lines of 3–5 cobs!), and `KIND_PUMPKIN`.
4. Create `game/src/particles.js`:
   - Export `createEffects()`, `resetEffects(fx)`, `spawnFeatherBurst(...)`, `spawnDustPuff(...)`, `spawnSizzleSparks(...)`, `spawnCollectSparkle(...)`, `spawnPopup(...)`, `addShake(fx, trauma, flashColor, flashAlpha)`, `stepEffects(fx, dt)`.
5. Rewrite [`game/src/world.js`](game/src/world.js):
   - Compose `player`, `farmer`, `items`, and `effects` into `createWorld(random)`.
   - Expose `state` (`player`, `farmer`, `items`, `effects`, `score`, `lives`, `stageIndex`, `stageName`, `distance`, `scrollSpeed`, `combo`, `comboTimer`, `maxCombo`, `cornCount`, `closeDodges`, `won`, `caughtByFarmer`, `elapsed`).
   - Run `step(dt, inputSnapshot, harmless)`: updates scroll speed, distance (`state.distance += scrollSpeed * dt / 10`), current stage (`0..3`), player physics, farmer AI, obstacle pool, cover stealth check (`player.isHidden`), collectible pickups, close-dodge bonuses, fair collision resolution (shield absorb -> invulnerability -> life loss + farmer gap penalty + `EVENT_HIT` / `EVENT_OVEN_HIT`), and win/lose checks (`distance >= ESCAPE_GOAL_DISTANCE` or `lives <= 0 || farmer.gap <= 0`).

#### Step 4 — Implement Layered Rendering (`backdrop.js`, `sprites.js`, `render.js`)
1. Create `game/src/backdrop.js`:
   - Export `createBackdrop()` with `drawBackdrop(context, state)` drawing the 4-layer stage-interpolated parallax (sky + sun/hearth, distant hills, barn/orchard/pantry/kitchen landmarks, drifting autumn leaves, scrolling ground/tiles, and approaching Freedom Gate near `2400m..2500m`).
2. Create `game/src/sprites.js`:
   - Export `drawTurkey(context, player, elapsed)`, `drawFarmer(context, farmer, elapsed)`, `drawObstacle(context, item, elapsed)`, `drawEffects(context, fx)`.
   - Ensure thick readable silhouettes, squash/stretch, wing flaps, crouched hide pose, Farmer searchlight cone + `"!"` alert indicator, oven fire glow & drop shadow telegraph, cleaver gleam, and crisp particles/popups.
3. Rewrite [`game/src/render.js`](game/src/render.js):
   - Compose `backdrop`, `sprites`, camera shake transform, color vignette flash, rich HUD (Score, Combo bar, Stage + Progress bar, Farmer proximity warning, Feather lives, Shield bar, Mute status), and polished semi-transparent Title, Pause, and Caught/Escaped End panels with clear controls and stats.

#### Step 5 — Wire Main Loop (`game/src/main.js`) & Screenshot Staging (`game/src/shots.js`, `shots.json`)
1. Rewrite [`game/src/main.js`](game/src/main.js):
   - Connect `createInput`, `createWorld`, `createRenderer`, `audio.js`, and `stageShot`.
   - Map world `events` to sound effects (`playJump`, `playDoubleJump`, `playWingFlap`, `playDuck`, `playCorn`, `playPowerup`, `playSpotted`, `playDodge`, `playHitSizzle`, `playGameOverDirge`, `playVictoryFanfare`) AND particle/shake effects (`spawnFeatherBurst`, `spawnSizzleSparks`, `addShake`).
   - Handle `?shot=<name>&seed=<n>` mode cleanly so deterministic screenshot rendering sets `window.__shotReady = true`.
2. Rewrite [`game/src/shots.js`](game/src/shots.js) and [`shots.json`](shots.json):
   - Define 4 distinct, compositionally rich shots in `shots.json`:
     1. `{ "name": "1-title.jpg", "query": "?shot=title&seed=7" }`
     2. `{ "name": "2-farmyard.jpg", "query": "?shot=farmyard&seed=14" }`
     3. `{ "name": "3-kitchen.jpg", "query": "?shot=kitchen&seed=28" }`
     4. `{ "name": "4-end.jpg", "query": "?shot=end&seed=42" }`
   - In `shots.js`, run the real simulation with a smart jump+duck+collect autopilot (or deterministic scripted inputs over the real `world.step`) so each screenshot captures genuine, peak-clarity gameplay:
     - `title`: Farmyard chase active in background with title card centered.
     - `farmyard`: Turkey mid-jump/flutter with feather trail, Farmer chasing with search cone on left, Golden Corn arc & Fork in air, active HUD (`x3` combo, distance, feathers).
     - `kitchen`: Stage 4 Kitchen (`distance >= 2000m`), Golden Pumpkin Shield active, Roasting Oven + Falling Cleaver + Thrown Fork, active sparks/feathers/popup!
     - `end`: Complete end screen (`ESCAPED TO FREEDOM!` or `CAUGHT FOR DINNER!` with high score, distance, corn count, max combo, and restart prompt).

#### Step 6 — Verification, Live Browser Playtest & Screenshot Capture
1. **Syntax & Static Verification:**
   - Parse all `.js` files under `game/src/` as ES modules (`node --check` on each file).
   - Verify zero external URLs (`http://`, `https://`, `//`) exist anywhere under `game/`.
   - Verify `vendor/makefun-game.ts` has zero git diff (`git diff vendor/makefun-game.ts`).
2. **Capture Real Screenshots in Headless/Desktop Chrome:**
   - Start `node serve.ts --port 8080` in the background.
   - Use Playwright / Chromium at `1280x720` viewport to open each URL in `shots.json`, wait for `window.__shotReady === true`, and capture `screenshots/1-title.jpg`, `2-farmyard.jpg`, `3-kitchen.jpg`, `4-end.jpg` (JPEG quality ~85 so each file is well under `262144` bytes and `1280x720`).
   - Visually inspect all 4 JPEGs! Verify:
     - `1-title.jpg` (Cover) shows Turkey, Farmer, Autumn Farmyard, clear title & controls at thumbnail size.
     - `2-farmyard.jpg` shows active jump/flutter, Farmer chase, obstacles, corn, and crisp HUD.
     - `3-kitchen.jpg` shows Stage 4 Kitchen transformation, Oven, Cleaver, Shield/particles, and HUD.
     - `4-end.jpg` shows complete End Screen with score, distance, lives/outcome, and restart prompt.
   - Remove any old starter screenshot files (`1-start.jpg`, `2-play.jpg`, `3-end.jpg`) if replaced by the new 4 names (`screenshots/` must hold **at most 4** files!).
3. **Interactive Playtest Check:**
   - Test actual keyboard/mouse inputs in browser on `http://localhost:8080`: confirm Title -> Start -> Jump/Double-Jump/Flutter -> Duck/Hide -> Audio init & Mute (`M`) -> Pause (`P`) -> End -> Restart all work without console errors.
4. **Dossier & Determinism Gate Check:**
   - Run `rm -rf out1 out2 && mkdir -p out1 out2 && MAKEFUN_OUTPUT_DIR=out1 node main.ts && MAKEFUN_OUTPUT_DIR=out2 node main.ts && cmp out1/dossier.json out2/dossier.json` and confirm exit code `0` (byte-identical determinism) and `dossier.json` size within limits.
   - Clean up temporary `out1`/`out2` directories before committing.
5. **Update [`main.ts`](main.ts) header comment & commit cleanly** (including `game/`, `shots.json`, `screenshots/`, `main.ts`).
