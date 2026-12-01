// 😴 sleep module screens.
// SLP-1: log a night (bed and wake time, defaults to last night), one entry per night (the morning you
// woke up), list of nights, edit/delete with Undo. Plus a quick "Going to bed" / "I'm awake" pair and a
// wake-up cut-off time: if "I'm awake" is forgotten, the wake time is set to the cut-off automatically.
// SLP-2: history chart of hours slept (7/14/30 days) with the target line; average sleep, bed and wake time.
import { card, button, input, list, listItem, emptyState, toast, el, subTabs } from '../core/ui.js';
import * as rd from './redesign.js';
import {
  add, update, remove, restore, list as listAll, listByDate, getSettings, saveSettings,
} from '../core/storage.js';
import {
  today, yesterday, currentHour, nowDateTime, addDays, daysBetween, dateRange,
  formatDate, formatTime, formatDuration,
} from '../core/dates.js';
import { barChart } from '../core/charts.js';

// wakeCutoff: 'HH:MM', or '' when switched off. pendingBedTime: 'YYYY-MM-DD HH:MM' after
// "Going to bed" until the night is finished (kept in settings, so it's never a half-filled entry).
// SLP-R1: bedWindow / awakeWindow = when "Going to bed" and "I'm awake" switch on by themselves.
const DEFAULTS = { targetHours: 8, wakeCutoff: '10:30', pendingBedTime: null, bedWindow: '21:00', awakeWindow: '05:00' };
const DEFAULT_BED = '23:00';
const DEFAULT_WAKE = '07:00';
const MAX_MINUTES = 24 * 60;
const HISTORY_DAYS = [7, 14, 30];

const hmToMinutes = (hm) => {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
};

// Minutes from one 'YYYY-MM-DD HH:MM' to another (negative if the second is earlier).
function minutesBetween(from, to) {
  const [fd, ft] = from.split(' ');
  const [td, tt] = to.split(' ');
  return daysBetween(fd, td) * 1440 + hmToMinutes(tt) - hmToMinutes(ft);
}

// Checks a bed/wake pair. Gives back { minutes } or { error }.
function checkNight(bedTime, wakeTime) {
  const valid = (dt) => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(dt);
  if (!valid(bedTime) || !valid(wakeTime)) return { error: 'Please fill in both dates and times.' };
  const minutes = minutesBetween(bedTime, wakeTime);
  if (minutes <= 0) return { error: 'Wake time must be after bed time.' };
  if (minutes > MAX_MINUTES) return { error: 'That is longer than 24 hours. Please check the dates.' };
  if (wakeTime > nowDateTime()) return { error: "Wake time can't be in the future." };
  return { minutes };
}

// The first time the clock shows the cut-off after going to bed.
function cutoffAfter(bedTime, cutoff) {
  const bedDate = bedTime.slice(0, 10);
  const sameDay = `${bedDate} ${cutoff}`;
  return sameDay > bedTime ? sameDay : `${addDays(bedDate, 1)} ${cutoff}`;
}

// A date box and a time box side by side.
function dateTimeFields(label, dt) {
  const [d, t] = dt.split(' ');
  const date = input({ label: `${label} date`, name: `${label}Date`, type: 'date', value: d });
  const time = input({ label: `${label} time`, name: `${label}Time`, type: 'time', value: t });
  const row = el('div', { className: 'field-row' }, [date, time]);
  row.value = () => `${date.input.value} ${time.input.value}`;
  row.fields = [date, time];
  return row;
}

// Saves a night on the morning it ended. One per night: replaces that morning's entry if there is one.
async function saveNight(bedTime, wakeTime, autoWake, extra = {}) {
  const date = wakeTime.slice(0, 10);
  const [existing] = await listByDate('sleep', date);
  const data = { date, bedTime, wakeTime, autoWake, ...extra }; // SLP-R1: extra = { quality, tags }
  if (existing) await update('sleep', existing.id, data);
  else await add('sleep', data);
}

// Average clock time of 'HH:MM' values, treating the clock as a circle so that
// 11:30 pm and 12:30 am average to midnight (not midday). Gives back 'HH:MM'.
function averageClock(times) {
  let x = 0;
  let y = 0;
  for (const t of times) {
    const angle = (hmToMinutes(t) / 1440) * 2 * Math.PI;
    x += Math.cos(angle);
    y += Math.sin(angle);
  }
  const minutes = Math.round((((Math.atan2(y, x) / (2 * Math.PI)) * 1440) + 1440) % 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

const nightText = (n) => `${formatTime(n.bedTime.slice(11))} → ${formatTime(n.wakeTime.slice(11))}`;

// Saves some sleep settings and gives back all of them, with defaults for anything never saved.
async function saveSleepSettings(values) {
  return { ...DEFAULTS, ...(await saveSettings('sleep', values)) };
}

// ---------- Going to bed / I'm awake (shared by the Sleep screen and the Home card) ----------

// If a bed time is waiting and the cut-off has passed, finish the night at the cut-off.
async function finishIfPastCutoff(settings) {
  const bed = settings.pendingBedTime;
  if (!bed || !settings.wakeCutoff) return { settings, finished: false };
  const wake = cutoffAfter(bed, settings.wakeCutoff);
  if (wake > nowDateTime()) return { settings, finished: false };
  await saveNight(bed, wake, true);
  const saved = await saveSleepSettings({ pendingBedTime: null });
  toast({ message: `Wake time set to ${formatTime(saved.wakeCutoff)} automatically ⏰ Edit it if needed.` });
  return { settings: saved, finished: true };
}

// "Going to bed": remembers the time now. Undo forgets it again and calls onUndo(settings).
async function bedNow(onUndo) {
  const saved = await saveSleepSettings({ pendingBedTime: nowDateTime() });
  toast({
    message: 'Good night 🌙 Sleep well!',
    actionLabel: 'Undo',
    onAction: async () => onUndo(await saveSleepSettings({ pendingBedTime: null })),
  });
  return saved;
}

// "I'm awake": logs the night from bed time to now, worked out automatically.
async function wakeNow(settings, errorHint) {
  const result = await finishIfPastCutoff(settings);
  if (result.finished || !result.settings.pendingBedTime) return result;
  const bed = settings.pendingBedTime;
  const wake = nowDateTime();
  const { minutes, error } = checkNight(bed, wake);
  if (error) {
    toast({ message: `${error} ${errorHint}` });
    return { settings, finished: false };
  }
  await saveNight(bed, wake, false);
  toast({ message: `Good morning ☀️ You slept ${formatDuration(minutes)}` });
  return { settings: await saveSleepSettings({ pendingBedTime: null }), finished: true };
}

// SLP-R1: "Going to bed" shows from your bedtime window (9 pm to start) until your wake-up window
// (5 am to start); "I'm awake" shows from the first wake-up window after going to bed.
function inBedWindow(settings, now = nowDateTime().slice(11)) {
  const from = settings.bedWindow || '21:00';
  const until = settings.awakeWindow || '05:00';
  return from > until ? (now >= from || now < until) : (now >= from && now < until);
}

/** A small Sleep card for the Home screen (it hides itself when there is nothing to tap). */
export async function homeCard() {
  let settings = (await finishIfPastCutoff(await getSettings('sleep', DEFAULTS))).settings;
  const inner = el('div', { className: 'stack' });
  const box = card({ title: 'Sleep', module: 'sleep', children: [inner] });
  const show = (on) => { box.style.display = on ? '' : 'none'; };

  function draw() {
    const bed = settings.pendingBedTime;
    show(true);
    if (!bed && inBedWindow(settings)) {
      inner.replaceChildren(
        button({ label: '🌙 Going to bed', variant: 'primary', block: true, onClick: goToBed }),
        el('p', { className: 'progress-note', text: 'Tap when you go to bed, and "I\'m awake" in the morning. Your sleep is worked out and saved for you.' }),
      );
    } else if (bed) {
      const sleeping = `😴 Sleeping since ${formatTime(bed.slice(11))}`;
      inner.replaceChildren(
        el('div', { className: 'progress-stats__amount', text: sleeping }),
        // From the first wake-up window after going to bed (not straight after tapping at 10:30 pm).
        cutoffAfter(bed, settings.awakeWindow || '05:00') <= nowDateTime()
          ? button({ label: "☀️ I'm awake", variant: 'primary', block: true, onClick: wakeUp })
          : el('p', { className: 'progress-note', text: `Sleep well 🌙 The "I'm awake" button shows here from ${formatTime(settings.awakeWindow || '05:00')}.` }),
      );
    } else {
      show(false);
    }
  }

  // Tells the Home 🍄 buddy to fall asleep or wake up (REFINE-2).
  const tellBuddy = () => document.dispatchEvent(
    new CustomEvent('sleepchange', { detail: { sleeping: !!settings.pendingBedTime } }),
  );

  async function goToBed() {
    settings = await bedNow((s) => { settings = s; draw(); tellBuddy(); });
    draw();
    tellBuddy();
  }

  async function wakeUp() {
    settings = (await wakeNow(settings, 'Open 😴 Sleep to log the night by hand.')).settings;
    draw();
    tellBuddy();
  }

  draw();
  // While Home is open, switch buttons when the clock passes 10 pm / 6 am or the cut-off.
  const timer = setInterval(async () => {
    if (!box.isConnected) { clearInterval(timer); return; }
    settings = (await finishIfPastCutoff(settings)).settings;
    draw();
  }, 60 * 1000);
  return box;
}

export async function render(root, { path = [] } = {}) {
  let settings = await getSettings('sleep', DEFAULTS);
  let editingId = null;
  let entries = [];
  const listBox = el('div');

  // ---------- Bedtime / I'm awake ----------
  const tonightBox = el('div', { className: 'stack' });

  async function autoFinish() {
    const result = await finishIfPastCutoff(settings);
    settings = result.settings;
    return result.finished;
  }

  function showTonight() {
    const bed = settings.pendingBedTime;
    const cutoffNote = settings.wakeCutoff
      ? `If you forget, your wake time is set to ${formatTime(settings.wakeCutoff)} automatically.`
      : 'The wake-up cut-off is off, so remember to tap "I\'m awake".';
    if (!bed) {
      tonightBox.replaceChildren(
        button({ label: '🌙 Going to bed', variant: 'primary', block: true, onClick: goToBed }),
        el('p', { className: 'progress-note', text: `Tap when you go to bed, then "I'm awake" in the morning. ${cutoffNote}` }),
      );
      return;
    }
    const bedDate = bed.slice(0, 10);
    const when = bedDate === today() ? '' : ` (${formatDate(bedDate)})`;
    tonightBox.replaceChildren(
      el('div', { className: 'progress-stats__amount', text: `😴 Sleeping since ${formatTime(bed.slice(11))}${when}` }),
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: cancelBed }),
        button({ label: "☀️ I'm awake", variant: 'primary', onClick: wakeUp }),
      ]),
      el('p', { className: 'progress-note', text: cutoffNote }),
    );
  }

  async function goToBed() {
    settings = await bedNow(async (s) => {
      settings = s;
      if (tonightBox.isConnected) showTonight();
    });
    showTonight();
  }

  async function cancelBed() {
    settings = await saveSleepSettings({ pendingBedTime: null });
    showTonight();
  }

  async function wakeUp() {
    settings = (await wakeNow(settings, 'Tap Cancel and log the night below.')).settings;
    await refresh();
  }

  // ---------- Log a night (form) ----------
  // Starts on last night; before 7 am, today's morning hasn't happened yet, so the night before.
  const wakeDay = nowDateTime() >= `${today()} ${DEFAULT_WAKE}` ? today() : yesterday();
  const bedRow = dateTimeFields('Bed', `${addDays(wakeDay, -1)} ${DEFAULT_BED}`);
  const wakeRow = dateTimeFields('Wake', `${wakeDay} ${DEFAULT_WAKE}`);
  const preview = el('p', { className: 'progress-note' });
  const formError = el('div', { className: 'field__error', hidden: true });
  const saveBtn = button({ label: 'Save', icon: 'plus', variant: 'primary', type: 'submit', block: true });
  const form = el('form', { className: 'stack', novalidate: true }, [bedRow, wakeRow, formError, preview, saveBtn]);

  function setFormError(message) {
    formError.textContent = message;
    formError.hidden = !message;
  }

  function showPreview() {
    const wakeDate = wakeRow.value().slice(0, 10);
    const existing = entries.find((n) => n.date === wakeDate);
    saveBtn.querySelector('span:last-child').textContent = existing ? 'Update' : 'Save';
    const { minutes, error } = checkNight(bedRow.value(), wakeRow.value());
    let text = error ? '' : `You slept ${formatDuration(minutes)} 💤`;
    if (existing) text += `${text ? ' · ' : ''}Saving replaces the night ending ${formatDate(wakeDate)}.`;
    preview.textContent = text;
  }

  [...bedRow.fields, ...wakeRow.fields].forEach((f) => f.input.addEventListener('input', () => {
    setFormError('');
    showPreview();
  }));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bed = bedRow.value();
    const wake = wakeRow.value();
    const { error } = checkNight(bed, wake);
    setFormError(error || '');
    if (error) return;
    await saveNight(bed, wake, false);
    toast({ message: `Saved the night ending ${formatDate(wake.slice(0, 10))} ✨` });
    await refresh();
  });

  // ---------- Nights list ----------
  function editRow(night) {
    const bed = dateTimeFields('Bed', night.bedTime);
    const wake = dateTimeFields('Wake', night.wakeTime);
    const error = el('div', { className: 'field__error', hidden: true });
    const setError = (msg) => { error.textContent = msg; error.hidden = !msg; };
    [...bed.fields, ...wake.fields].forEach((f) => f.input.addEventListener('input', () => setError('')));
    const editForm = el('form', { className: 'stack', novalidate: true }, [
      bed, wake, error,
      el('div', { className: 'btn-row' }, [
        button({ label: 'Cancel', variant: 'secondary', onClick: () => { editingId = null; refresh(); } }),
        button({ label: 'Save', variant: 'primary', type: 'submit' }),
      ]),
    ]);
    editForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bedTime = bed.value();
      const wakeTime = wake.value();
      const check = checkNight(bedTime, wakeTime);
      if (check.error) { setError(check.error); return; }
      const date = wakeTime.slice(0, 10);
      const [other] = (await listByDate('sleep', date)).filter((n) => n.id !== night.id);
      if (other) { setError(`${formatDate(date)} already has a night. Delete that one first.`); return; }
      await update('sleep', night.id, { date, bedTime, wakeTime, autoWake: false });
      editingId = null;
      await refresh();
    });
    return el('li', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [editForm])]);
  }

  async function deleteNight(night) {
    const removed = await remove('sleep', night.id);
    if (editingId === night.id) editingId = null;
    await refresh();
    if (!removed) return;
    toast({
      message: `Deleted ${formatDuration(minutesBetween(removed.bedTime, removed.wakeTime))}`,
      actionLabel: 'Undo',
      onAction: async () => {
        // One per night: if that morning got a new entry meanwhile, keep the new one.
        const [sameDay] = await listByDate('sleep', removed.date);
        if (sameDay) {
          toast({ message: `${formatDate(removed.date)} already has a new night` });
          return;
        }
        await restore('sleep', removed);
        if (listBox.isConnected) await refresh();
      },
    });
  }

  // ---------- History (SLP-2): worked out on screen from the saved nights ----------
  let historyDays = HISTORY_DAYS[0];
  let chart = null;
  const chartBox = el('div', { className: 'chart-box' });
  const averagesBox = el('div');
  const rangeButtons = HISTORY_DAYS.map((days) => {
    const btn = button({
      label: String(days),
      variant: days === historyDays ? 'primary' : 'secondary',
      ariaLabel: `Show the last ${days} days`,
      onClick: async () => {
        historyDays = days;
        rangeButtons.forEach((b) => {
          const on = b.dataset.days === String(days);
          b.classList.toggle('btn--primary', on);
          b.classList.toggle('btn--secondary', !on);
          b.setAttribute('aria-pressed', String(on));
        });
        await refreshHistory();
      },
    });
    btn.dataset.days = String(days);
    btn.setAttribute('aria-pressed', String(days === historyDays));
    return btn;
  });

  async function refreshHistory() {
    const dates = dateRange(addDays(today(), -(historyDays - 1)), today());
    const byDate = {};
    for (const night of entries) if (!byDate[night.date]) byDate[night.date] = night; // newest first
    const inView = dates.map((d) => byDate[d]).filter(Boolean);
    const minutes = (n) => minutesBetween(n.bedTime, n.wakeTime);
    // Hours, so the side axis reads "6 h", "8 h". No night = gap.
    const values = dates.map((d) => (byDate[d] ? Math.round((minutes(byDate[d]) / 60) * 100) / 100 : null));
    const config = { labels: dates, values };
    if (!chartBox.isConnected) return;
    if (chart) (await chart).update(config);
    else {
      // Keep the promise so quick taps never draw a second chart.
      chart = barChart(chartBox, {
        module: 'sleep', ...config, goal: settings.targetHours, goalLabel: 'Target',
        format: (v) => (v ? formatDuration(v * 60) : '0 h'),
      });
      await chart;
    }
    if (!inView.length) {
      averagesBox.replaceChildren(el('p', { className: 'progress-note', text: 'Log a few nights to see your averages ✨' }));
      return;
    }
    const avgMinutes = inView.reduce((sum, n) => sum + minutes(n), 0) / inView.length;
    const nights = `${inView.length} night${inView.length === 1 ? '' : 's'}`;
    averagesBox.replaceChildren(
      list([
        listItem({ title: '💤 Average sleep', meta: formatDuration(avgMinutes) }),
        listItem({ title: '🌙 Average bedtime', meta: formatTime(averageClock(inView.map((n) => n.bedTime.slice(11)))) }),
        listItem({ title: '☀️ Average wake time', meta: formatTime(averageClock(inView.map((n) => n.wakeTime.slice(11)))) }),
      ]),
      el('p', { className: 'progress-note', text: `From ${nights} in the last ${historyDays} days.` }),
    );
  }

  async function refresh() {
    entries = await listAll('sleep');
    entries.sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
    showTonight();
    showPreview();
    await refreshHistory();
    if (!entries.length) {
      listBox.replaceChildren(emptyState({
        emoji: '😴',
        title: 'No nights yet',
        text: 'Tap "Going to bed" tonight, or log last night above.',
      }));
      return;
    }
    listBox.replaceChildren(list(entries.map((night) => {
      if (night.id === editingId) return editRow(night);
      const duration = formatDuration(minutesBetween(night.bedTime, night.wakeTime));
      const day = night.date === today() ? `Today · ${formatDate(night.date)}` : formatDate(night.date);
      return listItem({
        title: duration,
        subtitle: `${nightText(night)} · ${day}${night.autoWake ? ' · ⏰ auto wake' : ''}`,
        actions: [
          button({
            icon: 'edit',
            variant: 'ghost',
            ariaLabel: `Edit the night ending ${formatDate(night.date)}`,
            onClick: () => { editingId = night.id; refresh(); },
          }),
          button({
            icon: 'trash',
            variant: 'ghost',
            ariaLabel: `Delete the night ending ${formatDate(night.date)}`,
            onClick: () => deleteNight(night),
          }),
        ],
      });
    })));
  }

  // ---------- Wake-up cut-off (setting) ----------
  const cutoffField = input({
    label: 'Wake-up cut-off time',
    name: 'wakeCutoff',
    type: 'time',
    value: settings.wakeCutoff || '',
    hint: 'Leave empty to switch it off.',
  });
  const cutoffNote = el('p', { className: 'progress-note' });
  const showCutoff = () => {
    cutoffNote.textContent = settings.wakeCutoff
      ? `Now: ${formatTime(settings.wakeCutoff)}. If you tap "Going to bed" and forget "I'm awake", `
        + 'your wake time is set to this time.'
      : 'Off: a night stays open until you tap "I\'m awake".';
  };
  const cutoffForm = el('form', { className: 'stack', novalidate: true }, [
    cutoffField,
    button({ label: 'Save', variant: 'primary', type: 'submit', block: true }),
    cutoffNote,
  ]);
  cutoffForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const value = cutoffField.input.value.trim();
    if (value && !/^\d{2}:\d{2}$/.test(value)) { cutoffField.setError('Pick a time, e.g. 10:00 am'); return; }
    cutoffField.setError('');
    settings = await saveSleepSettings({ wakeCutoff: value });
    showCutoff();
    toast({ message: value ? `Cut-off set to ${formatTime(value)} ✨` : 'Cut-off switched off' });
    await autoFinish();
    await refresh();
  });
  showCutoff();

  // ---------- 🎯 My goal: hours of sleep each night (setting) ----------
  const targetField = input({
    label: 'Hours of sleep each night', name: 'targetHours', type: 'number', inputmode: 'decimal',
    min: 3, max: 14, step: 0.5, value: String(settings.targetHours ?? DEFAULTS.targetHours), placeholder: 'e.g. 8',
  });
  targetField.input.addEventListener('input', () => targetField.setError(''));
  const targetForm = el('form', { className: 'stack', novalidate: true }, [
    targetField,
    button({ label: 'Save goal', variant: 'primary', type: 'submit', block: true }),
  ]);
  targetForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = targetField.input.value.trim().replace(',', '.');
    const hours = Number(text);
    if (!text || !Number.isFinite(hours) || hours < 3 || hours > 14) {
      targetField.setError('Type hours between 3 and 14, e.g. 7.5');
      return;
    }
    settings = await saveSleepSettings({ targetHours: Math.round(hours * 10) / 10 });
    // Redraw the chart so its target line moves.
    if (chart) (await chart)?.destroy?.();
    chart = null;
    await refreshHistory();
    toast({ message: 'Sleep goal saved 🎯' });
  });

  // SLP-R1 / SLP-R2: tabs. The old Bedtime / Log a night / My goal / Wake-up cut-off cards are replaced by the
  // new Tonight, 📅 Log Date & Time and Goal & Rules pieces (same saved settings); Nights and History stay.
  const TABS = [{ key: 'tonight', label: '🌙 Tonight' }, { key: 'naps', label: '⚡ Naps' }, { key: 'history', label: '📊 History' }, { key: 'goal', label: '🎯 Goal & Rules' }];
  const extrasFor = { tonight: rd.tonightExtras, naps: rd.napsExtras, history: rd.historyExtras, goal: rd.goalExtras };
  const panels = {
    tonight: [card({ title: 'Nights (tap ✏️ to edit)', children: [listBox] })],
    naps: [],
    history: [card({ title: 'Longer history', module: 'sleep', children: [el('div', { className: 'stack' }, [
      el('div', { className: 'stack' }, [
        el('p', { className: 'progress-note', text: 'Days to show' }),
        el('div', { className: 'btn-row', role: 'group', 'aria-label': 'Days to show' }, rangeButtons),
      ]),
      chartBox,
      averagesBox,
    ])] })],
    goal: [],
  };
  let tab = TABS.some((t) => t.key === path[0]) ? path[0] : 'tonight';
  const extrasBox = el('div', { className: 'stack' });
  const panelBox = el('div', { className: 'stack' });
  async function drawTab() {
    extrasBox.replaceChildren(...await extrasFor[tab](() => drawTab()));
    panelBox.replaceChildren(...panels[tab]);
  }
  const bar = subTabs({
    tabs: TABS, active: tab, label: 'Sleep sections',
    onChange: (key) => { tab = key; history.replaceState(null, '', `#/sleep${key === 'tonight' ? '' : `/${key}`}`); drawTab(); },
  });
  root.append(el('div', { className: 'mod-sleep stack' }, [bar, extrasBox, panelBox]));
  const onData = async () => {
    if (!bar.isConnected) { document.removeEventListener('sleepdata', onData); return; }
    settings = await getSettings('sleep', DEFAULTS);
    await refresh();
    drawTab();
  };
  document.addEventListener('sleepdata', onData);

  await autoFinish();
  await refresh();
  await drawTab();

  // While this screen is open, finish a forgotten night as soon as the cut-off passes.
  const timer = setInterval(async () => {
    if (!bar.isConnected) { clearInterval(timer); return; }
    if (await autoFinish()) await refresh();
  }, 60 * 1000);
}

// SLP-R1 / SLP-R2: shared with sleep/redesign.js (Tonight, Naps, History, Goal & Rules, ➕ Nap/Log).
export {
  DEFAULTS, checkNight, cutoffAfter, saveNight, saveSleepSettings, finishIfPastCutoff, bedNow, wakeNow, inBedWindow,
  minutesBetween, averageClock,
};
export { composer } from './redesign.js';
