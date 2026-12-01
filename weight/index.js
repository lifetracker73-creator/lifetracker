// ⚖️ Weight (WGT-1…3, redesigned in WGT-R1 and WGT-R2).
// Tabs: Log & BMI | History | Target & Height ("#/weight", "#/weight/history", "#/weight/target").
// Log & BMI: −0.5 / −0.1 / +0.1 / +0.5 stepper anchored to your last weigh-in (or type it), kg / lbs, calm context tags
//   (🌅 Fasted, 🏋️ Post-Gym, 💧 Hydrated, 🧂 Late Meal), any date (one weigh-in per day; saving again replaces it),
//   current and target BMI, colour BMI gauge with a pointer, healthy weight range for your height, recent weigh-ins.
// History: weights with a calm 7-day smooth average and a dashed target line (30 / 90 / 365 days), change since start.
// Target & Height: height in cm or ft / in (kept in sync), target weight, lose / maintain / gain wording, progress bar,
//   weekly pace and ETA, 🍱 Auto-Sync Food Targets.
// Saved: weight entries { date, weightKg, tags }; weight settings { heightCm, goalKg, heightUnit, unit, startKg }.
import { el, button, card, subTabs, pills, stepper, bottomSheet, input, toast, progressBar, statPill, metric } from '../core/ui.js';
import { add, update, remove, restore, list as listAll, listByDate, getSettings, saveSettings } from '../core/storage.js';
import { today, formatDate, addDays, dateRange, daysBetween } from '../core/dates.js';
import { formatKg, formatCm, formatNumber } from '../core/format.js';
import { lineChart } from '../core/charts.js';
import { quip, cheer, floatXp, bias } from '../core/fx.js';
import { applyPreset, PRESETS } from '../core/foodtargets.js';

const MIN_KG = 20;
const MAX_KG = 300;
const LB = 2.20462;
const CM_PER_INCH = 2.54;
const DEFAULTS = { heightCm: null, goalKg: null, heightUnit: 'cm', unit: 'kg', startKg: null };
const TAGS = [['fasted', '🌅 Fasted'], ['postgym', '🏋️ Post-Gym'], ['hydrated', '💧 Hydrated'], ['latemeal', '🧂 Late Meal']];
const TABS = [{ key: 'log', label: '⚖️ Log & BMI' }, { key: 'history', label: '📈 History' }, { key: 'target', label: '🎯 Target & Height' }];
const BANDS = [['Underweight', 0, 18.5, 'under'], ['Healthy', 18.5, 25, 'healthy'], ['Overweight', 25, 30, 'over'], ['Obese', 30, 99, 'obese']];

const round1 = (n) => Math.round(n * 10) / 10;
const toUnit = (kg, unit) => (unit === 'lbs' ? round1(kg * LB) : round1(kg));
const fromUnit = (v, unit) => (unit === 'lbs' ? round1(v / LB) : round1(v));
const wText = (kg, unit) => (unit === 'lbs' ? `${formatNumber(toUnit(kg, unit), 1)} lbs` : formatKg(kg));
function cmToFeetInches(cm) {
  const totalInches = Math.round(cm / CM_PER_INCH);
  return { ft: Math.floor(totalInches / 12), inch: totalInches % 12 };
}
export function bmiOf(kg, cm) {
  const m = cm / 100;
  return round1(kg / (m * m));
}
const bandOf = (bmi) => BANDS.find(([, lo, hi]) => bmi >= lo && bmi < hi) || BANDS[3];

async function loadAll() {
  const [settings, entries] = await Promise.all([getSettings('weight', DEFAULTS), listAll('weight')]);
  entries.sort((a, b) => a.date.localeCompare(b.date));
  return { s: { ...DEFAULTS, ...settings }, entries };
}

function sevenDayAverage(byDate, date) {
  const values = dateRange(addDays(date, -6), date).map((d) => byDate[d]).filter((v) => v != null);
  return values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null;
}

/** Saves a weigh-in (one per day: replaces that day's). */
async function saveWeight(date, kg, tags) {
  const [existing] = await listByDate('weight', date);
  if (existing) await update('weight', existing.id, { weightKg: kg, tags });
  else await add('weight', { date, weightKg: kg, tags });
  floatXp(10);
  cheer(await quip('weight'));
  bias('framing');
  document.dispatchEvent(new CustomEvent('weightchange'));
}

/** BMI gauge with a pointer for the current BMI (and a small mark for the target). */
function gauge(bmi, targetBmi) {
  const pos = (b) => `${Math.max(0, Math.min(100, ((b - 15) / (40 - 15)) * 100))}%`;
  return el('div', { className: 'bmi-gauge', role: 'img', 'aria-label': `BMI ${bmi}, ${bandOf(bmi)[0]}` }, [
    el('div', { className: 'bmi-gauge__bar' }, BANDS.map(([name, lo, hi, cls]) => el('span', {
      className: `bmi-gauge__band bmi--${cls}`, style: `flex:${Math.min(hi, 40) - Math.max(lo, 15)}`, title: name,
    }))),
    el('span', { className: 'bmi-gauge__pointer', style: `left:${pos(bmi)}` }, [el('i'), el('b', { text: formatNumber(bmi, 1) })]),
    targetBmi ? el('span', { className: 'bmi-gauge__target', style: `left:${pos(targetBmi)}`, title: `Target BMI ${targetBmi}` }) : null,
    el('div', { className: 'bmi-gauge__labels' }, BANDS.map(([name]) => el('span', { text: name }))),
  ]);
}

// ---------- ⚖️ Log & BMI ----------
async function logTab(box, redraw) {
  const { s, entries } = await loadAll();
  const unit = s.unit === 'lbs' ? 'lbs' : 'kg';
  const last = entries[entries.length - 1];
  let date = today();
  let tags = [];
  const anchor = stepper({
    value: toUnit(last?.weightKg || 70, unit), steps: unit === 'lbs' ? [-1, -0.2, 0.2, 1] : [-0.5, -0.1, 0.1, 0.5],
    min: toUnit(MIN_KG, unit), max: toUnit(MAX_KG, unit), decimals: 1, unit, label: 'Weight',
  });
  const dateBox = input({ label: 'Date', type: 'date', value: date, max: today() });
  dateBox.input.addEventListener('change', async () => {
    date = dateBox.input.value || today();
    const [onDay] = await listByDate('weight', date);
    if (onDay) { anchor.value = toUnit(onDay.weightKg, unit); tagPills.value = onDay.tags || []; tags = onDay.tags || []; }
  });
  const tagPills = pills({ label: 'Context', multi: true, small: true, value: [], options: TAGS.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { tags = v; } });
  const unitPills = pills({ label: 'Unit', small: true, value: unit, options: [{ value: 'kg', label: 'kg' }, { value: 'lbs', label: 'lbs' }], onChange: async (v) => { await saveSettings('weight', { unit: v }); redraw(); } });
  const save = button({
    label: 'Save weigh-in', variant: 'primary', block: true,
    onClick: async () => {
      const kg = fromUnit(anchor.value, unit);
      if (kg < MIN_KG || kg > MAX_KG) { toast({ message: `Please enter a weight between ${MIN_KG} and ${MAX_KG} kg.` }); return; }
      await saveWeight(date, kg, tags);
    },
  });
  const parts = [card({
    title: last ? `Last: ${wText(last.weightKg, unit)} · ${formatDate(last.date)}` : 'Your first weigh-in', module: 'weight',
    children: [el('div', { className: 'stack' }, [unitPills, anchor, dateBox, el('p', { className: 'field__label', text: 'How was it? (optional, keeps the number calm)' }), tagPills, save])],
  })];
  if (last && s.heightCm) {
    const bmi = bmiOf(last.weightKg, s.heightCm);
    const targetBmi = s.goalKg ? bmiOf(s.goalKg, s.heightCm) : null;
    const m = s.heightCm / 100;
    const [band] = bandOf(bmi);
    parts.push(card({
      title: 'BMI', module: 'weight',
      children: [el('div', { className: 'stack' }, [
        el('div', { className: 'metric-row' }, [
          el('div', { className: 'mini-card' }, [metric({ value: formatNumber(bmi, 1), label: 'Current BMI', sub: band })]),
          el('div', { className: 'mini-card' }, [metric({ value: targetBmi ? formatNumber(targetBmi, 1) : '—', label: 'Target BMI', sub: targetBmi ? bandOf(targetBmi)[0] : 'Set a target' })]),
        ]),
        gauge(bmi, targetBmi),
        el('p', { className: 'nudge', text: `🌿 Healthy range for ${formatCm(s.heightCm)}: ${wText(18.5 * m * m, unit)} – ${wText(24.9 * m * m, unit)} (BMI 18.5–24.9)` }),
        el('p', { className: 'muted', text: 'BMI is a rough guide; muscle, age and build matter too.' }),
      ])],
    }));
  } else if (!s.heightCm) {
    parts.push(el('div', { className: 'nudge' }, [el('span', { text: '📏 Add your height in Target & Height to see your BMI and healthy range.' }), button({ label: 'Add height', variant: 'secondary', onClick: () => { location.hash = '#/weight/target'; } })]));
  }
  const recent = [...entries].reverse().slice(0, 10);
  parts.push(card({
    title: 'Recent weigh-ins', module: 'weight',
    children: [recent.length ? el('div', { className: 'stack' }, recent.map((e, i) => {
      const prev = recent[i + 1];
      const diff = prev ? round1(e.weightKg - prev.weightKg) : null;
      return el('div', { className: 'list-item' }, [
        el('div', { className: 'list-item__main' }, [
          el('div', { className: 'list-item__title', text: `${wText(e.weightKg, unit)}${diff ? ` (${diff > 0 ? '+' : '−'}${wText(Math.abs(diff), unit)})` : ''}` }),
          el('div', { className: 'list-item__subtitle', text: [formatDate(e.date), ...(e.tags || []).map((t) => TAGS.find(([v]) => v === t)?.[1])].filter(Boolean).join(' · ') }),
        ]),
        el('div', { className: 'list-item__actions' }, [
          button({ icon: 'edit', variant: 'ghost', ariaLabel: `Change ${formatDate(e.date)}`, onClick: () => { dateBox.input.value = e.date; date = e.date; anchor.value = toUnit(e.weightKg, unit); tagPills.value = e.tags || []; tags = e.tags || []; window.scrollTo({ top: 0, behavior: 'smooth' }); } }),
          button({
            icon: 'trash', variant: 'ghost', ariaLabel: `Delete ${formatDate(e.date)}`,
            onClick: async () => { const r = await remove('weight', e.id); redraw(); toast({ message: `Deleted ${formatDate(e.date)}`, actionLabel: 'Undo', onAction: async () => { await restore('weight', r); redraw(); } }); },
          }),
        ]),
      ]);
    })) : el('p', { className: 'muted', text: 'No weigh-ins yet. Your first one sets the anchor for 1-tap steps.' })],
  }));
  box.replaceChildren(...parts);
}

// ---------- 📈 History ----------
async function historyTab(box) {
  const { s, entries } = await loadAll();
  const unit = s.unit === 'lbs' ? 'lbs' : 'kg';
  const byDate = Object.fromEntries(entries.map((e) => [e.date, e.weightKg]));
  let days = 30;
  const chartBox = el('div', { className: 'chart-box' });
  const note = el('p', { className: 'progress-note' });
  let chart = null;
  async function paint() {
    const dates = dateRange(addDays(today(), -(days - 1)), today());
    const raw = dates.map((d) => (byDate[d] != null ? toUnit(byDate[d], unit) : null));
    const avg = dates.map((d) => { const a = sevenDayAverage(byDate, d); return a == null ? null : toUnit(a, unit); });
    const config = {
      labels: dates, series: [{ label: '7-day average', values: avg }, { label: 'Weigh-ins', values: raw }],
      goal: s.goalKg ? toUnit(s.goalKg, unit) : null, goalLabel: 'Target', format: (v) => `${formatNumber(v, 1)} ${unit}`,
    };
    if (chart) (await chart).update(config);
    else { chart = lineChart(chartBox, { module: 'weight', ...config, beginAtZero: false }); await chart; }
    const logged = dates.filter((d) => byDate[d] != null);
    if (logged.length < 2) note.textContent = 'Log a few more days to see your trend ✨';
    else {
      const a = sevenDayAverage(byDate, logged[logged.length - 1]);
      const b = sevenDayAverage(byDate, logged[0]);
      const diff = round1(a - b);
      note.textContent = diff === 0 ? `➖ Steady since ${formatDate(logged[0])}` : `${diff < 0 ? '📉' : '📈'} 7-day average ${diff < 0 ? '−' : '+'}${wText(Math.abs(diff), unit)} since ${formatDate(logged[0])}`;
    }
  }
  const range = pills({ label: 'Days', small: true, value: 30, options: [30, 90, 365].map((d) => ({ value: d, label: `${d} days` })), onChange: (v) => { days = Number(v); paint(); } });
  box.replaceChildren(card({
    title: '7-day smooth average', module: 'weight',
    children: [el('div', { className: 'stack' }, [range, chartBox, note, el('p', { className: 'muted', text: 'Daily weight jumps with water and food. The smooth line is the real story.' })])],
  }));
  await paint();
}

// ---------- 🎯 Target & Height ----------
async function targetTab(box, redraw) {
  const { s, entries } = await loadAll();
  const unit = s.unit === 'lbs' ? 'lbs' : 'kg';
  const last = entries[entries.length - 1];
  const parts = [];
  // Height in cm or ft/in, kept in sync.
  let hUnit = s.heightUnit === 'ftin' ? 'ftin' : 'cm';
  const cmBox = input({ label: 'Height (cm)', type: 'number', inputmode: 'decimal', value: s.heightCm ? String(s.heightCm) : '', placeholder: 'e.g. 165' });
  const fi = s.heightCm ? cmToFeetInches(s.heightCm) : { ft: '', inch: '' };
  const ftBox = input({ label: 'Feet', type: 'number', inputmode: 'numeric', value: String(fi.ft), placeholder: '5' });
  const inBox = input({ label: 'Inches', type: 'number', inputmode: 'numeric', value: String(fi.inch), placeholder: '5' });
  const ftRow = el('div', { className: 'field-grid' }, [ftBox, inBox]);
  const syncFromCm = () => { const cm = Number(cmBox.input.value); if (cm > 0) { const x = cmToFeetInches(cm); ftBox.input.value = x.ft; inBox.input.value = x.inch; } };
  const syncFromFt = () => { const cm = (Number(ftBox.input.value) * 12 + Number(inBox.input.value || 0)) * CM_PER_INCH; if (cm > 0) cmBox.input.value = String(Math.round(cm)); };
  cmBox.input.addEventListener('input', syncFromCm);
  ftBox.input.addEventListener('input', syncFromFt);
  inBox.input.addEventListener('input', syncFromFt);
  const showUnit = () => { cmBox.hidden = hUnit !== 'cm'; ftRow.hidden = hUnit !== 'ftin'; };
  showUnit();
  parts.push(card({
    title: 'Height', module: 'weight',
    children: [el('div', { className: 'stack' }, [
      pills({ label: 'Height unit', small: true, value: hUnit, options: [{ value: 'cm', label: 'cm' }, { value: 'ftin', label: 'ft / in' }], onChange: (v) => { hUnit = v; showUnit(); } }),
      cmBox, ftRow,
      button({
        label: 'Save height', variant: 'primary',
        onClick: async () => {
          const cm = Math.round(Number(cmBox.input.value) * 10) / 10;
          if (!(cm >= 80 && cm <= 250)) { toast({ message: 'Please enter a height between 80 and 250 cm.' }); return; }
          await saveSettings('weight', { heightCm: cm, heightUnit: hUnit });
          toast({ message: `Height saved: ${formatCm(cm)}` });
          redraw();
        },
      }),
    ])],
  }));
  // Target weight
  const goal = stepper({ value: toUnit(s.goalKg || last?.weightKg || 65, unit), steps: unit === 'lbs' ? [-2, -0.5, 0.5, 2] : [-1, -0.5, 0.5, 1], min: toUnit(MIN_KG, unit), max: toUnit(MAX_KG, unit), decimals: 1, unit, label: 'Target weight' });
  const targetParts = [goal, button({
    label: 'Save target', variant: 'primary',
    onClick: async () => {
      const kg = fromUnit(goal.value, unit);
      await saveSettings('weight', { goalKg: kg, startKg: last?.weightKg ?? kg });
      toast({ message: `Target set: ${wText(kg, unit)} 🎯` });
      redraw();
    },
  })];
  if (s.goalKg && last) {
    const start = s.startKg ?? entries[0].weightKg;
    const total = Math.abs(start - s.goalKg);
    const done = Math.abs(start - last.weightKg);
    const dir = s.goalKg < start - 0.2 ? 'lose' : s.goalKg > start + 0.2 ? 'gain' : 'keep';
    const left = round1(Math.abs(last.weightKg - s.goalKg));
    // Pace: change in the 7-day average over the last 4 weeks.
    const byDate = Object.fromEntries(entries.map((e) => [e.date, e.weightKg]));
    const nowAvg = sevenDayAverage(byDate, last.date);
    const thenEntry = entries.find((e) => daysBetween(e.date, last.date) <= 28);
    const thenAvg = thenEntry ? sevenDayAverage(byDate, thenEntry.date) : null;
    const weeks = thenEntry ? Math.max(1, daysBetween(thenEntry.date, last.date) / 7) : 0;
    const pace = thenAvg != null && weeks ? round1((nowAvg - thenAvg) / weeks) : null;
    const goodDir = pace && ((dir === 'lose' && pace < 0) || (dir === 'gain' && pace > 0));
    const eta = goodDir && left ? Math.ceil(left / Math.abs(pace)) : null;
    targetParts.unshift(
      statPill(dir === 'lose' ? '📉 Weight loss goal' : dir === 'gain' ? '💪 Muscle / weight gain goal' : '⚖️ Maintenance goal', { module: 'weight' }),
      el('p', { className: 'target__big', text: left <= 0.2 ? '🎉 You\'re at your target!' : `${wText(left, unit)} to go` }),
      progressBar({ value: dir === 'keep' ? 1 : Math.min(done, total), max: dir === 'keep' ? 1 : Math.max(total, 0.1), label: 'Progress to target' }),
      el('p', { className: 'muted', text: `${wText(start, unit)} → ${wText(last.weightKg, unit)} → ${wText(s.goalKg, unit)}${pace != null ? ` · pace ${pace > 0 ? '+' : pace < 0 ? '−' : ''}${wText(Math.abs(pace), unit)}/week` : ''}${eta ? ` · about ${eta} week${eta === 1 ? '' : 's'} to go` : ''}` }),
    );
    const preset = dir === 'lose' ? 'cut' : dir === 'gain' ? 'muscle' : 'balanced';
    targetParts.push(button({
      label: `🍱 Auto-Sync Food Targets (${PRESETS[preset].label})`, variant: 'secondary', block: true,
      onClick: async () => {
        const t = await applyPreset(preset);
        cheer(`🍱 Food targets set: ${formatNumber(t.kcal)} kcal, ${t.proteinG} g protein`);
        bias('fogg');
      },
    }));
  }
  parts.push(card({ title: 'Target weight', module: 'weight', children: [el('div', { className: 'stack' }, targetParts)] }));
  box.replaceChildren(...parts);
}

// ---------- ➕ Weigh-in composer ----------
export async function composer() {
  const { s, entries } = await loadAll();
  const unit = s.unit === 'lbs' ? 'lbs' : 'kg';
  const last = entries[entries.length - 1];
  const sheet = bottomSheet({ title: '⚖️ Weigh-in', module: 'weight' });
  let tags = [];
  const anchor = stepper({ value: toUnit(last?.weightKg || 70, unit), steps: unit === 'lbs' ? [-1, -0.2, 0.2, 1] : [-0.5, -0.1, 0.1, 0.5], min: toUnit(MIN_KG, unit), max: toUnit(MAX_KG, unit), decimals: 1, unit, label: 'Weight' });
  sheet.body.append(
    last ? el('p', { className: 'muted', text: `Last: ${wText(last.weightKg, unit)} on ${formatDate(last.date)}` }) : null,
    anchor,
    pills({ label: 'Context', multi: true, small: true, value: [], options: TAGS.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { tags = v; } }),
    button({ label: 'Save today', variant: 'primary', block: true, onClick: async () => { await saveWeight(today(), fromUnit(anchor.value, unit), tags); sheet.close(); } }),
  );
  sheet.open();
}

export async function render(root, { path = [] } = {}) {
  const tab = TABS.some((t) => t.key === path[0]) ? path[0] : 'log';
  const box = el('div', { className: 'stack' });
  let current = tab;
  const draw = async (key) => {
    current = key;
    if (key === 'history') await historyTab(box);
    else if (key === 'target') await targetTab(box, () => draw('target'));
    else await logTab(box, () => draw('log'));
  };
  const bar = subTabs({ tabs: TABS, active: tab, label: 'Weight sections', onChange: (key) => { history.replaceState(null, '', `#/weight${key === 'log' ? '' : `/${key}`}`); draw(key); } });
  root.append(el('div', { className: 'mod-weight stack' }, [bar, box]));
  const onChange = () => { if (!bar.isConnected) { document.removeEventListener('weightchange', onChange); return; } draw(current); };
  document.addEventListener('weightchange', onChange);
  await draw(tab);
}
