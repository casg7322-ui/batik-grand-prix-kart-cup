// Batik Grand Prix: Archipelago Cup — make.fun entry program (Node 22, stdlib only).
// The game is the static site under game/ (index.html + one ES module, no build step,
// no network). This program hands it in: it copies game/ and screenshots/ from beside
// this file into the output directory ($MAKEFUN_OUTPUT_DIR, /output in the grader)
// and writes dossier.json there with the vendored make.fun library, unchanged.
// Nothing is written anywhere else; run it from any working directory:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: at most 4 screenshots of 256 KiB each, bounded game tree,
// and a text budget for the dossier the judge reads.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Fail loudly and specifically before the grader does: name every screenshot
// that breaks a cap, instead of only the first refusal buildDossier reports.
const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
const problems: string[] = [];
if (shots.length === 0) problems.push('screenshots/ is empty (3 or 4 PNG/JPEG, first by name is the cover)');
if (shots.length > caps.screenshots!.max!) problems.push(`screenshots/ has ${shots.length} files (max ${caps.screenshots!.max})`);
for (const name of shots) {
  const bytes = statSync(join(out, 'screenshots', name)).size;
  if (bytes > caps.screenshots!.max_bytes!) problems.push(`screenshots/${name} is ${bytes} bytes (max ${caps.screenshots!.max_bytes})`);
  if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`screenshots/${name} is not a PNG or JPEG`);
}
if (problems.length > 0) {
  console.error('main.ts: entry refused locally:\n' + problems.map((p) => `  ${p}`).join('\n'));
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`main.ts: game/ + ${shots.length} screenshots (${shots.join(', ')}) + dossier.json -> ${out}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: buildDossier refuses this entry: ${err.message}`);
    process.exitCode = 1;
  }
}
