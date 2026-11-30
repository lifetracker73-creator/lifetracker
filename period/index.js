// 🌸 Period tracker screens.
// Tabs: ☀️ Today, 🗓️ Calendar, 📊 Cycles, ⚙️ Settings ("#/period/<tab>").
// PER-1: ☀️ Today: 1-tap "Period started" / "Period ended" (Undo), the estimate note, past periods
// (add / change / delete with Undo). Calendar (PER-4), Cycles (PER-3) and Settings (PER-5) come later.
import { el, card, button, input, list, listItem, emptyState, toast } from '../core/ui.js';
import { today, formatDate } from '../core/dates.js';
import {
  ESTIMATE_NOTE, loadPeriods, ongoing, todayAction, periodLength, periodWords, startPeriod, endPeriod,
  checkPeriod, addPeriod, changePeriod, deletePeriod,
} from '../core/cycle.js';

const TABS = [['today', '☀️ Today'], ['calendar', '🗓️ Calendar'], ['cycles', '📊 Cycles'], ['settings', '⚙️ Settings']];

export async function render(root, { path = [] } = {}) {
  const page = el('div', { className: 'mod-period stack' });
  root.append(page);
  let tab = TABS.some(([k]) => k === path[0]) ? path[0] : 'today';

  const buttons = TABS.map(([key, label]) => {
    const b = button({ label, variant: key === tab ? 'primary' : 'secondary', onClick: () => { history.replaceState(null, '', `#/period/${key}`); openTab(key); } });
    b.dataset.tab = key;
    return b;
  });
  const body = el('div', { className: 'stack' });
  page.append(el('div', { className: 'btn-row btn-row--grid', role: 'group', 'aria-label': 'Period tracker view' }, buttons), body);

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
    const draw = { today: todayTab, calendar: calendarTab, cycles: cyclesTab, settings: settingsTab }[key];
    const nodes = await draw();
    if (mine !== ticket) return;
    body.replaceChildren(...nodes);
  }
  await openTab(tab);
}

// ---------- ☀️ Today (PER-1) ----------
async function todayTab() {
  const nowBox = el('div', { className: 'stack' });
  const pastBox = el('div');
  let periods = [];
  let editingId = null;

  // The big one-tap button and a line about right now.
  function drawNow() {
    const day = today();
    const action = todayAction(periods, day);
    const current = ongoing(periods);
    if (action === 'end') {
      nowBox.replaceChildren(
        el('p', { className: 'period-now', text: `🌸 Day ${periodLength(current, day)} of your period` }),
        el('p', { className: 'muted', text: `Started ${formatDate(current.startDate)}` }),
        button({ label: 'Period ended', variant: 'primary', block: true, onClick: tapEnd }),
      );
      return;
    }
    if (action === 'endedToday') {
      nowBox.replaceChildren(
        el('p', { className: 'period-now', text: '✓ Your period ended today' }),
        el('p', { className: 'muted', text: 'Tapped by mistake? Change the dates below.' }),
      );
      return;
    }
    nowBox.replaceChildren(
      el('p', { className: 'muted', text: periods.length ? `Last period started ${formatDate(periods[0].startDate)}` : 'One tap on the day it starts, and one tap when it ends.' }),
      button({ label: '🌸 Period started', variant: 'primary', block: true, onClick: tapStart }),
      el('p', { className: 'muted', text: 'Started on another day? Add it below under “Add a past period”.' }),
    );
  }

  async function tapStart() {
    const undo = await startPeriod();
    await refresh();
    if (!undo) return;
    toast({ message: '🌸 Period started today', actionLabel: 'Undo', onAction: async () => { await undo(); if (nowBox.isConnected) await refresh(); } });
  }

  async function tapEnd() {
    const res = await endPeriod();
    await refresh();
    if (!res) return;
    const n = periodLength(res.period);
    toast({ message: `✓ Period ended · ${n} day${n === 1 ? '' : 's'}`, actionLabel: 'Undo', onAction: async () => { await res.undo(); if (nowBox.isConnected) await refresh(); } });
  }

  // Start + end date boxes, used for adding and changing a period.
  function dateFields(p = {}) {
    const start = input({ label: 'Started on', name: 'startDate', type: 'date', max: today(), value: p.startDate || '' });
    const end = input({ label: 'Ended on', name: 'endDate', type: 'date', max: today(), value: p.endDate || '', hint: 'Leave empty if it’s still going.' });
    [start, end].forEach((f) => f.input.addEventListener('input', () => f.setError('')));
    return {
      nodes: [start, end],
      read(id = null) {
        start.setError('');
        end.setError('');
        const res = checkPeriod({ startDate: start.input.value, endDate: end.input.value }, periods, id);
        if (res.error) {
          const field = res.error[0] === 'end' ? end : start;
          field.setError(res.error[1]);
          field.input.focus();
        }
        return res.data || null;
      },
      reset() {
        for (const f of [start, end]) { f.input.value = ''; f.setError(''); f.input.max = today(); }
      },
    };
  }

  function editRow(p) {
    const fields = dateFields(p);
    const form = el('form', { className: 'stack', novalidate: true }, [
      ...fields.nodes,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { editingId = null; drawPast(); } }),
        button({ label: 'Save', variant: 'primary', type: 'submit' }),
      ]),
      button({ label: 'Delete period', icon: 'trash', variant: 'danger', block: true, onClick: () => removePeriod(p) }),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = fields.read(p.id);
      if (!data) return;
      await changePeriod(p.id, data);
      editingId = null;
      toast({ message: 'Saved ✨' });
      await refresh();
    });
    return el('li', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [form])]);
  }

  async function removePeriod(p) {
    const undo = await deletePeriod(p.id);
    if (editingId === p.id) editingId = null;
    await refresh();
    if (!undo) return;
    toast({
      message: `Deleted the period from ${formatDate(p.startDate)}`,
      actionLabel: 'Undo',
      onAction: async () => { await undo(); if (pastBox.isConnected) await refresh(); },
    });
  }

  function periodRow(p) {
    if (p.id === editingId) return editRow(p);
    const words = periodWords(p);
    return listItem({
      title: words.range,
      subtitle: words.length,
      onClick: () => { editingId = p.id; drawPast(); },
      actions: [button({ icon: 'trash', variant: 'ghost', ariaLabel: `Delete the period from ${formatDate(p.startDate)}`, onClick: () => removePeriod(p) })],
    });
  }

  function drawPast() {
    pastBox.replaceChildren(periods.length
      ? list(periods.map(periodRow))
      : emptyState({ emoji: '🌸', title: 'No periods yet', text: 'Tap “Period started” when it begins, or add past ones below.' }));
  }

  async function refresh() {
    periods = await loadPeriods();
    drawNow();
    drawPast();
  }

  // Add a past period
  const addFields = dateFields();
  const addForm = el('form', { className: 'stack', novalidate: true }, [
    ...addFields.nodes,
    button({ label: 'Add period', icon: 'plus', variant: 'primary', type: 'submit', block: true }),
  ]);
  addForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = addFields.read();
    if (!data) return;
    await addPeriod(data);
    addFields.reset();
    toast({ message: `Added the period from ${formatDate(data.startDate)} 🌸` });
    await refresh();
  });

  await refresh();
  return [
    card({ title: 'Right now', module: 'period', children: [nowBox] }),
    card({ title: 'Please note', module: 'period', children: [el('p', { className: 'period-note', text: ESTIMATE_NOTE })] }),
    card({ title: 'Your periods', module: 'period', children: [pastBox] }),
    card({ title: 'Add a past period', module: 'period', children: [addForm] }),
  ];
}

// ---------- 🗓️ Calendar (PER-4), 📊 Cycles (PER-3), ⚙️ Settings (PER-5) come later ----------
function comingSoon(title, emoji, text) {
  return [card({ title, module: 'period', children: [emptyState({ emoji, title: 'Coming soon', text })] })];
}
async function calendarTab() {
  return comingSoon('Calendar', '🗓️', 'A month view with your period days, logged days and estimates.');
}
async function cyclesTab() {
  return comingSoon('Cycles', '📊', 'Once you’ve logged a couple of periods, you’ll see your average cycle and period length here.');
}
async function settingsTab() {
  return comingSoon('Settings', '⚙️', 'Reminders (“expected in 2 days” and an optional daily pill reminder) will be set up here.');
}
