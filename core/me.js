// 🍄 Me (RD-5): your profile hub. Level and Aura points (AP) bar, streak with 🛡️ Grace Shields, Cozy Night mode,
// humor vibe, "Show live bias toasts", the Life Receipt, and below them every setting that used to
// live on the ⚙️ Settings screen (profile, buddy, order of spaces, appearance, Google Sync, privacy,
// notifications, backup and export, about your data).
import { el, card, button, progressBar, bottomSheet } from './ui.js';
import { buddy, withName } from './buddy.js';
import { getSettings } from './storage.js';
import { isDark, setAppearance } from './appearance.js';
import { xpInfo, streakInfo, XP_PER_LEVEL, MAX_SHIELDS } from './xp.js';
import { getHumor, setHumor, cheer, quip } from './fx.js';

// A row with a label, a small note and an ON/OFF (or two-choice) pill on the right.
function toggleRow({ title, note, value, labels = ['ON', 'OFF'], onToggle }) {
  const pill = el('span', { className: 'toggle-row__pill' });
  const paint = (v) => { pill.textContent = v ? labels[0] : labels[1]; pill.classList.toggle('is-on', Boolean(v)); };
  let current = value;
  const row = el('button', {
    type: 'button', className: 'toggle-row', 'aria-pressed': String(Boolean(value)),
    onClick: async () => {
      current = !current;
      paint(current);
      row.setAttribute('aria-pressed', String(current));
      await onToggle(current);
    },
  }, [
    el('span', { className: 'toggle-row__text' }, [
      el('span', { className: 'toggle-row__title', text: title }),
      note ? el('span', { className: 'muted toggle-row__note', text: note }) : null,
    ]),
    pill,
  ]);
  paint(value);
  return row;
}

async function heroCard() {
  const [{ name = '' }, xp, st] = await Promise.all([
    getSettings('profile', { name: '' }).catch(() => ({ name: '' })), xpInfo(), streakInfo(),
  ]);
  const friend = buddy({ size: 84, face: st.loggedToday ? 'happy' : 'calm' });
  const shields = el('span', { className: 'shield-row', 'aria-label': `${st.shields} of ${MAX_SHIELDS} Grace Shields` },
    Array.from({ length: MAX_SHIELDS }, (_, i) => el('span', { className: `shield${i < st.shields ? ' is-on' : ''}`, 'aria-hidden': 'true', text: '🛡️' })));
  const receipt = button({
    label: '🧾 Print today\'s Life Receipt', variant: 'primary', block: true,
    onClick: () => import('./aura.js').then((m) => m.openReceipt()),
  });
  return el('section', { className: 'card me-hero mod-home' }, [
    el('button', {
      type: 'button', className: 'me-hero__buddy', 'aria-label': 'Tap your buddy',
      onClick: async () => { friend.hop(); cheer(await quip('mascot')); },
    }, [friend]),
    el('h2', { className: 'me-hero__name', text: `${name.trim() || 'You'} · Level ${xp.level}` }),
    el('p', { className: 'muted me-hero__xp', text: `${xp.intoLevel}/${XP_PER_LEVEL} AP · ${xp.toNext} Aura points to Level ${xp.level + 1}` }),
    progressBar({ value: xp.intoLevel, max: XP_PER_LEVEL, label: 'Aura points to next level' }),
    el('div', { className: 'me-hero__stats' }, [
      el('div', { className: 'mini-card' }, [el('div', { className: 'metric__value', text: `🔥 ${st.streak}` }), el('div', { className: 'metric__label', text: 'Day streak' })]),
      el('div', { className: 'mini-card' }, [shields, el('div', { className: 'metric__label', text: 'Grace Shields' })]),
      el('div', { className: 'mini-card' }, [el('div', { className: 'metric__value', text: `+${xp.todayXp}` }), el('div', { className: 'metric__label', text: 'Aura today' })]),
    ]),
    el('p', { className: 'muted me-hero__note', text: 'Every 7 days in a row earns a 🛡️ shield (up to 3). If you miss a day, a shield keeps your streak safe, and 🪫 Low-Battery days are always protected.' }),
    receipt,
  ]);
}

async function vibeCard() {
  const humor = await getHumor();
  return card({
    title: '🎛️ Preferences & vibe',
    children: [el('div', { className: 'stack' }, [
      toggleRow({
        title: '🌙 Cozy Night mode', note: 'Soft dark colours for evenings',
        value: isDark(), onToggle: (on) => setAppearance({ mode: on ? 'dark' : 'light' }),
      }),
      toggleRow({
        title: '🎬 App humor vibe', note: 'Playful jokes, puns and pop-culture nods (never the same one twice in a row) or soft & calm',
        value: humor.mode !== 'calm', labels: ['Witty', 'Soft & Calm'],
        onToggle: async (on) => {
          await setHumor({ mode: on ? 'sitcom' : 'calm' });
          cheer(on ? '😄 Witty mode on — let the puns begin!' : '🌿 Soft & Calm mode on');
        },
      }),
      toggleRow({
        title: '🎙️ Voice typing in "Text your day"',
        note: 'Uses your phone\'s own speech feature, which may send your voice to Google or Apple to turn it into text. Off = it asks you before using the mic.',
        value: Boolean(humor.voice), onToggle: (on) => setHumor({ voice: on }),
      }),
    ])],
  });
}

// 🔒 PIN lock (PRIV-3) and 🌙 discreet mode (PRIV-4).
async function lockCard() {
  const lock = await import('./lock.js');
  const s = await lock.loadLock();
  const box = el('div', { className: 'stack' });
  let cardEl = null;
  const redraw = async () => { cardEl?.replaceWith(await lockCard()); };
  const setPinFlow = (title, done) => {
    const sheet = bottomSheet({ title, module: 'home' });
    let first = null;
    lock.pinPad(sheet.body, {
      title: 'Choose a 4-digit PIN',
      onDone: async (pin, fail) => {
        if (!first) { first = pin; sheet.body.querySelector('.pin__title').textContent = 'Type it once more'; return; }
        if (pin !== first) { first = null; sheet.body.querySelector('.pin__title').textContent = 'Choose a 4-digit PIN'; fail('They didn\'t match. Start again.'); return; }
        await lock.setPin(pin);
        sheet.close();
        cheer('🔒 PIN saved');
        done?.();
      },
    });
    sheet.open();
  };
  if (!s.pinHash) {
    box.append(
      el('p', { className: 'muted', text: 'Lock 🩺 Medical log and/or the 🌸 Period tracker with one 4-digit PIN. Only a scrambled version is saved, on this phone only.' }),
      button({ label: '🔒 Set a PIN', variant: 'primary', block: true, onClick: () => setPinFlow('🔒 Set a PIN', redraw) }),
    );
  } else {
    box.append(
      toggleRow({ title: '🌸 Lock the Period tracker', value: s.lockPeriod, onToggle: (on) => lock.saveLock({ lockPeriod: on }) }),
      toggleRow({ title: '🩺 Lock the Medical log', value: s.lockMedical, onToggle: (on) => lock.saveLock({ lockMedical: on }) }),
      el('div', { className: 'btn-row' }, [
        button({ label: 'Change PIN', variant: 'secondary', onClick: () => setPinFlow('🔒 New PIN', redraw) }),
        button({ label: 'Remove PIN', variant: 'ghost', onClick: async () => { await lock.removePin(); cheer('PIN removed'); redraw(); } }),
        button({ label: 'Lock now', variant: 'ghost', onClick: () => { lock.lockAll(); cheer('🔒 Locked'); } }),
      ]),
      el('p', { className: 'muted', text: 'Asked when the space opens; stays open until the app is closed or away for 5 minutes. It stops casual peeking; it is not encryption.' }),
    );
  }
  box.append(toggleRow({
    title: '🌙 Discreet mode', note: 'Calls the Period tracker "Cycle 🌙" on Home, Spaces, the ➕ menu, the buddy and notifications, with neutral words.',
    value: s.discreet, onToggle: async (on) => { await lock.saveLock({ discreet: on }); cheer(on ? '🌙 Discreet mode on' : 'Discreet mode off'); },
  }));
  cardEl = card({ title: '🔒 PIN lock & discreet mode', children: [box] });
  return cardEl;
}

export async function render(root) {
  const [hero, vibe, lockBox] = await Promise.all([heroCard(), vibeCard(), lockCard()]);
  root.append(hero, vibe, lockBox, el('h3', { className: 'eyebrow me-settings-title', text: '⚙️ Settings & your data' }));
  const settings = await import('./settings.js');
  await settings.render(root);
  root.append(el('p', { className: 'muted me-footnote', text: withName('{name} keeps everything on this phone. 🍄') }));
}
