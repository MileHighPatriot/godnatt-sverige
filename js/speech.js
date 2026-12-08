// Speech: says a Swedish word when it is tapped. The story itself is for reading.
// Uses the Web Speech API (speechSynthesis), which speaks with voices already
// installed on the phone. Only on-device voices are used, so no text leaves the phone.

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

export const VOICE_TIP =
  'No Swedish voice on this phone. Add one in Settings > Accessibility > Spoken Content > Voices > Swedish.';

let loaded = false; // has the browser handed over its voice list yet?
let svVoice = null;
const voiceListeners = new Set();

function pick(list, lang, preferred) {
  const matches = list.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang));
  const score = (v) => {
    const l = v.lang.replace('_', '-').toLowerCase();
    const p = preferred.indexOf(l);
    return (p === -1 ? preferred.length : p) * 10 - (/premium|enhanced/i.test(v.name) ? 2 : 0) - (v.default ? 1 : 0);
  };
  return matches.sort((a, b) => score(a) - score(b))[0] || null;
}

function loadVoices() {
  if (!synth) return;
  const all = synth.getVoices() || [];
  if (!all.length) return; // not ready yet; iOS fills the list a moment after page load
  // localService === false means a cloud voice. Skip those: they would send text to a server.
  const local = all.filter((v) => v.localService !== false);
  svVoice = pick(local, 'sv', ['sv-se']);
  loaded = true;
  voiceListeners.forEach((fn) => fn());
}

export function initSpeech() {
  if (!synth) return;
  loadVoices();
  // The voice list arrives late. Listen for it, and also poll, because some
  // iOS versions never fire the event.
  if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', loadVoices);
  else synth.onvoiceschanged = loadVoices;
  let tries = 0;
  const timer = setInterval(() => {
    loadVoices();
    if (loaded || ++tries >= 12) clearInterval(timer);
  }, 250);
}

export function onVoicesReady(fn) {
  voiceListeners.add(fn);
}

// 'unsupported' | 'loading' | 'missing' | 'ready'
export function swedishStatus() {
  if (!synth) return 'unsupported';
  if (!loaded) return 'loading';
  return svVoice ? 'ready' : 'missing';
}

export function swedishVoiceName() {
  return svVoice ? svVoice.name : '';
}

// Keep a reference to the utterance while it speaks. Safari can drop it
// mid-word if nothing is holding on to it.
let current = null;

function utter(text, rate) {
  const u = new SpeechSynthesisUtterance(text);
  if (svVoice) u.voice = svVoice;
  u.lang = 'sv-SE';
  u.rate = rate;
  const finish = () => {
    if (current === u) current = null;
  };
  u.onend = finish;
  u.onerror = finish;
  current = u;
  synth.speak(u);
}

function hush() {
  if (synth && (synth.speaking || synth.pending)) synth.cancel();
}

// Speak one Swedish word. Must be called straight from a tap: iOS refuses
// speech that does not start from a user's touch.
// Returns false when there is no Swedish voice, so the caller can show the tip.
export function sayWord(text) {
  const status = swedishStatus();
  if (status === 'unsupported' || status === 'missing') return false;
  hush();
  utter(text, 0.8);
  return true;
}

export function silence() {
  hush();
}
