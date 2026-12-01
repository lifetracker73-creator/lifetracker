// 📊 Insights (RD-11): the cross-space synergy hub.
// A live Readiness / Synergy score from the 4 pillars (Food, Water, Gym, Sleep), gap cards with
// 1-tap fixes, a 7-day score chart, which spaces you logged this week, and the live links between
// spaces (Medical ↔ Money, Skincare ↔ Money & Reality, Gym → Food & Water, Weight → Food).
import { el, card, button, progressRing, barsChart, modules } from './ui.js';
import { list, listByDateRange, getSettings, saveSettings } from './storage.js';
import { today, addDays, formatDate, monthStart } from './dates.js';
import { formatMoney } from './format.js';
import { readiness, gaps, weekScores, scoreWords, GYM_BONUS } from './synergy.js';
import { logDays } from './xp.js';
import { cheer, bias } from './fx.js';
import { SPACE_KEYS } from './spaces.js';
import { isLocked } from './lock.js';

const PILLARS = [
  ['food', '🍱', 'Food'], ['water', '💧', 'Water'], ['gym', '🏋️', 'Move'], ['sleep', '😴', 'Sleep'],
];

async function scoreCard() {
  const { total, pillars } = await readiness();
  const ring = progressRing({
    percent: total, size: 132, stroke: 12, label: `Readiness ${total} of 100`,
    children: [el('span', { className: 'score__num', text: String(total) }), el('span', { className: 'muted score__of', text: '/ 100' })],
  });
  ring.classList.add('mod-home');
  return el('section', { className: 'card score-card' }, [
    el('p', { className: 'eyebrow', text: 'Daily Readiness · Synergy Score' }),
    el('div', { className: 'score-card__row' }, [
      ring,
      el('div', { className: 'score-card__pillars' }, PILLARS.map(([key, emoji, label]) => el('div', { className: `pillar mod-${key}` }, [
        el('div', { className: 'pillar__head' }, [el('span', { text: `${emoji} ${label}` }), el('strong', { text: `${pillars[key]}/25` })]),
        el('div', { className: 'pillar__bar' }, [el('span', { style: `width:${(pillars[key] / 25) * 100}%` })]),
      ]))),
    ]),
    el('p', { className: 'score-card__words', text: `${scoreWords(total)} — the 4 pillars work best together.` }),
  ]);
}

async function gapCards(redraw) {
  const list = await gaps();
  if (!list.length) {
    return card({
      title: '🔗 Cross-space gaps',
      children: [el('p', { className: 'muted', text: 'No gaps right now. Food, water, movement and sleep are getting along nicely. 🌿' })],
    });
  }
  return card({
    title: '🔗 Cross-space gaps',
    children: [el('div', { className: 'stack' }, list.map((g) => el('div', { className: 'gap' }, [
      el('span', { className: 'gap__emoji', 'aria-hidden': 'true', text: g.emoji }),
      el('div', { className: 'gap__text' }, [
        el('strong', { text: g.title }),
        el('span', { className: 'gap__spaces', text: g.spaces.map((k) => modules[k]?.emoji).join(' × ') }),
        el('p', { className: 'muted', text: g.text }),
      ]),
      g.fix ? button({
        label: g.fix.label, variant: 'primary',
        onClick: async () => {
          await g.fix.run();
          bias('fogg');
          if (!g.fix.label.includes('Log a') && !g.fix.label.includes('nap')) cheer(`✅ Fixed: ${g.title}`);
          redraw();
        },
      }) : (g.link ? el('a', { className: 'btn btn--secondary', href: g.link, text: 'Open' }) : null),
    ])))],
  });
}

async function weekCard() {
  const scores = await weekScores();
  const detail = el('p', { className: 'muted chart-detail' });
  const show = (s) => {
    detail.textContent = `${formatDate(s.day, { weekday: true })}: ${s.total}/100 · 🍱 ${s.pillars.food} · 💧 ${s.pillars.water} · 🏋️ ${s.pillars.gym} · 😴 ${s.pillars.sleep}`;
  };
  const chart = barsChart({
    label: 'Synergy score, last 7 days',
    bars: scores.map((s) => ({
      key: s.day, label: formatDate(s.day).split(' ')[0],
      segments: [
        { value: s.pillars.food, tone: 'food' }, { value: s.pillars.water, tone: 'water' },
        { value: s.pillars.gym, tone: 'gym' }, { value: s.pillars.sleep, tone: 'sleep' },
      ],
      day: s.day, s,
    })),
    goal: 75, format: (v) => String(Math.round(v)), selected: today(), onSelect: (b) => show(b.s),
  });
  show(scores[scores.length - 1]);
  return card({ title: '📈 7-day synergy', children: [chart, detail, el('p', { className: 'muted', text: 'Each bar stacks food, water, movement and sleep. Dashed line: 75, a well-balanced day.' })] });
}

async function spacesWeekCard() {
  const from = addDays(today(), -6);
  const per = await Promise.all(SPACE_KEYS.filter((key) => !isLocked(key)).map(async (key) => { // PRIV-3: locked spaces hidden
    const store = {
      water: 'water', food: 'foodLog', money: 'expenses', sleep: 'sleep', skincare: 'skinRoutines', gym: 'gymSessions',
      weight: 'weight', medical: 'visits', period: 'periodDays', reading: 'checkins', findout: 'findoutScreen', tasks: null, philosophy: 'thoughts',
    }[key];
    if (!store) {
      const done = (await list('tasks')).filter((t) => t.done && t.doneAt && String(t.doneAt).slice(0, 10) >= from);
      return [key, new Set(done.map((t) => String(t.doneAt).slice(0, 10))).size];
    }
    const rows = await listByDateRange(store, from, today()).catch(() => []);
    return [key, new Set(rows.map((r) => r.date || r.startDate)).size];
  }));
  return card({
    title: '🗓️ Spaces this week',
    children: [el('div', { className: 'week-spaces' }, per.map(([key, n]) => el('a', { className: `week-space mod-${key}`, href: `#/${key}` }, [
      el('span', { 'aria-hidden': 'true', text: modules[key].emoji }),
      el('span', { className: 'week-space__name', text: modules[key].label }),
      el('span', { className: 'week-space__dots', 'aria-label': `${n} of 7 days` }, Array.from({ length: 7 }, (_, i) => el('i', { className: i < n ? 'on' : '' }))),
    ])))],
  });
}

async function linksCard(redraw) {
  const food = await getSettings('food', { gymSync: true });
  const day = today();
  const [linked, skin] = await Promise.all([
    listByDateRange('expenses', monthStart(day), day).then((rows) => rows.filter((e) => e.linkedSource)),
    list('skinProducts').then((rows) => rows.filter((p) => p.active !== false && p.pricePaise > 0 && p.lastsDays > 0)),
  ]);
  const medical = linked.filter((e) => e.linkedSource.type === 'medical').reduce((s, e) => s + e.amountPaise, 0);
  const skinBuys = linked.filter((e) => e.linkedSource.type === 'skincare').reduce((s, e) => s + e.amountPaise, 0);
  const skinDaily = skin.reduce((s, p) => s + p.pricePaise / p.lastsDays, 0);
  const row = (emoji, title, text, action) => el('div', { className: 'link-row' }, [
    el('span', { className: 'link-row__emoji', 'aria-hidden': 'true', text: emoji }),
    el('div', { className: 'link-row__text' }, [el('strong', { text: title }), el('span', { className: 'muted', text })]),
    action || null,
  ]);
  const gymToggle = button({
    label: food.gymSync !== false ? 'On' : 'Off', variant: food.gymSync !== false ? 'primary' : 'secondary',
    ariaLabel: 'Gym to Food auto-sync',
    onClick: async () => { await saveSettings('food', { gymSync: food.gymSync === false }); redraw(); },
  });
  return card({
    title: '🧩 Live links between spaces',
    children: [el('div', { className: 'stack' }, [
      row('🏋️→🍱', 'Gym → Food auto-sync', `Workout days add +${GYM_BONUS.kcal} kcal and +${GYM_BONUS.proteinG} g protein to your targets.`, gymToggle),
      row('🏋️→💧', 'Gym → Water boost', `Workout days add +${GYM_BONUS.waterMl} ml to your water goal automatically.`),
      row('🩺→💸', 'Medical → Money', medical ? `${formatMoney(medical)} of visits added to Money this month.` : 'Visits with an amount appear in Money → Health & Gym.'),
      row('🧴→💸', 'Skincare → Money & Reality', skinBuys || skinDaily
        ? `${skinBuys ? `${formatMoney(skinBuys)} bought this month · ` : ''}${formatMoney(Math.round(skinDaily))}/day in Reality.`
        : 'Products with a price and "lasts" feed Money and your daily cost in Reality.'),
      row('⚖️→🍱', 'Weight → Food', 'Weight → Target can set your Food preset (Lean Cut, Balanced, Muscle).'),
    ])],
  });
}

export async function render(root) {
  const box = el('div', { className: 'stack' });
  const draw = async () => {
    const parts = await Promise.all([scoreCard(), gapCards(draw), weekCard(), spacesWeekCard(), linksCard(draw)]);
    box.replaceChildren(...parts);
  };
  root.append(
    el('div', { className: 'page-hero' }, [
      el('h2', { className: 'page-hero__title', text: 'Insights' }),
      el('p', { className: 'muted', text: 'How your spaces help each other today.' }),
    ]),
    box,
  );
  await draw();
  const days = await logDays();
  if (!days.size) {
    box.prepend(el('p', { className: 'muted', text: 'Log a little in any space and your insights will grow here. 🌱' }));
  }
}
