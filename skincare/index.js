// 🧴 Skincare module screens.
// Tabs: ☀️ Today, 🧴 Products, 📊 Insights, 📸 Photos ("#/skincare/<tab>").
// SKN-1: 🧴 Products: add / edit / delete (Undo), mark a product finished (kept for history) or use it again.
// SKN-2: ☀️ Today: 1-tap AM / PM done, tap a product to untick (skipped), Undo. Insights (SKN-6) and Photos (SKN-7) come later; their tabs show a short note for now.
// SKN-3: 🪞 Skin check on ☀️ Today: 1-tap face rating (Undo), tags and note; past checks can be changed or deleted (Undo).
// SKN-4: 🔥 streak and consistency % and ⏳ expiry alerts on ☀️ Today; 🛒 Running low → ✅ Task on each product.
// SKN-5: 🔬 New-product watch on ☀️ Today (2–4 weeks after starting a product vs the 4 weeks before).
import { el, card, button, input, list, listItem, emptyState, toast } from '../core/ui.js';
import { add, update, remove, restore, list as listAll } from '../core/storage.js';
import { today, formatDate } from '../core/dates.js';
import { formatNumber } from '../core/format.js';
import {
  SLOTS, loadDay, markSlotDone, toggleProduct, RATINGS, SKIN_TAGS, ratingInfo, getCheck, saveCheck, deleteCheck,
  routineStats, expiryAlert, expiryAlerts, addRunningLow, newProductWatch,
} from '../core/skincare.js';

const TABS = [['today', '☀️ Today'], ['products', '🧴 Products'], ['insights', '📊 Insights'], ['photos', '📸 Photos']];

// Routine order: a product's step decides where it sits in the morning / evening list.
const STEPS = [
  { value: 'cleanser', label: '🫧 Cleanser' },
  { value: 'toner', label: '💦 Toner' },
  { value: 'serum', label: '💧 Serum' },
  { value: 'moisturiser', label: '🧴 Moisturiser' },
  { value: 'sunscreen', label: '☀️ Sunscreen' },
  { value: 'mask', label: '🎭 Mask' },
  { value: 'other', label: '✨ Other' },
];
const WHEN = [
  { value: 'am', label: '☀️ AM' },
  { value: 'pm', label: '🌙 PM' },
  { value: 'both', label: '☀️🌙 Both' },
];
const DAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
const ALL_DAYS = DAYS.map(([k]) => k);
const DAY_CHOICES = [{ value: 'all', label: 'Every day' }, { value: 'some', label: 'Only on some days' }];
const MAX_NAME = 60;
const MAX_NOTE = 500;
const MAX_MONTHS = 60;

const stepLabel = (s) => STEPS.find((x) => x.value === s)?.label || '✨ Other';
const stepOrder = (s) => { const i = STEPS.findIndex((x) => x.value === s); return i < 0 ? STEPS.length : i; };
const byRoutine = (a, b) => stepOrder(a.step) - stepOrder(b.step) || a.name.localeCompare(b.name);
const show = (node, on) => { node.style.display = on ? '' : 'none'; };

// "Every day", "Weekdays", "Weekends" or "Mon, Wed, Fri".
function daysText(days = ALL_DAYS) {
  const set = new Set(days);
  if (set.size === 7) return 'Every day';
  if (set.size === 5 && ['mon', 'tue', 'wed', 'thu', 'fri'].every((d) => set.has(d))) return 'Weekdays';
  if (set.size === 2 && set.has('sat') && set.has('sun')) return 'Weekends';
  return DAYS.filter(([k]) => set.has(k)).map(([, w]) => w).join(', ');
}

/**
 * The product form's boxes (used for adding and for editing).
 * Gives back { nodes, read(), showError(), reset() }; read() gives back { data } or { error }.
 */
function productFields(p = {}) {
  const name = input({ label: 'Product name', name: 'name', value: p.name || '', placeholder: 'e.g. Test Serum', required: true });
  const step = input({ label: 'Step', name: 'step', type: 'select', options: STEPS, value: p.step || 'cleanser' });
  const when = input({ label: 'When', name: 'when', type: 'select', options: WHEN, value: p.when || 'both' });
  const startDays = Array.isArray(p.days) && p.days.length ? p.days : ALL_DAYS;
  const dayChoice = input({
    label: 'Days', name: 'dayChoice', type: 'select', options: DAY_CHOICES, value: startDays.length === 7 ? 'all' : 'some',
  });

  // Day buttons (tap to switch a day on / off), shown for "Only on some days".
  const picked = new Set(startDays.length === 7 ? [] : startDays);
  const dayError = el('div', { className: 'field__error', hidden: true });
  const dayButtons = DAYS.map(([key, word]) => {
    const b = button({ label: word, variant: 'secondary', onClick: () => { toggleDay(key); } });
    b.dataset.day = key;
    return b;
  });
  function paintDays() {
    for (const b of dayButtons) {
      const on = picked.has(b.dataset.day);
      b.classList.toggle('btn--primary', on);
      b.classList.toggle('btn--secondary', !on);
      b.setAttribute('aria-pressed', String(on));
    }
  }
  function toggleDay(key) {
    if (picked.has(key)) picked.delete(key); else picked.add(key);
    dayError.textContent = '';
    dayError.hidden = true;
    paintDays();
  }
  const dayBox = el('div', { className: 'field' }, [
    el('div', { className: 'btn-row btn-row--grid', role: 'group', 'aria-label': 'Days to use it' }, dayButtons),
    dayError,
  ]);
  dayChoice.input.addEventListener('change', () => show(dayBox, dayChoice.input.value === 'some'));
  show(dayBox, dayChoice.input.value === 'some');
  paintDays();

  const opened = input({ label: 'Opened on', name: 'openedDate', hint: 'Optional.', type: 'date', max: today(), value: p.openedDate || '' });
  const months = input({
    label: 'Months', name: 'shelfMonths', type: 'number', inputmode: 'numeric', min: 1, max: MAX_MONTHS, step: 1,
    value: p.shelfMonths ? String(p.shelfMonths) : '',
    hint: 'Optional. How long it keeps after opening: the open-jar sign on the pack, e.g. "12M".',
  });
  const note = input({ label: 'Note (optional)', name: 'note', type: 'textarea', value: p.note || '' });
  const all = [name, step, when, dayChoice, opened, months, note];
  all.forEach((f) => f.input.addEventListener('input', () => f.setError('')));

  function read() {
    all.forEach((f) => f.setError(''));
    const n = name.input.value.trim();
    if (!n) return { error: [name, 'Please type the product name.'] };
    if (n.length > MAX_NAME) return { error: [name, `Please keep the name under ${MAX_NAME} letters.`] };
    let days = ALL_DAYS;
    if (dayChoice.input.value === 'some') {
      days = ALL_DAYS.filter((d) => picked.has(d));
      if (!days.length) return { error: [{ setError: (m) => { dayError.textContent = m; dayError.hidden = false; }, input: dayButtons[0] }, 'Please tap at least one day.'] };
    }
    const d = opened.input.value;
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return { error: [opened, 'Please pick the date you opened it.'] };
    if (d && d > today()) return { error: [opened, "The date can't be in the future."] };
    const mText = months.input.value.trim();
    const m = Number(mText);
    if (mText && (!Number.isInteger(m) || m < 1 || m > MAX_MONTHS)) {
      return { error: [months, `Months should be a whole number from 1 to ${MAX_MONTHS}.`] };
    }
    const noteText = note.input.value.trim();
    if (noteText.length > MAX_NOTE) return { error: [note, `Please keep the note under ${formatNumber(MAX_NOTE)} letters.`] };
    return {
      data: {
        name: n, step: step.input.value, when: when.input.value, days,
        openedDate: d || null, shelfMonths: mText ? m : null, note: noteText,
      },
    };
  }

  return {
    nodes: [name, el('div', { className: 'field-row' }, [step, when]), dayChoice, dayBox, el('div', { className: 'field-row' }, [opened, months]), note],
    read,
    showError: ([field, message]) => { field.setError(message); field.input.focus(); },
    reset() {
      [name, opened, months, note].forEach((f) => { f.input.value = ''; f.setError(''); });
      step.input.value = 'cleanser';
      when.input.value = 'both';
      dayChoice.input.value = 'all';
      picked.clear();
      paintDays();
      show(dayBox, false);
      opened.input.max = today();
    },
  };
}

// The small grey line under a product: "🫧 Cleanser · Every day · Opened 1 Nov 2026 · keeps 6 months".
function productSubtitle(p) {
  const parts = [stepLabel(p.step), daysText(p.days)];
  if (p.openedDate) parts.push(`Opened ${formatDate(p.openedDate)}`);
  if (p.shelfMonths) parts.push(`keeps ${p.shelfMonths} month${p.shelfMonths === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

export async function render(root, { path = [] } = {}) {
  const page = el('div', { className: 'mod-skincare stack' });
  root.append(page);
  let tab = TABS.some(([k]) => k === path[0]) ? path[0] : 'today';

  const buttons = TABS.map(([key, label]) => {
    const b = button({ label, variant: key === tab ? 'primary' : 'secondary', onClick: () => { history.replaceState(null, '', `#/skincare/${key}`); openTab(key); } });
    b.dataset.tab = key;
    return b;
  });
  const body = el('div', { className: 'stack' });
  page.append(el('div', { className: 'btn-row btn-row--grid', role: 'group', 'aria-label': 'Skincare view' }, buttons), body);

  let ticket = 0;
  async function openTab(key) {
    tab = key;
    const mine = ++ticket;
    for (const b of buttons) {
      const on = b.dataset.tab === key;
      b.classList.toggle('btn--primary', on);
      b.classList.toggle('btn--secondary', !on);
      b.setAttribute('aria-pressed', String(on));
    }
    const draw = { today: todayTab, products: productsTab, insights: insightsTab, photos: photosTab }[key];
    const nodes = await draw({ goTo: (k) => { history.replaceState(null, '', `#/skincare/${k}`); openTab(k); } });
    if (mine !== ticket) return;
    body.replaceChildren(...nodes);
  }
  await openTab(tab);
}

// ---------- ☀️ Today (SKN-2; skin check comes in SKN-3) ----------
// One card per slot: today's products, a 1-tap "☀️ AM done" / "🌙 PM done" (Undo), then tap a
// product to untick it (skipped) or tick it back.
async function todayTab({ goTo }) {
  const boxes = { am: el('div'), pm: el('div') };
  const day = today();
  const statsBox = el('div');
  const expiryBox = el('div');
  const watchBox = el('div');

  // SKN-4: 🔥 streak and consistency, and ⏳ expiry warnings (redrawn with the routine cards).
  async function drawTop(products) {
    const stats = await routineStats(day);
    statsBox.replaceChildren(stats.started
      ? el('div', { className: 'stack skin-stats' }, [
        el('p', { className: 'skin-streak', text: stats.streak ? `🔥 ${stats.streak}-day streak` : '🌱 Finish today’s routine to start a streak' }),
        el('p', { className: 'muted', text: stats.percent === null ? 'Consistency shows once a routine is due.' : `${stats.percent}% of routines done in the last 30 days (${stats.done} of ${stats.due})` }),
      ])
      : el('p', { className: 'muted', text: '🌱 Tap “AM done” or “PM done” to start a streak.' }));
    const alerts = expiryAlerts(products, day);
    expiryBox.replaceChildren(...(alerts.length
      ? [list(alerts.map(({ product, alert }) => listItem({
        title: `${alert.emoji} ${product.name}`,
        subtitle: `${alert.when[0].toUpperCase()}${alert.when.slice(1)}${alert.expired ? ' · time for a new one' : ''}`,
        onClick: () => goTo('products'),
      })))]
      : []));
    show(topCards[1], alerts.length > 0);
    await drawWatch();
  }

  // SKN-5: 🔬 one line per product started 2–4 weeks ago (hidden until there are enough ratings).
  async function drawWatch() {
    const watched = await newProductWatch(day);
    const face = (avg) => ratingInfo(Math.floor(avg)).emoji; // 2.6 → 😐, 3.4 → 🙂 (the level reached)
    const verdict = { better: '📈 Your skin seems better', same: '➖ About the same', worse: '📉 Your skin seems worse' };
    watchBox.replaceChildren(...(watched.length
      ? [el('p', { className: 'muted', text: 'Your skin ratings since starting, vs the 4 weeks before.' }), list(watched.map((w) => {
        const row = listItem({
          title: w.product.name,
          subtitle: `Since starting: ${face(w.after.avg)} ${w.after.avg.toFixed(1)} vs ${face(w.before.avg)} ${w.before.avg.toFixed(1)} before`,
        });
        row.querySelector('.list-item__main').append(el('div', {
          className: 'list-item__subtitle',
          text: `${verdict[w.change]} · started ${formatDate(w.product.startedDate)} · ${w.after.count} vs ${w.before.count} ratings`,
        }));
        return row;
      }))]
      : []));
    show(topCards[2], watched.length > 0);
  }

  async function draw() {
    const data = await loadDay(day);
    await drawTop(data.products);
    show(topCards[0], data.products.some((p) => p.active !== false));
    if (!data.products.some((p) => p.active !== false)) {
      boxes.am.replaceChildren(emptyState({
        emoji: '🧴', title: 'No products yet', text: 'Add the products you use and they’ll show up here.',
        action: button({ label: '🧴 Go to Products', variant: 'secondary', onClick: () => goTo('products') }),
      }));
      show(cards[1], false);
      return;
    }
    show(cards[1], true);
    for (const slot of Object.keys(SLOTS)) boxes[slot].replaceChildren(...slotNodes(slot, data[slot]));
  }

  function slotNodes(slot, { routine, items }) {
    const s = SLOTS[slot];
    if (!items.length) return [emptyState({ emoji: s.emoji, title: 'Nothing scheduled 🌿', text: `No ${s.long.toLowerCase()} products for today.` })];
    const rows = list(items.map(({ product, done }) => listItem({
      title: `${routine ? (done ? '✅' : '⏭️') : '▫️'} ${product.name}`,
      subtitle: routine && !done ? `${stepLabel(product.step)} · skipped · tap to tick` : stepLabel(product.step),
      onClick: routine ? () => toggle(routine, product, done) : undefined,
    })));
    if (routine) {
      const n = items.filter((i) => i.done).length;
      return [el('p', { className: 'muted', text: `✓ ${s.word} done · ${n} of ${items.length} used · tap a product to untick it` }), rows];
    }
    return [rows, button({ label: `${s.emoji} ${s.word} done`, variant: 'primary', block: true, onClick: () => markDone(slot) })];
  }

  async function markDone(slot) {
    const undo = await markSlotDone(slot, day);
    await draw();
    if (!undo) return;
    toast({
      message: `${SLOTS[slot].emoji} ${SLOTS[slot].word} routine done ✨`,
      actionLabel: 'Undo',
      onAction: async () => { await undo(); if (boxes.am.isConnected) await draw(); },
    });
  }

  async function toggle(routine, product, wasDone) {
    const undo = await toggleProduct(routine, product.id);
    await draw();
    toast({
      message: wasDone ? `Skipped “${product.name}” today` : `Ticked “${product.name}” ✅`,
      actionLabel: 'Undo',
      onAction: async () => { await undo(); if (boxes.am.isConnected) await draw(); },
    });
  }

  const cards = [
    card({ title: '☀️ Morning', module: 'skincare', children: [boxes.am] }),
    card({ title: '🌙 Evening', module: 'skincare', children: [boxes.pm] }),
  ];
  const topCards = [
    card({ title: '🔥 Routine streak', module: 'skincare', children: [statsBox] }),
    card({ title: '⏳ Expiry', module: 'skincare', children: [expiryBox] }),
    card({ title: '🔬 New product watch', module: 'skincare', children: [watchBox] }),
  ];
  await draw();
  const checkCards = await skinCheckCards({ onChange: () => { if (watchBox.isConnected) drawWatch(); } });
  return [topCards[1], topCards[0], topCards[2], ...cards, ...checkCards];
}

// ---------- 🪞 Skin check (SKN-3) ----------
// Paint a toggle button as picked (filled) or not.
function paintPressed(b, on) {
  b.classList.toggle('btn--primary', on);
  b.classList.toggle('btn--secondary', !on);
  b.setAttribute('aria-pressed', String(on));
}

/** The four faces in one row. The picked one is filled. */
function faceRow(picked, onPick) {
  const buttons = RATINGS.map((r) => {
    const b = button({ label: r.emoji, variant: 'secondary', ariaLabel: r.word, onClick: () => onPick(r.value) });
    b.title = r.word;
    paintPressed(b, r.value === picked);
    return b;
  });
  return el('div', { className: 'btn-row face-row', role: 'group', 'aria-label': 'How is your skin?' }, buttons);
}

/** The tag pills (acne, dry, …). Picked ones are filled. */
function tagRow(picked, onToggle) {
  const buttons = SKIN_TAGS.map((t) => {
    const b = button({ label: t.label, variant: 'secondary', onClick: () => onToggle(t.value) });
    paintPressed(b, picked.has(t.value));
    return b;
  });
  return el('div', { className: 'pill-wrap', role: 'group', 'aria-label': 'Tags (optional)' }, buttons);
}

const tagWords = (tags = []) => SKIN_TAGS.filter((t) => tags.includes(t.value)).map((t) => t.label).join(' ');
const checkText = (c) => { const r = ratingInfo(c.rating); return r ? `${r.emoji} ${r.word}` : 'No rating'; };
const tagList = (set) => SKIN_TAGS.map((t) => t.value).filter((t) => set.has(t));

function noteTooLong(field) {
  if (field.input.value.trim().length <= MAX_NOTE) return false;
  field.setError(`Please keep the note under ${formatNumber(MAX_NOTE)} letters.`);
  field.input.focus();
  return true;
}

// Today's check (a face saves in one tap) and the list of earlier checks (tap one to change or delete it).
async function skinCheckCards({ onChange = () => {} } = {}) {
  const day = today();
  const todayBox = el('div', { className: 'stack' });
  const pastBox = el('div');
  let noteDraft = null; // typed but not saved yet, kept when the card redraws
  let past = [];
  let editingId = null;
  let pastOpen = false; // the folded list stays open while you work in it

  async function drawToday() {
    const check = await getCheck(day);
    const nodes = [faceRow(check?.rating, (v) => rate(check, v))];
    if (!check?.rating) {
      nodes.push(el('p', { className: 'muted', text: 'One tap on a face to rate your skin today.' }));
      todayBox.replaceChildren(...nodes);
      onChange();
      return;
    }
    const note = input({ label: 'Note (optional)', name: 'skinNote', type: 'textarea', value: noteDraft ?? check.note ?? '' });
    note.input.addEventListener('input', () => { noteDraft = note.input.value; note.setError(''); });
    nodes.push(
      el('p', { className: 'muted', text: `${checkText(check)} today · tags and a note are optional` }),
      tagRow(new Set(check.tags || []), (t) => toggleTag(check, t)),
      note,
      button({ label: 'Save note', variant: 'secondary', block: true, onClick: () => saveNote(note) }),
    );
    todayBox.replaceChildren(...nodes);
    onChange();
  }

  async function rate(check, value) {
    if (check?.rating === value) return;
    const { undo } = await saveCheck(day, { rating: value });
    await drawToday();
    toast({
      message: `${ratingInfo(value).emoji} Skin check saved`,
      actionLabel: 'Undo',
      onAction: async () => { await undo(); if (todayBox.isConnected) await drawToday(); },
    });
  }

  async function toggleTag(check, tag) {
    const tags = new Set(check.tags || []);
    if (tags.has(tag)) tags.delete(tag); else tags.add(tag);
    await saveCheck(day, { tags: tagList(tags) });
    await drawToday();
  }

  async function saveNote(field) {
    if (noteTooLong(field)) return;
    await saveCheck(day, { note: field.input.value.trim() });
    noteDraft = null;
    await drawToday();
    toast({ message: 'Note saved ✨' });
  }

  // ----- Past checks -----
  function editRow(c) {
    let rating = c.rating;
    const tags = new Set(c.tags || []);
    const faces = el('div');
    const tagBox = el('div');
    const paint = () => {
      faces.replaceChildren(faceRow(rating, (v) => { rating = v; paint(); }));
      tagBox.replaceChildren(tagRow(tags, (t) => { if (tags.has(t)) tags.delete(t); else tags.add(t); paint(); }));
    };
    paint();
    const note = input({ label: 'Note (optional)', name: 'skinNote', type: 'textarea', value: c.note || '' });
    note.input.addEventListener('input', () => note.setError(''));
    const form = el('form', { className: 'stack', novalidate: true }, [
      el('div', { className: 'list-item__title', text: formatDate(c.date, { weekday: true }) }),
      faces, tagBox, note,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { editingId = null; drawPast(); } }),
        button({ label: 'Save', variant: 'primary', type: 'submit' }),
      ]),
      button({ label: 'Delete skin check', icon: 'trash', variant: 'danger', block: true, onClick: () => removeCheck(c) }),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (noteTooLong(note)) return;
      const { undo } = await saveCheck(c.date, { rating, tags: tagList(tags), note: note.input.value.trim() });
      editingId = null;
      await refreshPast();
      toast({
        message: 'Saved ✨',
        actionLabel: 'Undo',
        onAction: async () => { await undo(); if (pastBox.isConnected) await refreshPast(); },
      });
    });
    return el('li', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [form])]);
  }

  async function removeCheck(c) {
    const undo = await deleteCheck(c);
    if (editingId === c.id) editingId = null;
    await refreshPast();
    toast({
      message: `Deleted the skin check for ${formatDate(c.date)}`,
      actionLabel: 'Undo',
      onAction: async () => { await undo(); if (pastBox.isConnected) await refreshPast(); },
    });
  }

  function pastRow(c) {
    if (c.id === editingId) return editRow(c);
    const tags = tagWords(c.tags);
    const row = listItem({
      title: formatDate(c.date, { weekday: true }),
      subtitle: tags ? `${checkText(c)} · ${tags}` : checkText(c),
      onClick: () => { editingId = c.id; drawPast(); },
      actions: [button({ icon: 'trash', variant: 'ghost', ariaLabel: `Delete the skin check for ${formatDate(c.date)}`, onClick: () => removeCheck(c) })],
    });
    if (c.note) row.querySelector('.list-item__main').append(el('div', { className: 'list-item__subtitle', text: `📝 ${c.note}` }));
    return row;
  }

  function drawPast() {
    if (!past.length) {
      pastBox.replaceChildren(emptyState({ emoji: '🗓️', title: 'No past checks yet', text: 'Your earlier skin checks will show here.' }));
      return;
    }
    const details = el('details', { className: 'settings-details', open: pastOpen || editingId !== null }, [
      el('summary', { text: `🗓️ Show ${past.length} earlier check${past.length === 1 ? '' : 's'}` }),
      list(past.map(pastRow)),
    ]);
    details.addEventListener('toggle', () => { pastOpen = details.open; });
    pastBox.replaceChildren(details);
  }

  async function refreshPast() {
    past = (await listAll('skinChecks')).filter((c) => c.date < day).sort((a, b) => b.date.localeCompare(a.date));
    drawPast();
    onChange();
  }

  await Promise.all([drawToday(), refreshPast()]);
  return [
    card({ title: '🪞 How’s your skin today?', module: 'skincare', children: [todayBox] }),
    card({ title: 'Past skin checks', module: 'skincare', children: [pastBox] }),
  ];
}

// ---------- 📊 Insights (SKN-6 later) ----------
async function insightsTab() {
  return [card({
    title: 'Insights',
    module: 'skincare',
    children: [emptyState({
      emoji: '📊', title: 'Coming soon',
      text: 'Once you rate your skin for a few weeks, you’ll see how sleep and water line up with it.',
    })],
  })];
}

// ---------- 📸 Photos (SKN-7 later) ----------
async function photosTab() {
  return [card({
    title: 'Photos',
    module: 'skincare',
    children: [emptyState({
      emoji: '📸', title: 'Coming soon',
      text: 'Progress photos will stay on this phone only: never sent to Google, never in Excel or backups.',
    })],
  })];
}

// ---------- 🧴 Products (SKN-1) ----------
async function productsTab() {
  let products = [];
  let editingId = null;
  const morningBox = el('div');
  const eveningBox = el('div');
  const finishedBox = el('div');
  const finishedCard = card({ module: 'skincare', children: [finishedBox] });
  let editShown = false; // a morning + evening product shows its edit boxes only once

  // Add a product
  const addFields = productFields();
  const addForm = el('form', { className: 'stack', novalidate: true }, [
    ...addFields.nodes,
    button({ label: 'Add product', icon: 'plus', variant: 'primary', type: 'submit', block: true }),
  ]);
  addForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { data, error } = addFields.read();
    if (error) { addFields.showError(error); return; }
    await add('skinProducts', { ...data, startedDate: null, active: true });
    addFields.reset();
    toast({ message: `Added “${data.name}” 🧴` });
    await refresh();
  });

  function editRow(p) {
    const fields = productFields(p);
    const form = el('form', { className: 'stack', novalidate: true }, [
      ...fields.nodes,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { editingId = null; draw(); } }),
        button({ label: 'Save', variant: 'primary', type: 'submit' }),
      ]),
      p.active === false
        ? button({ label: '🧴 Use it again', variant: 'secondary', block: true, onClick: () => setActive(p, true) })
        : button({ label: '✓ Mark as finished', variant: 'secondary', block: true, onClick: () => setActive(p, false) }),
      button({ label: 'Delete product', icon: 'trash', variant: 'danger', block: true, onClick: () => deleteProduct(p) }),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const { data, error } = fields.read();
      if (error) { fields.showError(error); return; }
      await update('skinProducts', p.id, data);
      editingId = null;
      toast({ message: 'Saved ✨' });
      await refresh();
    });
    return el('li', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [form])]);
  }

  async function deleteProduct(p) {
    const removed = await remove('skinProducts', p.id);
    if (editingId === p.id) editingId = null;
    await refresh();
    if (!removed) return;
    toast({
      message: `Deleted “${removed.name}”`,
      actionLabel: 'Undo',
      onAction: async () => {
        await restore('skinProducts', removed);
        if (finishedBox.isConnected) await refresh();
      },
    });
  }

  async function setActive(p, active) {
    await update('skinProducts', p.id, { active });
    if (editingId === p.id) editingId = null;
    await refresh();
    toast({
      message: active ? `“${p.name}” is back in your routine 🧴` : `“${p.name}” moved to Finished ✓`,
      actionLabel: 'Undo',
      onAction: async () => {
        await update('skinProducts', p.id, { active: !active });
        if (finishedBox.isConnected) await refresh();
      },
    });
  }

  // SKN-4: 🛒 one tap makes the ✅ Task "🧴 Buy <name>" (Undo), or says it's already on the list.
  async function runningLow(p) {
    const { task, existing, undo } = await addRunningLow(p);
    if (existing) {
      toast({ message: `“${task.title}” is already on your tasks list ✅`, actionLabel: 'Open tasks', onAction: () => { location.hash = '#/tasks'; } });
      return;
    }
    toast({ message: `Added “${task.title}” to ✅ Tasks`, actionLabel: 'Undo', onAction: () => undo() });
  }

  function productRow(p) {
    if (p.id === editingId && !editShown) { editShown = true; return editRow(p); }
    const actions = [button({ icon: 'trash', variant: 'ghost', ariaLabel: `Delete ${p.name}`, onClick: () => deleteProduct(p) })];
    if (p.active !== false) {
      actions.unshift(button({ label: '🛒', variant: 'ghost', ariaLabel: `Running low on ${p.name}: add to tasks`, onClick: () => runningLow(p) }));
    }
    const row = listItem({
      title: p.name,
      subtitle: productSubtitle(p),
      onClick: () => { editingId = p.id; draw(); },
      actions,
    });
    const alert = expiryAlert(p, today());
    if (alert) row.querySelector('.list-item__main').append(el('div', { className: 'list-item__subtitle skin-warn', text: `${alert.emoji} ${alert.when[0].toUpperCase()}${alert.when.slice(1)}` }));
    if (p.note) row.querySelector('.list-item__main').append(el('div', { className: 'list-item__subtitle', text: `📝 ${p.note}` }));
    return row;
  }

  function draw() {
    editShown = false;
    const active = products.filter((p) => p.active !== false).sort(byRoutine);
    const finished = products.filter((p) => p.active === false).sort((a, b) => a.name.localeCompare(b.name));
    const morning = active.filter((p) => p.when === 'am' || p.when === 'both');
    const evening = active.filter((p) => p.when === 'pm' || p.when === 'both');
    morningBox.replaceChildren(morning.length
      ? list(morning.map(productRow))
      : emptyState({ emoji: '☀️', title: 'No morning products yet', text: 'Add one below.' }));
    eveningBox.replaceChildren(evening.length
      ? list(evening.map(productRow))
      : emptyState({ emoji: '🌙', title: 'No evening products yet', text: 'Add one below.' }));
    finishedBox.replaceChildren(finished.length
      ? el('details', { className: 'settings-details', open: finished.some((p) => p.id === editingId) }, [
        el('summary', { text: `✓ Finished products (${finished.length})` }),
        list(finished.map(productRow)),
      ])
      : '');
    show(finishedCard, finished.length > 0);
  }

  async function refresh() {
    products = await listAll('skinProducts');
    draw();
  }
  await refresh();

  return [
    card({ title: 'Morning routine', module: 'skincare', children: [morningBox] }),
    card({ title: 'Evening routine', module: 'skincare', children: [eveningBox] }),
    finishedCard,
    card({ title: 'Add a product', module: 'skincare', children: [addForm] }),
  ];
}
