// 🧴 Skincare routine rules (SKN-2), shared by the Skincare screen and the Home Today card.
// Modules can't import from each other, so the rules live here, in one place.
import { list, listByDate, add, update, remove, restore } from './storage.js';
import { daysBetween, addDays, addMonths, isoToKolkata, formatDate } from './dates.js';

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const STEP_ORDER = ['cleanser', 'toner', 'serum', 'moisturiser', 'sunscreen', 'mask', 'other'];
export const SLOTS = { am: { emoji: '☀️', word: 'AM', long: 'Morning' }, pm: { emoji: '🌙', word: 'PM', long: 'Evening' } };

/** 'YYYY-MM-DD' -> 'mon' … 'sun'. (5 Jan 2026 was a Monday.) */
export function weekdayKey(ymd) {
  const n = daysBetween('2026-01-05', ymd);
  return WEEK[((n % 7) + 7) % 7];
}

const stepIndex = (s) => { const i = STEP_ORDER.indexOf(s); return i < 0 ? STEP_ORDER.length : i; };
export const byRoutine = (a, b) => stepIndex(a.step) - stepIndex(b.step) || a.name.localeCompare(b.name);

/** Products in use whose time of day matches the slot and whose days include the date, in routine order. */
export function scheduledFor(products, slot, ymd) {
  const day = weekdayKey(ymd);
  return products
    .filter((p) => p.active !== false && (p.when === slot || p.when === 'both'))
    .filter((p) => !Array.isArray(p.days) || !p.days.length || p.days.includes(day))
    .sort(byRoutine);
}

/**
 * Everything for one day: { products, am: { scheduled, routine, items }, pm: … }.
 * Once a slot is done, its list is the products saved in that routine (option (a): a product added
 * later that day waits until tomorrow). items = [{ product, done }].
 */
export async function loadDay(ymd) {
  const [products, routines] = await Promise.all([list('skinProducts'), listByDate('skinRoutines', ymd)]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const out = { products };
  for (const slot of Object.keys(SLOTS)) {
    const scheduled = scheduledFor(products, slot, ymd);
    const routine = routines.find((r) => r.slot === slot) || null;
    let items;
    if (routine) {
      const done = new Set(routine.productIds || []);
      items = [...(routine.productIds || []), ...(routine.skippedIds || [])]
        .map((id) => byId.get(id)).filter(Boolean).sort(byRoutine)
        .map((product) => ({ product, done: done.has(product.id) }));
    } else {
      items = scheduled.map((product) => ({ product, done: false }));
    }
    out[slot] = { scheduled, routine, items };
  }
  return out;
}

// Products that get their first-ever routine day now (for New-product watch, SKN-5).
async function markStarted(products, ids, ymd) {
  const started = [];
  for (const id of ids) {
    const p = products.find((x) => x.id === id);
    if (p && !p.startedDate) { await update('skinProducts', id, { startedDate: ymd }); started.push(id); }
  }
  return started;
}

/**
 * "☀️ AM done": saves today's routine with every scheduled product ticked.
 * Gives back an undo() that removes it again (and the start dates it filled in), or null if
 * there was nothing to do (nothing scheduled, or already done).
 */
export async function markSlotDone(slot, ymd) {
  const day = await loadDay(ymd);
  const { scheduled, routine } = day[slot];
  if (routine || !scheduled.length) return null;
  const ids = scheduled.map((p) => p.id);
  const saved = await add('skinRoutines', { date: ymd, slot, productIds: ids, skippedIds: [] });
  const started = await markStarted(day.products, ids, ymd);
  return async () => {
    await remove('skinRoutines', saved.id);
    for (const id of started) await update('skinProducts', id, { startedDate: null });
  };
}

/**
 * Tap a product in a done routine: ticked → skipped, skipped → ticked.
 * Gives back an undo() that puts the routine (and start date) back as it was.
 */
export async function toggleProduct(routine, productId) {
  const before = { ...routine };
  const done = new Set(routine.productIds || []);
  const skipped = new Set(routine.skippedIds || []);
  let started = [];
  if (done.has(productId)) { done.delete(productId); skipped.add(productId); } else { skipped.delete(productId); done.add(productId); }
  await update('skinRoutines', routine.id, { productIds: [...done], skippedIds: [...skipped] });
  if (done.has(productId)) started = await markStarted(await list('skinProducts'), [productId], routine.date);
  return async () => {
    await restore('skinRoutines', before);
    for (const id of started) await update('skinProducts', id, { startedDate: null });
  };
}

// ---------- 🪞 Skin check (SKN-3): one per day, saving again replaces it ----------
export const RATINGS = [
  { value: 1, emoji: '😣', word: 'Bad' },
  { value: 2, emoji: '😐', word: 'Okay' },
  { value: 3, emoji: '🙂', word: 'Good' },
  { value: 4, emoji: '😍', word: 'Great' },
];
export const SKIN_TAGS = [
  { value: 'acne', label: '🔴 Acne' },
  { value: 'dry', label: '🏜️ Dry' },
  { value: 'oily', label: '💧 Oily' },
  { value: 'redness', label: '🌹 Redness' },
  { value: 'glowing', label: '✨ Glowing' },
];
export const ratingInfo = (n) => RATINGS.find((r) => r.value === Number(n)) || null;

/** The skin check saved for a date, or null. */
export async function getCheck(ymd) {
  return (await listByDate('skinChecks', ymd))[0] || null;
}

/**
 * Save a date's skin check (rating and/or tags / note). Makes it if there is none yet, otherwise
 * changes the one already there (never a second one). Gives back { check, undo }.
 */
export async function saveCheck(ymd, changes) {
  const before = await getCheck(ymd);
  if (before) {
    const check = await update('skinChecks', before.id, changes);
    return { check, undo: () => restore('skinChecks', before) };
  }
  const check = await add('skinChecks', { date: ymd, rating: null, tags: [], note: '', ...changes });
  return { check, undo: () => remove('skinChecks', check.id) };
}

/** Delete a skin check. Gives back an undo() that puts it back. */
export async function deleteCheck(check) {
  const removed = await remove('skinChecks', check.id);
  return async () => { if (removed) await restore('skinChecks', removed); };
}

// ---------- 🔥 Streak and consistency (SKN-4) ----------
// The app doesn't remember which products were due on a past day, so: a slot with a saved routine
// always counts as done (skips included), a slot counts as due when today's products (those already
// added by then) were scheduled for it, and days before the very first routine aren't counted.
const STATS_DAYS = 30;

/** { streak, percent, done, due, started } for the routine up to and including `ymd`. */
export async function routineStats(ymd) {
  const [products, routines] = await Promise.all([list('skinProducts'), list('skinRoutines')]);
  if (!routines.length) return { streak: 0, percent: null, done: 0, due: 0, started: false };
  const doneSlots = new Set(routines.map((r) => `${r.date}|${r.slot}`));
  const first = routines.reduce((m, r) => (r.date < m ? r.date : m), routines[0].date);
  const added = new Map(products.map((p) => [p.id, p.createdAt ? isoToKolkata(p.createdAt).slice(0, 10) : '']));

  function dayStatus(d) {
    const known = products.filter((p) => added.get(p.id) <= d);
    let due = 0;
    let got = 0;
    for (const slot of Object.keys(SLOTS)) {
      const isDone = doneSlots.has(`${d}|${slot}`);
      if (isDone || scheduledFor(known, slot, d).length) due += 1;
      if (isDone) got += 1;
    }
    return { due, got };
  }

  // Streak: today counts once all of it is done; an unfinished today doesn't break it.
  let streak = 0;
  const t = dayStatus(ymd);
  if (t.due && t.got === t.due) streak = 1;
  for (let d = addDays(ymd, -1); d >= first; d = addDays(d, -1)) {
    const s = dayStatus(d);
    if (!s.due) continue; // nothing scheduled: doesn't break it
    if (s.got < s.due) break;
    streak += 1;
  }

  // Consistency: last 30 days (from the first routine). Today's slots that aren't done yet aren't counted.
  const start = addDays(ymd, -(STATS_DAYS - 1));
  let due = 0;
  let done = 0;
  for (let d = start > first ? start : first; d <= ymd; d = addDays(d, 1)) {
    const s = dayStatus(d);
    done += s.got;
    due += d === ymd ? s.got : s.due;
  }
  return { streak, percent: due ? Math.round((done / due) * 100) : null, done, due, started: true };
}

// ---------- ⏳ Expiry (SKN-4) ----------
const EXPIRY_WARN_DAYS = 14;

/** A product's expiry date (opened date + months it keeps), or null when either is missing. */
export function expiryDate(p) {
  return p.openedDate && p.shelfMonths ? addMonths(p.openedDate, Number(p.shelfMonths)) : null;
}

/** For a product in use: { date, daysLeft, expired, text } from 14 days before expiry onwards, else null. */
export function expiryAlert(p, ymd) {
  if (p.active === false) return null;
  const date = expiryDate(p);
  if (!date) return null;
  const daysLeft = daysBetween(ymd, date);
  if (daysLeft > EXPIRY_WARN_DAYS) return null;
  const emoji = daysLeft < 0 ? '⚠️' : '⏳';
  let when;
  if (daysLeft < 0) when = `expired on ${formatDate(date)}`;
  else if (daysLeft === 0) when = 'expires today';
  else when = `expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'} (${formatDate(date)})`;
  return { date, daysLeft, expired: daysLeft < 0, emoji, when, text: `${emoji} ${p.name} ${when}` };
}

/** Products in use that need an expiry alert, soonest first: [{ product, alert }]. */
export function expiryAlerts(products, ymd) {
  return products
    .map((product) => ({ product, alert: expiryAlert(product, ymd) }))
    .filter((x) => x.alert)
    .sort((a, b) => a.alert.daysLeft - b.alert.daysLeft);
}

// ---------- 🛒 Running low (SKN-4) ----------
/**
 * Makes the ✅ Task "🧴 Buy <name>" (no date, normal priority), unless that task is already open.
 * Gives back { task, existing } and, for a new task, undo().
 */
export async function addRunningLow(p) {
  const title = `🧴 Buy ${p.name}`;
  const open = (await list('tasks')).find((t) => !t.done && t.title === title);
  if (open) return { task: open, existing: true };
  const task = await add('tasks', {
    title, notes: '', dueDate: null, dueTime: null, priority: 'normal', repeat: 'none', reminderAt: null, done: false, doneAt: null,
  });
  return { task, existing: false, undo: () => remove('tasks', task.id) };
}

// ---------- 🔬 New-product watch (SKN-5) ----------
// From 2 to 4 weeks after a product's start date: average skin rating since then vs the 4 weeks before.
const WATCH_FROM_DAY = 14;
const WATCH_TO_DAY = 28;
const WATCH_BEFORE_DAYS = 28;
const WATCH_MIN_RATINGS = 5;
const WATCH_SAME = 0.3; // a difference smaller than this counts as "about the same"

const average = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

/**
 * Products in use being watched on `ymd`, newest start first:
 * [{ product, day, after: { avg, count }, before: { avg, count }, change: 'better' | 'same' | 'worse' }].
 * A product only shows when both sides have at least 5 ratings.
 */
export async function newProductWatch(ymd) {
  const [products, checks] = await Promise.all([list('skinProducts'), list('skinChecks')]);
  const rated = checks.filter((c) => Number(c.rating) >= 1);
  const ratingsBetween = (from, to) => rated.filter((c) => c.date >= from && c.date <= to).map((c) => Number(c.rating));
  const out = [];
  for (const product of products) {
    if (product.active === false || !product.startedDate) continue;
    const day = daysBetween(product.startedDate, ymd);
    if (day < WATCH_FROM_DAY || day > WATCH_TO_DAY) continue;
    const after = ratingsBetween(product.startedDate, ymd);
    const before = ratingsBetween(addDays(product.startedDate, -WATCH_BEFORE_DAYS), addDays(product.startedDate, -1));
    if (after.length < WATCH_MIN_RATINGS || before.length < WATCH_MIN_RATINGS) continue;
    const a = average(after);
    const b = average(before);
    const diff = Math.round((a - b) * 100) / 100;
    const change = diff >= WATCH_SAME ? 'better' : diff <= -WATCH_SAME ? 'worse' : 'same';
    out.push({ product, day, after: { avg: a, count: after.length }, before: { avg: b, count: before.length }, change });
  }
  return out.sort((x, y) => y.product.startedDate.localeCompare(x.product.startedDate) || x.product.name.localeCompare(y.product.name));
}
