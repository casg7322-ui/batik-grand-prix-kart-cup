// Headless verification: plays every circuit to the finish with the AI driving
// all 12 karts (player included), runs a full 4-race Cup for points, and checks
// the Time Trial ghost records a best lap. Run: node tools/sim.mjs
import { createRace, stepRace, rankKarts, TRACKS, POINTS, ghostAt, fmtTime } from '../game/src/game.js';

let failures = 0;
const check = (label, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${detail}`);
  if (!ok) failures++;
};
function runRace(race, maxSecs = 240) {
  race.phase = 'race'; race.countdown = 0;
  let steps = 0;
  while (race.phase !== 'done' && steps++ < 30 * maxSecs) stepRace(race, 1 / 30, null);
  return rankKarts(race);
}

for (let t = 0; t < TRACKS.length; t++) {
  const race = createRace({ trackIdx: t, mode: 'quick', diffIdx: 1, playerIdx: 0, seed: 20261223 + t * 131 });
  const results = runRace(race);
  const player = results.find((k) => k.isPlayer);
  const itemsUsed = new Set(race.itemLog.map((s) => s.split(':')[1]));
  check(TRACKS[t].name,
    results.every((k) => k.finished) && race.time < 180,
    `winner ${results[0].name} ${fmtTime(results[0].finishTime)} · player P${player.rank} ${fmtTime(player.finishTime)} · last ${fmtTime(results[11].finishTime)} · items used: ${[...itemsUsed].join(',')}`);
}

// Full Cup: points accumulate over the 4 circuits in order.
{
  const points = new Array(12).fill(0);
  let playerPlaces = [];
  for (let t = 0; t < 4; t++) {
    const race = createRace({ trackIdx: t, mode: 'cup', diffIdx: 1, playerIdx: 0, seed: 20261223 + t * 131 + t * 17 });
    const results = runRace(race);
    results.forEach((k, i) => { points[k.racerIdx] += POINTS[i]; });
    playerPlaces.push(results.find((k) => k.isPlayer).rank);
  }
  const table = points.map((p, i) => [i, p]).sort((a, b) => b[1] - a[1]);
  check('Archipelago Cup (4 races)', table[0][1] > table[11][1] && points.reduce((a, b) => a + b, 0) === 4 * POINTS.reduce((a, b) => a + b, 0),
    `champion racer#${table[0][0]} ${table[0][1]}pts · player places ${playerPlaces.join(',')} · total points ${points.reduce((a, b) => a + b, 0)}`);
}

// Time Trial: solo, ghost of the best lap must exist and be playable back.
{
  const race = createRace({ trackIdx: 3, mode: 'timetrial', diffIdx: 1, playerIdx: 4, seed: 777 });
  const results = runRace(race);
  check('Time Trial ghost (Bamboo Forest)',
    race.karts.length === 1 && results[0].finished && race.ghost.best.length > 50 && ghostAt(race) !== null,
    `total ${fmtTime(results[0].finishTime)} · best lap ${fmtTime(race.ghost.bestTime)} · ghost points ${race.ghost.best.length}`);
}

// Every item effect fires without error, including swap/dart with a target ahead.
{
  const { useItem, ITEMS } = await import('../game/src/game.js');
  const race = createRace({ trackIdx: 0, mode: 'quick', diffIdx: 1, playerIdx: 0, seed: 42 });
  race.phase = 'race'; race.countdown = 0;
  for (let i = 0; i < 30 * 8; i++) stepRace(race, 1 / 30, null);
  const fired = [];
  for (const item of ITEMS) {
    const kart = race.karts[5];
    kart.item = item.id; kart.spinT = 0;
    if (useItem(race, kart)) fired.push(item.id);
    for (let i = 0; i < 30; i++) stepRace(race, 1 / 30, null);
  }
  check('All 8 items fire', fired.length === 8, fired.join(','));
}

console.log(failures === 0 ? '\nALL SIM CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
