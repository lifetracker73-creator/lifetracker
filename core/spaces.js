// 🧭 Spaces (RD-4): the Explore-style hub with all 13 spaces in 3 groups, a live search box,
// and a live status pill on every tile. Also the shared list of spaces used by the app shell
// (switcher, morphing ➕ button). Everything shown is worked out from saved data; nothing is stored.
import { el, modules, statPill } from './ui.js';
import { list, listByDate, listByDateRange, getSettings } from './storage.js';
import { today, monthStart, weekStart } from './dates.js';
import { formatMl, formatMoney } from './format.js';
import { TILE_STATS } from './home.js';
import * as skin from './skincare.js';
import { isLocked, neutral } from './lock.js';

export const GROUPS = [
  { key: 'core', label: 'Daily Core', emoji: '☀️', spaces: ['water', 'food', 'money', 'tasks', 'sleep'] },
  { key: 'body', label: 'Body & Care', emoji: '🌿', spaces: ['skincare', 'gym', 'weight', 'medical', 'period'] },
  { key: 'mind', label: 'Mind & Growth', emoji: '🌱', spaces: ['reading', 'findout', 'philosophy'] },
];
export const SPACE_KEYS = GROUPS.flatMap((g) => g.spaces);

// Words on the morphing ➕ button for each space (RD-3).
export const PLUS_LABEL = {
  home: '+ Log', water: '+ Drink', food: '+ Meal', money: '+ Spend', tasks: '+ Task', sleep: '+ Nap/Log',
  skincare: '+ Product', gym: '+ Set/Act', weight: '+ Weigh-in', medical: '+ Med/Log', period: '+ Period',
  reading: '+ Read', findout: '+ Curiosity', philosophy: '+ Thought',
};

// Extra words the search box understands, so "spend" finds Money and "pill" finds Medical log.
const SEARCH_WORDS = {
  water: 'drink hydration bottle glass', food: 'meal calories protein recipe micros eat', money: 'spend expense budget savings split iou rupee',
  tasks: 'todo to-do frog pomodoro', sleep: 'nap bed wake rest', skincare: 'skin routine product shelf spf',
  gym: 'workout exercise lift run activity', weight: 'bmi kg body', medical: 'doctor visit blood test pill medicine',
  period: 'cycle ovulation', reading: 'book pages quote', findout: 'experiment curiosity life weeks screen time',
  philosophy: 'thought tenet reflection',
};

const sum = (rows, field) => rows.reduce((s, e) => s + (Number(e[field]) || 0), 0);

// A short live status for each space's pill ('' = nothing to show yet).
const STATUS = {
  async water(day) {
    const [rows, s] = await Promise.all([listByDate('water', day), getSettings('water', { dailyGoalMl: 2500 })]);
    const goal = s.dailyGoalMl > 0 ? s.dailyGoalMl : 2500;
    return `${formatMl(sum(rows, 'amountMl'))} / ${formatMl(goal)}`;
  },
  async money(day) {
    const [rows, cats] = await Promise.all([listByDateRange('expenses', monthStart(day), day), list('categories')]);
    const budget = sum(cats, 'monthlyBudgetPaise');
    const spent = sum(rows, 'amountPaise');
    if (budget > 0) return `${formatMoney(Math.max(0, Math.round((budget - spent) / 100) * 100))} left`;
    return `${formatMoney(sum(rows.filter((e) => e.date === day), 'amountPaise'))} today`;
  },
  async tasks(day) {
    const all = await list('tasks');
    const todays = all.filter((t) => t.dueDate === day || (t.done && (t.doneAt || t.updatedAt || '').slice(0, 10) === day));
    if (!todays.length) {
      const open = all.filter((t) => !t.done).length;
      return open ? `${open} to do` : '';
    }
    return `${todays.filter((t) => t.done).length}/${todays.length} done`;
  },
  async skincare(day) {
    const data = await skin.loadDay(day);
    const due = Object.keys(skin.SLOTS).filter((s) => data[s].items.length);
    if (!due.length) return TILE_STATS.skincare(day);
    return `${due.filter((s) => data[s].routine).length}/${due.length} routines`;
  },
  async gym(day) {
    const n = (await listByDateRange('gymSessions', weekStart(day), day)).length;
    return `${n} this week`;
  },
  async philosophy() {
    const rows = await list('thoughts').catch(() => []);
    return rows.length ? `${rows.length} thought${rows.length === 1 ? '' : 's'}` : 'A thought a day';
  },
};

/** Live status text for a space's pill. */
export async function spaceStatus(key, day = today()) {
  if (isLocked(key)) return '🔒 Locked'; // PRIV-3
  try {
    const fn = STATUS[key] || TILE_STATS[key];
    const text = fn ? (await fn(day)) || '' : '';
    return key === 'period' ? neutral(text) : text; // PRIV-4
  } catch (err) {
    console.error(err);
    return '';
  }
}

/** A big pastel space tile with its live pill. */
export function spaceTile(key, { small = false } = {}) {
  const pill = statPill(' ', { module: key });
  pill.classList.add('space-tile__pill');
  pill.hidden = true;
  const tile = el('a', { className: `space-tile mod-${key}${small ? ' space-tile--small' : ''}`, href: `#/${key}`, 'data-key': key }, [
    el('div', { className: 'space-tile__top' }, [
      el('span', { className: 'space-tile__emoji', 'aria-hidden': 'true', text: modules[key].emoji }),
      small ? null : pill,
    ]),
    el('span', { className: 'space-tile__name', text: modules[key].label }),
    small ? null : el('span', { className: 'space-tile__hint', text: 'Tap to enter →' }),
  ]);
  if (!small) {
    spaceStatus(key).then((text) => {
      if (!text) return;
      pill.textContent = text;
      pill.title = text;
      pill.hidden = false;
    });
  }
  return tile;
}

export function render(root) {
  const search = el('input', {
    className: 'input space-search', type: 'search', placeholder: '🔍 Jump to Skincare, Gym, Period…',
    'aria-label': 'Search spaces', autocomplete: 'off',
  });
  const groups = GROUPS.map((g) => {
    const tiles = g.spaces.map((k) => spaceTile(k));
    const box = el('section', { className: 'space-group' }, [
      el('h3', { className: 'eyebrow', text: `${g.emoji} ${g.label}` }),
      el('div', { className: 'space-grid' }, tiles),
    ]);
    box.tiles = tiles;
    return box;
  });
  const none = el('p', { className: 'muted space-none', hidden: true, text: 'No space matches that. Try "water" or "money".' });
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    let shown = 0;
    for (const g of groups) {
      let inGroup = 0;
      for (const t of g.tiles) {
        const key = t.dataset.key;
        const hay = `${modules[key].label} ${key} ${SEARCH_WORDS[key] || ''}`.toLowerCase();
        const match = !q || hay.includes(q);
        t.hidden = !match;
        if (match) inGroup += 1;
      }
      g.hidden = !inGroup;
      shown += inGroup;
    }
    none.hidden = shown > 0;
  });
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const first = root.querySelector('.space-tile:not([hidden])');
    if (first) location.hash = first.getAttribute('href');
  });
  root.append(
    el('div', { className: 'page-hero' }, [
      el('h2', { className: 'page-hero__title', text: `All ${SPACE_KEYS.length} Spaces` }),
      el('p', { className: 'muted', text: 'Each space is made for 3-second logging.' }),
    ]),
    search,
    none,
    ...groups,
  );
}
