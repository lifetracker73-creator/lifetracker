// 😴 Sleep redesign (SLP-R1, SLP-R2): the new pieces around the existing Sleep engine in index.js.
// Tonight: big 1-tap 🌙 Going to Bed (from your bedtime window) / ☀️ I'm Awake (from your wake-up window); outside
//          the windows a calm locked note with "Log / Override anyway"; the amber "Auto-recorded at your cut-off"
//          banner with ✏️ Edit Wake-Up Time; 📅 Log Date & Time (any night: dates, times, quality, factor tags).
// Naps: live nap timer, 20 / 30 / 45 / 90 min presets, custom nap, late-nap heads-up, recent naps.
// History: 7-day stacked chart (night + naps) with a dashed goal line, 🏦 Sleep Bank for the week.
// Goal & Rules: target hours, bedtime window, wake-up window, wake-up cut-off.
import { el, button, card, pills, stepper, bottomSheet, input, drawer, toast, barsChart, metric } from '../core/ui.js';
import { add, remove, restore, listByDate, listByDateRange, getSettings } from '../core/storage.js';
import { today, yesterday, addDays, nowTime, nowDateTime, formatDate, formatTime, formatDuration, dateRange, sleepMinutes } from '../core/dates.js';
import { quip, cheer, floatXp, bias } from '../core/fx.js';
import { nudgeCards } from '../core/synergy.js';
import {
  DEFAULTS, checkNight, saveNight, saveSleepSettings, finishIfPastCutoff, bedNow, wakeNow, inBedWindow, cutoffAfter, minutesBetween,
} from './index.js';

export const QUALITY = [[1, '😫'], [2, '😕'], [3, '😐'], [4, '🙂'], [5, '😍']];
export const FACTORS = [['caffeine', '☕ Caffeine'], ['screen', '📱 Screen'], ['cool', '❄️ Cool room'], ['late', '🍛 Late meal'], ['exercise', '🏋️ Exercise'], ['stress', '😰 Stress']];
const NAP_PRESETS = [[20, '⚡ 20m Power'], [30, '🌿 30m Reset'], [45, '🌙 45m Recharge'], [90, '🛌 90m Cycle']];

async function sleepSettings() {
  return { ...DEFAULTS, ...(await getSettings('sleep', DEFAULTS)) };
}
const tellBuddy = (sleeping) => document.dispatchEvent(new CustomEvent('sleepchange', { detail: { sleeping } }));
const changed = () => document.dispatchEvent(new CustomEvent('sleepdata'));

/** Minutes between two 'HH:MM' on a 24 h circle. */
const minsUntil = (from, to) => {
  const [a, b] = [from, to].map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)));
  return (b - a + 1440) % 1440;
};

// ---------- 📅 Log Date & Time (also used to edit a night) ----------
export function nightComposer(night = null) {
  const sheet = bottomSheet({ title: night ? '✏️ Edit this night' : '📅 Log a night', module: 'sleep' });
  const wakeDefault = night ? night.wakeTime : `${today()} 07:00`;
  const bedDefault = night ? night.bedTime : `${yesterday()} 23:00`;
  const sleepDate = input({ label: 'Sleep date', type: 'date', value: bedDefault.slice(0, 10) });
  const bedTime = input({ label: 'Bedtime', type: 'time', value: bedDefault.slice(11) });
  const wakeDate = input({ label: 'Wake date', type: 'date', value: wakeDefault.slice(0, 10) });
  const wakeTime = input({ label: 'Wake time', type: 'time', value: wakeDefault.slice(11) });
  const duration = el('p', { className: 'night-duration' });
  // Overnight roll-over: a bedtime later than the wake time means the wake date is the next day.
  const paint = () => {
    if (bedTime.input.value > wakeTime.input.value && wakeDate.input.value === sleepDate.input.value) wakeDate.input.value = addDays(sleepDate.input.value, 1);
    const bed = `${sleepDate.input.value} ${bedTime.input.value}`;
    const wake = `${wakeDate.input.value} ${wakeTime.input.value}`;
    const { minutes, error } = checkNight(bed, wake);
    duration.textContent = error ? `⚠️ ${error}` : `😴 ${formatDuration(minutes)} of sleep`;
    duration.classList.toggle('is-error', Boolean(error));
  };
  for (const f of [sleepDate, bedTime, wakeDate, wakeTime]) f.input.addEventListener('change', paint);
  sleepDate.input.addEventListener('change', () => { wakeDate.input.value = addDays(sleepDate.input.value, bedTime.input.value > wakeTime.input.value ? 1 : 0); paint(); });
  let quality = night?.quality ?? null;
  let tags = night?.tags || [];
  paint();
  sheet.body.append(
    el('div', { className: 'field-row' }, [sleepDate, bedTime]),
    el('div', { className: 'field-row' }, [wakeDate, wakeTime]),
    duration,
    el('p', { className: 'field__label', text: 'Rest quality' }),
    pills({ label: 'Rest quality', value: quality, options: QUALITY.map(([v, e]) => ({ value: v, label: e })), onChange: (v) => { quality = Number(v); } }),
    drawer({ summary: 'Optional: what affected it?', open: Boolean(tags.length), children: [pills({ label: 'Sleep factors', multi: true, small: true, value: tags, options: FACTORS.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { tags = v; } })] }),
    button({
      label: night ? 'Save changes' : '💾 Save night', variant: 'primary', block: true,
      onClick: async () => {
        const bed = `${sleepDate.input.value} ${bedTime.input.value}`;
        const wake = `${wakeDate.input.value} ${wakeTime.input.value}`;
        const { minutes, error } = checkNight(bed, wake);
        if (error) { toast({ message: error }); return; }
        if (night && night.date !== wake.slice(0, 10)) await remove('sleep', night.id);
        await saveNight(bed, wake, false, { quality, tags });
        sheet.close();
        floatXp(10);
        cheer(`😴 ${formatDuration(minutes)} saved`);
        changed();
      },
    }),
  );
  sheet.open();
}

// ---------- 🌙 Tonight ----------
export async function tonightExtras(redraw) {
  let s = await sleepSettings();
  const auto = await finishIfPastCutoff(s);
  s = auto.settings;
  if (auto.finished) setTimeout(changed, 0); // refresh the Nights list too
  const bed = s.pendingBedTime;
  const now = nowDateTime();
  const last = (await listByDate('sleep', today()))[0] || null;
  const parts = [];

  // Amber banner when the night was closed at the cut-off.
  if (last?.autoWake) {
    parts.push(el('div', { className: 'auto-banner', role: 'status' }, [
      el('span', { text: `⏰ Auto-recorded at your ${formatTime(last.wakeTime.slice(11))} cut-off` }),
      button({ label: '✏️ Edit Wake-Up Time', variant: 'secondary', onClick: () => nightComposer(last) }),
    ]));
  }

  const big = el('section', { className: 'card tonight' });
  const goBed = async () => {
    s = await bedNow((x) => { s = x; tellBuddy(false); redraw(); });
    tellBuddy(true);
    cheer(await quip('sleepBed'));
    redraw();
  };
  const wake = async () => {
    const res = await wakeNow(s, 'Use 📅 Log Date & Time instead.');
    if (res.finished) { floatXp(10); cheer(await quip('sleepWake')); }
    tellBuddy(false);
    redraw();
  };
  if (bed) {
    const awakeOpen = cutoffAfter(bed, s.awakeWindow) <= now;
    const slept = minutesBetween(bed, now);
    big.append(
      el('p', { className: 'eyebrow', text: 'Sleeping' }),
      el('p', { className: 'tonight__big', text: `😴 since ${formatTime(bed.slice(11))}` }),
      el('p', { className: 'muted', text: `${formatDuration(Math.max(0, slept))} so far · auto wake at ${formatTime(s.wakeCutoff)} if you forget` }),
      awakeOpen
        ? button({ label: '☀️ I\'m Awake', variant: 'primary', block: true, onClick: wake })
        : el('div', { className: 'locked' }, [
          el('p', { className: 'muted', text: `🔒 "I'm awake" unlocks at ${formatTime(s.awakeWindow)}.` }),
          button({ label: 'Log / Override anyway', variant: 'ghost', onClick: wake }),
        ]),
    );
  } else if (inBedWindow(s)) {
    big.append(
      el('p', { className: 'eyebrow', text: 'Bedtime window is open' }),
      button({ label: '🌙 Going to Bed', variant: 'primary', block: true, onClick: goBed }),
      el('p', { className: 'muted', text: 'One tap now, one tap when you wake. Your night is worked out for you.' }),
    );
  } else {
    const mins = minsUntil(now.slice(11), s.bedWindow);
    big.append(
      el('p', { className: 'eyebrow', text: 'Tonight' }),
      el('p', { className: 'tonight__big', text: last ? `☀️ ${formatDuration(sleepMinutes(last.bedTime, last.wakeTime))} last night` : '☀️ Good day!' }),
      el('div', { className: 'locked' }, [
        el('p', { className: 'muted', text: `🔒 "Going to bed" opens at ${formatTime(s.bedWindow)} (in ${formatDuration(mins)}).` }),
        button({ label: 'Log / Override anyway', variant: 'ghost', onClick: goBed }),
      ]),
    );
  }
  big.append(button({ label: '📅 Log Date & Time', variant: 'secondary', block: true, onClick: () => nightComposer() }));
  parts.push(big, ...await nudgeCards('sleep', redraw)); // RD-11: Food × Sleep nudges
  return parts;
}

// ---------- ⚡ Naps ----------
async function logNap(minutes, start = null) {
  const startTime = start || (() => {
    const [h, m] = nowTime().split(':').map(Number);
    const t = (h * 60 + m - minutes + 1440) % 1440;
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  })();
  await add('naps', { date: today(), start: startTime, minutes: Math.round(minutes) });
  floatXp(10);
  cheer(`⚡ ${Math.round(minutes)} min nap logged`);
  bias('fogg');
  changed();
}

export async function napsExtras(redraw) {
  const s = await sleepSettings();
  const naps = (await listByDateRange('naps', addDays(today(), -6), today())).sort((a, b) => `${b.date}${b.start}`.localeCompare(`${a.date}${a.start}`));
  const minsToBed = minsUntil(nowTime(), s.bedWindow);
  const late = minsToBed < 180;
  const running = s.napStart;
  const timerText = el('p', { className: 'nap-timer__time', 'aria-live': 'polite' });
  let tick = null;
  if (running) {
    const paint = () => {
      if (!timerText.isConnected && tick) { clearInterval(tick); return; }
      const secs = Math.max(0, Math.round((Date.now() - new Date(running).getTime()) / 1000));
      timerText.textContent = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    };
    paint();
    tick = setInterval(paint, 1000);
  } else timerText.textContent = '00:00';
  const timerCard = el('section', { className: 'card nap-timer' }, [
    el('p', { className: 'eyebrow', text: 'Live nap timer' }), timerText,
    running
      ? button({
        label: '⏹ Stop & Save', variant: 'primary', block: true,
        onClick: async () => {
          const mins = Math.max(1, Math.round((Date.now() - new Date(running).getTime()) / 60000));
          const start = new Date(running).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
          await saveSleepSettings({ napStart: null });
          await logNap(mins, start);
          redraw();
        },
      })
      : button({ label: '▶ Start nap', variant: 'primary', block: true, onClick: async () => { await saveSleepSettings({ napStart: new Date().toISOString() }); redraw(); } }),
    running ? button({ label: 'Cancel', variant: 'ghost', onClick: async () => { await saveSleepSettings({ napStart: null }); redraw(); } }) : null,
  ]);
  const presets = el('div', { className: 'preset-grid' }, NAP_PRESETS.map(([m, l]) => el('button', {
    type: 'button', className: 'preset', onClick: async () => { await logNap(m); redraw(); },
  }, [el('span', { className: 'preset__emoji', text: l.split(' ')[0] }), el('span', { text: l.split(' ').slice(1).join(' ') }), el('span', { className: 'preset__sub', text: 'ending now' })])));
  const custom = stepper({ value: 25, steps: [-5, 5], min: 5, max: 240, unit: 'min', label: 'Nap length' });
  const start = input({ label: 'Started at', type: 'time', value: nowTime() });
  const list = naps.length ? el('div', { className: 'stack' }, naps.map((n) => el('div', { className: 'list-item' }, [
    el('div', { className: 'list-item__main' }, [
      el('div', { className: 'list-item__title', text: `⚡ ${n.minutes} min nap` }),
      el('div', { className: 'list-item__subtitle', text: `${formatDate(n.date)} · ${formatTime(n.start)}` }),
    ]),
    el('div', { className: 'list-item__actions' }, [button({
      icon: 'trash', variant: 'ghost', ariaLabel: `Delete ${n.minutes} min nap`,
      onClick: async () => { const r = await remove('naps', n.id); redraw(); toast({ message: 'Nap deleted', actionLabel: 'Undo', onAction: async () => { await restore('naps', r); redraw(); } }); },
    })]),
  ]))) : el('p', { className: 'muted', text: 'No naps this week.' });
  return [
    late ? el('div', { className: 'auto-banner', role: 'status' }, [el('span', { text: `🌙 Heads-up: your bedtime window opens in ${formatDuration(minsToBed)}. A short nap (20 min) keeps tonight easy.` })]) : null,
    timerCard,
    card({ title: 'Nap presets · 1 tap', module: 'sleep', children: [presets] }),
    card({
      title: 'Custom nap', module: 'sleep',
      children: [el('div', { className: 'stack' }, [custom, start, button({ label: 'Save nap', variant: 'primary', onClick: async () => { await logNap(custom.value, start.input.value); redraw(); } })])],
    }),
    card({ title: 'Recent naps', module: 'sleep', children: [list] }),
  ].filter(Boolean);
}

// ---------- 📊 History ----------
export async function historyExtras() {
  const s = await sleepSettings();
  const days = dateRange(addDays(today(), -6), today());
  const [nights, naps] = await Promise.all([listByDateRange('sleep', days[0], today()), listByDateRange('naps', days[0], today()).catch(() => [])]);
  const goalH = Number(s.targetHours) || 8;
  const per = days.map((d) => {
    const n = nights.find((x) => x.date === d);
    const night = n ? sleepMinutes(n.bedTime, n.wakeTime) / 60 : 0;
    const nap = naps.filter((x) => x.date === d).reduce((t, x) => t + (Number(x.minutes) || 0), 0) / 60;
    return { d, night, nap, n };
  });
  const logged = per.filter((p) => p.n);
  const bank = logged.reduce((t, p) => t + (p.night + p.nap - goalH), 0);
  const detail = el('p', { className: 'muted chart-detail' });
  const show = (p) => {
    detail.textContent = p.n
      ? `${formatDate(p.d, { weekday: true })}: ${formatDuration(Math.round(p.night * 60))} night${p.nap ? ` + ${formatDuration(Math.round(p.nap * 60))} naps` : ''}${p.n.quality ? ` · ${QUALITY.find(([v]) => v === p.n.quality)?.[1]}` : ''}${(p.n.tags || []).length ? ` · ${p.n.tags.map((t) => FACTORS.find(([v]) => v === t)?.[1] || t).join(', ')}` : ''}`
      : `${formatDate(p.d, { weekday: true })}: not logged`;
  };
  const chart = barsChart({
    label: 'Sleep, last 7 days', goal: goalH, format: (v) => `${v.toFixed(1)}h`,
    bars: per.map((p) => ({ key: p.d, label: formatDate(p.d, { weekday: true }).slice(0, 3), segments: [{ value: p.night, tone: 'main' }, { value: p.nap, tone: 'alt' }], p })),
    selected: today(), onSelect: (b) => show(b.p),
  });
  show(per[per.length - 1]);
  return [
    card({
      title: '🏦 Sleep Bank', module: 'sleep',
      children: [el('div', { className: 'metric-row' }, [
        el('div', { className: 'mini-card' }, [metric({ value: `${bank >= 0 ? '+' : '−'}${formatDuration(Math.round(Math.abs(bank) * 60))}`, label: bank >= 0 ? 'Surplus this week' : 'To catch up' })]),
        el('div', { className: 'mini-card' }, [metric({ value: logged.length ? formatDuration(Math.round((logged.reduce((t, p) => t + p.night + p.nap, 0) / logged.length) * 60)) : '—', label: 'Average a day' })]),
        el('div', { className: 'mini-card' }, [metric({ value: `${per.filter((p) => p.n && p.night + p.nap >= goalH).length}/7`, label: 'Goal nights' })]),
      ])],
    }),
    card({
      title: 'Night + naps', module: 'sleep',
      children: [el('div', { className: 'stack' }, [
        chart, detail,
        el('div', { className: 'micro-key' }, [el('span', { className: 'key-night', text: 'Night' }), el('span', { className: 'key-nap', text: 'Naps' }), el('span', { text: `- - Goal ${goalH} h` })]),
      ])],
    }),
  ];
}

// ---------- 🎯 Goal & Rules ----------
export async function goalExtras(redraw) {
  const s = await sleepSettings();
  const target = stepper({
    value: Number(s.targetHours) || 8, steps: [-0.5, 0.5], min: 4, max: 12, decimals: 1, unit: 'h', label: 'Sleep goal',
    onChange: async (v) => { await saveSleepSettings({ targetHours: v }); changed(); },
  });
  const timeBox = (label, key, hint) => {
    const f = input({ label, type: 'time', value: s[key] || DEFAULTS[key], hint });
    f.input.addEventListener('change', async () => { if (f.input.value) { await saveSleepSettings({ [key]: f.input.value }); toast({ message: `${label} saved` }); } });
    return f;
  };
  const cutoffOn = Boolean(s.wakeCutoff);
  return [
    card({
      title: 'Sleep goal', module: 'sleep',
      children: [el('div', { className: 'stack' }, [target, el('p', { className: 'muted', text: 'Used by the History goal line, the Sleep Bank and the 📊 Insights readiness score.' })])],
    }),
    card({
      title: 'Rules', module: 'sleep',
      children: [el('div', { className: 'stack' }, [
        timeBox('🌙 Bedtime window starts', 'bedWindow', '"Going to bed" switches on from this time.'),
        timeBox('☀️ Wake-up window starts', 'awakeWindow', '"I\'m awake" switches on from this time.'),
        cutoffOn ? timeBox('⏰ Wake-up cut-off', 'wakeCutoff', 'Forgot "I\'m awake"? Your night closes at this time automatically, and you can edit it.') : null,
        button({
          label: cutoffOn ? 'Switch off the cut-off' : 'Switch on the cut-off (10:30)', variant: 'ghost',
          onClick: async () => { await saveSleepSettings({ wakeCutoff: cutoffOn ? '' : '10:30' }); redraw(); },
        }),
      ])],
    }),
  ];
}

// ---------- ➕ Nap / Log composer ----------
export async function composer() {
  const sheet = bottomSheet({ title: '😴 Nap or night', module: 'sleep' });
  sheet.body.append(
    el('p', { className: 'eyebrow', text: 'Nap · 1 tap (ending now)' }),
    el('div', { className: 'preset-grid' }, NAP_PRESETS.map(([m, l]) => el('button', {
      type: 'button', className: 'preset', onClick: async () => { sheet.close(); await logNap(m); },
    }, [el('span', { className: 'preset__emoji', text: l.split(' ')[0] }), el('span', { text: l.split(' ').slice(1).join(' ') })]))),
    button({ label: '📅 Log a night (date & time)', variant: 'secondary', block: true, onClick: () => { sheet.close(); nightComposer(); } }),
  );
  sheet.open();
}

