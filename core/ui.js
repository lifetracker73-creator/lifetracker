// Lifetracker shared UI pieces (CORE-1, cute pastel style).
// Every module builds its screens from these so the app looks the same everywhere.
// Each function returns a DOM element. Text is always set safely as text, never as HTML.

import { buddy, screenModule } from './buddy.js';

// Small inline SVG icons (no icon libraries). Our own constant strings only.
export const icons = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  circle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke-width="2"/><path d="M8 12.5l3 3 5-6"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4M12 13v5M9.5 15.5h5"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
  starFilled: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10v9.5h4.5v-5h4v5h4.5V10"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="12" width="4" height="8" rx="1.5"/><rect x="10" y="7" width="4" height="13" rx="1.5"/><rect x="16" y="3.5" width="4" height="16.5" rx="1.5"/></svg>',
  inbox:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13l3-8h12l3 8v6H3v-6z"/><path d="M3 13h5l1 3h6l1-3h5"/></svg>',
};

// Each module's emoji and name. Its pastel colour is the CSS class "mod-<key>" in styles.css.
export const modules = {
  water: { emoji: '💧', label: 'Water' },
  sleep: { emoji: '😴', label: 'Sleep' },
  weight: { emoji: '⚖️', label: 'Weight' },
  food: { emoji: '🍱', label: 'Food' },
  money: { emoji: '💸', label: 'Money' },
  tasks: { emoji: '✅', label: 'Tasks' },
  reading: { emoji: '📚', label: 'Reading' },
  medical: { emoji: '🩺', label: 'Medical log' },
  gym: { emoji: '🏋️', label: 'Gym log' },
  findout: { emoji: '⏳', label: 'Find Out' },
  skincare: { emoji: '🧴', label: 'Skincare' },
  period: { emoji: '🌸', label: 'Period tracker' },
  philosophy: { emoji: '⚫', label: 'Philosophy' }, // RD-2: now a space of its own (was a More tile)
};

/**
 * Round pastel bubble with a module's emoji. badge('water')
 */
export function badge(moduleKey) {
  const mod = modules[moduleKey];
  return el('span', { className: `badge mod-${moduleKey}`, 'aria-hidden': 'true', text: mod ? mod.emoji : '' });
}

let idCounter = 0;
function nextId(prefix) {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

/**
 * Create an element. `children` may be elements, strings (added as text), or null (skipped).
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'className') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  append(node, children);
  return node;
}

function append(node, children) {
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

function iconSpan(name, className) {
  const span = el('span', { className });
  span.innerHTML = icons[name] || '';
  return span;
}

/**
 * Card: a rounded box with an optional title.
 * Give `module` (e.g. 'water') to add that module's emoji to the title and use its pastel colour.
 * card({ title: 'Today', module: 'water', children: [...] })
 */
export function card({ title, module, children = [], className = '' } = {}) {
  const classes = ['card'];
  if (module) classes.push(`mod-${module}`);
  if (className) classes.push(className);
  return el('section', { className: classes.join(' ') }, [
    title
      ? el('h2', { className: 'card__title' }, [module ? badge(module) : null, el('span', { text: title })])
      : null,
    el('div', { className: 'card__body' }, children),
  ]);
}

/**
 * Button. variant: 'primary' | 'secondary' | 'ghost' | 'danger'.
 * button({ label: 'Add', icon: 'plus', variant: 'primary', onClick })
 * For an icon-only button, leave `label` empty and give `ariaLabel`.
 */
export function button({
  label = '',
  variant = 'primary',
  icon,
  onClick,
  type = 'button',
  block = false,
  disabled = false,
  ariaLabel,
} = {}) {
  const classes = ['btn', `btn--${variant}`];
  if (block) classes.push('btn--block');
  if (icon && !label) classes.push('btn--icon');
  const btn = el('button', {
    type,
    className: classes.join(' '),
    disabled,
    'aria-label': ariaLabel || (label ? null : icon),
    onClick,
  });
  if (icon) btn.append(iconSpan(icon, 'btn__icon'));
  if (label) btn.append(el('span', { text: label }));
  return btn;
}

/**
 * Input with a label. type: 'text' | 'number' | 'date' | 'time' | 'textarea' | 'select'.
 * For 'select', pass options: [{ value, label }].
 * Returns the wrapper; the actual field is at wrapper.input.
 */
export function input({
  label,
  name,
  type = 'text',
  value = '',
  placeholder,
  hint,
  required = false,
  min,
  max,
  step,
  inputmode,
  options = [],
  onInput,
} = {}) {
  const id = nextId('field');
  let field;
  if (type === 'textarea') {
    field = el('textarea', { id, name, className: 'input', placeholder, required });
    field.value = value;
  } else if (type === 'select') {
    field = el(
      'select',
      { id, name, className: 'input', required },
      options.map((opt) => el('option', { value: opt.value, text: opt.label })),
    );
    field.value = value;
  } else {
    field = el('input', {
      id, name, type, className: 'input', placeholder, required, min, max, step, inputmode,
    });
    field.value = value;
  }
  if (onInput) field.addEventListener('input', onInput);

  const errorEl = el('div', { className: 'field__error', id: `${id}-error`, hidden: true });
  const wrapper = el('div', { className: 'field' }, [
    label ? el('label', { className: 'field__label', for: id, text: label }) : null,
    field,
    hint ? el('div', { className: 'field__hint', text: hint }) : null,
    errorEl,
  ]);
  wrapper.input = field;
  wrapper.setError = (message) => {
    if (message) {
      errorEl.textContent = message;
      errorEl.hidden = false;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', errorEl.id);
    } else {
      errorEl.textContent = '';
      errorEl.hidden = true;
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  };
  return wrapper;
}

/**
 * List of rows. items: array of elements made with listItem().
 */
export function list(items = []) {
  return el('ul', { className: 'list' }, items);
}

/**
 * One list row: title, optional subtitle, optional meta (right side), optional action buttons.
 * listItem({ title: '250 ml', subtitle: '08:30', meta: 'Water', onClick, actions: [button(...)] })
 */
export function listItem({ title, subtitle, meta, onClick, actions = [] } = {}) {
  const row = el('li', { className: onClick ? 'list-item list-item--clickable' : 'list-item' }, [
    el('div', { className: 'list-item__main' }, [
      el('div', { className: 'list-item__title', text: title }),
      subtitle ? el('div', { className: 'list-item__subtitle', text: subtitle }) : null,
    ]),
    meta ? el('div', { className: 'list-item__meta', text: meta }) : null,
    actions.length ? el('div', { className: 'list-item__actions' }, actions) : null,
  ]);
  if (onClick) {
    row.tabIndex = 0;
    row.setAttribute('role', 'button');
    row.addEventListener('click', (e) => {
      if (e.target.closest('.list-item__actions')) return;
      onClick(e);
    });
    row.addEventListener('keydown', (e) => {
      if (e.target !== row) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick(e);
      }
    });
  }
  return row;
}

/**
 * Short message floating above the bottom menu bar, with an optional button (e.g. Undo).
 * It hides itself after `duration` ms, when the button is tapped, or when the screen changes.
 * Only one shows at a time. toast({ message: 'Deleted 250 ml', actionLabel: 'Undo', onAction })
 */
let currentToast = null;
export function toast({ message, actionLabel, onAction, duration = 5000 } = {}) {
  currentToast?.close();
  let timer = null;
  const box = el('div', { className: 'toast', role: 'status' }, [
    el('span', { className: 'toast__text', text: message }),
    actionLabel
      ? button({
        label: actionLabel,
        variant: 'ghost',
        onClick: () => { close(); onAction?.(); },
      })
      : null,
  ]);
  function close() {
    clearTimeout(timer);
    window.removeEventListener('hashchange', close);
    box.remove();
    if (currentToast === handle) currentToast = null;
  }
  const handle = { close };
  currentToast = handle;
  document.body.append(box);
  timer = setTimeout(close, duration);
  window.addEventListener('hashchange', close);
  return handle;
}

/**
 * Empty state: shown when a list has nothing in it yet.
 * emptyState({ title: 'No entries yet', text: 'Add your first one.', action: button(...) })
 * Shows the 🍄 buddy (REFINE-2) in the outfit of the module on screen (REFINE-3): hungry in Food,
 * thirsty in Water. Pass `emoji` (e.g. '💧') to add it in a little bubble beside the buddy.
 */
const EMPTY_FACES = { food: 'hungry', water: 'thirsty' };
export function emptyState({ emoji, title, text, action } = {}) {
  const outfit = screenModule();
  return el('div', { className: 'empty' }, [
    el('span', { className: 'empty__buddy', 'aria-hidden': 'true' }, [
      buddy({ size: 80, outfit, face: EMPTY_FACES[outfit] || 'calm' }),
      emoji ? el('span', { className: 'empty__buddy-emoji', text: emoji }) : null,
    ]),
    title ? el('p', { className: 'empty__title', text: title }) : null,
    text ? el('p', { className: 'empty__text', text }) : null,
    action || null,
  ]);
}

/**
 * Progress bar: a soft rounded bar in the module's pastel colour (WTR-2).
 * progressBar({ value: 1250, max: 2500, label: 'Water today' })
 * The fill stops at full when value is over max. Returns the element with `.set(value, max)` to update it.
 */
export function progressBar({ value = 0, max = 100, label = '' } = {}) {
  const fill = el('div', { className: 'progress__fill' });
  const bar = el('div', {
    className: 'progress',
    role: 'progressbar',
    'aria-label': label || undefined,
    'aria-valuemin': 0,
  }, [fill]);
  bar.set = (v, m) => {
    const safeMax = m > 0 ? m : 1;
    const percent = Math.min(100, Math.max(0, (v / safeMax) * 100));
    fill.style.width = `${percent}%`;
    bar.setAttribute('aria-valuemax', String(safeMax));
    bar.setAttribute('aria-valuenow', String(Math.min(v, safeMax)));
    bar.classList.toggle('progress--full', v >= safeMax);
  };
  bar.set(value, max);
  return bar;
}

// ───────────── REDESIGN (RD-1): shared pieces for the cozy 13-space look ─────────────

/**
 * Sub-tab pills at the top of a space: subTabs({ tabs: [{ key, label }], active, onChange }).
 * bar.setActive(key) changes the highlighted pill.
 */
export function subTabs({ tabs = [], active, onChange, label = 'Sections' } = {}) {
  const bar = el('div', { className: 'subtabs', role: 'tablist', 'aria-label': label });
  const buttons = tabs.map((t) => el('button', {
    type: 'button', role: 'tab', className: 'subtab', 'data-key': t.key,
    onClick: () => { bar.setActive(t.key); onChange?.(t.key); },
  }, [t.label]));
  bar.append(...buttons);
  bar.setActive = (key) => {
    for (const b of buttons) {
      const on = b.dataset.key === key;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    }
  };
  bar.setActive(active ?? tabs[0]?.key);
  return bar;
}

/**
 * Pill toggles instead of a dropdown: pills({ options: [{ value, label }], value, onChange, multi }).
 * One choice (default) or many (multi: true, value is a list). group.value reads the choice.
 */
export function pills({ options = [], value, onChange, multi = false, label, small = false } = {}) {
  let current = multi ? [...(value || [])].map(String) : value;
  const group = el('div', {
    className: `pills${small ? ' pills--small' : ''}`, role: 'group', 'aria-label': label,
  });
  const paint = () => {
    for (const b of group.children) {
      const on = multi ? current.includes(b.dataset.value) : b.dataset.value === String(current);
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  };
  for (const opt of options) {
    group.append(el('button', {
      type: 'button', className: 'pill', 'data-value': String(opt.value), title: opt.title,
      onClick: () => {
        const v = String(opt.value);
        if (multi) current = current.includes(v) ? current.filter((x) => x !== v) : [...current, v];
        else current = opt.value;
        paint();
        onChange?.(multi ? [...current] : current);
      },
    }, [opt.label]));
  }
  Object.defineProperty(group, 'value', {
    get: () => (multi ? [...current] : current),
    set: (v) => { current = multi ? [...(v || [])].map(String) : v; paint(); },
  });
  paint();
  return group;
}

/**
 * Number with − / + buttons (no typing needed): stepper({ value, steps: [-0.5, -0.1, 0.1, 0.5], min, max, decimals, unit }).
 * The number in the middle can still be typed in. box.value reads it.
 */
export function stepper({ value = 0, steps = [-1, 1], min = -Infinity, max = Infinity, decimals = 0, unit = '', label, onChange } = {}) {
  const round = (n) => Number(Number(n).toFixed(decimals));
  let current = round(value);
  const field = el('input', {
    className: 'stepper__input', type: 'number', inputmode: decimals ? 'decimal' : 'numeric',
    step: decimals ? String(10 ** -decimals) : '1', 'aria-label': label,
  });
  const set = (n, fire = true) => {
    if (n === '' || !Number.isFinite(Number(n))) { field.value = String(current); return; }
    current = round(Math.min(max, Math.max(min, Number(n))));
    field.value = String(current);
    if (fire) onChange?.(current);
  };
  field.addEventListener('change', () => set(field.value));
  const btn = (d) => el('button', {
    type: 'button', className: 'stepper__btn', 'aria-label': `${d > 0 ? 'Add' : 'Take away'} ${Math.abs(d)}`,
    onClick: () => set(current + d),
  }, [`${d > 0 ? '+' : '−'}${Math.abs(d)}`]);
  const minus = steps.filter((d) => d < 0).sort((a, b) => a - b).map(btn);
  const plus = steps.filter((d) => d > 0).sort((a, b) => a - b).map(btn);
  const box = el('div', { className: 'stepper' }, [
    ...minus,
    el('label', { className: 'stepper__mid' }, [field, unit ? el('span', { className: 'stepper__unit', text: unit }) : null]),
    ...plus,
  ]);
  Object.defineProperty(box, 'value', { get: () => current, set: (v) => set(v, false) });
  set(current, false);
  return box;
}

/** Soft slider with its value shown: slider({ min, max, step, value, label, format, onInput }). */
export function slider({ min = 0, max = 100, step = 1, value = 0, label = '', format = (v) => String(v), onInput } = {}) {
  const out = el('output', { className: 'slider__value' });
  const range = el('input', { type: 'range', className: 'slider__range', min, max, step, 'aria-label': label || 'Amount' });
  range.value = String(value);
  const paint = () => {
    out.textContent = format(Number(range.value));
    const pct = ((Number(range.value) - min) / ((max - min) || 1)) * 100;
    range.style.setProperty('--fill', `${pct}%`);
  };
  range.addEventListener('input', () => { paint(); onInput?.(Number(range.value)); });
  const box = el('div', { className: 'slider' }, [
    el('div', { className: 'slider__head' }, [label ? el('span', { className: 'slider__label', text: label }) : el('span'), out]),
    range,
  ]);
  Object.defineProperty(box, 'value', {
    get: () => Number(range.value),
    set: (v) => { range.value = String(v); paint(); },
  });
  paint();
  return box;
}

/** Collapsed "Optional details ▾" drawer so forms never look scary. */
export function drawer({ summary = 'Optional details', children = [], open = false } = {}) {
  return el('details', { className: 'drawer', open }, [
    el('summary', { className: 'drawer__summary' }, [
      el('span', { text: summary }), el('span', { className: 'drawer__chev', 'aria-hidden': 'true', text: '▾' }),
    ]),
    el('div', { className: 'drawer__body' }, children),
  ]);
}

/**
 * Bottom sheet that slides up: const s = bottomSheet({ title, module }); s.body.append(...); s.open().
 * Closes with ✕, a tap outside, Back/Escape or a screen change, and removes itself when closed.
 */
export function bottomSheet({ title = '', module, onClose, className = '' } = {}) {
  const dialog = el('dialog', { className: `sheet sheet--cozy${module ? ` mod-${module}` : ''} ${className}`.trim() });
  const body = el('div', { className: 'sheet__body' });
  const heading = el('h2', { className: 'sheet__title', text: title });
  dialog.append(
    el('div', { className: 'sheet__grab', 'aria-hidden': 'true' }),
    el('div', { className: 'sheet__head' }, [
      heading,
      button({ icon: 'close', variant: 'ghost', ariaLabel: 'Close', onClick: () => dialog.close() }),
    ]),
    body,
  );
  const closeOnRoute = () => { if (dialog.open) dialog.close(); };
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    window.removeEventListener('hashchange', closeOnRoute);
    dialog.remove();
    onClose?.();
  });
  return {
    el: dialog,
    body,
    setTitle: (t) => { heading.textContent = t; },
    open() {
      document.body.append(dialog);
      dialog.showModal();
      window.addEventListener('hashchange', closeOnRoute);
      return this;
    },
    close() { if (dialog.open) dialog.close(); },
  };
}

/** Round progress ring (SVG) in the space's strong colour. ring.set(percent) updates it. */
export function progressRing({ percent = 0, size = 64, stroke = 7, children = [], label } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'pring__svg');
  const mk = (cls) => {
    const k = document.createElementNS(ns, 'circle');
    k.setAttribute('cx', size / 2); k.setAttribute('cy', size / 2); k.setAttribute('r', r);
    k.setAttribute('stroke-width', stroke); k.setAttribute('fill', 'none'); k.setAttribute('class', cls);
    return k;
  };
  const fill = mk('pring__fill');
  fill.setAttribute('stroke-dasharray', String(c));
  fill.setAttribute('transform', `rotate(-90 ${size / 2} ${size / 2})`);
  svg.append(mk('pring__track'), fill);
  const box = el('div', {
    className: 'pring', role: label ? 'img' : null, 'aria-label': label, style: `width:${size}px;height:${size}px`,
  }, [svg, el('div', { className: 'pring__centre' }, children)]);
  box.set = (p) => {
    const v = Math.max(0, Math.min(100, Number(p) || 0));
    fill.setAttribute('stroke-dashoffset', String(c * (1 - v / 100)));
    box.classList.toggle('pring--full', v >= 100);
  };
  box.set(percent);
  return box;
}

/** Small rounded status pill, e.g. "1.2 L / 2.5 L". */
export function statPill(text, { module } = {}) {
  return el('span', { className: `stat-pill${module ? ` mod-${module}` : ''}`, text });
}

/** A big friendly number with a small label under it (hero metrics). */
export function metric({ value, label, sub } = {}) {
  return el('div', { className: 'metric' }, [
    el('div', { className: 'metric__value', text: value }),
    el('div', { className: 'metric__label', text: label }),
    sub ? el('div', { className: 'metric__sub', text: sub }) : null,
  ]);
}

/**
 * Tappable bar chart (7 days, 6 months…) drawn with plain boxes, no library needed.
 * bars: [{ key, label, value, segments: [{ value, tone: 'main'|'alt'|'soft' }], badge }]
 * goal: draws a dashed goal line. format(v) shows the value. onSelect(bar) runs on tap.
 * The tapped bar stays highlighted; chart.select(key) highlights one from code.
 */
export function barsChart({ bars = [], goal = null, format = (v) => String(v), onSelect, selected, height = 150, label = 'Chart' } = {}) {
  const values = bars.map((b) => (b.segments ? b.segments.reduce((s, x) => s + (Number(x.value) || 0), 0) : Number(b.value) || 0));
  const top = Math.max(1, goal || 0, ...values) * 1.08;
  const wrap = el('div', { className: 'bars', role: 'group', 'aria-label': label, style: `--bars-h:${height}px` });
  const area = el('div', { className: 'bars__area' });
  if (goal) area.append(el('div', { className: 'bars__goal', style: `bottom:${(goal / top) * 100}%`, 'aria-hidden': 'true' }));
  const cols = bars.map((b, i) => {
    const total = values[i];
    const segs = (b.segments || [{ value: total, tone: 'main' }]).map((s) => el('span', {
      className: `bars__seg bars__seg--${s.tone || 'main'}`, style: `height:${((Number(s.value) || 0) / top) * 100}%`,
    }));
    const col = el('button', {
      type: 'button', className: `bars__col${b.badge ? ' bars__col--badge' : ''}`, 'data-key': b.key ?? String(i),
      'aria-label': `${b.label}: ${format(total)}`,
      onClick: () => { chart.select(b.key ?? String(i)); onSelect?.(b); },
    }, [
      el('span', { className: 'bars__value', text: total ? format(total) : (b.badge || '') }),
      el('span', { className: 'bars__stack' }, segs),
      el('span', { className: 'bars__label', text: b.label }),
    ]);
    return col;
  });
  area.append(...cols);
  wrap.append(area);
  const chart = wrap;
  chart.select = (key) => {
    for (const c of cols) c.classList.toggle('is-selected', c.dataset.key === String(key));
  };
  if (selected !== undefined) chart.select(selected);
  return chart;
}

/** Long-press (or right-click) on an element: onLongPress(event). Normal taps still work. */
export function onLongPress(node, onLongPress, { delay = 480 } = {}) {
  let timer = null;
  let fired = false;
  let start = null;
  const cancel = () => { clearTimeout(timer); timer = null; };
  node.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    fired = false;
    start = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => { fired = true; navigator.vibrate?.(12); onLongPress(e); }, delay);
  });
  node.addEventListener('pointermove', (e) => {
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) node.addEventListener(ev, cancel);
  node.addEventListener('contextmenu', (e) => { e.preventDefault(); cancel(); fired = true; onLongPress(e); });
  // A long press must not also count as a tap.
  node.addEventListener('click', (e) => { if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; } }, true);
}
