// 🌸 Period tracker rules (PER-1), shared by the Period screen and the Home Today card.
// Modules can't import from each other, so the rules live here, in one place.
// PER-3 adds the cycle calculations (averages, predictions, phase) to this file, so Skincare can use them too.
import { list, add, update, remove, restore } from './storage.js';
import { today, daysBetween, formatDate } from './dates.js';

/** Always shown on the Today tab (and later the Calendar and doctor export). */
export const ESTIMATE_NOTE = 'Predictions are estimates. Don’t rely on them for contraception. See a doctor if your '
  + 'cycles are very irregular, shorter than 21 days, longer than 35 days, or your period lasts more than 7 days.';

const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Every saved period, newest first. */
export async function loadPeriods() {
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
