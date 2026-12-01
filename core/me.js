// 🍄 Me (RD-5): your profile hub. Level and XP bar, streak with 🛡️ Grace Shields, Cozy Night mode,
// humor vibe, "Show live bias toasts", the Life Receipt, and below them every setting that used to
// live on the ⚙️ Settings screen (profile, buddy, order of spaces, appearance, Google Sync, privacy,
// notifications, backup and export, about your data).
import { el, card, button, progressBar } from './ui.js';
import { buddy, withName } from './buddy.js';
import { getSettings } from './storage.js';
import { isDark, setAppearance } from './appearance.js';
import { xpInfo, streakInfo, XP_PER_LEVEL, MAX_SHIELDS } from './xp.js';
import { getHumor, setHumor, cheer, quip, bias } from './fx.js';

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
    el('p', { className: 'muted me-hero__xp', text: `${xp.intoLevel}/${XP_PER_LEVEL} XP · ${xp.toNext} to Level ${xp.level + 1}` }),
    progressBar({ value: xp.intoLevel, max: XP_PER_LEVEL, label: 'XP to next level' }),
    el('div', { className: 'me-hero__stats' }, [
      el('div', { className: 'mini-card' }, [el('div', { className: 'metric__value', text: `🔥 ${st.streak}` }), el('div', { className: 'metric__label', text: 'Day streak' })]),
      el('div', { className: 'mini-card' }, [shields, el('div', { className: 'metric__label', text: 'Grace Shields' })]),
      el('div', { className: 'mini-card' }, [el('div', { className: 'metric__value', text: `+${xp.todayXp}` }), el('div', { className: 'metric__label', text: 'XP today' })]),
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
        title: '🎬 App humor vibe', note: 'Sitcom wit (never the same joke twice in a row) or soft & calm',
        value: humor.mode !== 'calm', labels: ['Sitcom Wit', 'Soft & Calm'],
        onToggle: async (on) => {
          await setHumor({ mode: on ? 'sitcom' : 'calm' });
          cheer(on ? '🎬 Sitcom Wit ON — “I declare… FUN!”' : '🌿 Soft & Calm mode on');
        },
      }),
      toggleRow({
        title: '🧠 Show live bias toasts', note: 'See which behaviour idea is helping you, as you use the app',
        value: humor.biasToasts, onToggle: async (on) => { await setHumor({ biasToasts: on }); if (on) bias('reward'); },
      }),
      toggleRow({
        title: '🎙️ Voice typing in "Text your day"',
        note: 'Uses your phone\'s own speech feature, which may send your voice to Google or Apple to turn it into text. Off = typing only.',
        value: Boolean(humor.voice), onToggle: (on) => setHumor({ voice: on }),
      }),
    ])],
  });
}

export async function render(root) {
  const [hero, vibe] = await Promise.all([heroCard(), vibeCard()]);
  root.append(hero, vibe, el('h3', { className: 'eyebrow me-settings-title', text: '⚙️ Settings & your data' }));
  const settings = await import('./settings.js');
  await settings.render(root);
  root.append(el('p', { className: 'muted me-footnote', text: withName('{name} keeps everything on this phone. 🍄') }));
}
