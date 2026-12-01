// 💸 Money redesign (MON-R1…R6): the new pieces around the existing Money engine in index.js.
// Today: "Safe to Spend Today", savings rate, month left, 1-tap usual spends, ₹0 No-Spend Day (streak), joy tags.
// History: 7-day chart with 🎉 no-spend days, Worth-it vs Impulse, category / tag filters, "Log today".
// Budgets: category envelopes with sliders, recurring bills & subscriptions radar (Pay, + Add).
// Savings: savings jars with top-ups, 🧊 48-hour Impulse Cool-Off Vault ("Resisted! Move to Jar").
// Tools: ⚡ Reality (true daily / hourly cost of living), 🤝 Split, 🔄 IOU, 📊 Export (Excel, CSV, copy for Sheets).
// ➕ Spend: 💸 Expense / 💰 Income / 🧊 Freeze Buy.
import { el, button, card, pills, stepper, slider, bottomSheet, input, drawer, toast, barsChart, statPill, progressBar, metric } from '../core/ui.js';
import { add, update, remove, restore, list as listAll, listByDate, listByDateRange, getSettings, saveSettings } from '../core/storage.js';
import { today, addDays, nowTime, formatDate, formatTime, monthStart, monthEnd, dateRange, daysBetween } from '../core/dates.js';
import { formatMoney, formatNumber, parseMoney } from '../core/format.js';
import { quip, cheer, floatXp, bias, confetti } from '../core/fx.js';
import { getMe, saveMe, addBonusXp } from '../core/xp.js';
import { quickExpense, categoryId } from '../core/moneylink.js';
import * as fo from '../core/findout.js';
import { makeXlsx, saveFile } from '../core/xlsx.js';
import { excelOffSections } from '../core/sync.js';

const num = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v) || 0);
const sumPaise = (rows) => rows.reduce((s, e) => s + num(e.amountPaise), 0);
const MONTH_DAYS = 365.25 / 12;
export const JOY = [['worth', '✨ Worth it'], ['need', '🎯 Need'], ['impulse', '😅 Impulse']];
const METHODS = [['UPI', 'UPI'], ['card', 'Card'], ['cash', 'Cash']];
const DEFAULT_USUAL = [
  { emoji: '☕', label: 'Chai/Coffee', amountPaise: 2000, kind: 'food' },
  { emoji: '🛺', label: 'Auto/Cab', amountPaise: 10000, kind: 'transport' },
  { emoji: '🛒', label: 'Groceries', amountPaise: 50000, kind: 'groceries' },
  { emoji: '🍛', label: 'Lunch', amountPaise: 15000, kind: 'food' },
];

async function moneySettings() {
  const s = await getSettings('money', { usual: null, reality: {} });
  return { ...s, usual: Array.isArray(s.usual) && s.usual.length ? s.usual : DEFAULT_USUAL };
}
const changed = () => document.dispatchEvent(new CustomEvent('moneychange'));

// ---------- the numbers ----------
export async function moneyFacts(day = today()) {
  const [monthRows, cats, incomes, profile, me] = await Promise.all([
    listByDateRange('expenses', monthStart(day), day), listAll('categories'),
    listByDateRange('incomes', monthStart(day), day).catch(() => []), fo.loadProfile(), getMe(),
  ]);
  const todaySpent = sumPaise(monthRows.filter((e) => e.date === day));
  const monthSpent = sumPaise(monthRows);
  const budget = cats.reduce((s, c) => s + num(c.monthlyBudgetPaise), 0);
  const income = sumPaise(incomes);
  const salary = num(profile?.salaryPaise);
  const base = budget || (salary ? Math.round(salary * 0.8) : 0);
  const daysLeft = daysBetween(day, monthEnd(day)) + 1;
  const before = monthSpent - todaySpent;
  const perDay = base ? Math.max(0, (base - before) / daysLeft) : null;
  const safeToday = perDay === null ? null : Math.round(perDay - todaySpent);
  const earned = income || salary;
  const savingsRate = earned ? Math.round(((earned - monthSpent) / earned) * 100) : null;
  // No-spend streak: claimed days in a row (today may still be open).
  const claimed = new Set(me.noSpendDays || []);
  let d = claimed.has(day) ? day : addDays(day, -1);
  let streak = 0;
  while (claimed.has(d)) { streak += 1; d = addDays(d, -1); }
  return { todaySpent, monthSpent, budget, base, monthLeft: base ? base - monthSpent : null, safeToday, perDay, savingsRate, income, salary, streak, claimedToday: claimed.has(day), cats };
}

// ---------- logging ----------
async function spend({ amountPaise, kind, category, note, paymentMethod = 'UPI', joy, from }) {
  const saved = await quickExpense({ amountPaise, kind, categoryIdValue: category, note, paymentMethod, ...(joy ? { joy } : {}) });
  floatXp(10, from);
  cheer(await quip('moneySpend'));
  bias('framing');
  changed();
  return saved;
}

async function claimNoSpend() {
  const day = today();
  if ((await listByDate('expenses', day)).length) { toast({ message: 'Some spending is logged today, so it can\'t be a ₹0 day. Still proud of you 💚' }); return; }
  const me = await getMe();
  await saveMe({ noSpendDays: [...new Set([...(me.noSpendDays || []), day])].slice(-400) });
  await addBonusXp(15);
  confetti();
  cheer(await quip('moneyNoSpend'));
  changed();
}

// ---------- 💸 Today ----------
export async function todayExtras(redraw) {
  const [f, s] = await Promise.all([moneyFacts(), moneySettings()]);
  const rows = (await listByDate('expenses', today())).sort((a, b) => (b.time || b.createdAt || '').localeCompare(a.time || a.createdAt || ''));
  const catText = (id) => { const c = f.cats.find((x) => x.id === id); return c ? `${c.icon} ${c.name}` : ''; };
  const hero = el('section', { className: 'card money-hero' }, [
    el('p', { className: 'eyebrow', text: 'Safe to spend today' }),
    el('p', { className: 'money-hero__big', text: f.safeToday === null ? '—' : formatMoney(Math.max(0, f.safeToday)) }),
    el('p', { className: 'muted', text: f.safeToday === null ? 'Set category budgets (Budgets tab) or your salary (Tools → Reality) to see this.'
      : f.safeToday >= 0 ? `Still comfortably inside today's ${formatMoney(Math.round(f.perDay))} share 🌿` : `A little over today's share — tomorrow resets gently 💚` }),
    el('div', { className: 'metric-row' }, [
      el('div', { className: 'mini-card' }, [metric({ value: f.savingsRate === null ? '—' : `${f.savingsRate}%`, label: 'Savings rate' })]),
      el('div', { className: 'mini-card' }, [metric({ value: f.monthLeft === null ? '—' : formatMoney(Math.max(0, f.monthLeft)), label: 'Month left' })]),
      el('div', { className: 'mini-card' }, [metric({ value: formatMoney(f.todaySpent), label: 'Spent today' })]),
    ]),
  ]);
  const usual = el('div', { className: 'preset-grid' }, s.usual.map((u) => el('button', {
    type: 'button', className: 'preset', 'aria-label': `${u.label} ${formatMoney(u.amountPaise)}`,
    onClick: async (e) => { await spend({ amountPaise: u.amountPaise, kind: u.kind, note: u.label, from: e.currentTarget }); redraw(); },
  }, [el('span', { className: 'preset__emoji', text: u.emoji }), el('span', { text: u.label }), el('span', { className: 'preset__sub', text: formatMoney(u.amountPaise) })])));
  const noSpend = el('div', { className: 'nospend' }, [
    button({
      label: f.claimedToday ? '🎉 ₹0 day claimed' : '🎉 Claim ₹0 No-Spend Day', variant: f.claimedToday ? 'secondary' : 'primary', disabled: f.claimedToday || rows.length > 0,
      onClick: async () => { await claimNoSpend(); redraw(); },
    }),
    statPill(`🔥 ${f.streak}-day no-spend streak`, { module: 'money' }),
  ]);
  const list = rows.length ? el('div', { className: 'stack' }, rows.map((e) => {
    const tags = pills({
      label: 'How did this spend feel?', small: true, value: e.joy || null,
      options: JOY.map(([v, l]) => ({ value: v, label: l })),
      onChange: async (v) => { await update('expenses', e.id, { joy: v }); bias('framing'); },
    });
    return el('div', { className: 'spend-row' }, [
      el('div', { className: 'spend-row__head' }, [
        el('strong', { text: formatMoney(e.amountPaise) }),
        el('span', { className: 'muted', text: [catText(e.category), e.note, e.time ? formatTime(e.time) : ''].filter(Boolean).join(' · ') }),
        e.linkedSource ? el('span', { className: 'stat-pill', text: e.linkedSource.type === 'medical' ? '🩺 Medical' : '🧴 Skincare' }) : null,
      ]),
      tags,
    ]);
  })) : el('p', { className: 'muted', text: 'Nothing spent yet today. A ₹0 day is a win too 🌿' });
  return [
    hero,
    card({ title: 'Usual spends · 1 tap', module: 'money', children: [el('div', { className: 'stack' }, [usual, noSpend])] }),
    card({ title: 'Today · how did it feel?', module: 'money', children: [list] }),
  ];
}

// ---------- 📜 History ----------
export async function historyExtras() {
  const from = addDays(today(), -29);
  const [rows, cats, me] = await Promise.all([listByDateRange('expenses', from, today()), listAll('categories'), getMe()]);
  const claimed = new Set(me.noSpendDays || []);
  let cat = 'all';
  let tag = 'all';
  let picked = today();
  const chartSlot = el('div');
  const ratio = el('div', { className: 'joy-ratio' });
  const dayBox = el('div', { className: 'stack' });
  const days = dateRange(addDays(today(), -6), today());
  const filtered = () => rows.filter((e) => (cat === 'all' || e.category === cat) && (tag === 'all' || (tag === 'none' ? !e.joy : e.joy === tag)));
  function paint() {
    const f = filtered();
    chartSlot.replaceChildren(barsChart({
      label: 'Spending, last 7 days', format: (v) => formatMoney(v * 100).replace('.00', ''),
      bars: days.map((d) => {
        const v = sumPaise(f.filter((e) => e.date === d)) / 100;
        return { key: d, label: formatDate(d, { weekday: true }).slice(0, 3), value: v, badge: !v ? (claimed.has(d) ? '🎉 0' : '0') : '' };
      }),
      selected: picked, onSelect: (b) => { picked = b.key; paintDay(); },
    }));
    const tagged = rows.filter((e) => e.joy);
    const worth = sumPaise(tagged.filter((e) => e.joy === 'worth'));
    const need = sumPaise(tagged.filter((e) => e.joy === 'need'));
    const imp = sumPaise(tagged.filter((e) => e.joy === 'impulse'));
    const total = worth + need + imp || 1;
    ratio.replaceChildren(
      el('div', { className: 'joy-ratio__bar' }, [
        el('span', { className: 'joy--worth', style: `width:${(worth / total) * 100}%` }),
        el('span', { className: 'joy--need', style: `width:${(need / total) * 100}%` }),
        el('span', { className: 'joy--impulse', style: `width:${(imp / total) * 100}%` }),
      ]),
      el('p', { className: 'muted', text: tagged.length ? `Last 30 days: ✨ ${formatMoney(worth)} worth it · 🎯 ${formatMoney(need)} need · 😅 ${formatMoney(imp)} impulse` : 'Tag spends on Today (✨ / 🎯 / 😅) to see how your money feels.' }),
    );
    paintDay();
  }
  function paintDay() {
    const f = filtered().filter((e) => e.date === picked);
    dayBox.replaceChildren(
      el('p', { className: 'eyebrow', text: `${formatDate(picked, { weekday: true })} · ${formatMoney(sumPaise(f))}${!f.length && claimed.has(picked) ? ' · 🎉 No-Spend Day' : ''}` }),
      ...(f.length ? f.map((e) => el('div', { className: 'list-item' }, [
        el('div', { className: 'list-item__main' }, [
          el('div', { className: 'list-item__title', text: `${formatMoney(e.amountPaise)}${e.joy ? ` ${JOY.find(([v]) => v === e.joy)[1].split(' ')[0]}` : ''}` }),
          el('div', { className: 'list-item__subtitle', text: [cats.find((c) => c.id === e.category)?.name, e.note].filter(Boolean).join(' · ') }),
        ]),
        el('div', { className: 'list-item__actions' }, [button({
          label: 'Log today', variant: 'secondary',
          onClick: async (ev) => { await spend({ amountPaise: e.amountPaise, category: e.category, note: e.note, paymentMethod: e.paymentMethod, from: ev.currentTarget }); },
        })]),
      ])) : [el('p', { className: 'muted', text: 'Nothing spent.' })]),
    );
  }
  const catPills = pills({ label: 'Category', small: true, value: 'all', options: [{ value: 'all', label: 'All' }, ...cats.map((c) => ({ value: c.id, label: `${c.icon} ${c.name}` }))], onChange: (v) => { cat = v; paint(); } });
  catPills.classList.add('pills--scroll');
  const tagPills = pills({ label: 'Feeling', small: true, value: 'all', options: [{ value: 'all', label: 'All tags' }, ...JOY.map(([v, l]) => ({ value: v, label: l }))], onChange: (v) => { tag = v; paint(); } });
  paint();
  return [
    card({ title: 'Last 7 days', module: 'money', children: [el('div', { className: 'stack' }, [catPills, tagPills, chartSlot, el('p', { className: 'muted', text: 'Tap a day to see what you spent. 🎉 marks a claimed No-Spend Day.' }), dayBox])] }),
    card({ title: 'Worth it vs Impulse', module: 'money', children: [ratio] }),
  ];
}

// ---------- 🧾 Budgets: envelopes + bills radar ----------
export async function budgetsExtras(redraw) {
  const day = today();
  const [cats, rows, bills] = await Promise.all([listAll('categories'), listByDateRange('expenses', monthStart(day), day), listAll('findoutExpenses')]);
  const envelopes = el('div', { className: 'stack' }, cats.map((c) => {
    const spent = sumPaise(rows.filter((e) => e.category === c.id));
    const limit = num(c.monthlyBudgetPaise);
    const bar = progressBar({ value: spent, max: limit || Math.max(spent, 1), label: `${c.name} spent` });
    const line = el('span', { className: 'muted' });
    const paint = (lim) => {
      bar.set(spent, lim || Math.max(spent, 1));
      line.textContent = lim ? `${formatMoney(spent)} of ${formatMoney(lim)} · ${spent > lim ? `${formatMoney(spent - lim)} over` : `${formatMoney(lim - spent)} left`}` : `${formatMoney(spent)} spent · no limit`;
    };
    paint(limit);
    const sl = slider({ min: 0, max: Math.max(2000000, limit * 2), step: 50000, value: limit, label: 'Monthly limit', format: (v) => (v ? formatMoney(v) : 'No limit') });
    sl.querySelector('input').addEventListener('input', () => paint(sl.value));
    sl.querySelector('input').addEventListener('change', async () => { await update('categories', c.id, { monthlyBudgetPaise: sl.value || null }); changed(); });
    return el('div', { className: 'envelope' }, [
      el('div', { className: 'envelope__head' }, [el('strong', { text: `${c.icon} ${c.name}` }), line]), bar,
      drawer({ summary: 'Change limit', children: [sl] }),
    ]);
  }));
  const radarRows = bills.map((b) => ({ b, due: fo.nextDue(b, addDays(day, -400), b.postedUntil || '') })).filter((x) => x.due)
    .sort((a, b) => a.due.localeCompare(b.due));
  const radar = el('div', { className: 'stack' }, radarRows.length ? radarRows.map(({ b, due }) => {
    const inDays = daysBetween(day, due);
    const status = inDays < 0 ? `⚠️ ${-inDays} day${inDays === -1 ? '' : 's'} overdue` : inDays === 0 ? '🔔 Due today' : `in ${inDays} day${inDays === 1 ? '' : 's'}`;
    return el('div', { className: `bill${inDays <= 3 ? ' bill--soon' : ''}` }, [
      el('div', { className: 'bill__main' }, [
        el('strong', { text: b.name }),
        el('span', { className: 'muted', text: `${formatMoney(b.amountPaise)} · ${b.frequency === 'custom' ? `every ${b.customEvery} ${b.customUnit}` : fo.FREQUENCIES[b.frequency] || 'Monthly'} · ${formatDate(due)}` }),
      ]),
      statPill(status),
      button({
        label: 'Pay', variant: 'primary',
        onClick: async () => {
          await add('expenses', { date: day, time: nowTime(), amountPaise: num(b.amountPaise), category: b.categoryId || await categoryId('bills'), paymentMethod: b.paymentMethod || 'UPI', note: `⏳ ${b.name}`, source: 'findout', findoutExpenseId: b.id });
          await update('findoutExpenses', b.id, { postedUntil: due });
          cheer(`🧾 ${b.name} paid and logged`);
          floatXp(10);
          changed();
          redraw();
        },
      }),
    ]);
  }) : [el('p', { className: 'muted', text: 'No bills yet. Add rent, Wi-Fi, a 28-day phone plan or your LPG cylinder below.' })]);
  // + Add subscription (stored with ⏳ Find Out's recurring expenses, so Reality uses it too)
  const name = input({ label: 'Name', placeholder: 'e.g. Phone plan' });
  const amount = input({ label: 'Amount (₹)', type: 'number', inputmode: 'decimal', placeholder: 'e.g. 299' });
  let cycle = 'monthly';
  const cyclePills = pills({
    label: 'Repeats', value: 'monthly', small: true,
    options: [['monthly', 'Monthly'], ['28', '28-day plan'], ['quarterly', 'Quarterly'], ['yearly', 'Yearly'], ['90', 'LPG ~90 days']].map(([v, l]) => ({ value: v, label: l })),
    onChange: (v) => { cycle = v; },
  });
  const first = input({ label: 'Next due', type: 'date', value: day });
  let auto = false;
  const autoPill = pills({ label: 'Add to Money by itself', small: true, value: 'no', options: [{ value: 'no', label: 'I\'ll tap Pay' }, { value: 'yes', label: 'Add automatically' }], onChange: (v) => { auto = v === 'yes'; } });
  const addBill = drawer({
    summary: '+ Add subscription or bill',
    children: [name, amount, cyclePills, first, autoPill, button({
      label: 'Save', variant: 'primary',
      onClick: async () => {
        const paise = parseMoney(amount.input.value);
        if (!name.input.value.trim()) { name.setError('Type a name.'); return; }
        if (!paise) { amount.setError('Type the amount.'); return; }
        const isDays = /^\d+$/.test(cycle);
        const item = {
          name: name.input.value.trim(), amountPaise: paise, frequency: isDays ? 'custom' : cycle,
          customEvery: isDays ? Number(cycle) : null, customUnit: isDays ? 'days' : null,
          categoryId: await categoryId('bills'), addToMoney: auto, firstDue: first.input.value || day, paymentMethod: 'UPI', note: '',
        };
        item.postedUntil = fo.startPostedUntil(item, item.firstDue);
        await add('findoutExpenses', item);
        cheer(`🧾 ${item.name} added to your bills radar`);
        redraw();
      },
    })],
  });
  return [
    card({ title: 'Category envelopes', module: 'money', children: [envelopes] }),
    card({ title: 'Bills & subscriptions radar', module: 'money', children: [el('div', { className: 'stack' }, [radar, addBill])] }),
  ];
}

// ---------- 🏺 Savings: jars + 🧊 vault ----------
const VAULT_HOURS = 48;
export async function savingsExtras(redraw) {
  const [jars, frozen] = await Promise.all([listAll('savingsJars'), listAll('frozenBuys')]);
  const jarList = el('div', { className: 'stack' }, jars.length ? jars.map((j) => {
    const saved = num(j.savedPaise);
    const target = num(j.targetPaise);
    const top = async (paise, from) => {
      await update('savingsJars', j.id, { savedPaise: saved + paise });
      floatXp(10, from);
      cheer(await quip('moneyJar'));
      if (target && saved < target && saved + paise >= target) confetti();
      redraw();
    };
    return el('div', { className: 'jar' }, [
      el('div', { className: 'jar__head' }, [
        el('span', { className: 'jar__emoji', text: j.emoji || '🏺' }),
        el('div', { className: 'jar__text' }, [el('strong', { text: j.name }), el('span', { className: 'muted', text: target ? `${formatMoney(saved)} of ${formatMoney(target)} · ${Math.round((saved / target) * 100)}%` : formatMoney(saved) })]),
        button({ icon: 'trash', variant: 'ghost', ariaLabel: `Delete ${j.name}`, onClick: async () => { const r = await remove('savingsJars', j.id); redraw(); toast({ message: `Deleted ${j.name}`, actionLabel: 'Undo', onAction: async () => { await restore('savingsJars', r); redraw(); } }); } }),
      ]),
      target ? progressBar({ value: saved, max: target, label: `${j.name} progress` }) : null,
      el('div', { className: 'btn-row' }, [10000, 50000, 100000].map((p) => button({ label: `+${formatMoney(p)}`, variant: 'secondary', onClick: (e) => top(p, e.currentTarget) }))),
    ]);
  }) : [el('p', { className: 'muted', text: 'No jars yet. Start one below — Emergency Fund or Dream Trip?' })]);
  const jName = input({ label: 'Jar name', placeholder: 'e.g. Dream Trip' });
  const jTarget = input({ label: 'Goal (₹, optional)', type: 'number', inputmode: 'decimal', placeholder: 'e.g. 50000' });
  const newJar = drawer({
    summary: '+ New jar',
    children: [
      el('div', { className: 'pills' }, [['🛟', 'Emergency Fund'], ['✈️', 'Dream Trip'], ['🎁', 'Gifts']].map(([e, n]) => el('button', { type: 'button', className: 'pill', onClick: () => { jName.input.value = n; jName.input.dataset.emoji = e; } }, [`${e} ${n}`]))),
      jName, jTarget,
      button({
        label: 'Create jar', variant: 'primary',
        onClick: async () => {
          const n = jName.input.value.trim();
          if (!n) { jName.setError('Give it a name.'); return; }
          await add('savingsJars', { name: n, emoji: jName.input.dataset.emoji || '🏺', targetPaise: parseMoney(jTarget.input.value) || null, savedPaise: 0 });
          redraw();
        },
      }),
    ],
  });
  const now = Date.now();
  const open = frozen.filter((f) => f.status === 'frozen').sort((a, b) => a.frozenAt.localeCompare(b.frozenAt));
  const done = frozen.filter((f) => f.status !== 'frozen');
  const vault = el('div', { className: 'stack' }, open.length ? open.map((f) => {
    const leftMs = new Date(f.frozenAt).getTime() + VAULT_HOURS * 3600e3 - now;
    const hours = Math.max(0, Math.ceil(leftMs / 3600e3));
    const resist = async () => {
      const sheet = bottomSheet({ title: '🎉 Resisted! Move it to a jar', module: 'money' });
      const jarsNow = await listAll('savingsJars');
      const move = async (jar) => {
        const target = jar || await add('savingsJars', { name: 'Future-You', emoji: '🌱', targetPaise: null, savedPaise: 0 });
        await update('savingsJars', target.id, { savedPaise: num(target.savedPaise) + num(f.amountPaise) });
        await update('frozenBuys', f.id, { status: 'resisted', jarId: target.id });
        await addBonusXp(25);
        sheet.close();
        confetti();
        cheer(await quip('moneyResisted', { vars: { amt: formatMoney(f.amountPaise) } }));
        redraw();
      };
      sheet.body.append(...(jarsNow.length ? jarsNow.map((j) => button({ label: `${j.emoji || '🏺'} ${j.name}`, variant: 'secondary', block: true, onClick: () => move(j) })) : [button({ label: '🌱 Make a "Future-You" jar', variant: 'primary', block: true, onClick: () => move(null) })]));
      sheet.open();
    };
    return el('div', { className: 'frozen' }, [
      el('span', { className: 'frozen__ice', 'aria-hidden': 'true', text: '🧊' }),
      el('div', { className: 'frozen__text' }, [
        el('strong', { text: `${f.title} · ${formatMoney(f.amountPaise)}` }),
        el('span', { className: 'muted', text: hours ? `Cooling off: ${hours} h left` : 'Cool-off done. Still want it?' }),
      ]),
      el('div', { className: 'frozen__actions' }, [
        button({ label: '🎉 Resisted! Move to Jar', variant: 'primary', onClick: resist }),
        hours ? null : button({
          label: 'Buy it', variant: 'secondary',
          onClick: async () => { await quickExpense({ amountPaise: f.amountPaise, note: f.title, kind: 'other', joy: 'worth' }); await update('frozenBuys', f.id, { status: 'bought' }); cheer('🛍️ Bought after a calm 48 hours — that\'s mindful'); redraw(); },
        }),
      ]),
    ]);
  }) : [el('p', { className: 'muted', text: 'Tempted by something? Use ➕ Spend → 🧊 Freeze Buy. It waits here for 48 hours first.' })]);
  const saved = sumPaise(done.filter((f) => f.status === 'resisted'));
  return [
    card({ title: 'Savings jars', module: 'money', children: [el('div', { className: 'stack' }, [jarList, newJar])] }),
    card({
      title: '🧊 Impulse Cool-Off Vault', module: 'money',
      children: [el('div', { className: 'stack' }, [vault, saved ? el('p', { className: 'muted', text: `Resisted so far: ${formatMoney(saved)} 💚` }) : null])],
    }),
  ];
}

// ---------- ⚡ Reality ----------
const HOUSEHOLDS = { solo: ['🧍 Solo', 1, 1], couple: ['👫 Couple', 2, 2], family: ['👨‍👩‍👧‍👦 Family', 4, 1], flatmates: ['🏠 Flatmates', 3, 3] };

/** All the Reality maths: daily / hourly income and costs, per person or per earner. Nothing stored. */
export async function realityNumbers() {
  const [profile, s, bills, products, recent] = await Promise.all([
    fo.loadProfile(), moneySettings(), listAll('findoutExpenses'), listAll('skinProducts').catch(() => []),
    listByDateRange('expenses', addDays(today(), -30), addDays(today(), -1)),
  ]);
  const r = { household: 'solo', members: 1, earners: 1, mode: 'consumption', shared: {}, workStart: '09:30', ...(s.reality || {}) };
  const salary = num(profile?.salaryPaise);
  const hourly = fo.hourlyPaise(profile) || 0;
  const dailyIncome = salary ? (salary * 12) / 365.25 : 0;
  const divider = r.mode === 'earner' ? Math.max(1, r.earners) : Math.max(1, r.members);
  const isShared = (id, dflt) => (r.shared[id] === undefined ? dflt : r.shared[id]);
  const rows = [];
  for (const b of bills) {
    const perDay = fo.monthlyPaise(b) / MONTH_DAYS;
    const shared = isShared(b.id, r.members > 1);
    const cycle = b.frequency === 'custom' ? `every ${b.customEvery} ${b.customUnit}` : fo.FREQUENCIES[b.frequency] || 'Monthly';
    rows.push({ id: b.id, name: b.name, cycle, total: perDay, perDay: shared ? perDay / divider : perDay, shared, source: 'bill', bill: b });
  }
  for (const p of products.filter((x) => x.active !== false && num(x.pricePaise) > 0 && num(x.lastsDays) > 0)) {
    const perDay = num(p.pricePaise) / num(p.lastsDays);
    rows.push({ id: p.id, name: `🧴 ${p.name}`, cycle: `lasts ${p.lastsDays} days`, total: perDay, perDay, shared: false, source: 'skincare' });
  }
  const variable = sumPaise(recent.filter((e) => e.source !== 'findout' && e.linkedSource?.type !== 'skincare')) / 30;
  const vShared = isShared('variable', false);
  rows.push({ id: 'variable', name: '🛒 Everyday spending (last 30 days)', cycle: 'rolling average', total: variable, perDay: vShared ? variable / divider : variable, shared: vShared, source: 'variable' });
  const dailyCost = rows.reduce((s2, x) => s2 + x.perDay, 0);
  const workHours = num(profile?.workHoursPerDay) || 8;
  const coverHours = hourly ? dailyCost / hourly : null;
  const [h0, m0] = (r.workStart || '09:30').split(':').map(Number);
  const clockMins = coverHours === null ? null : h0 * 60 + m0 + Math.round(coverHours * 60);
  return {
    r, salary, hourly, dailyIncome, hourlyIncome: dailyIncome / 24, dailyCost, hourlyCost: dailyCost / 24, rows, workHours,
    coverHours, freedomClock: clockMins === null ? null : clockMins, profile,
  };
}

function clockText(mins) {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
export function workTime(paise, hourly) {
  if (!hourly) return '';
  const mins = Math.round((paise / hourly) * 60);
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)} h ${mins % 60 ? `${mins % 60} min` : ''}`.trim();
}

async function realityTool(box, redraw) {
  const R = await realityNumbers();
  const saveR = async (changes) => { await saveSettings('money', { reality: { ...R.r, ...changes } }); redraw(); };
  const house = pills({
    label: 'Household', value: R.r.household,
    options: Object.entries(HOUSEHOLDS).map(([k, [l]]) => ({ value: k, label: l })),
    onChange: (k) => saveR({ household: k, members: HOUSEHOLDS[k][1], earners: HOUSEHOLDS[k][2] }),
  });
  const members = stepper({ value: R.r.members, steps: [-1, 1], min: 1, max: 12, unit: '👥', label: 'Members', onChange: (v) => saveR({ members: v, earners: Math.min(R.r.earners, v) }) });
  const earners = stepper({ value: R.r.earners, steps: [-1, 1], min: 1, max: 12, unit: '💼', label: 'Earners', onChange: (v) => saveR({ earners: Math.min(v, R.r.members) }) });
  const mode = pills({
    label: 'Cost attribution', value: R.r.mode,
    options: [{ value: 'consumption', label: '🍽️ Consumption share (÷ members)' }, { value: 'earner', label: '💼 Earner burden (÷ earners)' }],
    onChange: (v) => saveR({ mode: v }),
  });
  // Salary inputs (shared with ⏳ Find Out)
  const sal = input({ label: 'Monthly salary (₹)', type: 'number', inputmode: 'decimal', value: R.salary ? String(R.salary / 100) : '', placeholder: 'e.g. 50000' });
  const daysWk = input({ label: 'Work days a week', type: 'number', inputmode: 'numeric', value: String(R.profile?.workDaysPerWeek ?? 5) });
  const hrs = input({ label: 'Work hours a day', type: 'number', inputmode: 'decimal', value: String(R.profile?.workHoursPerDay ?? 8) });
  const off = input({ label: 'Holidays + leave a year', type: 'number', inputmode: 'numeric', value: String(R.profile?.offDaysPerYear ?? 20) });
  const start = input({ label: 'Work starts at', type: 'time', value: R.r.workStart || '09:30' });
  const incomeForm = drawer({
    summary: R.salary ? '✏️ Income & work hours' : '➕ Add your salary to see hourly numbers', open: !R.salary,
    children: [sal, el('div', { className: 'field-grid' }, [daysWk, hrs, off, start]), el('p', { className: 'muted', text: 'Saved only on this phone (and your own backups / Sheet). Same numbers as ⏳ Find Out.' }), button({
      label: 'Save', variant: 'primary',
      onClick: async () => {
        await fo.saveProfile({ salaryPaise: parseMoney(sal.input.value) || null, workDaysPerWeek: Number(daysWk.input.value) || 5, workHoursPerDay: Number(hrs.input.value) || 8, offDaysPerYear: Number(off.input.value) || 0 });
        await saveR({ workStart: start.input.value || '09:30' });
      },
    })],
  });
  const pair = (title, income, cost) => el('div', { className: 'reality-pair' }, [
    el('p', { className: 'eyebrow', text: title }),
    el('div', { className: 'reality-pair__row' }, [
      el('div', { className: 'mini-card reality-in' }, [metric({ value: income ? formatMoney(Math.round(income)) : '—', label: 'Income' })]),
      el('div', { className: 'mini-card reality-out' }, [metric({ value: formatMoney(Math.round(cost)), label: 'Expense' })]),
    ]),
  ]);
  const clock = R.freedomClock === null ? 'Add your salary' : R.coverHours > R.workHours ? 'Beyond one work day' : clockText(R.freedomClock);
  // Time-price converter
  const priceBox = input({ label: 'Any price (₹)', type: 'number', inputmode: 'decimal', placeholder: 'e.g. 2499' });
  const priceOut = el('p', { className: 'reality-price' });
  const paintPrice = () => {
    const p = parseMoney(priceBox.input.value);
    priceOut.textContent = !p ? 'Type a price or tap an item.' : R.hourly ? `= ${workTime(p, R.hourly)} of your work life ⏳` : 'Add your salary to see the time price.';
  };
  priceBox.input.addEventListener('input', paintPrice);
  paintPrice();
  const items = pills({
    label: 'Try an item', small: true,
    options: [['249900', '📱 Earbuds ₹2,499'], ['49900', '🍕 Pizza ₹499'], ['1500000', '✈️ Goa trip ₹15k'], ['8999900', '📱 Phone ₹89,999']].map(([v, l]) => ({ value: v, label: l })),
    onChange: (v) => { priceBox.input.value = String(Number(v) / 100); paintPrice(); },
  });
  // Breakdown table
  const table = el('div', { className: 'stack' }, R.rows.map((x) => el('div', { className: 'reality-row' }, [
    el('div', { className: 'reality-row__main' }, [
      el('strong', { text: x.name }),
      el('span', { className: 'muted', text: `${x.cycle}${x.shared ? ` · shared ÷ ${R.r.mode === 'earner' ? R.r.earners : R.r.members}` : ''}` }),
    ]),
    el('div', { className: 'reality-row__nums' }, [
      el('strong', { text: `${formatMoney(Math.round(x.perDay))}/day` }),
      el('span', { className: 'muted', text: R.hourly ? `${workTime(x.perDay, R.hourly)} work` : '' }),
    ]),
    x.source !== 'skincare' ? button({
      label: x.shared ? '👥 Shared' : '🧍 Mine', variant: 'secondary', ariaLabel: `${x.name}: ${x.shared ? 'shared' : 'personal'}. Tap to switch`,
      onClick: () => saveR({ shared: { ...R.r.shared, [x.id]: !x.shared } }),
    }) : null,
    x.source === 'bill' && x.bill.frequency === 'custom' && x.bill.customUnit === 'days' ? stepper({
      value: x.bill.customEvery, steps: [-5, 5], min: 1, max: 3650, unit: 'd', label: `${x.name} cycle days`,
      onChange: async (v) => { await update('findoutExpenses', x.id, { customEvery: v }); redraw(); },
    }) : null,
  ])));
  box.replaceChildren(
    card({
      title: '⚡ Reality: your true daily & hourly life', module: 'money',
      children: [el('div', { className: 'stack' }, [
        house, el('div', { className: 'row' }, [el('span', { className: 'field__label', text: 'Members' }), members, el('span', { className: 'field__label', text: 'Earners' }), earners]),
        mode,
        el('p', { className: 'muted', text: R.r.mode === 'earner' ? 'Earner burden: shared costs are split between the people earning — the real daily load on each earner.' : 'Consumption share: shared costs are split between everyone in the home — your true per-person cost.' }),
        incomeForm,
      ])],
    }),
    card({
      title: 'Income vs expense', module: 'money',
      children: [el('div', { className: 'stack' }, [
        pair('Per day', R.dailyIncome, R.dailyCost),
        pair('Per hour (24 h)', R.hourlyIncome, R.hourlyCost),
        el('div', { className: 'mini-card' }, [metric({ value: R.hourly ? `${formatMoney(Math.round(R.hourly))}/hr` : '—', label: 'Your hourly wage (work hours)' })]),
      ])],
    }),
    el('section', { className: 'card freedom' }, [
      el('p', { className: 'eyebrow', text: '🕰️ Daily Freedom Clock' }),
      el('p', { className: 'freedom__time', text: clock }),
      el('p', { className: 'muted', text: R.freedomClock === null ? 'Add your salary above to see when your day is paid for.' : `From ${clockText((R.r.workStart || '09:30').split(':').reduce((h, m) => Number(h) * 60 + Number(m)))}, about ${workTime(R.dailyCost, R.hourly)} of work covers today's costs. Every hour after that goes to Future-You 🌱` }),
    ]),
    card({ title: '⏳ Time-price converter', module: 'money', children: [el('div', { className: 'stack' }, [priceBox, items, priceOut])] }),
    card({ title: 'Breakdown (tap to switch shared / mine)', module: 'money', children: [el('div', { className: 'stack' }, [table, el('a', { className: 'muted', href: '#/money/budgets', text: '+ Add bills, 28-day plans, LPG or big buys in Budgets → radar (big buys: Custom every 36 months).' })])] }),
  );
}

// ---------- 📊 Export ----------
async function exportTool(box) {
  let from = monthStart(today());
  let to = today();
  const parts = new Set(['transactions', 'budgets', 'split', 'iou', 'reality']);
  const fromBox = input({ label: 'From', type: 'date', value: from });
  const toBox = input({ label: 'To', type: 'date', value: to });
  const preview = el('div', { className: 'stack' });
  const setRange = (a, b) => { from = a; to = b; fromBox.input.value = a; toBox.input.value = b; paint(); };
  const presets = pills({
    label: 'Range', small: true, value: 'month',
    options: [['month', 'This Month'], ['30', 'Last 30 Days'], ['90', 'Last 90 Days'], ['all', 'All Time']].map(([v, l]) => ({ value: v, label: l })),
    onChange: (v) => setRange(v === 'month' ? monthStart(today()) : v === 'all' ? '2000-01-01' : addDays(today(), -(Number(v) - 1)), today()),
  });
  fromBox.input.addEventListener('change', () => { from = fromBox.input.value; paint(); });
  toBox.input.addEventListener('change', () => { to = toBox.input.value; paint(); });
  const checks = el('div', { className: 'pills' }, [['transactions', '💸 Transactions'], ['budgets', '🧾 Budgets'], ['split', '🤝 Splitwise'], ['iou', '🔄 IOU'], ['reality', '⚡ Daily & Hourly Reality']].map(([k, l]) => {
    const b = el('button', { type: 'button', className: 'pill is-on', 'aria-pressed': 'true', onClick: () => { if (parts.has(k)) parts.delete(k); else parts.add(k); b.classList.toggle('is-on', parts.has(k)); b.setAttribute('aria-pressed', String(parts.has(k))); paint(); } }, [l]);
    return b;
  }));
  async function gather() {
    const [exp, inc, cats, groups, items, loans] = await Promise.all([
      listByDateRange('expenses', from, to), listByDateRange('incomes', from, to).catch(() => []), listAll('categories'),
      listAll('splitGroups'), listByDateRange('splitItems', from, to), listByDateRange('loans', from, to),
    ]);
    const cat = (id) => cats.find((c) => c.id === id)?.name || '';
    const sheets = [];
    if (parts.has('transactions')) {
      sheets.push({ name: 'Transactions', head: ['Date', 'Time', 'Type', 'Amount (₹)', 'Category', 'Paid by', 'Feeling', 'Note'], rows: [
        ...exp.map((e) => [e.date, e.time || '', 'Expense', -num(e.amountPaise) / 100, cat(e.category), e.paymentMethod || '', JOY.find(([v]) => v === e.joy)?.[1].slice(2) || '', e.note || '']),
        ...inc.map((e) => [e.date, '', 'Income', num(e.amountPaise) / 100, e.source || '', '', '', e.note || '']),
      ].sort((a, b) => String(a[0]).localeCompare(String(b[0]))) });
    }
    if (parts.has('budgets')) {
      sheets.push({ name: 'Budgets', head: ['Category', 'Monthly limit (₹)', `Spent ${from} to ${to} (₹)`], rows: cats.map((c) => [`${c.icon} ${c.name}`, num(c.monthlyBudgetPaise) / 100 || '', sumPaise(exp.filter((e) => e.category === c.id)) / 100]) });
    }
    if (parts.has('split')) {
      sheets.push({ name: 'Splitwise', head: ['Date', 'Group', 'What', 'Amount (₹)', 'Split'], rows: items.map((i) => [i.date, groups.find((g) => g.id === i.groupId)?.name || '', i.kind === 'payment' ? 'Settle-up payment' : i.title || 'Bill', num(i.amountPaise) / 100, i.splitMode || '']) });
    }
    if (parts.has('iou')) {
      sheets.push({ name: 'IOU', head: ['Date', 'Lent / borrowed', 'Person', 'Amount (₹)', 'Paid back (₹)', 'Back by', 'Note'], rows: loans.map((l) => [l.date, l.direction === 'lent' ? 'Lent' : 'Borrowed', l.person, num(l.amountPaise) / 100, (l.repayments || []).reduce((s, x) => s + num(x.amountPaise), 0) / 100, l.dueDate || '', l.note || '']) });
    }
    if (parts.has('reality')) {
      const R = await realityNumbers();
      sheets.push({ name: 'Reality', head: ['Item', 'Cycle', '₹ per day', 'Shared'], rows: [
        ...R.rows.map((x) => [x.name, x.cycle, Math.round(x.perDay) / 100, x.shared ? 'Yes' : 'No']),
        ['Daily cost (total)', '', Math.round(R.dailyCost) / 100, ''], ['Daily income', '', Math.round(R.dailyIncome) / 100, ''],
        ['Hourly wage', '', Math.round(R.hourly) / 100, ''],
      ] });
    }
    return { sheets, exp, inc };
  }
  async function paint() {
    const { sheets, exp, inc } = await gather();
    preview.replaceChildren(
      el('p', { className: 'eyebrow', text: `${formatDate(from)} → ${formatDate(to)}` }),
      ...sheets.map((s) => el('div', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [el('div', { className: 'list-item__title', text: s.name }), el('div', { className: 'list-item__subtitle', text: `${s.rows.length} row${s.rows.length === 1 ? '' : 's'}` })])])),
      el('p', { className: 'muted', text: `Net: income ${formatMoney(sumPaise(inc))} − spent ${formatMoney(sumPaise(exp))} = ${formatMoney(sumPaise(inc) - sumPaise(exp))}` }),
    );
  }
  const blocked = (await excelOffSections()).includes('money');
  const file = `lifetracker-money-${from}-to-${to}`;
  const toCsv = (sheets) => sheets.map((s) => [[`# ${s.name}`], s.head, ...s.rows].map((r) => r.map((c) => {
    const t = String(c ?? '');
    const safe = /^[=+\-@]/.test(t) && Number.isNaN(Number(t)) ? `'${t}` : t;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  }).join(',')).join('\n')).join('\n\n');
  const actions = blocked ? [el('p', { className: 'muted', text: '💸 Money is switched off for Excel in 🍄 Me → 🔒 Privacy, so exports are paused.' })] : [el('div', { className: 'btn-row' }, [
    button({
      label: '📊 Excel', variant: 'primary',
      onClick: async () => {
        const { sheets } = await gather();
        const blob = makeXlsx(sheets.map((s) => ({
          name: s.name, frozenRows: 1, cols: s.head.map(() => 18),
          rows: [s.head.map((h) => ({ v: h, s: { bold: true, fill: 'money' } })), ...s.rows.map((r) => r.map((c, i) => (typeof c === 'number' && /₹/.test(s.head[i]) ? { v: c, s: { num: 'money' } } : c)))],
        })));
        saveFile(blob, `${file}.xlsx`);
        toast({ message: 'Excel file saved to your phone 📊' });
      },
    }),
    button({
      label: '🧾 CSV', variant: 'secondary',
      onClick: async () => { const { sheets } = await gather(); saveFile(new Blob([`﻿${toCsv(sheets)}`], { type: 'text/csv' }), `${file}.csv`); toast({ message: 'CSV saved to your phone' }); },
    }),
    button({
      label: '📋 Copy for Google Sheets', variant: 'secondary',
      onClick: async () => {
        const { sheets } = await gather();
        const tsv = sheets.map((s) => [[s.name], s.head, ...s.rows].map((r) => r.join('\t')).join('\n')).join('\n\n');
        try { await navigator.clipboard.writeText(tsv); cheer('📋 Copied. Paste into a Google Sheet cell A1.'); } catch { toast({ message: 'Copy didn\'t work on this phone. Try the CSV instead.' }); }
      },
    }),
  ])];
  box.replaceChildren(card({
    title: '📊 Export', module: 'money',
    children: [el('div', { className: 'stack' }, [presets, el('div', { className: 'field-row' }, [fromBox, toBox]), el('p', { className: 'field__label', text: 'Include' }), checks, preview, ...actions])],
  }));
  paint();
}

export async function toolsExtras(redraw, tool = 'reality') {
  const box = el('div', { className: 'stack' });
  const picker = pills({
    label: 'Tool', value: tool,
    options: [['reality', '⚡ Reality'], ['split', '🤝 Split'], ['iou', '🔄 IOU'], ['export', '📊 Export']].map(([v, l]) => ({ value: v, label: l })),
    onChange: (v) => {
      if (v === 'split') { location.hash = '#/money/split'; return; }
      if (v === 'iou') { location.hash = '#/money/lent'; return; }
      history.replaceState(null, '', `#/money/tools/${v}`);
      draw(v);
    },
  });
  const draw = (v) => (v === 'export' ? exportTool(box) : realityTool(box, () => draw('reality')));
  await draw(tool === 'export' ? 'export' : 'reality');
  return [picker, box];
}

// ---------- ➕ Spend composer ----------
export async function composer() {
  const sheet = bottomSheet({ title: '💸 Money', module: 'money' });
  const body = el('div', { className: 'stack' });
  const cats = await listAll('categories');
  const amountField = (label = 'Amount (₹)') => input({ label, type: 'number', inputmode: 'decimal', placeholder: 'e.g. 250' });
  const quickAmounts = (field) => pills({ label: 'Quick amounts', small: true, options: [50, 100, 200, 500, 1000].map((v) => ({ value: v, label: `₹${v}` })), onChange: (v) => { field.input.value = String(v); } });
  function expenseMode() {
    const amt = amountField();
    let cat = cats.find((c) => c.name === 'Food')?.id || cats[0]?.id || '';
    let method = 'UPI';
    let joy = null;
    const note = input({ label: 'Note (optional)', placeholder: 'e.g. Chai with friends' });
    const save = button({
      label: 'Save spend', variant: 'primary', block: true,
      onClick: async (e) => {
        const paise = parseMoney(amt.input.value);
        if (!paise) { amt.setError('Type an amount, e.g. 250.'); amt.input.focus(); return; }
        sheet.close();
        await spend({ amountPaise: paise, category: cat || undefined, kind: 'other', note: note.input.value.trim(), paymentMethod: method, joy, from: e.currentTarget });
      },
    });
    body.replaceChildren(
      amt, quickAmounts(amt),
      el('p', { className: 'field__label', text: 'Category' }),
      cats.length ? pills({ label: 'Category', small: true, value: cat, options: cats.map((c) => ({ value: c.id, label: `${c.icon} ${c.name}` })), onChange: (v) => { cat = v; } }) : el('p', { className: 'muted', text: 'Your categories appear here once 💸 Money has been opened.' }),
      el('p', { className: 'field__label', text: 'Paid by' }),
      pills({ label: 'Paid by', small: true, value: 'UPI', options: METHODS.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { method = v; } }),
      el('p', { className: 'field__label', text: 'How does it feel?' }),
      pills({ label: 'Feeling', small: true, value: null, options: JOY.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { joy = v; } }),
      drawer({ summary: 'Optional details', children: [note] }),
      save,
    );
    setTimeout(() => amt.input.focus(), 100);
  }
  function incomeMode() {
    const amt = amountField('Amount in (₹)');
    let source = 'Salary';
    const note = input({ label: 'Note (optional)', placeholder: 'e.g. November salary' });
    body.replaceChildren(
      amt,
      pills({ label: 'Source', small: true, value: 'Salary', options: ['Salary', 'Freelance', 'Refund', 'Gift', 'Other'].map((v) => ({ value: v, label: v })), onChange: (v) => { source = v; } }),
      drawer({ summary: 'Optional details', children: [note] }),
      button({
        label: '💰 Save income', variant: 'primary', block: true,
        onClick: async () => {
          const paise = parseMoney(amt.input.value);
          if (!paise) { amt.setError('Type an amount.'); return; }
          await add('incomes', { date: today(), amountPaise: paise, source, note: note.input.value.trim() });
          sheet.close();
          floatXp(10);
          cheer(await quip('moneyIncome'));
          changed();
        },
      }),
    );
  }
  function freezeMode() {
    const title = input({ label: 'What tempts you?', placeholder: 'e.g. New sneakers' });
    const amt = amountField('Price (₹)');
    body.replaceChildren(
      el('p', { className: 'muted', text: 'It waits in the 🧊 Cool-Off Vault for 48 hours. If you still want it then, buy it calmly — if not, move the money to a jar.' }),
      title, amt,
      button({
        label: '🧊 Freeze it for 48 hours', variant: 'primary', block: true,
        onClick: async () => {
          const paise = parseMoney(amt.input.value);
          if (!title.input.value.trim()) { title.setError('What is it?'); return; }
          if (!paise) { amt.setError('Type the price.'); return; }
          await add('frozenBuys', { date: today(), frozenAt: new Date().toISOString(), title: title.input.value.trim(), amountPaise: paise, status: 'frozen', jarId: null });
          sheet.close();
          cheer('🧊 Frozen. Future-You will decide in 48 hours.');
          bias('loss');
          changed();
        },
      }),
    );
  }
  sheet.body.append(
    pills({
      label: 'Mode', value: 'expense',
      options: [{ value: 'expense', label: '💸 Expense' }, { value: 'income', label: '💰 Income' }, { value: 'freeze', label: '🧊 Freeze Buy' }],
      onChange: (v) => (v === 'income' ? incomeMode() : v === 'freeze' ? freezeMode() : expenseMode()),
    }),
    body,
  );
  expenseMode();
  sheet.open();
}

