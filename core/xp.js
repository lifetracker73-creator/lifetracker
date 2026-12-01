// ⭐ XP, levels, streak and 🛡️ Grace Shields (RD-5).
// XP and level are worked out from what you've logged (10 XP per entry), plus small bonuses
// (combos, no-spend days). Only choices are stored, in the "me" settings row (never synced):
// shields left, days a shield protected, Low-Battery days and the bonus XP total.
import { list, getSettings, saveSettings } from './storage.js';
import { today, addDays } from './dates.js';

export const XP_PER_LOG = 10;
export const XP_PER_LEVEL = 200;
export const MAX_SHIELDS = 3;

// Drawers whose entries count as "logged something" (each = 10 XP, and keeps the streak alive).
const LOG_STORES = [
  ['water', 'date'], ['sleep', 'date'], ['weight', 'date'], ['foodLog', 'date'], ['expenses', 'date'],
  ['checkins', 'date'], ['visits', 'date'], ['gymSessions', 'date'], ['skinRoutines', 'date'],
  ['skinChecks', 'date'], ['periodDays', 'date'], ['findoutScreen', 'date'],
];
const EXTRA_STORES = ['naps', 'incomes', 'thoughts', 'experimentDays', 'readingSessions', 'medDoses'];

export const ME_DEFAULTS = { shields: 1, shieldDays: [], lowBatteryDays: [], earned: { runStart: '', weeks: 0 }, bonusXp: 0 };

export async function getMe() {
  const s = await getSettings('me', ME_DEFAULTS);
  return { ...ME_DEFAULTS, ...s, earned: { ...ME_DEFAULTS.earned, ...(s.earned || {}) } };
}
export async function saveMe(changes) {
  const saved = await saveSettings('me', changes);
  document.dispatchEvent(new CustomEvent('mechange', { detail: saved }));
  return saved;
}

/** Every date something was logged, with how many logs that day. Map<'YYYY-MM-DD', count> */
export async function logDays() {
  const counts = new Map();
  const bump = (d) => { if (d) counts.set(d, (counts.get(d) || 0) + 1); };
  const lists = await Promise.all(LOG_STORES.map(([s]) => list(s).catch(() => [])));
  LOG_STORES.forEach(([, field], i) => { for (const e of lists[i]) bump(e[field]); });
  for (const name of EXTRA_STORES) {
    for (const e of await list(name).catch(() => [])) bump(e.date);
  }
  for (const t of await list('tasks').catch(() => [])) if (t.done && t.doneAt) bump(String(t.doneAt).slice(0, 10));
  return counts;
}

/** XP, level and today's XP. */
export async function xpInfo(day = today()) {
  const [counts, me] = await Promise.all([logDays(), getMe()]);
  let logs = 0;
  for (const n of counts.values()) logs += n;
  const xp = logs * XP_PER_LOG + (Number(me.bonusXp) || 0);
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  return {
    xp, level,
    intoLevel: xp % XP_PER_LEVEL,
    toNext: XP_PER_LEVEL - (xp % XP_PER_LEVEL),
    todayXp: (counts.get(day) || 0) * XP_PER_LOG,
    todayLogs: counts.get(day) || 0,
  };
}

/** Add bonus XP (combos, no-spend days…). Fires "xpchange". */
export async function addBonusXp(amount) {
  const me = await getMe();
  const bonusXp = (Number(me.bonusXp) || 0) + amount;
  await saveMe({ bonusXp });
  document.dispatchEvent(new CustomEvent('xpchange'));
}

/** Days in a row logged (or protected by a shield / Low-Battery day), ending today or yesterday. */
export async function streakInfo(day = today()) {
  const [counts, me] = await Promise.all([logDays(), getMe()]);
  const kept = (d) => counts.has(d) || me.shieldDays.includes(d) || me.lowBatteryDays.includes(d);
  let d = kept(day) ? day : addDays(day, -1);
  let streak = 0;
  let runStart = '';
  while (kept(d)) { streak += 1; runStart = d; d = addDays(d, -1); }
  return { streak, runStart, shields: Math.max(0, Number(me.shields) || 0), loggedToday: counts.has(day), me, counts };
}

/**
 * Run once when the app opens: if yesterday was missed but the streak before it was alive,
 * a Grace Shield protects yesterday. Every 7 days in a row earns a shield (up to 3).
 * Returns 'used' | 'earned' | null so the app can say so.
 */
export async function checkShields(day = today()) {
  const yesterday = addDays(day, -1);
  let { streak, runStart, shields, me, counts } = await streakInfo(day);
  let result = null;
  const kept = (d) => counts.has(d) || me.shieldDays.includes(d) || me.lowBatteryDays.includes(d);
  if (!kept(yesterday) && kept(addDays(day, -2)) && shields > 0) {
    me.shieldDays = [...me.shieldDays, yesterday].slice(-60);
    shields -= 1;
    await saveMe({ shieldDays: me.shieldDays, shields });
    result = 'used';
    ({ streak, runStart } = await streakInfo(day));
  }
  const weeks = Math.floor(streak / 7);
  const earned = me.earned.runStart === runStart ? me.earned : { runStart, weeks: 0 };
  if (weeks > earned.weeks) {
    const gain = Math.min(MAX_SHIELDS - shields, weeks - earned.weeks);
    shields += Math.max(0, gain);
    await saveMe({ shields, earned: { runStart, weeks } });
    if (gain > 0 && !result) result = 'earned';
  } else if (earned !== me.earned) {
    await saveMe({ earned });
  }
  return result;
}
