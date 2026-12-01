// 🏠 Home (RD-7, RD-8): the daily overview feed.
// ⚡ Peak / 🌿 Cozy / 🪫 Low Battery switch, greeting with Aura points (AP) bar, the mushroom buddy with a tappable
// speech bubble, the pulsing "💬 Text your day" bar, Instagram-style story rings (tap → full-screen
// quick-log stories), the 🔮 Day Aura card, filter chips and the Today cards (hold a card for quick
// reactions). 🪫 Low Battery turns Home into a quiet sanctuary: a Grace Shield for today, a 4-7-8
// breathing orb and 3 gentle micro-wins. Only your choices are saved (in the "me" settings row).
import { el, button, modules, progressBar, onLongPress } from './ui.js';
import { list, listByDate, getSettings, add } from './storage.js';
import { today, yesterday, currentHour, formatDate, nowTime, nowDateTime, weekStart, sleepMinutes, formatDuration } from './dates.js';
import { formatMl, formatMoney, formatNumber } from './format.js';
import { buddy, withName } from './buddy.js';
import { todaySection, readingBanner } from './home.js';
import { xpInfo, getMe, saveMe, XP_PER_LEVEL } from './xp.js';
import { quip, cheer, cheerQuip, confetti, floatXp, bias, getHumor } from './fx.js';
import { GROUPS } from './spaces.js';
import { dayFacts } from './synergy.js';
import { quickExpense } from './moneylink.js';
import * as skin from './skincare.js';

const STORY_ORDER = ['skincare', 'water', 'food', 'tasks', 'gym', 'sleep', 'money'];
const STORY_NAMES = { skincare: 'Glow', water: 'Water', food: 'Food', tasks: 'Tasks', gym: 'Gym', sleep: 'Sleep', money: 'Money' };

// ---------- energy mode (per day) ----------
export async function energyMode(day = today()) {
  const me = await getMe();
  return me.energy?.date === day ? me.energy.mode : 'peak';
}
async function setEnergy(mode) {
  const me = await getMe();
  const day = today();
  const lowBatteryDays = mode === 'low'
    ? [...new Set([...me.lowBatteryDays, day])].slice(-90)
    : me.lowBatteryDays.filter((d) => d !== day || me.loggedLow?.[day]);
  await saveMe({ energy: { date: day, mode }, lowBatteryDays });
}

// xpInfo reads every drawer; Home asks twice while drawing, so share one read.
let xpPromise = null;
function cachedXp() {
  if (!xpPromise) { xpPromise = xpInfo(); setTimeout(() => { xpPromise = null; }, 1500); }
  return xpPromise;
}

// ---------- mascot mood ----------
async function mascotMood() {
  const hour = currentHour();
  const [sleepS, xp, mode] = await Promise.all([getSettings('sleep', { pendingBedTime: null }), cachedXp(), energyMode()]);
  if (sleepS.pendingBedTime || hour >= 23 || hour < 5) return 'sleeping';
  if (mode === 'low') return 'cozy';
  if (xp.todayLogs >= 6) return 'glowing';
  if (xp.todayLogs >= 3) return 'hyped';
  if (hour >= 19) return 'cozy';
  return 'calm';
}
const MOOD_FACE = { sleeping: 'sleep', glowing: 'happy', hyped: 'happy', cozy: 'content', calm: 'calm' };
const MOOD_WORD = { sleeping: '😴 sleeping', glowing: '✨ glowing', hyped: '⚡ hyped', cozy: '🧣 cozy', calm: '🍃 calm' };

// ---------- story rings ----------
async function ringData(key, day) {
  const f = await dayFacts(day);
  switch (key) {
    case 'water': return { pct: (f.waterMl / f.waterGoal) * 100, text: `${formatMl(f.waterMl)} of ${formatMl(f.waterGoal)}` };
    case 'food': return { pct: f.kcalTarget ? (f.kcal / f.kcalTarget) * 100 : (f.foodCount ? 50 : 0), text: f.foodCount ? `${formatNumber(Math.round(f.kcal))} kcal${f.kcalTarget ? ` of ${formatNumber(f.kcalTarget)}` : ''}` : 'Nothing logged yet' };
    case 'sleep': return { pct: f.sleepMin === null ? 0 : (f.sleepMin / f.sleepTarget) * 100, text: f.sleepMin === null ? 'Last night not logged' : `${formatDuration(f.sleepMin)} last night` };
    case 'gym': {
      const s = await getSettings('gym', { weeklyGoal: 3 });
      const n = (await list('gymSessions')).filter((g) => g.date >= weekStart(day) && g.date <= day).length;
      const goal = s.weeklyGoal > 0 ? s.weeklyGoal : 3;
      return { pct: (n / goal) * 100, text: `${n} of ${goal} workouts this week${f.worked ? ' · done today 💪' : ''}` };
    }
    case 'tasks': {
      const all = await list('tasks');
      const due = all.filter((t) => t.dueDate === day || (t.done && String(t.doneAt || '').slice(0, 10) === day));
      const done = due.filter((t) => t.done).length;
      return { pct: due.length ? (done / due.length) * 100 : 0, text: due.length ? `${done} of ${due.length} done today` : 'Nothing due today', due: due.filter((t) => !t.done) };
    }
    case 'skincare': {
      const data = await skin.loadDay(day);
      const slots = Object.keys(skin.SLOTS).filter((s) => data[s].items.length);
      const done = slots.filter((s) => data[s].routine).length;
      return { pct: slots.length ? (done / slots.length) * 100 : 0, text: slots.length ? `${done} of ${slots.length} routines` : 'No routine today', data, slots };
    }
    case 'money': {
      const spent = (await listByDate('expenses', day)).reduce((s, e) => s + (Number(e.amountPaise) || 0), 0);
      return { pct: spent ? 100 : 0, text: spent ? `${formatMoney(spent)} spent today` : '₹0 so far today', spent };
    }
    default: return { pct: 0, text: '' };
  }
}

function storyRings(day, onOpen) {
  const row = el('div', { className: 'story-row', role: 'list' });
  STORY_ORDER.forEach((key, i) => {
    // 1 Dec 2026: a full Instagram-style gradient ring (never half empty); ✓ once that goal is complete.
    const ring = el('span', { className: 'story__ring' }, [el('span', { className: 'story__inner' }, [el('span', { className: 'story__emoji', 'aria-hidden': 'true', text: modules[key].emoji })])]);
    const item = el('button', { type: 'button', className: `story mod-${key}`, role: 'listitem', onClick: () => onOpen(i) }, [
      ring, el('span', { className: 'story__name', text: STORY_NAMES[key] }),
    ]);
    row.append(item);
    ringData(key, day).then((d) => {
      if (d.pct >= 100) ring.append(el('span', { className: 'story__tick', 'aria-hidden': 'true', text: '✓' }));
      item.classList.toggle('story--done', d.pct >= 100);
      item.setAttribute('aria-label', `${STORY_NAMES[key]}: ${d.text}. Open story`);
    }).catch((err) => console.error(err));
  });
  return row;
}

// Full-screen story with quick-log buttons; tap the left/right edges to move between trackers.
function openStories(start, redraw) {
  let index = start;
  const day = today();
  const bars = el('div', { className: 'stories__bars' }, STORY_ORDER.map(() => el('span', { className: 'stories__bar' }, [el('i')])));
  const head = el('div', { className: 'stories__head' });
  const body = el('div', { className: 'stories__body' });
  const dlg = el('dialog', { className: 'stories', 'aria-label': 'Today\'s stories' });
  const go = (by) => {
    const next = index + by;
    if (next < 0 || next >= STORY_ORDER.length) { dlg.close(); return; }
    index = next;
    paint();
  };
  const after = async (text) => {
    if (text) cheer(text);
    floatXp(10);
    await paint();
    redraw();
  };
  async function paint() {
    const key = STORY_ORDER[index];
    dlg.className = `stories mod-${key}`;
    [...bars.children].forEach((b, i) => { b.classList.toggle('is-past', i < index); b.classList.toggle('is-now', i === index); });
    const d = await ringData(key, day);
    head.replaceChildren(
      el('span', { className: 'stories__icon', 'aria-hidden': 'true', text: modules[key].emoji }),
      el('div', { className: 'stories__titles' }, [el('strong', { text: modules[key].label }), el('span', { text: d.text })]),
      button({ icon: 'close', variant: 'ghost', ariaLabel: 'Close stories', onClick: () => dlg.close() }),
    );
    const big = el('div', { className: 'stories__big', text: `${Math.min(999, Math.round(d.pct))}%` });
    const actions = el('div', { className: 'stories__actions' });
    const act = (label, run) => actions.append(button({ label, variant: 'secondary', onClick: run }));
    if (key === 'water') {
      for (const ml of [150, 250, 500]) act(`+${ml} ml`, async () => { await add('water', { date: day, time: nowTime(), amountMl: ml, drink: 'water' }); after(await quip('water')); });
    } else if (key === 'food') {
      act('🔁 Same as yesterday', async () => { const n = await sameAsYesterday(); after(n ? `🍱 ${n} item${n === 1 ? '' : 's'} copied from yesterday` : 'Nothing logged yesterday'); });
      act('🍱 Log a meal', () => { dlg.close(); import('./composer.js').then((m) => m.openComposer('food')); });
    } else if (key === 'tasks') {
      for (const t of (d.due || []).slice(0, 4)) {
        act(`✓ ${t.title}`, async () => {
          const { update } = await import('./storage.js');
          await update('tasks', t.id, { done: true, doneAt: nowDateTime() });
          after(await quip('taskDone'));
        });
      }
      act('+ Task', () => { dlg.close(); import('./composer.js').then((m) => m.openComposer('tasks')); });
    } else if (key === 'skincare') {
      for (const slot of d.slots || []) {
        if (d.data[slot].routine) continue;
        act(`${skin.SLOTS[slot].emoji} ${skin.SLOTS[slot].word} done`, async () => { await skin.markSlotDone(slot, day); after(await quip('skincare')); });
      }
      if (!(d.slots || []).length) act('🧴 Open Skincare', () => { location.hash = '#/skincare'; });
    } else if (key === 'money') {
      act('☕ ₹20 Chai', async () => { await quickExpense({ amountPaise: 2000, kind: 'food', note: 'Chai' }); after(await quip('moneySpend')); });
      act('🛺 ₹100 Auto', async () => { await quickExpense({ amountPaise: 10000, kind: 'transport', note: 'Auto' }); after(await quip('moneySpend')); });
      act('+ Spend', () => { dlg.close(); import('./composer.js').then((m) => m.openComposer('money')); });
    } else {
      act(`Open ${modules[key].label}`, () => { dlg.close(); location.hash = `#/${key}`; });
      act(key === 'sleep' ? '+ Nap / log' : '+ Log', () => { dlg.close(); import('./composer.js').then((m) => m.openComposer(key)); });
    }
    body.replaceChildren(big, actions);
  }
  dlg.append(
    bars, head,
    el('button', { type: 'button', className: 'stories__edge stories__edge--left', 'aria-label': 'Previous', onClick: () => go(-1) }),
    el('button', { type: 'button', className: 'stories__edge stories__edge--right', 'aria-label': 'Next', onClick: () => go(1) }),
    body,
    el('div', { className: 'stories__foot' }, [
      button({ label: '← Prev', variant: 'ghost', onClick: () => go(-1) }),
      el('span', { text: 'Tap the edges to glide' }),
      button({ label: 'Next →', variant: 'ghost', onClick: () => go(1) }),
    ]),
  );
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
  window.addEventListener('hashchange', () => { if (dlg.open) dlg.close(); }, { once: true });
  document.body.append(dlg);
  dlg.showModal();
  bias('zeigarnik');
  paint();
}

/** Copies yesterday's food log to today. Returns how many items were copied. */
export async function sameAsYesterday() {
  const rows = await listByDate('foodLog', yesterday());
  for (const r of rows) {
    const { id, createdAt, updatedAt, ...rest } = r;
    await add('foodLog', { ...rest, date: today() });
  }
  return rows.length;
}

// ---------- long-press reactions on Today cards ----------
const REACTIONS = {
  water: [['+250 ml', async () => { await add('water', { date: today(), time: nowTime(), amountMl: 250, drink: 'water' }); return quip('water'); }],
    ['+500 ml', async () => { await add('water', { date: today(), time: nowTime(), amountMl: 500, drink: 'water' }); return quip('water'); }],
    ['⚡ Electrolyte', async () => { await add('water', { date: today(), time: nowTime(), amountMl: 500, drink: 'electrolyte' }); return quip('water'); }]],
  money: [['☕ ₹100 Tea', async () => { await quickExpense({ amountPaise: 10000, kind: 'food', note: 'Tea' }); return quip('moneySpend'); }],
    ['🎉 No-Spend', async () => {
      const spent = (await listByDate('expenses', today())).length;
      if (spent) return 'You already logged spending today — still proud of you 💚';
      const me = await getMe();
      await saveMe({ noSpendDays: [...new Set([...(me.noSpendDays || []), today()])] });
      confetti();
      return quip('moneyNoSpend');
    }]],
  food: [['🔁 Same as yesterday', async () => { const n = await sameAsYesterday(); return n ? `🍱 ${n} item${n === 1 ? '' : 's'} copied` : 'Nothing logged yesterday'; }],
    ['🍱 Log meal', async () => { (await import('./composer.js')).openComposer('food'); return ''; }]],
  sleep: [['⚡ 20m nap', async () => { await add('naps', { date: today(), start: nowTime(), minutes: 20 }).catch(() => null); return '⚡ 20-minute power nap logged'; }]],
  gym: [['💪 Quick 30m', async () => { await add('gymSessions', { date: today(), typeId: '', durationMin: 30, note: 'Quick workout' }); return quip('gymSet'); }]],
  tasks: [['+ Task', async () => { (await import('./composer.js')).openComposer('tasks'); return ''; }]],
};

function reactionPicker(card, key, redraw) {
  const items = REACTIONS[key] || [[`Open ${modules[key]?.label || ''}`, async () => { location.hash = `#/${key}`; return ''; }]];
  const r = card.getBoundingClientRect();
  const back = el('div', { className: 'react-back' });
  const bar = el('div', { className: 'react-bar', role: 'menu', 'aria-label': `${modules[key]?.label} quick actions` }, items.map(([label, run]) => el('button', {
    type: 'button', role: 'menuitem', className: 'react-bar__btn',
    onClick: async () => {
      close();
      const text = await run();
      if (text) { cheer(text); floatXp(10, card); }
      bias('fogg');
      redraw();
    },
  }, [label])));
  const close = () => { back.remove(); bar.remove(); };
  back.addEventListener('click', close);
  bar.style.top = `${Math.max(70, r.top - 58)}px`;
  document.body.append(back, bar);
  bar.querySelector('button')?.focus();
  bar.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

// ---------- 🪫 Low-Battery sanctuary ----------
function breathingOrb() {
  const orb = el('div', { className: 'orb', 'aria-hidden': 'true' });
  const phase = el('p', { className: 'orb__phase', 'aria-live': 'polite', text: 'Tap start when you\'re ready' });
  const count = el('p', { className: 'orb__count muted' });
  let timer = null;
  let running = false;
  const PHASES = [['Breathe in', 4, 'in'], ['Hold', 7, 'hold'], ['Breathe out', 8, 'out']];
  const stop = () => { clearTimeout(timer); running = false; orb.className = 'orb'; phase.textContent = 'Paused. Tap start again anytime'; count.textContent = ''; startBtn.lastChild.textContent = '▶ Start 4-7-8'; };
  const run = (i, left, rounds) => {
    if (!orb.isConnected) return;
    const [word, secs, cls] = PHASES[i];
    if (left === secs) orb.className = `orb orb--${cls}`;
    phase.textContent = word;
    count.textContent = `${left}… · round ${rounds}`;
    timer = setTimeout(() => {
      if (left > 1) run(i, left - 1, rounds);
      else if (i < 2) run(i + 1, PHASES[i + 1][1], rounds);
      else if (rounds < 4) run(0, 4, rounds + 1);
      else { stop(); phase.textContent = '4 rounds done. Lovely 🌿'; }
    }, 1000);
  };
  const startBtn = button({ label: '▶ Start 4-7-8', variant: 'primary', onClick: () => { if (running) { stop(); return; } running = true; startBtn.lastChild.textContent = '⏸ Pause'; run(0, 4, 1); } });
  return el('section', { className: 'card sanctuary__orb' }, [
    el('p', { className: 'eyebrow', text: '4-7-8 breathing' }), orb, phase, count, startBtn,
  ]);
}

async function sanctuary(root, redraw) {
  const day = today();
  const me = await getMe();
  const wins = me.microWins?.[day] || [];
  const WINS = [
    ['water', '💧 Drink one glass of water', async () => add('water', { date: day, time: nowTime(), amountMl: 250, drink: 'water' })],
    ['eat', '🍲 Eat something nourishing', null],
    ['rest', '🛋️ Rest without guilt', null],
  ];
  const list = el('div', { className: 'stack' }, WINS.map(([id, label, run]) => {
    const done = wins.includes(id);
    return el('button', {
      type: 'button', className: `micro-win${done ? ' is-done' : ''}`, 'aria-pressed': String(done),
      onClick: async () => {
        const fresh = await getMe();
        const now = fresh.microWins?.[day] || [];
        const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
        if (!now.includes(id) && run) await run();
        await saveMe({ microWins: { [day]: next } });
        if (next.length === 3 && !now.includes(id)) { confetti(); cheer('🌿 All 3 gentle wins. That\'s plenty for today.'); }
        redraw();
      },
    }, [el('span', { className: 'micro-win__tick', 'aria-hidden': 'true', text: done ? '✓' : '' }), el('span', { text: label })]);
  }));
  const greeting = await quip('lowBattery');
  root.append(
    el('section', { className: 'card sanctuary__hello' }, [
      buddy({ size: 72, face: 'content' }),
      el('p', { className: 'sanctuary__line', text: greeting }),
      el('p', { className: 'muted', text: '🛡️ Grace Shield is on for today. Everything else can wait.' }),
    ]),
    breathingOrb(),
    el('section', { className: 'card' }, [el('h2', { className: 'card__title', text: '🌱 Just 3 tiny wins' }), list]),
  );
}

// ---------- the Home screen ----------
export async function renderHome(root, { name = '', order, installSlot, sleepCard }) {
  const day = today();
  const hour = currentHour();
  const [greeting, emoji] = hour >= 5 && hour < 12 ? ['Good morning', '☀️'] : hour >= 12 && hour < 17 ? ['Good afternoon', '🌤️'] : ['Good evening', '🌙'];
  const mode = await energyMode(day);
  const redraw = () => { if (root.isConnected) { root.replaceChildren(); renderHome(root, { name, order, installSlot, sleepCard }); } };

  // ⚡ / 🌿 / 🪫 switch
  const modes = [['peak', '⚡ Peak'], ['cozy', '🌿 Cozy'], ['low', '🪫 Low Battery']];
  const energy = el('div', { className: 'energy', role: 'group', 'aria-label': 'Energy today' }, modes.map(([m, label]) => el('button', {
    type: 'button', className: `energy__btn${m === mode ? ' is-on' : ''}`, 'aria-pressed': String(m === mode),
    onClick: async () => {
      if (m === mode) return;
      await setEnergy(m);
      if (m === 'low') bias('loss');
      redraw();
    },
  }, [label])));

  // Greeting, Aura points bar and the buddy with its speech bubble.
  const [xp, mood, firstLine, humor] = await Promise.all([cachedXp(), mascotMood(), quip('mascot'), getHumor()]);
  const friend = buddy({ size: 76, face: MOOD_FACE[mood], mood: mood === 'sleeping' ? 'sleepy' : 'idle' });
  const bubbleText = el('span', { className: 'bubble__text', text: `“${firstLine}”` });
  const bubbleTag = el('span', { className: 'bubble__tag', text: humor.mode === 'calm' ? '🌿 Calm' : '😄 Witty' });
  const bubble = el('button', {
    type: 'button', className: 'bubble', 'aria-live': 'polite', 'aria-label': 'Buddy says. Tap for another line',
    onClick: async () => { friend.hop(); bubbleText.textContent = `“${await quip('mascot')}”`; bias('reward'); },
  }, [bubbleText, bubbleTag]);
  const head = el('section', { className: 'home-head' }, [
    el('div', { className: 'home-head__words' }, [
      el('h2', { className: 'home-head__title', text: `${greeting}${name ? `, ${name}` : ''} ${emoji}` }),
      el('p', { className: 'muted home-head__date', text: `${formatDate(day, { weekday: true })} · ${xp.intoLevel}/${XP_PER_LEVEL} AP to Lv.${xp.level + 1}` }),
      progressBar({ value: xp.intoLevel, max: XP_PER_LEVEL, label: 'Aura points to next level' }),
    ]),
    el('button', {
      type: 'button', className: 'home-head__buddy', 'aria-label': `Your buddy is ${MOOD_WORD[mood]}. Tap to say hi`,
      onClick: async () => { friend.hop(); bubbleText.textContent = `“${await quip('mascot')}”`; },
    }, [friend, el('span', { className: 'home-head__mood', text: MOOD_WORD[mood] })]),
  ]);
  head.querySelector('.progress')?.classList.add('mod-home');

  root.append(energy, head);

  if (mode === 'low') {
    await sanctuary(root, redraw);
    return;
  }

  // 💬 Text your day
  const dump = el('button', {
    type: 'button', className: 'dump-bar', 'aria-haspopup': 'dialog',
    onClick: () => import('./braindump.js').then((m) => m.openBrainDump()),
  }, [
    el('span', { className: 'dump-bar__icon', 'aria-hidden': 'true', text: '💬' }),
    el('span', { className: 'dump-bar__text' }, [
      el('strong', { text: '💬 One shot: log many spaces in one sentence' }),
      el('span', { className: 'muted', text: '“500ml water, dal rice lunch, 250 on auto, 30 min gym…”' }),
    ]),
    el('span', { className: 'dump-bar__mic', 'aria-hidden': 'true', text: '🎙️' }),
  ]);

  // ✏️ Your pinned note (1 Dec 2026), shown under the buddy's bubble.
  const pin = await pinnedNoteCard();
  root.append(bubble, ...(pin ? [pin] : []), dump, storyRings(day, (i) => openStories(i, redraw)));

  if (sleepCard) root.append(sleepCard);

  if (mode === 'peak') {
    const auraSlot = el('div');
    root.append(auraSlot);
    import('./aura.js').then((m) => m.auraCard()).then((c) => auraSlot.replaceWith(c)).catch((err) => console.error(err));
  }

  // Today's pulse: filter chips + Today cards (hold for quick reactions).
  const groupOf = (key) => GROUPS.find((g) => g.spaces.includes(key))?.key || 'core';
  let filter = 'all';
  const section = todaySection(mode === 'cozy' ? order.filter((k) => groupOf(k) === 'core') : order);
  const chips = el('div', { className: 'pills pills--scroll home-chips', role: 'group', 'aria-label': 'Filter today\'s cards' });
  const chipDefs = [['all', '✨ All'], ...GROUPS.map((g) => [g.key, `${g.emoji} ${g.label}`])];
  const paintFilter = () => {
    for (const c of chips.children) { const on = c.dataset.value === filter; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on)); }
    for (const cardEl of section.querySelectorAll('.today-card')) {
      const key = [...cardEl.classList].find((c) => c.startsWith('mod-'))?.slice(4);
      cardEl.hidden = filter !== 'all' && groupOf(key) !== filter;
    }
  };
  for (const [value, label] of chipDefs) chips.append(el('button', { type: 'button', className: 'pill', 'data-value': value, onClick: () => { filter = value; paintFilter(); } }, [label]));
  section.querySelector('.today__title').textContent = '📅 Today\'s pulse';
  section.querySelector('.today__title').after(el('p', { className: 'muted today__hint', text: 'Hold any card for quick actions' }));
  if (mode === 'peak') section.querySelector('.today__title').after(chips);
  // Cards arrive a moment later: hook up long-press as they appear.
  new MutationObserver(() => {
    for (const cardEl of section.querySelectorAll('.today-card:not([data-react])')) {
      cardEl.dataset.react = '1';
      const key = [...cardEl.classList].find((c) => c.startsWith('mod-'))?.slice(4);
      if (key) onLongPress(cardEl, () => reactionPicker(cardEl, key, redraw));
    }
    paintFilter();
  }).observe(section, { childList: true, subtree: true });
  paintFilter();

  root.append(readingBanner(), section, installSlot);
}


// ---------- ✏️ Pinned note (1 Dec 2026) ----------
// Anything you like, pinned on Home. Saved in the "home" settings row (never synced).
async function pinnedNoteCard() {
  const { note = '' } = await getSettings('home', { note: '' });
  if (!note.trim()) return null;
  return el('button', { type: 'button', className: 'pinned-note', 'aria-label': 'Your pinned note. Tap to change it', onClick: () => openNoteSheet() }, [
    el('span', { className: 'pinned-note__pin', 'aria-hidden': 'true', text: '📌' }),
    el('p', { className: 'pinned-note__text', text: note }),
  ]);
}

export async function openNoteSheet() {
  const { bottomSheet, input } = await import('./ui.js');
  const { saveSettings } = await import('./storage.js');
  const { note = '' } = await getSettings('home', { note: '' });
  const sheet = bottomSheet({ title: '✏️ Pin a note on Home', module: 'home' });
  const box = input({ label: 'Your note', type: 'textarea', value: note, placeholder: 'A quote, a reminder, anything you like.' });
  box.input.maxLength = 300;
  const refresh = () => { if (!location.hash || location.hash === '#/' || location.hash === '#') window.dispatchEvent(new HashChangeEvent('hashchange')); };
  sheet.body.append(
    box,
    button({ label: '📌 Pin it', variant: 'primary', block: true, onClick: async () => { await saveSettings('home', { note: box.input.value.trim() }); sheet.close(); cheer('📌 Pinned on Home'); refresh(); } }),
    note ? button({ label: 'Unpin', variant: 'ghost', block: true, onClick: async () => { await saveSettings('home', { note: '' }); sheet.close(); refresh(); } }) : null,
  );
  sheet.open();
  setTimeout(() => box.input.focus(), 100);
}
