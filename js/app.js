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

const SCREENS = ['home', 'story', 'stories', 'passport', 'settings'];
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

function showArt(img, wrap, story) {
  if (!img || !story) return;
  img.alt = `Illustration: ${story.title}`;
  img.hidden = true;
  if (wrap) wrap.hidden = true;
  img.onload = () => {
    img.hidden = false;
    if (wrap) wrap.hidden = false;
    // SVG ignores the hidden property. The attribute is what the stylesheet matches.
    if (img.id === 'home-art') $('home-scene')?.setAttribute('hidden', '');
  };
  img.onerror = () => {
    img.hidden = true;
    if (wrap) wrap.hidden = true;
    if (img.id === 'home-art') $('home-scene')?.removeAttribute('hidden');
  };
  const next = `art/${story.id}.jpg`;
  if (img.getAttribute('src') !== next) img.src = next;
  else if (img.complete && img.naturalWidth) img.onload();
}

// Two more pictures sit inside the reading, after the first third and the second.
function inlinePlate(story, index) {
  const figure = document.createElement('figure');
  figure.className = 'story-plate-wrap';
  figure.hidden = true;
  const img = document.createElement('img');
  img.className = 'story-plate';
  img.alt = `Illustration: ${story.title}`;
  img.hidden = true;
  img.onload = () => {
    img.hidden = false;
    figure.hidden = false;
  };
  img.onerror = () => figure.remove();
  img.src = `art/${story.id}-${index}.jpg`;
  figure.append(img);
  return figure;
}

function plateSpots(count) {
  const spots = new Map();
  [Math.floor(count / 3), Math.floor((2 * count) / 3)].forEach((after, i) => {
    const at = Math.min(Math.max(after, 1), count - 2);
    if (!spots.has(at)) spots.set(at, i + 2);
  });
  return spots;
}

function showHome() {
  $('tonight-drawer').textContent = tonight ? `Ikväll: ${DRAWERS[tonight.drawer]}` : 'Ikväll';
  const names = store.getNames();
  $('names-nudge').hidden = Boolean(names.kid1 || names.kid2 || names.kid3);
  $('read-btn').hidden = !tonight;
  if (tonight) showArt($('home-art'), null, tonight);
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

function storyFromHash() {
  const id = location.hash.slice(1).split('/')[1];
  if (!id) return tonight;
  return stories.find((story) => story.id === id) || tonight;
}

function showStories() {
  const root = $('story-index');
  if (!stories.length || root.dataset.built === String(stories.length)) return;
  root.replaceChildren();
  for (const [key, label] of Object.entries(DRAWERS)) {
    const group = stories.filter((story) => story.drawer === key);
    if (!group.length) continue;
    const section = document.createElement('section');
    section.className = 'drawer-block';
    const heading = document.createElement('h2');
    heading.textContent = label;
    const list = document.createElement('div');
    list.className = 'story-index';
    for (const story of group) {
      const link = document.createElement('a');
      link.className = 'story-link';
      link.href = `#story/${story.id}`;
      const img = document.createElement('img');
      img.src = `art/${story.id}.jpg`;
      img.alt = '';
      img.loading = 'lazy';
      img.width = 168;
      img.height = 112;
      const title = document.createElement('span');
      title.textContent = story.title;
      link.append(img, title);
      list.append(link);
    }
    section.append(heading, list);
    root.append(section);
  }
  root.dataset.built = String(stories.length);
}

function showStory() {
  const reading = storyFromHash();
  if (!reading) return;
  closeWordCard();
  const fromLibrary = location.hash.includes('/');
  const back = $('story-back');
  back.href = fromLibrary ? '#stories' : '#home';
  back.textContent = fromLibrary ? '‹ Stories' : '‹ Home';
  back.setAttribute('aria-label', fromLibrary ? 'Back to all stories' : 'Back to home');
  $('story-drawer').textContent = DRAWERS[reading.drawer];
  $('story-title').textContent = reading.title;
  showArt($('story-image'), $('story-art'), reading);

  const isTonight = reading.id === tonight?.id;
  $('done-btn').hidden = !isTonight;
  $('done-caption').hidden = !isTonight;

  const body = $('story-body');
  body.replaceChildren();
  const paragraphs = renderStory(reading, castNames(store.getNames(), store.getLead(), tonightIndex));
  const spots = plateSpots(paragraphs.length);
  paragraphs.forEach((segments, i) => {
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
    if (spots.has(i)) body.append(inlinePlate(reading, spots.get(i)));
  });

  const moment = wordMoment(reading);
  $('story-word-moment').textContent = isTonight ? moment : moment.replace(/^Tonight's word/, 'The word');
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

const SHOW = { home: showHome, story: showStory, stories: showStories, passport: showPassport, settings: showSettings };

// The address bar's #hash decides which screen shows, so the back button works.
function route() {
  let name = location.hash.slice(1).split('/')[0];
  if (!SCREENS.includes(name) || (name === 'story' && !storyFromHash())) name = 'home';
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
