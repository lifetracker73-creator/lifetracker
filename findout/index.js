// ⏳ Find Out (FO-1 … FO-10): life in weeks, your time = your money, screen time reality.
// Tabs: 🗓️ Life, 💰 Time = ₹, 📱 Screen, ⚙️ Settings ("#/findout/<tab>").
// Every personal number is typed in by the user and saved only on the phone (and their own Sheet).
// The maths lives in core/findout.js (shared with Home and the app start).
import { el, card, button, input, toast, progressBar, list as uiList, listItem, emptyState } from '../core/ui.js';
import { list, add, update, remove, restore } from '../core/storage.js';
import { today, formatDate } from '../core/dates.js';
import { formatMoney, formatNumber, parseMoney } from '../core/format.js';
import * as fo from '../core/findout.js';

const TABS = [['life', '🗓️ Life'], ['money', '💰 Time = ₹'], ['screen', '📱 Screen'], ['settings', '⚙️ Settings']];

const n1 = (v) => formatNumber(v, 1);
const blank = (v) => v === null || v === undefined || v === '';
const note = (text) => el('p', { className: 'progress-note', text });

export async function render(root, { path = [] } = {}) {
  const page = el('div', { className: 'mod-findout stack' });
  root.append(page);
  let tab = TABS.some(([k]) => k === path[0]) ? path[0] : 'life';

  // Everything the tabs need, read fresh each time a tab is drawn.
  async function load() {
    const [profile, settings, expenses, screens, categories, sleepAvg] = await Promise.all([
      fo.loadProfile(), fo.loadSettings(), list('findoutExpenses'), fo.screenUpdates(), list('categories'),
      fo.sleepAverageHours(),
    ]);
    // Sleep falls back to the 😴 Sleep log average when it hasn't been typed in (FO-3).
    const hours = { ...(profile?.hours || {}) };
    const sleepFromLog = blank(hours.sleep) && sleepAvg != null;
    if (sleepFromLog) hours.sleep = sleepAvg;
    return { profile, view: { ...(profile || {}), hours }, sleepFromLog, settings, expenses, screens, categories, sleepAvg };
  }

  const buttons = TABS.map(([key, label]) => {
    const b = button({ label, variant: key === tab ? 'primary' : 'secondary', onClick: () => { history.replaceState(null, '', `#/findout/${key}`); show(key); } });
    b.dataset.tab = key;
    return b;
  });
  const body = el('div', { className: 'stack' });
  page.append(el('div', { className: 'btn-row btn-row--grid', role: 'group', 'aria-label': 'Find Out view' }, buttons), body);

  let ticket = 0;
  async function show(key) {
    tab = key;
    const mine = ++ticket;
    for (const b of buttons) {
      const on = b.dataset.tab === key;
      b.classList.toggle('btn--primary', on);
      b.classList.toggle('btn--secondary', !on);
      b.setAttribute('aria-pressed', String(on));
    }
    const data = await load();
    if (mine !== ticket) return;
    const draw = { life: lifeTab, money: moneyTab, screen: screenTab, settings: settingsTab }[key];
    body.replaceChildren(...await draw(data, () => show(tab)));
  }
  await show(tab);
}

// ---------- 🗓️ Life (FO-2, FO-3) ----------

const goSettings = () => el('a', { className: 'btn btn--secondary btn--block', href: '#/findout/settings' }, [
  el('span', { text: '⚙️ Open Find Out settings' }),
]);

function lifeTab(data) {
  const { view, settings, sleepFromLog } = data;
  const life = fo.lifeWeeks(view);
  const cards = [];
  if (settings.hideCountdown) {
    cards.push(card({ title: 'Life in weeks', module: 'findout', children: [
      note('The life countdown is hidden. You can show it again in ⚙️ Settings.'),
    ] }));
  } else if (!life) {
    cards.push(card({ title: 'Life in weeks', module: 'findout', children: [el('div', { className: 'stack' }, [
      el('p', { className: 'muted', text: 'See your whole life as little dots, one for every week, and how many wonderful weeks are still ahead of you.' }),
      goSettings(),
    ])] }));
  } else {
    cards.push(lifeCard(life));
  }
  cards.push(daysCard(view, settings.hideCountdown ? null : life, sleepFromLog));
  return cards;
}

// FO-2: weeks lived, weeks ahead and the dot grid.
function lifeCard(life) {
  const box = el('div', { className: 'chart-box' });
  const canvas = el('canvas', {
    role: 'img',
    'aria-label': `Life grid: ${formatNumber(life.gridYears)} rows of 52 weeks. ${formatNumber(life.lived)} weeks lived, ${formatNumber(life.ahead)} weeks ahead.`,
  });
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  box.style.height = 'auto';
  box.append(canvas);
  const drawLater = () => requestAnimationFrame(() => drawGrid(canvas, life));
  drawLater();
  const onTheme = () => { if (canvas.isConnected) drawLater(); else document.removeEventListener('appearancechange', onTheme); };
  document.addEventListener('appearancechange', onTheme);
  const ahead = life.ahead;
  const cheer = ahead > 0
    ? `That's about ${n1(life.yearsAhead)} years of mornings, people and adventures. Make this week a good one 🌱`
    : 'Every week from here is a bonus week. Enjoy it 🌟';
  return card({ title: 'Life in weeks', module: 'findout', children: [el('div', { className: 'stack' }, [
    el('p', { className: 'progress-stats' }, [
      el('span', { className: 'progress-stats__amount', text: `${formatNumber(ahead)} weeks ahead of you ✨` }),
    ]),
    note(`You've already lived ${formatNumber(life.lived)} weeks, full of stories.`),
    note(cheer),
    box,
    note('Each dot is one week, each row one year. Filled dots are weeks lived; the glowing one is this week.'),
  ])] });
}

// One soft dot per week: filled = lived, ring = this week, faint = ahead. Redrawn on theme change.
function drawGrid(canvas, life) {
  const width = canvas.clientWidth || 300;
  const cols = 52;
  const gap = width / cols;
  const r = Math.max(1.2, gap * 0.36);
  const rows = life.gridYears;
  const height = Math.ceil(rows * gap);
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const css = getComputedStyle(canvas);
  const accent = css.getPropertyValue('--accent').trim() || '#b5e6df';
  const text = css.getPropertyValue('--color-text').trim() || '#333';
  const faint = css.getPropertyValue('--color-text-muted').trim() || '#999';
  const filled = life.gridFilled;
  for (let i = 0; i < rows * cols; i++) {
    const x = (i % cols) * gap + gap / 2;
    const y = Math.floor(i / cols) * gap + gap / 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (i < filled) {
      ctx.fillStyle = accent;
      ctx.fill();
    } else if (i === filled) {
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.lineWidth = Math.max(1, r * 0.6);
      ctx.strokeStyle = text;
      ctx.stroke();
    } else {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = faint;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

// FO-3: where the hours of a day go, and the truly free time left.
function daysCard(view, life, sleepFromLog) {
  const share = fo.activityShare(view, life ? life.ahead : null);
  if (!share.rows.length) {
    return card({ title: 'Where your days go', module: 'findout', children: [el('div', { className: 'stack' }, [
      el('p', { className: 'muted', text: 'Add your average hours for sleep, getting ready, travel, chores, cooking and work to see how much truly free time you have.' }),
      goSettings(),
    ])] });
  }
  const rows = share.rows.map((r) => el('div', { className: 'stack' }, [
    el('div', { className: 'list-item__title', text: `${r.label}: ${n1(r.hours)} h a day` }),
    progressBar({ value: r.hours, max: 24, label: r.label }),
    note([
      `${formatNumber(r.pct, 0)}% of every day`,
      r.weeks != null ? `about ${formatNumber(Math.round(r.weeks))} of your weeks ahead` : '',
      r.key === 'sleep' && sleepFromLog ? 'from your 😴 Sleep log' : '',
    ].filter(Boolean).join(' · ')),
  ]));
  const free = el('div', { className: 'highlight' }, [
    el('span', { className: 'highlight__emoji', 'aria-hidden': 'true', text: '✨' }),
    el('p', { className: 'highlight__text', text: share.over
      ? `These add up to ${n1(share.used)} hours, more than a day has 😊 Please check them in ⚙️ Settings.`
      : `Truly free: ${n1(share.freeHours)} h a day (${formatNumber(share.freePct, 0)}%)${share.freeWeeks != null
        ? `. That's about ${formatNumber(Math.round(share.freeWeeks))} truly free weeks ahead, all yours to spend 💛` : ' 💛'}` }),
  ]);
  return card({ title: 'Where your days go', module: 'findout', children: [el('div', { className: 'stack' }, [...rows, free])] });
}

// ---------- 💰 Time = ₹ (FO-4, FO-5, FO-6) ----------

const money = (paise) => formatMoney(Math.round(paise));
// Small amounts (e.g. per hour of life) keep their paise: ₹0.69.
const smallMoney = (paise) => (Math.round(paise) < 10000 ? formatMoney(Math.round(paise), { decimals: true }) : money(paise));
const PAY = [['UPI', 'UPI'], ['cash', 'Cash'], ['card', 'Card'], ['other', 'Other']];

function freqText(e) {
  if (e.frequency === 'custom') {
    const every = Number(e.customEvery) || 0;
    const unit = fo.CUSTOM_UNITS[e.customUnit] || 'months';
    return every === 1 ? `every ${unit.replace(/s$/, '')}` : `every ${formatNumber(every)} ${unit}`;
  }
  return { monthly: 'a month', quarterly: 'every 3 months', yearly: 'a year' }[e.frequency] || 'a month';
}

function moneyTab(data, redraw) {
  const { view: p, expenses, categories } = data;
  const hourly = fo.hourlyPaise(p);
  const cards = [hourlyCard(p, hourly)];
  cards.push(expensesCard({ p, hourly, expenses, categories, redraw }));
  if (expenses.length) cards.push(totalCard(p, hourly, expenses));
  return cards;
}

// FO-4: hourly salary with the formula in simple words.
function hourlyCard(p, hourly) {
  if (!hourly) {
    return card({ title: 'Your hourly salary', module: 'findout', children: [el('div', { className: 'stack' }, [
      el('p', { className: 'muted', text: 'Add your monthly salary, working days and hours in ⚙️ Settings to see what one hour of your work is worth, and how long you work to pay for things.' }),
      goSettings(),
    ])] });
  }
  const days = fo.workingDaysPerYear(p);
  const off = Number(p.offDaysPerYear) || 0;
  return card({ title: 'Your hourly salary', module: 'findout', children: [el('div', { className: 'stack' }, [
    el('p', { className: 'progress-stats' }, [
      el('span', { className: 'progress-stats__amount', text: `${smallMoney(hourly)} an hour` }),
    ]),
    note(`Working days a year: ${formatNumber(p.workDaysPerWeek)} days × 52 weeks${off ? ` − ${formatNumber(off)} holidays & leave` : ''} = ${formatNumber(days)} days.`),
    note(`Hourly salary: ${money(p.salaryPaise)} × 12 months ÷ (${formatNumber(days)} days × ${n1(p.workHoursPerDay)} hours) = ${smallMoney(hourly)} an hour.`),
  ])] });
}

// FO-5: recurring expenses with their real cost in time.
function expensesCard({ p, hourly, expenses, categories, redraw }) {
  const catName = new Map(categories.map((c) => [c.id, `${c.icon || ''} ${c.name}`.trim()]));
  const box = el('div', { className: 'stack' });
  const sorted = [...expenses].sort((a, b) => fo.monthlyPaise(b) - fo.monthlyPaise(a));
  let editing = null; // id, 'new' or null

  function draw() {
    const rows = sorted.map((e) => {
      if (editing === e.id) return el('li', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [expenseForm(e)])]);
      const nums = fo.expenseNumbers(fo.monthlyPaise(e), hourly);
      const work = nums.workMinutesPerMonth != null ? `${fo.workTimeText(nums.workMinutesPerMonth, p.workHoursPerDay)} of work a month` : '';
      const due = e.addToMoney ? fo.nextDue(e, today(), e.postedUntil) : null;
      const row = listItem({
        title: `${e.name} · ${money(e.amountPaise)} ${freqText(e)}`,
        subtitle: [
          `${money(nums.perMonth)} a month · ${smallMoney(nums.perDay)} a day · ${smallMoney(nums.perHour)} per hour of life`,
          work ? `⏱️ ${work}` : '',
          catName.get(e.categoryId) || '',
          e.addToMoney ? `💸 Into Money${due ? ` · next ${formatDate(due)}` : ''}` : '',
        ].filter(Boolean).join(' · '),
        onClick: () => { editing = e.id; draw(); },
        actions: [button({ icon: 'trash', variant: 'ghost', ariaLabel: `Delete ${e.name}`, onClick: () => removeExpense(e) })],
      });
      row.classList.add('list-item--wrap');
      return row;
    });
    box.replaceChildren(
      editing === 'new' ? expenseForm(null) : button({ label: '+ Add a recurring expense', variant: 'primary', block: true, onClick: () => { editing = 'new'; draw(); } }),
      rows.length ? uiList(rows) : emptyState({ emoji: '🔁', title: 'No recurring expenses yet', text: 'Add rent, phone, internet, streaming, insurance… and see what they cost in hours of your life.' }),
    );
  }

  async function removeExpense(e) {
    const gone = await remove('findoutExpenses', e.id);
    toast({ message: `Deleted ${e.name}. Expenses already in 💸 Money stay there.`, actionLabel: 'Undo', onAction: async () => { await restore('findoutExpenses', gone); redraw(); } });
    redraw();
  }

  function expenseForm(e) {
    const name = input({ label: 'Name', value: e?.name || '', placeholder: 'e.g. Internet' });
    const amount = input({ label: 'Amount (₹)', value: e ? String(e.amountPaise / 100) : '', inputmode: 'decimal', placeholder: 'e.g. 500' });
    const freq = input({ label: 'How often', type: 'select', value: e?.frequency || 'monthly', options: Object.entries(fo.FREQUENCIES).map(([value, label]) => ({ value, label })) });
    const every = numberField({ label: 'Every', value: e?.customEvery ?? 2, min: 1, max: 999, step: 1, whole: true });
    const unit = input({ label: 'Days, weeks or months', type: 'select', value: e?.customUnit || 'months', options: Object.entries(fo.CUSTOM_UNITS).map(([value, label]) => ({ value, label })) });
    const custom = el('div', { className: 'field-grid' }, [every, unit]);
    const catOptions = [{ value: '', label: 'No category' }, ...categories.map((c) => ({ value: c.id, label: catName.get(c.id) }))];
    const cat = input({ label: 'Category', type: 'select', value: e?.categoryId || '', options: catOptions, hint: categories.length ? '' : 'Categories come from 💸 Money: open Money once to make them.' });
    const toMoney = input({ label: 'Add to 💸 Money on its due date', type: 'select', value: e?.addToMoney ? 'yes' : 'no', options: [{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }] });
    const first = input({ label: 'Due date (first or next)', type: 'date', value: e?.firstDue || today(), hint: 'Old dates are never added: it starts from the next due date.' });
    const pay = input({ label: 'Paid by', type: 'select', value: e?.paymentMethod || 'UPI', options: PAY.map(([value, label]) => ({ value, label })) });
    const moneyBox = el('div', { className: 'stack' }, [first, pay]);
    const sync = () => {
      custom.hidden = freq.input.value !== 'custom';
      moneyBox.hidden = toMoney.input.value !== 'yes';
    };
    freq.input.addEventListener('change', sync);
    toMoney.input.addEventListener('change', sync);
    sync();
    const form = el('form', { className: 'stack', novalidate: true }, [
      name, amount, freq, custom, cat, toMoney, moneyBox,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { editing = null; draw(); } }),
        button({ label: 'Save', variant: 'primary', type: 'submit' }),
      ]),
    ]);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nameText = name.input.value.trim();
      name.setError(nameText ? '' : 'Please give it a name.');
      const paise = parseMoney(amount.input.value.trim());
      amount.setError(paise && paise > 0 ? '' : 'Please type an amount like 500 or 1,499.');
      const isCustom = freq.input.value === 'custom';
      const ev2 = isCustom ? every.read(true) : { ok: true, value: null };
      const on = toMoney.input.value === 'yes';
      const due = first.input.value;
      first.setError(on && !/^\d{4}-\d{2}-\d{2}$/.test(due) ? 'Please pick a date.' : '');
      if (!nameText || !paise || paise <= 0 || !ev2.ok || (on && !/^\d{4}-\d{2}-\d{2}$/.test(due))) return;
      const values = {
        name: nameText.slice(0, 80), amountPaise: paise, frequency: freq.input.value,
        customEvery: isCustom ? ev2.value : null, customUnit: isCustom ? unit.input.value : null,
        categoryId: cat.input.value, addToMoney: on, firstDue: on ? due : (e?.firstDue || ''),
        paymentMethod: on ? pay.input.value : (e?.paymentMethod || ''),
      };
      // FO-6: switching on (or changing the schedule) never adds old dates: start after the last one before today.
      const scheduleChanged = !e || !e.addToMoney || e.firstDue !== values.firstDue || e.frequency !== values.frequency
        || e.customEvery !== values.customEvery || e.customUnit !== values.customUnit;
      if (on && scheduleChanged) values.postedUntil = fo.startPostedUntil(values);
      if (!on) values.postedUntil = e?.postedUntil || '';
      if (e) await update('findoutExpenses', e.id, values);
      else await add('findoutExpenses', values);
      const added = on ? await fo.postDueExpenses() : 0;
      toast({ message: added ? `Saved ✅ ${added} added to 💸 Money for today` : 'Saved ✅' });
      editing = null;
      redraw();
    });
    queueMicrotask(() => name.input.focus());
    return form;
  }

  draw();
  return card({ title: 'Recurring expenses', module: 'findout', children: [box] });
}

// FO-5: totals and the "working days" insight.
function totalCard(p, hourly, expenses) {
  const perMonth = expenses.reduce((s, e) => s + fo.monthlyPaise(e), 0);
  const nums = fo.expenseNumbers(perMonth, hourly);
  const lines = [
    note(`${money(nums.perMonth)} a month · ${money(nums.perYear)} a year · ${smallMoney(nums.perDay)} a day · ${smallMoney(nums.perHour)} for every hour of your life.`),
  ];
  const highlights = [];
  if (hourly && Number(p.workHoursPerDay) > 0) {
    const workDays = nums.perMonth / (hourly * Number(p.workHoursPerDay));
    const pct = (nums.perMonth / Number(p.salaryPaise)) * 100;
    highlights.push(['🗓️', `Your fixed costs take ${n1(workDays)} working ${workDays >= 0.95 && workDays < 1.05 ? 'day' : 'days'} every month (${fo.workTimeText(nums.workMinutesPerMonth, p.workHoursPerDay)} of work).`]);
    highlights.push(['💰', `That's ${formatNumber(pct, 0)}% of your salary.${pct < 100 ? ` The other ${formatNumber(100 - pct, 0)}% is yours to save, spend and enjoy 🌱` : ''}`]);
  } else {
    lines.push(note('Add your salary in ⚙️ Settings to see how many working days these take.'));
  }
  return card({ title: 'All together', module: 'findout', children: [el('div', { className: 'stack' }, [
    el('p', { className: 'progress-stats' }, [el('span', { className: 'progress-stats__amount', text: `${money(nums.perMonth)} a month` })]),
    ...lines,
    ...highlights.map(([emoji, text]) => el('div', { className: 'highlight' }, [
      el('span', { className: 'highlight__emoji', 'aria-hidden': 'true', text: emoji }),
      el('p', { className: 'highlight__text', text }),
    ])),
  ])] });
}

// ---------- 📱 Screen (FO-7, FO-8, FO-9) ----------

async function screenTab() {
  return [card({ title: 'Screen time reality', module: 'findout', children: [note('Coming soon ✨')] })];
}

// ---------- ⚙️ Settings (FO-1): every input, editable anytime ----------

// A number box that reads back as a number (or null when empty). Gives an error text, or ''.
function numberField({ label, value, min, max, step = 'any', hint, placeholder, whole = false }) {
  const f = input({ label, type: 'number', value: blank(value) ? '' : String(value), min, max, step, hint, placeholder, inputmode: whole ? 'numeric' : 'decimal' });
  f.read = (required = false) => {
    const text = f.input.value.trim();
    if (!text) {
      f.setError(required ? 'Please fill this in.' : '');
      return { value: null, ok: !required };
    }
    const v = Number(text);
    const bad = !Number.isFinite(v) || v < min || v > max || (whole && !Number.isInteger(v));
    f.setError(bad ? `Please type a ${whole ? 'whole ' : ''}number from ${formatNumber(min)} to ${formatNumber(max)}.` : '');
    return { value: bad ? null : v, ok: !bad };
  };
  return f;
}

function settingsTab(data, redraw) {
  const { profile, settings, sleepAvg } = data;
  const p = profile || {};
  const hours = p.hours || {};

  // ---- 🗓️ About you (Part A) ----
  const birth = input({ label: 'Date of birth', type: 'date', value: p.birthDate || '' });
  birth.input.max = today();
  const age = numberField({ label: 'Age I expect to live to', value: p.expectAge, min: 1, max: 120, step: 1, whole: true, hint: 'A hopeful guess, e.g. 85' });
  const hourFields = fo.ACTIVITIES.map((a) => {
    let value = hours[a.key];
    let hint = '';
    if (a.key === 'sleep' && blank(value) && sleepAvg != null) {
      value = sleepAvg;
      hint = `From your 😴 Sleep log (30-day average). Change it if you like.`;
    } else if (a.key === 'sleep' && sleepAvg != null) {
      hint = `Your 😴 Sleep log says ${n1(sleepAvg)} h.`;
    }
    if (a.key === 'work') {
      const avg = fo.workHoursPerDayAverage(p);
      if (avg != null) hint = `From your work hours, about ${n1(avg)} h a day across the whole year.`;
    }
    const f = numberField({ label: `${a.label} (h)`, value, min: 0, max: 24, step: 0.25, hint });
    f.key = a.key;
    return f;
  });
  const workFill = (() => {
    const avg = fo.workHoursPerDayAverage(p);
    const workField = hourFields.find((f) => f.key === 'work');
    if (avg == null || !blank(hours.work)) return null;
    return button({ label: `💼 Use ${n1(avg)} h for work`, variant: 'ghost', onClick: () => { workField.input.value = String(avg); } });
  })();
  const lifeMsg = el('p', { className: 'muted', role: 'status' });
  const saveLife = button({ label: 'Save', variant: 'primary', block: true, type: 'submit' });
  const lifeForm = el('form', { className: 'stack', novalidate: true }, [
    birth, age,
    el('p', { className: 'settings-note', text: 'Optional: your average hours a day for each (h = hours; blank = not counted).' }),
    el('div', { className: 'field-grid' }, hourFields),
    workFill, saveLife, lifeMsg,
  ]);
  lifeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = birth.input.value;
    const bOk = !b || (/^\d{4}-\d{2}-\d{2}$/.test(b) && b <= today() && b >= '1900-01-01');
    birth.setError(bOk ? '' : 'Please pick a date in the past.');
    const a = age.read();
    const hs = hourFields.map((f) => [f.key, f.read()]);
    if (!bOk || !a.ok || hs.some(([, r]) => !r.ok)) return;
    const newHours = Object.fromEntries(hs.map(([k, r]) => [k, r.value]));
    const total = Object.values(newHours).reduce((s, v) => s + (v || 0), 0);
    if (total > 24) { lifeMsg.textContent = `These add up to ${n1(total)} hours, more than a day has 😊 Please check them.`; return; }
    if (a.value != null && b && Number(b.slice(0, 4)) + a.value < Number(today().slice(0, 4))) {
      age.setError('That age is already behind you. Pick a bigger, hopeful number 🌱');
      return;
    }
    await fo.saveProfile({ birthDate: b || '', expectAge: a.value, hours: newHours });
    toast({ message: 'Saved ✅' });
    redraw();
  });

  // ---- 💰 Work & salary (Part B) ----
  const salary = input({ label: 'Monthly salary (₹)', value: blank(p.salaryPaise) ? '' : String(p.salaryPaise / 100), inputmode: 'decimal', placeholder: 'e.g. 50000', hint: 'Only saved on this phone and your own Google Sheet.' });
  const workDays = numberField({ label: 'Working days a week', value: p.workDaysPerWeek, min: 1, max: 7, step: 1, whole: true, placeholder: 'e.g. 5' });
  const offDays = numberField({ label: 'Holidays + leave a year (days)', value: p.offDaysPerYear, min: 0, max: 300, step: 1, whole: true, placeholder: 'e.g. 20' });
  const workHours = numberField({ label: 'Working hours a day', value: p.workHoursPerDay, min: 0.5, max: 24, step: 0.25, placeholder: 'e.g. 8' });
  const moneyMsg = el('p', { className: 'muted', role: 'status' });
  const moneyForm = el('form', { className: 'stack', novalidate: true }, [
    salary, el('div', { className: 'field-grid' }, [workDays, offDays]), workHours,
    button({ label: 'Save', variant: 'primary', block: true, type: 'submit' }), moneyMsg,
  ]);
  moneyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = salary.input.value.trim();
    const paise = text ? parseMoney(text) : null;
    salary.setError(text && paise == null ? 'Please type an amount like 50000 or 50,000.' : '');
    const d = workDays.read();
    const o = offDays.read();
    const h = workHours.read();
    if ((text && paise == null) || !d.ok || !o.ok || !h.ok) return;
    if (d.value != null && o.value != null && d.value * 52 - o.value <= 0) {
      offDays.setError('That leaves no working days in the year. Please check it.');
      return;
    }
    await fo.saveProfile({ salaryPaise: paise, workDaysPerWeek: d.value, offDaysPerYear: o.value, workHoursPerDay: h.value });
    toast({ message: 'Saved ✅' });
    redraw();
  });

  // ---- 🗓️ Life countdown and 📱 reminder (settings, not synced) ----
  const yesNo = (label, value, hint) => input({ label, type: 'select', value: value ? 'yes' : 'no', hint, options: [{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }] });
  const hide = yesNo('Hide the life countdown', settings.hideCountdown, 'Hides weeks lived, weeks ahead and the dot grid everywhere, Home too.');
  const remind = yesNo('Weekly screen time reminder', settings.screenReminder, 'A nudge on that day if you haven\'t updated for a week (shows when the app is open or recently used).');
  const day = input({ label: 'Reminder day', type: 'select', value: settings.reminderDay, options: fo.DAYS.map((d) => ({ value: d, label: fo.DAY_NAMES[d] })) });
  day.hidden = !settings.screenReminder;
  const saveSetting = async (values) => {
    await fo.saveSettingsValues(values);
    toast({ message: 'Saved ✅' });
  };
  hide.input.addEventListener('change', () => saveSetting({ hideCountdown: hide.input.value === 'yes' }));
  remind.input.addEventListener('change', async () => {
    const on = remind.input.value === 'yes';
    day.hidden = !on;
    await saveSetting({ screenReminder: on, lastNudged: '' });
    if (on) fo.askForNotifications();
  });
  day.input.addEventListener('change', () => saveSetting({ reminderDay: day.input.value, lastNudged: '' }));

  return [
    card({ title: 'About you', module: 'findout', children: [lifeForm] }),
    card({ title: 'Work & salary', module: 'findout', children: [
      el('p', { className: 'muted', text: 'Used to work out what an hour of your work is worth.' }), moneyForm,
    ] }),
    card({ title: 'Choices', module: 'findout', children: [el('div', { className: 'stack' }, [hide, remind, day])] }),
  ];
}
