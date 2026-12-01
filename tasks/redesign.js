// ✅ Tasks redesign (TSK-R1): new pieces above the Tasks engine in index.js.
// 🐸 #1 Eat-The-Frog: the most important open task (high priority, then overdue, then due today) as a spotlight card.
// 🍅 Pomodoro: 25 / 15 / 5 minute focus timer (keeps running if you leave the screen; buzzes when done).
// ⚡ Quick tasks: 1-tap presets added for today. ➕ Task: title, priority pills, Today / Tomorrow / No date.
import { el, button, card, pills, bottomSheet, input, drawer, toast } from '../core/ui.js';
import { add, update, list as listAll, getSettings, saveSettings } from '../core/storage.js';
import { today, addDays, nowDateTime, formatDate } from '../core/dates.js';
import { quip, cheer, floatXp, bias, confetti } from '../core/fx.js';
import { addNextRepeat } from './index.js';

const PRIO = { high: 0, normal: 1, low: 2 };
const PRESETS = [['📞', 'Call back'], ['🛒', 'Buy groceries'], ['💸', 'Pay a bill'], ['📧', 'Reply to emails'], ['🧹', 'Tidy up 10 min'], ['💊', 'Refill medicine']];
const changed = () => document.dispatchEvent(new CustomEvent('taskchange'));

/** Ticks a task done (a repeating one also gets its next date), with the cheer. */
export async function completeTask(task, { frog = false } = {}) {
  await update('tasks', task.id, { done: true, doneAt: nowDateTime() });
  const next = (task.repeat || 'none') !== 'none' ? await addNextRepeat(task) : null;
  floatXp(10);
  if (frog) { confetti(); cheer(await quip('taskFrog')); } else cheer(await quip('taskDone'));
  bias('zeigarnik');
  changed();
  return next;
}

/** The frog: high priority first, then overdue, then due today, then anything open. */
export function frogOf(tasks, day = today()) {
  const open = tasks.filter((t) => !t.done);
  return open.sort((a, b) => (PRIO[a.priority] ?? 1) - (PRIO[b.priority] ?? 1)
    || ((a.dueDate || '9999') <= day ? 0 : 1) - ((b.dueDate || '9999') <= day ? 0 : 1)
    || (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))[0] || null;
}

let pomoTick = null;
export async function extras(redraw) {
  const [tasks, s] = await Promise.all([listAll('tasks'), getSettings('tasks', { pomo: null })]);
  const day = today();
  const frog = frogOf(tasks, day);
  const doneToday = tasks.filter((t) => t.done && String(t.doneAt || '').slice(0, 10) === day).length;
  const dueToday = tasks.filter((t) => !t.done && t.dueDate && t.dueDate <= day).length;
  const frogCard = el('section', { className: 'card frog' }, frog ? [
    el('p', { className: 'eyebrow', text: '🐸 #1 Eat the frog' }),
    el('p', { className: 'frog__title', text: frog.title }),
    el('p', { className: 'muted', text: [frog.priority === 'high' ? '🔴 High priority' : frog.priority === 'low' ? '🟢 Low' : '🟡 Normal', frog.dueDate ? (frog.dueDate < day ? `⚠️ was due ${formatDate(frog.dueDate)}` : frog.dueDate === day ? 'due today' : `due ${formatDate(frog.dueDate)}`) : 'no date'].join(' · ') }),
    el('div', { className: 'btn-row' }, [
      button({ label: '✓ Eaten!', variant: 'primary', onClick: async () => { const next = await completeTask(frog, { frog: true }); if (next) toast({ message: `Next one: ${formatDate(next.dueDate)}` }); redraw(); } }),
      button({ label: '🍅 Focus on it', variant: 'secondary', onClick: async () => { await saveSettings('tasks', { pomo: { endsAt: new Date(Date.now() + 25 * 60000).toISOString(), mins: 25, taskId: frog.id } }); redraw(); } }),
    ]),
  ] : [el('p', { className: 'eyebrow', text: '🐸 Eat the frog' }), el('p', { className: 'frog__title', text: 'No frog today 🌿' }), el('p', { className: 'muted', text: 'Add a high-priority task and it shows up here first.' })]);

  // 🍅 Pomodoro
  const pomo = s.pomo;
  const clock = el('p', { className: 'pomo__clock', 'aria-live': 'off' });
  const task = pomo?.taskId ? tasks.find((t) => t.id === pomo.taskId) : null;
  const paint = () => {
    if (!pomo) { clock.textContent = '25:00'; return; }
    const left = Math.max(0, Math.round((new Date(pomo.endsAt).getTime() - Date.now()) / 1000));
    clock.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
    if (!left) {
      clearInterval(pomoTick);
      navigator.vibrate?.([120, 80, 120]);
      saveSettings('tasks', { pomo: null }).then(() => { cheer(`🍅 ${pomo.mins} minutes done. Take a breath!`); if (clock.isConnected) redraw(); });
    }
  };
  clearInterval(pomoTick);
  paint();
  if (pomo) pomoTick = setInterval(() => { if (!clock.isConnected) { clearInterval(pomoTick); return; } paint(); }, 1000);
  const startPomo = (mins) => async () => { await saveSettings('tasks', { pomo: { endsAt: new Date(Date.now() + mins * 60000).toISOString(), mins, taskId: frog?.id || null } }); bias('fogg'); redraw(); };
  const pomoCard = card({
    title: '🍅 Focus timer', module: 'tasks',
    children: [el('div', { className: 'pomo' }, [
      clock,
      task ? el('p', { className: 'muted', text: `Focusing on: ${task.title}` }) : null,
      pomo
        ? button({ label: 'Stop', variant: 'secondary', onClick: async () => { await saveSettings('tasks', { pomo: null }); redraw(); } })
        : el('div', { className: 'btn-row' }, [button({ label: '25m Focus', variant: 'primary', onClick: startPomo(25) }), button({ label: '15m', variant: 'secondary', onClick: startPomo(15) }), button({ label: '5m Break', variant: 'secondary', onClick: startPomo(5) })]),
    ])],
  });

  const quick = card({
    title: '⚡ Quick tasks · 1 tap', module: 'tasks',
    children: [el('div', { className: 'stack' }, [
      el('p', { className: 'muted', text: `${doneToday} done today · ${dueToday} open for today` }),
      el('div', { className: 'preset-grid' }, PRESETS.map(([e, t]) => el('button', {
        type: 'button', className: 'preset',
        onClick: async () => { await add('tasks', { title: t, notes: '', dueDate: day, dueTime: null, reminderAt: null, priority: 'normal', repeat: 'none', done: false, doneAt: null }); cheer(`✅ "${t}" added for today`); changed(); },
      }, [el('span', { className: 'preset__emoji', text: e }), el('span', { text: t })]))),
    ])],
  });
  return [frogCard, pomoCard, quick];
}

// ---------- ➕ Task composer ----------
export async function composer() {
  const sheet = bottomSheet({ title: '✅ New task', module: 'tasks' });
  const title = input({ label: 'What needs doing?', placeholder: 'e.g. Pay electricity bill' });
  let priority = 'normal';
  let due = 'today';
  const notes = input({ label: 'Notes', type: 'textarea', placeholder: 'Anything to remember' });
  const time = input({ label: 'Time', type: 'time' });
  sheet.body.append(
    title,
    el('p', { className: 'field__label', text: 'Priority' }),
    pills({ label: 'Priority', value: 'normal', options: [{ value: 'high', label: '🔴 High (frog)' }, { value: 'normal', label: '🟡 Normal' }, { value: 'low', label: '🟢 Low' }], onChange: (v) => { priority = v; } }),
    el('p', { className: 'field__label', text: 'When' }),
    pills({ label: 'When', value: 'today', options: [{ value: 'today', label: 'Today' }, { value: 'tomorrow', label: 'Tomorrow' }, { value: 'none', label: 'No date' }], onChange: (v) => { due = v; } }),
    drawer({ summary: 'Optional details', children: [time, notes] }),
    button({
      label: 'Add task', variant: 'primary', block: true,
      onClick: async () => {
        const t = title.input.value.trim();
        if (!t) { title.setError('Give the task a name.'); return; }
        const dueDate = due === 'today' ? today() : due === 'tomorrow' ? addDays(today(), 1) : null;
        await add('tasks', { title: t.slice(0, 120), notes: notes.input.value.trim(), dueDate, dueTime: dueDate && time.input.value ? time.input.value : null, reminderAt: null, priority, repeat: 'none', done: false, doneAt: null });
        sheet.close();
        cheer(`✅ Added "${t}"`);
        changed();
      },
    }),
  );
  sheet.open();
  setTimeout(() => title.input.focus(), 100);
}
