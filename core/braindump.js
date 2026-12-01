// 💬 Text your day (RD-10): a WhatsApp-style sheet. Type (or dictate) one messy sentence like
// "Drank 500ml water, had dal rice for lunch, spent 250 on auto, did 30 min gym and finished night
// skincare". A simple offline sentence reader (no internet, no AI) finds the actions for each space,
// shows them as pills you can switch off, then logs them all at once with a combo cheer.
// 🎙️ Voice typing uses the phone's own speech feature where the phone supports it (asks once first).
import { el, button, bottomSheet } from './ui.js';
import { add, update, list, listByDate, getSettings, saveSettings } from './storage.js';
import { today, nowTime, nowDateTime, currentHour } from './dates.js';
import { formatMl, formatMoney, formatNumber } from './format.js';
import { quickExpense } from './moneylink.js';
import { quip, cheer, confetti, bias, floatXp, getHumor, setHumor } from './fx.js';
import { addBonusXp } from './xp.js';
import * as skin from './skincare.js';

const SAMPLES = [
  ['🔥 5-Space combo', 'Drank 500ml water, had dal rice for lunch, spent 250 on auto, did 30 min gym and finished night skincare'],
  ['🌿 Calm evening', 'Did pm skincare, took magnesium, feeling calm and grateful, going to bed'],
  ['☕ Busy morning', 'Drank 750ml, spent 180 on coffee, read 12 pages, finished my frog task'],
];

const num = (s) => Number(String(s).replace(/,/g, ''));
const mealNow = () => {
  const h = currentHour();
  if (h >= 5 && h < 11) return 'breakfast';
  if (h >= 11 && h < 16) return 'lunch';
  if (h >= 19 && h < 23) return 'dinner';
  return 'snack';
};
const MONEY_KIND = [
  [/\b(auto|cab|uber|ola|rapido|bus|metro|train|petrol|fuel|taxi)\b/, 'transport'],
  [/\b(grocer|vegetable|sabzi|milk|kirana|blinkit|zepto)\w*/, 'groceries'],
  [/\b(chai|tea|coffee|lunch|dinner|breakfast|snack|food|swiggy|zomato|pizza|biryani|matcha)\b/, 'food'],
  [/\b(medicine|doctor|pharmacy|gym|clinic|test)\b/, 'health'],
  [/\b(bill|recharge|electricity|wifi|rent)\b/, 'bills'],
];

/** Reads a sentence and returns the actions found: [{ id, key, label, run }]. Pure, nothing saved. */
export async function parse(text) {
  const out = [];
  const clauses = text.toLowerCase().split(/[,;.\n]|\band then\b|\bthen\b|\band\b(?=\s+(?:drank|had|ate|spent|paid|did|took|read|finished|going|got|slept|feeling|weighed|walked|ran))/).map((c) => c.trim()).filter(Boolean);
  const [books, meds, tasks, products] = await Promise.all([list('books').catch(() => []), list('meds').catch(() => []), list('tasks').catch(() => []), list('skinProducts').catch(() => [])]);
  const hasSkin = products.some((p) => p.active !== false);
  let n = 0;
  const push = (key, label, run) => out.push({ id: `a${n++}`, key, label, run });

  for (const c of clauses) {
    let m;
    // 💧 water and other drinks
    if ((m = c.match(/(\d+(?:\.\d+)?)\s*(ml|l|litre|liter|ltr)\b/)) || (m = c.match(/\b(a|one|two|2|three|3)\s+glass(?:es)?\b/))) {
      let ml = m[2] ? num(m[1]) * (/^l/.test(m[2]) ? 1000 : 1) : ({ a: 1, one: 1, two: 2, 2: 2, three: 3, 3: 3 }[m[1]] || 1) * 250;
      if (ml > 0 && ml <= 5000 && !/\b(spent|paid|₹|rs)\b/.test(c)) {
        const drink = /electrolyte|ors\b/.test(c) ? 'electrolyte' : /\btea\b|chai/.test(c) ? 'tea' : /coffee/.test(c) ? 'coffee' : 'water';
        ml = Math.round(ml);
        push('water', `💧 ${formatMl(ml)} ${drink}`, () => add('water', { date: today(), time: nowTime(), amountMl: ml, drink }));
        continue;
      }
    }
    // 💸 money out / in
    if ((m = c.match(/(?:spent|paid|spend|₹|rs\.?|inr)\s*₹?\s*(\d[\d,]*(?:\.\d+)?)(?:\s*(?:rs|rupees|₹))?(?:\s+(?:on|for|at)\s+(.+))?/))) {
      const paise = Math.round(num(m[1]) * 100);
      const what = (m[2] || '').replace(/\b(the|a|an|my)\b/g, '').trim();
      const kind = MONEY_KIND.find(([re]) => re.test(c))?.[1] || 'other';
      if (paise > 0) {
        push('money', `💸 ${formatMoney(paise)}${what ? ` · ${what}` : ''}`, () => quickExpense({ amountPaise: paise, kind, note: what }));
        continue;
      }
    }
    if ((m = c.match(/(?:got|received|earned|salary|income)\D*(\d[\d,]*)/))) {
      const paise = Math.round(num(m[1]) * 100);
      push('money', `💰 +${formatMoney(paise)} income`, () => add('incomes', { date: today(), amountPaise: paise, source: /salary/.test(c) ? 'Salary' : 'Other', note: '' }));
      continue;
    }
    // 🏋️ gym and activities
    if (/\b(gym|workout|lift|ran|run|running|walk|walked|yoga|cycling|cycled|swim|swam|hiit|badminton|cricket|football)\b/.test(c)) {
      const min = (m = c.match(/(\d+)\s*(?:min|mins|minutes|m)\b/)) ? num(m[1]) : (m = c.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour)/)) ? Math.round(num(m[1]) * 60) : 30;
      const what = c.match(/\b(gym|workout|run|running|ran|walk|walked|yoga|cycling|cycled|swim|swam|hiit|badminton|cricket|football)\b/)[1];
      const label = { ran: 'run', running: 'run', walked: 'walk', cycled: 'cycling', swam: 'swim' }[what] || what;
      push('gym', `🏋️ ${min} min ${label}`, () => add('gymSessions', { date: today(), typeId: '', durationMin: min, note: label[0].toUpperCase() + label.slice(1) }));
      continue;
    }
    // 🧴 skincare
    if (/skin ?care|routine|spf|sunscreen|moisturi[sz]/.test(c) && hasSkin) {
      const slot = /\b(pm|night|evening|bed)\b/.test(c) ? 'pm' : /\b(am|morning)\b/.test(c) ? 'am' : (currentHour() >= 16 ? 'pm' : 'am');
      push('skincare', `🧴 ${slot.toUpperCase()} routine done`, () => skin.markSlotDone(slot, today()));
      continue;
    }
    // 📚 reading
    if ((m = c.match(/read\s+(\d+)\s*(?:pages|pgs|page)/)) || (m = c.match(/(\d+)\s*pages/))) {
      const pages = num(m[1]);
      const book = books.find((b) => b.status === 'reading');
      push('reading', `📚 ${pages} pages${book ? ` · ${book.title}` : ''}`, () => add('readingSessions', { date: today(), bookId: book?.id || '', pages, minutes: null }));
      continue;
    }
    // 💊 medicines and supplements
    if ((m = c.match(/\b(?:took|take|had)\s+(?:my\s+)?(.+?)(?:\s+(?:tablet|pill|capsule)s?)?$/)) && /magnesium|omega|vitamin|vit|pill|meds|medicine|tablet|iron|calcium|creatine|whey|zinc|b12|d3/.test(c)) {
      const name = m[1].replace(/\b(my|the|a)\b/g, '').trim();
      const med = meds.find((x) => x.active !== false && name.includes((x.name || '').toLowerCase()));
      if (med) push('medical', `💊 ${med.name} taken`, () => add('medDoses', { date: today(), medId: med.id, slot: currentHour() < 15 ? 'am' : 'pm', time: nowTime() }));
      else push('food', `💊 ${name} (supplement)`, () => add('suppDoses', { date: today(), name, time: nowTime() }));
      continue;
    }
    // ✅ tasks
    if ((m = c.match(/\b(?:finished|completed|done with|did|crossed off)\s+(?:my\s+|the\s+)?(.+?)(?:\s+task)?$/)) && /task|frog|todo|to-do/.test(c)) {
      const words = m[1].replace(/\b(frog|task|todo|to-do)\b/g, '').trim();
      const open = tasks.filter((t) => !t.done);
      const match = (words && open.find((t) => t.title.toLowerCase().includes(words)))
        || (/frog/.test(c) ? open.sort((a, b) => ({ high: 0, normal: 1, low: 2 }[a.priority] ?? 1) - ({ high: 0, normal: 1, low: 2 }[b.priority] ?? 1))[0] : null);
      if (match) push('tasks', `✅ ${match.title}`, () => update('tasks', match.id, { done: true, doneAt: nowDateTime() }));
      else if (words) push('tasks', `✅ ${words} (new, done)`, () => add('tasks', { title: words[0].toUpperCase() + words.slice(1), priority: 'normal', repeat: 'none', done: true, doneAt: nowDateTime(), dueDate: today() }));
      continue;
    }
    // 😴 sleep and naps
    if ((m = c.match(/nap(?:ped)?\D*(\d+)\s*(?:min|m)/)) || (/\bnap\b/.test(c) && (m = [null, '20']))) {
      const minutes = num(m[1]);
      push('sleep', `⚡ ${minutes} min nap`, () => add('naps', { date: today(), start: nowTime(), minutes }));
      continue;
    }
    if (/going to bed|off to bed|going to sleep|good ?night/.test(c)) {
      push('sleep', '🌙 Going to bed now', async () => {
        await saveSettings('sleep', { pendingBedTime: nowDateTime() });
        document.dispatchEvent(new CustomEvent('sleepchange', { detail: { sleeping: true } }));
      });
      continue;
    }
    // ⚖️ weight
    if ((m = c.match(/weigh(?:ed|t|ing)?\D*(\d{2,3}(?:\.\d)?)\s*kg/))) {
      const kg = Number(num(m[1]).toFixed(1));
      push('weight', `⚖️ ${formatNumber(kg, 1)} kg`, async () => {
        const existing = (await listByDate('weight', today()))[0];
        if (existing) await update('weight', existing.id, { weightKg: kg });
        else await add('weight', { date: today(), weightKg: kg });
      });
      continue;
    }
    // 🍱 food (after the others, so "spent 250 on lunch" stays money)
    if (/\b(had|ate|eat|eaten|lunch|dinner|breakfast|snack|meal)\b/.test(c)) {
      const kcal = (m = c.match(/(\d+)\s*(?:kcal|cal|calories)/)) ? num(m[1]) : null;
      const meal = c.match(/\b(breakfast|lunch|dinner|snack)\b/)?.[1] || mealNow();
      const name = c.replace(/\b(had|ate|eat|eaten|for|my|a|an|some|the|lunch|dinner|breakfast|snack|meal|\d+\s*(?:kcal|cal|calories))\b/g, ' ').replace(/\s+/g, ' ').trim() || meal;
      const nice = name[0].toUpperCase() + name.slice(1);
      push('food', `🍱 ${nice}${kcal ? ` · ${kcal} kcal` : ''} (${meal})`, () => add('foodLog', {
        date: today(), time: nowTime(), meal, foodName: nice, quantity: 1, quantityUnit: 'serving', servingName: '', servingGrams: null,
        grams: null, kcal, proteinG: null, carbsG: null, fatG: null, fibreG: null, fromDump: true,
      }));
      continue;
    }
    // ⚫ feelings and reflections
    if ((m = c.match(/\b(?:feeling|feel|felt|grateful|thankful)\b\s*(.*)/))) {
      const t = c[0].toUpperCase() + c.slice(1);
      push('philosophy', `⚫ “${t}”`, () => add('thoughts', { date: today(), kind: 'reflection', prompt: 'Text your day', text: t }));
    }
  }
  return out;
}

export async function openBrainDump(prefill = '') {
  const sheet = bottomSheet({ title: '💬 Text your day', module: 'home', className: 'dump' });
  const input = el('textarea', {
    className: 'input dump__input', rows: 3, 'aria-label': 'Text your day',
    placeholder: 'e.g. Drank 500ml, spent 180 on coffee, read 12 pages, did skincare, feeling calm…',
  });
  input.value = prefill;
  const chips = el('div', { className: 'dump__chips', 'aria-live': 'polite' });
  const badgeEl = el('span', { className: 'dump__count', text: '0 spaces found' });
  const submit = button({ label: '🚀 Log everything', variant: 'primary', block: true, disabled: true });
  let actions = [];
  const off = new Set();

  const paint = () => {
    const on = actions.filter((a) => !off.has(a.id));
    const spaces = new Set(on.map((a) => a.key));
    badgeEl.textContent = `${spaces.size} space${spaces.size === 1 ? '' : 's'} · ${on.length} action${on.length === 1 ? '' : 's'}`;
    submit.disabled = !on.length;
    submit.lastChild.textContent = spaces.size > 1 ? `🚀 Log ${spaces.size}-space combo` : on.length ? '🚀 Log it' : '🚀 Log everything';
    chips.replaceChildren(...(actions.length ? actions.map((a) => el('button', {
      type: 'button', className: `dump__chip mod-${a.key}${off.has(a.id) ? ' is-off' : ''}`, 'aria-pressed': String(!off.has(a.id)),
      title: off.has(a.id) ? 'Tap to include' : 'Tap to leave out',
      onClick: () => { if (off.has(a.id)) off.delete(a.id); else off.add(a.id); paint(); },
    }, [a.label])) : [el('span', { className: 'muted', text: 'Actions will appear here as you type. Tap one to leave it out.' })]));
  };
  let timer = null;
  const reparse = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => { actions = await parse(input.value); off.clear(); paint(); }, 180);
  };
  input.addEventListener('input', reparse);

  submit.addEventListener('click', async () => {
    const on = actions.filter((a) => !off.has(a.id));
    if (!on.length) return;
    submit.disabled = true;
    let ok = 0;
    for (const a of on) {
      try { await a.run(); ok += 1; } catch (err) { console.error(err); }
    }
    const spaces = new Set(on.map((a) => a.key)).size;
    sheet.close();
    if (spaces > 1) {
      await addBonusXp(spaces * 5);
      confetti();
      cheer(`${await quip('brainDump', { n: spaces })}  ${spaces}x MULTI-SPACE COMBO!`);
      bias('combo');
    } else {
      cheer(`✅ ${ok} thing${ok === 1 ? '' : 's'} logged`);
    }
    floatXp(ok * 10 + (spaces > 1 ? spaces * 5 : 0));
    document.dispatchEvent(new CustomEvent('datachange'));
    if (!location.hash || location.hash === '#/' || location.hash === '#') window.dispatchEvent(new HashChangeEvent('hashchange'));
  });

  // 🎙️ Voice (fixed 1 Dec 2026): uses the phone's own speech feature. Shown only where the phone supports it.
  // The first tap asks once (the phone's speech service may send your voice online to turn it into text).
  const mic = voiceButton({
    onText: (said) => { input.value = input.value ? `${input.value}, ${said}` : said; reparse(); },
    onLive: (partial) => { liveText.textContent = partial ? `🎙️ “${partial}”` : ''; },
  });
  const liveText = el('p', { className: 'muted dump__live', 'aria-live': 'polite' });

  sheet.body.append(
    el('p', { className: 'muted', text: 'Type or say one messy sentence. It\'s split across your spaces right here on your phone.' }),
    el('div', { className: 'pills pills--scroll' }, SAMPLES.map(([label, text]) => el('button', {
      type: 'button', className: 'pill', onClick: () => { input.value = text; reparse(); bias('fogg'); },
    }, [label]))),
    el('div', { className: 'dump__box' }, [input, liveText, el('div', { className: 'dump__row' }, [mic || el('span', { className: 'muted dump__tip', text: 'Tip: your keyboard’s 🎙️ works here too' }), badgeEl])]),
    el('p', { className: 'eyebrow', text: 'Found in your text' }),
    chips,
    submit,
  );
  paint();
  sheet.open();
  if (prefill) reparse();
  setTimeout(() => input.focus(), 120);
}


// ---------- 🎙️ Voice button (fixed 1 Dec 2026) ----------
// Returns null on phones / browsers without speech recognition (e.g. Firefox, or an iPhone home-screen app),
// so no button is shown there. Otherwise: first tap asks once, then listens; tap again to stop.
const VOICE_ERRORS = {
  'not-allowed': 'The microphone is blocked. Allow the mic for this app in your phone\'s browser settings, then try again.',
  'service-not-allowed': 'Voice typing isn\'t available here. Your keyboard\'s 🎙️ works in the box too.',
  'audio-capture': 'No microphone was found.',
  network: 'Voice typing needs internet on this phone. You can type instead 💬',
  'no-speech': 'Didn\'t catch anything. Tap 🎙️ and speak a little closer.',
  aborted: '',
  'language-not-supported': 'Voice typing in English (India) isn\'t available on this phone.',
};

function voiceButton({ onText, onLive }) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) return null;
  const label = el('span', { text: '🎙️ Voice' });
  const wave = el('span', { className: 'dump__wave', 'aria-hidden': 'true' }, [el('i'), el('i'), el('i'), el('i'), el('i')]);
  const btn = el('button', { type: 'button', className: 'dump__mic', 'aria-pressed': 'false' }, [label, wave]);
  let rec = null;
  let finalText = '';
  const idle = () => { rec = null; btn.classList.remove('is-listening'); btn.setAttribute('aria-pressed', 'false'); label.textContent = '🎙️ Voice'; onLive(''); };
  const listen = () => {
    try {
      rec = new Speech();
      rec.lang = 'en-IN';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      finalText = '';
      rec.onresult = (e) => {
        let live = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) finalText += `${t} `; else live += t;
        }
        onLive(live || finalText.trim());
      };
      rec.onerror = (e) => {
        const msg = VOICE_ERRORS[e.error] ?? 'Voice typing stopped. You can type instead 💬';
        if (msg) cheer(msg);
        if (e.error === 'service-not-allowed') btn.hidden = true;
      };
      rec.onend = () => { const said = finalText.trim(); idle(); if (said) onText(said); };
      rec.start();
      btn.classList.add('is-listening');
      btn.setAttribute('aria-pressed', 'true');
      label.textContent = 'Listening… tap to stop';
    } catch (err) {
      console.error(err);
      idle();
      cheer('Voice typing couldn\'t start here. Your keyboard\'s 🎙️ works in the box too.');
    }
  };
  btn.addEventListener('click', async () => {
    if (rec) { rec.stop(); return; }
    const humor = await getHumor();
    if (humor.voice) { listen(); return; }
    // Ask once: the phone's speech service may send the voice online to turn it into text.
    const sheet = bottomSheet({ title: '🎙️ Use voice typing?', module: 'home' });
    sheet.body.append(
      el('p', { text: 'Your phone\'s own speech service (Google or Apple) turns what you say into text. It may send your voice over the internet to do that. Nothing else leaves the app.' }),
      button({ label: 'Yes, use my voice', variant: 'primary', block: true, onClick: async () => { await setHumor({ voice: true }); sheet.close(); listen(); } }),
      button({ label: 'Not now', variant: 'ghost', block: true, onClick: () => sheet.close() }),
    );
    sheet.open();
  });
  return btn;
}
