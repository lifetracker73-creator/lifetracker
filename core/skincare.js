// 🧴 Skincare routine rules (SKN-2), shared by the Skincare screen and the Home Today card.
// Modules can't import from each other, so the rules live here, in one place.
import { list, listByDate, add, update, remove, restore } from './storage.js';
import { daysBetween } from './dates.js';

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
