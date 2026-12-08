// Picks tonight's story from the calendar date alone.
// Both phones run the same maths, so they agree without any network or sync.
// Pure logic: no DOM, no localStorage, so the tests can import it in Node.

// Night 0. Month is 0-based (11 = December).
export const EPOCH = [2026, 11, 1];

// Bedtime can run late: the "night" only rolls over at 4 am.
const ROLLOVER_HOURS = 4;

export function nightDate(now = new Date()) {
  const d = new Date(now.getTime() - ROLLOVER_HOURS * 3600 * 1000);
  return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() };
}

export function dateKey({ y, m, d }) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function nightIndex({ y, m, d }) {
  const days = Math.round((Date.UTC(y, m, d) - Date.UTC(...EPOCH)) / 86400000);
  return Math.max(0, days);
}

// Small seeded random number generator (mulberry32). Same seed, same numbers.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(list, random) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// One cycle = every story once, with no two neighbours from the same drawer.
// Shuffling and hoping stops working once the bank is large (with 100 stories a
// random shuffle almost never comes out clean), so the order is built one night
// at a time: pick a random drawer other than last night's, then a random story
// from it. If one drawer holds more than half of what is left, it has to go
// next, or its stories would end up side by side at the end.
function buildOnce(sorted, random, prevDrawer) {
  const piles = new Map(); // drawer -> its stories, shuffled
  for (const story of shuffled(sorted, random)) {
    if (!piles.has(story.drawer)) piles.set(story.drawer, []);
    piles.get(story.drawer).push(story);
  }
  const drawers = [...piles.keys()].sort();
  const order = [];
  let last = prevDrawer;
  for (let left = sorted.length; left > 0; left--) {
    const open = drawers.filter((d) => d !== last && piles.get(d).length > 0);
    if (!open.length) return null; // dead end: only last night's drawer has stories left
    const biggest = open.reduce((a, b) => (piles.get(b).length > piles.get(a).length ? b : a));
    const mustTake = piles.get(biggest).length * 2 > left;
    // Weight each drawer by how many stories it still holds, so drawers empty out evenly.
    let pick = biggest;
    if (!mustTake) {
      let roll = random() * open.reduce((sum, d) => sum + piles.get(d).length, 0);
      for (const d of open) {
        roll -= piles.get(d).length;
        if (roll < 0) {
          pick = d;
          break;
        }
      }
    }
    order.push(piles.get(pick).pop());
    last = pick;
  }
  return order;
}

const MAX_ATTEMPTS = 500;

function buildCycle(sorted, cycle, prevDrawer) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const order = buildOnce(sorted, rng(cycle * 100003 + attempt * 7919 + 17), prevDrawer);
    if (order) return order;
  }
  // Only reachable if a clean order is impossible (for example a one-drawer bank).
  return shuffled(sorted, rng(cycle * 100003 + 17));
}

const cache = new WeakMap();

// The order for a given cycle. Each cycle's first drawer depends on the previous
// cycle's last one, so cycles are built in sequence from 0 and remembered.
export function cycleOrder(stories, cycle) {
  let built = cache.get(stories);
  if (!built) {
    built = [];
    cache.set(stories, built);
  }
  const sorted = stories.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  while (built.length <= cycle) {
    const prev = built[built.length - 1];
    const prevDrawer = prev ? prev[prev.length - 1].drawer : null;
    built.push(buildCycle(sorted, built.length, prevDrawer));
  }
  return built[cycle];
}

export function storyForNight(stories, index) {
  const len = stories.length;
  return cycleOrder(stories, Math.floor(index / len))[index % len];
}

export function storyForDate(stories, now = new Date()) {
  return storyForNight(stories, nightIndex(nightDate(now)));
}
