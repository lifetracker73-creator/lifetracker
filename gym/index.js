// 🏋️ gym (Gym log) module screens.
// GYM-1: workout types (defaults + my own, kept in the "gym" settings like Medical log's types),
//        add / edit / delete a workout session (Undo), sessions list newest first.
// GYM-2: exercises inside a session ("#/gym/session/<id>"): exercise library with name suggestions,
//        strength (sets, reps, kg) or cardio (min, km), add / edit / delete / reorder.
// GYM-3: "Last time" hint while adding an exercise.
// GYM-4: personal record 🏆 (heaviest kg / longest km), worked out on screen, shown on save and in lists.
// GYM-5: routines: save a session as a routine, edit / delete, start a new session from one in one tap.
// GYM-6: insights: workouts per week (last 12 weeks), gym streak vs weekly goal, most-trained exercises.
// Everything calculated (records, streaks, counts) is worked out on screen, never stored.
import { card, button, input, list, listItem, emptyState, toast, progressBar, el } from '../core/ui.js';
import { list as listAll, add, update, remove, restore, getSettings, saveSettings } from '../core/storage.js';
import { today, formatDate, addDays, weekStart, daysBetween } from '../core/dates.js';
import { formatNumber } from '../core/format.js';
import { barChart } from '../core/charts.js';
import { navigate } from '../core/router.js';
import { celebrate } from '../core/buddy.js';
import { EXERCISES, MUSCLES, EQUIPMENT, TYPES, ROUTINES, READY_RANGES } from './library.js';

const DEFAULT_TYPES = ['Strength', 'Cardio', 'Yoga', 'Sports', 'Other'];
const DEFAULT_GOAL = 3;
const MAX_NAME = 40;
const MAX_NOTE = 500;
const WEEKS_SHOWN = 12;
// My week (GYM-11): the keys saved in `weekPlan`, Monday first.
const WEEK_DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'],
  ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const dayKeyOf = (ymd) => WEEK_DAYS[daysBetween(weekStart(ymd), ymd)][0];

// Random id for a workout type. crypto.randomUUID only works on https/localhost.
function newId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const tidy = (text) => String(text || '').trim().replace(/\s+/g, ' ');
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const shortDate = (d) => formatDate(d).split(' ').slice(0, 2).join(' '); // "21 Nov"
const kgText = (kg) => `${formatNumber(kg, 1)} kg`;
const kmText = (km) => `${formatNumber(km, 2)} km`;

// ---------- loading ----------

// Gym settings, saving the starter workout types the first time.
async function loadSettings() {
  const s = await getSettings('gym', { types: [], typesSeeded: false, weeklyGoal: DEFAULT_GOAL, weekPlan: {} });
  if (!s.weekPlan || typeof s.weekPlan !== 'object') s.weekPlan = {};
  if (!s.typesSeeded) {
    s.types = s.types.length ? s.types : DEFAULT_TYPES.map((name) => ({ id: newId(), name }));
    s.typesSeeded = true;
    await saveSettings('gym', { types: s.types, typesSeeded: true });
  }
  // 0 means "no weekly goal".
  if (!(Number.isInteger(s.weeklyGoal) && s.weeklyGoal >= 0)) s.weeklyGoal = DEFAULT_GOAL;
  return s;
}

async function loadAll() {
  const [settings, sessions, sets, exercises, routines] = await Promise.all([
    loadSettings(), listAll('gymSessions'), listAll('gymSets'), listAll('gymExercises'), listAll('gymRoutines'),
  ]);
  return makeData({ settings, sessions, sets, exercises, routines });
}

function makeData(d) {
  d.sessionById = new Map(d.sessions.map((s) => [s.id, s]));
  d.exerciseById = new Map(d.exercises.map((x) => [x.id, x]));
  d.typeName = (id) => d.settings.types.find((t) => t.id === id)?.name ?? 'Workout';
  d.exerciseName = (id) => d.exerciseById.get(id)?.name ?? 'Deleted exercise';
  d.kindOf = (exerciseId) => d.exerciseById.get(exerciseId)?.kind ?? 'strength';
  d.setsOf = (sessionId) => d.sets.filter((s) => s.sessionId === sessionId)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt));
  d.records = recordIds(d);
  return d;
}

// Newest first (date, then the latest added).
const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

// ---------- records (GYM-4) and "last time" (GYM-3) ----------

// What a record is measured by: heaviest kg for strength, longest km for cardio.
function bestValue(set, kind) {
  const v = kind === 'cardio' ? set.distanceKm : set.weightKg;
  return typeof v === 'number' && v > 0 ? v : null;
}

// Ids of the entries that beat every earlier entry of the same exercise (the very first one doesn't count).
function recordIds(d) {
  const when = (s) => {
    const session = d.sessionById.get(s.sessionId);
    return [session.date, session.createdAt, String(s.order ?? 0).padStart(6, '0'), s.createdAt];
  };
  const ordered = d.sets.filter((s) => d.sessionById.has(s.sessionId))
    .map((s) => ({ s, key: when(s) }))
    .sort((a, b) => {
      for (let i = 0; i < 4; i++) { const c = a.key[i].localeCompare(b.key[i]); if (c) return c; }
      return 0;
    });
  const best = new Map();
  const ids = new Set();
  for (const { s } of ordered) {
    const v = bestValue(s, d.kindOf(s.exerciseId));
    if (v === null) continue;
    const before = best.get(s.exerciseId);
    if (before !== undefined && v > before) ids.add(s.id);
    if (before === undefined || v > before) best.set(s.exerciseId, v);
  }
  return ids;
}

/** "3 × 10 @ 40 kg", "3 × 12 · bodyweight", "25 min, 4.2 km". */
function setText(s, kind) {
  if (kind === 'cardio') {
    return [s.durationMin ? `${formatNumber(s.durationMin)} min` : '', s.distanceKm ? kmText(s.distanceKm) : '']
      .filter(Boolean).join(', ') || 'Cardio';
  }
  return `${s.sets ?? '?'} × ${s.reps ?? '?'}${s.weightKg ? ` @ ${kgText(s.weightKg)}` : ' · bodyweight'}`;
}

// The most recent earlier session (before `session`) where this exercise was done.
function lastTime(d, exerciseId, session) {
  const earlier = (x) => x.date < session.date || (x.date === session.date && x.createdAt < session.createdAt);
  const past = d.sessions.filter((x) => x.id !== session.id && earlier(x)).sort(newestFirst);
  for (const x of past) {
    const done = d.setsOf(x.id).filter((s) => s.exerciseId === exerciseId);
    if (done.length) return { session: x, sets: done };
  }
  return null;
}

// ---------- weeks and streak (GYM-6) ----------

function workoutsPerWeek(sessions) {
  const counts = new Map();
  for (const s of sessions) {
    const w = weekStart(s.date);
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return counts;
}

// Weeks in a row that reached the goal. This week counts once it's reached; until then the streak
// is counted from last week, so it isn't lost before the week is over.
function gymStreak(sessions, goal, day = today()) {
  if (!(goal > 0)) return 0; // no weekly goal, so no streak
  const counts = workoutsPerWeek(sessions);
  let w = weekStart(day);
  if ((counts.get(w) || 0) < goal) w = addDays(w, -7);
  let streak = 0;
  while ((counts.get(w) || 0) >= goal) { streak += 1; w = addDays(w, -7); }
  return streak;
}

// ---------- number boxes ----------

// Reads a number box. Gives back { value } (null when blank and optional) or { error }.
function readNumber(field, { min, max, decimals = 0, optional = false, example }) {
  const text = String(field.input.value).trim().replace(/,/g, '');
  if (text === '') return optional ? { value: null } : { error: `Please type a number, e.g. ${example}` };
  const v = Number(text);
  if (!Number.isFinite(v)) return { error: `Please type a number, e.g. ${example}` };
  const factor = 10 ** decimals;
  const value = Math.round(v * factor) / factor;
  if (value < min) return { error: `Please type at least ${min}${optional ? ', or leave it empty' : ''}` };
  if (value > max) return { error: `That's a lot! Please type ${max} or less` };
  return { value };
}

function numberBox(label, value, { decimal = false, placeholder, hint } = {}) {
  const f = input({
    label, type: 'text', inputmode: decimal ? 'decimal' : 'numeric',
    value: value == null ? '' : String(value), placeholder, hint,
  });
  f.input.addEventListener('input', () => f.setError(''));
  return f;
}

// Pill buttons to pick one choice. Returns the group with .value / .set(value) / .setDisabled(bool).
function choicePills(options, value, onChange, ariaLabel) {
  let current = value;
  const group = el('div', { className: 'btn-row', role: 'group', 'aria-label': ariaLabel });
  const buttons = options.map(([v, label]) => {
    const b = button({ label, variant: 'secondary', onClick: () => { group.set(v); onChange?.(v); } });
    b.dataset.value = v;
    return b;
  });
  group.append(...buttons);
  group.set = (v) => {
    current = v;
    for (const b of buttons) {
      const on = b.dataset.value === v;
      b.classList.toggle('btn--primary', on);
      b.classList.toggle('btn--secondary', !on);
      b.setAttribute('aria-pressed', String(on));
    }
  };
  group.setDisabled = (off) => { for (const b of buttons) b.disabled = off; };
  Object.defineProperty(group, 'value', { get: () => current });
  group.set(value);
  return group;
}

// ---------- session details form (GYM-1) ----------

function sessionFields(d, values = {}) {
  const date = input({ label: 'Date', type: 'date', value: values.date ?? today(), max: today() });
  const type = input({
    label: 'Type of workout', type: 'select',
    options: d.settings.types.map((t) => ({ value: t.id, label: t.name })),
    value: values.typeId ?? d.settings.types[0]?.id ?? '',
  });
  const duration = numberBox('Duration (min, optional)', values.durationMin, { placeholder: 'e.g. 45' });
  const note = input({ label: 'Note (optional)', type: 'textarea', value: values.note ?? '', placeholder: 'How it felt, where you trained…' });
  date.input.addEventListener('input', () => date.setError(''));
  return {
    date,
    elements: [el('div', { className: 'field-row' }, [date, duration]), type, note],
    read() {
      const dv = date.input.value;
      const dateError = !/^\d{4}-\d{2}-\d{2}$/.test(dv) ? 'Please pick a date.' : dv > today() ? "The date can't be in the future." : '';
      date.setError(dateError);
      const dur = readNumber(duration, { min: 1, max: 600, optional: true, example: 45 });
      duration.setError(dur.error || '');
      const typeError = type.input.value ? '' : 'Add a workout type first (see below).';
      type.setError(typeError);
      const noteText = note.input.value.trim();
      const noteError = noteText.length > MAX_NOTE ? `Keep the note to ${MAX_NOTE} letters or fewer.` : '';
      note.setError(noteError);
      if (dateError || dur.error || typeError || noteError) return null;
      return { date: dv, typeId: type.input.value, durationMin: dur.value, note: noteText };
    },
  };
}

// Deletes a session and its exercises, with Undo bringing both back.
async function deleteSession(d, session, after) {
  const sets = d.setsOf(session.id);
  const removed = await remove('gymSessions', session.id);
  for (const s of sets) await remove('gymSets', s.id);
  await after();
  if (!removed) return;
  toast({
    message: `Deleted ${d.typeName(removed.typeId)} · ${formatDate(removed.date)}`,
    actionLabel: 'Undo',
    onAction: async () => {
      await restore('gymSessions', removed);
      for (const s of sets) await restore('gymSets', s);
      await after(true);
    },
  });
}

// Starts a new session today from a routine, with all its exercises filled in (GYM-5).
async function startRoutine(d, routine) {
  const typeId = d.settings.types.some((t) => t.id === routine.typeId) ? routine.typeId : d.settings.types[0]?.id;
  const session = await add('gymSessions', { date: today(), typeId, durationMin: null, note: '' });
  let order = 1;
  for (const item of routine.items || []) {
    if (!d.exerciseById.has(item.exerciseId)) continue;
    const kind = d.kindOf(item.exerciseId);
    const values = kind === 'cardio'
      ? { durationMin: item.durationMin ?? null, distanceKm: item.distanceKm ?? null }
      : { sets: item.sets ?? null, reps: item.reps ?? null, weightKg: item.weightKg ?? null };
    await add('gymSets', { sessionId: session.id, exerciseId: item.exerciseId, order: order++, ...values });
  }
  toast({ message: `Started “${routine.name}” 💪 Change any numbers you need.` });
  navigate(`gym/session/${session.id}`);
}

// ---------- editable name lists (workout types, exercise library) ----------

function nameList({ items, singular, emoji, example, usedText, canAdd, onSave, onRemoveCheck, describe }) {
  const box = el('div', { className: 'stack' });
  let editingId = null;
  let current = items();

  function readName(field, ownId) {
    const text = tidy(field.input.value);
    let error = '';
    if (!text) error = `Type a name, e.g. ${example}`;
    else if (text.length > MAX_NAME) error = `Keep the name to ${MAX_NAME} letters or fewer.`;
    else if (current.some((x) => x.id !== ownId && x.name.toLowerCase() === text.toLowerCase())) {
      error = `You already have a ${singular} with this name.`;
    }
    field.setError(error);
    return error ? null : text;
  }

  let addForm = null;
  if (canAdd) {
    const addField = input({ label: `New ${singular}`, type: 'text', placeholder: `e.g. ${example}` });
    addField.input.addEventListener('input', () => addField.setError(''));
    addForm = el('form', { className: 'stack', novalidate: true }, [
      addField,
      button({ label: `Add ${singular}`, icon: 'plus', variant: 'primary', type: 'submit', block: true }),
    ]);
    addForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = readName(addField);
      if (!name) return;
      await onSave({ op: 'add', name });
      addField.input.value = '';
      toast({ message: `Added ${name} ✨` });
    });
  }

  function editRow(item) {
    const field = input({ label: 'Name', type: 'text', value: item.name });
    field.input.addEventListener('input', () => field.setError(''));
    const form = el('form', { className: 'stack', novalidate: true }, [
      field,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { editingId = null; draw(); } }),
        button({ label: 'Save', variant: 'primary', type: 'submit' }),
      ]),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = readName(field, item.id);
      if (!name) return;
      editingId = null;
      await onSave({ op: 'rename', item, name });
    });
    queueMicrotask(() => field.input.focus());
    return el('li', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [form])]);
  }

  async function removeItem(item) {
    const problem = onRemoveCheck(item);
    if (problem) { toast({ message: problem }); return; }
    if (editingId === item.id) editingId = null;
    await onSave({ op: 'remove', item });
  }

  function draw() {
    current = items();
    box.replaceChildren(current.length
      ? list(current.map((item) => {
        if (item.id === editingId) return editRow(item);
        const open = () => { editingId = item.id; draw(); };
        return listItem({
          title: item.name,
          subtitle: describe(item),
          onClick: open,
          actions: [
            button({ icon: 'edit', variant: 'ghost', ariaLabel: `Rename ${item.name}`, onClick: open }),
            button({ icon: 'trash', variant: 'ghost', ariaLabel: `Remove ${item.name}`, onClick: () => removeItem(item) }),
          ],
        });
      }))
      : emptyState({ emoji, title: `No ${singular}s yet`, text: usedText }));
  }
  draw();
  const wrapper = el('div', { className: 'stack' }, [addForm, box]);
  wrapper.draw = draw;
  return wrapper;
}

// ---------- exercise library: built-in and mine together (GYM-8) ----------

const BUILTIN_BY_ID = new Map(EXERCISES.map((x) => [x.id, x]));
const BUILTIN_BY_NAME = new Map(EXERCISES.map((x) => [x.name.toLowerCase(), x]));
const labelOf = (pairs, v) => pairs.find(([k]) => k === v)?.[1] ?? '';
const LIBRARY_PAGE = 25;

// Yoga, sport and cardio are logged with minutes; strength with sets / reps / kg (GYM-9).
const builtinKind = (b) => (b.type === 'strength' ? 'strength' : 'cardio');

// My exercise for a built-in one: the linked copy, else mine with the same name (linked now),
// else a new linked copy. `own` is my exercise list; a new copy is added to it.
async function myCopyOf(own, builtin) {
  const linked = own.find((x) => x.builtinId === builtin.id);
  if (linked) return linked;
  const same = own.find((x) => x.name.toLowerCase() === builtin.name.toLowerCase());
  if (same) {
    await update('gymExercises', same.id, { builtinId: builtin.id });
    same.builtinId = builtin.id;
    return same;
  }
  const copy = await add('gymExercises', {
    name: builtin.name, kind: builtinKind(builtin), builtinId: builtin.id,
    muscle: builtin.muscle, equipment: builtin.equipment,
  });
  own.push(copy);
  return copy;
}

// A ready-made routine as my own routine: { name, typeId, items } with linked exercise copies (GYM-10).
async function myRoutineFrom(d, ready) {
  const type = d.settings.types.find((t) => t.name.toLowerCase() === ready.type.toLowerCase()) || d.settings.types[0];
  const own = [...d.exercises];
  const items = [];
  for (const [builtinId, a, b] of ready.items) {
    const builtin = BUILTIN_BY_ID.get(builtinId);
    if (!builtin) continue;
    const mine = await myCopyOf(own, builtin);
    items.push(b === undefined
      ? { exerciseId: mine.id, sets: null, reps: null, weightKg: null, durationMin: a, distanceKm: null }
      : {
        exerciseId: mine.id, sets: a, reps: b, weightKg: null, durationMin: null, distanceKm: null,
        repsMin: READY_RANGES[b]?.[0] ?? null, repsMax: READY_RANGES[b]?.[1] ?? null,
      });
  }
  return { name: ready.name, typeId: type?.id, items };
}

// One row per exercise. A built-in one is hidden when I already have it (linked or same name).
function libraryEntries(own) {
  const linked = new Set(own.map((x) => x.builtinId).filter(Boolean));
  const names = new Set(own.map((x) => x.name.toLowerCase()));
  const rows = own.map((x) => {
    const b = BUILTIN_BY_ID.get(x.builtinId) || BUILTIN_BY_NAME.get(x.name.toLowerCase());
    return {
      mine: true, item: x, name: x.name,
      muscle: x.muscle || b?.muscle || '', equipment: x.equipment || b?.equipment || '',
      type: b?.type || (x.kind === 'cardio' ? 'cardio' : 'strength'),
    };
  });
  for (const b of EXERCISES) {
    if (linked.has(b.id) || names.has(b.name.toLowerCase())) continue;
    rows.push({ mine: false, item: b, name: b.name, muscle: b.muscle, equipment: b.equipment, type: b.type });
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}
const entryDetails = (r) => [labelOf(MUSCLES, r.muscle), labelOf(EQUIPMENT, r.equipment), labelOf(TYPES, r.type)]
  .filter(Boolean).join(' · ');
function entryMatches(r, filters) {
  if (filters.show === 'mine' && !r.mine) return false;
  if (filters.show === 'builtin' && r.mine) return false;
  if (filters.muscle && r.muscle !== filters.muscle) return false;
  if (filters.equipment && r.equipment !== filters.equipment) return false;
  if (filters.type && r.type !== filters.type) return false;
  const words = tidy(filters.search).toLowerCase();
  if (!words) return true;
  const text = `${r.name} ${entryDetails(r)}`.toLowerCase();
  return words.split(' ').every((w) => text.includes(w));
}

// Muscle / Equipment / Type dropdowns that update `filters` and call `onChange`.
function filterSelects(filters, onChange) {
  const one = (label, key, pairs, allLabel) => {
    const f = input({
      label, type: 'select', value: filters[key] || '',
      options: [{ value: '', label: allLabel }, ...pairs.map(([value, text]) => ({ value, label: text }))],
    });
    f.input.addEventListener('change', () => { filters[key] = f.input.value; onChange(); });
    return f;
  };
  return [
    one('Muscle', 'muscle', MUSCLES, 'All muscles'),
    one('Equipment', 'equipment', EQUIPMENT, 'All equipment'),
    one('Type', 'type', TYPES, 'All types'),
  ];
}

function exerciseLibrary({ mine, useCount, onRemoveCheck, onSave }) {
  const filters = { search: '', show: 'all', muscle: '', equipment: '', type: '' };
  let editingId = null;
  let limit = LIBRARY_PAGE;
  const box = el('div', { className: 'stack' });
  const countNote = el('p', { className: 'progress-note' });
  const refresh = () => { limit = LIBRARY_PAGE; draw(); };

  const search = input({ label: 'Search exercises', type: 'search', placeholder: 'e.g. squat, chest, yoga' });
  search.input.addEventListener('input', () => { filters.search = search.input.value; refresh(); });
  const show = choicePills([['all', 'All'], ['mine', 'Mine'], ['builtin', 'Built-in']], 'all',
    (v) => { filters.show = v; refresh(); }, 'Show which exercises');
  const selects = filterSelects(filters, refresh);
  function clearFilters() {
    Object.assign(filters, { search: '', show: 'all', muscle: '', equipment: '', type: '' });
    search.input.value = '';
    show.set('all');
    for (const s of selects) s.input.value = '';
    refresh();
  }

  const entries = () => libraryEntries(mine());
  const details = entryDetails;
  const matches = (r) => entryMatches(r, filters);

  function readName(field, ownId) {
    const text = tidy(field.input.value);
    let error = '';
    if (!text) error = 'Type a name, e.g. Squat';
    else if (text.length > MAX_NAME) error = `Keep the name to ${MAX_NAME} letters or fewer.`;
    else if (mine().some((x) => x.id !== ownId && x.name.toLowerCase() === text.toLowerCase())) {
      error = 'You already have an exercise with this name.';
    }
    field.setError(error);
    return error ? null : text;
  }

  // Edit one of my exercises: name, plus optional muscle and equipment.
  function editRow(r) {
    const item = r.item;
    const field = input({ label: 'Name', type: 'text', value: item.name });
    field.input.addEventListener('input', () => field.setError(''));
    const notSet = { value: '', label: 'Not set' };
    const muscle = input({
      label: 'Muscle (optional)', type: 'select', value: item.muscle || '',
      options: [notSet, ...MUSCLES.map(([value, label]) => ({ value, label }))],
    });
    const equipment = input({
      label: 'Equipment (optional)', type: 'select', value: item.equipment || '',
      options: [notSet, ...EQUIPMENT.map(([value, label]) => ({ value, label }))],
    });
    const form = el('form', { className: 'stack', novalidate: true }, [
      field,
      el('div', { className: 'field-grid' }, [muscle, equipment]),
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { editingId = null; draw(); } }),
        button({ label: 'Save', variant: 'primary', type: 'submit' }),
      ]),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = readName(field, item.id);
      if (!name) return;
      editingId = null;
      await onSave({
        op: 'rename', item, name, muscle: muscle.input.value || null, equipment: equipment.input.value || null,
      });
    });
    queueMicrotask(() => field.input.focus());
    return el('li', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [form])]);
  }

  async function removeItem(item) {
    const problem = onRemoveCheck(item);
    if (problem) { toast({ message: problem }); return; }
    if (editingId === item.id) editingId = null;
    await onSave({ op: 'remove', item });
  }

  function row(r) {
    if (!r.mine) return listItem({ title: r.name, subtitle: details(r), meta: 'Built-in' });
    if (r.item.id === editingId) return editRow(r);
    const open = () => { editingId = r.item.id; draw(); };
    const n = useCount(r.item.id);
    return listItem({
      title: r.name,
      subtitle: [details(r), n ? `done ${plural(n, 'time')}` : 'not done yet'].filter(Boolean).join(' · '),
      meta: 'Mine',
      onClick: open,
      actions: [
        button({ icon: 'edit', variant: 'ghost', ariaLabel: `Edit ${r.name}`, onClick: open }),
        button({ icon: 'trash', variant: 'ghost', ariaLabel: `Remove ${r.name}`, onClick: () => removeItem(r.item) }),
      ],
    });
  }

  function draw() {
    const all = entries();
    const shown = all.filter(matches);
    const filtering = filters.show !== 'all' || filters.muscle || filters.equipment || filters.type || tidy(filters.search);
    const mineCount = all.filter((r) => r.mine).length;
    countNote.textContent = filtering
      ? `Showing ${shown.length} of ${plural(all.length, 'exercise')}`
      : `${plural(all.length, 'exercise')} · ${mineCount} of yours`;
    if (!shown.length) {
      box.replaceChildren(filters.show === 'mine' && !mineCount
        ? emptyState({ emoji: '📖', title: 'No exercises of your own yet', text: 'Exercises you log are saved here, so their names are suggested next time.' })
        : emptyState({
          emoji: '🔍', title: 'No exercises match', text: 'Try other filters or search words.',
          action: button({ label: 'Clear filters', variant: 'secondary', onClick: clearFilters }),
        }));
      return;
    }
    // Keep the open edit box visible even past the first page.
    const page = shown.slice(0, limit);
    const editing = shown.find((r) => r.mine && r.item.id === editingId);
    if (editing && !page.includes(editing)) page.push(editing);
    const more = shown.length - page.length;
    box.replaceChildren(list(page.map(row)));
    if (more > 0) {
      box.append(button({
        label: `Show ${Math.min(more, LIBRARY_PAGE)} more`, variant: 'secondary', block: true,
        onClick: () => { limit += LIBRARY_PAGE; draw(); },
      }));
    }
  }

  draw();
  const wrapper = el('div', { className: 'stack' }, [
    search,
    show,
    el('div', { className: 'field-grid' }, selects),
    countNote,
    box,
  ]);
  wrapper.draw = draw;
  return wrapper;
}

// "📖 Browse exercises" panel in the add-exercise form (GYM-9). It lists built-in and my own exercises
// that match the words typed in the name box plus the dropdowns; tapping one fills in its name.
// `label` and `searchBox` (a search field shown at the top of the panel) are for Quick add (GYM-13).
function exercisePicker({ mine, getText, onPick, label = '📖 Browse exercises', searchBox = null }) {
  const filters = { search: '', show: 'all', muscle: '', equipment: '', type: '' };
  let limit = LIBRARY_PAGE;
  const listBox = el('div', { className: 'stack' });
  const note = el('p', { className: 'progress-note' });
  const refresh = () => { limit = LIBRARY_PAGE; draw(); };
  const panel = el('div', { className: 'stack' }, [
    searchBox || el('p', { className: 'progress-note', text: 'Type in the Exercise box above to search, or use the filters.' }),
    el('div', { className: 'field-grid' }, filterSelects(filters, refresh)),
    note,
    listBox,
  ]);
  panel.hidden = true;
  const toggle = button({ label: `${label} ▾`, variant: 'secondary', block: true, onClick: () => open(panel.hidden) });
  const toggleLabel = toggle.querySelector('span') || toggle;
  toggle.setAttribute('aria-expanded', 'false');

  function open(on) {
    panel.hidden = !on;
    toggle.setAttribute('aria-expanded', String(on));
    toggleLabel.textContent = `${label} ${on ? '▴' : '▾'}`;
    if (on) refresh();
  }

  function draw() {
    if (panel.hidden) return;
    filters.search = getText();
    const shown = libraryEntries(mine()).filter((r) => entryMatches(r, filters));
    note.textContent = plural(shown.length, 'exercise');
    if (!shown.length) {
      listBox.replaceChildren(emptyState({
        emoji: '🔍', title: 'No exercises match',
        text: 'Try other words or filters, or keep your own name: it will be saved to your library.',
      }));
      return;
    }
    listBox.replaceChildren(list(shown.slice(0, limit).map((r) => listItem({
      title: r.name,
      subtitle: entryDetails(r),
      meta: r.mine ? 'Mine' : 'Built-in',
      onClick: () => { open(false); onPick(r.name); },
    }))));
    const more = shown.length - limit;
    if (more > 0) {
      listBox.append(button({
        label: `Show ${Math.min(more, LIBRARY_PAGE)} more`, variant: 'secondary', block: true,
        onClick: () => { limit += LIBRARY_PAGE; draw(); },
      }));
    }
  }

  return { toggle, panel, draw };
}

// ---------- main screen: Log / Routines / Insights ----------

export async function render(root, { path = [] } = {}) {
  if (path[0] === 'session' && path[1]) return sessionScreen(root, path[1]);
  return mainScreen(root);
}

async function mainScreen(root) {
  let d = await loadAll();

  async function reload() {
    d = await loadAll();
    drawLog();
    drawRoutines();
    drawToday();
    if (!insightsView.hidden) drawInsights();
  }

  // ---- ☀️ Today and 🗓️ My week (GYM-11) ----
  const todayView = el('div', { className: 'stack' });
  let editingWeek = false;
  let weekBusy = false;
  const plannedRoutine = (dayKey) => d.routines.find((r) => r.id === d.settings.weekPlan?.[dayKey]) || null;

  function weekEditor() {
    const mine = [...d.routines].sort((a, b) => a.name.localeCompare(b.name));
    const todayKey = dayKeyOf(today());
    const selects = WEEK_DAYS.map(([key, dayName]) => {
      const current = plannedRoutine(key)?.id ?? '';
      const f = input({
        label: key === todayKey ? `${dayName} (today)` : dayName, type: 'select', value: current,
        options: [
          { value: '', label: '😌 Rest' },
          ...mine.map((r) => ({ value: r.id, label: `📝 ${r.name}` })),
          ...ROUTINES.filter((ready) => !mine.some((r) => r.name.toLowerCase() === ready.name.toLowerCase()))
            .map((ready) => ({ value: `ready:${ready.id}`, label: `✨ ${ready.name}` })),
        ],
      });
      f.input.value = current;
      return [key, f];
    });
    const form = el('form', { className: 'stack', novalidate: true }, [
      el('p', { className: 'progress-note', text: 'Pick a routine or Rest for each day. ✨ Ready-made ones are saved to your routines when you pick them.' }),
      el('div', { className: 'field-grid' }, selects.map(([, f]) => f)),
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { editingWeek = false; drawToday(); } }),
        button({ label: 'Save my week', variant: 'primary', type: 'submit' }),
      ]),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (weekBusy) return;
      weekBusy = true;
      try {
        const plan = {};
        const madeNow = new Map(); // the same ready-made routine on two days is saved once
        for (const [key, f] of selects) {
          let value = f.input.value;
          if (value.startsWith('ready:')) {
            const ready = ROUTINES.find((r) => `ready:${r.id}` === value);
            if (!madeNow.has(ready.id)) {
              madeNow.set(ready.id, (await add('gymRoutines', await myRoutineFrom(d, ready))).id);
              d = await loadAll();
            }
            value = madeNow.get(ready.id);
          }
          plan[key] = value;
        }
        await saveSettings('gym', { weekPlan: plan });
        editingWeek = false;
        await reload();
        toast({ message: 'Your week is saved ✨' });
      } finally { weekBusy = false; }
    });
    return card({ title: '🗓️ My week', module: 'gym', children: [form] });
  }

  // ---- Today's plan checklist (GYM-12) ----
  const drafts = new Map(); // exerciseId -> numbers changed before ticking (not saved until ticked)
  const madeHere = new Set(); // today's workouts this screen created, removed again if they end up empty
  let openEditor = null; // `${exerciseId}:count` (sets / reps / minutes) or `${exerciseId}:value` (kg / km)
  let todayBusy = false;
  const STRENGTH_KEYS = ['sets', 'reps', 'weightKg'];
  const CARDIO_KEYS = ['durationMin', 'distanceKm'];
  const keysOf = (kind) => (kind === 'cardio' ? CARDIO_KEYS : STRENGTH_KEYS);
  const pickKeys = (obj, kind) => Object.fromEntries(keysOf(kind).map((k) => [k, obj?.[k] ?? null]));

  const todaySessions = () => d.sessions.filter((s) => s.date === today());
  const todaySets = () => todaySessions().flatMap((s) => d.setsOf(s.id));
  const savedToday = (exerciseId) => todaySets().find((s) => s.exerciseId === exerciseId) || null;
  const beforeToday = { id: null, date: today(), createdAt: '' };

  // ---- Weight going up (GYM-14) ----
  const kept = new Set(); // rows where I tapped "keep" on a "Ready to go up" suggestion
  const STEP_KG = { barbell: 2.5, dumbbell: 1, machine: 5 };
  const tenth = (v) => Math.round(v * 10) / 10;
  function equipmentOf(exerciseId) {
    const ex = d.exerciseById.get(exerciseId);
    return ex?.equipment || BUILTIN_BY_ID.get(ex?.builtinId)?.equipment || '';
  }
  const stepKg = (exerciseId) => STEP_KG[equipmentOf(exerciseId)] ?? 2.5;

  // Last time every planned set reached the top of the rep range, with a weight: one step heavier,
  // at the bottom of the range.
  function goUp(item, last) {
    if (!last || kept.has(item.exerciseId) || !item.repsMin || !item.repsMax) return null;
    const s = last.sets[last.sets.length - 1];
    const sets = item.sets ?? s.sets;
    if (!s.weightKg || !s.sets || !s.reps || s.sets < sets || s.reps < item.repsMax) return null;
    return { values: { sets, reps: item.repsMin, weightKg: tenth(s.weightKg + stepKg(item.exerciseId)) }, was: s.weightKg };
  }

  // "📈 up 5 kg this month": my latest weight vs the lightest in the last 30 days (worked out, never saved).
  function upThisMonth(exerciseId) {
    const from = addDays(today(), -30);
    const when = (s) => { const x = d.sessionById.get(s.sessionId); return `${x.date} ${x.createdAt} ${s.createdAt}`; };
    const done = d.sets.filter((s) => s.exerciseId === exerciseId && s.weightKg > 0
      && d.sessionById.has(s.sessionId) && d.sessionById.get(s.sessionId).date >= from);
    if (done.length < 2) return '';
    const newest = done.reduce((a, b) => (when(b) > when(a) ? b : a));
    const up = tenth(newest.weightKg - Math.min(...done.map((s) => s.weightKg)));
    return up > 0 ? `📈 up ${kgText(up)} this month` : '';
  }

  // The 🏆 "New record!" cheer (GYM-4) for an entry that has just become a record.
  function cheerNewRecord(setId, wasRecord = false) {
    if (wasRecord || !d.records.has(setId)) return;
    const s = d.sets.find((x) => x.id === setId);
    if (!s) return;
    const cardio = d.kindOf(s.exerciseId) === 'cardio';
    celebrate(`New record! 🏆 ${d.exerciseName(s.exerciseId)}: ${cardio ? kmText(s.distanceKm) : kgText(s.weightKg)}`);
  }

  // "+step": one step heavier (or +1 rep with no weight), and the row is ticked.
  function stepUp(routine, item, changes) {
    return busy(async () => {
      const saved = savedToday(item.exerciseId);
      let id;
      if (saved) {
        await update('gymSets', saved.id, changes);
        id = saved.id;
      } else {
        const { values } = rowNumbers(item);
        id = (await addToday(await todaySessionFor(routine.typeId), item.exerciseId, { ...values, ...changes })).id;
        drafts.delete(item.exerciseId);
      }
      const wasRecord = d.records.has(id);
      openEditor = null;
      await reload();
      cheerNewRecord(id, wasRecord);
    });
  }

  // The numbers a plan row shows: today's saved entry, else my change, else last time, else the routine.
  function rowNumbers(item) {
    const kind = d.kindOf(item.exerciseId);
    const saved = savedToday(item.exerciseId);
    if (saved) return { kind, values: pickKeys(saved, kind), source: 'saved' };
    if (drafts.has(item.exerciseId)) return { kind, values: drafts.get(item.exerciseId), source: 'Changed · tick to save' };
    const last = lastTime(d, item.exerciseId, beforeToday);
    const up = kind === 'cardio' ? null : goUp(item, last);
    if (up) return { kind, values: up.values, source: `↑ Ready to go up · was ${kgText(up.was)}`, up: true };
    const from = last ? last.sets[last.sets.length - 1] : item;
    const values = pickKeys(from, kind);
    // Never save an empty strength or cardio entry: fill gaps with gentle defaults.
    if (kind === 'cardio') values.durationMin ??= 30;
    else { values.sets ??= 3; values.reps ??= 10; }
    return { kind, values, source: last ? `Last time, ${shortDate(last.session.date)}` : 'From the routine' };
  }

  // Today's workout of this type (one per day per type), made if needed.
  async function todaySessionFor(typeId) {
    const found = todaySessions().find((s) => s.typeId === typeId);
    if (found) return found;
    const made = await add('gymSessions', { date: today(), typeId, durationMin: null, note: '' });
    madeHere.add(made.id);
    return made;
  }
  async function addToday(session, exerciseId, values) {
    const order = Math.max(0, ...d.setsOf(session.id).map((s) => s.order ?? 0)) + 1;
    const saved = await add('gymSets', { sessionId: session.id, exerciseId, order, ...values });
    d.sets.push(saved); // keeps the order right when several are added before the next reload
    return saved;
  }
  // A workout this screen made is removed again once nothing is left in it.
  async function tidyEmpty() {
    for (const id of madeHere) {
      const s = d.sessionById.get(id);
      if (s && !d.setsOf(id).length && !s.durationMin && !s.note) { await remove('gymSessions', id); madeHere.delete(id); }
    }
  }

  async function busy(job) {
    if (todayBusy) return;
    todayBusy = true;
    try { await job(); } finally { todayBusy = false; }
  }

  function tick(routine, item) {
    return busy(async () => {
      const saved = savedToday(item.exerciseId);
      if (saved) {
        // Keep its numbers, so ticking again brings back what I had changed.
        drafts.set(item.exerciseId, pickKeys(saved, d.kindOf(item.exerciseId)));
        await remove('gymSets', saved.id);
        madeHere.add(saved.sessionId); // unticking the last one also removes today's then-empty workout
        d = await loadAll();
        await tidyEmpty();
      } else {
        const { values } = rowNumbers(item);
        const added = await addToday(await todaySessionFor(routine.typeId), item.exerciseId, values);
        drafts.delete(item.exerciseId);
        openEditor = null;
        await reload();
        cheerNewRecord(added.id);
        return;
      }
      openEditor = null;
      await reload();
    });
  }

  function tickAll(routine, items) {
    return busy(async () => {
      const left = items.filter((item) => !savedToday(item.exerciseId));
      if (!left.length) return;
      const session = await todaySessionFor(routine.typeId);
      const added = [];
      for (const item of left) {
        added.push(await addToday(session, item.exerciseId, rowNumbers(item).values));
        drafts.delete(item.exerciseId);
      }
      openEditor = null;
      await reload();
      toast({ message: `Saved ${plural(left.length, 'exercise')} for today 💪` });
      const record = added.find((s) => d.records.has(s.id));
      if (record) cheerNewRecord(record.id);
    });
  }

  // Changing numbers: a ticked row updates its saved entry; an unticked row keeps the change until ticked.
  function changeNumbers(item, changes) {
    return busy(async () => {
      const saved = savedToday(item.exerciseId);
      if (saved) {
        const wasRecord = d.records.has(saved.id);
        await update('gymSets', saved.id, changes);
        await reload();
        cheerNewRecord(saved.id, wasRecord);
      } else {
        drafts.set(item.exerciseId, { ...rowNumbers(item).values, ...changes });
        drawToday();
      }
    });
  }

  function stepper(label, value, onChange, { step = 1, min = 1, max = 500, show = formatNumber } = {}) {
    return el('div', { className: 'field' }, [
      el('span', { className: 'field__label', text: label }),
      el('div', { className: 'btn-row', role: 'group', 'aria-label': label }, [
        button({ label: '–', variant: 'secondary', ariaLabel: `Less ${label}`, onClick: () => onChange(Math.max(min, value - step)) }),
        el('strong', { text: show(value), 'aria-live': 'polite', style: 'text-align: center; align-self: center' }),
        button({ label: '+', variant: 'secondary', ariaLabel: `More ${label}`, onClick: () => onChange(Math.min(max, value + step)) }),
      ]),
    ]);
  }

  function valueBox(item, kind, values) {
    const isKm = kind === 'cardio';
    const key = isKm ? 'distanceKm' : 'weightKg';
    const field = numberBox(isKm ? 'Distance (km)' : 'Weight (kg)', values[key], {
      decimal: true, hint: isKm ? 'Empty = no distance' : 'Empty = bodyweight',
    });
    const form = el('form', { className: 'stack', novalidate: true }, [
      field,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { openEditor = null; drawToday(); } }),
        button({ label: 'Save', variant: 'primary', type: 'submit' }),
      ]),
    ]);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const r = readNumber(field, isKm
        ? { min: 0.01, max: 500, decimals: 2, optional: true, example: '4.2' }
        : { min: 0.1, max: 500, decimals: 1, optional: true, example: 40 });
      field.setError(r.error || '');
      if (r.error) return;
      openEditor = null;
      changeNumbers(item, { [key]: r.value });
    });
    queueMicrotask(() => field.input.focus());
    return form;
  }

  function planRow(routine, item) {
    const { kind, values, source, up } = rowNumbers(item);
    const done = Boolean(savedToday(item.exerciseId));
    // GYM-14: "+step" (heavier by equipment, or +1 rep with no weight) and "📈 up X kg this month".
    let plus = null;
    if (kind !== 'cardio') {
      const step = stepKg(item.exerciseId);
      plus = values.weightKg
        ? { label: `+${kgText(step)}`, changes: { weightKg: tenth(Math.min(500, values.weightKg + step)) }, what: `${kgText(step)} heavier` }
        : { label: '+1 rep', changes: { reps: Math.min(500, values.reps + 1) }, what: 'one more rep' };
    }
    const monthNote = kind === 'cardio' ? '' : upThisMonth(item.exerciseId);
    const name = d.exerciseName(item.exerciseId);
    const countText = kind === 'cardio' ? `${formatNumber(values.durationMin)} min` : `${values.sets} × ${values.reps}`;
    const ex = d.exerciseById.get(item.exerciseId);
    const equipment = ex?.equipment || BUILTIN_BY_ID.get(ex?.builtinId)?.equipment || '';
    const noWeights = ['bodyweight', 'none'].includes(equipment);
    const valueText = kind === 'cardio'
      ? (values.distanceKm ? kmText(values.distanceKm) : '+ km')
      : (values.weightKg ? kgText(values.weightKg) : noWeights ? 'bodyweight' : '+ kg');
    const toggle = (which) => () => { openEditor = openEditor === `${item.exerciseId}:${which}` ? null : `${item.exerciseId}:${which}`; drawToday(); };

    let editor = null;
    if (openEditor === `${item.exerciseId}:count`) {
      const set = (k) => (v) => changeNumbers(item, { [k]: v });
      editor = el('div', { className: 'stack' }, kind === 'cardio'
        ? [stepper('Minutes', values.durationMin, set('durationMin'), { step: 5, max: 600 })]
        : [stepper('Sets', values.sets, set('sets'), { max: 50 }), stepper('Reps', values.reps, set('reps'))]);
      editor.append(button({ label: 'Done', variant: 'secondary', block: true, onClick: toggle('count') }));
    } else if (openEditor === `${item.exerciseId}:value`) {
      editor = valueBox(item, kind, values);
    }

    return el('li', { className: 'list-item' }, [
      button({
        icon: done ? 'check' : 'circle', variant: done ? 'primary' : 'ghost',
        ariaLabel: done ? `Untick ${name}` : `Tick ${name} as done`,
        onClick: () => tick(routine, item),
      }),
      el('div', { className: 'list-item__main stack' }, [
        el('div', { className: 'list-item__title', text: name }),
        el('div', { className: 'pill-wrap' }, [
          button({ label: countText, variant: 'secondary', ariaLabel: `Change ${kind === 'cardio' ? 'minutes' : 'sets and reps'} for ${name}`, onClick: toggle('count') }),
          button({ label: valueText, variant: 'secondary', ariaLabel: `Change ${kind === 'cardio' ? 'distance' : 'weight'} for ${name}`, onClick: toggle('value') }),
          plus ? button({ label: plus.label, variant: 'secondary', ariaLabel: `${name}: ${plus.what}, and tick it`, onClick: () => stepUp(routine, item, plus.changes) }) : null,
        ]),
        el('div', { className: 'list-item__subtitle', text: done ? 'Saved for today ✓' : source }),
        up && !done ? button({
          label: 'keep', variant: 'ghost', ariaLabel: `Keep last time's numbers for ${name}`,
          onClick: () => { kept.add(item.exerciseId); drawToday(); },
        }) : null,
        monthNote ? el('div', { className: 'list-item__subtitle', text: monthNote }) : null,
        editor,
      ]),
    ]);
  }

  function planBody(routine) {
    const items = (routine.items || []).filter((i) => d.exerciseById.has(i.exerciseId));
    const doneCount = items.filter((i) => savedToday(i.exerciseId)).length;
    if (!items.length) {
      return emptyState({ emoji: '📝', title: `${routine.name} has no exercises`, text: 'Add some to a workout and save it as a routine, or pick another routine in My week.' });
    }
    return el('div', { className: 'stack' }, [
      el('p', { className: 'muted', text: `🗓️ ${routine.name} · ${d.typeName(routine.typeId)} · ${doneCount} of ${items.length} done` }),
      progressBar({ value: doneCount, max: items.length, label: `${doneCount} of ${items.length} done` }),
      list(items.map((item) => planRow(routine, item))),
      doneCount < items.length
        ? button({ label: doneCount ? 'Tick the rest' : 'Tick all', icon: 'check', variant: 'primary', block: true, onClick: () => tickAll(routine, items) })
        : el('p', { className: 'progress-note', text: 'All done for today. Great work! 🎉' }),
    ]);
  }

  // ---- "↻ Same as last time" when nothing is planned today ----
  function lastWorkout() {
    return d.sessions.filter((s) => s.date < today() && d.setsOf(s.id).length).sort(newestFirst)[0] || null;
  }
  function repeatLast(last) {
    return busy(async () => {
      const session = await todaySessionFor(last.typeId);
      const added = [];
      for (const s of d.setsOf(last.id)) {
        added.push(await addToday(session, s.exerciseId, pickKeys(s, d.kindOf(s.exerciseId))));
      }
      await reload();
      toast({
        message: `Saved ${d.typeName(last.typeId)} again for today 💪`, actionLabel: 'Undo',
        onAction: async () => {
          for (const s of added) await remove('gymSets', s.id);
          d = await loadAll();
          await tidyEmpty();
          await reload();
        },
      });
    });
  }

  // ---- "Also done today": everything logged today that isn't a plan row ----
  function alsoDone(planIds) {
    const extra = todaySets().filter((s) => !planIds.has(s.exerciseId));
    if (!extra.length) return null;
    return card({
      title: 'Also done today',
      children: [list(extra.map((s) => {
        const session = d.sessionById.get(s.sessionId);
        const name = d.exerciseName(s.exerciseId);
        return listItem({
          title: name,
          subtitle: `${setText(s, d.kindOf(s.exerciseId))} · ${d.typeName(session?.typeId)}`,
          onClick: () => navigate(`gym/session/${s.sessionId}`),
          actions: [
            button({ icon: 'edit', variant: 'ghost', ariaLabel: `Edit ${name}`, onClick: () => navigate(`gym/session/${s.sessionId}`) }),
            button({
              icon: 'trash', variant: 'ghost', ariaLabel: `Delete ${name}`,
              onClick: () => busy(async () => {
                const removed = await remove('gymSets', s.id);
                await reload();
                if (removed) {
                  toast({
                    message: `Deleted ${name}`, actionLabel: 'Undo',
                    onAction: async () => { await restore('gymSets', removed); await reload(); },
                  });
                }
              }),
            }),
          ],
        });
      }))],
    });
  }

  // ---- ⚡ Quick add and 🏃 One-tap activities (GYM-13) ----
  let quickPick = null; // { name, kind, values, source } of the exercise being added
  const rightNow = { id: null, date: today(), createdAt: '￿' }; // "last time" may be earlier today
  const ONE_TAP_START = [['bx-brisk-walking', 30], ['bx-surya-namaskar', 10], ['bx-skipping', 10], ['bx-badminton', 45]];
  const builtinOf = (ex) => BUILTIN_BY_ID.get(ex?.builtinId) || BUILTIN_BY_NAME.get(ex?.name.toLowerCase() ?? '');
  const ACTIVITY_EMOJI = [['badminton', '🏸'], ['cricket', '🏏'], ['football', '⚽'], ['table tennis', '🏓'],
    ['tennis', '🎾'], ['basketball', '🏀'], ['volleyball', '🏐'], ['swim', '🏊'], ['cycl', '🚴'], ['walk', '🚶'],
    ['run', '🏃']];
  function activityEmoji(name, builtin) {
    const hit = ACTIVITY_EMOJI.find(([word]) => name.toLowerCase().includes(word));
    if (hit) return hit[1];
    return builtin?.type === 'yoga' ? '🧘' : builtin?.type === 'sport' ? '🏅' : '🏃';
  }

  // Workout type for an exercise, matched by name: Strength, Cardio, Yoga or Sports; else my first type.
  function typeIdFor(kind, builtin) {
    const want = kind === 'strength' ? 'strength'
      : builtin?.type === 'yoga' ? 'yoga' : builtin?.type === 'sport' ? 'sports' : 'cardio';
    return (d.settings.types.find((t) => t.name.toLowerCase() === want) || d.settings.types[0])?.id;
  }

  // My exercises, most-used first (number of entries, then the latest).
  function mostUsed() {
    const use = new Map();
    for (const s of d.sets) {
      const session = d.sessionById.get(s.sessionId);
      if (!session || !d.exerciseById.has(s.exerciseId)) continue;
      const when = `${session.date} ${session.createdAt}`;
      const u = use.get(s.exerciseId) || { count: 0, when: '' };
      use.set(s.exerciseId, { count: u.count + 1, when: when > u.when ? when : u.when });
    }
    return [...use].sort((a, b) => b[1].count - a[1].count || b[1].when.localeCompare(a[1].when)).map(([id]) => id);
  }

  // Numbers to start from: the last time I did it, else gentle defaults (0 kg = bodyweight, 0 km = none).
  function quickNumbers(exerciseId, kind) {
    const last = exerciseId ? lastTime(d, exerciseId, rightNow) : null;
    const values = pickKeys(last ? last.sets[last.sets.length - 1] : {}, kind);
    if (kind === 'cardio') {
      values.durationMin ??= 30;
      values.distanceKm ??= 0;
    } else {
      values.sets ??= 3;
      values.reps ??= 10;
      values.weightKg ??= 0;
    }
    return { values, source: last ? `Last time, ${shortDate(last.session.date)}` : 'Not done before' };
  }

  // My exercise for a name (from my library or the built-in one). First use of a built-in one saves my
  // linked copy (GYM-9 rules, no doubles).
  async function exerciseFor(name) {
    const lower = name.toLowerCase();
    const own = d.exercises.find((x) => x.name.toLowerCase() === lower);
    if (own) return own;
    const builtin = BUILTIN_BY_NAME.get(lower);
    if (!builtin) return null;
    return d.exercises.find((x) => x.builtinId === builtin.id) || myCopyOf([...d.exercises], builtin);
  }

  // Saves one exercise for today, with Undo.
  function saveForToday(name, values, after) {
    return busy(async () => {
      const ex = await exerciseFor(name);
      if (!ex) return;
      d = await loadAll();
      const clean = { ...values };
      if ('weightKg' in clean && !clean.weightKg) clean.weightKg = null;
      if ('distanceKm' in clean && !clean.distanceKm) clean.distanceKm = null;
      const saved = await addToday(await todaySessionFor(typeIdFor(ex.kind, builtinOf(ex))), ex.id, clean);
      after?.();
      await reload();
      cheerNewRecord(saved.id);
      toast({
        message: `Saved ${ex.name} · ${setText(saved, ex.kind)} 💪`, actionLabel: 'Undo',
        onAction: async () => {
          await remove('gymSets', saved.id);
          d = await loadAll();
          await tidyEmpty();
          await reload();
        },
      });
    });
  }

  function pickQuick(name) {
    const lower = name.toLowerCase();
    const builtin = BUILTIN_BY_NAME.get(lower);
    const own = d.exercises.find((x) => x.name.toLowerCase() === lower)
      || (builtin && d.exercises.find((x) => x.builtinId === builtin.id));
    const kind = own?.kind ?? (builtin ? builtinKind(builtin) : 'strength');
    const equipment = own?.equipment || builtinOf(own)?.equipment || builtin?.equipment || '';
    quickPick = {
      name: own?.name ?? builtin?.name ?? name, kind, noWeights: ['bodyweight', 'none'].includes(equipment),
      ...quickNumbers(own?.id, kind),
    };
    drawToday();
  }

  function quickEditor() {
    const { name, kind, values, source, noWeights } = quickPick;
    const tenth = (v) => Math.round(v * 10) / 10;
    const set = (k, round = (v) => v) => (v) => { values[k] = round(v); drawToday(); };
    const steppers = kind === 'cardio'
      ? [stepper('Minutes', values.durationMin, set('durationMin'), { step: 5, max: 600 }),
        stepper('Distance', values.distanceKm, set('distanceKm', tenth),
          { step: 0.5, min: 0, show: (v) => (v ? kmText(v) : 'no km') })]
      : [stepper('Sets', values.sets, set('sets'), { max: 50 }),
        stepper('Reps', values.reps, set('reps')),
        stepper('Weight', values.weightKg, set('weightKg', tenth),
          { step: 2.5, min: 0, show: (v) => (v ? kgText(v) : noWeights ? 'bodyweight' : '+ kg') })];
    return el('div', { className: 'stack' }, [
      el('p', { className: 'list-item__title', text: name }),
      el('p', { className: 'progress-note', text: source }),
      ...steppers,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { quickPick = null; drawToday(); } }),
        button({
          label: 'Save', icon: 'check', variant: 'primary',
          onClick: () => saveForToday(name, values, () => { quickPick = null; }),
        }),
      ]),
    ]);
  }

  // Up to 6 cardio / yoga / sport activities with my usual minutes. Until I've used 4, the starters
  // (Brisk walking, Surya Namaskar, Skipping, Badminton) fill the row.
  function oneTapItems() {
    const used = mostUsed().filter((id) => d.kindOf(id) === 'cardio').slice(0, 6).map((id) => {
      const ex = d.exerciseById.get(id);
      return { id, name: ex.name, builtin: builtinOf(ex), minutes: quickNumbers(id, 'cardio').values.durationMin };
    });
    const have = new Set(used.map((a) => a.builtin?.id).filter(Boolean));
    const starters = ONE_TAP_START.filter(([builtinId]) => BUILTIN_BY_ID.has(builtinId) && !have.has(builtinId))
      .map(([builtinId, minutes]) => {
        const b = BUILTIN_BY_ID.get(builtinId);
        return { id: null, name: b.name, builtin: b, minutes };
      });
    return [...used, ...starters.slice(0, Math.max(0, 4 - used.length))];
  }

  function quickCards(planIds) {
    const oneTap = oneTapItems();
    const taken = new Set([...planIds, ...oneTap.map((a) => a.id)]);
    const quickIds = mostUsed().filter((id) => !taken.has(id)).slice(0, 6);
    const searchBox = input({ label: 'Search exercises', placeholder: 'e.g. squat' });
    const picker = exercisePicker({
      mine: () => d.exercises, getText: () => searchBox.input.value, label: '🔍 More', searchBox,
      onPick: (name) => pickQuick(name),
    });
    searchBox.input.addEventListener('input', () => picker.draw());
    const quick = card({
      title: '⚡ Quick add',
      children: [el('div', { className: 'stack' }, [
        quickIds.length
          ? el('div', { className: 'pill-wrap' }, quickIds.map((id) => button({
            label: d.exerciseName(id), variant: quickPick?.name === d.exerciseName(id) ? 'primary' : 'secondary',
            onClick: () => pickQuick(d.exerciseName(id)),
          })))
          : el('p', { className: 'progress-note', text: 'Your most-used exercises show here. Find any exercise with 🔍 More.' }),
        quickPick ? quickEditor() : null,
        picker.toggle,
        picker.panel,
      ])],
    });
    const taps = card({
      title: '🏃 One-tap activities',
      children: [el('div', { className: 'stack' }, [
        el('p', { className: 'progress-note', text: 'One tap saves it for today with your usual minutes.' }),
        el('div', { className: 'pill-wrap' }, oneTap.map((a) => button({
          label: `${activityEmoji(a.name, a.builtin)} ${a.name} ${formatNumber(a.minutes)} min`, variant: 'secondary',
          ariaLabel: `Save ${a.name}, ${formatNumber(a.minutes)} minutes, for today`,
          onClick: () => saveForToday(a.name, { durationMin: a.minutes, distanceKm: null }),
        }))),
      ])],
    });
    return [quick, taps];
  }

  function drawToday() {
    const todayKey = dayKeyOf(today());
    const routine = plannedRoutine(todayKey);
    const hasPlan = WEEK_DAYS.some(([key]) => plannedRoutine(key));
    let body;
    if (routine) {
      body = planBody(routine);
    } else {
      const last = lastWorkout();
      body = el('div', { className: 'stack' }, [
        emptyState(hasPlan
          ? { emoji: '😌', title: 'Rest day', text: 'Nothing planned today. Enjoy the rest, or repeat a workout below.' }
          : { emoji: '🗓️', title: 'Plan your week', text: 'Set a routine for each day in 🗓️ My week, and today\'s one shows here.' }),
        last ? el('div', { className: 'stack' }, [
          button({ label: '↻ Same as last time', variant: 'primary', block: true, onClick: () => repeatLast(last) }),
          el('p', { className: 'progress-note', text: `${d.typeName(last.typeId)} · ${shortDate(last.date)} · ${plural(d.setsOf(last.id).length, 'exercise')}` }),
        ]) : null,
      ]);
    }
    const planIds = new Set(routine ? (routine.items || []).map((i) => i.exerciseId) : []);
    const weekLine = WEEK_DAYS.map(([key, dayName]) => `${dayName.slice(0, 3)} ${plannedRoutine(key)?.name ?? 'Rest'}`).join(' · ');
    todayView.replaceChildren(
      card({ title: `☀️ ${formatDate(today(), { weekday: true })}`, module: 'gym', children: [body] }),
      ...quickCards(planIds),
      alsoDone(planIds) || '',
      editingWeek ? weekEditor() : card({
        title: '🗓️ My week',
        children: [el('div', { className: 'stack' }, [
          hasPlan ? el('p', { className: 'progress-note', text: weekLine }) : null,
          button({ label: hasPlan ? 'Change my week' : 'Plan my week', icon: 'edit', variant: 'secondary', block: true, onClick: () => { editingWeek = true; drawToday(); } }),
        ])],
      }),
    );
  }

  // ---- Add a workout ----
  const formBox = el('div', { className: 'stack' });
  let fields;
  function buildForm() {
    fields = sessionFields(d);
    const form = el('form', { className: 'stack', novalidate: true }, [
      ...fields.elements,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => showAddForm(false) }),
        button({ label: 'Save & add exercises', variant: 'primary', type: 'submit' }),
      ]),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const values = fields.read();
      if (!values) return;
      const session = await add('gymSessions', values);
      toast({ message: `Saved ${d.typeName(values.typeId)} · ${formatDate(values.date)} ✨` });
      navigate(`gym/session/${session.id}`);
    });
    formBox.replaceChildren(form);
  }
  const addCard = card({ title: 'Add a workout', module: 'gym', children: [formBox] });
  const addButton = button({ label: 'Add workout', icon: 'plus', variant: 'primary', block: true, onClick: () => showAddForm(true) });
  function showAddForm(open) {
    if (open) buildForm();
    addCard.hidden = !open;
    addButton.hidden = open;
    if (open) {
      addCard.scrollIntoView({ block: 'start', behavior: 'smooth' });
      queueMicrotask(() => fields.date.input.focus());
    }
  }

  // ---- Quick start from a routine (GYM-5) ----
  const quickStart = el('div');
  function drawQuickStart() {
    if (!d.routines.length) { quickStart.replaceChildren(); return; }
    const routines = [...d.routines].sort((a, b) => a.name.localeCompare(b.name));
    quickStart.replaceChildren(card({
      title: '▶️ Start a routine',
      children: [el('div', { className: 'pill-wrap', role: 'group', 'aria-label': 'Start a routine' },
        routines.map((r) => button({ label: `▶ ${r.name}`, variant: 'secondary', onClick: () => startRoutine(d, r) })))],
    }));
  }

  // ---- Sessions list ----
  const sessionsBox = el('div', { className: 'stack' });
  function drawSessions() {
    if (!d.sessions.length) {
      sessionsBox.replaceChildren(emptyState({ emoji: '🏋️', title: 'No workouts yet', text: 'Tap "+ Add workout" above to log your first one.' }));
      return;
    }
    const rows = [...d.sessions].sort(newestFirst).map((s) => {
      const sets = d.setsOf(s.id);
      const records = sets.filter((x) => d.records.has(x.id)).length;
      const subtitle = [
        formatDate(s.date),
        sets.length ? plural(sets.length, 'exercise') : 'No exercises yet',
        s.durationMin ? `${formatNumber(s.durationMin)} min` : '',
        s.note,
      ].filter(Boolean).join(' · ');
      const title = d.typeName(s.typeId);
      return listItem({
        title,
        subtitle,
        meta: records ? `🏆 ${records}` : '',
        onClick: () => navigate(`gym/session/${s.id}`),
        actions: [button({
          icon: 'trash', variant: 'ghost', ariaLabel: `Delete ${title} on ${formatDate(s.date)}`,
          onClick: () => deleteSession(d, s, reload),
        })],
      });
    });
    sessionsBox.replaceChildren(list(rows));
  }

  // ---- Workout types (GYM-1) ----
  const typeUse = (id) => d.sessions.filter((s) => s.typeId === id).length
    + d.routines.filter((r) => r.typeId === id).length;
  const types = nameList({
    items: () => d.settings.types,
    singular: 'workout type', emoji: '🏷️', example: 'Swimming', canAdd: true,
    usedText: 'Add one above.',
    describe: (t) => {
      const n = d.sessions.filter((s) => s.typeId === t.id).length;
      return n ? plural(n, 'workout') : 'No workouts yet';
    },
    onRemoveCheck: (t) => {
      if (typeUse(t.id)) return `${t.name} is still used by a workout or routine, so it can't be removed. You can rename it instead.`;
      if (d.settings.types.length <= 1) return 'Keep at least one workout type. You can rename this one instead.';
      return '';
    },
    onSave: async ({ op, item, name }) => {
      const before = d.settings.types;
      let next = before;
      if (op === 'add') next = [...before, { id: newId(), name }];
      if (op === 'rename') next = before.map((t) => (t.id === item.id ? { ...t, name } : t));
      if (op === 'remove') next = before.filter((t) => t.id !== item.id);
      await saveSettings('gym', { types: next });
      await reload();
      if (op === 'remove') {
        const index = before.findIndex((t) => t.id === item.id);
        toast({
          message: `Removed ${item.name}`, actionLabel: 'Undo',
          onAction: async () => {
            const now = [...d.settings.types];
            if (now.some((t) => t.id === item.id)) return;
            now.splice(Math.min(index, now.length), 0, item);
            await saveSettings('gym', { types: now });
            await reload();
          },
        });
      }
    },
  });

  // ---- Exercise library (GYM-2; built-in list added in GYM-8) ----
  const exerciseUse = (id) => d.sets.filter((s) => s.exerciseId === id).length;
  const library = exerciseLibrary({
    mine: () => d.exercises,
    useCount: exerciseUse,
    onRemoveCheck: (x) => {
      if (exerciseUse(x.id)) return `${x.name} is in your workouts, so it can't be removed. You can rename it instead.`;
      if (d.routines.some((r) => (r.items || []).some((i) => i.exerciseId === x.id))) return `${x.name} is in a routine, so it can't be removed. You can rename it instead.`;
      return '';
    },
    onSave: async ({ op, item, name, muscle, equipment }) => {
      if (op === 'rename') {
        await update('gymExercises', item.id, { name, muscle, equipment });
        await reload();
      }
      if (op === 'remove') {
        const removed = await remove('gymExercises', item.id);
        await reload();
        if (removed) {
          toast({
            message: `Removed ${removed.name}`, actionLabel: 'Undo',
            onAction: async () => { await restore('gymExercises', removed); await reload(); },
          });
        }
      }
    },
  });

  function drawLog() {
    drawQuickStart();
    drawSessions();
    types.draw();
    library.draw();
  }

  const logView = el('div', { className: 'stack' }, [
    addButton,
    addCard,
    quickStart,
    card({ title: 'Workouts', children: [sessionsBox] }),
    card({
      title: 'Workout types', module: 'gym',
      children: [el('div', { className: 'stack' }, [
        el('p', { className: 'progress-note', text: 'The kinds of workout you do. Renaming one updates all its workouts.' }),
        types,
      ])],
    }),
    card({
      title: '📖 Exercise library',
      children: [el('div', { className: 'stack' }, [
        el('p', { className: 'progress-note', text: `${EXERCISES.length} built-in exercises plus your own. Each exercise has one name, so "last time" and records 🏆 find it. Renaming one of yours updates everywhere.` }),
        library,
      ])],
    }),
  ]);

  // ---- Routines (GYM-5) ----
  const routinesView = el('div', { className: 'stack' });
  let editingRoutineId = null;

  function routineEditor(routine) {
    let items = (routine.items || []).map((i) => ({ ...i }));
    const name = input({ label: 'Routine name', type: 'text', value: routine.name });
    name.input.addEventListener('input', () => name.setError(''));
    const type = input({
      label: 'Type of workout', type: 'select',
      options: d.settings.types.map((t) => ({ value: t.id, label: t.name })),
      value: d.settings.types.some((t) => t.id === routine.typeId) ? routine.typeId : d.settings.types[0]?.id ?? '',
    });
    const itemsBox = el('div', { className: 'stack' });
    let itemFields = [];

    function drawItems() {
      itemFields = items.map((item, i) => {
        const kind = d.kindOf(item.exerciseId);
        const boxes = kind === 'cardio'
          ? { durationMin: numberBox('Min', item.durationMin), distanceKm: numberBox('Km', item.distanceKm, { decimal: true }) }
          : {
            sets: numberBox('Sets', item.sets), reps: numberBox('Reps', item.reps), weightKg: numberBox('Kg', item.weightKg, { decimal: true }),
            repsMin: numberBox('Reps from', item.repsMin, { placeholder: 'e.g. 8' }),
            repsMax: numberBox('Reps to', item.repsMax, { placeholder: 'e.g. 12' }),
          };
        const move = (by) => {
          readInto();
          [items[i], items[i + by]] = [items[i + by], items[i]];
          drawItems();
        };
        const up = button({ label: '↑', variant: 'ghost', ariaLabel: `Move ${d.exerciseName(item.exerciseId)} up`, disabled: i === 0, onClick: () => move(-1) });
        const down = button({ label: '↓', variant: 'ghost', ariaLabel: `Move ${d.exerciseName(item.exerciseId)} down`, disabled: i === items.length - 1, onClick: () => move(1) });
        up.classList.add('menu-arrow');
        down.classList.add('menu-arrow');
        const row = el('li', { className: 'list-item' }, [
          el('div', { className: 'list-item__main stack' }, [
            el('div', { className: 'list-item__title', text: d.exerciseName(item.exerciseId) }),
            el('div', { className: 'field-grid' }, Object.values(boxes)),
          ]),
          el('div', { className: 'list-item__actions' }, [
            up, down,
            button({
              icon: 'trash', variant: 'ghost', ariaLabel: `Remove ${d.exerciseName(item.exerciseId)}`,
              onClick: () => { readInto(); items.splice(i, 1); drawItems(); },
            }),
          ]),
        ]);
        return { row, boxes, kind };
      });
      itemsBox.replaceChildren(items.length
        ? list(itemFields.map((f) => f.row))
        : el('p', { className: 'muted', text: 'No exercises left. Save to keep the routine empty, or Cancel.' }));
    }

    // Copies what's typed into `items` (keeps typing when rows move). Returns false if something is wrong.
    function readInto() {
      let ok = true;
      itemFields.forEach(({ boxes, kind }, i) => {
        const rules = kind === 'cardio'
          ? { durationMin: { min: 1, max: 600, optional: true, example: 25 }, distanceKm: { min: 0.01, max: 500, decimals: 2, optional: true, example: '4.2' } }
          : {
            sets: { min: 1, max: 50, optional: true, example: 3 }, reps: { min: 1, max: 500, optional: true, example: 10 },
            weightKg: { min: 0.1, max: 500, decimals: 1, optional: true, example: 40 },
            repsMin: { min: 1, max: 500, optional: true, example: 8 }, repsMax: { min: 1, max: 500, optional: true, example: 12 },
          };
        const read = {};
        for (const [key, field] of Object.entries(boxes)) {
          const r = readNumber(field, rules[key]);
          field.setError(r.error || '');
          read[key] = r;
          if (r.error) ok = false;
          else items[i][key] = r.value;
        }
        // Rep range (GYM-14): both or neither, "from" no bigger than "to".
        if (kind !== 'cardio' && !read.repsMin.error && !read.repsMax.error) {
          const lo = read.repsMin.value;
          const hi = read.repsMax.value;
          let error = '';
          if ((lo === null) !== (hi === null)) error = 'Fill in both, e.g. 8 to 12, or leave both empty.';
          else if (lo !== null && lo > hi) error = `Make this ${lo} or more.`;
          if (error) { (lo === null ? boxes.repsMin : boxes.repsMax).setError(error); ok = false; }
        }
      });
      return ok;
    }

    drawItems();
    const form = el('form', { className: 'stack', novalidate: true }, [
      name, type,
      el('p', { className: 'field__label', text: 'Exercises' }),
      el('p', { className: 'progress-note', text: 'Reps from / to (optional, e.g. 8 to 12): when you do all sets at the top, ☀️ Today suggests a heavier weight.' }),
      itemsBox,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { editingRoutineId = null; drawRoutines(); } }),
        button({ label: 'Save', variant: 'primary', type: 'submit' }),
      ]),
      button({ label: 'Delete routine', icon: 'trash', variant: 'danger', block: true, onClick: () => deleteRoutine(routine) }),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = tidy(name.input.value);
      let error = '';
      if (!text) error = 'Type a name, e.g. Leg day';
      else if (text.length > MAX_NAME) error = `Keep the name to ${MAX_NAME} letters or fewer.`;
      else if (d.routines.some((r) => r.id !== routine.id && r.name.toLowerCase() === text.toLowerCase())) error = 'You already have a routine with this name.';
      name.setError(error);
      if (!readInto() || error) return;
      await update('gymRoutines', routine.id, { name: text, typeId: type.input.value, items });
      editingRoutineId = null;
      toast({ message: 'Routine updated ✨' });
      await reload();
    });
    queueMicrotask(() => name.input.focus());
    return el('li', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [form])]);
  }

  async function deleteRoutine(routine) {
    const removed = await remove('gymRoutines', routine.id);
    editingRoutineId = null;
    await reload();
    if (!removed) return;
    toast({
      message: `Deleted routine ${removed.name}`, actionLabel: 'Undo',
      onAction: async () => { await restore('gymRoutines', removed); await reload(); },
    });
  }

  // ---- Ready-made routines (GYM-10) ----
  let openReadyId = null;
  let readyBusy = false;
  const readyItemText = ([id, a, b]) => `${BUILTIN_BY_ID.get(id)?.name ?? 'Exercise'} · ${b === undefined ? `${a} min`
    : `${a} × ${b}${READY_RANGES[b] ? ` (${READY_RANGES[b].join('–')} reps)` : ''}`}`;

  async function startReady(ready) {
    if (readyBusy) return;
    readyBusy = true;
    try {
      const routine = await myRoutineFrom(d, ready);
      d = await loadAll();
      await startRoutine(d, routine);
    } finally { readyBusy = false; }
  }

  async function saveReady(ready) {
    if (readyBusy) return;
    if (d.routines.some((r) => r.name.toLowerCase() === ready.name.toLowerCase())) {
      toast({ message: `You already have a routine called “${ready.name}”.` });
      return;
    }
    readyBusy = true;
    try {
      await add('gymRoutines', await myRoutineFrom(d, ready));
      openReadyId = null;
      await reload();
      toast({ message: `Saved “${ready.name}” to your routines ✨ Tap it above to change it.` });
    } finally { readyBusy = false; }
  }

  function readyCard() {
    const rows = ROUTINES.map((ready) => {
      const subtitle = `${ready.group} · ${ready.type} · ${plural(ready.items.length, 'exercise')}`;
      const start = button({ label: '▶ Start', variant: 'primary', ariaLabel: `Start ${ready.name}`, onClick: () => startReady(ready) });
      if (ready.id !== openReadyId) {
        return listItem({
          title: ready.name, subtitle,
          onClick: () => { openReadyId = ready.id; drawRoutines(); },
          actions: [start],
        });
      }
      return el('li', { className: 'list-item' }, [el('div', { className: 'list-item__main stack' }, [
        el('div', { className: 'list-item__title', text: ready.name }),
        el('div', { className: 'list-item__subtitle', text: subtitle }),
        el('ol', { className: 'muted' }, ready.items.map((item) => el('li', { text: readyItemText(item) }))),
        el('div', { className: 'btn-row' }, [
          button({ label: 'Close', variant: 'secondary', onClick: () => { openReadyId = null; drawRoutines(); } }),
          button({ label: 'Save to my routines', variant: 'secondary', onClick: () => saveReady(ready) }),
        ]),
        button({ label: '▶ Start now', variant: 'primary', block: true, onClick: () => startReady(ready) }),
      ])]);
    });
    return card({ title: '✨ Ready-made routines', children: [el('div', { className: 'stack' }, [
      el('p', { className: 'progress-note', text: 'Starter plans with suggested numbers. Tap one to see it. "Start" makes today\'s workout; "Save to my routines" gives you your own copy to change.' }),
      list(rows),
    ])] });
  }

  function drawRoutines() {
    const intro = el('p', { className: 'progress-note', text: 'Open a workout and tap "Save as routine" to make one, or save a ready-made one below. Then start it here in one tap.' });
    if (!d.routines.length) {
      routinesView.replaceChildren(card({ title: 'Routines', module: 'gym', children: [el('div', { className: 'stack' }, [
        intro,
        emptyState({ emoji: '📝', title: 'No routines yet', text: 'Save a workout you like as a routine to repeat it in one tap.' }),
      ])] }), readyCard());
      return;
    }
    const rows = [...d.routines].sort((a, b) => a.name.localeCompare(b.name)).map((r) => {
      if (r.id === editingRoutineId) return routineEditor(r);
      const names = (r.items || []).map((i) => d.exerciseName(i.exerciseId));
      return listItem({
        title: r.name,
        subtitle: [d.typeName(r.typeId), plural(names.length, 'exercise'), names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : '')]
          .filter(Boolean).join(' · '),
        onClick: () => { editingRoutineId = r.id; drawRoutines(); },
        actions: [button({ label: '▶ Start', variant: 'primary', ariaLabel: `Start ${r.name}`, onClick: () => startRoutine(d, r) })],
      });
    });
    routinesView.replaceChildren(card({ title: 'Routines', module: 'gym', children: [el('div', { className: 'stack' }, [
      intro,
      el('p', { className: 'muted', text: 'Tap a routine to change its name, type, numbers or order.' }),
      list(rows),
    ])] }), readyCard());
  }

  // ---- Insights (GYM-6) ----
  const insightsView = el('div', { className: 'stack' });
  let chart = null;

  // 🎯 Weekly goal box (0 = no weekly goal). Saving redraws the insights.
  function weeklyGoalForm(goal) {
    const field = numberBox('Weekly goal (workouts)', goal, { hint: 'Weeks run Monday to Sunday. Type 0 for no weekly goal.' });
    const form = el('form', { className: 'stack', novalidate: true }, [
      field,
      button({ label: 'Save goal', variant: 'secondary', type: 'submit', block: true }),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = readNumber(field, { min: 0, max: 14, example: 3 });
      field.setError(r.error || '');
      if (r.error) { field.input.focus(); return; }
      await saveSettings('gym', { weeklyGoal: r.value });
      d.settings.weeklyGoal = r.value;
      drawInsights();
      toast({ message: r.value ? `Weekly goal: ${plural(r.value, 'workout')} 🎯` : 'Weekly goal switched off' });
    });
    return form;
  }

  function drawInsights() {
    chart?.then?.((c) => c?.destroy?.());
    chart = null;
    const goal = d.settings.weeklyGoal;
    const thisWeek = weekStart(today());
    const counts = workoutsPerWeek(d.sessions);
    const weeks = Array.from({ length: WEEKS_SHOWN }, (_, i) => addDays(thisWeek, (i - WEEKS_SHOWN + 1) * 7));
    const done = counts.get(thisWeek) || 0;
    const streak = gymStreak(d.sessions, goal);

    const goalCard = !(goal > 0)
      ? card({ title: 'This week', module: 'gym', children: [el('div', { className: 'stack' }, [
        el('p', { className: 'progress-stats' }, [
          el('span', { className: 'progress-stats__amount', text: `${plural(done, 'workout')} this week` }),
        ]),
        el('p', { className: 'progress-note', text: 'No weekly goal set, so there is no streak.' }),
        weeklyGoalForm(goal),
      ])] })
      : card({ title: 'Gym streak', module: 'gym', children: [el('div', { className: 'stack' }, [
      el('p', { className: 'progress-stats' }, [
        el('span', { className: 'progress-stats__amount', text: `${done} of ${goal} workouts this week` }),
      ]),
      progressBar({ value: done, max: goal, label: 'Workouts this week' }),
      el('p', { className: 'progress-note', text: done >= goal ? 'Weekly goal reached! 🎉' : `${plural(goal - done, 'more workout')} to reach your goal.` }),
      el('p', { className: 'home-message', text: streak
        ? `🔥 ${plural(streak, 'week')} in a row at your goal`
        : 'Reach your weekly goal to start a streak 💪' }),
      weeklyGoalForm(goal),
    ])] });

    const chartBox = el('div', { className: 'chart-box' });
    const chartCard = card({ title: '📊 Workouts per week', children: [
      el('p', { className: 'muted', text: `Last ${WEEKS_SHOWN} weeks (each bar starts on a Monday).` }),
      chartBox,
    ] });

    // Most-trained exercises: how many times each one was done.
    const timesDone = new Map();
    for (const s of d.sets) if (d.sessionById.has(s.sessionId)) timesDone.set(s.exerciseId, (timesDone.get(s.exerciseId) || 0) + 1);
    const top = [...timesDone].sort((a, b) => b[1] - a[1] || d.exerciseName(a[0]).localeCompare(d.exerciseName(b[0]))).slice(0, 5);
    const most = top[0]?.[1] || 1;
    const topCard = card({ title: '⭐ Most-trained exercises', children: [top.length
      ? el('div', { className: 'stack' }, top.map(([id, n]) => el('div', { className: 'stack' }, [
        el('div', { className: 'row' }, [
          el('strong', { text: d.exerciseName(id) }),
          el('span', { className: 'muted', text: `· ${plural(n, 'time')}` }),
        ]),
        progressBar({ value: n, max: most, label: `${d.exerciseName(id)}: ${plural(n, 'time')}` }),
      ])))
      : emptyState({ emoji: '⭐', title: 'Nothing yet', text: 'Add exercises to your workouts to see your favourites here.' })] });

    insightsView.replaceChildren(goalCard, chartCard, topCard);
    chart = barChart(chartBox, {
      module: 'gym', labels: weeks, values: weeks.map((w) => counts.get(w) || 0),
      goal: goal > 0 ? goal : null, goalLabel: 'Goal', format: (v) => formatNumber(v),
    });
    chart.catch?.((err) => console.error(err));
  }

  // ---- Tabs ----
  const tabs = [['today', '☀️ Today'], ['log', '📋 Log'], ['routines', '📝 Routines'], ['insights', '📊 Insights']].map(([key, label]) => {
    const b = button({ label, variant: 'secondary', onClick: () => showTab(key) });
    b.dataset.tab = key;    return b;
  });
  function showTab(key) {
    tabs.forEach((b) => {
      const on = b.dataset.tab === key;
      b.classList.toggle('btn--primary', on);
      b.classList.toggle('btn--secondary', !on);
      b.setAttribute('aria-pressed', String(on));
    });
    todayView.hidden = key !== 'today';
    logView.hidden = key !== 'log';
    routinesView.hidden = key !== 'routines';
    insightsView.hidden = key !== 'insights';
    if (key === 'insights') drawInsights();
  }

  showAddForm(false);
  drawLog();
  drawRoutines();
  drawToday();
  showTab('today');
  root.append(el('div', { className: 'mod-gym stack' }, [
    // Tabs sized to their words, so they fit on one line on a 360px phone.
    el('div', { className: 'btn-row', role: 'group', 'aria-label': 'Gym log view', style: 'grid-auto-columns: auto' }, tabs),
    todayView, logView, routinesView, insightsView,
  ]));
}

// ---------- one workout session (GYM-2, 3, 4, 5) ----------

async function sessionScreen(root, sessionId) {
  let d = await loadAll();
  const page = el('div', { className: 'mod-gym stack' });
  root.append(page);
  const back = el('a', { className: 'btn btn--ghost split-back', href: '#/gym' }, [el('span', { text: '◀ Gym log' })]);

  let session = d.sessionById.get(sessionId);
  if (!session) {
    page.append(back, emptyState({ emoji: '🏋️', title: 'This workout isn’t here', text: 'It may have been deleted.' }));
    return;
  }

  let editingDetails = false;
  let editingSetId = null;
  let adding = false;
  let savingRoutine = false;

  const detailsBox = el('div');
  const setsBox = el('div', { className: 'stack' });
  const addBox = el('div', { className: 'stack' });
  const routineBox = el('div', { className: 'stack' });

  async function reload() {
    d = await loadAll();
    session = d.sessionById.get(sessionId);
    if (!session) { navigate('gym'); return; }
    draw();
  }

  // ---- details ----
  function drawDetails() {
    if (editingDetails) {
      const f = sessionFields(d, session);
      const form = el('form', { className: 'stack', novalidate: true }, [
        ...f.elements,
        el('div', { className: 'btn-row' }, [
          button({ label: 'Cancel', variant: 'secondary', onClick: () => { editingDetails = false; drawDetails(); } }),
          button({ label: 'Save', variant: 'primary', type: 'submit' }),
        ]),
      ]);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const values = f.read();
        if (!values) return;
        await update('gymSessions', session.id, values);
        editingDetails = false;
        toast({ message: 'Workout updated ✨' });
        await reload();
      });
      detailsBox.replaceChildren(card({ title: 'Edit workout', module: 'gym', children: [form] }));
      queueMicrotask(() => f.date.input.focus());
      return;
    }
    const lines = [
      formatDate(session.date, { weekday: true }),
      session.durationMin ? `⏱️ ${formatNumber(session.durationMin)} min` : '',
      session.note ? `📝 ${session.note}` : '',
    ].filter(Boolean);
    detailsBox.replaceChildren(card({
      title: d.typeName(session.typeId), module: 'gym',
      children: [el('div', { className: 'stack' }, [
        ...lines.map((t) => el('p', { className: 'muted', text: t })),
        el('div', { className: 'btn-row' }, [
          button({ label: 'Edit details', icon: 'edit', variant: 'secondary', onClick: () => { editingDetails = true; drawDetails(); } }),
          // Waits for the move to the next screen, so the Undo message isn't hidden by the screen change.
          button({ label: 'Delete', icon: 'trash', variant: 'danger', onClick: () => deleteSession(d, session, (undone) => new Promise((resolve) => {
            window.addEventListener('hashchange', () => resolve(), { once: true });
            navigate(undone ? `gym/session/${session.id}` : 'gym');
          })) }),
        ]),
      ])],
    }));
  }

  // ---- exercise form (add and edit) ----
  let suggestCount = 0;
  function exerciseForm(values = {}, { onCancel, onSaved, submitLabel }) {
    const existing = values.exerciseId ? d.exerciseById.get(values.exerciseId) : null;
    const name = input({ label: 'Exercise', type: 'text', value: existing?.name ?? '', placeholder: 'e.g. Squat, Running' });
    const listId = `gym-ex-${sessionId.slice(0, 8)}-${++suggestCount}`;
    name.input.setAttribute('list', listId);
    name.input.setAttribute('autocomplete', 'off');
    // Suggestions: my exercises plus built-in ones I don't have yet (GYM-9).
    name.append(el('datalist', { id: listId }, libraryEntries(d.exercises)
      .map((r) => el('option', { value: r.name }))));

    const hint = el('div', { className: 'highlight', style: 'display: none' }, [
      el('span', { className: 'highlight__emoji', 'aria-hidden': 'true', text: '🕒' }),
      el('p', { className: 'highlight__text' }),
    ]);
    const hintText = hint.querySelector('.highlight__text');
    const kindNote = el('p', { className: 'field__hint' });

    const strength = {
      sets: numberBox('Sets', values.sets, { placeholder: 'e.g. 3' }),
      reps: numberBox('Reps', values.reps, { placeholder: 'e.g. 10' }),
      weightKg: numberBox('Weight (kg)', values.weightKg, { decimal: true, placeholder: 'e.g. 40', hint: 'Empty = bodyweight' }),
    };
    const cardio = {
      durationMin: numberBox('Minutes', values.durationMin, { placeholder: 'e.g. 25' }),
      distanceKm: numberBox('Distance (km)', values.distanceKm, { decimal: true, placeholder: 'optional' }),
    };
    const strengthBox = el('div', { className: 'field-grid' }, Object.values(strength));
    const cardioBox = el('div', { className: 'field-grid' }, Object.values(cardio));

    const kind = choicePills([['strength', '🏋️ Strength'], ['cardio', '🏃 Cardio']],
      existing?.kind ?? 'strength', () => showKind(), 'Kind of exercise');
    function showKind() {
      strengthBox.style.display = kind.value === 'strength' ? '' : 'none';
      cardioBox.style.display = kind.value === 'cardio' ? '' : 'none';
    }

    // My exercise with this name, or the built-in one with this name (GYM-9). A built-in name I already
    // have a linked copy of (even renamed) gives back my copy, so nothing is saved twice.
    const resolve = () => {
      const text = tidy(name.input.value).toLowerCase();
      if (!text) return {};
      const own = d.exercises.find((x) => x.name.toLowerCase() === text);
      if (own) return { found: own };
      const builtin = BUILTIN_BY_NAME.get(text);
      if (!builtin) return {};
      const linked = d.exercises.find((x) => x.builtinId === builtin.id);
      return linked ? { found: linked } : { builtin };
    };

    const picker = exercisePicker({
      mine: () => d.exercises,
      getText: () => name.input.value,
      onPick: (picked) => { name.input.value = picked; onName(); name.input.focus(); },
    });

    function onName() {
      name.setError('');
      const { found, builtin } = resolve();
      const fixedKind = found?.kind ?? (builtin ? builtinKind(builtin) : null);
      if (fixedKind) kind.set(fixedKind);
      kind.setDisabled(Boolean(fixedKind));
      kindNote.textContent = found ? 'From your library.'
        : builtin ? `Built-in ${labelOf(TYPES, builtin.type).toLowerCase()} exercise. It will be saved to your library.`
          : tidy(name.input.value) ? 'New exercise: pick its kind. It will be saved to your library.' : '';
      showKind();
      // GYM-3: "Last time" for this exercise.
      const last = found ? lastTime(d, found.id, session) : null;
      hint.style.display = last ? '' : 'none';
      if (last) {
        hintText.textContent = `Last time, ${shortDate(last.session.date)}: ${last.sets.map((s) => setText(s, found.kind)).join(' + ')}`;
      }
    }
    // The browse list only refreshes while typing: redrawing it when the box loses focus would swallow a tap on a row.
    name.input.addEventListener('input', () => { onName(); picker.draw(); });
    name.input.addEventListener('change', onName);
    onName();

    const form = el('form', { className: 'stack', novalidate: true }, [
      name, picker.toggle, picker.panel, hint,
      el('div', { className: 'field' }, [el('span', { className: 'field__label', text: 'Kind' }), kind, kindNote]),
      strengthBox, cardioBox,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: onCancel }),
        button({ label: submitLabel, variant: 'primary', type: 'submit' }),
      ]),
    ]);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = tidy(name.input.value);
      let nameError = '';
      if (!text) nameError = 'Type the exercise, e.g. Squat';
      else if (text.length > MAX_NAME) nameError = `Keep the name to ${MAX_NAME} letters or fewer.`;
      name.setError(nameError);
      const k = kind.value;
      let ok = !nameError;
      const read = (field, rules) => {
        const r = readNumber(field, rules);
        field.setError(r.error || '');
        if (r.error) ok = false;
        return r.value;
      };
      let numbers;
      if (k === 'cardio') {
        numbers = {
          durationMin: read(cardio.durationMin, { min: 1, max: 600, example: 25 }),
          distanceKm: read(cardio.distanceKm, { min: 0.01, max: 500, decimals: 2, optional: true, example: '4.2' }),
        };
      } else {
        numbers = {
          sets: read(strength.sets, { min: 1, max: 50, example: 3 }),
          reps: read(strength.reps, { min: 1, max: 500, example: 10 }),
          weightKg: read(strength.weightKg, { min: 0.1, max: 500, decimals: 1, optional: true, example: 40 }),
        };
      }
      if (!ok) { form.querySelector('[aria-invalid="true"]')?.focus(); return; }
      const { found, builtin } = resolve();
      let exercise = found;
      if (builtin) {
        // First use of a built-in exercise: save my own linked copy.
        exercise = await myCopyOf([...d.exercises], builtin);
      } else if (!exercise) {
        exercise = await add('gymExercises', { name: text, kind: k });
      } else if (!exercise.builtinId && BUILTIN_BY_NAME.has(exercise.name.toLowerCase())) {
        // My older exercise with a built-in name: link it, so it stays linked even if I rename it.
        await update('gymExercises', exercise.id, { builtinId: BUILTIN_BY_NAME.get(exercise.name.toLowerCase()).id });
      }
      await onSaved({ exerciseId: exercise.id, kind: exercise.kind, numbers, name: exercise.name });
    });
    showKind();
    form.focusFirst = () => name.input.focus();
    return form;
  }

  // Celebrates when the saved entry beats the best (GYM-4).
  function cheerIfRecord(setId, name, kind) {
    if (!d.records.has(setId)) return false;
    const s = d.sets.find((x) => x.id === setId);
    celebrate(`New record! 🏆 ${name}: ${kind === 'cardio' ? kmText(s.distanceKm) : kgText(s.weightKg)}`);
    return true;
  }

  // Fields of the other kind are cleared when an entry switches between strength and cardio.
  const OTHER = { strength: { durationMin: null, distanceKm: null }, cardio: { sets: null, reps: null, weightKg: null } };

  function drawAdd() {
    if (!adding) {
      addBox.replaceChildren(button({ label: 'Add exercise', icon: 'plus', variant: 'primary', block: true, onClick: () => { adding = true; drawAdd(); } }));
      return;
    }
    const form = exerciseForm({}, {
      submitLabel: 'Save exercise',
      onCancel: () => { adding = false; drawAdd(); },
      onSaved: async ({ exerciseId, kind, numbers, name }) => {
        const order = Math.max(0, ...d.setsOf(session.id).map((s) => s.order ?? 0)) + 1;
        const saved = await add('gymSets', { sessionId: session.id, exerciseId, order, ...numbers });
        await reload();
        if (!cheerIfRecord(saved.id, name, kind)) toast({ message: `Saved ${name} ✨` });
        // The form stays open for the next exercise.
      },
    });
    addBox.replaceChildren(card({ title: 'Add an exercise', module: 'gym', children: [form] }));
    queueMicrotask(() => { form.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); form.focusFirst(); });
  }

  async function deleteSet(s) {
    const removed = await remove('gymSets', s.id);
    if (editingSetId === s.id) editingSetId = null;
    await reload();
    if (!removed) return;
    toast({
      message: `Deleted ${d.exerciseName(removed.exerciseId)}`, actionLabel: 'Undo',
      onAction: async () => { await restore('gymSets', removed); await reload(); },
    });
  }

  async function moveSet(sets, i, by) {
    const a = sets[i];
    const b = sets[i + by];
    // Renumber the whole list first, so entries with the same number can't get stuck.
    const order = sets.map((s) => s.id);
    [order[i], order[i + by]] = [order[i + by], order[i]];
    for (const [n, id] of order.entries()) {
      const s = sets.find((x) => x.id === id);
      if (s.order !== n + 1) await update('gymSets', id, { order: n + 1 });
    }
    await reload();
    setsBox.querySelector(`[data-set="${(by < 0 ? a : b).id}"] .${by < 0 ? 'gym-up' : 'gym-down'}`)?.focus();
  }

  function drawSets() {
    const sets = d.setsOf(session.id);
    if (!sets.length) {
      setsBox.replaceChildren(emptyState({ emoji: '💪', title: 'No exercises yet', text: 'Tap "+ Add exercise" to log what you did.' }));
      return;
    }
    setsBox.replaceChildren(list(sets.map((s, i) => {
      const kind = d.kindOf(s.exerciseId);
      const name = d.exerciseName(s.exerciseId);
      if (s.id === editingSetId) {
        const form = exerciseForm(s, {
          submitLabel: 'Save',
          onCancel: () => { editingSetId = null; drawSets(); },
          onSaved: async ({ exerciseId, kind: k, numbers, name: n }) => {
            await update('gymSets', s.id, { exerciseId, ...numbers, ...(k !== kind ? OTHER[k] : {}) });
            editingSetId = null;
            await reload();
            if (!cheerIfRecord(s.id, n, k)) toast({ message: 'Exercise updated ✨' });
          },
        });
        form.append(button({ label: 'Delete exercise', icon: 'trash', variant: 'danger', block: true, onClick: () => deleteSet(s) }));
        queueMicrotask(() => form.focusFirst());
        return el('li', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [form])]);
      }
      const up = button({ label: '↑', variant: 'ghost', ariaLabel: `Move ${name} up`, disabled: i === 0, onClick: () => moveSet(sets, i, -1) });
      const down = button({ label: '↓', variant: 'ghost', ariaLabel: `Move ${name} down`, disabled: i === sets.length - 1, onClick: () => moveSet(sets, i, 1) });
      up.classList.add('menu-arrow', 'gym-up');
      down.classList.add('menu-arrow', 'gym-down');
      const record = d.records.has(s.id);
      const row = listItem({
        title: `${record ? '🏆 ' : ''}${name}`,
        subtitle: `${setText(s, kind)}${record ? ' · New record!' : ''}`,
        onClick: () => { editingSetId = s.id; drawSets(); },
        actions: [up, down],
      });
      row.dataset.set = s.id;
      return row;
    })));
  }

  // ---- save as routine (GYM-5) ----
  function drawRoutine() {
    const sets = d.setsOf(session.id);
    if (!sets.length) { routineBox.replaceChildren(); return; }
    if (!savingRoutine) {
      routineBox.replaceChildren(button({ label: '📝 Save as routine', variant: 'secondary', block: true, onClick: () => { savingRoutine = true; drawRoutine(); } }));
      return;
    }
    let suggested = d.typeName(session.typeId);
    for (let n = 2; d.routines.some((r) => r.name.toLowerCase() === suggested.toLowerCase()); n++) suggested = `${d.typeName(session.typeId)} ${n}`;
    const name = input({ label: 'Routine name', type: 'text', value: suggested, placeholder: 'e.g. Leg day' });
    name.input.addEventListener('input', () => name.setError(''));
    const form = el('form', { className: 'stack', novalidate: true }, [
      el('p', { className: 'muted', text: `Saves these ${plural(sets.length, 'exercise')} with their numbers, so you can start them again in one tap.` }),
      name,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { savingRoutine = false; drawRoutine(); } }),
        button({ label: 'Save routine', variant: 'primary', type: 'submit' }),
      ]),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = tidy(name.input.value);
      let error = '';
      if (!text) error = 'Type a name, e.g. Leg day';
      else if (text.length > MAX_NAME) error = `Keep the name to ${MAX_NAME} letters or fewer.`;
      else if (d.routines.some((r) => r.name.toLowerCase() === text.toLowerCase())) error = 'You already have a routine with this name.';
      name.setError(error);
      if (error) return;
      const items = sets.map((s) => ({
        exerciseId: s.exerciseId,
        sets: s.sets ?? null, reps: s.reps ?? null, weightKg: s.weightKg ?? null,
        durationMin: s.durationMin ?? null, distanceKm: s.distanceKm ?? null,
      }));
      await add('gymRoutines', { name: text, typeId: session.typeId, items });
      savingRoutine = false;
      toast({ message: `Saved routine “${text}” 📝 Start it from 🏋️ Gym log.` });
      await reload();
    });
    routineBox.replaceChildren(card({ title: 'Save as routine', module: 'gym', children: [form] }));
    queueMicrotask(() => name.input.select());
  }

  function draw() {
    drawDetails();
    drawSets();
    drawAdd();
    drawRoutine();
  }

  page.append(
    back,
    detailsBox,
    card({ title: '💪 Exercises', children: [el('div', { className: 'stack' }, [setsBox, addBox])] }),
    routineBox,
  );
  draw();
  // A new workout opens straight on "Add exercise".
  if (!d.setsOf(session.id).length) { adding = true; drawAdd(); }
}
