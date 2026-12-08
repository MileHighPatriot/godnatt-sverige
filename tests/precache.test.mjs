// Checks the service worker's offline list against the files on disk.
// Run: node tests/precache.test.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const listed = [...sw.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

const shipped = ['index.html', 'manifest.webmanifest'];
for (const dir of ['css', 'js', 'data', 'fonts', 'icons', 'art']) {
  for (const file of readdirSync(new URL(dir + '/', root))) {
    if (!file.startsWith('.')) shipped.push(`${dir}/${file}`);
  }
}

let failed = 0;
for (const f of listed) {
  if (f !== './' && !existsSync(new URL(f, root))) {
    console.log(`FAIL  sw.js lists ${f} but the file does not exist`);
    failed++;
  }
}
for (const f of shipped) {
  if (!listed.includes(f)) {
    console.log(`FAIL  ${f} exists but is not in the sw.js offline list`);
    failed++;
  }
}
if (!failed) console.log(`PASS  offline list matches the ${shipped.length} shipped files`);
process.exit(failed ? 1 : 0);
