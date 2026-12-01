// Lifetracker Google Sync (SHEETS-SYNC).
// Copies every change waiting in the outbox (see storage.js) to my Google Apps Script,
// which writes it into my yearly Google Sheet. The phone always saves first; this only copies.
//
// The Apps Script link and secret key are typed into Settings and saved ONLY on this phone
// (settings row "sync"). They are never in the code. Settings are never sent to Google.

import {
  STORES, list, get, update, listOutbox, clearSent, queueEverything, dropQueued, getSettings, saveSettings,
  listFiles, getFile, updateFile,
} from './storage.js';
import { isoToKolkata, toIndianDate } from './dates.js';

const BATCH = 100;            // changes per request
const TIMEOUT_MS = 45000;     // give up on one request after this long
const UPLOAD_TIMEOUT_MS = 180000; // a photo/PDF upload (MED-3) can take longer on a slow phone connection
const RETRY_DELAYS = [30, 60, 120, 300, 600].map((s) => s * 1000);

// Which Google Sheet tab each kind of data goes into, and its "Type" on shared tabs.
const TABS = {
  water: ['Water'],
  sleep: ['Sleep'],
  weight: ['Weight'],
  foodLog: ['Food', 'Food log'],
  foods: ['Food', 'Food library'],
  recipes: ['Food', 'Recipe'],
  expenses: ['Expenses', 'Expense'],
  categories: ['Expenses', 'Category'],
  tasks: ['Tasks'],
  books: ['Reading', 'Book'],
  checkins: ['Reading', 'Check-in'],
  reflections: ['Reading', 'Weekly reflection'],
  visits: ['Medical log'],
  splitGroups: ['Expenses', 'Split group'],          // REFINE-5
  splitItems: ['Expenses', 'Split bill / payment'],  // REFINE-5
  loans: ['Expenses', 'Lent / borrowed'],            // REFINE-5
  gymSessions: ['Gym log', 'Session'],               // GYM-1
  gymSets: ['Gym log', 'Exercise'],                  // GYM-2
  gymExercises: ['Gym log', 'Exercise library'],     // GYM-2
  gymRoutines: ['Gym log', 'Routine'],               // GYM-5
  findoutProfile: ['Find Out - Profile'],            // FO-1
  findoutExpenses: ['Find Out - Expenses'],          // FO-1
  findoutScreen: ['Find Out - Screen time'],         // FO-1
  skinProducts: ['Skincare', 'Product'],             // SKN-1
  skinRoutines: ['Skincare', 'Routine'],             // SKN-1 (filled from SKN-2)
  skinChecks: ['Skincare', 'Skin check'],            // SKN-1 (filled from SKN-3)
  periods: ['Cycle', 'Period'],                      // PER-1 (only when its ☁️ switch is ON)
  periodDays: ['Cycle', 'Day log'],                  // PER-1 (filled from PER-2)
  // REDESIGN (1 Dec 2026): new drawers share the "Other" tab (a Type column says which), so the Sheet's
  // existing tabs and columns don't change.
  naps: ['Other', 'Nap'],
  incomes: ['Other', 'Income'],
  savingsJars: ['Other', 'Savings jar'],
  frozenBuys: ['Other', 'Cool-off item'],
  meds: ['Other', 'Medicine'],
  medDoses: ['Other', 'Medicine taken'],
  suppDoses: ['Other', 'Supplement taken'],
  readingSessions: ['Other', 'Reading session'],
  quotes: ['Other', 'Quote'],
  experiments: ['Other', 'Experiment'],
  curiosity: ['Other', 'Curiosity'],
  thoughts: ['Other', 'Thought'],
};

// SKN-1: 🧴 Skincare words for the Sheet and Excel.
const SKIN_STEPS = [
  ['cleanser', 'Cleanser'], ['toner', 'Toner'], ['serum', 'Serum'], ['moisturiser', 'Moisturiser'],
  ['sunscreen', 'Sunscreen'], ['mask', 'Mask'], ['other', 'Other'],
];
const SKIN_WHEN = [['am', 'Morning'], ['pm', 'Evening'], ['both', 'Morning + evening']];
const SKIN_DAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
// SKN-3: skin check words.
const SKIN_RATINGS = [[1, '😣 Bad'], [2, '😐 Okay'], [3, '🙂 Good'], [4, '😍 Great']];
const SKIN_TAGS = [['acne', 'Acne'], ['dry', 'Dry'], ['oily', 'Oily'], ['redness', 'Redness'], ['glowing', 'Glowing']];
// PER-2: 🌸 day log words.
const PERIOD_FLOWS = [['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']];
const PERIOD_MOODS = [['😊', '😊 Happy'], ['😐', '😐 Okay'], ['😢', '😢 Sad'], ['😠', '😠 Cross']];
const PERIOD_SYMPTOMS = [['cramps', 'Cramps'], ['bloating', 'Bloating'], ['headache', 'Headache'], ['backPain', 'Back pain'],
  ['acne', 'Acne'], ['cravings', 'Cravings'], ['tiredness', 'Tiredness']];

// Fields that point at another entry: shown in the Sheet by that entry's name.
const LINKS = {
  category: 'categories', foodId: 'foods', recipeId: 'recipes', bookId: 'books', bookIds: 'books',
  personId: 'people', typeId: 'types', // Medical log: these two lists live in its settings (MED-2).
  // Split bills (REFINE-5): the group, and the people inside groups ("me" = You).
  groupId: 'splitGroups', paidBy: 'splitPeople', paidTo: 'splitPeople', member: 'splitPeople',
  // Gym log (GYM-2): the exercise by name, the session as "date + type".
  exerciseId: 'gymExercises', sessionId: 'gymSessionNames',
  // Skincare (SKN-1): products ticked or skipped in a routine, by name.
  productIds: 'skinProducts', skippedIds: 'skinProducts',
};

// Gym log fields that need their own column name (and list of names) on its tab, e.g. its
// typeId is a workout type, not a Medical log visit type. [column, names list (optional)].
const STORE_FIELDS = {
  gymSessions: { typeId: ['Type of workout', 'gymTypes'] },
  gymExercises: { name: ['Exercise'], builtinId: null }, // GYM-9: the built-in link stays out of the Sheet
  gymRoutines: { typeId: ['Type of workout', 'gymTypes'], name: ['Routine name'], items: ['Routine items'] },
  // ⏳ Find Out (FO-1). Hours and apps get their own columns in toRow(); null = left out of the Sheet.
  findoutProfile: {
    birthDate: ['Date of birth'], expectAge: ['Expect to live to (age)'], hours: null,
    salaryPaise: ['Monthly salary (₹)'], workDaysPerWeek: ['Work days per week'],
    offDaysPerYear: ['Holidays + leave per year'], workHoursPerDay: ['Work hours per day'],
  },
  findoutExpenses: {
    name: ['Expense'], categoryId: ['Category', 'categories'], frequency: null, customEvery: ['Custom: every'], customUnit: ['Custom: unit'],
    addToMoney: ['Add to Money'], firstDue: ['First due date'], postedUntil: ['In Money up to'],
  },
  findoutScreen: { totalMin: null, apps: null },
  expenses: { findoutExpenseId: null, source: null }, // FO-6: the note already says "⏳ <name>"
  // 🧴 Skincare (SKN-1). The days get their own column in toRow().
  skinProducts: {
    name: ['Product'], step: ['Step', 'skinSteps'], when: ['When', 'skinWhen'], days: null,
    openedDate: ['Opened on'], shelfMonths: ['Keeps (months after opening)'], startedDate: ['Started on'],
    active: ['In use'],
  },
  skinRoutines: { slot: ['Morning / evening', 'skinWhen'], productIds: ['Products done'], skippedIds: ['Products skipped'] },
  skinChecks: { rating: ['Rating', 'skinRatings'], tags: null }, // SKN-3: tags get their own column in toRow()
  // 🌸 Period day log (PER-2). Symptoms get their own column in toRow().
  periodDays: { flow: ['Flow', 'periodFlows'], symptoms: null, mood: ['Mood', 'periodMoods'] },
};

// SKN-1: a product's days as "Every day" or "Mon, Wed, Fri". SKN-3: a skin check's tags as "Acne, Dry".
// PER-2: a period day log's symptoms as "Cramps, Acne".
function skinColumns(storeName, record) {
  if (storeName === 'periodDays') { // PER-2: "Cramps, Back pain"
    const picked = Array.isArray(record.symptoms) ? record.symptoms : [];
    return [['Symptoms', PERIOD_SYMPTOMS.filter(([k]) => picked.includes(k)).map(([, w]) => w).join(', ')]];
  }
  if (storeName === 'skinChecks') {
    const tags = Array.isArray(record.tags) ? record.tags : [];
    return [['Tags', SKIN_TAGS.filter(([k]) => tags.includes(k)).map(([, w]) => w).join(', ')]];
  }
  if (storeName !== 'skinProducts') return [];
  const days = Array.isArray(record.days) ? record.days : [];
  const text = days.length === 7 ? 'Every day' : SKIN_DAYS.filter(([k]) => days.includes(k)).map(([, w]) => w).join(', ');
  return [['Days', text]];
}

// FO-1: Find Out values that need their own columns.
const HOUR_COLUMNS = [['sleep', 'Sleep'], ['ready', 'Getting ready'], ['travel', 'Travel'], ['chores', 'Chores'],
  ['cooking', 'Cooking / eating'], ['work', 'Work']];
const TAG_WORDS = { productive: 'Productive', doomscrolling: 'Doomscrolling', mixed: 'Mixed' };
const hoursFromMin = (m) => (Number.isFinite(Number(m)) && m !== null && m !== '' ? Math.round((Number(m) / 60) * 100) / 100 : '');
function findoutColumns(storeName, record) {
  if (storeName === 'findoutProfile') {
    const h = record.hours || {};
    return HOUR_COLUMNS.map(([k, name]) => [`${name} (h/day)`, h[k] === null || h[k] === undefined || h[k] === '' ? '' : Number(h[k])]);
  }
  if (storeName === 'findoutScreen') {
    const cols = [['Total screen time (h/day)', hoursFromMin(record.totalMin)]];
    const apps = Array.isArray(record.apps) ? record.apps : [];
    for (let i = 0; i < 5; i++) {
      const a = apps[i] || {};
      cols.push([`App ${i + 1}`, a.name || ''], [`App ${i + 1} (h/day)`, a.name ? hoursFromMin(a.minutes) : ''],
        [`App ${i + 1} tag`, a.name ? TAG_WORDS[a.tag] || '' : '']);
    }
    return cols;
  }
  if (storeName === 'findoutExpenses') {
    return [['Frequency', { monthly: 'Monthly', quarterly: 'Every 3 months', yearly: 'Yearly', custom: 'Custom' }[record.frequency] || '']];
  }
  return [];
}

// Column names that the automatic naming would get wrong.
const LABELS = {
  id: 'ID', createdAt: 'Created', updatedAt: 'Updated', kcal: 'kcal',
  foodId: 'Food', recipeId: 'Recipe', bookId: 'Book', bookIds: 'Books',
  satFatG: 'Saturated fat (g)', vitAUg: 'Vitamin A (µg)', vitB12Ug: 'Vitamin B12 (µg)',
  vitCMg: 'Vitamin C (mg)', vitDUg: 'Vitamin D (µg)',
  howIUsedIt: 'How I used it',
  personId: 'Person', typeId: 'Type', place: 'Doctor / clinic / lab', costPaise: 'Cost (₹)',
  durationMin: 'Duration (min)', distanceKm: 'Distance (km)', exerciseId: 'Exercise', sessionId: 'Session (date + type)',
  repsMin: 'Reps from', repsMax: 'Reps to', // GYM-14 rep ranges, inside "Routine items"
  lendType: 'Lent / gifted / borrowed', lendPerson: 'Person', lendDate: 'Lent / gifted on', lendBackDate: 'Back on',
};
const UNITS = { Paise: '₹', Ml: 'ml', Kg: 'kg', Cm: 'cm', Ug: 'µg', Mg: 'mg', G: 'g' };

// ---------- making readable rows ----------

/** 'amountMl' -> 'Amount (ml)', 'paymentMethod' -> 'Payment method'. */
function label(field) {
  if (LABELS[field]) return LABELS[field];
  const m = /^(.+?)(Paise|Ml|Kg|Cm|Ug|Mg|G)$/.exec(field);
  const base = m ? m[1] : field;
  const words = base.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  const text = words.charAt(0).toUpperCase() + words.slice(1);
  return m ? `${text} (${UNITS[m[2]]})` : text;
}

// How payment methods are shown in the Sheet (the app saves them as 'UPI', 'cash', 'card', 'other', 'online').
const PAY_WORDS = { UPI: 'UPI', upi: 'UPI', cash: 'Cash', card: 'Card', other: 'Other', online: 'Online' };

function cellValue(field, value, names) {
  if (value === null || value === undefined || value === '') return '';
  if ((field === 'paymentMethod' || field === 'paymentMode') && typeof value === 'string') return PAY_WORDS[value] || value;
  if (LINKS[field]) {
    const lookup = (id) => names[LINKS[field]]?.get(id) || id;
    return Array.isArray(value) ? value.map(lookup).join(', ') : lookup(value);
  }
  // Food's own extra nutrients ({ id: value }) -> "Selenium (µg): 12, Omega-3 (g): 0.5".
  if (field === 'extraNutrients' && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([id, v]) => `${names.extraNutrients?.get(id) || 'Deleted nutrient'}: ${v}`)
      .join(', ');
  }
  // Medical log attachments (MED-3): only the Drive links go in the Sheet, never the files.
  if (field === 'attachments' && Array.isArray(value)) {
    const links = value.filter((a) => a?.url).map((a) => a.url);
    const waiting = value.length - links.length;
    if (waiting) links.push(`${waiting} ${waiting === 1 ? 'file' : 'files'} waiting to upload`);
    return links.join('\n');
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return field.endsWith('Paise') ? value / 100 : value;
  }
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return toIndianDate(isoToKolkata(value));
    return toIndianDate(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => (item && typeof item === 'object'
      ? describe(item, names)
      : cellValue(field, item, names))).join(' | ');
  }
  if (typeof value === 'object') return describe(value, names);
  return String(value);
}

// A small object (e.g. one recipe ingredient) -> "Food: Rice, Grams: 150".
function describe(obj, names) {
  return Object.entries(obj)
    .map(([k, v]) => [label(k), cellValue(k, v, names)])
    .filter(([, v]) => v !== '')
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');
}

/** One record -> a list of [column name, value] pairs, "Type" first and ID/Created/Updated last. */
function toRow(storeName, record, names) {
  const [, type] = TABS[storeName] || ['Other', storeName];
  const row = type ? [['Type', type]] : [];
  const own = STORE_FIELDS[storeName] || {};
  for (const [field, value] of Object.entries(record)) {
    if (['id', 'createdAt', 'updatedAt'].includes(field)) continue;
    if (own[field] === null) continue;
    if (own[field]) {
      const [column, namesList] = own[field];
      row.push([column, namesList ? (value ? names[namesList]?.get(value) || value : '') : cellValue(field, value, names)]);
      continue;
    }
    row.push([label(field), cellValue(field, value, names)]);
  }
  row.push(...findoutColumns(storeName, record), ...skinColumns(storeName, record));
  row.push(['ID', record.id], ['Created', cellValue('createdAt', record.createdAt, names)],
    ['Updated', cellValue('updatedAt', record.updatedAt, names)]);
  return row;
}

function toChange(entry, names) {
  const [tab] = TABS[entry.store] || ['Other'];
  const change = { tab, id: entry.id, op: entry.op, year: entry.year, staleYears: entry.staleYears };
  if (entry.op === 'upsert') change.row = toRow(entry.store, entry.record, names);
  return change;
}

// Names of library items, so links show "Rice" instead of an ID.
async function loadNames() {
  const names = {};
  for (const store of new Set(Object.values(LINKS))) {
    if (!STORES[store]) continue;
    names[store] = new Map((await list(store)).map((r) => [r.id, r.name || r.title || r.id]));
  }
  // Your own food nutrients live in food settings (FOOD-1 extra).
  const { customMicros = [] } = await getSettings('food');
  names.extraNutrients = new Map(customMicros.map((c) => [c.id, `${c.name} (${c.unit})`]));
  // Medical log people and visit types live in its settings (MED-1).
  const { people = [], types = [] } = await getSettings('medical');
  names.people = new Map(people.map((x) => [x.id, x.name]));
  names.types = new Map(types.map((x) => [x.id, x.name]));
  // Split bills people live inside their group (REFINE-5); "me" is always You.
  names.splitPeople = new Map([['me', 'You']]);
  for (const g of await list('splitGroups')) for (const p of g.people || []) names.splitPeople.set(p.id, p.name);
  // Gym log workout types live in its settings (GYM-1); a session shows as "23-11-2026 Strength".
  const { types: gymTypes = [] } = await getSettings('gym');
  names.gymTypes = new Map(gymTypes.map((x) => [x.id, x.name]));
  names.gymSessionNames = new Map((await list('gymSessions'))
    .map((s) => [s.id, `${toIndianDate(s.date)} ${names.gymTypes.get(s.typeId) || ''}`.trim()]));
  // 🧴 Skincare words (SKN-1).
  names.skinSteps = new Map(SKIN_STEPS);
  names.skinWhen = new Map(SKIN_WHEN);
  names.skinRatings = new Map(SKIN_RATINGS); // SKN-3
  names.periodFlows = new Map(PERIOD_FLOWS); // PER-2
  names.periodMoods = new Map(PERIOD_MOODS);
  return names;
}

/**
 * CORE-7 "Export to Excel": every record as the same readable rows the Sheet gets, grouped by tab.
 * Returns [{ tab, rows: [[ [column, value], ... ], ...] }] in the Sheet's tab order. Empty tabs are kept.
 * PRIV-2: drawers of sections whose 📊 Excel switch is OFF are left out (their tab isn't made at all).
 */
export async function readableTabs() {
  const names = await loadNames();
  const skip = new Set((await excelOffSections()).flatMap((key) => SECTIONS[key]));
  const tabs = new Map();
  for (const [store, [tab]] of Object.entries(TABS)) {
    if (skip.has(store)) continue;
    if (!tabs.has(tab)) tabs.set(tab, []);
    for (const record of await list(store)) tabs.get(tab).push(toRow(store, record, names));
  }
  return [...tabs].map(([tab, rows]) => ({ tab, rows }));
}

// ---------- 🔒 privacy: which sections go to Google (PRIV-1) ----------

// Each section of the app and the drawers it saves. Keys match `modules` in ui.js (for the emoji and name).
// A new module adds its own line here.
export const SECTIONS = {
  water: ['water'],
  sleep: ['sleep', 'naps'],
  weight: ['weight'],
  food: ['foodLog', 'foods', 'recipes', 'suppDoses'],
  money: ['expenses', 'categories', 'splitGroups', 'splitItems', 'loans', 'incomes', 'savingsJars', 'frozenBuys'],
  tasks: ['tasks'],
  reading: ['books', 'checkins', 'reflections', 'readingSessions', 'quotes'],
  medical: ['visits', 'meds', 'medDoses'],
  gym: ['gymSessions', 'gymSets', 'gymExercises', 'gymRoutines'],
  findout: ['findoutProfile', 'findoutExpenses', 'findoutScreen', 'experiments', 'curiosity'],
  skincare: ['skinProducts', 'skinRoutines', 'skinChecks'], // SKN-1 (📸 skin photos are never synced)
  period: ['periods', 'periodDays'],                         // PER-1 (☁️ and 📊 start OFF)
  philosophy: ['thoughts'],                                  // REDESIGN: ⚫ reflections and tenets
};

// Sections whose Google Sheet switch starts OFF. PER-1: an already-saved privacy row gets 'period'
// added by storage migration 11, so the Period tracker starts OFF there too.
const SHEET_OFF_DEFAULT = ['period', 'philosophy']; // REDESIGN: ⚫ thoughts are personal too

/** Sections whose Google Sheet switch is OFF, e.g. ['medical']. Saved in the "privacy" settings row (never synced). */
export async function sheetOffSections() {
  const { sheetOff } = await getSettings('privacy', { sheetOff: SHEET_OFF_DEFAULT });
  return sheetOff.filter((key) => SECTIONS[key]);
}

// Drawers that must not go to Google right now.
async function offStores() {
  return new Set((await sheetOffSections()).flatMap((key) => SECTIONS[key]));
}

/**
 * Switch one section's Google Sheet copy on or off.
 * OFF: anything of that section still waiting is dropped (rows already in the Sheet stay).
 * ON: returns how many saved entries that section has, so Settings can offer to upload them.
 */
export async function setSectionSheet(key, on) {
  if (!SECTIONS[key]) throw new Error(`Unknown section "${key}"`);
  const off = new Set(await sheetOffSections());
  if (on) off.delete(key); else off.add(key);
  await saveSettings('privacy', { sheetOff: [...off] });
  if (!on) {
    await dropQueued(SECTIONS[key]);
    await refreshStatus();
    return 0;
  }
  let count = 0;
  for (const store of SECTIONS[key]) count += (await list(store)).length;
  return count;
}

// ---------- 📊 privacy: which sections go into "Export to Excel" (PRIV-2) ----------

// Sections whose Excel switch starts OFF (PER-1: the Period tracker; see SHEET_OFF_DEFAULT).
const EXCEL_OFF_DEFAULT = ['period', 'philosophy'];

/** Sections left out of "Export to Excel", e.g. ['medical']. Saved in the "privacy" settings row. */
export async function excelOffSections() {
  const { excelOff } = await getSettings('privacy', { excelOff: EXCEL_OFF_DEFAULT });
  return excelOff.filter((key) => SECTIONS[key]);
}

/** Switch one section's Excel export on or off. Nothing is sent anywhere; the full backup is unchanged. */
export async function setSectionExcel(key, on) {
  if (!SECTIONS[key]) throw new Error(`Unknown section "${key}"`);
  const off = new Set(await excelOffSections());
  if (on) off.delete(key); else off.add(key);
  await saveSettings('privacy', { excelOff: [...off] });
}

/** Upload every saved entry of one section (after switching it back ON). No duplicates. */
export async function uploadSection(key) {
  const count = await queueEverything(SECTIONS[key] || []);
  await syncNow();
  return count;
}

// ---------- talking to Google ----------

const LINK_PATTERN = /^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]{20,}\/exec$/;

/** Tidy a typed key: capital letters, no spaces. */
export function cleanKey(text) {
  return String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

class SyncError extends Error {
  constructor(code, detail = '') { super(code); this.code = code; this.detail = detail; }
}

async function post(cfg, body, timeoutMs = TIMEOUT_MS) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    // Sent as plain text so the browser doesn't need an extra permission check with Google.
    res = await fetch(cfg.url, {
      method: 'POST',
      body: JSON.stringify({ ...body, key: cfg.key }),
      signal: ctrl.signal,
      cache: 'no-store',
      credentials: 'omit',
    });
  } catch {
    throw new SyncError(navigator.onLine ? 'network' : 'offline');
  } finally {
    clearTimeout(timer);
  }
  let data = null;
  try { data = await res.json(); } catch { /* not JSON: wrong link or not deployed for "Anyone" */ }
  if (!data) throw new SyncError('bad_link');
  if (data.ok !== true) {
    const code = { wrong_key: 'wrong_key', bad_request: 'rejected', busy: 'busy' }[data.error] || 'google_error';
    throw new SyncError(code, String(data.detail || data.error || '').slice(0, 200));
  }
  return data;
}

// ---------- settings ----------

const CONFIG_DEFAULTS = { url: '', key: '', email: '', lastSyncAt: '' };

export async function getConfig() {
  return getSettings('sync', CONFIG_DEFAULTS);
}

const isSetUp = (cfg) => Boolean(cfg.url && cfg.key);

/**
 * Check a link and key with Google, save them on this phone, then upload everything.
 * Returns the connected email. Throws an Error with a plain-words message if it fails.
 */
export async function connect(url, key) {
  const cfg = { url: String(url || '').trim(), key: cleanKey(key) };
  if (!LINK_PATTERN.test(cfg.url)) {
    throw new Error('That link doesn\'t look right. It should start with https://script.google.com/macros/s/ and end with /exec.');
  }
  if (cfg.key.length < 20) throw new Error('That key looks too short. Type it exactly as shown in the Apps Script log.');
  if (!navigator.onLine) throw new Error('You\'re offline. Connect to the internet and try again.');
  let data;
  try {
    data = await post(cfg, { action: 'ping' });
  } catch (err) {
    throw new Error(MESSAGES[err.code]?.(0, err.detail) || 'Something went wrong. Please try again.');
  }
  await saveSettings('sync', { ...cfg, email: data.email || '', lastSyncAt: '' });
  lastError = null;
  await syncEverything();
  return data.email || '';
}

// ---------- status ----------

// Plain-words explanations for each kind of problem.
const MESSAGES = {
  not_set_up: () => 'Google Sync isn\'t connected yet. Your entries are safe on this phone. Open 🍄 Me to connect.',
  offline: (n) => `You're offline. ${n} waiting ${n === 1 ? 'entry' : 'entries'} will be sent automatically when you're back online.`,
  network: () => 'Couldn\'t reach your Google script. If your internet works, check the link in 🍄 Me → Google Sync. I\'ll keep trying.',
  bad_link: () => 'The Apps Script link isn\'t working. Check you copied the whole link, and that the script is deployed with "Who has access: Anyone".',
  wrong_key: () => 'Google says the secret key is wrong. Check the key in 🍄 Me → Google Sync.',
  rejected: (n, d) => `Google refused the entries as not valid${d ? ` (${d})` : ''}. They're safe on this phone. Ask Claude to look at it.`,
  busy: () => 'Google was busy. I\'ll try again in a moment.',
  google_error: (n, d) => `Google had a problem saving${d ? ` (${d})` : ''}. I'll try again soon.`,
};

let lastError = null;
let sending = false;
const listeners = new Set();
let current = { state: 'synced', waiting: 0, message: '' };

/** The latest status: { state: 'synced' | 'waiting' | 'sending' | 'problem', waiting, message, email, lastSyncAt }. */
export function getStatus() { return current; }

/** Call `fn(status)` whenever the status changes. Returns a function to stop. */
export function onStatus(fn) {
  listeners.add(fn);
  fn(current);
  return () => listeners.delete(fn);
}

async function refreshStatus() {
  const [waitingList, off, uploads, cfg] = await Promise.all([listOutbox(), offStores(), pendingUploads(), getConfig()]);
  const outboxCount = waitingList.filter((e) => !off.has(e.store)).length; // PRIV-1: OFF sections never wait
  const waiting = outboxCount + uploads.length;
  let state;
  let message;
  if (!isSetUp(cfg)) { state = 'problem'; message = MESSAGES.not_set_up(); }
  else if (lastError) { state = 'problem'; message = MESSAGES[lastError.code](waiting, lastError.detail); }
  else if (sending && waiting) { state = 'sending'; message = `Sending ${waiting} ${waiting === 1 ? 'entry' : 'entries'} to Google…`; }
  else if (waiting && !navigator.onLine) { state = 'waiting'; message = MESSAGES.offline(waiting); }
  else if (waiting) { state = 'waiting'; message = `${waiting} ${waiting === 1 ? 'entry is' : 'entries are'} waiting to be sent to Google.`; }
  else { state = 'synced'; message = 'Everything is saved in your Google Sheet.'; }
  current = { state, waiting, message, email: cfg.email, lastSyncAt: cfg.lastSyncAt, setUp: isSetUp(cfg) };
  for (const fn of listeners) fn(current);
}

// ---------- attachments (MED-3) ----------

// Visit attachments not yet in Drive: [{ visitId, fileId, file }]. Skips files Google refused.
async function pendingUploads() {
  if ((await offStores()).has('visits')) return []; // PRIV-1: Medical log is not sent to Google
  const files = new Map((await listFiles()).map((f) => [f.id, f]));
  const pending = [];
  for (const visit of await list('visits')) {
    for (const att of visit.attachments || []) {
      const file = files.get(att.id);
      if (!att.url && file && !file.failed) pending.push({ visitId: visit.id, fileId: att.id, file });
    }
  }
  return pending;
}

function toBase64(buffer) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([buffer]));
  });
}

// Uploads each waiting photo/PDF to Drive "LifeTracker/Reports", then saves its link on the visit
// (which queues the visit again, so the Sheet gets the link). A file is uploaded only once.
async function uploadFiles(cfg) {
  const links = new Map(); // visitId -> Map(fileId -> url)
  for (const { visitId, fileId, file } of await pendingUploads()) {
    let { url } = file;
    if (!url) {
      const full = await getFile(fileId);
      if (!full) continue;
      try {
        const data = await post(cfg, {
          action: 'upload', name: full.name, mimeType: full.type, data: await toBase64(full.data),
        }, UPLOAD_TIMEOUT_MS);
        url = String(data.url || '');
      } catch (err) {
        // Google refused this one file: mark it so it doesn't block everything else.
        if (err.code === 'rejected') { await updateFile(fileId, { failed: true }); continue; }
        throw err;
      }
      if (!url) continue;
      await updateFile(fileId, { url });
    }
    if (!links.has(visitId)) links.set(visitId, new Map());
    links.get(visitId).set(fileId, url);
  }
  for (const [visitId, urls] of links) {
    const visit = await get('visits', visitId); // fresh copy, in case it was edited meanwhile
    if (!visit?.attachments) continue;
    await update('visits', visitId, {
      attachments: visit.attachments.map((a) => (urls.has(a.id) && !a.url ? { ...a, url: urls.get(a.id) } : a)),
    });
  }
}

// ---------- sending ----------

let again = false;
let retryTimer = null;
let retryCount = 0;

async function sendAll() {
  const cfg = await getConfig();
  if (!isSetUp(cfg) || !navigator.onLine) return;
  await uploadFiles(cfg);
  const off = await offStores();
  for (let round = 0; round < 1000; round++) {
    let batch = await listOutbox(BATCH);
    if (!batch.length) break;
    // PRIV-1: changes from sections switched OFF are dropped, never sent.
    const skipped = batch.filter((e) => off.has(e.store));
    if (skipped.length) {
      await clearSent(skipped);
      batch = batch.filter((e) => !off.has(e.store));
      if (!batch.length) continue;
    }
    const names = await loadNames();
    const data = await post(cfg, { action: 'sync', changes: batch.map((e) => toChange(e, names)) });
    await clearSent(batch);
    await saveSettings('sync', { lastSyncAt: new Date().toISOString(), email: data.email || cfg.email });
  }
}

/** Send everything waiting now. Safe to call any time; only one send runs at once. */
export async function syncNow() {
  if (sending) { again = true; return; }
  sending = true;
  clearTimeout(retryTimer);
  await refreshStatus();
  try {
    do { again = false; await sendAll(); } while (again);
    lastError = null;
    retryCount = 0;
  } catch (err) {
    lastError = err instanceof SyncError ? err : new SyncError('google_error', err?.message);
    if (lastError.code === 'offline') lastError = null; // not a problem: it'll send when back online
    else scheduleRetry();
  } finally {
    sending = false;
    await refreshStatus();
  }
}

function scheduleRetry() {
  clearTimeout(retryTimer);
  const delay = RETRY_DELAYS[Math.min(retryCount, RETRY_DELAYS.length - 1)];
  retryCount += 1;
  retryTimer = setTimeout(syncNow, delay);
}

/** "Sync everything now": put every entry back in the outbox and send it all. No duplicates. */
export async function syncEverything() {
  const off = await offStores(); // PRIV-1: sections switched OFF are skipped
  const count = await queueEverything(Object.keys(STORES).filter((s) => !off.has(s)));
  await syncNow();
  return count;
}

let started = false;
let debounce = null;

/** Start syncing in the background while the app is open. Called once by index.html. */
export function startSync() {
  if (started) return;
  started = true;
  // A change was saved: show the new count now, send shortly after (so quick taps go together).
  window.addEventListener('lifetracker:outbox', () => {
    if (!sending) refreshStatus();
    clearTimeout(debounce);
    debounce = setTimeout(syncNow, 1500);
  });
  window.addEventListener('online', () => { retryCount = 0; syncNow(); });
  window.addEventListener('offline', refreshStatus);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow();
  });
  // PRIV-1: clear out anything waiting from sections switched OFF, so it never counts as "waiting".
  offStores().then((off) => dropQueued([...off])).finally(syncNow);
}
