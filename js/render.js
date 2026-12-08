// Turns story text into something safe to put on screen.
// Pure logic: no DOM, so the tests can import it in Node.

const SLOT = /\{(kid[123])\}/g;
const WORD = /\[([^\]]+)\]/g;

// True when the slot opens a sentence, so a role like "the captain" needs a capital.
function atSentenceStart(text, offset) {
  const before = text.slice(0, offset).replace(/["“‘(]+$/, '');
  return before === '' || /[.!?…]\s+$/.test(before);
}

// Replace {kid1}..{kid3} with the typed name, or with that kid's role if the name is blank.
export function fillSlots(paragraph, names = {}, roles = {}) {
  return paragraph.replace(SLOT, (match, key, offset, whole) => {
    const name = (names[key] || '').trim();
    if (name) return name;
    const role = roles[key] || 'a friend';
    return atSentenceStart(whole, offset) ? role[0].toUpperCase() + role.slice(1) : role;
  });
}

// Split a paragraph into plain text and tappable Swedish words.
// "[snö]" becomes { type: 'word', text: 'snö', word: {sv, en, sayIt} }.
export function toSegments(paragraph, words = []) {
  const lookup = new Map(words.map((w) => [w.sv.toLowerCase(), w]));
  const segments = [];
  let last = 0;
  for (const m of paragraph.matchAll(WORD)) {
    const word = lookup.get(m[1].toLowerCase());
    if (!word) continue; // unknown bracket: leave it as plain text
    if (m.index > last) segments.push({ type: 'text', text: paragraph.slice(last, m.index) });
    segments.push({ type: 'word', text: m[1], word });
    last = m.index + m[0].length;
  }
  if (last < paragraph.length) segments.push({ type: 'text', text: paragraph.slice(last) });
  return segments;
}

export function renderStory(story, names) {
  return story.text.map((p) => toSegments(fillSlots(p, names, story.roles), story.words));
}

// The closing word moment uses the first word in the list.
export function wordMoment(story) {
  const w = story.words[0];
  return `Tonight's word is '${w.sv}.' That means ${w.en}. Can you say it?`;
}

export const GODNATT = 'Godnatt, sov gott.';

// Who is the main character tonight? The stories give the lead part to the
// {kid1} slot, so to put another child in the lead we hand that child's name
// to kid1 and move the other two into kid2 and kid3, in their usual order.
// lead is 'kid1', 'kid2', 'kid3' or 'turns' (a different child each night).
export const LEADS = ['kid1', 'kid2', 'kid3'];

export function leadSlot(lead, nightIndex = 0) {
  if (lead === 'turns') return LEADS[((nightIndex % 3) + 3) % 3];
  return LEADS.includes(lead) ? lead : 'kid1';
}

export function castNames(names, lead, nightIndex = 0) {
  const first = leadSlot(lead, nightIndex);
  const [second, third] = LEADS.filter((slot) => slot !== first);
  return { kid1: names[first] || '', kid2: names[second] || '', kid3: names[third] || '' };
}
