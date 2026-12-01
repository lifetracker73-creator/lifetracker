// 🧴 Skincare redesign (SKN-R1, SKN-R2): new pieces around the Skincare engine in index.js.
// ➕ Product composer: 1-tap starters (Cleanser, Vit C Serum, Moisturizer, SPF 50), pill toggles for step / when /
//   days, price (₹) and lasts (days), and a folded "Optional: opened date & PAO" drawer. A product with a price is
//   logged in 💸 Money (Self-Care) as a purchase.
// Shelf: each product with PAO status, price, lasts, ₹ per day, work-minutes per day (from Money → Reality's hourly
//   wage), inline price / days editing and 🔄 Refill (logs a new purchase, resets the opened date). Daily cost feeds
//   ⚡ Reality automatically.
// Insights: calm, data-first cards from 💧 water, 🍱 food, 🏋️ gym, 😴 sleep and your AM / PM consistency.
// Photos: a 3-column progress grid. Photos stay on this phone only (never synced, never in Excel or backups).
import { el, button, card, pills, bottomSheet, input, drawer, toast, statPill, metric } from '../core/ui.js';
import { add, update, list as listAll, listByDate, saveFile, listFiles, getFile, removeFiles } from '../core/storage.js';
import { today, formatDate, isoToKolkata } from '../core/dates.js';
import { formatMoney, parseMoney, formatNumber } from '../core/format.js';
import { quip, cheer, floatXp, bias } from '../core/fx.js';
import { quickExpense } from '../core/moneylink.js';
import { dayFacts } from '../core/synergy.js';
import * as fo from '../core/findout.js';
import { expiryAlert, expiryDate, routineStats, ratingInfo } from '../core/skincare.js';

const STEPS = [['cleanser', '🫧 Cleanser'], ['toner', '💦 Toner'], ['serum', '💧 Serum'], ['moisturiser', '🧴 Moisturiser'], ['sunscreen', '☀️ Sunscreen'], ['mask', '🎭 Mask'], ['other', '✨ Other']];
const WHEN = [['am', '☀️ AM'], ['pm', '🌙 PM'], ['both', '☀️🌙 Both']];
const DAYS = [['mon', 'M'], ['tue', 'T'], ['wed', 'W'], ['thu', 'T'], ['fri', 'F'], ['sat', 'S'], ['sun', 'S']];
const STARTERS = [
  { emoji: '🫧', name: 'Cleanser', step: 'cleanser', when: 'both', lastsDays: 90 },
  { emoji: '🍊', name: 'Vit C Serum', step: 'serum', when: 'am', lastsDays: 60 },
  { emoji: '🧴', name: 'Moisturizer', step: 'moisturiser', when: 'both', lastsDays: 75 },
  { emoji: '☀️', name: 'SPF 50', step: 'sunscreen', when: 'am', lastsDays: 45 },
];
const changed = () => document.dispatchEvent(new CustomEvent('skinchange'));
const num = (v) => Number(v) || 0;

/** ₹ per day (paise) of a product, or 0. */
export const dailyCost = (p) => (num(p.pricePaise) > 0 && num(p.lastsDays) > 0 ? num(p.pricePaise) / num(p.lastsDays) : 0);

async function logPurchase(p, word = 'Bought') {
  if (!(num(p.pricePaise) > 0)) return;
  await quickExpense({ amountPaise: p.pricePaise, kind: 'selfcare', note: `🧴 ${p.name}`, linkedSource: { type: 'skincare', id: p.id } });
  cheer(`💸 ${word} ${p.name}: ${formatMoney(p.pricePaise)} added to Money`);
}

// ---------- ➕ Product composer ----------
export async function composer() {
  const sheet = bottomSheet({ title: '🧴 Add a product', module: 'skincare' });
  const name = input({ label: 'Product name', placeholder: 'e.g. Test Serum' });
  let step = 'cleanser';
  let when = 'both';
  let days = DAYS.map(([k]) => k);
  const stepPills = pills({ label: 'Step', small: true, value: step, options: STEPS.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { step = v; } });
  const whenPills = pills({ label: 'When', small: true, value: when, options: WHEN.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { when = v; } });
  const dayPills = pills({ label: 'Days', multi: true, small: true, value: days, options: DAYS.map(([v, l]) => ({ value: v, label: l, title: v })), onChange: (v) => { days = v; } });
  const price = input({ label: 'Price (₹)', type: 'number', inputmode: 'decimal', placeholder: 'e.g. 599' });
  const lasts = input({ label: 'Lasts (days)', type: 'number', inputmode: 'numeric', placeholder: 'e.g. 60' });
  const opened = input({ label: 'Opened on', type: 'date', value: today(), max: today() });
  const pao = input({ label: 'PAO (months after opening)', type: 'number', inputmode: 'numeric', placeholder: 'e.g. 12 for 12M' });
  const starters = el('div', { className: 'preset-grid' }, STARTERS.map((s) => el('button', {
    type: 'button', className: 'preset',
    onClick: () => { name.input.value = s.name; step = s.step; stepPills.value = s.step; when = s.when; whenPills.value = s.when; lasts.input.value = String(s.lastsDays); bias('fogg'); },
  }, [el('span', { className: 'preset__emoji', text: s.emoji }), el('span', { text: s.name })])));
  sheet.body.append(
    el('p', { className: 'eyebrow', text: 'Starters · 1 tap' }), starters,
    name,
    el('p', { className: 'field__label', text: 'Step' }), stepPills,
    el('p', { className: 'field__label', text: 'When' }), whenPills,
    el('p', { className: 'field__label', text: 'Days' }), dayPills,
    el('div', { className: 'field-grid' }, [price, lasts]),
    drawer({ summary: 'Optional: opened date & PAO (e.g. 12M)', children: [opened, pao] }),
    button({
      label: '💾 Add to shelf', variant: 'primary', block: true,
      onClick: async () => {
        const n = name.input.value.trim();
        if (!n) { name.setError('Give it a name.'); return; }
        if (!days.length) { toast({ message: 'Pick at least one day.' }); return; }
        const p = await add('skinProducts', {
          name: n.slice(0, 60), step, when, days, active: true, startedDate: today(), note: '',
          openedDate: opened.input.value || null, shelfMonths: Number(pao.input.value) || null,
          pricePaise: parseMoney(price.input.value) || null, lastsDays: Number(lasts.input.value) || null,
        });
        sheet.close();
        floatXp(10);
        await logPurchase(p, 'Added');
        if (!p.pricePaise) cheer(await quip('skincare'));
        changed();
      },
    }),
  );
  sheet.open();
}

// ---------- 🧴 Shelf ----------
export async function shelfExtras(redraw) {
  const [products, profile] = await Promise.all([listAll('skinProducts'), fo.loadProfile()]);
  const hourly = fo.hourlyPaise(profile);
  const active = products.filter((p) => p.active !== false);
  const total = active.reduce((s, p) => s + dailyCost(p), 0);
  const shelf = active.length ? el('div', { className: 'shelf' }, active.map((p) => {
    const alert = expiryAlert(p, today());
    const per = dailyCost(p);
    const price = input({ label: 'Price ₹', type: 'number', inputmode: 'decimal', value: p.pricePaise ? String(p.pricePaise / 100) : '' });
    const lasts = input({ label: 'Lasts (days)', type: 'number', inputmode: 'numeric', value: p.lastsDays ? String(p.lastsDays) : '' });
    const saveEdit = async () => {
      await update('skinProducts', p.id, { pricePaise: parseMoney(price.input.value) || null, lastsDays: Number(lasts.input.value) || null });
      changed();
      redraw();
    };
    price.input.addEventListener('change', saveEdit);
    lasts.input.addEventListener('change', saveEdit);
    return el('article', { className: 'shelf-item' }, [
      el('div', { className: 'shelf-item__head' }, [
        el('strong', { text: p.name }),
        el('span', { className: 'muted', text: `${STEPS.find(([v]) => v === p.step)?.[1] || ''} · ${WHEN.find(([v]) => v === p.when)?.[1] || ''}` }),
      ]),
      el('div', { className: 'pills pills--small' }, [
        alert ? statPill(`${alert.emoji} ${alert.when}`) : p.openedDate && p.shelfMonths ? statPill(`✅ PAO ${p.shelfMonths}M · good until ${formatDate(expiryDate(p))}`) : p.openedDate ? statPill(`Opened ${formatDate(p.openedDate)}`) : statPill('Not opened yet'),
        per ? statPill(`${formatMoney(Math.round(per))}/day`, { module: 'skincare' }) : null,
        per && hourly ? statPill(`⏳ ${formatNumber((per / hourly) * 60, 1)} work-min/day`) : null,
      ]),
      drawer({ summary: p.pricePaise ? `${formatMoney(p.pricePaise)} · lasts ${p.lastsDays || '?'} days` : 'Add price & how long it lasts', children: [el('div', { className: 'field-grid' }, [price, lasts])] }),
      button({
        label: '🔄 Refill', variant: 'secondary',
        onClick: async () => {
          await update('skinProducts', p.id, { openedDate: today() });
          if (p.pricePaise) await logPurchase(p, 'Refilled'); else cheer(`🔄 ${p.name} refilled — opened date reset`);
          floatXp(10);
          changed();
          redraw();
        },
      }),
    ]);
  })) : el('p', { className: 'muted', text: 'Your shelf is empty. Tap ➕ Product (or a starter) to add your first one.' });
  return [
    el('section', { className: 'card shelf-hero' }, [
      el('div', { className: 'metric-row' }, [
        metric({ value: String(active.length), label: 'On the shelf' }),
        metric({ value: total ? `${formatMoney(Math.round(total))}` : '—', label: 'Per day' }),
        metric({ value: total && hourly ? `${formatNumber((total / hourly) * 60, 1)} min` : '—', label: 'Work / day' }),
      ]),
      el('p', { className: 'muted', text: hourly ? 'Daily cost also shows in 💸 Money → Tools → ⚡ Reality.' : 'Add your salary in 💸 Money → Tools → ⚡ Reality to see work-minutes.' }),
      button({ label: '➕ Product', variant: 'primary', block: true, onClick: () => composer() }),
    ]),
    card({ title: 'Shelf', module: 'skincare', children: [shelf] }),
  ];
}

// ---------- 📊 Insights (calm, data-first) ----------
export async function insightsExtras() {
  const day = today();
  const [f, stats, checks, foodRows] = await Promise.all([dayFacts(day), routineStats(day), listAll('skinChecks'), listByDate('foodLog', day)]);
  const vitC = foodRows.reduce((s, e) => s + num(e.vitCMg), 0);
  const fibre = foodRows.reduce((s, e) => s + num(e.fibreG), 0);
  const omega = (await listByDate('suppDoses', day).catch(() => [])).some((d) => /omega/i.test(d.name || d.suppId || ''));
  const row = (emoji, title, value, text) => el('div', { className: 'calm-row' }, [
    el('span', { className: 'calm-row__emoji', 'aria-hidden': 'true', text: emoji }),
    el('div', { className: 'calm-row__text' }, [el('span', { className: 'calm-row__title', text: title }), el('span', { className: 'muted', text })]),
    el('strong', { className: 'calm-row__value', text: value }),
  ]);
  const pct = Math.round((f.waterMl / (f.waterGoal || 1)) * 100);
  const recent = [...checks].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  return [
    card({
      title: 'Today, quietly', module: 'skincare',
      children: [el('div', { className: 'stack' }, [
        row('💧', 'Water', `${pct}%`, pct >= 80 ? 'Hydration supports the skin barrier.' : 'A little more water may help skin feel less tight.'),
        row('🍱', 'Food', foodRows.length ? `Vit C ${formatNumber(vitC)} mg` : '—', foodRows.length ? `Fibre ${formatNumber(fibre, 1)} g · Omega-3 ${omega ? 'taken' : 'not logged'}` : 'Nothing logged yet today.'),
        row('🏋️', 'Gym & sweat', f.worked ? 'Workout' : 'Rest day', f.worked ? 'Worked out today: a gentle cleanse after sweating.' : 'No workout logged today.'),
        row('😴', 'Sleep', f.sleepMin === null ? '—' : `${formatNumber(f.sleepMin / 60, 1)} h`, f.sleepMin === null ? 'Last night not logged.' : f.sleepMin >= f.sleepTarget ? 'Enough sleep for overnight repair.' : `Under your ${f.sleepTarget / 60} h goal.`),
        row('🧴', 'Routine consistency', stats?.percent != null ? `${stats.percent}%` : '—', stats?.started ? `🔥 ${stats.streak}-day streak · ${stats.done} of ${stats.due} routines in 30 days` : 'Tick AM / PM routines on Today to see this.'),
      ])],
    }),
    card({
      title: 'Recent skin checks', module: 'skincare',
      children: [recent.length ? el('div', { className: 'stack' }, recent.map((c) => el('div', { className: 'calm-row' }, [
        el('span', { className: 'calm-row__emoji', text: ratingInfo(c.rating)?.emoji || '🪞' }),
        el('div', { className: 'calm-row__text' }, [el('span', { className: 'calm-row__title', text: formatDate(c.date) }), el('span', { className: 'muted', text: [...(c.tags || []), c.note].filter(Boolean).join(' · ') || ratingInfo(c.rating)?.word || '' })]),
      ]))) : el('p', { className: 'muted', text: 'Rate your skin on Today and it shows here.' })],
    }),
  ];
}

// ---------- 📸 Photos (phone only) ----------
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
}

export async function photosExtras(redraw) {
  const rows = (await listFiles()).filter((f) => f.skinPhoto).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const picker = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  picker.addEventListener('change', async () => {
    for (const file of picker.files) {
      try {
        const blob = await shrink(file);
        await saveFile({ name: `skin-${today()}.jpg`, type: 'image/jpeg', data: await blob.arrayBuffer(), skinPhoto: true });
      } catch (err) { console.error(err); toast({ message: 'That photo couldn\'t be added.' }); }
    }
    floatXp(10);
    cheer('📸 Saved on this phone only');
    redraw();
  });
  const grid = el('div', { className: 'photo-grid' });
  for (const r of rows) {
    const tile = el('button', { type: 'button', className: 'photo-tile', 'aria-label': `Photo from ${formatDate(isoToKolkata(r.createdAt).slice(0, 10))}` }, [el('span', { className: 'photo-tile__date', text: formatDate(isoToKolkata(r.createdAt).slice(0, 10)).split(' ').slice(0, 2).join(' ') })]);
    getFile(r.id).then((f) => { if (f) { const url = URL.createObjectURL(new Blob([f.data], { type: f.type })); tile.style.backgroundImage = `url("${url}")`; tile.dataset.url = url; } });
    tile.addEventListener('click', () => {
      const sheet = bottomSheet({ title: `📸 ${formatDate(isoToKolkata(r.createdAt).slice(0, 10))}`, module: 'skincare' });
      sheet.body.append(
        el('img', { className: 'attach-view', src: tile.dataset.url || '', alt: 'Skin progress photo' }),
        button({ label: '🗑️ Delete photo', variant: 'danger', block: true, onClick: async () => { if (window.confirm('Delete this photo? It can\'t be brought back.')) { await removeFiles([r.id]); sheet.close(); redraw(); } } }),
      );
      sheet.open();
    });
    grid.append(tile);
  }
  return [
    card({
      title: 'Progress photos', module: 'skincare',
      children: [el('div', { className: 'stack' }, [
        el('p', { className: 'muted', text: '🔒 Photos stay on this phone only: never sent to Google, never in Excel or backups. If you clear the app or change phones, they are gone.' }),
        button({ label: '📸 Add photo', variant: 'primary', block: true, onClick: () => picker.click() }), picker,
        rows.length ? grid : el('p', { className: 'muted', text: 'No photos yet. Same light, same angle each week works best.' }),
      ])],
    }),
  ];
}

