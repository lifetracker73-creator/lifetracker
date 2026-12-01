// 🌸 Period tracker redesign (PER-R1, PER-R2): calm, simple, no questions asked, transparent arithmetic.
// Cycle: soft countdown ring ("Period in X days" / "Period Day X"), one big 🩸 Period Started Today / ✓ Period Ended,
//   3-card rhythm strip (Next Period, Ovulation Est. −14 d, Cycle Span) with the maths in one line, optional
//   1-tap flow / comfort chips.
// Forecast: the next 4 cycles (period days and estimated ovulation) above the month calendar.
// History: every period with start, end, length and gap from the one before (edit / delete), + Log Past Period, and the
//   forecast basis: Auto-avg (your logged gaps) or Manual (− / + cycle and period length).
import { el, button, card, pills, stepper, bottomSheet, input, toast, progressRing, statPill } from '../core/ui.js';
import { today, addDays, daysBetween, formatDate } from '../core/dates.js';
import { cheer, floatXp, quip, bias } from '../core/fx.js';
import * as cycle from '../core/cycle.js';

const changed = () => document.dispatchEvent(new CustomEvent('periodchange'));
const CHIPS = [['light', '💧 Light', 'flow'], ['medium', '💧💧 Medium', 'flow'], ['heavy', '💧💧💧 Heavy', 'flow'], ['cramps', '🌀 Cramps', 'symptom'], ['fine', '🌿 Fine', 'fine']];

async function facts() {
  const [periods, settings] = await Promise.all([cycle.loadPeriods(), cycle.loadSettings()]);
  const stats = cycle.cycleStats(periods, today());
  return { periods, settings, stats, current: cycle.ongoing(periods) };
}

// ---------- 🌸 Cycle ----------
export async function cycleExtras(redraw) {
  const { periods, stats, current, settings } = await facts();
  const day = today();
  const action = cycle.todayAction(periods, day);
  let ringText;
  let ringSub;
  let pct = 0;
  if (current) {
    const n = cycle.periodLength(current, day);
    ringText = `Day ${n}`;
    ringSub = 'of your period';
    pct = Math.min(100, (n / (stats.avgPeriod || 5)) * 100);
  } else if (stats.late) {
    ringText = `${stats.late}d`;
    ringSub = 'later than expected';
    pct = 100;
  } else if (stats.daysUntil !== null) {
    ringText = `${stats.daysUntil}`;
    ringSub = stats.daysUntil === 1 ? 'day to period' : 'days to period';
    pct = Math.max(0, Math.min(100, ((stats.avgCycle - stats.daysUntil) / stats.avgCycle) * 100));
  } else {
    ringText = '—';
    ringSub = 'log a period to start';
  }
  const ring = progressRing({ percent: pct, size: 168, stroke: 12, label: `${ringText} ${ringSub}`, children: [el('strong', { className: 'cycle-ring__big', text: ringText }), el('span', { className: 'muted', text: ringSub })] });
  ring.classList.add('mod-period');
  const toggle = action === 'end'
    ? button({ label: '✓ Period Ended', variant: 'primary', block: true, onClick: async () => { const r = await cycle.endPeriod(day); if (r) { cheer(await quip('period')); toast({ message: 'Period ended today', actionLabel: 'Undo', onAction: async () => { await r.undo(); changed(); } }); floatXp(10); } changed(); } })
    : action === 'start'
      ? button({ label: '🩸 Period Started Today', variant: 'primary', block: true, onClick: async () => { const undo = await cycle.startPeriod(day); if (undo) { cheer(await quip('period')); toast({ message: 'Period started today', actionLabel: 'Undo', onAction: async () => { await undo(); changed(); } }); floatXp(10); } changed(); } })
      : el('p', { className: 'muted', text: 'Your period ended today. 🌿' });
  const ovulation = stats.next ? addDays(stats.next, -14) : '';
  const strip = el('div', { className: 'rhythm' }, [
    el('div', { className: 'rhythm__card' }, [el('span', { className: 'eyebrow', text: 'Next period' }), el('strong', { text: stats.next ? formatDate(stats.next).split(' ').slice(0, 2).join(' ') : '—' })]),
    el('div', { className: 'rhythm__card' }, [el('span', { className: 'eyebrow', text: 'Ovulation est. (−14d)' }), el('strong', { text: ovulation ? formatDate(ovulation).split(' ').slice(0, 2).join(' ') : '—' })]),
    el('div', { className: 'rhythm__card' }, [el('span', { className: 'eyebrow', text: 'Cycle span' }), el('strong', { text: `${stats.avgCycle} d` })]),
  ]);
  const basis = settings.basis === 'manual' ? 'your manual cycle length' : stats.enoughCycles ? `the average of your last ${stats.cycleCount} cycles` : 'a typical 28 days until you log 2 cycles';
  // Optional chips for today: flow (period days) or comfort, saved to the day log.
  const log = await cycle.getDayLog(day);
  const onChips = new Set([log?.flow, ...(log?.symptoms || []), log?.mood === '😊' ? 'fine' : null].filter(Boolean));
  const chips = el('div', { className: 'pills pills--small' }, CHIPS.filter(([, , kind]) => kind !== 'flow' || current).map(([v, label, kind]) => el('button', {
    type: 'button', className: `pill${onChips.has(v) ? ' is-on' : ''}`, 'aria-pressed': String(onChips.has(v)),
    onClick: async () => {
      const cur = await cycle.getDayLog(day);
      const symptoms = new Set(cur?.symptoms || []);
      const changes = {};
      if (kind === 'flow') changes.flow = cur?.flow === v ? '' : v;
      else if (kind === 'symptom') { if (symptoms.has(v)) symptoms.delete(v); else symptoms.add(v); changes.symptoms = [...symptoms]; }
      else changes.mood = cur?.mood === '😊' ? '' : '😊';
      await cycle.saveDayLog(day, changes);
      bias('fogg');
      redraw();
    },
  }, [label])));
  return [
    el('section', { className: 'card cycle-hero' }, [ring, toggle]),
    card({
      title: 'Your rhythm', module: 'period',
      children: [el('div', { className: 'stack' }, [
        strip,
        el('p', { className: 'muted', text: `Next period = last start + ${stats.avgCycle} days (${basis}). Ovulation estimate = next period − 14 days. Simple arithmetic, never a guess dressed up as science.` }),
      ])],
    }),
    card({ title: 'Today (optional)', module: 'period', children: [el('div', { className: 'stack' }, [chips, el('p', { className: 'muted', text: 'Zero pressure. Tap if you like; skip if you don\'t.' })])] }),
  ];
}

// ---------- 🗓️ Forecast ----------
export async function forecastExtras() {
  const { stats } = await facts();
  if (!stats.next) {
    return [card({ title: 'Next 4 cycles', module: 'period', children: [el('p', { className: 'muted', text: 'Log your latest period to see a forecast.' })] })];
  }
  const rows = Array.from({ length: 4 }, (_, i) => {
    const start = addDays(stats.late ? today() : stats.next, stats.avgCycle * i);
    return { start, end: addDays(start, stats.avgPeriod - 1), ovulation: addDays(start, -14) };
  });
  return [card({
    title: 'Next 4 cycles', module: 'period',
    children: [el('div', { className: 'stack' }, rows.map((r, i) => el('div', { className: 'forecast-row' }, [
      el('span', { className: 'forecast-row__n', text: String(i + 1) }),
      el('div', { className: 'forecast-row__text' }, [
        el('strong', { text: `🩸 ${formatDate(r.start)} → ${formatDate(r.end)}` }),
        el('span', { className: 'muted', text: `🥚 Ovulation est. ${formatDate(r.ovulation)} · ${daysBetween(today(), r.start) > 0 ? `in ${daysBetween(today(), r.start)} days` : 'any day now'}` }),
      ]),
    ])))],
  })];
}

// ---------- 📜 History ----------
function periodSheet(p = null, after) {
  const sheet = bottomSheet({ title: p ? '✏️ Change period' : '📅 Log a past period', module: 'period' });
  const start = input({ label: 'Started', type: 'date', value: p?.startDate || addDays(today(), -28), max: today() });
  const end = input({ label: 'Ended (empty if still going)', type: 'date', value: p?.endDate || '', max: today() });
  sheet.body.append(start, end, button({
    label: 'Save', variant: 'primary', block: true,
    onClick: async () => {
      const periods = await cycle.loadPeriods();
      const res = cycle.checkPeriod({ startDate: start.input.value, endDate: end.input.value }, periods, p?.id || null);
      if (res.error) { (res.error[0] === 'start' ? start : end).setError(res.error[1]); return; }
      if (p) await cycle.changePeriod(p.id, res.data); else await cycle.addPeriod(res.data);
      sheet.close();
      cheer(p ? '🌸 Period updated' : '🌸 Past period saved');
      changed();
      after?.();
    },
  }));
  sheet.open();
}

export async function historyExtras(redraw) {
  const { periods, settings, stats } = await facts();
  const asc = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const gapOf = (p) => { const i = asc.indexOf(p); return i > 0 ? daysBetween(asc[i - 1].startDate, p.startDate) : null; };
  const list = periods.length ? el('div', { className: 'stack' }, periods.map((p) => {
    const w = cycle.periodWords(p);
    const gap = gapOf(p);
    return el('div', { className: 'period-row' }, [
      el('div', { className: 'period-row__text' }, [
        el('strong', { text: w.range }),
        el('span', { className: 'muted', text: `${w.length}${gap !== null ? ` · ${gap}-day gap from the one before` : ''}` }),
      ]),
      button({ icon: 'edit', variant: 'ghost', ariaLabel: 'Change this period', onClick: () => periodSheet(p, redraw) }),
      button({
        icon: 'trash', variant: 'ghost', ariaLabel: 'Delete this period',
        onClick: async () => { const undo = await cycle.deletePeriod(p.id); changed(); if (undo) toast({ message: 'Period deleted', actionLabel: 'Undo', onAction: async () => { await undo(); changed(); } }); },
      }),
    ]);
  })) : el('p', { className: 'muted', text: 'No periods logged yet.' });
  const manual = settings.basis === 'manual';
  const cycleStep = stepper({ value: Number(settings.manualCycle) || stats.avgCycle || 28, steps: [-1, 1], min: 15, max: 60, unit: 'days', label: 'Cycle length', onChange: async (v) => { await cycle.saveSettingsValues({ manualCycle: v }); changed(); } });
  const periodStep = stepper({ value: Number(settings.manualPeriod) || stats.avgPeriod || 5, steps: [-1, 1], min: 1, max: 14, unit: 'days', label: 'Period duration', onChange: async (v) => { await cycle.saveSettingsValues({ manualPeriod: v }); changed(); } });
  return [
    card({ title: 'Your periods', module: 'period', children: [el('div', { className: 'stack' }, [button({ label: '+ Log Past Period', variant: 'primary', block: true, onClick: () => periodSheet(null, redraw) }), list])] }),
    card({
      title: 'Forecast basis', module: 'period',
      children: [el('div', { className: 'stack' }, [
        pills({ label: 'Basis', value: manual ? 'manual' : 'auto', options: [{ value: 'auto', label: '📊 Auto-avg' }, { value: 'manual', label: '✋ Manual' }], onChange: async (v) => { await cycle.saveSettingsValues({ basis: v, manualCycle: Number(settings.manualCycle) || stats.avgCycle, manualPeriod: Number(settings.manualPeriod) || stats.avgPeriod }); changed(); } }),
        manual ? el('div', { className: 'stack' }, [el('p', { className: 'field__label', text: 'Cycle length' }), cycleStep, el('p', { className: 'field__label', text: 'Period duration' }), periodStep])
          : el('p', { className: 'muted', text: stats.enoughCycles ? `Auto: average of your last ${stats.cycleCount} cycles (${stats.avgCycle} days) and periods (${stats.avgPeriod} days). Gaps over 90 days are left out.` : 'Auto: uses 28 / 5 days until 2 cycles are logged.' }),
        statPill(`Using ${stats.avgCycle}-day cycles · ${stats.avgPeriod}-day periods`, { module: 'period' }),
      ])],
    }),
  ];
}

// ---------- ➕ Period composer ----------
export async function composer() {
  const { periods } = await facts();
  const action = cycle.todayAction(periods, today());
  const sheet = bottomSheet({ title: '🌸 Period', module: 'period' });
  sheet.body.append(
    action === 'end' ? button({ label: '✓ Period ended today', variant: 'primary', block: true, onClick: async () => { await cycle.endPeriod(today()); sheet.close(); cheer('🌸 Period ended today'); changed(); } })
      : action === 'start' ? button({ label: '🩸 Period started today', variant: 'primary', block: true, onClick: async () => { await cycle.startPeriod(today()); sheet.close(); cheer('🌸 Period started today'); changed(); } }) : null,
    button({ label: '📅 Log a past period', variant: 'secondary', block: true, onClick: () => { sheet.close(); periodSheet(null); } }),
  );
  sheet.open();
}
