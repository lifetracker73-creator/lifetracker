// 🌸 Period tracker screens.
// Tabs: ☀️ Today, 🗓️ Calendar, 📊 Cycles, ⚙️ Settings ("#/period/<tab>").
// PER-1: ☀️ Today: 1-tap "Period started" / "Period ended" (Undo), the estimate note, past periods
// (add / change / delete with Undo).
// PER-5: ⚙️ Settings (reminders, pill time, which 🩺 visits show) and 🩺 visits on the Calendar.
// PER-3: 📊 Cycles: cycle day and phase, next period, fertile window, averages, irregular note, past cycles.
// PER-2: ☀️ Today: "How are you?" day log for any day (date picker): 1-tap flow on period days, symptom chips,
// mood and a note. Each tap saves.
// PER-4: 🗓️ Calendar: month grid with period days, logged days, expected period and fertile window (estimates).
// Tapping a past day or today opens ☀️ Today with that day picked; a future day just says what's expected there.
// PER-6: 📊 Cycles: "Export for my doctor" (range, Excel file, printable page for PDF).
import { el, card, button, input, list, listItem, emptyState, toast, subTabs } from '../core/ui.js';
import * as rd from './redesign.js';
import { makeXlsx, saveFile } from '../core/xlsx.js';
import { today, formatDate, addDays, addMonths, monthStart, monthEnd, weekStart, dateRange, formatMonth, formatTime } from '../core/dates.js';
import {
  ESTIMATE_NOTE, loadPeriods, ongoing, todayAction, periodLength, periodWords, startPeriod, endPeriod,
  checkPeriod, addPeriod, changePeriod, deletePeriod, periodOn,
  FLOWS, SYMPTOMS, MOODS, MAX_DAY_NOTE, flowInfo, moodInfo, symptomList, getDayLog, saveDayLog, dayLogWords,
  cycleStats, phaseOn, nextWords, PHASES, dayLogsBetween, estimates, dayMarks,
  loadSettings, saveSettingsValues, visitTypes, gynaeType, visitsBetween,
  REPORT_RANGES, doctorReport,
} from '../core/cycle.js';
import { notificationState, askPermission } from '../core/notify.js';

const TABS = [['today', '☀️ Today'], ['calendar', '🗓️ Calendar'], ['cycles', '📊 Cycles'], ['settings', '⚙️ Settings']];

export async function render(root, { path = [] } = {}) {
  const page = el('div', { className: 'mod-period stack' });
  root.append(page);
  // PER-R1 / PER-R2: 🌸 Cycle (was ☀️ Today) | 🗓️ Forecast (was Calendar) | 📜 History (was Cycles) | ⚙️ Settings.
  // The old addresses still work: today → cycle, calendar → forecast, cycles → history.
  const ALIAS = { cycle: 'today', forecast: 'calendar', history: 'cycles' };
  const LABELS = { today: '🌸 Cycle', calendar: '🗓️ Forecast', cycles: '📜 History', settings: '⚙️ Settings' };
  const start = ALIAS[path[0]] || path[0];
  let tab = TABS.some(([k]) => k === start) ? start : 'today';
  const bar = subTabs({
    tabs: TABS.map(([key]) => ({ key, label: LABELS[key] })), active: tab, label: 'Period tracker sections',
    onChange: (key) => { history.replaceState(null, '', `#/period/${key}`); openTab(key); },
  });
  bar.classList.add('no-print');
  const body = el('div', { className: 'stack' });
  page.append(bar, body);

  let ticket = 0;
  // PER-4: `opts` carries a day picked on the Calendar (or a month to show); a tab can set args.focus to scroll after drawing.
  const jump = (k, o) => { history.replaceState(null, '', `#/period/${k}`); return openTab(k, o); };
  async function openTab(key, opts = {}) {
    tab = key;
    bar.setActive(key);
    const mine = ++ticket;
    const redraw = () => openTab(tab);
    const draw = { today: todayTab, calendar: calendarTab, cycles: cyclesTab, settings: settingsTab }[key];
    const extra = { today: rd.cycleExtras, calendar: rd.forecastExtras, cycles: rd.historyExtras }[key];
    const args = { ...opts, openTab: jump };
    const extras = extra && !opts.report ? await extra(redraw) : [];
    const nodes = await draw(args);
    if (mine !== ticket) return;
    body.replaceChildren(...extras, ...nodes);
    if (args.focus) args.focus();
  }
  const onPeriod = () => { if (!bar.isConnected) { document.removeEventListener('periodchange', onPeriod); return; } openTab(tab); };
  document.addEventListener('periodchange', onPeriod);
  await openTab(tab);
}

export { composer } from './redesign.js';

// ---------- ☀️ Today (PER-1) ----------
async function todayTab(opts = {}) {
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
    await drawLog();
  }

  // ----- How are you? (PER-2): the day log for the picked day -----
  const logBox = el('div', { className: 'stack' });
  let logDay = opts.day && opts.day <= today() ? opts.day : today(); // PER-4: a day tapped on the Calendar
  let noteDraft = null; // typed but not saved yet, kept when the card redraws
  const dayField = input({ label: 'Day', name: 'logDate', type: 'date', max: today(), value: logDay });
  dayField.input.addEventListener('change', () => {
    const v = dayField.input.value;
    const picked = /^\d{4}-\d{2}-\d{2}$/.test(v) && v <= today() ? v : today();
    if (picked !== v) dayField.input.value = picked;
    if (picked === logDay) return;
    logDay = picked;
    noteDraft = null;
    drawLog();
  });

  const dayName = (d) => (d === today() ? 'today' : formatDate(d));

  async function drawLog() {
    const day = logDay;
    const log = await getDayLog(day);
    if (day !== logDay) return; // another day was picked while this one loaded
    const words = dayLogWords(log);
    const name = dayName(day);
    const nodes = [el('p', { className: 'muted', text: words ? `${name === 'today' ? 'Today' : name}: ${words}` : `Nothing logged for ${name} yet. Each tap saves.` })];
    if (periodOn(periods, day)) {
      nodes.push(el('p', { className: 'period-label', text: 'Flow' }),
        choiceRow(FLOWS.map((f) => ({ value: f.value, label: `${f.drops}\n${f.word}`, aria: `Flow: ${f.word}` })), log?.flow, (v) => tapFlow(day, log, v), 'Flow', 'flow-row'));
    } else {
      nodes.push(el('p', { className: 'muted', text: 'Flow can be logged on period days.' }));
    }
    const symptoms = new Set(log?.symptoms || []);
    const note = input({ label: 'Note (optional)', name: 'periodNote', type: 'textarea', value: noteDraft ?? log?.note ?? '' });
    note.input.addEventListener('input', () => { noteDraft = note.input.value; note.setError(''); });
    nodes.push(
      el('p', { className: 'period-label', text: 'Symptoms' }),
      pillRow(SYMPTOMS, symptoms, (v) => tapSymptom(day, symptoms, v)),
      el('p', { className: 'period-label', text: 'Mood' }),
      choiceRow(MOODS.map((m) => ({ value: m.value, label: m.value, aria: `Mood: ${m.word}`, title: m.word })), log?.mood, (v) => tapMood(day, log, v), 'Mood', 'face-row'),
      note,
      button({ label: 'Save note', variant: 'secondary', block: true, onClick: () => saveNote(day, note) }),
    );
    logBox.replaceChildren(...nodes);
  }

  const undoToast = (message, undo) => toast({
    message, actionLabel: 'Undo', onAction: async () => { await undo(); if (logBox.isConnected) await drawLog(); },
  });

  async function tapFlow(day, log, value) {
    const flow = log?.flow === value ? '' : value;
    const { undo } = await saveDayLog(day, { flow });
    await drawLog();
    undoToast(flow ? `Flow: ${flowInfo(flow).label} ✓` : 'Flow cleared', undo);
  }

  async function tapMood(day, log, value) {
    const mood = log?.mood === value ? '' : value;
    const { undo } = await saveDayLog(day, { mood });
    await drawLog();
    undoToast(mood ? `Mood: ${mood} ${moodInfo(mood).word} ✓` : 'Mood cleared', undo);
  }

  async function tapSymptom(day, set, value) {
    const next = new Set(set);
    if (next.has(value)) next.delete(value); else next.add(value);
    await saveDayLog(day, { symptoms: symptomList(next) });
    await drawLog();
  }

  async function saveNote(day, field) {
    const text = field.input.value.trim();
    if (text.length > MAX_DAY_NOTE) {
      field.setError(`Please keep the note under ${MAX_DAY_NOTE} letters.`);
      field.input.focus();
      return;
    }
    await saveDayLog(day, { note: text });
    noteDraft = null;
    await drawLog();
    toast({ message: text ? 'Note saved ✨' : 'Note cleared' });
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
  const logCard = card({ title: 'How are you?', module: 'period', children: [dayField, logBox] });
  if (opts.day) opts.focus = () => logCard.scrollIntoView({ block: 'start' });
  return [
    // PER-R1: the "Right now" card is replaced by the new countdown ring and big button above.
    logCard,
    card({ title: 'Disclaimer', module: 'period', className: 'disclaimer', children: [el('p', { className: 'period-note', text: ESTIMATE_NOTE })] }),
    card({ title: 'Your periods', module: 'period', children: [pastBox] }),
    card({ title: 'Add a past period', module: 'period', children: [addForm] }),
  ];
}

// ---------- Day log buttons (PER-2) ----------
// Paint a toggle button as picked (filled) or not.
function paintPressed(b, on) {
  b.classList.toggle('btn--primary', on);
  b.classList.toggle('btn--secondary', !on);
  b.setAttribute('aria-pressed', String(on));
}

/** One row where one choice can be picked (flow, mood). Tapping the picked one again clears it. */
function choiceRow(items, picked, onPick, ariaLabel, extraClass = '') {
  const buttons = items.map((it) => {
    const b = button({ label: it.label, variant: 'secondary', ariaLabel: it.aria, onClick: () => onPick(it.value) });
    if (it.title) b.title = it.title;
    paintPressed(b, it.value === picked);
    return b;
  });
  return el('div', { className: `btn-row ${extraClass}`.trim(), role: 'group', 'aria-label': ariaLabel }, buttons);
}

/** The symptom pills. Picked ones are filled. */
function pillRow(items, picked, onToggle) {
  const buttons = items.map((it) => {
    const b = button({ label: it.label, variant: 'secondary', onClick: () => onToggle(it.value) });
    paintPressed(b, picked.has(it.value));
    return b;
  });
  return el('div', { className: 'pill-wrap', role: 'group', 'aria-label': 'Symptoms' }, buttons);
}

// ---------- 📊 Cycles (PER-3) ----------
// This cycle (day, phase, next period, fertile window), averages, a gentle note if irregular, and past cycles.
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

async function cyclesTab(opts = {}) {
  // PER-6: the printable doctor page shows in place of the Cycles tab.
  if (opts.report) {
    opts.focus = () => window.scrollTo(0, 0);
    return reportPage(opts.report, opts.openTab);
  }
  const periods = await loadPeriods();
  const note = card({ title: 'Disclaimer', module: 'period', className: 'disclaimer', children: [el('p', { className: 'period-note', text: ESTIMATE_NOTE })] });
  if (!periods.length) {
    return [
      card({ title: 'Cycles', module: 'period', children: [emptyState({ emoji: '📊', title: 'No periods yet', text: 'Log your periods on the ☀️ Today tab. Once there are two, you’ll see your cycles here.' })] }),
      note,
    ];
  }
  const day = today();
  const s = cycleStats(periods, day);

  // This cycle
  const now = [];
  const ph = phaseOn(periods, day, s.avgCycle);
  if (ph) {
    const info = PHASES[ph.phase];
    now.push(
      el('p', { className: 'period-now', text: `${info.emoji} Cycle day ${ph.day} · ${info.word}` }),
      el('p', { className: 'muted', text: info.hint }),
    );
  } else {
    now.push(el('p', { className: 'muted', text: `Your last period started ${formatDate(periods[0].startDate)}, a long time ago. Tap “Period started” when the next one begins.` }));
  }
  if (s.next) {
    now.push(el('p', { className: 'period-label', text: s.late
      ? `Next period was expected ${formatDate(s.next)} · ${days(s.late)} late`
      : `Next period: ${formatDate(s.next)} · ${nextWords(s).replace(/^Next in/, 'in').replace(/^Expected/, 'expected')}` }));
  }
  if (s.fertile) now.push(el('p', { text: `Fertile window (estimate): ${formatDate(s.fertile.from)} → ${formatDate(s.fertile.to)}` }));

  // Averages
  const notYet = ' · not enough data yet';
  const averages = [
    el('p', { className: 'period-label', text: `Average cycle: ${days(s.avgCycle)}${s.enoughCycles ? '' : notYet}` }),
    el('p', { className: 'period-label', text: `Average period: ${days(s.avgPeriod)}${s.enoughPeriods ? '' : notYet}` }),
    el('p', { className: 'muted', text: s.enoughCycles
      ? `From your last ${s.cycleCount} cycles.`
      : 'Until two cycles are logged, a usual 28-day cycle and 5-day period are used.' }),
  ];

  // Past cycles, newest first
  const past = s.cycles.length
    ? list(s.cycles.map((c) => listItem({
      title: `${formatDate(c.startDate)} → ${formatDate(addDays(c.nextStart, -1))}`,
      subtitle: c.gap
        ? `Gap? ${days(c.length)} · not counted in averages`
        : `Cycle ${days(c.length)} · Period ${c.periodLength ? days(c.periodLength) : 'no end date'}`,
    })))
    : emptyState({ emoji: '🌸', title: 'No full cycles yet', text: 'A cycle runs from one period’s start to the next. Log your next period to see the first one.' });

  return [
    card({ title: 'This cycle', module: 'period', children: [el('div', { className: 'stack period-stats' }, now)] }),
    card({ title: 'Your averages', module: 'period', children: [el('div', { className: 'stack period-stats' }, averages)] }),
    ...(s.irregular ? [card({ title: 'A gentle note 💗', module: 'period', children: [el('p', { className: 'period-note', text:
      `Your cycles look a bit irregular: ${s.reasons.join('; ')}. That can happen for lots of reasons, but it’s worth mentioning to a doctor.` })] })] : []),
    card({ title: 'Past cycles', module: 'period', children: [past] }),
    exportCard(opts.range || '6', opts.openTab),
    note,
  ];
}

// ---------- 🩺 Export for my doctor (PER-6) ----------
// Works whatever the 📊 Excel switch says, because it's started by hand. Nothing is sent anywhere.
function exportCard(range, openTab) {
  const pick = input({ label: 'Dates', type: 'select', value: range, options: REPORT_RANGES });
  const excel = button({ label: '📊 Excel file', variant: 'primary', onClick: async () => {
    const rep = await doctorReport(pick.input.value);
    saveFile(reportXlsx(rep), `lifetracker-cycle-report-${rep.to}.xlsx`);
    toast({ message: '📊 Cycle report saved to your Downloads' });
  } });
  const print = button({ label: '🖨️ Printable page (PDF)', variant: 'secondary', onClick: () => {
    openTab('cycles', { report: pick.input.value });
  } });
  return card({ title: 'Export for my doctor', module: 'period', children: [el('div', { className: 'stack' }, [
    el('p', { className: 'muted', text: 'Your cycles, averages and day log, to show or send to your doctor. It stays on your phone until you share it.' }),
    pick,
    el('div', { className: 'btn-row' }, [excel, print]),
  ])] });
}

const daysOrNone = (n, none = '—') => (n === null ? none : days(n));
const rangeWords = (rep) => `${formatDate(rep.from)} → ${formatDate(rep.to)}`;

/** Summary lines [label, value], the same for the Excel file and the printable page. */
function summaryLines(rep) {
  const notYet = 'Not enough data yet (needs 2)';
  return [
    ['Dates', rangeWords(rep)],
    ['Made on', formatDate(today())],
    ['Periods logged', String(rep.periodCount)],
    ['Cycles counted', String(rep.cycleCount)],
    ['Average cycle', daysOrNone(rep.avgCycle, notYet)],
    ['Average period', daysOrNone(rep.avgPeriod, notYet)],
    ['Shortest cycle', daysOrNone(rep.shortest)],
    ['Longest cycle', daysOrNone(rep.longest)],
    ...(rep.gaps ? [['Long gaps (not counted)', `${rep.gaps} (over 90 days, maybe not logged)`]] : []),
    ['Irregular?', rep.reasons.length ? `Yes: ${rep.reasons.join('; ')}` : 'No'],
  ];
}

/** One row per period, oldest first: [start, end, period length, cycle length, note]. */
function cycleRows(rep) {
  return rep.periods.map((r) => [
    r.startDate,
    r.endDate,
    r.periodLength,
    r.cycleLength,
    r.gap ? 'Gap? Not counted in averages' : !r.endDate ? 'Still going' : r.cycleLength === null ? 'Latest period' : '',
  ]);
}

const CYCLE_HEAD = ['Start', 'End', 'Period (days)', 'Cycle (days)', 'Note'];
const LOG_HEAD = ['Date', 'Flow', 'Symptoms', 'Mood', 'Note'];

function reportXlsx(rep) {
  const head = (names) => names.map((v) => ({ v, s: { bold: true, fill: 'period' } }));
  const date = (v) => (v ? { v, s: { num: 'date', align: 'left' } } : null);
  const text = (v) => (v ? { v, s: { align: 'left', wrap: true } } : null);
  const none = (msg) => [{ v: msg, s: { italic: true, color: 'muted' } }];

  const summary = [
    [{ v: '🌸 Cycle report', s: { bold: true, size: 16, fill: 'period' } }, { v: '', s: { fill: 'period' } }],
    ...summaryLines(rep).map(([k, v]) => [{ v: k, s: { bold: true } }, text(v)]),
    [],
    [{ v: 'Disclaimer', s: { bold: true } }, { v: ESTIMATE_NOTE, s: { italic: true, wrap: true, align: 'left' } }],
  ];
  const noteRow = summary.length - 1;

  const cycles = rep.periods.length
    ? cycleRows(rep).map(([s, e, pl, cl, n]) => [date(s), e ? date(e) : text('Still going'), pl, cl, text(n)])
    : [none('No periods in these dates')];
  const logs = rep.logs.length
    ? rep.logs.map((d) => [date(d.date), text(d.flow), text(d.symptoms), text(d.mood), text(d.note)])
    : [none('No days logged in these dates')];

  return makeXlsx([
    { name: 'Summary', cols: [24, 60], rows: summary, merges: ['A1:B1'], heights: { 0: 30, [noteRow]: 64 }, gridLines: false },
    {
      name: 'Cycles', cols: [14, 14, 14, 14, 30], rows: [head(CYCLE_HEAD), ...cycles], frozenRows: 1,
      filter: rep.periods.length ? `A1:E${cycles.length + 1}` : undefined,
    },
    {
      name: 'Daily log', cols: [14, 10, 32, 12, 50], rows: [head(LOG_HEAD), ...logs], frozenRows: 1,
      filter: rep.logs.length ? `A1:E${logs.length + 1}` : undefined,
    },
  ]);
}

/** A simple table for the printable page. `rows` are lists of text. */
function reportTable(headings, rows, emptyText) {
  if (!rows.length) return el('p', { className: 'muted', text: emptyText });
  return el('div', { className: 'report-table__wrap' }, [el('table', { className: 'report-table' }, [
    el('thead', {}, [el('tr', {}, headings.map((h) => el('th', { scope: 'col', text: h })))]),
    el('tbody', {}, rows.map((r) => el('tr', {}, r.map((v) => el('td', { text: v ?? '' }))))),
  ])]);
}

// The printable page: the same three parts as the Excel file. Buttons and app bars are hidden when printing.
async function reportPage(range, openTab) {
  const rep = await doctorReport(range);
  const back = button({ label: '◀ Back', variant: 'secondary', onClick: () => openTab('cycles', { range }) });
  const print = button({ label: '🖨️ Print / Save as PDF', variant: 'primary', onClick: () => window.print() });
  const iosApp = /iPhone|iPad|iPod/.test(navigator.userAgent)
    && (navigator.standalone || window.matchMedia('(display-mode: standalone)').matches);
  const controls = card({ module: 'period', className: 'no-print', children: [el('div', { className: 'stack' }, [
    el('div', { className: 'btn-row' }, [back, print]),
    el('p', { className: 'muted', text: 'Opens your phone’s Print screen. Pick “Save as PDF” to keep a PDF you can share.' }),
    iosApp ? el('p', { className: 'muted', text: 'On iPhone, if nothing happens: open the app in Safari, then print from there.' }) : null,
  ])] });

  const summary = el('table', { className: 'report-table report-table--summary' }, [el('tbody', {},
    summaryLines(rep).map(([k, v]) => el('tr', {}, [el('th', { scope: 'row', text: k }), el('td', { text: v })])))]);
  const cycles = reportTable(CYCLE_HEAD, cycleRows(rep).map(([s, e, pl, cl, n]) => [
    formatDate(s), e ? formatDate(e) : 'Still going', pl ?? '', cl ?? '', n,
  ]), 'No periods in these dates.');
  const logs = reportTable(LOG_HEAD, rep.logs.map((d) => [formatDate(d.date), d.flow, d.symptoms, d.mood, d.note]),
    'No days logged in these dates.');

  const report = el('div', { className: 'print-report stack' }, [
    card({ title: 'Cycle report', module: 'period', children: [summary] }),
    card({ title: 'Cycles', module: 'period', children: [cycles] }),
    card({ title: 'Daily log', module: 'period', children: [logs] }),
    card({ title: 'Disclaimer', module: 'period', className: 'disclaimer', children: [el('p', { className: 'period-note', text: ESTIMATE_NOTE })] }),
  ]);
  return [controls, report];
}

// ---------- 🗓️ Calendar (PER-4) ----------
// Weeks run Monday to Sunday, as everywhere else in the app.
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

async function calendarTab(opts = {}) {
  const [periods, settings, types] = await Promise.all([loadPeriods(), loadSettings(), visitTypes()]);
  const stats = cycleStats(periods);
  const est = estimates(stats);
  const visitType = gynaeType(settings, types); // PER-5: which 🩺 Medical log visits show ('' = none)
  const visitName = types.find((t) => t.id === visitType)?.name || '';
  const thisMonth = monthStart(today());
  // Back as far as the first period (or this month); forward to next month, or further if the expected period runs on.
  const oldest = periods.length ? monthStart(periods[periods.length - 1].startDate) : thisMonth;
  const nextMonth = addMonths(thisMonth, 1);
  const lastEst = est.expected ? monthStart(est.expected.to) : thisMonth;
  const newest = lastEst > nextMonth ? lastEst : nextMonth;
  let month = thisMonth;

  const title = el('p', { className: 'period-label cal-title', 'aria-live': 'polite' });
  const prev = button({ label: '◀', variant: 'secondary', ariaLabel: 'Previous month', onClick: () => go(-1) });
  const next = button({ label: '▶', variant: 'secondary', ariaLabel: 'Next month', onClick: () => go(1) });
  const toToday = button({ label: 'This month', variant: 'secondary', onClick: () => { month = thisMonth; draw(); } });
  const grid = el('div', { className: 'cal-grid' });
  const info = el('p', { className: 'muted cal-info', 'aria-live': 'polite' });
  const visitBox = el('div', { className: 'btn-row' }); // PER-5: "Open visit" / "Log this day" after tapping a 🩺 day

  function go(step) {
    const m = addMonths(month, step);
    if (m < oldest || m > newest) return;
    month = m;
    draw();
  }

  // Words for one day: used for its spoken label and the line under the grid.
  function words(m, visits = []) {
    const parts = [];
    if (visits.length) parts.push(`🩺 ${visitName}`);
    if (m.period) parts.push('🌸 Period day');
    if (m.expected) parts.push('🌸 Expected period (estimate)');
    if (m.fertile) parts.push('Fertile window (estimate)');
    if (m.logged) parts.push('📝 Logged');
    return parts;
  }

  let ticket = 0;
  async function draw() {
    const mine = ++ticket;
    const from = month;
    const to = monthEnd(month);
    const [logs, visits] = await Promise.all([dayLogsBetween(from, to), visitsBetween(visitType, from, to)]);
    if (mine !== ticket) return; // the month was changed again while this one loaded
    const day = today();
    title.textContent = formatMonth(month);
    prev.disabled = month <= oldest;
    next.disabled = month >= newest;
    toToday.disabled = month === thisMonth;
    info.textContent = 'Tap a day to log how it went.';
    visitBox.replaceChildren();

    const cells = WEEKDAYS.map((w) => el('span', { className: 'cal-head', 'aria-hidden': 'true', text: w }));
    for (let i = 0; i < daysFromMonday(from); i += 1) cells.push(el('span', { 'aria-hidden': 'true' }));
    for (const d of dateRange(from, to)) {
      const m = dayMarks(periods, est, logs, d);
      const future = d > day;
      const classes = ['cal-day'];
      if (m.period) classes.push('is-period');
      if (m.expected) classes.push('is-expected');
      if (m.fertile) classes.push('is-fertile');
      if (d === day) classes.push('is-today');
      if (future) classes.push('is-future');
      const dayVisits = visits.get(d) || [];
      const said = words(m, dayVisits);
      const b = el('button', {
        type: 'button', className: classes.join(' '),
        'aria-label': [d === day ? `Today, ${formatDate(d)}` : formatDate(d), ...said].join(', '),
      }, [
        el('span', { className: 'cal-num', text: String(Number(d.slice(8))) }),
        el('span', { className: 'cal-mark', 'aria-hidden': 'true', text: `${dayVisits.length ? '🩺' : ''}${m.logged ? '•' : ''}` }), // fertile days: a dotted outline only
      ]);
      b.addEventListener('click', () => {
        // PER-5: a 🩺 day asks which: open the visit, or log the day (past days and today).
        if (dayVisits.length) {
          info.textContent = `${formatDate(d, { weekday: true })}: ${said.join(' · ')}.`;
          visitBox.replaceChildren(
            button({ label: '🩺 Open visit', variant: 'secondary', onClick: () => { location.hash = `#/medical/visit/${dayVisits[0].id}`; } }),
            ...(future ? [] : [button({ label: 'Log this day', variant: 'secondary', onClick: () => opts.openTab('today', { day: d }) })]),
          );
          return;
        }
        visitBox.replaceChildren();
        if (!future) { opts.openTab('today', { day: d }); return; }
        info.textContent = `${formatDate(d, { weekday: true })}: ${said.length ? said.join(' · ') : 'nothing expected'}. Future days can’t be logged yet.`;
      });
      cells.push(b);
    }
    grid.replaceChildren(...cells);
  }
  await draw();

  const swatch = (cls, text = '') => el('span', { className: `cal-swatch ${cls}`.trim(), 'aria-hidden': 'true', text });
  const key = el('div', { className: 'cal-key' }, [
    el('span', {}, [swatch('is-period'), 'Period']),
    el('span', {}, [swatch('is-expected'), 'Expected period']),
    el('span', {}, [swatch('is-fertile'), 'Fertile window (estimate)']),
    el('span', {}, [swatch('is-logged'), 'Logged']),
    ...(visitType ? [el('span', {}, [swatch('', '🩺'), visitName])] : []),
    el('span', {}, [swatch('is-today'), 'Today']),
  ]);
  const late = stats.late ? [el('p', { className: 'muted', text: `Your period is ${days(stats.late)} late, so no estimates are shown.` })] : [];
  return [
    card({ title: 'Calendar', module: 'period', children: [
      el('div', { className: 'cal-nav' }, [prev, title, next]),
      grid,
      info,
      visitBox,
      el('div', { className: 'btn-row' }, [toToday]),
      ...late,
      key,
    ] }),
    card({ title: 'Disclaimer', module: 'period', className: 'disclaimer', children: [el('p', { className: 'period-note', text: ESTIMATE_NOTE })] }),
  ];
}

/** How many days the 1st of the month is after Monday (0 = Monday ... 6 = Sunday). */
const daysFromMonday = (first) => dateRange(weekStart(first), first).length - 1;

// ---------- ⚙️ Settings (PER-5) ----------
// Reminders ("expected in 2 days", daily pill with its time) and which 🩺 Medical log visits show on the calendar.
// Each change saves straight away. Settings are never synced.
async function settingsTab() {
  const [settings, types] = await Promise.all([loadSettings(), visitTypes()]);
  const save = async (values, message = 'Saved ✅') => {
    Object.assign(settings, await saveSettingsValues(values));
    toast({ message });
  };
  const yesNo = (label, value, hint) => input({ label, type: 'select', value: value ? 'yes' : 'no', hint, options: [{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }] });

  // 🔔 Phone notifications: a button while they're off, a line when they can't be used.
  const notifyBox = el('div', { className: 'stack' });
  function drawNotify() {
    const state = notificationState();
    if (state === 'on') {
      notifyBox.replaceChildren(el('p', { className: 'muted', text: '🔔 Phone notifications are on.' }));
    } else if (state === 'off') {
      notifyBox.replaceChildren(
        el('p', { className: 'muted', text: 'Phone notifications are off, so reminders show as a banner inside the app.' }),
        button({ label: '🔔 Turn on phone notifications', variant: 'secondary', block: true, onClick: async () => { await askPermission(); drawNotify(); } }),
      );
    } else {
      notifyBox.replaceChildren(el('p', { className: 'muted', text: state === 'blocked'
        ? 'Phone notifications are blocked for this app in your phone settings, so reminders show as a banner inside the app.'
        : 'This phone can’t show notifications here, so reminders show as a banner inside the app.' }));
    }
  }
  drawNotify();
  const askIfOff = async () => { if (notificationState() === 'off') { await askPermission(); drawNotify(); } };

  const expect = yesNo('🌸 “Period expected in 2 days” reminder', settings.expectReminder, 'Once per cycle, 2 days before your next period is expected.');
  expect.input.addEventListener('change', async () => {
    const on = expect.input.value === 'yes';
    await save({ expectReminder: on });
    if (on) await askIfOff();
  });

  const pill = yesNo('💊 Daily pill reminder', settings.pillReminder, 'A reminder each day at your time, with a 1-tap “✓ Taken” on Home.');
  const time = input({ label: 'Pill time', name: 'pillTime', type: 'time', value: settings.pillTime || '21:00' });
  const taken = el('p', { className: 'muted' });
  const drawTaken = () => {
    taken.textContent = settings.pillTaken
      ? `Last ticked: ${settings.pillTaken === today() ? 'today' : formatDate(settings.pillTaken)}`
      : 'Not ticked yet.';
  };
  const showPill = () => { time.hidden = !settings.pillReminder; taken.hidden = !settings.pillReminder; };
  drawTaken();
  showPill();
  pill.input.addEventListener('change', async () => {
    const on = pill.input.value === 'yes';
    await save({ pillReminder: on, pillNudged: '' });
    showPill();
    if (on) await askIfOff();
  });
  time.input.addEventListener('change', async () => {
    const v = time.input.value;
    if (!/^\d{2}:\d{2}$/.test(v)) { time.setError('Please pick a time.'); return; }
    time.setError('');
    await save({ pillTime: v, pillNudged: '' }, `Pill reminder at ${formatTime(v)} ✅`);
  });

  // 🩺 Which Medical log visit type shows on the calendar.
  const picked = gynaeType(settings, types);
  const visit = input({
    label: '🩺 Medical log visits to show on the calendar', type: 'select', value: picked,
    options: [{ value: '', label: 'None' }, ...types.map((t) => ({ value: t.id, label: t.name }))],
    hint: types.length ? 'e.g. your gynaecologist visits. Tap one on the calendar to open it.' : 'Open 🩺 Medical log once to set up your visit types.',
  });
  visit.input.addEventListener('change', () => save({ gynaeTypeId: visit.input.value }));

  return [
    card({ title: 'Reminders', module: 'period', children: [el('div', { className: 'stack' }, [
      expect, pill, time, taken, notifyBox,
      el('p', { className: 'muted', text: 'Reminders show when the app is open or was used recently, or as a banner when you next open it.' }),
    ])] }),
    card({ title: 'Calendar', module: 'period', children: [visit] }),
  ];
}
