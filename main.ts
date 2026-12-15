// Twin Lanterns Atlas — Spot the Difference, entered in make.fun's
// "best spot the difference game" bounty.
//
// The game itself is the static site under game/ (open game/index.html in
// a desktop browser; no build step, no network). This program hands the
// entry in: it copies game/ and screenshots/ beside this file into
// /output and writes /output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts, copied unchanged.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps, as in the kit starter: at most 4 screenshots of
// at most 256 KiB, at most 993 entries / 48 MiB under game/, paths of at
// most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Twin Lanterns Atlas: game/, screenshots/ and dossier.json written to', out);
  console.log('Sixteen scenes, 192 differences — good hunting!');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('dossier refused:', err.message);
  process.exitCode = 1;
}
