// 🔒 PIN lock (PRIV-3) and discreet mode (PRIV-4).
// PIN lock: one shared 4-digit PIN for 🌸 Period tracker and/or 🩺 Medical log (each switched on separately).
// Only a scrambled (hashed, salted) value is saved in the "lock" settings row (never synced), never the PIN.
// Asked when the space opens; stays open until the app has been closed or in the background for 5 minutes.
// "Forgot PIN?": type RESET to remove the PIN (no data is deleted). It stops casual peeking; it is not encryption.
// Discreet mode: the Period tracker is called "Cycle 🌙" outside the space, with neutral words.
import { el, button, modules } from './ui.js';
import { getSettings, saveSettings } from './storage.js';

const DEFAULTS = { pinHash: '', salt: '', lockPeriod: false, lockMedical: false, discreet: false };
const AWAY_MS = 5 * 60 * 1000;
let cfg = { ...DEFAULTS };
const unlocked = new Set();
let hiddenAt = null;
const REAL_PERIOD = { ...modules.period };

export async function loadLock() {
  cfg = { ...DEFAULTS, ...(await getSettings('lock', DEFAULTS).catch(() => DEFAULTS)) };
  applyDiscreet();
  return { ...cfg };
}
export const lockSettings = () => ({ ...cfg });

export async function saveLock(changes) {
  cfg = { ...cfg, ...(await saveSettings('lock', changes)) };
  applyDiscreet();
  document.dispatchEvent(new CustomEvent('lockchange'));
  return { ...cfg };
}

async function hash(pin, salt) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261; // small fallback scramble where SHA-256 isn't available
  for (const b of data) { h ^= b; h = Math.imul(h, 16777619) >>> 0; }
  return `f${h.toString(16)}`;
}

export const hasPin = () => Boolean(cfg.pinHash);
export async function setPin(pin) {
  const salt = Math.random().toString(36).slice(2, 12);
  await saveLock({ pinHash: await hash(pin, salt), salt });
  unlocked.add('period'); unlocked.add('medical');
}
export async function checkPin(pin) { return cfg.pinHash && (await hash(pin, cfg.salt)) === cfg.pinHash; }
export async function removePin() {
  await saveLock({ pinHash: '', salt: '', lockPeriod: false, lockMedical: false });
}

/** True when this space needs the PIN before it can be seen. */
export function isLocked(space) {
  if (!cfg.pinHash) return false;
  const on = space === 'period' ? cfg.lockPeriod : space === 'medical' ? cfg.lockMedical : false;
  return on && !unlocked.has(space);
}
export function lockAll() { unlocked.clear(); document.dispatchEvent(new CustomEvent('lockchange')); }

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > AWAY_MS) { hiddenAt = null; lockAll(); }
});

/** Draws a PIN pad into `box`; resolves true once the right PIN is typed. */
export function pinPad(box, { title = 'Enter your PIN', onDone } = {}) {
  let typed = '';
  const dots = el('div', { className: 'pin__dots', 'aria-live': 'polite' });
  const msg = el('p', { className: 'muted pin__msg', text: 'Your 4-digit PIN' });
  const paint = () => {
    dots.replaceChildren(...[0, 1, 2, 3].map((i) => el('span', { className: `pin__dot${i < typed.length ? ' is-on' : ''}` })));
    dots.setAttribute('aria-label', `${typed.length} of 4 digits`);
  };
  const press = async (d) => {
    if (typed.length >= 4) return;
    typed += d;
    paint();
    if (typed.length === 4) {
      const pin = typed;
      typed = '';
      setTimeout(paint, 180);
      await onDone?.(pin, (text) => { msg.textContent = text; box.querySelector('.pin')?.classList.add('pin--shake'); setTimeout(() => box.querySelector('.pin')?.classList.remove('pin--shake'), 400); });
    }
  };
  const keys = el('div', { className: 'pin__keys' }, [
    ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => el('button', { type: 'button', className: 'pin__key', onClick: () => press(d) }, [d])),
    el('span'),
    el('button', { type: 'button', className: 'pin__key', onClick: () => press('0') }, ['0']),
    el('button', { type: 'button', className: 'pin__key', 'aria-label': 'Delete last digit', onClick: () => { typed = typed.slice(0, -1); paint(); } }, ['⌫']),
  ]);
  paint();
  box.append(el('div', { className: 'pin' }, [el('h2', { className: 'pin__title', text: title }), msg, dots, keys]));
  return msg;
}

/** The lock screen for a space. Resolves when unlocked (or the PIN was reset). */
export function unlockScreen(outlet, space) {
  return new Promise((resolve) => {
    const box = el('section', { className: 'card lock-screen' });
    outlet.append(box);
    pinPad(box, {
      title: `🔒 ${space === 'period' ? displayName('period') : 'Medical log'} is locked`,
      onDone: async (pin, fail) => {
        if (await checkPin(pin)) { unlocked.add(space); box.remove(); resolve(true); } else fail('That PIN didn\'t match. Try again.');
      },
    });
    const forgot = el('details', { className: 'drawer' }, [
      el('summary', { className: 'drawer__summary' }, [el('span', { text: 'Forgot PIN?' }), el('span', { className: 'drawer__chev', text: '▾' })]),
      el('div', { className: 'drawer__body' }, [
        el('p', { className: 'muted', text: 'Type RESET to remove the PIN. Nothing you saved is deleted.' }),
        (() => {
          const inp = el('input', { className: 'input', placeholder: 'RESET', 'aria-label': 'Type RESET' });
          const go = button({ label: 'Remove PIN', variant: 'danger', onClick: async () => { if (inp.value.trim() === 'RESET') { await removePin(); box.remove(); resolve(true); } else inp.focus(); } });
          return el('div', { className: 'stack' }, [inp, go]);
        })(),
      ]),
    ]);
    box.append(forgot, el('p', { className: 'muted', text: 'This stops casual peeking on your phone. It is not encryption.' }));
  });
}

// ---------- 🌙 Discreet mode ----------
export const isDiscreet = () => Boolean(cfg.discreet);
function applyDiscreet() {
  if (cfg.discreet) { modules.period.emoji = '🌙'; modules.period.label = 'Cycle'; } else Object.assign(modules.period, REAL_PERIOD);
}
export const displayName = (space) => (space === 'period' && cfg.discreet ? 'Cycle' : modules[space]?.label || space);
/** Neutral words in discreet mode: "Period" → "Cycle". */
export function neutral(text) {
  if (!cfg.discreet || !text) return text;
  return String(text).replace(/🌸/g, '🌙').replace(/[Pp]eriod expected/g, 'Next cycle').replace(/[Pp]eriod started/g, 'Started ✓').replace(/[Pp]eriod ended/g, 'Ended ✓')
    .replace(/Day (\d+) of period/g, 'Cycle day $1').replace(/period/g, 'cycle').replace(/Period/g, 'Cycle');
}
