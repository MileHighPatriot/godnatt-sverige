// Renders every story with all names, and with each slot blank, and looks for broken text.
// Run: node tests/render.test.mjs
// The names below are made-up placeholders. Real names never go in this repo.
import { readFileSync } from 'node:fs';
import { renderStory, fillSlots } from '../js/render.js';

const stories = JSON.parse(readFileSync(new URL('../data/stories.json', import.meta.url))).stories;
const FULL = { kid1: 'Astrid', kid2: 'Nils', kid3: 'Sigge' };
const CASES = {
  'all three names': FULL,
  'kid1 blank': { ...FULL, kid1: '' },
  'kid2 blank': { ...FULL, kid2: '' },
  'kid3 blank': { ...FULL, kid3: '' },
  'all blank': { kid1: '', kid2: '', kid3: '' },
};

const BAD = [
  [/[{}]/, 'leftover slot brace'],
  [/\[|\]/, 'leftover word bracket'],
  [/ {2,}/, 'double space'],
  [/\band and\b/i, '"and and"'],
  [/,\s*,/, 'empty comma pair'],
  [/\s[,.!?]/, 'space before punctuation'],
  [/(^|[.!?]\s+)[a-zåäö]/, 'sentence starts in lower case'],
  [/undefined|null/, 'undefined value'],
];

let failed = 0;
for (const story of stories) {
  if (story.words.length !== 3) {
    console.log(`FAIL  ${story.id}: has ${story.words.length} words, needs 3`);
    failed++;
  }
  for (const [label, names] of Object.entries(CASES)) {
    const paragraphs = renderStory(story, names).map((segs) => segs.map((s) => s.text).join(''));
    const problems = [];
    paragraphs.forEach((p, i) => {
      for (const [pattern, what] of BAD) if (pattern.test(p)) problems.push(`paragraph ${i + 1}: ${what}`);
    });
    // every listed word must be tappable somewhere in the story
    const tapped = new Set(renderStory(story, names).flat().filter((s) => s.type === 'word').map((s) => s.word.sv));
    for (const w of story.words) if (!tapped.has(w.sv)) problems.push(`word "${w.sv}" never appears`);
    // the first line should carry all the names that were given
    if (label === 'all three names') {
      for (const n of Object.values(FULL)) if (!paragraphs[0].includes(n)) problems.push(`first line is missing ${n}`);
    }
    console.log(`${problems.length ? 'FAIL' : 'PASS'}  ${story.id} (${label})${problems.length ? ': ' + problems.join('; ') : ''}`);
    failed += problems.length ? 1 : 0;
  }
}

console.log('\nSample, kid2 blank:');
console.log('  ' + fillSlots(stories[0].text[2], CASES['kid2 blank'], stories[0].roles));
console.log('Sample, all blank:');
console.log('  ' + fillSlots(stories[0].text[0], CASES['all blank'], stories[0].roles));


// ---- main character: any child can take the lead part ----
{
  const { castNames, leadSlot } = await import('../js/render.js');
  const eq = (a, b, label) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
    if (!ok) process.exitCode = 1;
  };
  const N = { kid1: 'Astrid', kid2: 'Nils', kid3: 'Sigge' };
  eq(castNames(N, 'kid1'), N, 'lead kid1 changes nothing');
  eq(castNames(N, 'kid2'), { kid1: 'Nils', kid2: 'Astrid', kid3: 'Sigge' }, 'lead kid2 takes the main part');
  eq(castNames(N, 'kid3'), { kid1: 'Sigge', kid2: 'Astrid', kid3: 'Nils' }, 'lead kid3 takes the main part');
  eq([0, 1, 2, 3].map((n) => leadSlot('turns', n)), ['kid1', 'kid2', 'kid3', 'kid1'], 'taking turns moves on each night');
  eq(castNames(N, 'nonsense'), N, 'unknown setting falls back to kid1');
  eq(castNames({ kid1: 'Astrid', kid2: '', kid3: 'Sigge' }, 'kid2').kid1, '', 'a blank lead stays blank so the role is used');
}

process.exit(failed || process.exitCode ? 1 : 0);
