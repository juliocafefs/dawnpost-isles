// Dawnpost Isles — hand-in program for the make.fun "best flight game"
// bounty. The game itself is the static site in game/ (open game/index.html
// in a desktop browser and fly). This program's only job is to package the
// entry the way the bounty asks: copy game/ and screenshots/ into the output
// directory and write a dossier.json describing them, using the vendored
// make.fun dossier library so the bytes match what the grader rebuilds.
//
// Run locally to preview the package:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader MAKEFUN_OUTPUT_DIR is unset and the output is /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });

// The playable game, exactly as it sits in the repository.
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });

// The maker's screenshots of the game (the judge's first impression).
const shotsDir = join(repoRoot, 'screenshots');
if (existsSync(shotsDir)) {
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });
}

// The dossier: game files, screenshots and a source outline, capped at the
// sizes the bounty's own scorer enforces (160 KiB of source text, at most 4
// screenshots of 256 KiB each, at most 993 game files / 48 MiB in total and
// no path longer than 1000 bytes).
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`Dawnpost Isles packaged into ${outDir} (dossier ${dossier.length} bytes)`);
