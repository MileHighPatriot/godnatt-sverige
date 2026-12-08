// Counts the words a parent actually reads in each story (names filled in, brackets removed).
// Run: node tests/wordcount.mjs
import { readFileSync } from 'node:fs';
import { renderStory } from '../js/render.js';

const stories = JSON.parse(readFileSync(new URL('../data/stories.json', import.meta.url))).stories;
const names = { kid1: 'Astrid', kid2: 'Nils', kid3: 'Sigge' };
const MIN = 700, MAX = 850;
let failed = 0;
for (const s of stories) {
  const text = renderStory(s, names).map((segs) => segs.map((x) => x.text).join('')).join(' ');
  const n = text.split(/\s+/).filter(Boolean).length;
  const ok = n >= MIN && n <= MAX;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${String(n).padStart(4)} words  ~${(n / 150).toFixed(1)} min  ${s.id}`);
}
console.log(`\n${stories.length} stories. Target ${MIN} to ${MAX} words (about 5 minutes at a bedtime pace of 150 words a minute).`);
process.exit(failed ? 1 : 0);
