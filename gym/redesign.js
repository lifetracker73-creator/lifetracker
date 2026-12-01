// 🏋️ Gym log redesign (GYM-R1…R3): new pieces around the Gym log engine in index.js.
// ⚡ Live Workout: exercise cards pre-filled with last time's weight and reps, 1 tap per set, 60-second rest bar
//   (+15 s / Skip), 🏆 PR detection with confetti, "Finish & Save" (minutes, volume, sets saved; Food & Water boosts
//   follow automatically because a workout exists today). The live workout survives closing the app.
// 🗓️ Build Week: split templates (Push / Pull / Legs, Upper / Lower, Full Body 3×), Mon–Sun cards with type, focus,
//   workout and notes, done badges, "▶ Load into Live Workout".
// 🏃 Activities: Running, Brisk Walk, Cycling, Yoga, Badminton, Swimming, HIIT, Sports; duration, intensity,
//   calorie estimate (MET × your weight × hours).
// 📊 Insights: weekly goals (active days, minutes, volume), 7-day minutes / volume chart, recent sessions with Repeat,
//   🏆 PR Trophy Cabinet.
import { el, button, card, pills, stepper, slider, bottomSheet, input, toast, barsChart, progressBar, statPill, metric } from '../core/ui.js';
import { add, list as listAll, getSettings, saveSettings } from '../core/storage.js';
import { today, addDays, weekStart, daysBetween, formatDate, dateRange } from '../core/dates.js';
import { formatNumber } from '../core/format.js';
import { quip, cheer, floatXp, bias, confetti } from '../core/fx.js';
import { GYM_BONUS, nudgeCards } from '../core/synergy.js';
import { loadAll, myRoutineFrom, ROUTINES } from './index.js';

const REST_SECONDS = 60;
const WEEK = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
const DAY_KINDS = [['strength', '💪 Strength'], ['cardio', '🏃 Cardio'], ['recovery', '🧘 Active Recovery'], ['rest', '😌 Rest']];
export const ACTIVITIES = [
  { key: 'running', emoji: '🏃', name: 'Running', type: 'Cardio', met: [7, 9.8, 11.5] },
  { key: 'walk', emoji: '🚶', name: 'Brisk Walk', type: 'Cardio', met: [3.5, 4.3, 5] },
  { key: 'cycling', emoji: '🚴', name: 'Cycling', type: 'Cardio', met: [5, 7.5, 10] },
  { key: 'yoga', emoji: '🧘', name: 'Yoga', type: 'Yoga', met: [2.5, 3, 4] },
  { key: 'badminton', emoji: '🏸', name: 'Badminton', type: 'Sports', met: [4.5, 5.5, 7] },
  { key: 'swimming', emoji: '🏊', name: 'Swimming', type: 'Cardio', met: [6, 8, 10] },
  { key: 'hiit', emoji: '🔥', name: 'HIIT', type: 'Cardio', met: [6, 8, 10] },
  { key: 'sports', emoji: '⚽', name: 'Sports', type: 'Sports', met: [5, 7, 9] },
];
const INTENSITY = [['0', 'Light'], ['1', 'Moderate'], ['2', 'Intense']];
const TEMPLATES = {
  ppl: { label: 'Push / Pull / Legs', days: { mon: ['strength', 'Push', 'br-push'], tue: ['strength', 'Pull', 'br-pull'], wed: ['strength', 'Legs', 'br-legs'], thu: ['strength', 'Push', 'br-push'], fri: ['strength', 'Pull', 'br-pull'], sat: ['strength', 'Legs', 'br-legs'], sun: ['rest', 'Rest', null] } },
  ul: { label: 'Upper / Lower', days: { mon: ['strength', 'Upper body', null], tue: ['strength', 'Lower body', null], wed: ['recovery', 'Walk + stretch', null], thu: ['strength', 'Upper body', null], fri: ['strength', 'Lower body', null], sat: ['cardio', 'Cardio 30 min', null], sun: ['rest', 'Rest', null] } },
  full3: { label: 'Full Body 3×', days: { mon: ['strength', 'Full body', 'br-beginner-full-body'], tue: ['cardio', 'Easy cardio', null], wed: ['strength', 'Full body', 'br-beginner-full-body'], thu: ['recovery', 'Yoga / mobility', 'br-yoga-flow'], fri: ['strength', 'Full body', 'br-beginner-full-body'], sat: ['cardio', 'Sport or walk', null], sun: ['rest', 'Rest', null] } },
};
const changed = () => document.dispatchEvent(new CustomEvent('gymchange'));
const num = (v) => Number(v) || 0;

/** Volume (kg lifted) of one saved exercise entry. */
export function volumeOf(set) {
  if (Array.isArray(set.setLog) && set.setLog.length) return set.setLog.reduce((s, x) => s + num(x.weightKg) * num(x.reps), 0);
  return num(set.sets) * num(set.reps) * num(set.weightKg);
}
async function bodyKg() {
  const w = (await listAll('weight')).sort((a, b) => b.date.localeCompare(a.date))[0];
  return num(w?.weightKg) || 65;
}
async function gymSettings() {
  return getSettings('gym', { live: null, weekDetail: {}, weeklyTargets: { days: 4, minutes: 150, volume: 5000 }, weekPlan: {}, types: [] });
}

// ---------- ⚡ Live Workout ----------
function lastValues(d, exerciseId) {
  const past = d.sets.filter((s) => s.exerciseId === exerciseId && d.sessionById.has(s.sessionId))
    .sort((a, b) => d.sessionById.get(b.sessionId).date.localeCompare(d.sessionById.get(a.sessionId).date));
  const s = past[0];
  if (!s) return null;
  const log = Array.isArray(s.setLog) && s.setLog.length ? s.setLog[s.setLog.length - 1] : null;
  return { weightKg: log ? log.weightKg : s.weightKg, reps: log ? log.reps : s.reps, sets: s.sets, durationMin: s.durationMin, date: d.sessionById.get(s.sessionId).date };
}
const bestEver = (d, exerciseId) => Math.max(0, ...d.sets.filter((s) => s.exerciseId === exerciseId).flatMap((s) => (s.setLog || []).map((x) => num(x.weightKg)).concat(num(s.weightKg))));

export async function startLive({ routine = null, name = 'Workout', items = null } = {}) {
  const d = await loadAll();
  const src = items || (routine?.items || []).filter((i) => d.exerciseById.has(i.exerciseId));
  const live = {
    startedAt: new Date().toISOString(), name: routine?.name || name,
    typeId: routine?.typeId || d.settings.types.find((t) => /strength/i.test(t.name))?.id || d.settings.types[0]?.id || '',
    items: src.map((i) => {
      const last = lastValues(d, i.exerciseId);
      return {
        exerciseId: i.exerciseId, name: d.exerciseName(i.exerciseId), kind: d.kindOf(i.exerciseId),
        sets: i.sets || last?.sets || 3, weightKg: last?.weightKg ?? i.weightKg ?? 0, reps: last?.reps ?? i.reps ?? 10,
        durationMin: last?.durationMin ?? i.durationMin ?? 20, last, done: [],
      };
    }),
    restUntil: null,
  };
  await saveSettings('gym', { live });
  bias('endowed');
  changed();
  return live;
}

async function finishLive(live, d) {
  const mins = Math.max(1, Math.round((Date.now() - new Date(live.startedAt).getTime()) / 60000));
  const doneItems = live.items.filter((i) => i.done.length);
  if (!doneItems.length) { toast({ message: 'Tick at least one set first, or discard the workout.' }); return false; }
  const volume = doneItems.reduce((s, i) => s + i.done.reduce((t, x) => t + num(x.weightKg) * num(x.reps), 0), 0);
  const session = await add('gymSessions', { date: today(), typeId: live.typeId, durationMin: mins, note: live.name, volumeKg: Math.round(volume) });
  let order = 1;
  for (const i of doneItems) {
    const values = i.kind === 'cardio'
      ? { durationMin: i.done.reduce((t, x) => t + num(x.durationMin), 0), distanceKm: null }
      : { sets: i.done.length, reps: i.done[i.done.length - 1].reps, weightKg: Math.max(...i.done.map((x) => num(x.weightKg))) || null, setLog: i.done };
    await add('gymSets', { sessionId: session.id, exerciseId: i.exerciseId, order: order++, ...values });
  }
  await saveSettings('gym', { live: null });
  confetti();
  cheer(`🏆 Saved: ${mins} min${volume ? ` · ${formatNumber(Math.round(volume))} kg lifted` : ''} · Food +${GYM_BONUS.kcal} kcal, Water +${GYM_BONUS.waterMl} ml today`);
  floatXp(10);
  changed();
  return true;
}

let restTimer = null;
function restBar(live, save) {
  const box = el('div', { className: 'rest-bar', role: 'timer', 'aria-live': 'off' });
  if (!live.restUntil) return box;
  const fill = el('span', { className: 'rest-bar__fill' });
  const text = el('strong');
  const paint = () => {
    const left = Math.max(0, Math.round((new Date(live.restUntil).getTime() - Date.now()) / 1000));
    text.textContent = left ? `⏱️ Rest ${left}s` : '✅ Rest done — next set!';
    fill.style.width = `${(left / REST_SECONDS) * 100}%`;
    if (!left || !box.isConnected) { clearInterval(restTimer); if (!left && box.isConnected) navigator.vibrate?.([80, 60, 80]); }
  };
  clearInterval(restTimer);
  restTimer = setInterval(paint, 500);
  box.append(fill, text,
    button({ label: '+15s', variant: 'secondary', onClick: async () => { live.restUntil = new Date(Math.max(Date.now(), new Date(live.restUntil).getTime()) + 15000).toISOString(); await save(); } }),
    button({ label: 'Skip', variant: 'ghost', onClick: async () => { live.restUntil = null; await save(); } }));
  paint();
  return box;
}

export async function liveExtras(redraw) {
  const [d, s] = await Promise.all([loadAll(), gymSettings()]);
  const live = s.live;
  if (!live) {
    const plan = d.routines.find((r) => r.id === s.weekPlan?.[WEEK[daysBetween(weekStart(today()), today())][0]]);
    const mine = [...d.routines].sort((a, b) => a.name.localeCompare(b.name));
    const own = [...d.exercises].sort((a, b) => a.name.localeCompare(b.name));
    const pick = el('div', { className: 'pills' });
    const chosen = [];
    const paintPick = (q = '') => {
      pick.replaceChildren(...own.filter((x) => !q || x.name.toLowerCase().includes(q.toLowerCase())).slice(0, 14).map((x) => el('button', {
        type: 'button', className: `pill${chosen.includes(x.id) ? ' is-on' : ''}`,
        onClick: () => { const i = chosen.indexOf(x.id); if (i >= 0) chosen.splice(i, 1); else chosen.push(x.id); paintPick(q); },
      }, [x.name])));
    };
    const search = input({ label: 'Or build one now', type: 'search', placeholder: 'Search your exercises' });
    search.input.addEventListener('input', () => paintPick(search.input.value));
    paintPick();
    return [
      el('section', { className: 'card live-start' }, [
        el('p', { className: 'eyebrow', text: '⚡ Live workout' }),
        plan ? button({ label: `▶ Start today's plan: ${plan.name}`, variant: 'primary', block: true, onClick: async () => { await startLive({ routine: plan }); redraw(); } })
          : el('p', { className: 'muted', text: 'No plan for today. Pick a workout below, or plan your week in 🗓️ Build Week.' }),
        mine.length ? el('div', { className: 'pills' }, mine.map((r) => el('button', { type: 'button', className: 'pill', onClick: async () => { await startLive({ routine: r }); redraw(); } }, [`💪 ${r.name}`]))) : null,
      ]),
      card({
        title: 'Build a workout', module: 'gym',
        children: [el('div', { className: 'stack' }, [
          search, pick,
          button({
            label: '▶ Start with these', variant: 'secondary', block: true,
            onClick: async () => { if (!chosen.length) { toast({ message: 'Tap a few exercises first.' }); return; } await startLive({ name: 'My workout', items: chosen.map((exerciseId) => ({ exerciseId })) }); redraw(); },
          }),
          own.length ? null : el('p', { className: 'muted', text: 'Your exercises appear here after your first workout (or add some in 💪 My workouts).' }),
        ])],
      }),
    ];
  }
  const save = async () => { await saveSettings('gym', { live }); redraw(); };
  const mins = Math.max(0, Math.round((Date.now() - new Date(live.startedAt).getTime()) / 60000));
  const cards = live.items.map((it) => {
    const best = bestEver(d, it.exerciseId);
    if (it.kind === 'cardio') {
      const minutes = stepper({ value: it.durationMin, steps: [-5, 5], min: 1, max: 300, unit: 'min', label: `${it.name} minutes`, onChange: (v) => { it.durationMin = v; saveSettings('gym', { live }); } });
      return el('section', { className: `card live-ex${it.done.length ? ' is-done' : ''}` }, [
        el('div', { className: 'live-ex__head' }, [el('strong', { text: `🏃 ${it.name}` }), it.last ? el('span', { className: 'muted', text: `Last: ${it.last.durationMin || '?'} min` }) : null]),
        minutes,
        button({ label: it.done.length ? '✓ Done' : '✓ Mark done', variant: it.done.length ? 'secondary' : 'primary', block: true, onClick: async () => { it.done = it.done.length ? [] : [{ durationMin: it.durationMin }]; await save(); } }),
      ]);
    }
    const weight = stepper({ value: it.weightKg, steps: [-2.5, 2.5], min: 0, max: 500, decimals: 1, unit: 'kg', label: `${it.name} weight`, onChange: (v) => { it.weightKg = v; saveSettings('gym', { live }); } });
    const reps = stepper({ value: it.reps, steps: [-1, 1], min: 1, max: 100, unit: 'reps', label: `${it.name} reps`, onChange: (v) => { it.reps = v; saveSettings('gym', { live }); } });
    return el('section', { className: `card live-ex${it.done.length >= it.sets ? ' is-done' : ''}` }, [
      el('div', { className: 'live-ex__head' }, [
        el('strong', { text: `💪 ${it.name}` }),
        el('span', { className: 'muted', text: it.last ? `Last: ${formatNumber(num(it.last.weightKg), 1)} kg × ${it.last.reps ?? '?'}` : 'First time ✨' }),
      ]),
      el('div', { className: 'live-ex__sets' }, Array.from({ length: Math.max(it.sets, it.done.length) }, (_, k) => {
        const x = it.done[k];
        return el('span', { className: `set-dot${x ? ' is-on' : ''}${x?.pr ? ' is-pr' : ''}`, title: x ? `${x.weightKg} kg × ${x.reps}` : `Set ${k + 1}` }, [x ? `${formatNumber(x.weightKg, 1)}×${x.reps}${x.pr ? ' 🏆' : ''}` : `Set ${k + 1}`]);
      })),
      el('div', { className: 'live-ex__inputs' }, [weight, reps]),
      button({
        label: `✓ Log set ${it.done.length + 1}`, variant: 'primary', block: true,
        onClick: async (e) => {
          const pr = it.weightKg > 0 && it.weightKg > best && it.done.every((x) => x.weightKg < it.weightKg);
          it.done.push({ weightKg: it.weightKg, reps: it.reps, pr: pr && best > 0 });
          live.restUntil = new Date(Date.now() + REST_SECONDS * 1000).toISOString();
          if (pr && best > 0) { confetti({ from: e.currentTarget }); cheer(await quip('gymPR')); } else cheer(await quip('gymSet'));
          floatXp(2, e.currentTarget);
          await save();
        },
      }),
      it.done.length ? button({ label: 'Undo last set', variant: 'ghost', onClick: async () => { it.done.pop(); await save(); } }) : null,
    ]);
  });
  const doneSets = live.items.reduce((t, i) => t + i.done.length, 0);
  const vol = live.items.reduce((t, i) => t + i.done.reduce((s2, x) => s2 + num(x.weightKg) * num(x.reps), 0), 0);
  return [
    el('section', { className: 'card live-head' }, [
      el('div', { className: 'live-head__row' }, [
        el('div', {}, [el('p', { className: 'eyebrow', text: '⚡ Live' }), el('strong', { className: 'live-head__name', text: live.name })]),
        el('div', { className: 'metric-row live-head__stats' }, [metric({ value: `${mins}m`, label: 'Time' }), metric({ value: String(doneSets), label: 'Sets' }), metric({ value: `${formatNumber(Math.round(vol))}`, label: 'kg vol' })]),
      ]),
      restBar(live, save),
    ]),
    ...cards,
    button({ label: '🏆 Finish & Save', variant: 'primary', block: true, onClick: async () => { if (await finishLive(live, d)) redraw(); } }),
    button({ label: 'Discard this workout', variant: 'ghost', block: true, onClick: async () => { if (window.confirm('Discard this live workout? Nothing will be saved.')) { await saveSettings('gym', { live: null }); redraw(); } } }),
  ];
}

// ---------- 🗓️ Build Week ----------
export async function weekExtras(redraw) {
  const [d, s] = await Promise.all([loadAll(), gymSettings()]);
  const detail = { ...(s.weekDetail || {}) };
  const plan = { ...(s.weekPlan || {}) };
  const monday = weekStart(today());
  const doneOn = (i) => d.sessions.some((x) => x.date === addDays(monday, i));
  const applyTemplate = async (key) => {
    const t = TEMPLATES[key];
    const made = new Map();
    for (const [day, [kind, focus, readyId]] of Object.entries(t.days)) {
      detail[day] = { kind, focus, notes: detail[day]?.notes || '' };
      if (readyId) {
        const ready = ROUTINES.find((r) => r.id === readyId);
        const existing = d.routines.find((r) => r.name.toLowerCase() === ready?.name.toLowerCase());
        if (existing) plan[day] = existing.id;
        else if (ready) {
          if (!made.has(readyId)) made.set(readyId, (await add('gymRoutines', await myRoutineFrom(d, ready))).id);
          plan[day] = made.get(readyId);
        }
      } else plan[day] = '';
    }
    await saveSettings('gym', { weekDetail: detail, weekPlan: plan });
    cheer(`🗓️ ${t.label} week set!`);
    bias('fogg');
    changed();
    redraw();
  };
  const mine = [...d.routines].sort((a, b) => a.name.localeCompare(b.name));
  const dayCards = WEEK.map(([key, label], i) => {
    const info = detail[key] || { kind: plan[key] ? 'strength' : 'rest', focus: '', notes: '' };
    const routine = d.routines.find((r) => r.id === plan[key]);
    const isToday = addDays(monday, i) === today();
    const focus = input({ label: 'Focus', value: info.focus || '', placeholder: 'e.g. Chest & triceps' });
    focus.input.addEventListener('change', async () => { detail[key] = { ...info, focus: focus.input.value.trim() }; await saveSettings('gym', { weekDetail: detail }); });
    const notes = input({ label: 'Planned exercises / notes', type: 'textarea', value: info.notes || '', placeholder: 'e.g. Bench 4×8, dips 3×12' });
    notes.input.addEventListener('change', async () => { detail[key] = { ...detail[key], ...info, focus: focus.input.value.trim(), notes: notes.input.value.trim() }; await saveSettings('gym', { weekDetail: detail }); });
    const body = el('details', { className: 'week-day__more' }, [
      el('summary', { text: '✏️ Edit day' }),
      el('div', { className: 'stack' }, [
        pills({ label: 'Day type', small: true, value: info.kind, options: DAY_KINDS.map(([v, l]) => ({ value: v, label: l })), onChange: async (v) => { detail[key] = { ...info, kind: v }; if (v === 'rest') plan[key] = ''; await saveSettings('gym', { weekDetail: detail, weekPlan: plan }); redraw(); } }),
        focus,
        mine.length ? pills({ label: 'Workout', small: true, value: plan[key] || '', options: [{ value: '', label: 'None' }, ...mine.map((r) => ({ value: r.id, label: r.name }))], onChange: async (v) => { plan[key] = v; await saveSettings('gym', { weekPlan: plan }); redraw(); } }) : null,
        notes,
      ]),
    ]);
    return el('section', { className: `week-day${isToday ? ' is-today' : ''}${doneOn(i) ? ' is-done' : ''}` }, [
      el('div', { className: 'week-day__head' }, [
        el('strong', { text: `${label}${isToday ? ' · today' : ''}` }),
        statPill(DAY_KINDS.find(([v]) => v === info.kind)?.[1] || '😌 Rest', { module: 'gym' }),
        doneOn(i) ? el('span', { className: 'week-day__done', text: '✅ Done' }) : null,
      ]),
      el('p', { className: 'week-day__focus', text: [info.focus, routine ? `💪 ${routine.name}` : ''].filter(Boolean).join(' · ') || (info.kind === 'rest' ? 'Rest and recover 🌿' : 'Tap Edit to plan') }),
      routine ? button({ label: '▶ Load into Live Workout', variant: 'secondary', onClick: async () => { await startLive({ routine }); location.hash = '#/gym/live'; } }) : null,
      body,
    ]);
  });
  return [
    card({
      title: 'Split templates · 1 tap', module: 'gym',
      children: [el('div', { className: 'preset-grid' }, Object.entries(TEMPLATES).map(([k, t]) => el('button', { type: 'button', className: 'preset', onClick: () => applyTemplate(k) }, [el('span', { className: 'preset__emoji', text: k === 'ppl' ? '🔁' : k === 'ul' ? '↕️' : '🧍' }), el('span', { text: t.label })])))],
    }),
    el('div', { className: 'stack' }, dayCards),
  ];
}

// ---------- 🏃 Activities ----------
export async function activitiesExtras(redraw) {
  const [d, kg] = await Promise.all([loadAll(), bodyKg()]);
  let act = ACTIVITIES[0];
  let level = 1;
  const est = el('p', { className: 'act-est' });
  const dur = slider({ min: 5, max: 180, step: 5, value: 30, label: 'Duration', format: (v) => `${v} min` });
  const paint = () => { est.textContent = `🔥 about ${Math.round(act.met[level] * kg * (dur.value / 60))} kcal (at ${formatNumber(kg, 1)} kg)`; };
  dur.querySelector('input').addEventListener('input', paint);
  const actPills = el('div', { className: 'preset-grid' }, ACTIVITIES.map((a) => el('button', {
    type: 'button', className: `preset${a === act ? ' is-on' : ''}`, 'aria-pressed': String(a === act),
    onClick: (e) => { act = a; for (const b of actPills.children) { b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false'); } e.currentTarget.classList.add('is-on'); e.currentTarget.setAttribute('aria-pressed', 'true'); paint(); },
  }, [el('span', { className: 'preset__emoji', text: a.emoji }), el('span', { text: a.name })])));
  paint();
  const recent = d.sessions.filter((x) => x.activity).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const nudges = await nudgeCards('gym', redraw); // RD-11: Gym × Food / Water nudges
  return [
    ...nudges,
    card({
      title: 'Log an activity', module: 'gym',
      children: [el('div', { className: 'stack' }, [
        actPills, dur,
        pills({ label: 'Intensity', value: '1', options: INTENSITY.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { level = Number(v); paint(); } }),
        est,
        button({
          label: 'Save activity', variant: 'primary', block: true,
          onClick: async () => {
            const type = d.settings.types.find((t) => t.name.toLowerCase() === act.type.toLowerCase()) || d.settings.types[0];
            await add('gymSessions', { date: today(), typeId: type?.id || '', durationMin: dur.value, note: `${act.emoji} ${act.name}`, activity: act.key, intensity: INTENSITY[level][1].toLowerCase(), kcal: Math.round(act.met[level] * kg * (dur.value / 60)) });
            floatXp(10);
            cheer(`${act.emoji} ${act.name} ${dur.value} min saved — counts toward your week`);
            changed();
            redraw();
          },
        }),
      ])],
    }),
    card({
      title: 'Recent activities', module: 'gym',
      children: [recent.length ? el('div', { className: 'stack' }, recent.map((x) => el('div', { className: 'list-item' }, [el('div', { className: 'list-item__main' }, [
        el('div', { className: 'list-item__title', text: `${x.note} · ${x.durationMin} min` }),
        el('div', { className: 'list-item__subtitle', text: `${formatDate(x.date)} · ${x.intensity || ''}${x.kcal ? ` · ~${x.kcal} kcal` : ''}` }),
      ])]))) : el('p', { className: 'muted', text: 'No activities yet. Walks and sports count toward your active days and minutes.' })],
    }),
  ];
}

// ---------- 📊 Insights ----------
export async function insightsExtras(redraw) {
  const [d, s] = await Promise.all([loadAll(), gymSettings()]);
  const targets = { days: 4, minutes: 150, volume: 5000, ...(s.weeklyTargets || {}) };
  const monday = weekStart(today());
  const sessVol = (sess) => d.setsOf(sess.id).reduce((t, x) => t + volumeOf(x), 0);
  const minsOf = (sess) => num(sess.durationMin);
  const week = d.sessions.filter((x) => x.date >= monday && x.date <= today());
  const stats = { days: new Set(week.map((x) => x.date)).size, minutes: week.reduce((t, x) => t + minsOf(x), 0), volume: Math.round(week.reduce((t, x) => t + sessVol(x), 0)) };
  const goalRow = (key, label, unit, step) => el('div', { className: 'goal-row' }, [
    el('div', { className: 'macro__head' }, [el('span', { text: label }), el('strong', { text: `${formatNumber(stats[key])} / ${formatNumber(targets[key])} ${unit}` })]),
    progressBar({ value: stats[key], max: targets[key] || 1, label }),
    stepper({ value: targets[key], steps: [-step, step], min: 0, max: key === 'volume' ? 200000 : 1000, unit, label: `${label} goal`, onChange: async (v) => { await saveSettings('gym', { weeklyTargets: { ...targets, [key]: v } }); redraw(); } }),
  ]);
  let mode = 'min';
  const days = dateRange(addDays(today(), -6), today());
  const chartSlot = el('div');
  const paintChart = () => chartSlot.replaceChildren(barsChart({
    label: mode === 'min' ? 'Active minutes' : 'Volume (kg)', format: (v) => formatNumber(Math.round(v)),
    bars: days.map((dd) => {
      const ss = d.sessions.filter((x) => x.date === dd);
      return { key: dd, label: formatDate(dd, { weekday: true }).slice(0, 3), value: mode === 'min' ? ss.reduce((t, x) => t + minsOf(x), 0) : ss.reduce((t, x) => t + sessVol(x), 0) };
    }),
  }));
  paintChart();
  const recent = [...d.sessions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
  const prs = new Map();
  for (const x of d.sets) {
    const sess = d.sessionById.get(x.sessionId);
    if (!sess || d.kindOf(x.exerciseId) === 'cardio') continue;
    const w = Math.max(num(x.weightKg), ...(x.setLog || []).map((y) => num(y.weightKg)));
    if (!w) continue;
    const cur = prs.get(x.exerciseId);
    if (!cur || w > cur.w) prs.set(x.exerciseId, { w, date: sess.date });
  }
  const trophies = [...prs].sort((a, b) => b[1].w - a[1].w).slice(0, 12);
  return [
    card({ title: 'This week\'s goals', module: 'gym', children: [el('div', { className: 'stack' }, [goalRow('days', '📅 Active days', 'days', 1), goalRow('minutes', '⏱️ Active minutes', 'min', 15), goalRow('volume', '🏋️ Volume lifted', 'kg', 500)])] }),
    card({ title: 'Last 7 days', module: 'gym', children: [el('div', { className: 'stack' }, [pills({ label: 'Show', small: true, value: 'min', options: [{ value: 'min', label: '⏱️ Minutes' }, { value: 'vol', label: '🏋️ Volume (kg)' }], onChange: (v) => { mode = v; paintChart(); } }), chartSlot])] }),
    card({
      title: 'Recent sessions', module: 'gym',
      children: [recent.length ? el('div', { className: 'stack' }, recent.map((x) => el('div', { className: 'list-item' }, [
        el('div', { className: 'list-item__main' }, [
          el('div', { className: 'list-item__title', text: x.note || d.typeName(x.typeId) }),
          el('div', { className: 'list-item__subtitle', text: `${formatDate(x.date)}${x.durationMin ? ` · ${x.durationMin} min` : ''}${sessVol(x) ? ` · ${formatNumber(Math.round(sessVol(x)))} kg` : ''}` }),
        ]),
        el('div', { className: 'list-item__actions' }, [button({
          label: 'Repeat', variant: 'secondary',
          onClick: async () => {
            const items = d.setsOf(x.id).map((y) => ({ exerciseId: y.exerciseId, sets: y.sets, reps: y.reps, weightKg: y.weightKg, durationMin: y.durationMin }));
            if (!items.length && x.activity) {
              await add('gymSessions', { date: today(), typeId: x.typeId, durationMin: x.durationMin, note: x.note, activity: x.activity, intensity: x.intensity, kcal: x.kcal });
              cheer(`🔁 ${x.note} logged again`); changed(); redraw(); return;
            }
            await startLive({ name: x.note || d.typeName(x.typeId), items });
            location.hash = '#/gym/live';
          },
        })]),
      ]))) : el('p', { className: 'muted', text: 'Your sessions show here.' })],
    }),
    card({
      title: '🏆 PR Trophy Cabinet', module: 'gym',
      children: [trophies.length ? el('div', { className: 'trophies' }, trophies.map(([id, t]) => el('div', { className: 'trophy' }, [
        el('span', { className: 'trophy__cup', text: '🏆' }), el('strong', { text: `${formatNumber(t.w, 1)} kg` }), el('span', { className: 'muted', text: d.exerciseName(id) }), el('span', { className: 'muted trophy__date', text: formatDate(t.date) }),
      ]))) : el('p', { className: 'muted', text: 'Lift with a weight and your best for each exercise lands here.' })],
    }),
  ];
}

// ---------- ➕ Set / Activity composer ----------
export async function composer() {
  const s = await gymSettings();
  const sheet = bottomSheet({ title: '🏋️ Gym', module: 'gym' });
  sheet.body.append(
    button({ label: s.live ? '⚡ Back to live workout' : '⚡ Start a live workout', variant: 'primary', block: true, onClick: () => { sheet.close(); location.hash = '#/gym/live'; } }),
    el('p', { className: 'eyebrow', text: 'Or 1-tap activity (30 min, moderate)' }),
    el('div', { className: 'preset-grid' }, ACTIVITIES.map((a) => el('button', {
      type: 'button', className: 'preset',
      onClick: async () => {
        const [d, kg] = await Promise.all([loadAll(), bodyKg()]);
        const type = d.settings.types.find((t) => t.name.toLowerCase() === a.type.toLowerCase()) || d.settings.types[0];
        await add('gymSessions', { date: today(), typeId: type?.id || '', durationMin: 30, note: `${a.emoji} ${a.name}`, activity: a.key, intensity: 'moderate', kcal: Math.round(a.met[1] * kg * 0.5) });
        sheet.close();
        floatXp(10);
        cheer(`${a.emoji} ${a.name} 30 min saved`);
        changed();
      },
    }, [el('span', { className: 'preset__emoji', text: a.emoji }), el('span', { text: a.name })]))),
  );
  sheet.open();
}

