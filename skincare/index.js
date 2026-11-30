// 🧴 Skincare module screens.
// Tabs: ☀️ Today, 🧴 Products, 📊 Insights, 📸 Photos ("#/skincare/<tab>").
// SKN-1: 🧴 Products: add / edit / delete (Undo), mark a product finished (kept for history) or use it again.
// SKN-2: ☀️ Today: 1-tap AM / PM done, tap a product to untick (skipped), Undo. Skin check (SKN-3), Insights (SKN-6) and Photos (SKN-7) come later; their tabs show a short note for now.
import { el, card, button, input, list, listItem, emptyState, toast } from '../core/ui.js';
import { add, update, remove, restore, list as listAll } from '../core/storage.js';
import { today, formatDate } from '../core/dates.js';
import { formatNumber } from '../core/format.js';
import { SLOTS, loadDay, markSlotDone, toggleProduct } from '../core/skincare.js';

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

  async function draw() {
    const data = await loadDay(day);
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
  await draw();
  return cards;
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

  function productRow(p) {
    if (p.id === editingId && !editShown) { editShown = true; return editRow(p); }
    const row = listItem({
      title: p.name,
      subtitle: productSubtitle(p),
      onClick: () => { editingId = p.id; draw(); },
      actions: [button({ icon: 'trash', variant: 'ghost', ariaLabel: `Delete ${p.name}`, onClick: () => deleteProduct(p) })],
    });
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
