import { nightDate, nightIndex, dateKey, storyForNight } from './rotation.js';
import { renderStory, wordMoment, castNames, leadSlot, LEADS, GODNATT } from './render.js';
import * as store from './store.js';
import * as speech from './speech.js';

const DRAWERS = {
  history: 'History',
  traditions: 'Traditions',
  folklore: 'Folklore',
  everyday: 'Everyday Sweden',
  inventors: 'Inventors and Explorers',
  nature: 'Nature and Animals',
  regions: 'Regions',
  food: 'Food',
};

const SCREENS = ['home', 'story', 'passport', 'settings'];
const $ = (id) => document.getElementById(id);

let stories = [];
let tonight = null; // tonight's story
let tonightKey = ''; // tonight's date, e.g. "2026-12-07"
let tonightIndex = 0; // nights since the first night, used for taking turns
let newStampKey = ''; // which stamp to highlight after Done

function pickTonight() {
  const night = nightDate();
  tonightKey = dateKey(night);
  tonightIndex = nightIndex(night);
  tonight = stories.length ? storyForNight(stories, tonightIndex) : null;
}

// ---------- screens ----------

function showHome() {
  $('tonight-drawer').textContent = tonight ? `Ikväll: ${DRAWERS[tonight.drawer]}` : 'Ikväll';
  const names = store.getNames();
  $('names-nudge').hidden = Boolean(names.kid1 || names.kid2 || names.kid3);
  $('read-btn').hidden = !tonight;
  showLeadPicker(names);
}

// The row of buttons on the home screen for choosing tonight's main character.
function showLeadPicker(names) {
  if (!$('lead-picker')) return; // an older saved page without the picker
  const lead = store.getLead();
  const tonightSlot = leadSlot(lead, tonightIndex);
  LEADS.forEach((slot, i) => {
    const b = $(`lead-${slot}`);
    b.textContent = names[slot] || `Kid ${i + 1}`;
    b.setAttribute('aria-pressed', String(lead === slot));
  });
  $('lead-turns').setAttribute('aria-pressed', String(lead === 'turns'));
  const who = names[tonightSlot] || `Kid ${LEADS.indexOf(tonightSlot) + 1}`;
  $('lead-note').textContent = lead === 'turns' ? `Tonight it is ${who}'s turn.` : '';
  $('lead-picker').hidden = !tonight;
}

function showStory() {
  if (!tonight) return;
  closeWordCard();
  $('story-drawer').textContent = DRAWERS[tonight.drawer];
  $('story-title').textContent = tonight.title;

  const body = $('story-body');
  body.replaceChildren();
  for (const segments of renderStory(tonight, castNames(store.getNames(), store.getLead(), tonightIndex))) {
    const p = document.createElement('p');
    for (const seg of segments) {
      if (seg.type === 'word') {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'word';
        b.lang = 'sv';
        b.textContent = seg.text; // textContent, never innerHTML: names are typed by a person
        b.setAttribute('aria-expanded', 'false');
        b.addEventListener('click', () => openWordCard(seg.word, b));
        p.append(b);
      } else {
        p.append(seg.text);
      }
    }
    body.append(p);
  }

  $('story-word-moment').textContent = wordMoment(tonight);
  $('story-godnatt').textContent = GODNATT;
}

function formatDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function showPassport() {
  const stamps = store.getPassport().slice().reverse(); // newest first
  const list = $('stamps');
  list.replaceChildren();
  for (const s of stamps) {
    const li = document.createElement('li');
    li.className = 'stamp';
    if (`${s.id}|${s.date}` === newStampKey) li.classList.add('is-new');

    const emoji = document.createElement('span');
    emoji.className = 'stamp-emoji';
    emoji.textContent = s.emoji;
    emoji.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'stamp-label';
    label.textContent = s.label;

    const date = document.createElement('span');
    date.className = 'stamp-date';
    date.textContent = formatDate(s.date);

    li.append(emoji, label, date);
    list.append(li);
  }
  $('passport-empty').hidden = stamps.length > 0;
  $('passport-count').textContent =
    stamps.length === 0 ? '' : stamps.length === 1 ? '1 night in Sweden so far.' : `${stamps.length} nights in Sweden so far.`;
}

function showSettings() {
  const names = store.getNames();
  $('name-kid1').value = names.kid1;
  $('name-kid2').value = names.kid2;
  $('name-kid3').value = names.kid3;
  $('names-status').textContent = '';
  showVoiceStatus();
}

function showVoiceStatus() {
  const status = speech.swedishStatus();
  $('voice-status').textContent =
    status === 'ready' ? `Swedish voice: ${speech.swedishVoiceName()}`
    : status === 'missing' ? speech.VOICE_TIP
    : status === 'unsupported' ? 'This browser cannot speak. The stories still work for reading.'
    : '';
}

const SHOW = { home: showHome, story: showStory, passport: showPassport, settings: showSettings };

// The address bar's #hash decides which screen shows, so the back button works.
function route() {
  let name = location.hash.slice(1);
  if (!SCREENS.includes(name) || (name === 'story' && !tonight)) name = 'home';
  if (name !== 'story') closeWordCard();
  speech.silence(); // never keep talking after leaving a screen
  SHOW[name]();
  for (const s of SCREENS) $(`screen-${s}`).hidden = s !== name;
  window.scrollTo(0, 0);
  $(`screen-${name}`).querySelector('h1').focus({ preventScroll: true });
}

// ---------- word card ----------

let openWordButton = null;

function openWordCard(word, button) {
  if (openWordButton) openWordButton.setAttribute('aria-expanded', 'false');
  openWordButton = button;
  button.setAttribute('aria-expanded', 'true');
  $('word-sv').textContent = word.sv;
  $('word-en').textContent = `means ${word.en}`;
  $('word-say').textContent = `Say it: ${word.sayIt}`;
  $('word-card').hidden = false;
  speakWord(word.sv);
}

let openWord = '';

// Called straight from a tap, which is what lets iOS speak.
function speakWord(sv) {
  openWord = sv;
  const spoke = speech.sayWord(sv);
  $('word-again').hidden = !spoke;
  $('word-tip').hidden = spoke;
  $('word-tip').textContent = spoke ? '' : speech.swedishStatus() === 'missing' ? speech.VOICE_TIP : '';
}

function closeWordCard() {
  if (openWordButton) openWordButton.setAttribute('aria-expanded', 'false');
  openWordButton = null;
  $('word-card').hidden = true;
}

// ---------- events ----------

$('word-close').addEventListener('click', closeWordCard);
$('word-again').addEventListener('click', () => speakWord(openWord));

$('voice-test').addEventListener('click', () => {
  speech.sayWord(GODNATT);
  showVoiceStatus();
});

speech.onVoicesReady(() => {
  if (!$('screen-settings').hidden) showVoiceStatus();
});

$('done-btn').addEventListener('click', () => {
  if (!tonight) return;
  store.addStamp(tonight, tonightKey);
  newStampKey = `${tonight.id}|${tonightKey}`;
  location.hash = '#passport';
});

for (const lead of [...LEADS, 'turns']) {
  $(`lead-${lead}`)?.addEventListener('click', () => {
    store.saveLead(lead);
    showLeadPicker(store.getNames());
  });
}

$('names-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const ok = store.saveNames({
    kid1: $('name-kid1').value,
    kid2: $('name-kid2').value,
    kid3: $('name-kid3').value,
  });
  $('names-status').textContent = ok ? 'Saved on this phone.' : 'Could not save. Is private browsing on?';
});

window.addEventListener('hashchange', route);

// If the app was left open overnight, pick the new night's story when it comes back.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') speech.silence();
  if (document.visibilityState !== 'visible' || !stories.length) return;
  const before = tonightKey;
  pickTonight();
  if (before !== tonightKey) route();
});

async function init() {
  speech.initSpeech();
  try {
    const res = await fetch('data/stories.json');
    if (!res.ok) throw new Error(res.status);
    stories = (await res.json()).stories;
  } catch {
    $('load-error').hidden = false;
  }
  pickTonight();
  route();
}

init();

// Register the service worker, which saves the app for offline use.
// It needs https (or localhost), which GitHub Pages provides.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
