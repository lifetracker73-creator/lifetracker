// 💧 Water (WTR-1…3, redesigned in WTR-R1 and WTR-R2).
// Tabs: Today | History | Daily Goals ("#/water", "#/water/history", "#/water/goals").
// Today: wave orb with ml / goal / left, 25-50-75-100% checkpoints, 1-tap personal vessels, drink types with
// hydration credit (water 100%, electrolyte 110%, tea 90%, coffee 80%), custom pour slider, today's pours (+1, Undo).
// History: 7-day summary, tappable bar chart (tap a day to see its pours, "Log today"), filters, goal streak.
// Daily Goals: 2.0–3.5 L presets and a slider, context boosts (🏋️ gym is automatic on workout days),
// morning / afternoon / evening pacing, and your own bottles.
// Saved: water entries { date, time, amountMl, drink }; water settings { dailyGoalMl, vessels, boosts }.
import { el, button, card, subTabs, pills, slider, bottomSheet, input, emptyState, toast, barsChart, statPill } from '../core/ui.js';
import { add, remove, restore, list as listAll, listByDate, getSettings, saveSettings } from '../core/storage.js';
import { today, yesterday, addDays, dateRange, nowTime, formatTime, formatDate, currentHour } from '../core/dates.js';
import { formatMl } from '../core/format.js';
import { celebrate, buddyMood } from '../core/buddy.js';
import { DRINKS, hydration, dayFacts, gaps, GYM_BONUS } from '../core/synergy.js';
import { quip, cheer, floatXp, bias, confetti } from '../core/fx.js';

const MAX_ML = 5000;
const DEFAULT_VESSELS = [
  { id: 'sip', emoji: '🥃', name: 'Quick Sip', ml: 150 },
  { id: 'glass', emoji: '🥛', name: 'Tall Glass', ml: 250 },
  { id: 'desk', emoji: '🍶', name: 'Desk Bottle', ml: 500 },
  { id: 'flask', emoji: '🧴', name: 'Gym Flask', ml: 750 },
];
const DEFAULTS = { dailyGoalMl: 2500, vessels: null, boosts: { gym: false, hot: false, coffee: false } };
const BOOSTS = [
  ['gym', '🏋️ Gym', GYM_BONUS.waterMl, 'On by itself on workout days'],
  ['hot', '☀️ Hot weather', 300, ''],
  ['coffee', '☕ Coffee day', 200, ''],
];
const PACE = [['🌅 Morning', 'by 12 pm', 0.35, 12], ['🌤️ Afternoon', 'by 5 pm', 0.7, 17], ['🌙 Evening', 'by bedtime', 1, 24]];
const TABS = [{ key: 'today', label: '💧 Today' }, { key: 'history', label: '📜 History' }, { key: 'goals', label: '🎯 Daily Goals' }];

async function loadSettings() {
  const s = await getSettings('water', DEFAULTS);
  return {
    ...s,
    dailyGoalMl: s.dailyGoalMl > 0 ? s.dailyGoalMl : 2500,
    vessels: Array.isArray(s.vessels) && s.vessels.length ? s.vessels : DEFAULT_VESSELS,
    boosts: { ...DEFAULTS.boosts, ...(s.boosts || {}) },
  };
}

/** Today's goal with boosts (gym is automatic on workout days). */
async function goalToday() {
  const f = await dayFacts(today());
  return { goal: f.waterGoal, total: f.waterMl, worked: f.worked };
}

function totalsByDate(entries) {
  const totals = {};
  for (const e of entries) totals[e.date] = (totals[e.date] || 0) + hydration(e);
  return totals;
}

function goalStreak(totals, goalMl) {
  let day = (totals[today()] || 0) >= goalMl ? today() : yesterday();
  let streak = 0;
  while ((totals[day] || 0) >= goalMl) { streak += 1; day = addDays(day, -1); }
  return streak;
}

/** Log a pour, with the cheer, XP float and goal celebration. */
async function pour(ml, drink = 'water', from) {
  const before = await goalToday();
  await add('water', { date: today(), time: nowTime(), amountMl: Math.round(ml), drink });
  const after = await goalToday();
  floatXp(10, from);
  bias('fogg');
  if (before.total < after.goal && after.total >= after.goal) {
    confetti();
    cheer(await quip('waterGoal'));
    celebrate('{name} is cheering! 💧 Water goal reached');
  } else {
    cheer(await quip('water'));
  }
  document.dispatchEvent(new CustomEvent('waterchange'));
}

// ---------- ➕ Drink composer (also used by the centre ➕ button) ----------
export async function composer() {
  const s = await loadSettings();
  const sheet = bottomSheet({ title: '💧 Add a drink', module: 'water' });
  let drink = 'water';
  const credit = el('span', { className: 'muted' });
  const amount = slider({ min: 50, max: 1000, step: 50, value: 300, label: 'Custom amount', format: (v) => formatMl(v) });
  const paintCredit = () => { credit.textContent = `${Math.round(DRINKS[drink].factor * 100)}% hydration credit · counts as ${formatMl(Math.round(amount.value * DRINKS[drink].factor))}`; };
  amount.querySelector('input').addEventListener('input', paintCredit);
  const kinds = pills({
    label: 'Drink type', value: 'water',
    options: Object.entries(DRINKS).map(([k, d]) => ({ value: k, label: `${d.emoji} ${d.label}` })),
    onChange: (v) => { drink = v; paintCredit(); },
  });
  const nameBox = input({ label: 'Name this bottle (optional)', placeholder: 'e.g. Steel bottle' });
  const grid = el('div', { className: 'preset-grid' }, s.vessels.map((v) => el('button', {
    type: 'button', className: 'preset', onClick: async (e) => { sheet.close(); await pour(v.ml, drink, e.currentTarget); },
  }, [el('span', { className: 'preset__emoji', 'aria-hidden': 'true', text: v.emoji }), el('span', { text: v.name }), el('span', { className: 'preset__sub', text: `+${formatMl(v.ml)}` })])));
  sheet.body.append(
    el('p', { className: 'eyebrow', text: 'Your bottles · 1 tap' }), grid,
    el('p', { className: 'eyebrow', text: 'Or pour a custom amount' }), kinds, amount, credit,
    el('div', { className: 'btn-row' }, [
      button({ label: 'Pour', variant: 'primary', onClick: async (e) => { sheet.close(); await pour(amount.value, drink, e.currentTarget); } }),
      button({
        label: '💾 Save as bottle', variant: 'secondary',
        onClick: async () => {
          const name = nameBox.input.value.trim() || `${formatMl(amount.value)} bottle`;
          const vessels = [...s.vessels, { id: `v${Date.now()}`, emoji: DRINKS[drink].emoji === '💧' ? '🫙' : DRINKS[drink].emoji, name, ml: amount.value }];
          await saveSettings('water', { vessels });
          sheet.close();
          await pour(amount.value, drink);
          toast({ message: `Saved "${name}" to your bottles` });
        },
      }),
    ]),
    el('div', {}, [nameBox]),
  );
  paintCredit();
  sheet.open();
}

// ---------- 💧 Today ----------
function waveOrb(pct) {
  const level = Math.max(0, Math.min(100, pct));
  return el('div', { className: 'orb-water', style: `--level:${level}%`, 'aria-hidden': 'true' }, [
    el('div', { className: 'orb-water__fill' }, [el('i', { className: 'orb-water__wave' }), el('i', { className: 'orb-water__wave orb-water__wave--2' })]),
  ]);
}

async function todayTab(box, redraw) {
  const s = await loadSettings();
  const { goal, total, worked } = await goalToday();
  const entries = (await listByDate('water', today())).sort((a, b) => (b.time || '').localeCompare(a.time || '') || b.createdAt.localeCompare(a.createdAt));
  const pct = Math.round((total / goal) * 100);
  const left = Math.max(0, goal - total);
  const hour = currentHour();
  const paceTarget = PACE.find(([, , , h]) => hour < h) || PACE[2];
  const due = Math.round(goal * paceTarget[2]);
  const status = total >= goal ? ['🎉 Goal met', 'is-good'] : total >= due * 0.85 ? ['🌊 Good flow', 'is-good'] : ['🐢 A little behind', 'is-slow'];
  const next = [25, 50, 75, 100].find((p) => pct < p);

  if (total <= 0) buddyMood('thirsty', '{name} is thirsty! A glass of water? 💧');
  else if (total >= goal) buddyMood('happy', '{name} is fully watered and happy! 💦');
  else if (total >= goal / 2) buddyMood('content', 'More than halfway! {name} feels fresh 💧');
  else buddyMood('okay', '{name} is sipping along… keep going 💧');

  const orbCard = el('section', { className: 'card water-hero' }, [
    el('div', { className: 'water-hero__top' }, [
      statPill(status[0], { module: 'water' }),
      el('a', { className: 'stat-pill water-hero__goal', href: '#/water/goals', text: `🎯 Goal ${formatMl(goal)}${worked ? ' · 🏋️ +500' : ''}` }),
    ]),
    el('div', { className: 'water-hero__row' }, [
      el('div', { className: 'water-hero__orb' }, [
        waveOrb(pct),
        el('div', { className: 'water-hero__centre' }, [el('strong', { text: `${pct}%` }), el('span', { text: formatMl(total) })]),
      ]),
      el('div', { className: 'water-hero__side' }, [
        el('p', { className: 'eyebrow', text: 'Today\'s progress' }),
        el('p', { className: 'water-hero__left', text: left ? `${formatMl(left)} left` : 'All done! 💦' }),
        next ? el('p', { className: 'nudge water-hero__next', text: `🎯 Next checkpoint (${next}%): just ${formatMl(Math.max(0, Math.round(goal * next / 100) - total))} away!` }) : null,
        el('p', { className: 'muted water-hero__pace', text: `${paceTarget[0]} pace: ${formatMl(due)} ${paceTarget[1]}` }),
      ]),
    ]),
    el('div', { className: 'checkpoints' }, [25, 50, 75, 100].map((p) => el('div', { className: `checkpoint${pct >= p ? ' is-on' : ''}` }, [
      el('span', { className: 'checkpoint__bar' }), el('span', { className: 'checkpoint__label', text: `${pct >= p ? '✓ ' : ''}${p}%` }),
    ]))),
  ]);

  // 1-tap vessels
  const vesselGrid = el('div', { className: 'preset-grid' }, s.vessels.map((v) => el('button', {
    type: 'button', className: 'preset', 'aria-label': `${v.name}: add ${formatMl(v.ml)}`,
    onClick: async (e) => { await pour(v.ml, 'water', e.currentTarget); },
  }, [el('span', { className: 'preset__emoji', 'aria-hidden': 'true', text: v.emoji }), el('span', { text: v.name }), el('span', { className: 'preset__sub', text: `+${formatMl(v.ml)}` })])));

  // Custom pour with drink types
  let drink = 'water';
  const credit = el('span', { className: 'stat-pill' });
  const amount = slider({ min: 50, max: 1000, step: 50, value: 350, label: 'Slide amount', format: (v) => formatMl(v) });
  const pourBtn = button({ label: 'Pour +350 ml', variant: 'primary', onClick: async (e) => { await pour(amount.value, drink, e.currentTarget); } });
  const paint = () => {
    credit.textContent = `${Math.round(DRINKS[drink].factor * 100)}% credit`;
    pourBtn.lastChild.textContent = `Pour +${formatMl(Math.round(amount.value * DRINKS[drink].factor))}`;
  };
  amount.querySelector('input').addEventListener('input', paint);
  const kinds = pills({
    label: 'Drink type', value: 'water', small: true,
    options: Object.entries(DRINKS).map(([k, d]) => ({ value: k, label: `${d.emoji} ${d.label}` })),
    onChange: (v) => { drink = v; paint(); },
  });
  paint();

  // Synergy nudge
  const nudges = (await gaps(today(), { only: 'water' })).slice(0, 1).map((g) => el('div', { className: 'nudge' }, [
    el('span', { className: 'nudge__emoji', 'aria-hidden': 'true', text: g.emoji }),
    el('span', { className: 'nudge__text' }, [el('strong', { text: `${g.title}: ` }), g.text]),
    g.fix ? button({ label: g.fix.label, variant: 'primary', onClick: async () => { await g.fix.run(); cheer(await quip('water')); redraw(); } }) : null,
  ]));

  // Today's pours
  const pours = entries.length ? el('ul', { className: 'list' }, entries.map((e) => el('li', { className: 'list-item' }, [
    el('div', { className: 'list-item__main' }, [
      el('div', { className: 'list-item__title', text: `${DRINKS[e.drink]?.emoji || '💧'} ${formatMl(e.amountMl)} ${DRINKS[e.drink]?.label.toLowerCase() || 'water'}` }),
      el('div', { className: 'list-item__subtitle', text: `${formatTime(e.time)}${e.drink && e.drink !== 'water' ? ` · counts ${formatMl(hydration(e))}` : ''}` }),
    ]),
    el('div', { className: 'list-item__actions' }, [
      button({ label: '+1', variant: 'secondary', ariaLabel: `Log ${formatMl(e.amountMl)} again`, onClick: async (ev) => { await pour(e.amountMl, e.drink || 'water', ev.currentTarget); } }),
      button({
        icon: 'trash', variant: 'ghost', ariaLabel: `Delete ${formatMl(e.amountMl)} at ${formatTime(e.time)}`,
        onClick: async () => {
          const removed = await remove('water', e.id);
          redraw();
          if (removed) toast({ message: `Deleted ${formatMl(removed.amountMl)}`, actionLabel: 'Undo', onAction: async () => { await restore('water', removed); redraw(); } });
        },
      }),
    ]),
  ]))) : emptyState({ emoji: '💧', title: 'No water yet today', text: 'Tap a bottle above. One tap, done.' });

  box.replaceChildren(
    orbCard,
    ...nudges,
    card({
      title: 'Add water · 1 tap', module: 'water',
      children: [el('div', { className: 'stack' }, [
        vesselGrid,
        el('a', { className: 'muted water-edit', href: '#/water/goals', text: '✏️ Edit bottles' }),
        el('div', { className: 'mini-card stack' }, [
          el('div', { className: 'card__head' }, [el('span', { className: 'eyebrow', text: 'Custom pour & drink type' }), credit]),
          kinds, amount, pourBtn,
        ]),
      ])],
    }),
    card({ title: 'Today\'s pours', children: [pours] }),
  );
}

// ---------- 📜 History ----------
async function historyTab(box) {
  const all = await listAll('water');
  const { goal } = await goalToday();
  let days = 7;
  let filter = 'all';
  let picked = today();
  const summary = el('div', { className: 'metric-row' });
  const chartSlot = el('div');
  const dayBox = el('div', { className: 'stack' });
  const streakText = el('p', { className: 'progress-note' });

  const filtered = () => all.filter((e) => filter === 'all' || (filter === 'water' ? (e.drink || 'water') === 'water' : (e.drink || 'water') !== 'water'));
  function paint() {
    const rows = filtered();
    const totals = totalsByDate(rows);
    const dates = dateRange(addDays(today(), -(days - 1)), today());
    const vals = dates.map((d) => totals[d] || 0);
    const logged = vals.filter((v) => v > 0);
    const best = Math.max(0, ...vals);
    const bestDay = dates[vals.indexOf(best)];
    summary.replaceChildren(
      el('div', { className: 'mini-card' }, [el('div', { className: 'metric__value', text: formatMl(logged.length ? Math.round(logged.reduce((a, b) => a + b, 0) / days) : 0) }), el('div', { className: 'metric__label', text: 'Daily avg' })]),
      el('div', { className: 'mini-card' }, [el('div', { className: 'metric__value', text: `${vals.filter((v) => v >= goal).length}/${days}` }), el('div', { className: 'metric__label', text: 'Goals met' })]),
      el('div', { className: 'mini-card' }, [el('div', { className: 'metric__value', text: best ? formatMl(best) : '—' }), el('div', { className: 'metric__label', text: best ? `Best · ${formatDate(bestDay).split(' ').slice(0, 2).join(' ')}` : 'Best day' })]),
    );
    chartSlot.replaceChildren(barsChart({
      label: `Water, last ${days} days`, goal, format: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}L` : `${v}`),
      bars: dates.map((d, i) => ({ key: d, label: days <= 7 ? formatDate(d, { weekday: true }).split(',')[0].slice(0, 3) : d.slice(8), value: vals[i] })),
      selected: picked, onSelect: (b) => { picked = b.key; paintDay(); },
    }));
    const streak = goalStreak(totalsByDate(all), goal);
    streakText.textContent = streak > 0 ? `🔥 ${streak}-day streak of goal days` : 'Reach your goal today to start a streak 💪';
    paintDay();
  }
  function paintDay() {
    const rows = filtered().filter((e) => e.date === picked).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    dayBox.replaceChildren(
      el('p', { className: 'eyebrow', text: `${formatDate(picked, { weekday: true })} · ${formatMl(rows.reduce((s, e) => s + hydration(e), 0))}` }),
      ...(rows.length ? rows.map((e) => el('div', { className: 'list-item' }, [
        el('div', { className: 'list-item__main' }, [
          el('div', { className: 'list-item__title', text: `${DRINKS[e.drink]?.emoji || '💧'} ${formatMl(e.amountMl)}` }),
          el('div', { className: 'list-item__subtitle', text: formatTime(e.time) }),
        ]),
        el('div', { className: 'list-item__actions' }, [
          button({ label: picked === today() ? '+1' : 'Log today', variant: 'secondary', onClick: async (ev) => { await pour(e.amountMl, e.drink || 'water', ev.currentTarget); all.push(...(await listByDate('water', today())).filter((x) => !all.some((a) => a.id === x.id))); paint(); } }),
        ]),
      ])) : [el('p', { className: 'muted', text: 'No drinks logged this day.' })]),
    );
  }
  const filters = pills({ label: 'Show', small: true, value: 'all', options: [{ value: 'all', label: 'All' }, { value: 'water', label: '💧 Water' }, { value: 'other', label: '☕ Other' }], onChange: (v) => { filter = v; paint(); } });
  const range = pills({ label: 'Days', small: true, value: 7, options: [7, 14, 30].map((d) => ({ value: d, label: `${d} days` })), onChange: (v) => { days = Number(v); paint(); } });
  box.replaceChildren(
    card({ title: 'Consistency', module: 'water', children: [summary] }),
    card({ title: 'Daily totals', module: 'water', children: [el('div', { className: 'stack' }, [el('div', { className: 'row' }, [filters, range]), chartSlot, streakText, el('p', { className: 'muted', text: 'Tap a bar to see that day\'s pours.' })])] }),
    card({ title: 'Pours that day', module: 'water', children: [dayBox] }),
  );
  paint();
}

// ---------- 🎯 Daily Goals ----------
async function goalsTab(box, redraw) {
  const s = await loadSettings();
  const { worked } = await goalToday();
  const saveGoal = async (ml) => { await saveSettings('water', { dailyGoalMl: ml }); bias('endowed'); };
  const goalSlider = slider({ min: 1000, max: 5000, step: 100, value: s.dailyGoalMl, label: 'Base goal', format: (v) => formatMl(v) });
  const presets = pills({
    label: 'Goal presets', value: [2000, 2500, 3000, 3500].includes(s.dailyGoalMl) ? s.dailyGoalMl : null,
    options: [2000, 2500, 3000, 3500].map((ml) => ({ value: ml, label: formatMl(ml) })),
    onChange: async (v) => { goalSlider.value = v; await saveGoal(v); paintPace(); toast({ message: `Goal set to ${formatMl(v)} 🎯` }); },
  });
  goalSlider.querySelector('input').addEventListener('change', async () => { presets.value = goalSlider.value; await saveGoal(goalSlider.value); paintPace(); });
  goalSlider.querySelector('input').addEventListener('input', () => paintPace());

  const boosts = { ...s.boosts };
  const boostRows = el('div', { className: 'stack' }, BOOSTS.map(([key, label, ml, note]) => {
    const on = () => boosts[key] || (key === 'gym' && worked);
    const pill = el('span', { className: 'toggle-row__pill' });
    const row = el('button', {
      type: 'button', className: 'toggle-row',
      onClick: async () => {
        boosts[key] = !boosts[key];
        await saveSettings('water', { boosts });
        paintRow();
        paintPace();
      },
    }, [el('span', { className: 'toggle-row__text' }, [
      el('span', { className: 'toggle-row__title', text: `${label} (+${formatMl(ml)})` }),
      note ? el('span', { className: 'muted toggle-row__note', text: worked && key === 'gym' ? 'Workout logged today: on automatically ✓' : note }) : null,
    ]), pill]);
    const paintRow = () => { pill.textContent = on() ? 'ON' : 'OFF'; pill.classList.toggle('is-on', on()); row.setAttribute('aria-pressed', String(on())); };
    paintRow();
    return row;
  }));

  const paceBox = el('div', { className: 'pace' });
  function paintPace() {
    const extra = BOOSTS.reduce((sum, [key, , ml]) => sum + ((boosts[key] || (key === 'gym' && worked)) ? ml : 0), 0);
    const goal = goalSlider.value + extra;
    paceBox.replaceChildren(
      el('p', { className: 'muted', text: `Today's goal: ${formatMl(goalSlider.value)}${extra ? ` + ${formatMl(extra)} boosts = ${formatMl(goal)}` : ''}` }),
      ...PACE.map(([label, by, share], i) => el('div', { className: 'pace__row' }, [
        el('span', { text: `${label} ${by}` }),
        el('strong', { text: `${formatMl(Math.round(goal * (share - (i ? PACE[i - 1][2] : 0))))}` }),
        el('span', { className: 'muted', text: `(total ${formatMl(Math.round(goal * share))})` }),
      ])),
    );
  }
  paintPace();

  // Vessel customiser
  let vessels = s.vessels.map((v) => ({ ...v }));
  const vList = el('div', { className: 'stack' });
  const saveVessels = async () => { await saveSettings('water', { vessels }); };
  function paintVessels() {
    vList.replaceChildren(...vessels.map((v, i) => {
      const name = el('input', { className: 'input', value: v.name, 'aria-label': 'Bottle name', maxlength: 24 });
      name.value = v.name;
      name.addEventListener('change', async () => { vessels[i].name = name.value.trim() || 'Bottle'; await saveVessels(); });
      const emoji = el('input', { className: 'input vessel__emoji', 'aria-label': 'Bottle emoji', maxlength: 4 });
      emoji.value = v.emoji;
      emoji.addEventListener('change', async () => { vessels[i].emoji = emoji.value.trim() || '💧'; await saveVessels(); });
      const ml = slider({ min: 50, max: 2000, step: 50, value: v.ml, label: 'Size', format: (x) => formatMl(x) });
      ml.querySelector('input').addEventListener('change', async () => { vessels[i].ml = ml.value; await saveVessels(); });
      return el('div', { className: 'mini-card vessel' }, [
        el('div', { className: 'vessel__head' }, [emoji, name, button({
          icon: 'trash', variant: 'ghost', ariaLabel: `Remove ${v.name}`, disabled: vessels.length <= 1,
          onClick: async () => { vessels.splice(i, 1); await saveVessels(); paintVessels(); },
        })]),
        ml,
      ]);
    }));
  }
  paintVessels();

  box.replaceChildren(
    card({ title: 'Daily goal', module: 'water', children: [el('div', { className: 'stack' }, [presets, goalSlider])] }),
    card({ title: 'Context boosts', module: 'water', children: [boostRows] }),
    card({ title: 'Pacing through the day', module: 'water', children: [paceBox] }),
    card({
      title: 'Your bottles', module: 'water',
      children: [el('div', { className: 'stack' }, [
        el('p', { className: 'muted', text: 'Match the bottles on your desk. They show as 1-tap buttons on Today.' }),
        vList,
        el('div', { className: 'btn-row' }, [
          button({ label: '+ Add bottle', variant: 'secondary', onClick: async () => { vessels.push({ id: `v${Date.now()}`, emoji: '🫙', name: 'New bottle', ml: 300 }); await saveVessels(); paintVessels(); } }),
          button({ label: 'Reset', variant: 'ghost', onClick: async () => { vessels = DEFAULT_VESSELS.map((v) => ({ ...v })); await saveVessels(); paintVessels(); } }),
        ]),
      ])],
    }),
  );
}

export async function render(root, { path = [] } = {}) {
  const tab = TABS.some((t) => t.key === path[0]) ? path[0] : 'today';
  const box = el('div', { className: 'stack' });
  const draw = async (key) => {
    if (key === 'history') await historyTab(box);
    else if (key === 'goals') await goalsTab(box, () => draw('goals'));
    else await todayTab(box, () => draw('today'));
  };
  const bar = subTabs({
    tabs: TABS, active: tab, label: 'Water sections',
    onChange: (key) => history.replaceState(null, '', `#/water${key === 'today' ? '' : `/${key}`}`) || draw(key),
  });
  root.append(el('div', { className: 'mod-water stack' }, [bar, box]));
  const onChange = () => { if (box.isConnected && bar.querySelector('.is-active')?.dataset.key === 'today') draw('today'); else document.removeEventListener('waterchange', onChange); };
  document.addEventListener('waterchange', onChange);
  await draw(tab);
}
