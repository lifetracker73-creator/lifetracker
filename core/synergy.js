// 🔗 4-Pillar Synergy Engine (RD-11): Food × Water × Gym × Sleep.
// Works out a daily Readiness / Synergy score (0–100) from saved data and finds gaps between
// spaces, each with a 1-tap fix. Used by 📊 Insights and by small nudges inside Food, Water,
// Gym and Sleep. Nothing here is stored.
import { listByDate, getSettings, add } from './storage.js';
import { today, addDays, nowTime, currentHour, sleepMinutes, formatDuration } from './dates.js';
import { formatMl, formatNumber } from './format.js';

export const GYM_BONUS = { kcal: 220, proteinG: 20, waterMl: 500 };
const num = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v) || 0);

// 💧 Drink types and how much each counts toward hydration (WTR-R1). Water entries without a type are water.
export const DRINKS = {
  water: { emoji: '💧', label: 'Water', factor: 1 },
  electrolyte: { emoji: '⚡', label: 'Electrolyte', factor: 1.1 },
  tea: { emoji: '🍵', label: 'Tea', factor: 0.9 },
  coffee: { emoji: '☕', label: 'Coffee', factor: 0.8 },
};
/** Millilitres of an entry that count toward hydration. */
export function hydration(e) {
  return Math.round(num(e.amountMl) * (DRINKS[e.drink]?.factor ?? 1));
}

/** Everything the engine needs for one day. */
export async function dayFacts(day = today()) {
  const [water, food, sleepRows, gym, waterS, foodS, sleepS] = await Promise.all([
    listByDate('water', day), listByDate('foodLog', day), listByDate('sleep', day),
    listByDate('gymSessions', day),
    getSettings('water', { dailyGoalMl: 2500 }), getSettings('food', { targets: { kcal: 2000, proteinG: 60 }, gymSync: true }),
    getSettings('sleep', { targetHours: 8 }),
  ]);
  const naps = await listByDate('naps', day).catch(() => []);
  const worked = gym.length > 0;
  const boosts = waterS.boosts || {};
  const gymSync = foodS.gymSync !== false;
  const baseWater = num(waterS.dailyGoalMl) || 2500;
  const waterGoal = baseWater + (worked || boosts.gym ? GYM_BONUS.waterMl : 0) + (boosts.hot ? 300 : 0) + (boosts.coffee ? 200 : 0);
  const targets = foodS.targets || {};
  const kcalTarget = num(targets.kcal) ? num(targets.kcal) + (worked && gymSync ? GYM_BONUS.kcal : 0) : null;
  const proteinTarget = num(targets.proteinG) ? num(targets.proteinG) + (worked && gymSync ? GYM_BONUS.proteinG : 0) : null;
  const night = sleepRows[0] || null;
  const sleepMin = night ? sleepMinutes(night.bedTime, night.wakeTime) : null;
  const napMin = naps.reduce((s, n) => s + num(n.minutes), 0);
  const lateMeal = food.some((f) => (f.time || '') >= '21:30');
  return {
    day,
    waterMl: water.reduce((s, e) => s + hydration(e), 0),
    waterGoal,
    kcal: food.reduce((s, e) => s + num(e.kcal), 0),
    proteinG: food.reduce((s, e) => s + num(e.proteinG), 0),
    kcalTarget, proteinTarget, foodCount: food.length, lateMeal,
    worked, gymMin: gym.reduce((s, g) => s + num(g.durationMin), 0), gymCount: gym.length, gymSync,
    sleepMin, napMin, sleepTarget: (num(sleepS.targetHours) || 8) * 60,
  };
}

const clamp = (v) => Math.max(0, Math.min(1, v));

/** Score per pillar (0–25 each) and total (0–100). */
export function scoreFacts(f) {
  const water = clamp(f.waterMl / (f.waterGoal || 1)) * 25;
  let food = 0;
  if (f.foodCount) {
    const k = f.kcalTarget ? f.kcalTarget : 2000;
    const ratio = f.kcal / k;
    const kcalPart = ratio <= 0 ? 0 : ratio < 1 ? ratio : Math.max(0, 1 - (ratio - 1.15) * 2);
    const protPart = f.proteinTarget ? clamp(f.proteinG / f.proteinTarget) : 0.6;
    food = (clamp(kcalPart) * 0.55 + protPart * 0.45) * 25;
  }
  const moveTarget = 30;
  const gym = f.worked ? clamp(Math.max(f.gymMin, 20) / moveTarget) * 25 : 8; // rest days still count a little
  const sleep = f.sleepMin === null ? 0 : clamp((f.sleepMin + f.napMin * 0.5) / f.sleepTarget) * 25;
  const pillars = { food: Math.round(food), water: Math.round(water), gym: Math.round(gym), sleep: Math.round(sleep) };
  return { pillars, total: Math.round(food + water + gym + sleep) };
}

export async function readiness(day = today()) {
  const facts = await dayFacts(day);
  return { facts, ...scoreFacts(facts) };
}

/** Score words that stay kind. */
export function scoreWords(total) {
  if (total >= 85) return 'In sync ✨';
  if (total >= 65) return 'Nicely balanced';
  if (total >= 40) return 'Warming up';
  return 'Fresh start';
}

/**
 * Gaps between spaces, each { id, emoji, title, text, spaces: [...], fix: { label, run } | null, link }.
 * `only` limits to gaps that involve one space (for inline nudges).
 */
export async function gaps(day = today(), { only } = {}) {
  const f = await dayFacts(day);
  const out = [];
  const hour = currentHour();
  if (f.worked && f.waterMl < f.waterGoal) {
    out.push({
      id: 'sweat', emoji: '💦', spaces: ['gym', 'water'], title: 'Sweat deficit',
      text: `Workout day: your water goal grew by ${formatMl(GYM_BONUS.waterMl)}. ${formatMl(f.waterGoal - f.waterMl)} to go.`,
      fix: { label: '+500 ml now', run: () => add('water', { date: day, time: nowTime(), amountMl: 500, drink: 'water' }) },
    });
  }
  if (f.worked && f.proteinTarget && f.proteinG < f.proteinTarget) {
    out.push({
      id: 'protein', emoji: '🥚', spaces: ['gym', 'food'], title: 'Protein recovery',
      text: `${formatNumber(Math.round(f.proteinTarget - f.proteinG))} g protein left today${f.gymSync ? ` (+${GYM_BONUS.proteinG} g for your workout)` : ''}.`,
      link: '#/food',
      fix: { label: '🍱 Log a meal', run: () => import('./composer.js').then((m) => m.openComposer('food')) },
    });
  }
  if (!f.worked && f.waterMl < f.waterGoal * 0.5 && hour >= 14) {
    out.push({
      id: 'water-pace', emoji: '💧', spaces: ['water'], title: 'Hydration pace',
      text: `Past 2 pm and under half your water goal (${formatMl(f.waterMl)} of ${formatMl(f.waterGoal)}).`,
      fix: { label: '+250 ml', run: () => add('water', { date: day, time: nowTime(), amountMl: 250, drink: 'water' }) },
    });
  }
  if (f.sleepMin !== null && f.sleepMin < f.sleepTarget - 60) {
    out.push({
      id: 'sleep-debt', emoji: '😴', spaces: ['sleep', 'food'], title: 'Short night',
      text: `${formatDuration(f.sleepMin)} last night. ${f.lateMeal ? 'A late meal can make sleep lighter; try an earlier dinner tonight.' : 'A 20-minute power nap can help this afternoon.'}`,
      link: '#/sleep',
      fix: { label: '⚡ 20 min nap', run: () => import('./composer.js').then((m) => m.openComposer('sleep')) },
    });
  }
  // Late meal yesterday + short sleep pattern over the week.
  const week = await Promise.all(Array.from({ length: 7 }, (_, i) => dayFacts(addDays(day, -i))));
  const late = week.filter((d) => d.lateMeal);
  const lateShort = late.filter((d) => {
    const next = week.find((x) => x.day === addDays(d.day, 1));
    return next && next.sleepMin !== null && next.sleepMin < next.sleepTarget;
  });
  if (late.length >= 2 && lateShort.length >= 2) {
    out.push({
      id: 'late-meals', emoji: '🌙', spaces: ['food', 'sleep'], title: 'Late meals × sleep',
      text: `${lateShort.length} of ${late.length} late-meal nights this week were short nights. Magnesium-rich dinners (dal, spinach, nuts) a bit earlier may help.`,
      fix: null, link: '#/food',
    });
  }
  return only ? out.filter((g) => g.spaces.includes(only)) : out;
}

/** The last 7 days of scores, oldest first. */
export async function weekScores(day = today()) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(day, i - 6));
  const facts = await Promise.all(days.map((d) => dayFacts(d)));
  return days.map((d, i) => ({ day: d, ...scoreFacts(facts[i]) }));
}

/** Gym workouts this week and whether today counts as a workout day (for Food / Water boosts). */
export async function workoutToday(day = today()) {
  return (await listByDate('gymSessions', day)).length > 0;
}


/** Small inline nudge cards for one space (Sleep, Gym…), each with its 1-tap fix. */
export async function nudgeCards(space, after) {
  const { el, button } = await import('./ui.js');
  const { cheer } = await import('./fx.js');
  return (await gaps(today(), { only: space })).slice(0, 2).map((g) => el('div', { className: 'nudge' }, [
    el('span', { className: 'nudge__emoji', 'aria-hidden': 'true', text: g.emoji }),
    el('span', { className: 'nudge__text' }, [el('strong', { text: `${g.title}: ` }), g.text]),
    g.fix ? button({ label: g.fix.label, variant: 'primary', onClick: async () => { await g.fix.run(); cheer(`✅ ${g.title}`); after?.(); } }) : null,
  ]));
}
