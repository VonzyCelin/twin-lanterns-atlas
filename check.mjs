// Static checks for Twin Lanterns Atlas (run: node check.mjs)
import { readFileSync, statSync } from 'node:fs';

const js = readFileSync('game/game.js', 'utf8');
const html = readFileSync('game/index.html', 'utf8');
const css = readFileSync('game/style.css', 'utf8');
let fail = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS' : 'FAIL') + ' ' + msg); if (!cond) fail++; };

// scene blocks: scene("id", "Name", "sub", seed, [ diffs ], paint)
const sceneRe = /scene\("([a-z0-9-]+)",\s*"([^"]+)",\s*"[^"]+",\s*\d+,\s*\[([\s\S]*?)\],\s*A =>/g;
const ids = [];
let totalDiffs = 0, scenes = 0, boundsBad = [];
for (const m of js.matchAll(sceneRe)) {
  scenes++; ids.push(m[1]);
  const diffs = [...m[3].matchAll(/\{x:(\d+),y:(\d+),r:(\d+),label:"([^"]+)"\}/g)];
  totalDiffs += diffs.length;
  if (diffs.length !== 12) boundsBad.push(m[1] + ' has ' + diffs.length + ' diffs');
  for (const d of diffs) {
    const [x, y, r] = [+d[1], +d[2], +d[3]];
    if (x - r < -20 || x + r > 820 || y - r < -20 || y + r > 620 || r < 24 || r > 60)
      boundsBad.push(m[1] + ' diff out of bounds ' + d[0]);
  }
  const labels = diffs.map(d => d[4]);
  if (new Set(labels).size !== labels.length) boundsBad.push(m[1] + ' duplicate labels');
}
ok(scenes === 16, '16 scenes (found ' + scenes + ')');
ok(totalDiffs === 192, '192 differences (found ' + totalDiffs + ')');
ok(new Set(ids).size === ids.length, 'unique scene ids: ' + ids.join(', '));
ok(boundsBad.length === 0, 'all hit-zones in bounds, 12 per scene' +
  (boundsBad.length ? ' — ' + boundsBad.join('; ') : ''));

const external = (html + css + js).match(/https?:\/\/[^\s"')]+/g) || [];
ok(external.length === 0, 'no external URLs in game/ (' + external.length + ' found)');
ok(!/src="http|href="http|@import|url\(http/.test(html + css), 'no remote assets referenced');

for (const f of ['game/index.html', 'game/style.css', 'game/game.js', 'main.ts',
                 'README.md', 'LICENSE', 'vendor/makefun-game.ts', '.makefun/owner.json'])
  ok(statSync(f).size > 0, f + ' exists (' + statSync(f).size + ' bytes)');

const textBytes = ['game/index.html', 'game/style.css', 'game/game.js']
  .reduce((n, f) => n + statSync(f).size, 0);
ok(textBytes <= 163840, 'game text ' + textBytes + ' bytes <= dossier cap 163840');

console.log(fail ? '\n' + fail + ' FAILURES' : '\nALL CHECKS PASS');
process.exit(fail ? 1 : 0);
