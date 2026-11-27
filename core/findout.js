// ⏳ Find Out maths (FO-1 … FO-10), shared by the Find Out screen, Home and the app start.
// Modules can't import from each other, so the rules live here, in one place.
// Nothing calculated here is stored. Personal numbers (salary, birth date …) are only ever
// typed in by the user and saved on the phone; none are written in this code.
import { list, add, update, get, getSettings, saveSettings, listByDateRange } from './storage.js';
import { today, addDays, daysBetween, weekStart, sleepMinutes } from './dates.js';
import { notificationState, askPermission, notify } from './notify.js';

export const SETTINGS_DEFAULTS = { hideCountdown: false, screenReminder: false, reminderDay: 'sun', lastNudged: '' };
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

const YEAR_DAYS = 365.25;
const MONTH_DAYS = YEAR_DAYS / 12;
const WEEKS_PER_YEAR = YEAR_DAYS / 7;

// Part A daily activities: key, emoji label, and the CSS colour used in the 🥧 chart.
export const ACTIVITIES = [
  { key: 'sleep', label: '😴 Sleep', color: '--accent-sleep' },
  { key: 'ready', label: '🪥 Getting ready', color: '--accent-tasks' },
  { key: 'travel', label: '🚌 Travel', color: '--accent-water' },
  { key: 'chores', label: '🧹 Chores', color: '--accent-reading' },
  { key: 'cooking', label: '🍳 Cooking & eating', color: '--accent-food' },
  { key: 'work', label: '💼 Work', color: '--accent-money' },
];

export const TAGS = {
  productive: { label: '🌱 Productive', short: 'Productive' },
  doomscrolling: { label: '🌀 Doomscrolling', short: 'Doomscrolling' },
  mixed: { label: '🔀 Mixed', short: 'Mixed' },
};

export const FREQUENCIES = {
  monthly: 'Monthly', quarterly: 'Every 3 months', yearly: 'Yearly', custom: 'Custom',
};
export const CUSTOM_UNITS = { days: 'days', weeks: 'weeks', months: 'months' };

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const ok = (v) => v !== null && Number.isFinite(v);

// ---------- loading ----------

/** The one profile record (Part A + Part B), or null if none is saved yet. */
export async function loadProfile() {
  const all = await list('findoutProfile');
  if (!all.length) return null;
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

/** Save the profile (makes it the first time). Returns the saved record. */
export async function saveProfile(values) {
  const current = await loadProfile();
  return current ? update('findoutProfile', current.id, values) : add('findoutProfile', values);
}

export function loadSettings() {
  return getSettings('findout', SETTINGS_DEFAULTS);
}

export function saveSettingsValues(values) {
  return saveSettings('findout', values);
}

/** Asks for phone notifications (for the weekly screen time reminder) if not asked before. */
export async function askForNotifications() {
  try {
    if (notificationState() === 'off') await askPermission();
  } catch (err) {
    console.error(err);
  }
}

/** Average hours slept a night over the last 30 days from 😴 Sleep (1 decimal), or null. */
export async function sleepAverageHours(day = today()) {
  const nights = await listByDateRange('sleep', addDays(day, -29), day);
  const mins = nights.filter((n) => n.bedTime && n.wakeTime).map((n) => sleepMinutes(n.bedTime, n.wakeTime));
  if (!mins.length) return null;
  return Math.round((mins.reduce((s, m) => s + m, 0) / mins.length / 60) * 10) / 10;
}

// ---------- Part A: life in weeks ----------

/**
 * { lived, total, ahead, yearsAhead, gridYears, gridFilled } or null without a birth date / age.
 * gridFilled counts dots on a 52-dots-a-year grid: full years since birth × 52 + weeks since the last birthday.
 */
export function lifeWeeks(profile, day = today()) {
  const birth = profile?.birthDate;
  const age = num(profile?.expectAge);
  if (!birth || !/^\d{4}-\d{2}-\d{2}$/.test(birth) || !ok(age) || age < 1 || birth > day) return null;
  const days = daysBetween(birth, day);
  const lived = Math.floor(days / 7);
  const total = Math.round(age * WEEKS_PER_YEAR);
  const ahead = Math.max(0, total - lived);
  // Full years since birth, and the date of the last birthday (29 Feb counts as 28 Feb in other years).
  const [by, bm, bd] = birth.split('-').map(Number);
  const [ty, tm, td] = day.split('-').map(Number);
  let years = ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
  const lastBirthday = birthdayIn(by + years, bm, bd);
  const weeksIn = Math.min(51, Math.floor(daysBetween(lastBirthday, day) / 7));
  const gridYears = Math.max(1, Math.round(age));
  if (years >= gridYears) years = gridYears; // living past the age: the whole grid is filled
  const gridFilled = Math.min(gridYears * 52, years * 52 + (years >= gridYears ? 0 : weeksIn));
  return { lived, total, ahead, yearsAhead: (ahead * 7) / YEAR_DAYS, gridYears, gridFilled, ageYears: years };
}

function birthdayIn(year, m, d) {
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return `${year}-${String(m).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/** Part A hours as numbers (blank = 0). */
export function hoursOf(profile) {
  const h = profile?.hours || {};
  const out = {};
  for (const a of ACTIVITIES) out[a.key] = ok(num(h[a.key])) ? Math.max(0, num(h[a.key])) : 0;
  return out;
}

/**
 * Daily activities share: { rows: [{ key, label, hours, pct, weeks }], used, freeHours, freePct, freeWeeks, over }.
 * weeks = weeks ahead × hours ÷ 24 (null if there's no countdown). over = more than 24 h typed.
 */
export function activityShare(profile, aheadWeeks = null) {
  const h = hoursOf(profile);
  const rows = ACTIVITIES.filter((a) => h[a.key] > 0).map((a) => ({
    ...a, hours: h[a.key], pct: (h[a.key] / 24) * 100, weeks: aheadWeeks == null ? null : (aheadWeeks * h[a.key]) / 24,
  }));
  const used = rows.reduce((s, r) => s + r.hours, 0);
  const freeHours = Math.max(0, 24 - used);
  return {
    rows, used, freeHours, freePct: (freeHours / 24) * 100,
    freeWeeks: aheadWeeks == null ? null : (aheadWeeks * freeHours) / 24,
    over: used > 24,
  };
}

// ---------- Part B: your time = your money ----------

export function workingDaysPerYear(p) {
  const perWeek = num(p?.workDaysPerWeek);
  const off = num(p?.offDaysPerYear) ?? 0;
  if (!ok(perWeek) || perWeek <= 0) return null;
  const daysYear = perWeek * 52 - (ok(off) ? off : 0);
  return daysYear > 0 ? daysYear : null;
}

/** Salary per working hour in paise (not rounded), or null when something is missing. */
export function hourlyPaise(p) {
  const salary = num(p?.salaryPaise);
  const hours = num(p?.workHoursPerDay);
  const days = workingDaysPerYear(p);
  if (!ok(salary) || salary <= 0 || !ok(hours) || hours <= 0 || !days) return null;
  return (salary * 12) / (days * hours);
}

/** Average work hours per calendar day from Part B (for pre-filling Part A "Work"), 1 decimal, or null. */
export function workHoursPerDayAverage(p) {
  const days = workingDaysPerYear(p);
  const hours = num(p?.workHoursPerDay);
  if (!days || !ok(hours) || hours <= 0) return null;
  return Math.round(((days * hours) / YEAR_DAYS) * 10) / 10;
}

/** How much one recurring expense costs per month (paise, not rounded). */
export function monthlyPaise(e) {
  const amount = num(e?.amountPaise);
  if (!ok(amount)) return 0;
  switch (e.frequency) {
    case 'quarterly': return amount / 3;
    case 'yearly': return amount / 12;
    case 'custom': {
      const every = num(e.customEvery);
      if (!ok(every) || every <= 0) return 0;
      if (e.customUnit === 'days') return (amount * MONTH_DAYS) / every;
      if (e.customUnit === 'weeks') return (amount * MONTH_DAYS) / (7 * every);
      return amount / every; // months
    }
    default: return amount; // monthly
  }
}

/** { perMonth, perYear, perDay, perHour, workMinutesPerMonth } in paise (and minutes). */
export function expenseNumbers(perMonth, hourly) {
  const perYear = perMonth * 12;
  const perDay = perYear / YEAR_DAYS;
  return {
    perMonth, perYear, perDay, perHour: perDay / 24,
    workMinutesPerMonth: hourly ? (perMonth / hourly) * 60 : null,
  };
}

/** Work time in words: "51 min", "3 h 20 min", "1 work day 3 h" (a work day = your hours per day). */
export function workTimeText(minutes, hoursPerDay) {
  if (minutes == null || !Number.isFinite(minutes)) return '';
  const total = Math.round(minutes);
  if (total < 1) return 'less than 1 min';
  const dayMins = Math.round((Number(hoursPerDay) || 0) * 60);
  if (dayMins > 0 && total >= dayMins) {
    const d = Math.floor(total / dayMins);
    const h = Math.round((total - d * dayMins) / 60);
    return `${d} work day${d === 1 ? '' : 's'}${h ? ` ${h} h` : ''}`;
  }
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// ---------- Part B → 💸 Money (FO-6) ----------

function addMonths(ymd, months, anchorDay) {
  const [y, m] = ymd.split('-').map(Number);
  const index = y * 12 + (m - 1) + months;
  const ny = Math.floor(index / 12);
  const nm = (index % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(anchorDay, last)).padStart(2, '0')}`;
}

/** The n-th due date (0 = first) of an expense, or null if it has no valid schedule. */
export function nthDue(e, n) {
  const first = e?.firstDue;
  if (!first || !/^\d{4}-\d{2}-\d{2}$/.test(first)) return null;
  const anchor = Number(first.slice(8, 10));
  if (e.frequency === 'quarterly') return addMonths(first, 3 * n, anchor);
  if (e.frequency === 'yearly') return addMonths(first, 12 * n, anchor);
  if (e.frequency === 'custom') {
    const every = Math.round(num(e.customEvery));
    if (!ok(every) || every <= 0) return null;
    if (e.customUnit === 'days') return addDays(first, every * n);
    if (e.customUnit === 'weeks') return addDays(first, 7 * every * n);
    return addMonths(first, every * n, anchor);
  }
  return addMonths(first, n, anchor);
}

/** Due dates after `after` (not included) up to `to` (included), oldest first (at most 400). */
export function dueDatesBetween(e, after, to) {
  const out = [];
  for (let n = 0; n < 5000 && out.length < 400; n++) {
    const d = nthDue(e, n);
    if (!d || d > to) break;
    if (!after || d > after) out.push(d);
  }
  return out;
}

/** The next due date on or after `day` (and after `after`, e.g. the last one already in Money), or null. */
export function nextDue(e, day = today(), after = '') {
  for (let n = 0; n < 5000; n++) {
    const d = nthDue(e, n);
    if (!d) return null;
    if (d >= day && (!after || d > after)) return d;
  }
  return null;
}

/** "postedUntil" for an expense that is switched on today: the last due date before today, so nothing old is added. */
export function startPostedUntil(e, day = today()) {
  const before = dueDatesBetween(e, '', addDays(day, -1));
  return before.length ? before[before.length - 1] : '';
}

let posting = null;
/**
 * FO-6: puts every due recurring expense that has "Add to Money" on into 💸 Money as a normal expense,
 * once. `postedUntil` remembers the last date done, so deleting or editing it in Money never brings it back,
 * and an extra check on (expense, date) makes sure nothing is ever doubled. Returns how many were added.
 */
export function postDueExpenses(day = today()) {
  if (!posting) posting = doPost(day).finally(() => { posting = null; });
  return posting;
}

async function doPost(day) {
  const items = (await list('findoutExpenses')).filter((e) => e.addToMoney && e.firstDue);
  if (!items.length) return 0;
  let added = 0;
  let existing = null;
  for (const item of items) {
    const dates = dueDatesBetween(item, item.postedUntil || '', day);
    if (!dates.length) continue;
    if (!existing) {
      existing = new Set((await list('expenses'))
        .filter((x) => x.source === 'findout' && x.findoutExpenseId)
        .map((x) => `${x.findoutExpenseId}|${x.date}`));
    }
    for (const date of dates) {
      const key = `${item.id}|${date}`;
      if (!existing.has(key)) {
        await add('expenses', {
          date,
          amountPaise: Math.round(Number(item.amountPaise) || 0),
          category: item.categoryId || '',
          paymentMethod: item.paymentMethod || 'UPI',
          note: `⏳ ${item.name}`,
          source: 'findout',
          findoutExpenseId: item.id,
        });
        existing.add(key);
        added += 1;
      }
      // Saved after each date, so a closed app halfway through never doubles one.
      const fresh = await get('findoutExpenses', item.id);
      if (!fresh || !fresh.addToMoney) break;
      await update('findoutExpenses', item.id, { postedUntil: date });
    }
  }
  return added;
}

// ---------- Part C: screen time (FO-7 … FO-9) ----------

/** Minutes per tag for one update: { productive, doomscrolling, mixed, other, total }. */
export function screenSplit(entry) {
  const out = { productive: 0, doomscrolling: 0, mixed: 0, other: 0, total: Math.max(0, Number(entry?.totalMin) || 0) };
  let apps = 0;
  for (const a of entry?.apps || []) {
    const m = Math.max(0, Number(a.minutes) || 0);
    if (!TAGS[a.tag]) continue;
    out[a.tag] += m;
    apps += m;
  }
  out.other = Math.max(0, out.total - apps);
  if (apps > out.total) out.total = apps; // the apps can't add up to more than the total
  return out;
}

export async function screenUpdates() {
  return (await list('findoutScreen')).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}

/** Hours over a number of years at `minutesPerDay`, and the same as years of non-stop time. */
export function projection(minutesPerDay, years) {
  const hours = (minutesPerDay / 60) * YEAR_DAYS * years;
  return { hours, days: hours / 24, years: hours / 24 / YEAR_DAYS };
}

/** Days a year given back by cutting `minutesPerDay`. */
export function daysBackPerYear(minutesPerDay) {
  return (minutesPerDay / 60) * YEAR_DAYS / 24;
}

/** FO-7 weekly reminder: true when it's time to nudge (reminder day reached and 7+ days since the last update). */
export function reminderDue(settings, lastUpdateDate, day = today()) {
  if (!settings?.screenReminder) return false;
  const idx = Math.max(0, DAYS.indexOf(settings.reminderDay));
  let reminderDate = addDays(weekStart(day), idx);
  if (reminderDate > day) reminderDate = addDays(reminderDate, -7);
  if (settings.lastNudged && settings.lastNudged >= reminderDate) return false;
  if (!lastUpdateDate) return true;
  return lastUpdateDate < reminderDate && daysBetween(lastUpdateDate, day) >= 7;
}

export async function markNudged(day = today()) {
  await saveSettings('findout', { lastNudged: day });
}

// ---------- app start (FO-6, FO-7) ----------

/**
 * Called once when the app opens (index.html): puts due recurring expenses into 💸 Money and,
 * if the weekly screen time reminder is on and it's time, shows a gentle nudge.
 */
export async function startFindOut() {
  const day = today();
  try {
    await postDueExpenses(day);
  } catch (err) {
    console.error(err);
  }
  try {
    const settings = await loadSettings();
    if (!settings.screenReminder) return;
    const updates = await screenUpdates();
    const last = updates.length ? updates[updates.length - 1].date : '';
    if (!reminderDue(settings, last, day)) return;
    await markNudged(day);
    await notify({
      title: '📱 Time to update your screen time',
      body: 'Two minutes in ⏳ Find Out shows how your week went.',
      emoji: '⏳', path: 'findout/screen', tag: `findout-screen-${day}`,
    });
  } catch (err) {
    console.error(err);
  }
}
