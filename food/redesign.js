// 🍱 Food redesign (FOOD-R1…R4): the new pieces that sit around the existing Food engine in index.js.
// Today: calories ring, 🌟 Calorie Quality Score (0–100: protein share, fibre, vitamin & mineral coverage, less
//        sugar / saturated fat), segmented macro bars, 1-tap saved recipes, "Same as yesterday", portion chips,
//        a synergy nudge and 🍳 "cooked at home" savings → Savings Jar.
// Micros: whole-food vs 💊 supplement stacked bars, daily supplement checklist, biggest gaps with food ideas.
// Recipes: combiner — pick library foods, ±0.5× servings, live calories / macros / micros / quality, save.
// History: 7-day chart that switches between Calories and Quality; tap a day for its meals and "Log today".
// Goals: 1-tap Lean Cut / Balanced / Muscle (from your weight), 🏋️ Gym auto-sync switch.
// ➕ Meal: 3 modes — 🍽️ Log, ➕ Add food (with your own micronutrients), 🍲 Recipe.
import { el, button, card, pills, stepper, bottomSheet, input, drawer, toast, barsChart, progressRing, statPill } from '../core/ui.js';
import { add, update, list as listAll, listByDate, getSettings, saveSettings } from '../core/storage.js';
import { today, yesterday, addDays, nowTime, currentHour, formatDate, formatTime, dateRange } from '../core/dates.js';
import { formatNumber, formatMoney } from '../core/format.js';
import { quip, cheer, floatXp, bias, confetti } from '../core/fx.js';
import { gaps, dayFacts, GYM_BONUS } from '../core/synergy.js';
import {
  NUTRIENTS, MICROS, nutrientsFor, recipeAsFood, isBlank, round, MEALS, mealForHour, DEFAULT_TARGETS, foodFields, foodTitle,
} from './index.js';

// Everyday micronutrient targets (adult, Indian guidance, rounded) used when you haven't set your own.
export const MICRO_DEFAULTS = {
  calciumMg: 1000, ironMg: 18, magnesiumMg: 350, zincMg: 11, potassiumMg: 3500, vitAUg: 900,
  vitB12Ug: 2.4, vitCMg: 80, vitDUg: 15, folateUg: 300,
};
// Foods that are good sources, for the "biggest gaps" hints.
const SOURCES = {
  calciumMg: 'curd, paneer, ragi, til', ironMg: 'spinach, rajma, jaggery, dates', magnesiumMg: 'almonds, pumpkin seeds, dal',
  zincMg: 'chana, cashews, eggs', potassiumMg: 'banana, coconut water, potato', vitAUg: 'carrot, papaya, sweet potato',
  vitB12Ug: 'curd, milk, eggs', vitCMg: 'amla, guava, orange, lemon', vitDUg: '15 min morning sun, eggs, fortified milk',
  folateUg: 'methi, dal, peanuts',
};
const STARTER_SUPPS = [
  { id: 'omega3', emoji: '🐟', name: 'Omega-3', micros: {} },
  { id: 'd3', emoji: '☀️', name: 'Vitamin D3 (1000 IU)', micros: { vitDUg: 25 } },
  { id: 'creatine', emoji: '💪', name: 'Creatine 3 g', micros: {} },
  { id: 'whey', emoji: '🥤', name: 'Whey scoop', micros: { calciumMg: 120 }, proteinG: 24, kcal: 120 },
];
export const PRESETS = {
  cut: { label: '🔥 Lean Cut', kcalPerKg: 25, proteinPerKg: 1.6, fallback: 1700 },
  balanced: { label: '⚖️ Balanced', kcalPerKg: 30, proteinPerKg: 1.2, fallback: 2000 },
  muscle: { label: '💪 Muscle', kcalPerKg: 35, proteinPerKg: 1.8, fallback: 2500 },
};

const num = (v) => (isBlank(v) ? 0 : Number(v) || 0);
const sum = (rows, key) => rows.reduce((s, e) => s + num(e[key]), 0);

export async function foodSettings() {
  const s = await getSettings('food', { targets: DEFAULT_TARGETS, customMicros: [], supplements: null, gymSync: true, eatOutPaise: 15000 });
  return { ...s, supplements: Array.isArray(s.supplements) ? s.supplements : STARTER_SUPPS };
}

/** Targets for a day, with the Gym bonus on workout days when auto-sync is on. */
export async function targetsFor(day = today()) {
  const [s, f] = await Promise.all([foodSettings(), dayFacts(day)]);
  const t = { ...DEFAULT_TARGETS, ...(s.targets || {}) };
  const bonus = f.worked && s.gymSync !== false;
  if (bonus && t.kcal > 0) t.kcal += GYM_BONUS.kcal;
  if (bonus && t.proteinG > 0) t.proteinG += GYM_BONUS.proteinG;
  return { targets: t, bonus, settings: s };
}

const microTarget = (targets, key) => (num(targets[key]) > 0 ? num(targets[key]) : MICRO_DEFAULTS[key] || 0);

/** Supplement amounts taken on a day, per micro key. */
async function suppTotals(day, s) {
  const doses = await listByDate('suppDoses', day).catch(() => []);
  const out = { micros: {}, proteinG: 0, kcal: 0, doses };
  for (const d of doses) {
    const supp = s.supplements.find((x) => x.id === d.suppId);
    if (!supp) continue;
    for (const [k, v] of Object.entries(supp.micros || {})) out.micros[k] = (out.micros[k] || 0) + num(v);
    out.proteinG += num(supp.proteinG);
    out.kcal += num(supp.kcal);
  }
  return out;
}

/** 🌟 Calorie Quality Score (0–100) for a list of log entries (or a recipe's totals). */
export function qualityScore(rows, targets = DEFAULT_TARGETS) {
  const kcal = sum(rows, 'kcal');
  if (!rows.length || kcal <= 0) return null;
  const protein = sum(rows, 'proteinG');
  const fibre = sum(rows, 'fibreG');
  const sugar = sum(rows, 'sugarG');
  const satFat = sum(rows, 'satFatG');
  const protShare = (protein * 4) / kcal;                       // aim 20–30% of calories
  const protPart = Math.min(1, protShare / 0.2);
  const fibrePart = Math.min(1, (fibre / kcal) * 1000 / 14);    // 14 g per 1000 kcal
  const keys = Object.keys(MICRO_DEFAULTS);
  const share = kcal / (num(targets.kcal) || 2000);              // compare micros to this share of the day
  const microPart = keys.reduce((s, k) => s + Math.min(1, sum(rows, k) / (microTarget(targets, k) * Math.max(0.15, share))), 0) / keys.length;
  const penalty = Math.min(1, ((sugar * 4) / kcal) / 0.25 * 0.5 + ((satFat * 9) / kcal) / 0.15 * 0.5);
  return Math.round(protPart * 35 + fibrePart * 25 + microPart * 30 + (1 - Math.min(1, penalty)) * 10);
}
export function qualityWords(q) {
  if (q === null) return 'Log a meal to see it';
  if (q >= 80) return 'Nutrient-dense ✨';
  if (q >= 60) return 'Nicely balanced';
  if (q >= 40) return 'Room to add colour';
  return 'Add protein & veggies';
}

// ---------- logging helpers ----------
async function logEntry(food, grams, { meal = mealForHour(currentHour()), quantity, unit = 'serving' } = {}) {
  const entry = {
    date: today(), time: nowTime(), meal,
    ...(food.isRecipe ? { recipeId: food.id } : { foodId: food.id }),
    foodName: foodTitle(food), quantity: quantity ?? round(grams / (food.servingGrams || grams || 1), 2), quantityUnit: unit,
    servingName: unit === 'serving' ? (food.servingName || '') : '', servingGrams: unit === 'serving' ? food.servingGrams : null,
    grams: round(grams, 1), ...nutrientsFor(food, grams),
  };
  const saved = await add('foodLog', entry);
  document.dispatchEvent(new CustomEvent('foodchange'));
  return saved;
}

/** Copies yesterday's meals to today. */
export async function sameAsYesterday() {
  const rows = await listByDate('foodLog', yesterday());
  for (const r of rows) {
    const { id, createdAt, updatedAt, ...rest } = r;
    await add('foodLog', { ...rest, date: today(), time: rest.time > nowTime() ? nowTime() : rest.time });
  }
  document.dispatchEvent(new CustomEvent('foodchange'));
  return rows.length;
}

/** After a home-cooked recipe: "₹X saved vs eating out" with Sweep to Savings Jar. */
async function homeCookedCard(recipeName, servings = 1) {
  const s = await foodSettings();
  const paise = Math.round((s.eatOutPaise || 15000) * servings);
  const sheet = bottomSheet({ title: '🍳 Cooked at home!', module: 'money' });
  sheet.body.append(
    el('p', { text: `${recipeName} at home instead of eating out saves about ${formatMoney(paise)}.` }),
    el('p', { className: 'muted', text: 'Change the eating-out price in 🍱 Food → Goals.' }),
    button({
      label: `🏺 Sweep ${formatMoney(paise)} to Savings Jar`, variant: 'primary', block: true,
      onClick: async () => {
        const jars = await listAll('savingsJars').catch(() => []);
        let jar = jars.find((j) => /home|cook|food/i.test(j.name)) || jars[0];
        if (!jar) jar = await add('savingsJars', { name: 'Home-cooking jar', emoji: '🍳', targetPaise: 500000, savedPaise: 0 });
        await update('savingsJars', jar.id, { savedPaise: num(jar.savedPaise) + paise });
        sheet.close();
        confetti();
        cheer(`${await quip('moneyJar')} (+${formatMoney(paise)} → ${jar.name})`);
        bias('framing');
      },
    }),
    button({ label: 'Not now', variant: 'ghost', block: true, onClick: () => sheet.close() }),
  );
  sheet.open();
}

export async function logRecipe(recipe, servings = 1, meal) {
  const foods = await listAll('foods');
  const food = recipeAsFood(recipe, new Map(foods.map((f) => [f.id, f])));
  const grams = (food.servingGrams || 0) * servings;
  if (!grams) { toast({ message: 'This recipe has no ingredients yet.' }); return; }
  await logEntry(food, grams, { meal, quantity: servings });
  floatXp(10);
  cheer(await quip('food'));
  setTimeout(() => homeCookedCard(recipe.name, servings), 900);
}

// ---------- 🍽️ Today: hero, quick log, nudge ----------
export async function todayExtras(redraw) {
  const day = today();
  const [rows, { targets, bonus }, recipes] = await Promise.all([listByDate('foodLog', day), targetsFor(day), listAll('recipes')]);
  const kcal = Math.round(sum(rows, 'kcal'));
  const q = qualityScore(rows, targets);
  const kcalRing = progressRing({
    percent: targets.kcal ? (kcal / targets.kcal) * 100 : 0, size: 112, stroke: 10, label: `${kcal} of ${targets.kcal} kcal`,
    children: [el('strong', { className: 'food-hero__kcal', text: formatNumber(kcal) }), el('span', { className: 'muted', text: `of ${formatNumber(targets.kcal)} kcal` })],
  });
  const macro = (key, label, tone) => {
    const v = sum(rows, key);
    const t = num(targets[key]) || 1;
    return el('div', { className: 'macro' }, [
      el('div', { className: 'macro__head' }, [el('span', { text: label }), el('strong', { text: `${formatNumber(Math.round(v))} / ${formatNumber(t)} g` })]),
      el('div', { className: `macro__bar macro__bar--${tone}` }, [el('span', { style: `width:${Math.min(100, (v / t) * 100)}%` })]),
    ]);
  };
  const hero = el('section', { className: 'card food-hero' }, [
    el('div', { className: 'food-hero__row' }, [
      kcalRing,
      el('div', { className: 'food-hero__side' }, [
        el('p', { className: 'eyebrow', text: 'Calorie Quality Score' }),
        el('div', { className: 'food-hero__q' }, [el('strong', { text: q === null ? '—' : String(q) }), el('span', { className: 'muted', text: '/ 100' })]),
        statPill(qualityWords(q), { module: 'food' }),
        bonus ? el('p', { className: 'muted food-hero__bonus', text: `🏋️ Workout day: +${GYM_BONUS.kcal} kcal, +${GYM_BONUS.proteinG} g protein` }) : null,
      ]),
    ]),
    el('div', { className: 'macros' }, [macro('proteinG', '🥚 Protein', 'p'), macro('carbsG', '🍚 Carbs', 'c'), macro('fatG', '🧈 Fat', 'f'), macro('fibreG', '🥦 Fibre', 'fi')]),
  ]);
  hero.querySelector('.pring').classList.add('mod-food');

  // Quick log: Same as yesterday + saved recipes strip + portion chips
  let portion = 1;
  let meal = mealForHour(currentHour());
  const strip = recipes.length ? el('div', { className: 'pills pills--scroll' }, recipes.slice(0, 12).map((r) => el('button', {
    type: 'button', className: 'pill', onClick: async () => { await logRecipe(r, portion, meal); redraw(); },
  }, [`🍲 ${r.name}`]))) : el('p', { className: 'muted', text: 'Save a recipe in the Recipes tab and it shows here for 1-tap logging.' });
  const nudges = (await gaps(day, { only: 'food' })).slice(0, 1).map((g) => el('div', { className: 'nudge' }, [
    el('span', { className: 'nudge__emoji', 'aria-hidden': 'true', text: g.emoji }),
    el('span', { className: 'nudge__text' }, [el('strong', { text: `${g.title}: ` }), g.text]),
  ]));
  const quick = card({
    title: 'Quick log', module: 'food',
    children: [el('div', { className: 'stack' }, [
      pills({ label: 'Meal', value: meal, small: true, options: MEALS.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { meal = v; } }),
      pills({ label: 'Portion', value: 1, small: true, options: [0.5, 1, 1.5, 2].map((p) => ({ value: p, label: `${p}×` })), onChange: (v) => { portion = Number(v); } }),
      el('p', { className: 'eyebrow', text: 'Saved recipes · 1 tap' }), strip,
      el('div', { className: 'btn-row' }, [
        button({
          label: '🔁 Same as yesterday', variant: 'secondary',
          onClick: async () => { const n = await sameAsYesterday(); cheer(n ? `🍱 ${n} item${n === 1 ? '' : 's'} copied from yesterday` : 'Nothing was logged yesterday'); if (n) { floatXp(10 * n); bias('fogg'); } redraw(); },
        }),
        button({ label: '➕ Meal', variant: 'primary', onClick: () => composer() }),
      ]),
    ])],
  });
  return [hero, ...nudges, quick];
}

// ---------- 💊 Micros tab ----------
export async function microsExtras(redraw) {
  const day = today();
  const [rows, { targets, settings }] = await Promise.all([listByDate('foodLog', day), targetsFor(day)]);
  const supp = await suppTotals(day, settings);
  const keys = Object.keys(MICRO_DEFAULTS);
  const label = (k) => MICROS.find((m) => m.key === k)?.label || k;
  const bars = keys.map((k) => {
    const food = sum(rows, k);
    const pill = supp.micros[k] || 0;
    const t = microTarget(targets, k);
    const unit = (/\((mg|µg|g)\)$/.exec(label(k)) || [])[1] || 'mg';
    return el('div', { className: 'micro' }, [
      el('div', { className: 'macro__head' }, [el('span', { text: label(k).replace(/\s*\(.*\)$/, '') }), el('strong', { text: `${formatNumber(food + pill, 1)} / ${formatNumber(t, 1)} ${unit}` })]),
      el('div', { className: 'micro__bar', role: 'img', 'aria-label': `${formatNumber(food, 1)} from food, ${formatNumber(pill, 1)} from supplements` }, [
        el('span', { className: 'micro__food', style: `width:${Math.min(100, (food / t) * 100)}%` }),
        el('span', { className: 'micro__supp', style: `width:${Math.min(100 - Math.min(100, (food / t) * 100), (pill / t) * 100)}%` }),
      ]),
    ]);
  });
  // Your own micronutrients (from ➕ Add food → "＋ Add your own") join the same bars.
  for (const c of settings.customMicros || []) {
    const food = rows.reduce((s, e) => s + num((e.extraNutrients || {})[c.id]), 0);
    const t = num(targets[c.id]);
    bars.push(el('div', { className: 'micro' }, [
      el('div', { className: 'macro__head' }, [el('span', { text: `✨ ${c.name}` }), el('strong', { text: `${formatNumber(food, 1)}${t ? ` / ${formatNumber(t, 1)}` : ''} ${c.unit}` })]),
      el('div', { className: 'micro__bar' }, [el('span', { className: 'micro__food', style: `width:${t ? Math.min(100, (food / t) * 100) : (food ? 100 : 0)}%` })]),
    ]));
  }
  const gapsList = keys.map((k) => ({ k, pct: (sum(rows, k) + (supp.micros[k] || 0)) / microTarget(targets, k) }))
    .sort((a, b) => a.pct - b.pct).slice(0, 3);
  const taken = new Set(supp.doses.map((d) => d.suppId));
  const checklist = el('div', { className: 'stack' }, settings.supplements.map((s) => {
    const on = taken.has(s.id);
    return el('button', {
      type: 'button', className: `micro-win${on ? ' is-done' : ''}`, 'aria-pressed': String(on),
      onClick: async () => {
        if (on) {
          const dose = supp.doses.find((d) => d.suppId === s.id);
          if (dose) { const { remove } = await import('../core/storage.js'); await remove('suppDoses', dose.id); }
        } else {
          await add('suppDoses', { date: day, suppId: s.id, name: s.name, time: nowTime() });
          floatXp(10);
          cheer(`💊 ${s.name} ticked`);
        }
        redraw();
      },
    }, [el('span', { className: 'micro-win__tick', 'aria-hidden': 'true', text: on ? '✓' : '' }), el('span', { text: `${s.emoji} ${s.name}` })]);
  }));
  const nameBox = input({ label: 'Supplement name', placeholder: 'e.g. Magnesium glycinate' });
  const addSupp = drawer({
    summary: '+ Add a supplement',
    children: [nameBox, button({
      label: 'Add', variant: 'primary',
      onClick: async () => {
        const name = nameBox.input.value.trim();
        if (!name) { nameBox.setError('Type a name.'); return; }
        await saveSettings('food', { supplements: [...settings.supplements, { id: `s${Date.now()}`, emoji: '💊', name, micros: {} }] });
        redraw();
      },
    })],
  });
  return [
    card({
      title: 'Vitamins & minerals', module: 'food',
      children: [el('div', { className: 'stack' }, [
        el('div', { className: 'micro-key' }, [el('span', { className: 'micro-key__food', text: 'Whole food' }), el('span', { className: 'micro-key__supp', text: 'Supplement' })]),
        ...bars,
        el('p', { className: 'muted', text: 'Targets are everyday guides unless you set your own in Goals. Unknown values in a food count as 0 here.' }),
      ])],
    }),
    card({
      title: 'Biggest gaps today', module: 'food',
      children: [el('div', { className: 'stack' }, gapsList.map(({ k, pct }) => el('div', { className: 'nudge' }, [
        el('span', { className: 'nudge__emoji', text: '🎯' }),
        el('span', { className: 'nudge__text' }, [el('strong', { text: `${label(k).replace(/\s*\(.*\)$/, '')} · ${Math.round(pct * 100)}%` }), el('br'), `Try: ${SOURCES[k]}`]),
      ])))],
    }),
    card({ title: 'Supplements today', module: 'food', children: [el('div', { className: 'stack' }, [checklist, addSupp])] }),
  ];
}

// ---------- 🍲 Recipe combiner ----------
function combiner({ onSaved } = {}) {
  const box = el('div', { className: 'stack' });
  const picked = new Map(); // foodId -> servings
  let foods = [];
  const search = input({ label: 'Find foods to combine', type: 'search', placeholder: 'e.g. dal, rice, ghee' });
  const results = el('div', { className: 'pills' });
  const rowsBox = el('div', { className: 'stack' });
  const totals = el('div', { className: 'combo-totals' });
  const name = input({ label: 'Recipe name', placeholder: 'e.g. Dal chawal thali' });
  const servingGrams = (f) => num(f.servingGrams) || 100;

  function paintResults() {
    const q = search.input.value.trim().toLowerCase();
    const shown = (q ? foods.filter((f) => `${f.name} ${f.brand || ''}`.toLowerCase().includes(q)) : foods.filter((f) => f.favourite)).slice(0, 10);
    results.replaceChildren(...shown.map((f) => el('button', {
      type: 'button', className: 'pill', onClick: () => { picked.set(f.id, (picked.get(f.id) || 0) + 1); paint(); },
    }, [`+ ${f.name}`])));
    if (!shown.length) results.append(el('span', { className: 'muted', text: q ? 'No foods match.' : 'Type to search your food library.' }));
  }
  function paint() {
    const entries = [...picked].map(([id, servings]) => {
      const f = foods.find((x) => x.id === id);
      return f ? { f, servings, n: nutrientsFor(f, servingGrams(f) * servings) } : null;
    }).filter(Boolean);
    rowsBox.replaceChildren(...entries.map(({ f, servings }) => el('div', { className: 'combo-row' }, [
      el('span', { className: 'combo-row__name', text: `${f.name} · ${formatNumber(servingGrams(f) * servings)} g` }),
      stepper({
        value: servings, steps: [-0.5, 0.5], min: 0, max: 20, decimals: 1, unit: '×', label: `${f.name} servings`,
        onChange: (v) => { if (v <= 0) picked.delete(f.id); else picked.set(f.id, v); paint(); },
      }),
    ])));
    const rows = entries.map((e) => e.n);
    const t = (k) => rows.reduce((s, r) => s + num(r[k]), 0);
    const q = qualityScore(rows);
    totals.replaceChildren(
      ...(rows.length ? [
        el('strong', { text: `${formatNumber(Math.round(t('kcal')))} kcal` }),
        el('span', { text: `P ${formatNumber(t('proteinG'), 1)} g · C ${formatNumber(t('carbsG'), 1)} g · F ${formatNumber(t('fatG'), 1)} g · Fibre ${formatNumber(t('fibreG'), 1)} g` }),
        el('span', { className: 'muted', text: MICROS.filter((m) => t(m.key) > 0).map((m) => `${m.label.replace(/\s*\(.*\)$/, '')} ${formatNumber(t(m.key), 1)}`).join(' · ') || 'No vitamins/minerals known yet' }),
        statPill(`Quality ${q ?? '—'} · ${qualityWords(q)}`, { module: 'food' }),
      ] : [el('span', { className: 'muted', text: 'Add foods above to see the combined calories, macros and micros.' })]),
    );
  }
  search.input.addEventListener('input', paintResults);
  const save = button({
    label: '💾 Save recipe', variant: 'primary', block: true,
    onClick: async () => {
      const n = name.input.value.trim();
      if (!n) { name.setError('Give it a name.'); return; }
      if (!picked.size) { name.setError('Add at least one food.'); return; }
      const ingredients = [...picked].map(([foodId, servings]) => ({ foodId, grams: round(servingGrams(foods.find((f) => f.id === foodId)) * servings, 1) }));
      const recipe = await add('recipes', { name: n, servings: 1, ingredients });
      toast({ message: `Saved recipe ${n} 🍲`, actionLabel: 'Log it now', onAction: () => logRecipe(recipe, 1) });
      picked.clear();
      name.input.value = '';
      paint();
      document.dispatchEvent(new CustomEvent('foodchange'));
      onSaved?.(recipe);
    },
  });
  box.append(search, results, rowsBox, totals, name, save);
  listAll('foods').then((f) => { foods = f.sort((a, b) => a.name.localeCompare(b.name)); paintResults(); paint(); });
  return box;
}

export function recipesExtras() {
  return [card({ title: 'Recipe combiner', module: 'food', children: [combiner()] })];
}

// ---------- 📊 History ----------
export async function historyExtras() {
  const [all, { targets }] = await Promise.all([listAll('foodLog'), targetsFor()]);
  const days = dateRange(addDays(today(), -6), today());
  let mode = 'kcal';
  let picked = today();
  const chartSlot = el('div');
  const dayBox = el('div', { className: 'stack' });
  const byDay = (d) => all.filter((e) => e.date === d);
  function paint() {
    const vals = days.map((d) => (mode === 'kcal' ? Math.round(sum(byDay(d), 'kcal')) : qualityScore(byDay(d), targets) || 0));
    chartSlot.replaceChildren(barsChart({
      label: mode === 'kcal' ? 'Calories, last 7 days' : 'Quality score, last 7 days', goal: mode === 'kcal' ? num(targets.kcal) : 70,
      bars: days.map((d, i) => ({ key: d, label: formatDate(d, { weekday: true }).slice(0, 3), value: vals[i] })),
      format: (v) => formatNumber(v), selected: picked, onSelect: (b) => { picked = b.key; paintDay(); },
    }));
    paintDay();
  }
  function paintDay() {
    const rows = byDay(picked).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    dayBox.replaceChildren(
      el('p', { className: 'eyebrow', text: `${formatDate(picked, { weekday: true })} · ${formatNumber(Math.round(sum(rows, 'kcal')))} kcal · quality ${qualityScore(rows, targets) ?? '—'}` }),
      ...(rows.length ? rows.map((e) => el('div', { className: 'list-item' }, [
        el('div', { className: 'list-item__main' }, [
          el('div', { className: 'list-item__title', text: e.foodName }),
          el('div', { className: 'list-item__subtitle', text: `${MEALS.find(([m]) => m === e.meal)?.[1] || ''} · ${formatTime(e.time)} · ${isBlank(e.kcal) ? '? kcal' : `${formatNumber(Math.round(e.kcal))} kcal`}` }),
        ]),
        el('div', { className: 'list-item__actions' }, [button({
          label: 'Log today', variant: 'secondary',
          onClick: async () => {
            const { id, createdAt, updatedAt, ...rest } = e;
            await add('foodLog', { ...rest, date: today(), time: nowTime() });
            document.dispatchEvent(new CustomEvent('foodchange'));
            floatXp(10);
            cheer(await quip('food'));
          },
        })]),
      ])) : [el('p', { className: 'muted', text: 'Nothing logged that day.' })]),
    );
  }
  const toggle = pills({ label: 'Show', value: 'kcal', small: true, options: [{ value: 'kcal', label: '🔥 Calories' }, { value: 'q', label: '🌟 Quality' }], onChange: (v) => { mode = v; paint(); } });
  paint();
  return [card({ title: 'Last 7 days', module: 'food', children: [el('div', { className: 'stack' }, [toggle, chartSlot, el('p', { className: 'muted', text: 'Tap a day to see what you ate.' }), dayBox])] })];
}

// ---------- 🎯 Goals ----------
export async function presetFor(key) {
  const p = PRESETS[key] || PRESETS.balanced;
  const latest = (await listAll('weight').catch(() => [])).sort((a, b) => b.date.localeCompare(a.date))[0];
  const kg = num(latest?.weightKg);
  const kcal = kg ? Math.round((kg * p.kcalPerKg) / 50) * 50 : p.fallback;
  const proteinG = kg ? Math.round(kg * p.proteinPerKg) : Math.round(kcal * 0.2 / 4);
  const fatG = Math.round((kcal * 0.27) / 9);
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  return { kcal, proteinG, carbsG, fatG, fibreG: 30, kg };
}

/** Apply a preset to the Food targets (used by Goals and by ⚖️ Weight's Auto-Sync). */
export async function applyPreset(key) {
  const s = await foodSettings();
  const t = await presetFor(key);
  const { kg, ...macros } = t;
  await saveSettings('food', { targets: { ...(s.targets || {}), ...macros }, preset: key });
  return t;
}

export async function goalsExtras(redraw) {
  const s = await foodSettings();
  const previews = await Promise.all(Object.keys(PRESETS).map(async (k) => [k, await presetFor(k)]));
  const presetPills = el('div', { className: 'preset-grid' }, previews.map(([k, t]) => el('button', {
    type: 'button', className: `preset${s.preset === k ? ' is-on' : ''}`,
    onClick: async () => {
      await applyPreset(k);
      cheer(`${PRESETS[k].label} set: ${formatNumber(t.kcal)} kcal, ${t.proteinG} g protein`);
      bias('fogg');
      redraw();
    },
  }, [el('span', { className: 'preset__emoji', text: PRESETS[k].label.split(' ')[0] }), el('span', { text: PRESETS[k].label.split(' ').slice(1).join(' ') }), el('span', { className: 'preset__sub', text: `${formatNumber(t.kcal)} kcal · ${t.proteinG} g P` })])));
  const gymPill = el('span', { className: 'toggle-row__pill' });
  let gym = s.gymSync !== false;
  const paintGym = () => { gymPill.textContent = gym ? 'ON' : 'OFF'; gymPill.classList.toggle('is-on', gym); };
  paintGym();
  const eatOut = stepper({
    value: Math.round((s.eatOutPaise || 15000) / 100), steps: [-50, -10, 10, 50], min: 0, max: 5000, unit: '₹', label: 'Eating-out price per meal',
    onChange: (v) => saveSettings('food', { eatOutPaise: v * 100 }),
  });
  return [
    card({
      title: '1-tap presets', module: 'food',
      children: [el('div', { className: 'stack' }, [
        el('p', { className: 'muted', text: previews[0][1].kg ? `Worked out from your latest weight (${formatNumber(previews[0][1].kg, 1)} kg).` : 'Log a weight in ⚖️ Weight to tailor these to you.' }),
        presetPills,
      ])],
    }),
    card({
      title: 'Links', module: 'food',
      children: [el('div', { className: 'stack' }, [
        el('button', {
          type: 'button', className: 'toggle-row',
          onClick: async () => { gym = !gym; paintGym(); await saveSettings('food', { gymSync: gym }); },
        }, [el('span', { className: 'toggle-row__text' }, [
          el('span', { className: 'toggle-row__title', text: '🏋️ Auto-Sync with Gym log' }),
          el('span', { className: 'muted toggle-row__note', text: `Workout days add +${GYM_BONUS.kcal} kcal and +${GYM_BONUS.proteinG} g protein` }),
        ]), gymPill]),
        el('p', { className: 'field__label', text: '🍳 Eating out usually costs (per meal)' }), eatOut,
        el('p', { className: 'muted', text: 'Used for the "Cooked at home — sweep to Savings Jar" card.' }),
      ])],
    }),
  ];
}

// ---------- ➕ Meal composer (3 modes) ----------
export async function composer() {
  const sheet = bottomSheet({ title: '🍱 Add a meal', module: 'food' });
  const body = el('div', { className: 'stack' });
  const s = await foodSettings();
  let foods = (await listAll('foods')).sort((a, b) => (b.favourite ? 1 : 0) - (a.favourite ? 1 : 0) || a.name.localeCompare(b.name));
  const recipes = await listAll('recipes');

  function logMode() {
    let meal = mealForHour(currentHour());
    let portion = 1;
    const search = input({ label: 'Search foods & recipes', type: 'search', placeholder: 'e.g. poha, roti, dal' });
    const results = el('div', { className: 'stack' });
    const map = new Map(foods.map((f) => [f.id, f]));
    const all = [...recipes.map((r) => recipeAsFood(r, map)), ...foods];
    const paint = () => {
      const q = search.input.value.trim().toLowerCase();
      const shown = (q ? all.filter((f) => `${f.name} ${f.brand || ''}`.toLowerCase().includes(q)) : all.filter((f) => f.isRecipe || f.favourite)).slice(0, 12);
      results.replaceChildren(...(shown.length ? shown.map((f) => el('button', {
        type: 'button', className: 'pick-row',
        onClick: async (e) => {
          const grams = (num(f.servingGrams) || 100) * portion;
          if (f.isRecipe) { sheet.close(); await logRecipe(recipes.find((r) => r.id === f.id), portion, meal); return; }
          await logEntry(f, grams, { meal, quantity: portion });
          sheet.close();
          floatXp(10, e.currentTarget);
          cheer(await quip('food'));
        },
      }, [
        el('span', { className: 'pick-row__name', text: `${f.isRecipe ? '🍲 ' : f.favourite ? '⭐ ' : ''}${foodTitle(f)}` }),
        el('span', { className: 'muted', text: `${f.servingName || `${formatNumber(num(f.servingGrams) || 100)} g`}${isBlank(f.kcal) || !f.servingGrams ? '' : ` · ${formatNumber(Math.round((f.kcal * f.servingGrams) / 100))} kcal`}` }),
      ])) : [el('p', { className: 'muted', text: q ? 'Nothing matches. Try ➕ Add food.' : 'Type to search your foods. Favourites and recipes show here.' })]));
    };
    search.input.addEventListener('input', paint);
    paint();
    body.replaceChildren(
      pills({ label: 'Meal', value: meal, small: true, options: MEALS.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { meal = v; } }),
      pills({ label: 'Portion', value: 1, small: true, options: [0.5, 1, 1.5, 2].map((p) => ({ value: p, label: `${p}×` })), onChange: (v) => { portion = Number(v); } }),
      search, results,
      button({ label: '🔁 Same as yesterday', variant: 'secondary', block: true, onClick: async () => { const n = await sameAsYesterday(); sheet.close(); cheer(n ? `🍱 ${n} item${n === 1 ? '' : 's'} copied` : 'Nothing was logged yesterday'); } }),
    );
    setTimeout(() => search.input.focus(), 100);
  }
  function addFoodMode() {
    let extras = s.customMicros || [];
    const fields = foodFields({}, {
      extras, getExtras: () => extras,
      onNewExtra: async (c) => {
        const made = { id: crypto.randomUUID(), ...c };
        extras = [...extras, made];
        await saveSettings('food', { customMicros: extras });
        toast({ message: `Added ${made.name} (${made.unit}) — it now shows in Micros ✨` });
        return made;
      },
    });
    const form = el('form', { className: 'stack', novalidate: true }, [
      ...fields.elements,
      button({ label: '➕ Save food', variant: 'primary', type: 'submit', block: true }),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const food = fields.read(foods);
      if (!food) return;
      const saved = await add('foods', food);
      foods = [...foods, saved];
      document.dispatchEvent(new CustomEvent('foodchange'));
      toast({ message: `Added ${food.name} to your foods ✨`, actionLabel: 'Log 1 serving', onAction: () => logEntry(saved, num(saved.servingGrams) || 100, { quantity: 1 }) });
      sheet.close();
    });
    body.replaceChildren(el('p', { className: 'muted', text: 'Add any food with its serving, calories, macros and micros. "＋ Add your own" makes a new micronutrient (e.g. Selenium in µg).' }), form);
  }
  const modes = pills({
    label: 'Mode', value: 'log',
    options: [{ value: 'log', label: '🍽️ Log' }, { value: 'food', label: '➕ Add food' }, { value: 'recipe', label: '🍲 Recipe' }],
    onChange: (v) => {
      if (v === 'log') logMode();
      else if (v === 'food') addFoodMode();
      else body.replaceChildren(combiner({ onSaved: () => sheet.close() }));
      bias('disclosure');
    },
  });
  sheet.body.append(modes, body);
  logMode();
  sheet.open();
}
