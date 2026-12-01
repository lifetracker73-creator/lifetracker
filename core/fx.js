// 🎬 Humor engine, cheer toasts, confetti and "bias toasts" (RD-6).
// Two humor vibes, picked in 🍄 Me: 🎬 Sitcom Wit (default) and 🌿 Soft & Calm.
// Anti-repeat rule: the last line used in each group is remembered (in the "humor" settings row,
// never synced), so the same line never plays twice in a row, even after closing the app.
import { el } from './ui.js';
import { getSettings, saveSettings } from './storage.js';

export const SITCOM = {
  mascot: [
    'Could you BE any more put-together today?',
    'I declare… PRODUCTIVITY!',
    'Bears. Beets. Drinking enough water.',
    'Cool, cool, cool, cool, cool. No doubt. Let’s log 1 tiny win.',
    'PIVOT! To a slightly healthier decision today.',
    'Sometimes you’re Leslie Knope with a binder. Sometimes Andy Dwyer. Both count.',
    'Assistant (to the) Regional Life Tracker, reporting for duty.',
    'We were on a BREAK… from burnout. Gentle pace only.',
    'I’m not superstitious, just a little stitious about keeping this streak.',
    'Treat Yo’ Self — and maybe drink one glass of water too.',
  ],
  water: [
    '💧 Hydrating like a houseplant that finally remembered it needs water.',
    '💧 Bears. Beets. Balanced electrolytes.',
    '💧 Look at you, basically a cucumber with Wi-Fi.',
    '💧 Your kidneys just stood up and gave a slow clap.',
  ],
  waterGoal: [
    '🎉 Daily water goal smashed! Could you BE any more hydrated?',
    '🎉 100% hydrated! Basically an indoor fern living its best life.',
  ],
  food: [
    '🍱 JOEY DOESN’T SHARE FOOD (and honestly, neither should you).',
    '🍱 Fuel logged. Kevin’s Famous Chili has nothing on this.',
    '🍱 Nourished! Your brain can stop blaming “low blood sugar” now.',
    '🍱 Logged with zero guilt. Monica’s kitchen approves.',
  ],
  moneySpend: [
    '💸 I DECLARE… MINDFUL SPENDING!',
    '💸 Treat Yo’ Self! Still safely inside today’s comfort zone.',
    '💸 Wallet slightly lighter, main-character energy slightly higher.',
  ],
  moneyNoSpend: [
    '🎉 Zero spent! Dwight Schrute respects your fiscal discipline.',
    '🎉 Impulse buy defeated. Ross would say you achieved true Unagi.',
  ],
  moneyIncome: [
    '💰 Cashflow UP! Treat Yo’ Self — responsibly, of course.',
    '💰 Money IN! Oscar from Accounting just nodded approvingly.',
    '💰 Cha-ching! Future-you is already picking out a better beach chair.',
  ],
  moneyJar: [
    '🏺 Savings Jar topped up! Compounding looks great on you.',
    '✨ Future-you just did a happy dance in the break room.',
  ],
  moneyResisted: [
    '🧊 Impulse buy defeated! Saved {amt} straight into Future-You.',
    '🎉 48-hour cool-off worked! Your wallet says “NOICE!”',
  ],
  taskDone: [
    '✅ Cool, cool, cool, cool, cool. One less tab open in your brain.',
    '✅ Crossed off. Quietly handling business like Ron Swanson in a woodshop.',
    '✅ Done! That’s what she said… about finishing things.',
  ],
  taskFrog: [
    '🐸 Big Frog eaten! Michael Scott would throw you a Pretzel Day.',
    '🐸 #1 Frog conquered! PIVOT! to relaxing guilt-free.',
  ],
  sleepBed: [
    '🌙 Powering down like Michael after a whole chicken pot pie.',
    '🌙 Do not disturb unless there is free garlic bread.',
    '🌙 Entering airplane mode. Tomorrow-you will thank you.',
  ],
  sleepWake: [
    '☀️ Good morning! Unagi restored.',
    '☀️ Back online! Coffee first, existential thoughts never.',
  ],
  skincare: [
    '✨ Skin barrier guarded tighter than Monica’s secret closet.',
    '✨ Could your face BE any more hydrated right now?',
    '✨ Moisturized. Unbothered. Refusing to skip SPF.',
  ],
  skinMood: [
    '🪞 Skin check logged. Glowing like a season-finale budget.',
    '🪞 Noted! Honest skin check-ins beat chasing perfection.',
  ],
  gymSet: [
    '💪 Terry loves progressive overload! Rest started.',
    '🏋️ Set crushed. Cue the 80s training montage.',
    '💪 Gravity: 0. You: 1. Rest and breathe.',
  ],
  gymPR: [
    '🏆 NEW PR! Even Dwight’s beet-farm strength is shaking.',
    '🏆 NEW PR! Nine-Nine!! That weight didn’t stand a chance.',
  ],
  weight: [
    '⚖️ Logged! Daily weight is just water drama — the 7-day average is the real plot.',
    '⚖️ Scale checked, peace kept. Steady trend wins the season.',
  ],
  meds: [
    '💊 Pill box cleared! Basically an Avenger now.',
    '💊 Taken. Future-you just sent a thank-you basket.',
  ],
  medical: [
    '🩺 Visit logged. Dr. Example would be proud of your record-keeping.',
    '🩺 Saved. Your future self’s doctor chat just got easier.',
  ],
  reading: [
    '📚 Chose pages over doomscrolling — elite character development.',
    '📚 Rory Gilmore energy unlocked. Progress bar surged!',
  ],
  period: [
    '🌸 Logged. Calm, simple, done.',
    '🌸 Noted. Your calendar is now smarter than Ross’s dating timeline.',
  ],
  findout: [
    '⏳ N=1 data logged! Cool, cool, cool — science in action.',
    '🧪 Experiment checked. MythBusters would be proud.',
  ],
  philosophy: [
    '⚫ Marcus Aurelius just double-tapped this reflection.',
    '⚫ Serenity now! Safely vaulted for future-you.',
  ],
  brainDump: [
    '🔥 PARKOUR! Blasted across {n} spaces in one messy text!',
    '🔥 {n}x COMBO! Leslie Knope’s colour-coded binder is weeping tears of joy.',
    '🔥 Could that {n}-space combo BE any smoother?',
  ],
  lowBattery: [
    '🪫 Even Jim Halpert stares at the camera some days. Streak shielded 🛡️',
    '🪫 Chandler-hiding-in-a-box energy accepted. Zero guilt today 🛡️',
  ],
  receiptFooter: [
    '“I’M NOT SUPERSTITIOUS, JUST A LITTLE STITIOUS ABOUT THIS STREAK.”',
    '“COULD THIS DAY BE ANY MORE LOGGED?”',
    '“BEARS. BEETS. BEING KIND TO YOURSELF.”',
    '“COOL, COOL, COOL, COOL, COOL. SEE YOU TOMORROW.”',
  ],
  levelUp: [
    '🆙 LEVEL UP! Promoted to Assistant (to the) Regional Manager of Life.',
    '🆙 LEVEL UP! Treat Yo’ Self to a glass of water.',
  ],
  shield: [
    '🛡️ Grace Shield used. One missed day never breaks the streak.',
    '🛡️ Shield up! We were on a break — the streak survives.',
  ],
};

export const CALM = {
  mascot: [
    'One small step is still a step. 🌿',
    'Gentle pace today. You’re doing enough.',
    'Breathe in, breathe out. Let’s log one kind thing.',
    'Progress, not perfection. 🍃',
    'Proud of you for showing up.',
    'A sip of water, a deep breath, a soft start.',
  ],
  water: ['💧 A sip for you. Nicely done.', '💧 Hydration noted. Your body says thanks.', '💧 Logged. Steady and kind.'],
  waterGoal: ['🎉 Water goal reached. Lovely care today.', '🎉 All topped up for today. 💧'],
  food: ['🍱 Meal logged. Nourishment matters.', '🍱 Saved. Thank you for feeding yourself well.', '🍱 Logged with kindness.'],
  moneySpend: ['💸 Spend logged mindfully.', '💸 Noted. Every rupee tracked is clarity.'],
  moneyNoSpend: ['🎉 A calm ₹0 day. Well done.', '🎉 No-spend day saved. Gentle discipline.'],
  moneyIncome: ['💰 Income noted. Steady and secure.', '💰 Added to your cashflow.'],
  moneyJar: ['🏺 A little more for future-you.', '🏺 Jar topped up. Quietly growing.'],
  moneyResisted: ['🧊 You waited, and saved {amt}. Wise.', '🧊 Resisted. That money stays with you.'],
  taskDone: ['✅ Done. One less thing to carry.', '✅ Finished. Take a breath.', '✅ Nicely completed.'],
  taskFrog: ['🐸 The hardest one is done. Rest a little.', '🐸 Big task finished. Well done.'],
  sleepBed: ['🌙 Rest well. Tomorrow can wait.', '🌙 Good night. You did enough today.'],
  sleepWake: ['☀️ Good morning. A fresh, gentle start.', '☀️ Awake. Take it slow.'],
  skincare: ['✨ Routine done. A small act of care.', '✨ Your skin thanks you.'],
  skinMood: ['🪞 Skin check saved. Honest and kind.', '🪞 Noted. Every skin day is okay.'],
  gymSet: ['💪 Set done. Rest and breathe.', '🏋️ Nice set. Take your rest.'],
  gymPR: ['🏆 A new personal best. Strong and steady.', '🏆 New record. Well earned.'],
  weight: ['⚖️ Logged. The weekly trend is what matters.', '⚖️ Noted, calmly.'],
  meds: ['💊 Taken. Caring for yourself.', '💊 All done for today.'],
  medical: ['🩺 Visit saved.', '🩺 Logged. Your records are tidy.'],
  reading: ['📚 Pages read. A quiet win.', '📚 Reading logged. Lovely.'],
  period: ['🌸 Logged. Calm, simple, done.', '🌸 Noted. Take care of yourself.'],
  findout: ['⏳ Noted. Curiosity is a gift.', '🧪 Data saved. Gently learning.'],
  philosophy: ['⚫ Reflection saved.', '⚫ A thought, kept safe.'],
  brainDump: ['🌿 {n} spaces logged at once. Effortless.', '🌿 All {n} saved. Easy does it.'],
  lowBattery: ['🪫 Rest mode on. Your streak is protected 🛡️', '🪫 Gentle day. Nothing to prove 🛡️'],
  receiptFooter: ['“BE PROUD OF TODAY.”', '“SMALL STEPS STILL MOVE YOU FORWARD.”', '“REST IS PART OF THE WORK.”'],
  levelUp: ['🆙 Level up. Slow and steady growth.', '🆙 A new level. Well done.'],
  shield: ['🛡️ Grace Shield used. Missing a day is okay.', '🛡️ Your streak is safe. Be kind to yourself.'],
};

// ---------- settings (humor vibe, bias toasts, last-used lines) ----------
const DEFAULTS = { mode: 'sitcom', biasToasts: false, last: {} };
let cache = null;
async function prefs() {
  if (!cache) {
    try { cache = { ...DEFAULTS, ...(await getSettings('humor', DEFAULTS)) }; } catch (err) { console.error(err); cache = { ...DEFAULTS }; }
  }
  return cache;
}
prefs();

export async function getHumor() { return { ...(await prefs()) }; }
export async function setHumor(changes) {
  const p = await prefs();
  Object.assign(p, changes);
  await saveSettings('humor', p);
  document.dispatchEvent(new CustomEvent('humorchange', { detail: { ...p } }));
}

/**
 * A line from a group, never the same one twice in a row: await quip('water').
 * vars fill {n}, {amt} etc. Falls back to `fallback` when the group is missing.
 */
export async function quip(group, vars = {}, fallback = '') {
  const p = await prefs();
  const pool = (p.mode === 'calm' ? CALM : SITCOM)[group] || SITCOM[group];
  if (!pool?.length) return fallback;
  const key = `${p.mode}:${group}`;
  const lastIdx = p.last?.[key];
  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && idx === lastIdx) idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  p.last = { ...(p.last || {}), [key]: idx };
  saveSettings('humor', p).catch((err) => console.error(err));
  return Object.entries(vars).reduce((t, [k, v]) => t.replaceAll(`{${k}}`, String(v)), pool[idx]);
}

// ---------- confetti ----------
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const CONFETTI = ['#ffb4c8', '#c9e8fb', '#c9f2de', '#ffd9bd', '#e1d6ff', '#fff0b3', '#f3d9ee'];

/** A soft burst of confetti from the middle (or from an element). Skipped with "reduce motion". */
export function confetti({ from, count = 36 } = {}) {
  if (reduceMotion()) return;
  const layer = el('div', { className: 'fx-layer', 'aria-hidden': 'true' });
  const r = from?.getBoundingClientRect?.();
  const x0 = r ? r.left + r.width / 2 : window.innerWidth / 2;
  const y0 = r ? r.top + r.height / 2 : window.innerHeight / 3;
  for (let i = 0; i < count; i++) {
    const bit = el('span', { className: 'fx-bit' });
    const angle = Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 140;
    bit.style.left = `${x0}px`;
    bit.style.top = `${y0}px`;
    bit.style.background = CONFETTI[i % CONFETTI.length];
    bit.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    bit.style.setProperty('--dy', `${Math.sin(angle) * dist - 60}px`);
    bit.style.setProperty('--rot', `${Math.round(Math.random() * 720 - 360)}deg`);
    bit.style.animationDelay = `${Math.random() * 80}ms`;
    if (i % 3 === 0) bit.classList.add('fx-bit--round');
    layer.append(bit);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1400);
}

/** "+10 XP" floating up from an element (or the middle). */
export function floatXp(amount, from) {
  if (!amount) return;
  const r = from?.getBoundingClientRect?.();
  const tag = el('span', { className: 'fx-xp', 'aria-hidden': 'true', text: `+${amount} XP` });
  tag.style.left = `${r ? r.left + r.width / 2 : window.innerWidth / 2}px`;
  tag.style.top = `${r ? r.top : window.innerHeight / 2}px`;
  document.body.append(tag);
  setTimeout(() => tag.remove(), 1300);
}

// ---------- cheer toast (drops in at the top) ----------
let cheerBox = null;
let cheerTimer = null;
/** A friendly toast at the top: cheer('🎉 Goal reached!', { confetti: true }). */
export function cheer(text, { burst = false, duration = 2800 } = {}) {
  clearTimeout(cheerTimer);
  cheerBox?.remove();
  cheerBox = el('div', { className: 'cheer', role: 'status' }, [el('span', { text })]);
  document.body.append(cheerBox);
  const box = cheerBox;
  cheerTimer = setTimeout(() => { box.classList.add('cheer--out'); setTimeout(() => box.remove(), 300); }, duration);
  if (burst) confetti();
}

/** A line from the humor engine as a cheer toast: cheerQuip('water', { burst: true }). */
export async function cheerQuip(group, { vars, burst = false, fallback } = {}) {
  cheer(await quip(group, vars, fallback), { burst });
}

// ---------- 🧠 Psychology X-Ray: which behavioural principle just fired (Me → Show live bias toasts) ----------
export const BIASES = {
  fogg: ['Fogg ability', '1–2 taps, so logging takes almost no effort.'],
  endowed: ['Endowed progress', 'You start part-way there, so finishing feels close.'],
  zeigarnik: ['Zeigarnik effect', 'Open rings nudge you to close them.'],
  framing: ['Positive framing', 'Shown as what you can do, not what you did wrong.'],
  loss: ['Loss aversion + grace', 'Streaks matter, but a shield forgives one miss.'],
  reward: ['Variable reward', 'A surprise line or burst keeps it fun.'],
  combo: ['Combo reward', 'Logging many spaces at once feels like a win.'],
  disclosure: ['Progressive disclosure', 'Optional details stay tucked away.'],
  peakEnd: ['Peak-end rule', 'A happy ending (your receipt) is what you remember.'],
};
let biasTimer = null;
export async function bias(key) {
  const p = await prefs();
  if (!p.biasToasts || !BIASES[key]) return;
  const [name, why] = BIASES[key];
  document.querySelector('.bias-toast')?.remove();
  clearTimeout(biasTimer);
  const box = el('div', { className: 'bias-toast', role: 'status' }, [
    el('strong', { text: `🧠 ${name}` }), el('span', { text: why }),
  ]);
  document.body.append(box);
  biasTimer = setTimeout(() => box.remove(), 3200);
}
