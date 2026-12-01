// 🔮 Day Aura and 🧾 Life Receipt (RD-9).
// The Day Aura is a softly moving canvas of glowing pastel blobs: each space you logged today adds
// its colour, and more logs make it brighter. The Life Receipt slides out of a little thermal printer
// with today's timestamped logs, Aura points, a persona stamp and a barcode; "Copy" puts a short summary on the
// clipboard. Everything is worked out from today's saved data; nothing is stored.
import { el, button, modules } from './ui.js';
import { list, listByDate, getSettings } from './storage.js';
import { today, formatDate, formatTime, isoToKolkata, sleepMinutes, formatDuration } from './dates.js';
import { formatMl, formatMoney, formatNumber } from './format.js';
import { xpInfo, streakInfo } from './xp.js';
import { quip, getHumor, cheer, bias } from './fx.js';
import { DRINKS } from './synergy.js';
import { isLocked, neutral } from './lock.js';

const timeOf = (e) => e.time || (e.createdAt ? isoToKolkata(e.createdAt).slice(11, 16) : '');

/** Today's logs across spaces, oldest first: [{ key, time, text }]. */
export async function todayLog(day = today()) {
  const rows = [];
  // PRIV-3 / PRIV-4: locked spaces stay off the receipt; the Period tracker uses neutral words in discreet mode.
  const push = (key, e, text) => { if (!isLocked(key)) rows.push({ key, time: timeOf(e), text: key === 'period' ? neutral(text) : text }); };
  const safe = (p) => p.catch(() => []);
  const [water, food, money, incomes, sleep, naps, gym, weight, visits, skinR, skinC, checkins, quotes, thoughts, tasks, doses, periodDays] = await Promise.all([
    safe(listByDate('water', day)), safe(listByDate('foodLog', day)), safe(listByDate('expenses', day)), safe(listByDate('incomes', day)),
    safe(listByDate('sleep', day)), safe(listByDate('naps', day)), safe(listByDate('gymSessions', day)), safe(listByDate('weight', day)),
    safe(listByDate('visits', day)), safe(listByDate('skinRoutines', day)), safe(listByDate('skinChecks', day)), safe(listByDate('checkins', day)),
    safe(listByDate('quotes', day)), safe(listByDate('thoughts', day)), safe(list('tasks')), safe(listByDate('medDoses', day)), safe(listByDate('periodDays', day)),
  ]);
  for (const e of water) push('water', e, `${DRINKS[e.drink]?.emoji || '💧'} ${formatMl(e.amountMl)} ${DRINKS[e.drink]?.label.toLowerCase() || 'water'}`);
  for (const e of food) push('food', e, `🍱 ${e.foodName || 'Food'}${e.kcal ? ` · ${formatNumber(Math.round(e.kcal))} kcal` : ''}`);
  for (const e of money) push('money', e, `💸 ${formatMoney(e.amountPaise)}${e.note ? ` · ${e.note}` : ''}`);
  for (const e of incomes) push('money', e, `💰 +${formatMoney(e.amountPaise)} income`);
  for (const e of sleep) push('sleep', { time: e.wakeTime?.split(' ')[1] }, `😴 ${formatDuration(sleepMinutes(e.bedTime, e.wakeTime))} sleep`);
  for (const e of naps) push('sleep', { time: e.start }, `⚡ ${e.minutes} min nap`);
  for (const e of gym) push('gym', e, `🏋️ Workout${e.durationMin ? ` · ${e.durationMin} min` : ''}`);
  for (const e of weight) push('weight', e, `⚖️ ${formatNumber(e.weightKg, 1)} kg`);
  for (const e of visits) push('medical', e, '🩺 Medical visit');
  for (const e of skinR) push('skincare', e, `🧴 ${e.slot === 'pm' ? 'PM' : 'AM'} routine`);
  for (const e of skinC) push('skincare', e, '🪞 Skin check');
  for (const e of checkins) push('reading', e, `📚 Read to page ${e.currentPage}`);
  for (const e of quotes) push('reading', e, '📝 Saved a quote');
  for (const e of thoughts) push('philosophy', e, e.kind === 'tenet' ? '⚫ New tenet' : '⚫ Reflection');
  for (const e of doses) push('medical', e, '💊 Medicine taken');
  for (const e of periodDays) push('period', e, '🌸 Day logged');
  for (const t of tasks) {
    const dt = t.done && t.doneAt ? (String(t.doneAt).includes('T') ? isoToKolkata(t.doneAt) : String(t.doneAt)) : '';
    if (dt.slice(0, 10) === day) push('tasks', { time: dt.slice(11, 16) }, `✅ ${t.title}`);
  }
  return rows.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}

// ---------- persona stamp ----------
async function persona(keys, count) {
  const calm = (await getHumor()).mode === 'calm';
  const has = (k) => keys.has(k);
  const pick = (witty, soft) => (calm ? soft : witty);
  if (!count) return pick('THE QUIET PILOT EPISODE 🎬', 'A GENTLE BLANK PAGE 🌱');
  if (keys.size >= 6) return pick('THE LESLIE KNOPE OF LOGGING 📒', 'THE WHOLE-HEARTED DAY 🌈');
  if (has('water') && has('gym')) return pick('THE HYDRATED TITAN ⚡', 'STRONG AND STEADY 💪');
  if (has('skincare') && has('water')) return pick('THE MONICA GELLER OF GLOW ✨', 'SOFT GLOW, CALM MIND ✨');
  if (has('sleep') && keys.size <= 2) return pick('ASSISTANT (TO THE) TRACKER 🌙', 'RESTED AND KIND 🌙');
  if (has('money')) return pick('THE OSCAR OF ACCOUNTING 💸', 'MINDFUL WITH MONEY 🍃');
  if (has('food')) return pick('JOEY’S FAVOURITE CUSTOMER 🍱', 'NOURISHED AND CALM 🍱');
  if (has('reading') || has('philosophy')) return pick('THE RORY GILMORE READER 📚', 'A THOUGHTFUL DAY 📚');
  return pick('COOL COOL COOL CONTRIBUTOR 😎', 'ONE KIND STEP 🌿');
}

// ---------- 🔮 Day Aura ----------
function cssColor(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#c9b8ff';
}

/** The animated aura canvas. Each key in `keys` adds a glowing blob in that space's colour. */
function auraCanvas(keys, intensity) {
  const canvas = el('canvas', { className: 'aura__canvas', 'aria-hidden': 'true' });
  const colours = (keys.length ? keys : ['home', 'sleep', 'water']).map((k) => cssColor(`--ink-${k}`));
  const blobs = colours.map((c, i) => ({
    c, x: 0.2 + ((i * 0.37) % 0.7), y: 0.25 + ((i * 0.53) % 0.55), r: 0.35 + (i % 3) * 0.08,
    sx: 0.00035 + (i % 4) * 0.00012, sy: 0.00028 + (i % 3) * 0.0001, p: i * 1.7,
  }));
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let frame = 0;
  const draw = (t) => {
    if (!canvas.isConnected && frame) return;
    const w = canvas.clientWidth || 320;
    const h = canvas.clientHeight || 170;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#1b1730';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of blobs) {
      const x = (b.x + Math.sin(t * b.sx + b.p) * 0.18) * w;
      const y = (b.y + Math.cos(t * b.sy + b.p) * 0.2) * h;
      const r = b.r * Math.max(w, h) * (0.75 + intensity * 0.35);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `${b.c}${Math.round(150 + intensity * 90).toString(16).padStart(2, '0')}`);
      g.addColorStop(1, `${b.c}00`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    frame += 1;
    if (!still) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  return canvas;
}

/** The Day Aura card for Home. */
export async function auraCard() {
  const rows = await todayLog();
  const keys = [...new Set(rows.map((r) => r.key))];
  const stamp = await persona(new Set(keys), rows.length);
  const intensity = Math.min(1, rows.length / 10);
  const note = await auraNote();
  return el('section', { className: 'aura', 'aria-label': `Day Aura: ${keys.length} spaces logged today` }, [
    auraCanvas(keys, intensity),
    el('div', { className: 'aura__over' }, [
      el('span', { className: 'aura__tag', text: '🔮 Live Day Aura' }),
      el('h2', { className: 'aura__title', text: stamp }),
      el('p', { className: 'aura__sub', text: keys.length ? `${keys.map((k) => modules[k]?.emoji).join(' ')} · ${rows.length} log${rows.length === 1 ? '' : 's'} today` : 'Your aura colours change as you log' }),
      el('div', { className: 'aura__actions' }, [
        button({ label: '🧾 Print Receipt', variant: 'secondary', onClick: () => openReceipt() }),
        button({ label: '✍️ Write', variant: 'secondary', onClick: () => writeAuraNote() }),
        button({ label: '⬇️ Image', variant: 'secondary', ariaLabel: 'Save the Day Aura as an image', onClick: () => saveAuraImage(keys, stamp, rows.length) }),
      ]),
      note ? el('p', { className: 'aura__note', text: `“${note}”` }) : null,
    ]),
  ]);
}

// ---------- 🧾 Life Receipt ----------
function barcode(seed) {
  const bars = el('div', { className: 'receipt__barcode', 'aria-hidden': 'true' });
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  for (let i = 0; i < 46; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    bars.append(el('i', { style: `width:${1 + (h % 3)}px;margin-right:${1 + ((h >> 3) % 2)}px` }));
  }
  return bars;
}

export async function openReceipt() {
  const day = today();
  const [rows, xp, st, profile] = await Promise.all([todayLog(day), xpInfo(day), streakInfo(day), getSettings('profile', { name: '' })]);
  const keys = new Set(rows.map((r) => r.key));
  const stamp = await persona(keys, rows.length);
  const footer = await quip('receiptFooter');
  const note = await auraNote();
  const now = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
  const line = (l, r, cls = '') => el('div', { className: `receipt__line ${cls}` }, [el('span', { text: l }), el('span', { text: r })]);
  const body = el('div', { className: 'receipt__body' }, [
    el('p', { className: 'receipt__brand', text: 'LIFETRACKER' }),
    el('p', { className: 'receipt__small', text: `${formatDate(day, { weekday: true }).toUpperCase()} · ${now}` }),
    el('p', { className: 'receipt__small', text: `CUSTOMER: ${(profile.name || 'YOU').toUpperCase()}` }),
    el('hr'),
    ...(rows.length ? rows.map((r) => line(`${r.time ? formatTime(r.time) : '--:--'}  ${r.text}`, '+10')) : [el('p', { className: 'receipt__small', text: 'NO ITEMS YET. A GLASS OF WATER IS A GREAT FIRST ORDER.' })]),
    el('hr'),
    line('SPACES LOGGED', `${keys.size}/13`, 'receipt__line--bold'),
    line('AURA POINTS TODAY', `+${xp.todayXp}`, 'receipt__line--bold'),
    line('LEVEL', `${xp.level}`),
    line('STREAK', `🔥 ${st.streak} · 🛡️ ${st.shields}`),
    el('div', { className: 'receipt__stamp', text: stamp }),
    el('p', { className: 'receipt__footer', text: footer }),
    barcode(`${day}${rows.length}${xp.xp}`),
    el('p', { className: 'receipt__small', text: 'THANK YOU,' }),
    ...(note ? [el('p', { className: 'receipt__note', text: note.toUpperCase() })] : []), // 1 Dec 2026: your own words, printed here
    el('p', { className: 'receipt__small', text: 'COME AGAIN TOMORROW' }),
  ]);
  const summary = [
    `🧾 My Lifetracker day · ${formatDate(day)}`,
    `${stamp}`,
    `${keys.size} spaces · +${xp.todayXp} AP · 🔥 ${st.streak}-day streak`,
    ...rows.slice(0, 12).map((r) => `${r.time ? formatTime(r.time) : ''} ${r.text}`.trim()),
  ].join('\n');
  const dlg = el('dialog', { className: 'receipt', 'aria-label': 'Life Receipt' }, [
    el('div', { className: 'receipt__slot', 'aria-hidden': 'true' }, [el('i')]),
    el('div', { className: 'receipt__clip' }, [el('div', { className: 'receipt__paper' }, [body])]),
    el('div', { className: 'receipt__actions' }, [
      button({
        label: '📋 Copy story card', variant: 'primary',
        onClick: async () => {
          try {
            if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text: summary });
            else { await navigator.clipboard.writeText(summary); cheer('📋 Copied. Paste it anywhere you like.'); }
          } catch (err) {
            if (err?.name !== 'AbortError') cheer('Couldn’t copy on this phone. Try a screenshot instead 📸');
          }
        },
      }),
      button({ label: 'Done', variant: 'secondary', onClick: () => dlg.close() }),
    ]),
  ]);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  window.addEventListener('hashchange', () => { if (dlg.open) dlg.close(); }, { once: true });
  document.body.append(dlg);
  dlg.showModal();
  bias('peakEnd');
}

// ---------- ✍️ Your words on the Day Aura and ⬇️ the aura as an image (1 Dec 2026) ----------
// The note is for today only (saved in the "home" settings row as { date, text }; never synced).
export async function auraNote(day = today()) {
  const { auraNote: n } = await getSettings('home', { auraNote: null });
  return n?.date === day ? n.text || '' : '';
}

export async function writeAuraNote() {
  const { bottomSheet, input } = await import('./ui.js');
  const { saveSettings } = await import('./storage.js');
  const current = await auraNote();
  const sheet = bottomSheet({ title: '✍️ Write on today\'s aura', module: 'home' });
  const box = input({ label: 'A few words for today', type: 'textarea', value: current, placeholder: 'e.g. Grateful for chai with friends' });
  box.input.maxLength = 120;
  const refresh = () => { if (!location.hash || location.hash === '#/' || location.hash === '#') window.dispatchEvent(new HashChangeEvent('hashchange')); };
  sheet.body.append(
    el('p', { className: 'muted', text: 'It shows on your Day Aura and is printed on today\'s Life Receipt.' }),
    box,
    button({ label: 'Save', variant: 'primary', block: true, onClick: async () => { await saveSettings('home', { auraNote: { date: today(), text: box.input.value.trim() } }); sheet.close(); cheer('✍️ Added to today\'s aura'); refresh(); } }),
  );
  sheet.open();
  setTimeout(() => box.input.focus(), 100);
}

/** Draws the Day Aura as a 1080 × 1350 picture (Instagram size) and shares or saves it. */
export async function saveAuraImage(keys, stamp, count) {
  const note = await auraNote();
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1b1730';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  const colours = (keys.length ? keys : ['home', 'sleep', 'water']).map((k) => cssColor(`--ink-${k}`));
  colours.forEach((c, i) => {
    const x = W * (0.2 + ((i * 0.37) % 0.7));
    const y = H * (0.2 + ((i * 0.53) % 0.6));
    const r = W * (0.45 + (i % 3) * 0.1);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `${c}dd`);
    g.addColorStop(1, `${c}00`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, H * 0.55, W, H * 0.45);
  const font = getComputedStyle(document.body).fontFamily;
  const wrap = (text, x, y, max, lineH) => {
    const words = String(text).split(' ');
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > max && line) { ctx.fillText(line, x, y); y += lineH; line = w; } else line = test;
    }
    ctx.fillText(line, x, y);
    return y + lineH;
  };
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'top';
  ctx.font = `800 40px ${font}`;
  ctx.fillText(`🔮 MY DAY AURA · ${formatDate(today()).toUpperCase()}`, 80, H * 0.6);
  ctx.font = `900 76px ${font}`;
  let y = wrap(stamp, 80, H * 0.6 + 70, W - 160, 88);
  ctx.font = `700 44px ${font}`;
  y = wrap(`${keys.map((k) => modules[k]?.emoji).join(' ')}  ${count} log${count === 1 ? '' : 's'} today`, 80, y + 10, W - 160, 56);
  if (note) { ctx.font = `italic 700 46px ${font}`; wrap(`“${note}”`, 80, y + 16, W - 160, 58); }
  ctx.font = `800 34px ${font}`;
  ctx.globalAlpha = 0.8;
  ctx.fillText('Lifetracker', 80, H - 90);
  ctx.globalAlpha = 1;
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], `day-aura-${today()}.png`, { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'My Day Aura' }); return; }
  } catch (err) { if (err?.name === 'AbortError') return; }
  const { saveFile } = await import('./xlsx.js');
  saveFile(blob, file.name);
  cheer('⬇️ Day Aura saved as an image');
}
