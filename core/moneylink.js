// 💸 Money links (RD, MED-R1, SKN-R1, MON-R1): small helpers other spaces use to put an expense
// into 💸 Money, find (or make) the right category, and keep linked expenses in step.
// A linked expense carries `linkedSource: { type: 'medical' | 'skincare', id }` so editing or
// deleting the visit / product can update or remove it.
import { list, add, update, remove, getSettings, saveSettings } from './storage.js';
import { today, nowTime } from './dates.js';

// 💸 Money's starter categories (the same list and order as money/index.js).
const STARTER = [
  { name: 'Food', icon: '🍔' }, { name: 'Groceries', icon: '🛒' }, { name: 'Transport', icon: '🚌' },
  { name: 'Bills', icon: '🧾' }, { name: 'Shopping', icon: '🛍️' }, { name: 'Health', icon: '💊' },
  { name: 'Entertainment', icon: '🎬' }, { name: 'Other', icon: '📦' },
];

// Category names other spaces use, with the old default name they may already exist under.
export const LINK_CATEGORIES = {
  health: { names: ['Health & Gym', 'Health'], create: { name: 'Health & Gym', icon: '🩺' } },
  selfcare: { names: ['Self-Care', 'Skincare', 'Personal care'], create: { name: 'Self-Care', icon: '🧴' } },
  food: { names: ['Food', 'Eating out'], create: { name: 'Food', icon: '🍱' } },
  transport: { names: ['Transport', 'Travel'], create: { name: 'Transport', icon: '🛺' } },
  groceries: { names: ['Groceries'], create: { name: 'Groceries', icon: '🛒' } },
  bills: { names: ['Bills'], create: { name: 'Bills', icon: '🧾' } },
  other: { names: ['Other'], create: { name: 'Other', icon: '✨' } },
};

/** The id of a category by kind ('health', 'selfcare'…), made if it doesn't exist yet. */
export async function categoryId(kind) {
  const spec = LINK_CATEGORIES[kind] || LINK_CATEGORIES.other;
  let cats = await list('categories');
  // Money was never opened: save its starter categories first (same as 💸 Money does), so they aren't skipped.
  const money = await getSettings('money', { categoriesSeeded: false });
  if (!money.categoriesSeeded && !cats.length) {
    for (const cat of STARTER) await add('categories', { ...cat, monthlyBudgetPaise: null });
    await saveSettings('money', { categoriesSeeded: true });
    cats = await list('categories');
  }
  for (const name of spec.names) {
    const found = cats.find((c) => (c.name || '').trim().toLowerCase() === name.toLowerCase());
    if (found) return found.id;
  }
  return (await add('categories', { ...spec.create, monthlyBudgetPaise: null })).id;
}

/** Add an expense quickly. Returns the saved expense. */
export async function quickExpense({ amountPaise, kind = 'other', categoryIdValue, note = '', paymentMethod = 'UPI', date = today(), time = nowTime(), ...extra }) {
  const category = categoryIdValue || await categoryId(kind);
  return add('expenses', { date, time, amountPaise: Math.round(amountPaise), category, paymentMethod, note, ...extra });
}

/** The expense linked to a source ({ type, id }), or null. */
export async function findLinked(type, id) {
  return (await list('expenses')).find((e) => e.linkedSource?.type === type && e.linkedSource?.id === id) || null;
}

/**
 * Keep one linked expense in step with its source: makes it, updates it, or removes it when the
 * amount is 0 / empty. Returns the expense (or null when removed).
 */
export async function syncLinked({ type, id, amountPaise, date, note, kind }) {
  const existing = await findLinked(type, id);
  const amount = Math.round(Number(amountPaise) || 0);
  if (amount <= 0) {
    if (existing) await remove('expenses', existing.id);
    return null;
  }
  if (existing) {
    return update('expenses', existing.id, { amountPaise: amount, date: date || existing.date, note: note ?? existing.note });
  }
  return quickExpense({ amountPaise: amount, kind, date: date || today(), note, linkedSource: { type, id } });
}

/** Remove the expense linked to a source (when the source is deleted). Returns it, for Undo. */
export async function removeLinked(type, id) {
  const existing = await findLinked(type, id);
  if (existing) await remove('expenses', existing.id);
  return existing;
}
