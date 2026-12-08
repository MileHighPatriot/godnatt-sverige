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

// How many times two neighbours share a drawer (including the join to the previous cycle).
function clashes(order, prevDrawer) {
  let n = order[0].drawer === prevDrawer ? 1 : 0;
  for (let i = 1; i < order.length; i++) {
    if (order[i].drawer === order[i - 1].drawer) n++;
  }
  return n;
}

const MAX_ATTEMPTS = 20000;

// One cycle = every story once. Keep shuffling (with a seed that depends only on
// the cycle number and the attempt) until no two neighbours share a drawer.
function buildCycle(sorted, cycle, prevDrawer) {
  let best = null;
  let bestClashes = Infinity;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const order = shuffled(sorted, rng(cycle * 100003 + attempt * 7919 + 17));
    const c = clashes(order, prevDrawer);
    if (c === 0) return order;
    if (c < bestClashes) {
      best = order;
      bestClashes = c;
    }
  }
  return best; // only reachable if the story bank makes a clean order impossible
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
