// HOME-1: "📅 Today" cards on the home screen, one per module, summarising today.
// Everything is worked out from saved data; nothing new is stored.
import { el, badge, card, button, modules, progressBar, toast } from './ui.js';
import { list, listByDate, listByDateRange, getSettings } from './storage.js';
import { today, formatTime, sleepMinutes, formatDuration, addDays, daysBetween, dateRange, monthStart, currentHour, weekStart, formatDate } from './dates.js';
import { barChart } from './charts.js';
import { formatMl, formatMoney, formatNumber, formatG, formatKg } from './format.js';
import * as fo from './findout.js';
import * as skin from './skincare.js';
import * as cycle from './cycle.js';
import { isLocked, neutral } from './lock.js';

const WATER_DEFAULTS = { dailyGoalMl: 2500 };
const FOOD_DEFAULT_TARGETS = { kcal: 2000, proteinG: 60 };
const isBlank = (v) => v === null || v === undefined || v === '';

// One tappable card: emoji bubble, module name, main line, small line, optional bar.
// REFINE-8: every card keeps room for all four lines (blank ones stay empty), and long lines end
// with "…", so all Today cards are exactly the same size.
function todayCard(key, { main: rawMain, sub: rawSub = '', bar = null, empty = false }) {
  // PRIV-4: neutral words for the Period tracker in discreet mode.
  const main = key === 'period' ? neutral(rawMain) : rawMain;
  const sub = key === 'period' ? neutral(rawSub) : rawSub;
  return el('a', { className: `card today-card mod-${key}${empty ? ' today-card--empty' : ''}`, href: `#/${key}`, title: [main, sub].filter(Boolean).join(' · ') }, [
    badge(key),
    el('div', { className: 'today-card__body' }, [
      el('span', { className: 'today-card__label', text: modules[key].label }),
      el('span', { className: 'today-card__main', text: main }),
      el('span', { className: 'muted today-card__sub', text: sub || ' ' }),
      bar || el('div', { className: 'today-card__bar-space', 'aria-hidden': 'true' }),
    ]),
  ]);
}

async function water(day) {
  const [entries, settings] = await Promise.all([listByDate('water', day), getSettings('water', WATER_DEFAULTS)]);
  const goal = settings.dailyGoalMl > 0 ? settings.dailyGoalMl : WATER_DEFAULTS.dailyGoalMl;
  const total = entries.reduce((s, e) => s + (Number(e.amountMl) || 0), 0);
  if (!total) return todayCard('water', { main: 'No water yet', sub: `Goal ${formatMl(goal)} · tap to add 💧`, empty: true });
  const percent = Math.round((total / goal) * 100);
  return todayCard('water', {
    main: `${formatMl(total)} of ${formatMl(goal)} · ${percent}%`,
    sub: total >= goal ? 'Goal reached! 🎉' : `${formatMl(goal - total)} to go`,
    bar: progressBar({ value: total, max: goal, label: 'Water today' }),
  });
}

async function sleep(day) {
  const night = (await listByDate('sleep', day))[0];
  if (!night) return todayCard('sleep', { main: 'Last night not logged yet', sub: 'Tap to log it 😴', empty: true });
  return todayCard('sleep', {
    main: `${formatDuration(sleepMinutes(night.bedTime, night.wakeTime))} last night`,
    sub: `${formatTime(night.bedTime.split(' ')[1])} → ${formatTime(night.wakeTime.split(' ')[1])}${night.autoWake ? ' · ⏰ auto wake' : ''}`,
  });
}

async function food(day) {
  const [entries, settings] = await Promise.all([
    listByDate('foodLog', day), getSettings('food', { targets: FOOD_DEFAULT_TARGETS }),
  ]);
  if (!entries.length) return todayCard('food', { main: 'Nothing logged yet', sub: 'Tap to add a meal 🍱', empty: true });
  const sum = (field) => entries.reduce((s, e) => s + (isBlank(e[field]) ? 0 : Number(e[field]) || 0), 0);
  const unknown = entries.some((e) => isBlank(e.kcal));
  const kcal = Math.round(sum('kcal'));
  const target = (settings.targets || {}).kcal > 0 ? settings.targets.kcal : null;
  const proteinTarget = (settings.targets || {}).proteinG > 0 ? settings.targets.proteinG : null;
  const protein = sum('proteinG');
  return todayCard('food', {
    main: target ? `${formatNumber(kcal)} of ${formatNumber(target)} kcal` : `${formatNumber(kcal)} kcal`,
    sub: `${formatG(Math.round(protein))} protein${proteinTarget ? ` of ${formatG(proteinTarget)}` : ''} · ${entries.length} item${entries.length === 1 ? '' : 's'}${unknown ? ' · some kcal unknown' : ''}`,
    bar: target ? progressBar({ value: kcal, max: target, label: 'Calories today' }) : null,
  });
}

async function money(day) {
  const entries = await listByDate('expenses', day);
  if (!entries.length) return todayCard('money', { main: 'No spending today', sub: 'Tap to add an expense 💸', empty: true });
  const total = entries.reduce((s, e) => s + (Number(e.amountPaise) || 0), 0);
  return todayCard('money', {
    main: `Spent ${formatMoney(total)} today`,
    sub: `${entries.length} expense${entries.length === 1 ? '' : 's'}`,
  });
}

const PRIORITY = { high: 0, normal: 1, low: 2 };
async function tasks(day) {
  const open = (await list('tasks')).filter((t) => !t.done && t.dueDate && t.dueDate <= day);
  if (!open.length) return todayCard('tasks', { main: 'Nothing due today 🌿', sub: 'Tap to see your tasks', empty: true });
  const overdue = open.filter((t) => t.dueDate < day).length;
  const dueToday = open.length - overdue;
  open.sort((a, b) => (PRIORITY[a.priority] ?? 1) - (PRIORITY[b.priority] ?? 1)
    || a.dueDate.localeCompare(b.dueDate)
    || (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99'));
  const next = open[0];
  const parts = [];
  if (dueToday) parts.push(`${dueToday} due today`);
  if (overdue) parts.push(`⚠️ ${overdue} overdue`);
  return todayCard('tasks', {
    main: parts.join(' · '),
    sub: `Next: ${next.title}${next.dueDate === day && next.dueTime ? ` · ${formatTime(next.dueTime)}` : ''}`,
  });
}

// GYM-7: worked out today or not, workouts this week vs the weekly goal, gym streak.
// Same streak rule as 🏋️ Gym log: weeks in a row at the goal; this week counts once it's reached.
async function gym(day) {
  const [sessions, settings] = await Promise.all([list('gymSessions'), getSettings('gym', { weeklyGoal: 3, types: [] })]);
  // 0 means "no weekly goal": then just the count, with no bar or streak.
  const goal = Number.isInteger(settings.weeklyGoal) && settings.weeklyGoal >= 0 ? settings.weeklyGoal : 3;
  const perWeek = new Map();
  for (const s of sessions) perWeek.set(weekStart(s.date), (perWeek.get(weekStart(s.date)) || 0) + 1);
  const thisWeek = weekStart(day);
  const done = perWeek.get(thisWeek) || 0;
  let w = done >= goal ? thisWeek : addDays(thisWeek, -7);
  let streak = 0;
  while (goal > 0 && (perWeek.get(w) || 0) >= goal) { streak += 1; w = addDays(w, -7); }
  const todays = sessions.filter((s) => s.date === day);
  const typeName = (id) => (settings.types || []).find((t) => t.id === id)?.name || 'Workout';
  const sub = goal > 0
    ? `${done} of ${goal} this week${streak ? ` · 🔥 ${streak}-week streak` : ''}`
    : `${done} workout${done === 1 ? '' : 's'} this week`;
  const bar = goal > 0 ? progressBar({ value: done, max: goal, label: 'Workouts this week' }) : null;
  if (!todays.length) return todayCard('gym', { main: 'No workout yet today', sub, bar, empty: true });
  return todayCard('gym', {
    main: `Worked out today 💪 ${[...new Set(todays.map((s) => typeName(s.typeId)))].join(', ')}`,
    sub, bar,
  });
}

// FO-10: ⏳ Find Out: weeks ahead (unless hidden), truly free time, fixed costs or screen time.
async function findoutSummary(day) {
  const [profile, settings, expenses, screens] = await Promise.all([
    fo.loadProfile(), fo.loadSettings(), list('findoutExpenses'), fo.screenUpdates(),
  ]);
  const life = settings.hideCountdown ? null : fo.lifeWeeks(profile, day);
  const share = profile ? fo.activityShare(profile) : null;
  const hourly = fo.hourlyPaise(profile);
  const perMonth = expenses.reduce((s, e) => s + fo.monthlyPaise(e), 0);
  const workDays = hourly && perMonth && Number(profile.workHoursPerDay) > 0 ? perMonth / (hourly * Number(profile.workHoursPerDay)) : null;
  const latest = screens.length ? screens[screens.length - 1] : null;
  const screenMin = latest ? fo.screenSplit(latest).total : null;
  const lastDate = latest ? latest.date : '';
  return { life, share, workDays, perMonth, screenMin, reminder: fo.reminderDue({ ...settings, lastNudged: '' }, lastDate, day) };
}

async function findout(day) {
  const s = await findoutSummary(day);
  const lines = [];
  if (s.share && s.share.rows.length && !s.share.over) lines.push(`✨ ${formatNumber(s.share.freeHours, 1)} h truly free a day`);
  // 1 Dec 2026: Find Out no longer shows money (that lives in 💸 Money → Reality).
  if (s.screenMin != null) lines.push(`📱 ${formatNumber(s.screenMin / 60, 1)} h a day on screens`);
  if (s.reminder) lines.unshift('📱 Time to update your screen time');
  if (s.life) {
    return todayCard('findout', { main: `${formatNumber(s.life.ahead)} weeks ahead of you ✨`, sub: lines[0] || 'Make this week a good one 🌱' });
  }
  if (lines.length) return todayCard('findout', { main: lines[0], sub: lines[1] || '' });
  return todayCard('findout', { main: 'Find out where your time goes', sub: 'Tap to add your numbers ⏳', empty: true });
}

// SKN-2: 🧴 Skincare: the same card look, plus 1-tap "☀️ AM done" / "🌙 PM done" buttons (✓ once done).
// Buttons can't sit inside a link, so the top part is the link and the buttons sit below it.
async function skincare(day) {
  const data = await skin.loadDay(day);
  const slots = Object.keys(skin.SLOTS);
  const due = slots.filter((s) => data[s].items.length);
  const done = due.filter((s) => data[s].routine);
  let main = 'No products yet';
  let sub = 'Tap to add your products 🧴';
  if (data.products.some((p) => p.active !== false)) {
    if (!due.length) { main = 'Nothing scheduled today 🌿'; sub = 'A rest day for your skin'; } else {
      main = done.length === due.length ? 'Routine done today ✨' : `${done.length} of ${due.length} routine${due.length === 1 ? '' : 's'} done`;
      sub = due.map((s) => `${skin.SLOTS[s].emoji} ${data[s].items.length} product${data[s].items.length === 1 ? '' : 's'}`).join(' · ');
    }
  }
  const box = el('div', { className: 'card today-card today-card--actions mod-skincare' });
  const top = todayCard('skincare', { main, sub, empty: !due.length });
  top.className = 'today-card__open';
  top.querySelector('.today-card__bar-space')?.remove();
  // Redraw whichever Skincare card is on screen now (an earlier tap may already have replaced this one).
  const redraw = async () => {
    const fresh = await skincare(day);
    document.querySelector('.today-card--actions.mod-skincare')?.replaceWith(fresh);
  };
  const buttons = slots.map((slot) => {
    const s = skin.SLOTS[slot];
    if (!data[slot].items.length) return button({ label: `${s.emoji} Nothing`, variant: 'secondary', disabled: true });
    if (data[slot].routine) return button({ label: `✓ ${s.word} done`, variant: 'secondary', onClick: () => { location.hash = '#/skincare'; } });
    return button({
      label: `${s.emoji} ${s.word} done`,
      variant: 'primary',
      onClick: async () => {
        const undo = await skin.markSlotDone(slot, day);
        await redraw();
        if (!undo) return;
        toast({ message: `${s.emoji} ${s.word} routine done ✨`, actionLabel: 'Undo', onAction: async () => { await undo(); await redraw(); } });
      },
    });
  });
  // SKN-3: 1-tap skin check. The chosen face is filled; tap another to change it (Undo).
  const check = await skin.getCheck(day);
  const faces = skin.RATINGS.map((r) => {
    const on = check?.rating === r.value;
    const b = button({
      label: r.emoji,
      variant: on ? 'primary' : 'secondary',
      ariaLabel: `Skin today: ${r.word}`,
      onClick: async () => {
        if (on) return;
        const { undo } = await skin.saveCheck(day, { rating: r.value });
        await redraw();
        toast({ message: `${r.emoji} Skin check saved`, actionLabel: 'Undo', onAction: async () => { await undo(); await redraw(); } });
      },
    });
    b.title = r.word;
    b.setAttribute('aria-pressed', String(on));
    return b;
  });
  // SKN-4: ⏳ one short expiry line when a product is due to expire (14 days) or has expired.
  const alerts = skin.expiryAlerts(data.products, day);
  const expired = alerts.filter((a) => a.alert.expired).length;
  let warn = '';
  if (alerts.length === 1) warn = alerts[0].alert.text;
  else if (expired) warn = `⚠️ ${expired} product${expired === 1 ? '' : 's'} expired${alerts.length > expired ? ` · ${alerts.length - expired} expiring soon` : ''}`;
  else if (alerts.length) warn = `⏳ ${alerts.length} products expire soon`;
  box.append(
    top,
    ...(warn ? [el('a', { className: 'skin-warn today-card__warn', href: '#/skincare', text: warn })] : []),
    el('div', { className: 'btn-row today-card__actions' }, buttons),
    el('div', { className: 'btn-row today-card__actions face-row', role: 'group', 'aria-label': 'How is your skin today?' }, faces),
  );
  return box;
}

// PER-1: 🌸 Period tracker: the same card look, plus the 1-tap "🌸 Period started" / "Period ended" (Undo).
async function period(day) {
  const periods = await cycle.loadPeriods();
  const action = cycle.todayAction(periods, day);
  const current = cycle.ongoing(periods);
  let main = 'No periods logged yet';
  let sub = 'Tap “Period started” when it begins 🌸';
  if (current) {
    main = `Day ${cycle.periodLength(current, day)} of your period`;
    sub = `Started ${formatDate(current.startDate)}`;
  } else if (periods.length) {
    const last = periods[0];
    main = action === 'endedToday' ? 'Your period ended today ✓' : `Last period started ${formatDate(last.startDate)}`;
    sub = `${cycle.periodWords(last, day).range} · ${cycle.periodWords(last, day).length}`;
  }
  // PER-3: "Cycle day 12 · Next in ~16 days" under the main lines.
  let cycleLine = '';
  if (periods.length) {
    const stats = cycle.cycleStats(periods, day);
    const ph = cycle.phaseOn(periods, day, stats.avgCycle);
    cycleLine = [ph ? `Cycle day ${ph.day}` : '', cycle.nextWords(stats)].filter(Boolean).join(' · ');
  }
  const box = el('div', { className: 'card today-card today-card--actions mod-period' });
  const top = todayCard('period', { main, sub, empty: !periods.length, bar: cycleLine ? el('span', { className: 'muted today-card__sub', text: cycleLine }) : null });
  top.className = 'today-card__open';
  top.querySelector('.today-card__bar-space')?.remove();
  // Redraw whichever Period card is on screen now (an earlier tap may already have replaced this one).
  const redraw = async () => {
    const fresh = await period(day);
    document.querySelector('.today-card--actions.mod-period')?.replaceWith(fresh);
  };
  let tap;
  if (action === 'end') {
    tap = button({
      label: neutral('Period ended'), variant: 'primary', block: true,
      onClick: async () => {
        const res = await cycle.endPeriod(day);
        await redraw();
        if (!res) return;
        const n = cycle.periodLength(res.period, day);
        toast({ message: neutral(`✓ Period ended · ${n} day${n === 1 ? '' : 's'}`), actionLabel: 'Undo', onAction: async () => { await res.undo(); await redraw(); } });
      },
    });
  } else if (action === 'endedToday') {
    tap = button({ label: '✓ Ended today', variant: 'secondary', block: true, onClick: () => { location.hash = '#/period'; } });
  } else {
    tap = button({
      label: neutral('🌸 Period started'), variant: 'primary', block: true,
      onClick: async () => {
        const undo = await cycle.startPeriod(day);
        await redraw();
        if (!undo) return;
        toast({ message: neutral('🌸 Period started today'), actionLabel: 'Undo', onAction: async () => { await undo(); await redraw(); } });
      },
    });
  }
  box.append(top, el('div', { className: 'btn-row today-card__actions' }, [tap]));
  // PER-2: 1-tap flow on period days. The picked one is filled; tap it again to clear (Undo).
  if (cycle.periodOn(periods, day)) {
    const log = await cycle.getDayLog(day);
    const flows = cycle.FLOWS.map((f) => {
      const on = log?.flow === f.value;
      const b = button({
        label: `${f.drops}\n${f.word}`,
        variant: on ? 'primary' : 'secondary',
        ariaLabel: `Flow today: ${f.word}`,
        onClick: async () => {
          const flow = on ? '' : f.value;
          const { undo } = await cycle.saveDayLog(day, { flow });
          await redraw();
          toast({ message: flow ? `Flow: ${f.label} ✓` : 'Flow cleared', actionLabel: 'Undo', onAction: async () => { await undo(); await redraw(); } });
        },
      });
      b.setAttribute('aria-pressed', String(on));
      return b;
    });
    box.append(el('div', { className: 'btn-row today-card__actions flow-row', role: 'group', 'aria-label': 'Flow today' }, flows));
  }
  // PER-5: 💊 daily pill: 1-tap "✓ Taken" all day while the reminder is on (Undo in the toast).
  const ps = await cycle.loadSettings();
  if (ps.pillReminder) {
    const done = ps.pillTaken === day;
    const pill = button({
      label: done ? '💊 Pill taken today ✓' : '💊 Pill · ✓ Taken',
      variant: 'secondary', block: true,
      ariaLabel: done ? 'Pill taken today' : 'Mark today’s pill as taken',
      onClick: done ? () => {} : () => cycle.tapTaken(day),
    });
    pill.disabled = done;
    box.append(el('div', { className: 'btn-row today-card__actions' }, [pill]));
  }
  return box;
}

// PER-5: when the pill is ticked (or undone) from the banner or the card, redraw the 🌸 card if it's on screen.
cycle.onPillChange(async () => {
  const old = document.querySelector('.today-card--actions.mod-period');
  if (!old) return;
  const fresh = await period(today());
  document.querySelector('.today-card--actions.mod-period')?.replaceWith(fresh);
});

const BUILDERS = { water, sleep, food, money, tasks, gym, findout, skincare, period };

/**
 * The "📅 Today" section: one card per module (water, sleep, food, money, tasks),
 * in the order chosen in Settings → Customise menu. Fills itself in once the data is read.
 */
export function todaySection(order) {
  const grid = el('div', { className: 'today-grid' });
  const section = el('section', { className: 'today', 'aria-labelledby': 'today-title' }, [
    el('h2', { id: 'today-title', className: 'today__title', text: '📅 Today' }),
    grid,
  ]);
  const day = today();
  const keys = order.filter((key) => BUILDERS[key]);
  Promise.all(keys.map((key) => (isLocked(key) ? Promise.resolve(todayCard(key, { main: '🔒 Locked · tap to unlock', sub: ' ', empty: true })) : BUILDERS[key](day)).catch((err) => {
    console.error(err);
    return todayCard(key, { main: 'Couldn’t load today’s summary', sub: 'Tap to open', empty: true });
  }))).then((cards) => grid.append(...cards));
  return section;
}

// ---------------------------------------------------------------------------
// HOME-SUMMARY: streak chip, progress rings, mini 7-day chart, encouraging message,
// live stats on the tiles, reading check-in banner and the floating quick-add button.
// All worked out on screen from saved data; nothing new is stored.

const SLEEP_DEFAULTS = { targetHours: 8 };
const DUE_AFTER_DAYS = 3; // reading check-in is due after 3 days (same rule as 📚 Reading)
// Drawers whose entries count as "logged something that day" for the streak.
const STREAK_STORES = ['water', 'sleep', 'weight', 'foodLog', 'expenses', 'checkins', 'visits', 'gymSessions'];

// Days in a row with at least one entry anywhere, ending today (or yesterday, so the streak
// isn't lost before you've logged anything today). Finished tasks count on the day they were done.
export async function loggingStreak(day) {
  const lists = await Promise.all(STREAK_STORES.map((s) => list(s)));
  const days = new Set(lists.flat().map((e) => e.date).filter(Boolean));
  for (const t of await list('tasks')) if (t.done && t.doneAt) days.add(String(t.doneAt).slice(0, 10));
  let d = days.has(day) ? day : addDays(day, -1);
  let streak = 0;
  while (days.has(d)) { streak += 1; d = addDays(d, -1); }
  return streak;
}

// One soft ring (SVG) in a module's colour, with the value in the middle and a label below.
function ring(key, { percent, centre, label, aria }) {
  const r = 26;
  const length = 2 * Math.PI * r;
  const filled = percent === null ? 0 : (Math.min(100, Math.max(0, percent)) / 100) * length;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('ring__svg');
  for (const [cls, dash] of [['ring__track', null], ['ring__fill', filled]]) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', '32');
    c.setAttribute('cy', '32');
    c.setAttribute('r', String(r));
    c.setAttribute('class', cls);
    if (dash !== null) c.setAttribute('stroke-dasharray', `${dash} ${length}`);
    svg.append(c);
  }
  return el('a', { className: `ring mod-${key}`, href: `#/${key}`, 'aria-label': aria }, [
    el('div', { className: 'ring__circle' }, [svg, el('span', { className: 'ring__centre', text: centre })]),
    el('span', { className: 'ring__label', text: label }),
  ]);
}

async function rings(day) {
  const [waterEntries, waterSet, foodEntries, foodSet, night, sleepSet] = await Promise.all([
    listByDate('water', day), getSettings('water', WATER_DEFAULTS),
    listByDate('foodLog', day), getSettings('food', { targets: FOOD_DEFAULT_TARGETS }),
    listByDate('sleep', day).then((n) => n[0]), getSettings('sleep', SLEEP_DEFAULTS),
  ]);
  const waterGoal = waterSet.dailyGoalMl > 0 ? waterSet.dailyGoalMl : WATER_DEFAULTS.dailyGoalMl;
  const ml = waterEntries.reduce((s, e) => s + (Number(e.amountMl) || 0), 0);
  const waterPct = Math.round((ml / waterGoal) * 100);

  const kcal = Math.round(foodEntries.reduce((s, e) => s + (isBlank(e.kcal) ? 0 : Number(e.kcal) || 0), 0));
  const kcalTarget = (foodSet.targets || {}).kcal > 0 ? foodSet.targets.kcal : null;
  const kcalPct = kcalTarget ? Math.round((kcal / kcalTarget) * 100) : null;

  const sleepTarget = (sleepSet.targetHours > 0 ? sleepSet.targetHours : 8) * 60;
  const mins = night ? sleepMinutes(night.bedTime, night.wakeTime) : 0;
  const sleepPct = night ? Math.round((mins / sleepTarget) * 100) : 0;

  return el('div', { className: 'ring-row' }, [
    ring('water', {
      percent: waterPct, centre: `${waterPct}%`, label: `💧 ${formatMl(ml)}`,
      aria: `Water: ${formatMl(ml)} of ${formatMl(waterGoal)}, ${waterPct}%`,
    }),
    ring('food', {
      percent: kcalPct, centre: kcalPct === null ? '—' : `${kcalPct}%`, label: `🍱 ${formatNumber(kcal)} kcal`,
      aria: kcalTarget ? `Calories: ${formatNumber(kcal)} of ${formatNumber(kcalTarget)} kcal, ${kcalPct}%`
        : `Calories: ${formatNumber(kcal)} kcal`,
    }),
    ring('sleep', {
      percent: sleepPct, centre: night ? `${sleepPct}%` : '—', label: `😴 ${night ? formatDuration(mins) : 'not logged'}`,
      aria: night ? `Sleep last night: ${formatDuration(mins)}, ${sleepPct}% of your target` : 'Sleep last night: not logged',
    }),
  ]);
}

// Last 7 days of water, for the mini chart and the message.
async function waterWeek(day) {
  const from = addDays(day, -6);
  const [entries, settings] = await Promise.all([
    listByDateRange('water', from, day), getSettings('water', WATER_DEFAULTS),
  ]);
  const goal = settings.dailyGoalMl > 0 ? settings.dailyGoalMl : WATER_DEFAULTS.dailyGoalMl;
  const labels = dateRange(from, day);
  const totals = Object.fromEntries(labels.map((d) => [d, 0]));
  for (const e of entries) if (e.date in totals) totals[e.date] += Number(e.amountMl) || 0;
  return { labels, values: labels.map((d) => totals[d] || null), goal };
}

// One friendly sentence from simple rules about your own data (the first rule that fits wins).
async function message(day, streak, week) {
  // 💧 Water goal days in a row (today only counts once it's reached; it isn't over yet).
  const vals = week.values;
  let goalDays = 0;
  for (let i = vals.length - 1; i >= 0; i -= 1) {
    if ((vals[i] || 0) >= week.goal) goalDays += 1;
    else if (i < vals.length - 1) break;
  }
  if (goalDays >= 2) return `💧 ${goalDays} days in a row at your water goal. Lovely!`;

  // 😴 Last night compared with your usual (the 7 nights before).
  const nights = await listByDateRange('sleep', addDays(day, -7), day);
  const last = nights.find((n) => n.date === day);
  const before = nights.filter((n) => n.date < day);
  if (last && before.length >= 3) {
    const usual = before.reduce((s, n) => s + sleepMinutes(n.bedTime, n.wakeTime), 0) / before.length;
    const diff = Math.round(sleepMinutes(last.bedTime, last.wakeTime) - usual);
    if (diff >= 20) return `😴 You slept ${formatDuration(diff)} more than usual last night. Well rested!`;
    if (diff <= -45) return `😴 Last night was ${formatDuration(-diff)} shorter than usual. Maybe an early night tonight 🌙`;
  }

  if (streak >= 3) return `🔥 ${streak} days in a row of logging. Keep it going!`;
  if ((vals[vals.length - 1] || 0) >= week.goal) return '💧 Water goal reached today. Your body says thanks!';

  const doneToday = (await list('tasks')).filter((t) => t.done && String(t.doneAt || '').startsWith(day)).length;
  if (doneToday) return `✅ You finished ${doneToday} task${doneToday === 1 ? '' : 's'} today. Nice work 🌟`;

  const hour = currentHour();
  if (hour >= 5 && hour < 12) return '☀️ A fresh day! A glass of water is a lovely start.';
  if (hour >= 12 && hour < 17) return '🌤️ Little steps add up. Log one thing now and feel the win.';
  return '🌙 Be proud of today, however it went. Rest well.';
}

/** The summary card at the top of Home: streak chip, rings, mini water chart and a message. */
export function summaryCard() {
  const chip = el('span', { className: 'streak-chip', text: '🔥 …' });
  const ringSlot = el('div', { className: 'ring-row' });
  const chartBox = el('div', { className: 'home-mini-chart' });
  const msg = el('p', { className: 'home-message' });
  const box = card({ className: 'home-summary', children: [
    chip, ringSlot,
    el('h3', { className: 'home-summary__sub', text: '💧 Water, last 7 days' }),
    chartBox, msg,
  ] });
  const day = today();
  (async () => {
    const [streak, ringRow, week] = await Promise.all([loggingStreak(day), rings(day), waterWeek(day)]);
    chip.textContent = streak ? `🔥 ${streak}-day streak` : '🌱 Log something to start a streak';
    ringSlot.replaceWith(ringRow);
    msg.textContent = await message(day, streak, week);
    await barChart(chartBox, {
      module: 'water', labels: week.labels, values: week.values, goal: week.goal,
      goalLabel: 'Goal', format: (v) => formatMl(v), height: 120,
    });
  })().catch((err) => {
    console.error(err);
    if (!msg.textContent) msg.textContent = 'Couldn’t load your summary right now.';
  });
  return box;
}

/** 📚 "Check-in due" banner when a book you're reading hasn't had a check-in for 3+ days. */
export function readingBanner() {
  const slot = el('div', { className: 'home-banner-slot' });
  (async () => {
    const [books, checkins] = await Promise.all([list('books'), list('checkins')]);
    const day = today();
    const due = books.filter((b) => b.status === 'reading').filter((b) => {
      const dates = checkins.filter((c) => c.bookId === b.id).map((c) => c.date).sort();
      const since = dates[dates.length - 1] || b.startDate;
      return since && daysBetween(since, day) >= DUE_AFTER_DAYS;
    });
    if (!due.length) return;
    slot.append(el('a', { className: 'card highlight home-banner mod-reading', href: '#/reading' }, [
      el('span', { className: 'highlight__emoji', 'aria-hidden': 'true', text: '📚' }),
      el('p', { className: 'highlight__text', text: due.length === 1
        ? `Check-in due for “${due[0].title}” · tap to log your page`
        : `Check-ins due for ${due.length} books · tap to log your pages` }),
    ]));
  })().catch((err) => console.error(err));
  return slot;
}

// A short live number for each module tile ('' = nothing to show yet).
export const TILE_STATS = {
  async water(day) {
    const ml = (await listByDate('water', day)).reduce((s, e) => s + (Number(e.amountMl) || 0), 0);
    return ml ? `${formatMl(ml)} today` : '';
  },
  async sleep(day) {
    const n = (await listByDate('sleep', day))[0];
    return n ? `${formatDuration(sleepMinutes(n.bedTime, n.wakeTime))} last night` : '';
  },
  async weight() {
    const latest = (await list('weight')).sort((a, b) => b.date.localeCompare(a.date))[0];
    return latest ? formatKg(latest.weightKg) : '';
  },
  async food(day) {
    const items = await listByDate('foodLog', day);
    if (!items.length) return '';
    const kcal = items.reduce((s, e) => s + (isBlank(e.kcal) ? 0 : Number(e.kcal) || 0), 0);
    return `${formatNumber(Math.round(kcal))} kcal today`;
  },
  async money(day) {
    const total = (await listByDateRange('expenses', monthStart(day), day))
      .reduce((s, e) => s + (Number(e.amountPaise) || 0), 0);
    return total ? `${formatMoney(Math.round(total / 100) * 100)} this month` : '';
  },
  async tasks() {
    const open = (await list('tasks')).filter((t) => !t.done).length;
    return open ? `${open} to do` : '';
  },
  async reading() {
    const n = (await list('books')).filter((b) => b.status === 'reading').length;
    return n ? `${n} reading now` : '';
  },
  async medical(day) {
    const n = (await listByDateRange('visits', `${day.slice(0, 4)}-01-01`, day)).length;
    return n ? `${n} visit${n === 1 ? '' : 's'} this year` : '';
  },
  async gym(day) {
    const n = (await listByDateRange('gymSessions', weekStart(day), day)).length;
    return n ? `${n} workout${n === 1 ? '' : 's'} this week` : '';
  },
  async findout(day) {
    const s = await findoutSummary(day);
    if (s.life) return `${formatNumber(s.life.ahead)} weeks ahead`;
    if (s.screenMin != null) return `${formatNumber(s.screenMin / 60, 1)} h screens a day`;
    return '';
  },
  // SKN-1: 🧴 products in use (finished ones don't count).
  async skincare() {
    const n = (await list('skinProducts')).filter((p) => p.active !== false).length;
    return n ? `${n} product${n === 1 ? '' : 's'} in use` : '';
  },
  // PER-1: 🌸 "Day 3 of period", or when the last one started. PER-3: "Next in ~16 days" / "3 days late" when known.
  async period(day) {
    const periods = await cycle.loadPeriods();
    const current = cycle.ongoing(periods);
    if (current) return `Day ${cycle.periodLength(current, day)} of period`;
    if (!periods.length) return '';
    return cycle.nextWords(cycle.cycleStats(periods, day)) || `Last: ${formatDate(periods[0].startDate)}`;
  },
};

/** Adds a live number under each module name on the home tiles. */
export function fillTileStats(grid) {
  const day = today();
  for (const tileEl of grid.querySelectorAll('.tile')) {
    const key = tileEl.getAttribute('href').replace('#/', '');
    // REFINE-8: every tile keeps a line for its number (blank until there is one), so all tiles are one size.
    const stat = el('span', { className: 'tile__stat', text: ' ' });
    tileEl.append(stat);
    if (!TILE_STATS[key]) continue;
    TILE_STATS[key](day).then((text) => {
      if (text) { stat.textContent = text; stat.title = text; }
    }).catch((err) => console.error(err));
  }
}

/** Round "+" button floating over Home; opens a panel to jump to any module and add something. */
export function quickAdd(order) {
  const ADD_LABEL = {
    water: 'water', sleep: 'sleep', weight: 'weight', food: 'food',
    money: 'expense', tasks: 'task', reading: 'book', medical: 'visit', gym: 'workout', findout: 'Find Out numbers',
    skincare: 'skincare product',
    period: 'period',
  };
  const sheet = el('dialog', { className: 'sheet', 'aria-labelledby': 'quick-add-title' });
  const close = () => sheet.close();
  sheet.append(
    el('div', { className: 'sheet__head' }, [
      el('h2', { id: 'quick-add-title', className: 'sheet__title', text: '✨ Quick add' }),
      button({ icon: 'close', variant: 'ghost', ariaLabel: 'Close', onClick: close }),
    ]),
    el('div', { className: 'tile-grid' }, order.map((key) => el('a', { className: `tile mod-${key}`, href: `#/${key}` }, [
      el('span', { className: 'tile__emoji', 'aria-hidden': 'true', text: modules[key].emoji }),
      el('span', { text: `Add ${ADD_LABEL[key] || modules[key].label}` }),
    ]))),
  );
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet || e.target.closest('.tile')) close();
  });
  const fab = el('button', {
    className: 'fab', type: 'button', 'aria-label': 'Quick add', 'aria-haspopup': 'dialog',
    onClick: () => sheet.showModal(),
  }, [el('span', { 'aria-hidden': 'true', text: '+' })]);
  return el('div', { className: 'quick-add' }, [fab, sheet]);
}
