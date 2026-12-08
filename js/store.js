// The only file that touches localStorage.
// Everything here stays on this phone. Nothing is sent anywhere.

const KEYS = {
  names: 'godnatt.names',
  passport: 'godnatt.passport',
  lead: 'godnatt.lead',
};

function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // storage full or blocked (e.g. private browsing)
  }
}

const clean = (s) => String(s || '').trim().slice(0, 30);

export function getNames() {
  const n = read(KEYS.names, {});
  return { kid1: clean(n.kid1), kid2: clean(n.kid2), kid3: clean(n.kid3) };
}

export function saveNames(names) {
  return write(KEYS.names, {
    kid1: clean(names.kid1),
    kid2: clean(names.kid2),
    kid3: clean(names.kid3),
  });
}

export function getPassport() {
  const list = read(KEYS.passport, []);
  return Array.isArray(list) ? list : [];
}

// One stamp per story per night. Tapping Done twice does not stamp twice.
export function addStamp(story, date) {
  const list = getPassport();
  if (list.some((s) => s.id === story.id && s.date === date)) return true;
  list.push({
    id: story.id,
    date,
    emoji: story.stampEmoji,
    label: story.stampLabel,
    title: story.title,
  });
  return write(KEYS.passport, list);
}

// Which child is the main character: 'kid1', 'kid2', 'kid3' or 'turns'.
export function getLead() {
  const lead = read(KEYS.lead, 'kid1');
  return ['kid1', 'kid2', 'kid3', 'turns'].includes(lead) ? lead : 'kid1';
}

export function saveLead(lead) {
  return write(KEYS.lead, lead);
}
