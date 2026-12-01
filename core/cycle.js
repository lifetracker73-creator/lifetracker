// 🌸 Period tracker rules (PER-1), shared by the Period screen and the Home Today card.
// Modules can't import from each other, so the rules live here, in one place.
// PER-2: the day log (flow, symptoms, mood, note; one per date).
// PER-3: the cycle calculations (averages, predictions, cycle day and phase, irregular flag), so Skincare can use them too.
// PER-4: what the 🗓️ Calendar shows on each day (period, expected period, fertile window, logged).
// PER-5: settings, the "expected in 2 days" and daily pill reminders, and 🩺 Medical log visits for the calendar.
// PER-6: the numbers for "Export for my doctor" (a chosen range; averages over every cycle in it).
import { list, listByDate, listByDateRange, add, update, remove, restore, getSettings, saveSettings } from './storage.js';
import { today, daysBetween, formatDate, addDays, addMonths, nowTime, formatTime } from './dates.js';
import { notificationState, notify, showBanner } from './notify.js';
import { toast } from './ui.js';
import { neutral, isDiscreet } from './lock.js';

/** Always shown on the Today tab, the Calendar and the doctor export. */
export const ESTIMATE_NOTE = 'This is a personal tracker, not medical advice. Dates and windows are simple estimates from what you log, '
  + 'so they can be wrong — don’t use them for contraception or to plan a pregnancy, or to diagnose anything. '
  + 'Please see a doctor if anything worries you, for example if your cycles are very irregular, shorter than 21 days, '
  + 'longer than 35 days, or your period lasts more than 7 days.';

const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Every saved period, newest first. */
// PER-R2: forecast basis. 'auto' = averages of your logged cycles; 'manual' = your own cycle and period length.
let manualBasis = null;
export function useBasis(s) {
  manualBasis = s?.basis === 'manual' && Number(s.manualCycle) > 0 ? { cycle: Number(s.manualCycle), period: Number(s.manualPeriod) || DEFAULT_PERIOD } : null;
}

export async function loadPeriods() {
  useBasis(await getSettings('period', {}).catch(() => null)); // PER-R2: keep the forecast basis fresh
  return (await list('periods')).sort((a, b) => b.startDate.localeCompare(a.startDate));
}

/** The period still going (no end date yet), or null. */
export function ongoing(periods) {
  return periods.find((p) => !p.endDate) || null;
}

/** The period that includes this date (an ongoing one runs up to today), or null. */
export function periodOn(periods, ymd) {
  return periods.find((p) => p.startDate <= ymd && ymd <= (p.endDate || today())) || null;
}

/** How many days a period lasted (or has lasted so far): 28 Nov → 2 Dec = 5 days. */
export function periodLength(p, day = today()) {
  return daysBetween(p.startDate, p.endDate || day) + 1;
}

/** "28 Nov 2026 → 2 Dec 2026 · 5 days" style words for one period. */
export function periodWords(p, day = today()) {
  const n = periodLength(p, day);
  const days = `${n} day${n === 1 ? '' : 's'}`;
  return p.endDate
    ? { range: `${formatDate(p.startDate)} → ${formatDate(p.endDate)}`, length: days }
    : { range: `${formatDate(p.startDate)} → still going`, length: `Day ${n} so far` };
}

/**
 * What the one-tap button does today: 'start' (no period now), 'end' (a period is going),
 * or 'endedToday' (a period ended today; tapping "started" again would overlap it).
 */
export function todayAction(periods, day = today()) {
  if (ongoing(periods)) return 'end';
  return periodOn(periods, day) ? 'endedToday' : 'start';
}

/** One tap "Period started" today. Returns an Undo function, or null if a period is already going. */
export async function startPeriod(day = today()) {
  const periods = await loadPeriods();
  if (todayAction(periods, day) !== 'start') return null;
  const saved = await add('periods', { startDate: day, endDate: '' });
  return async () => { await remove('periods', saved.id); };
}

/** One tap "Period ended" today. Returns { period, undo }, or null if no period is going. */
export async function endPeriod(day = today()) {
  const current = ongoing(await loadPeriods());
  if (!current) return null;
  await update('periods', current.id, { endDate: day });
  return { period: { ...current, endDate: day }, undo: async () => { await update('periods', current.id, { endDate: '' }); } };
}

/**
 * Check a period typed in by hand (adding a past one, or changing one). `id` is the one being changed.
 * Gives back { data } or { error: ['start' | 'end', message] }.
 */
export function checkPeriod({ startDate, endDate = '' }, periods, id = null, day = today()) {
  if (!isDate(startDate)) return { error: ['start', 'Please pick the day it started.'] };
  if (startDate > day) return { error: ['start', "The start can't be in the future."] };
  if (endDate && !isDate(endDate)) return { error: ['end', 'Please pick the day it ended, or leave it empty.'] };
  if (endDate && endDate > day) return { error: ['end', "The end can't be in the future."] };
  if (endDate && endDate < startDate) return { error: ['end', "The end can't be before the start."] };
  const others = periods.filter((p) => p.id !== id);
  if (!endDate) {
    if (others.some((p) => !p.endDate)) return { error: ['end', 'Another period is still going. Please add the day this one ended.'] };
    if (others.some((p) => p.startDate > startDate)) return { error: ['end', 'A later period is saved, so please add the day this one ended.'] };
  }
  const end = endDate || day;
  const clash = others.find((p) => p.startDate <= end && startDate <= (p.endDate || day));
  if (clash) return { error: ['start', `This overlaps your period from ${periodWords(clash, day).range}.`] };
  return { data: { startDate, endDate } };
}

/** Save a new past period (after checkPeriod). */
export function addPeriod(data) {
  return add('periods', { startDate: data.startDate, endDate: data.endDate || '' });
}

/** Change a period's dates (after checkPeriod). */
export function changePeriod(id, data) {
  return update('periods', id, { startDate: data.startDate, endDate: data.endDate || '' });
}

/** Delete a period. Returns an Undo function (or null if it was already gone). */
export async function deletePeriod(id) {
  const removed = await remove('periods', id);
  return removed ? async () => { await restore('periods', removed); } : null;
}

// ---------- Day log (PER-2) ----------
// Flow (period days only), symptoms, mood and a note. One per date; saving again changes the same one.
export const FLOWS = [
  { value: 'light', label: '💧 Light', drops: '💧', word: 'Light' },
  { value: 'medium', label: '💧💧 Medium', drops: '💧💧', word: 'Medium' },
  { value: 'heavy', label: '💧💧💧 Heavy', drops: '💧💧💧', word: 'Heavy' },
];
export const SYMPTOMS = [
  { value: 'cramps', label: 'Cramps' },
  { value: 'bloating', label: 'Bloating' },
  { value: 'headache', label: 'Headache' },
  { value: 'backPain', label: 'Back pain' },
  { value: 'acne', label: 'Acne' },
  { value: 'cravings', label: 'Cravings' },
  { value: 'tiredness', label: 'Tiredness' },
];
// The mood is saved as the emoji itself (as in SPEC).
export const MOODS = [
  { value: '😊', word: 'Happy' },
  { value: '😐', word: 'Okay' },
  { value: '😢', word: 'Sad' },
  { value: '😠', word: 'Cross' },
];
export const MAX_DAY_NOTE = 500;

export const flowInfo = (v) => FLOWS.find((f) => f.value === v) || null;
export const moodInfo = (v) => MOODS.find((m) => m.value === v) || null;
/** Symptoms in the usual order, only known ones. */
export const symptomList = (set) => SYMPTOMS.map((s) => s.value).filter((v) => set.has(v));

/** The day log saved for a date, or null. */
export async function getDayLog(ymd) {
  return (await listByDate('periodDays', ymd))[0] || null;
}

const isEmptyLog = (d) => !d.flow && !(d.symptoms || []).length && !d.mood && !d.note;

/**
 * Save part of a date's day log (flow, symptoms, mood and/or note). Makes it if there is none yet,
 * otherwise changes the one already there. A day left with nothing in it is removed.
 * Gives back { log (or null), undo }.
 */
export async function saveDayLog(ymd, changes) {
  const before = await getDayLog(ymd);
  const next = { flow: '', symptoms: [], mood: '', note: '', ...(before || {}), ...changes };
  if (before) {
    if (isEmptyLog(next)) {
      await remove('periodDays', before.id);
      return { log: null, undo: () => restore('periodDays', before) };
    }
    const log = await update('periodDays', before.id, changes);
    return { log, undo: () => restore('periodDays', before) };
  }
  if (isEmptyLog(next)) return { log: null, undo: async () => {} };
  const log = await add('periodDays', { date: ymd, flow: next.flow, symptoms: next.symptoms, mood: next.mood, note: next.note });
  return { log, undo: () => remove('periodDays', log.id) };
}

/** Short words for a day log: "💧💧 Medium · 😢 · Cramps, Acne · 📝 note". */
export function dayLogWords(log) {
  if (!log) return '';
  const parts = [];
  if (flowInfo(log.flow)) parts.push(flowInfo(log.flow).label);
  if (moodInfo(log.mood)) parts.push(log.mood);
  const set = new Set(log.symptoms || []);
  const words = SYMPTOMS.filter((s) => set.has(s.value)).map((s) => s.label);
  if (words.length) parts.push(words.join(', '));
  if (log.note) parts.push('📝 note');
  return parts.join(' · ');
}

// ---------- Cycle calculations (PER-3) ----------
// A cycle runs from one period's start to the next one's start.
// Averages use the last 6 complete cycles (and the last 6 ended periods). Until there are 2, we use 28 / 5 days.
// A cycle longer than 90 days is most likely forgotten logging: it is listed as a "gap?" but not counted.
export const DEFAULT_CYCLE = 28;
export const DEFAULT_PERIOD = 5;
const LAST_N = 6;
const GAP_DAYS = 90;

export const PHASES = {
  menstrual: { emoji: '🌸', word: 'Period', hint: 'Your period days.' },
  follicular: { emoji: '🌱', word: 'Follicular', hint: 'After your period, before the fertile window.' },
  ovulation: { emoji: '🥚', word: 'Ovulation', hint: 'The estimated fertile window.' },
  luteal: { emoji: '🌙', word: 'Luteal', hint: 'After the fertile window, before your next period.' },
};

const average = (nums) => Math.round(nums.reduce((s, n) => s + n, 0) / nums.length);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Irregular flag (as in SPEC): cycles differ by more than 7 days, any cycle < 21 or > 35 days, or a period > 7 days.
 * Takes cycle lengths and period lengths (gaps left out); gives the reasons in plain words (empty = regular).
 * Used by the Cycles tab (last 6) and the doctor export (PER-6, the chosen range).
 */
function irregularReasons(counted, ended) {
  const reasons = [];
  if (counted.length >= 2) {
    const spread = Math.max(...counted) - Math.min(...counted);
    if (spread > 7) reasons.push(`your cycles differ by up to ${plural(spread, 'day')}`);
  }
  const short = counted.filter((n) => n < 21);
  const long = counted.filter((n) => n > 35);
  if (short.length) reasons.push(`${short.length === 1 ? 'a cycle was' : `${short.length} cycles were`} shorter than 21 days`);
  if (long.length) reasons.push(`${long.length === 1 ? 'a cycle was' : `${long.length} cycles were`} longer than 35 days`);
  const longPeriods = ended.filter((n) => n > 7).length;
  if (longPeriods) reasons.push(`${longPeriods === 1 ? 'a period' : `${longPeriods} periods`} lasted more than 7 days`);
  return reasons;
}

/** Every complete cycle, newest first: { startDate, nextStart, length, periodLength (null if not ended), gap }. */
export function cycleList(periods) {
  const asc = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const out = [];
  for (let i = 0; i < asc.length - 1; i += 1) {
    const p = asc[i];
    const length = daysBetween(p.startDate, asc[i + 1].startDate);
    out.push({ startDate: p.startDate, nextStart: asc[i + 1].startDate, length, periodLength: p.endDate ? periodLength(p) : null, gap: length > GAP_DAYS });
  }
  return out.reverse();
}

/**
 * Everything the Cycles tab and Home need, worked out from the saved periods (newest first, as loadPeriods gives).
 * { avgCycle, avgPeriod, cycleCount, periodCount, enoughCycles, enoughPeriods, cycles,
 *   next (predicted start or ''), daysUntil, late (days late, 0 if not), fertile ({ from, to } or null),
 *   irregular, reasons (plain words) }
 */
export function cycleStats(periods, day = today()) {
  const cycles = cycleList(periods);
  const counted = cycles.filter((c) => !c.gap).slice(0, LAST_N).map((c) => c.length);
  const ended = periods.filter((p) => p.endDate).slice(0, LAST_N).map((p) => periodLength(p));
  const enoughCycles = counted.length >= 2;
  const enoughPeriods = ended.length >= 2;
  const avgCycle = manualBasis ? manualBasis.cycle : enoughCycles ? average(counted) : DEFAULT_CYCLE;
  const avgPeriod = manualBasis ? manualBasis.period : enoughPeriods ? average(ended) : DEFAULT_PERIOD;

  const reasons = irregularReasons(counted, ended);

  // Prediction: last start + average cycle. Not shown if the last start is so long ago it looks like a gap.
  let next = '';
  let daysUntil = null;
  let late = 0;
  let fertile = null;
  const last = periods[0];
  if (last && daysBetween(last.startDate, day) <= GAP_DAYS) {
    next = addDays(last.startDate, avgCycle);
    daysUntil = daysBetween(day, next);
    if (daysUntil < 0 && !ongoing(periods)) late = -daysUntil;
    // Fertile window for the next cycle only: 19 to 13 days before the predicted start. Hidden while late.
    if (!late) fertile = { from: addDays(next, -19), to: addDays(next, -13) };
  }

  return {
    avgCycle, avgPeriod, cycleCount: counted.length, periodCount: ended.length, enoughCycles, enoughPeriods, cycles,
    next, daysUntil, late, fertile, irregular: reasons.length > 0, reasons,
  };
}

/**
 * Cycle day and phase for any date: { day, phase } or null (before the first period, or in a long gap).
 * Pass avgCycle from cycleStats when asking about many days (Skincare), so it isn't worked out each time.
 */
export function phaseOn(periods, ymd, avgCycle = cycleStats(periods, ymd).avgCycle) {
  const start = periods.find((p) => p.startDate <= ymd); // newest first, so this is the latest start on or before ymd
  if (!start) return null;
  const dayNo = daysBetween(start.startDate, ymd) + 1;
  if (dayNo > GAP_DAYS) return null;
  if (periodOn(periods, ymd)) return { day: dayNo, phase: 'menstrual' };
  // The next start: the real one if it is saved, otherwise the predicted one.
  const after = periods.filter((p) => p.startDate > ymd);
  const nextStart = after.length ? after[after.length - 1].startDate : addDays(start.startDate, avgCycle);
  if (ymd < addDays(nextStart, -19)) return { day: dayNo, phase: 'follicular' };
  if (ymd <= addDays(nextStart, -13)) return { day: dayNo, phase: 'ovulation' };
  return { day: dayNo, phase: 'luteal' };
}

/** "Next in ~12 days", "Expected today", "Expected tomorrow" or "3 days late". '' if there's no estimate. */
export function nextWords(stats) {
  if (!stats.next) return '';
  if (stats.late) return `${plural(stats.late, 'day')} late`;
  if (stats.daysUntil <= 0) return 'Expected today';
  if (stats.daysUntil === 1) return 'Expected tomorrow';
  return `Next in ~${stats.daysUntil} days`;
}

// ---------- Calendar (PER-4) ----------
/** Every day log between two dates (both included), as a Map date -> log. */
export async function dayLogsBetween(from, to) {
  return new Map((await listByDateRange('periodDays', from, to)).map((d) => [d.date, d]));
}

/**
 * The estimated days for the calendar, from cycleStats: { expected: { from, to } or null, fertile: { from, to } or null }.
 * Expected period = predicted start for the average period length. Nothing while late (as on the Cycles tab).
 */
export function estimates(stats) {
  if (!stats.next || stats.late) return { expected: null, fertile: null };
  return { expected: { from: stats.next, to: addDays(stats.next, stats.avgPeriod - 1) }, fertile: stats.fertile };
}

/**
 * What one calendar day shows: { period, expected, fertile, logged }.
 * A real period day is never also shown as expected or fertile.
 */
export function dayMarks(periods, est, logs, ymd) {
  const inside = (r) => !!r && r.from <= ymd && ymd <= r.to;
  const period = !!periodOn(periods, ymd) && ymd <= today();
  return {
    period,
    expected: !period && inside(est.expected),
    fertile: !period && inside(est.fertile),
    logged: logs.has(ymd),
  };
}

// ---------- Settings and reminders (PER-5) ----------
// Settings are never synced. `gynaeTypeId` is null until picked: then a visit type with "gyn" in its name is used.
// `expectNotifiedFor` (the start date of the cycle already reminded about) and `pillNudged` (the last day the pill
// reminder went off) stop reminders repeating.
export const SETTINGS_DEFAULTS = {
  expectReminder: true, pillReminder: false, pillTime: '21:00', pillTaken: '', gynaeTypeId: null,
  expectNotifiedFor: '', pillNudged: '',
};
const PILL_EVENT = 'lifetracker:period-pill';
const PILL_TAG = 'period-pill';

export const loadSettings = () => getSettings('period', SETTINGS_DEFAULTS);
export const saveSettingsValues = (values) => saveSettings('period', values);

/** The Medical log visit types ([{ id, name }]); empty if the Medical log hasn't been opened yet. */
export async function visitTypes() {
  return (await getSettings('medical', { types: [] })).types || [];
}

/** Which visit type shows on the calendar: the picked one, or one with "gyn" in its name. '' = none. */
export function gynaeType(settings, types) {
  if (settings.gynaeTypeId === null || settings.gynaeTypeId === undefined) {
    return types.find((t) => /gyn/i.test(t.name))?.id || '';
  }
  return types.some((t) => t.id === settings.gynaeTypeId) ? settings.gynaeTypeId : '';
}

/** Visits of one type between two dates, as a Map date -> [visits]. */
export async function visitsBetween(typeId, from, to) {
  const map = new Map();
  if (!typeId) return map;
  for (const v of await listByDateRange('visits', from, to)) {
    if (v.typeId !== typeId) continue;
    if (!map.has(v.date)) map.set(v.date, []);
    map.get(v.date).push(v);
  }
  return map;
}

/**
 * "Period expected in 2 days": { next, daysUntil, key } when it's time and not yet sent for this cycle, else null.
 * Quiet with no prediction (no periods, a long gap), during a period, or when late.
 */
export function expectDue(periods, settings, day = today()) {
  if (!settings.expectReminder || !periods.length || ongoing(periods)) return null;
  const stats = cycleStats(periods, day);
  if (!stats.next || stats.late || stats.daysUntil < 0 || stats.daysUntil > 2) return null;
  const key = periods[0].startDate;
  if (settings.expectNotifiedFor === key) return null;
  return { next: stats.next, daysUntil: stats.daysUntil, key };
}

/** Words for the expected reminder: "Period expected in ~2 days". */
export function expectWords(daysUntil) {
  if (daysUntil <= 0) return 'Period expected today';
  if (daysUntil === 1) return 'Period expected tomorrow';
  return `Period expected in ~${daysUntil} days`;
}

/** True when the pill reminder is on, today's pill isn't ticked, and the chosen time has come. */
export function pillDue(settings, day = today(), time = nowTime()) {
  return !!settings.pillReminder && settings.pillTaken !== day && time >= (settings.pillTime || '21:00');
}

/** 1 tap "✓ Taken" for today. Returns an Undo function. Tells the Home card and closes the pill banner. */
export async function takePill(day = today()) {
  const before = (await loadSettings()).pillTaken;
  await saveSettingsValues({ pillTaken: day });
  pillChanged();
  return async () => { await saveSettingsValues({ pillTaken: before }); pillChanged(); };
}

function pillChanged() {
  document.querySelector(`.notify-banner[data-tag="${PILL_TAG}"]`)?.querySelector('[aria-label="Close"]')?.click();
  window.dispatchEvent(new CustomEvent(PILL_EVENT));
}

/** Home listens with this so its 🌸 card redraws when the pill is ticked from the banner. */
export function onPillChange(fn) {
  window.addEventListener(PILL_EVENT, fn);
}

/** "✓ Taken" with a toast and Undo, shared by the banner and the Home card. */
export async function tapTaken(day = today()) {
  const undo = await takePill(day);
  toast({ message: '💊 Pill taken ✓', actionLabel: 'Undo', onAction: undo });
}

let pillBannerDay = '';
async function checkReminders() {
  const day = today();
  const settings = await loadSettings();
  // 🌸 Period expected in 2 days (once per cycle)
  const due = expectDue(await loadPeriods(), settings, day);
  if (due) {
    await saveSettingsValues({ expectNotifiedFor: due.key });
    await notify({
      title: neutral(expectWords(due.daysUntil)), // PRIV-4: "Next cycle in ~2 days" in discreet mode
      body: `Estimated for ${formatDate(due.next)}. Predictions are estimates.`,
      emoji: isDiscreet() ? '🌙' : '🌸', path: 'period/cycles', tag: `period-expect-${due.key}`,
    });
  }
  // 💊 Daily pill: a phone notification once a day, and a banner with "✓ Taken" in the app.
  if (pillDue(settings, day)) {
    if (settings.pillNudged !== day) {
      await saveSettingsValues({ pillNudged: day });
      if (notificationState() === 'on') {
        await notify({ title: 'Time for your pill', body: 'Open the app to tick it ✓', emoji: '💊', path: '', tag: `period-pill-${day}` });
      }
    }
    if (pillBannerDay !== day && document.visibilityState === 'visible') {
      pillBannerDay = day;
      showBanner({
        title: 'Time for your pill', body: `Your ${formatTime(settings.pillTime || '21:00')} reminder.`, emoji: '💊',
        actionLabel: '✓ Taken', onAction: () => tapTaken(day), tag: PILL_TAG,
      });
    }
  }
}

let started = false;
/** Called once when the app opens (index.html): checks now, every 30 seconds, and when the app comes back. */
export function startPeriodReminders() {
  if (started) return;
  started = true;
  const run = () => checkReminders().catch((err) => console.error(err));
  run();
  setInterval(run, 30 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') run();
  });
}

// ---------- Export for my doctor (PER-6) ----------
export const REPORT_RANGES = [
  { value: '6', label: 'Last 6 months' },
  { value: '12', label: 'Last 12 months' },
  { value: 'all', label: 'All' },
];

/**
 * Everything the doctor export shows, for a range ('6', '12' or 'all'). A period counts if it started in the range.
 * Averages use every cycle in the range (not just the last 6); gaps over 90 days are left out.
 * { from, to, periods: [{ startDate, endDate, periodLength, cycleLength, gap }] (oldest first),
 *   cycleCount, periodCount, avgCycle, avgPeriod (null until 2), shortest, longest, gaps, reasons,
 *   logs: [{ date, flow, symptoms, mood, note }] in words, oldest first }
 */
export async function doctorReport(range, day = today()) {
  const asc = (await loadPeriods()).reverse();
  const allLogs = await list('periodDays');
  const earliest = [...asc.map((p) => p.startDate), ...allLogs.map((d) => d.date)].sort()[0] || day;
  const from = range === 'all' ? earliest : addMonths(day, -Number(range));
  const rows = [];
  asc.forEach((p, i) => {
    if (p.startDate < from || p.startDate > day) return;
    const next = asc[i + 1];
    const cycleLength = next ? daysBetween(p.startDate, next.startDate) : null;
    rows.push({
      startDate: p.startDate, endDate: p.endDate || '', periodLength: p.endDate ? periodLength(p) : null,
      cycleLength, gap: cycleLength !== null && cycleLength > GAP_DAYS,
    });
  });
  const counted = rows.filter((r) => r.cycleLength !== null && !r.gap).map((r) => r.cycleLength);
  const ended = rows.filter((r) => r.periodLength !== null).map((r) => r.periodLength);
  const logs = allLogs
    .filter((d) => d.date >= from && d.date <= day)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => {
      const set = new Set(d.symptoms || []);
      const mood = moodInfo(d.mood);
      return {
        date: d.date,
        flow: flowInfo(d.flow)?.word || '',
        symptoms: SYMPTOMS.filter((s) => set.has(s.value)).map((s) => s.label).join(', '),
        mood: mood ? `${mood.value} ${mood.word}` : '',
        note: d.note || '',
      };
    });
  return {
    from, to: day, periods: rows,
    cycleCount: counted.length, periodCount: rows.length,
    avgCycle: counted.length >= 2 ? average(counted) : null,
    avgPeriod: ended.length >= 2 ? average(ended) : null,
    shortest: counted.length ? Math.min(...counted) : null,
    longest: counted.length ? Math.max(...counted) : null,
    gaps: rows.filter((r) => r.gap).length,
    reasons: irregularReasons(counted, ended),
    logs,
  };
}
