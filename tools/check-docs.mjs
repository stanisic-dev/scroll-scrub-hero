// CI guard: the demo in docs/ must run the same code as src/, and every frame it asks for must exist.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
let bad = 0;
for (const f of readdirSync('src')) {
  if (readFileSync(`src/${f}`, 'utf8') !== readFileSync(`docs/lib/${f}`, 'utf8')) { console.error(`docs/lib/${f} is out of date, run npm run demo`); bad++; }
}
for (const [dir, n] of [['d', 72], ['m', 36]]) {
  for (let i = 1; i <= n; i++) {
    const p = `docs/frames/${dir}/${String(i).padStart(3, '0')}.webp`;
    if (!existsSync(p)) { console.error(`missing ${p}`); bad++; }
  }
}
for (const p of ['docs/frames/poster-d.webp', 'docs/frames/poster-m.webp']) if (!existsSync(p)) { console.error(`missing ${p}`); bad++; }
if (bad) process.exit(1);
console.log('docs ok');
