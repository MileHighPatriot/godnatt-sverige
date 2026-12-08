// Simulates 30 nights and checks the rotation rules.
// Run: node tests/rotation.test.mjs
import { readFileSync } from 'node:fs';
import { storyForNight } from '../js/rotation.js';

const real = JSON.parse(readFileSync(new URL('../data/stories.json', import.meta.url))).stories;

// A stand-in bank shaped like the final one (4, 4, 3, 3), used until all 14 stories exist.
const standIn = [];
for (const [drawer, count] of [['history', 4], ['traditions', 4], ['folklore', 3], ['everyday', 3]]) {
  for (let i = 1; i <= count; i++) standIn.push({ id: `${drawer}-${i}`, drawer });
}

function simulate(label, stories, nights, show) {
  const len = stories.length;
  let failures = 0;
  let prev = null;
  let seen = new Set();
  for (let n = 0; n < nights; n++) {
    const s = storyForNight(stories, n);
    if (n % len === 0) seen = new Set();
    const sameDrawer = prev && prev.drawer === s.drawer;
    const repeat = seen.has(s.id);
    if (sameDrawer || repeat) failures++;
    seen.add(s.id);
    if (show) {
      const flag = sameDrawer ? '  <-- SAME DRAWER' : repeat ? '  <-- REPEAT' : '';
      console.log(`  night ${String(n + 1).padStart(2)}  ${s.drawer.padEnd(11)} ${s.id}${flag}`);
    }
    prev = s;
  }
  console.log(`${failures === 0 ? 'PASS' : 'FAIL'}  ${label}: ${nights} nights, ${failures} rule breaks\n`);
  return failures;
}

let failed = 0;
console.log(`Stand-in bank of ${standIn.length} stories, 30 nights:`);
failed += simulate('stand-in bank, 30 nights', standIn, 30, true);
failed += simulate('stand-in bank, 10 years', standIn, 3650, false);
if (real.length >= 2) {
  console.log(`Real stories.json (${real.length} stories), 30 nights:`);
  failed += simulate('real stories.json, 30 nights', real, 30, real.length >= 14);
}

// Same inputs must always give the same story, or the two phones would disagree.
const a = storyForNight(standIn, 123).id;
const b = storyForNight(standIn.slice().reverse(), 123).id;
console.log(`${a === b ? 'PASS' : 'FAIL'}  same night gives the same story whatever order the file is in`);
if (a !== b) failed++;

process.exit(failed ? 1 : 0);
