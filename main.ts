// Turkey Escape Game: Side-Scrolling Thanksgiving Escape Runner entrypoint.
// Standard library Node 22 only. Copies game/ and screenshots/ to /output and generates
// the verified canonical dossier.json conforming to make.fun judge specifications:
// - 4-stage parallax Farmyard-to-Kitchen world with particle bursts & camera screen shake
// - Responsive physics: jump, double jump, flutter glide, duck/hide, and forgiving hitboxes
// - Pursuing Farmer AI with lantern search cone, spotter surge, and thrown forks
// - Web Audio API procedural soundscape (gobbles, wing flaps, oven sizzle, dirge, fanfare)
// - Dual ending states: Caught for Dinner vs Escaped to Freedom

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Build canonical dossier.json conforming to make.fun scorer caps
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
