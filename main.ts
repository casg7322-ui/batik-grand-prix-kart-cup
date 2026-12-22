// Batik Grand Prix — make.fun kart racer entry (Node 22, standard library only).
// The playable game is the static site under game/ (index.html + ES modules,
// no network, no build step). This program hands the entry in: it copies
// game/ and screenshots/ from beside this file into the output directory
// ($MAKEFUN_OUTPUT_DIR, or /output in the grader) and writes dossier.json,
// the summary the judge reads, using the vendored make.fun library.
// It never writes anywhere else — in particular never to the cwd, which the
// grader mounts read-only.
//
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: python3 -m http.server -d game 8080  (then open the page)

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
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

// The scorer's caps: at most 4 screenshots of 256 KiB each, a bounded game/
// tree, and a text budget for the source outline in the dossier.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  console.log(
    `Batik Grand Prix: game/, ${shots.length} screenshots (${shots.join(', ')}) ` +
      'and dossier.json written to output.',
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
