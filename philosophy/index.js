// ⚫ Philosophy space (PHIL-R1). Tabs: 💭 Reflect | 🃏 Tenets | 📜 Builder's note.
// Reflect: a rotating thought starter (never a blank page; 🔀 for another), a quick reflection box, and past
//   reflections. Tenets: your personal rules to live by as a deck of cards (add, 🔀 shuffle one, delete).
// Builder's note: the existing note from core/philosophy.js.
// Saved in the `thoughts` drawer: { date, kind: 'reflection' | 'tenet', prompt, text }. Starts OFF for Google
// Sheets and Excel (🍄 Me → 🔒 Privacy), because reflections are personal.
import { el, button, card, subTabs, bottomSheet, input, toast } from '../core/ui.js';
import { add, remove, restore, list as listAll, getSettings, saveSettings } from '../core/storage.js';
import { today, formatDate } from '../core/dates.js';
import { quip, cheer, floatXp, bias } from '../core/fx.js';
import { render as builderNote } from '../core/philosophy.js';

const STARTERS = [
  'What is one thing within my control today?',
  'What would I do today if I weren\'t afraid of looking silly?',
  'What am I grateful for that I usually overlook?',
  'Which small habit would my future self thank me for?',
  'What story am I telling myself that may not be true?',
  'Who made my life a little easier recently, and have I told them?',
  'What does "enough" look like for me this week?',
  'If today were the only day this week I had energy, what would matter most?',
  'What am I avoiding, and what is the smallest first step?',
  'What did I learn from something that went wrong recently?',
  'What would a calm version of me do next?',
  'Which of my values did I live out today?',
  'What can I let go of tonight?',
  'What would I tell a friend who felt the way I feel right now?',
  'How can I be 1% kinder to myself tomorrow?',
];
const STARTER_TENETS = ['Done is kinder than perfect.', 'Rest is part of the work.', 'Small steps, every day.', 'Ask, don\'t assume.'];
const TABS = [{ key: 'reflect', label: '💭 Reflect' }, { key: 'tenets', label: '🃏 Tenets' }, { key: 'note', label: '📜 Builder\'s note' }];
const changed = () => document.dispatchEvent(new CustomEvent('thoughtchange'));

async function nextStarter() {
  const s = await getSettings('philosophy', { starter: -1 });
  let i = Math.floor(Math.random() * STARTERS.length);
  if (i === s.starter) i = (i + 1) % STARTERS.length; // never the same one twice in a row
  await saveSettings('philosophy', { starter: i });
  return STARTERS[i];
}

async function reflectTab(box, redraw) {
  const rows = (await listAll('thoughts')).filter((t) => t.kind !== 'tenet').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  let prompt = await nextStarter();
  const promptEl = el('p', { className: 'starter__text', text: prompt });
  const text = input({ label: 'Your thought', type: 'textarea', placeholder: 'A sentence or two is plenty.' });
  const save = button({
    label: '💾 Save reflection', variant: 'primary', block: true,
    onClick: async () => {
      const t = text.input.value.trim();
      if (!t) { text.setError('Write a few words first.'); return; }
      await add('thoughts', { date: today(), kind: 'reflection', prompt, text: t.slice(0, 2000) });
      floatXp(10);
      cheer(await quip('philosophy'));
      changed();
    },
  });
  box.replaceChildren(
    el('section', { className: 'card starter' }, [
      el('p', { className: 'eyebrow', text: 'Thought starter' }),
      promptEl,
      button({ label: '🔀 Another one', variant: 'ghost', onClick: async () => { prompt = await nextStarter(); promptEl.textContent = prompt; bias('reward'); } }),
      text, save,
    ]),
    card({
      title: `Past reflections (${rows.length})`, module: 'philosophy',
      children: [rows.length ? el('div', { className: 'stack' }, rows.slice(0, 30).map((r) => el('article', { className: 'reflection' }, [
        el('p', { className: 'muted reflection__prompt', text: `${formatDate(r.date)} · ${r.prompt || 'Reflection'}` }),
        el('p', { className: 'reflection__text', text: r.text }),
        button({ icon: 'trash', variant: 'ghost', ariaLabel: 'Delete reflection', onClick: async () => { const x = await remove('thoughts', r.id); changed(); toast({ message: 'Reflection deleted', actionLabel: 'Undo', onAction: async () => { await restore('thoughts', x); changed(); } }); } }),
      ]))) : el('p', { className: 'muted', text: 'Your reflections live here, only on your phone unless you switch Philosophy on for Google in 🔒 Privacy.' })],
    }),
  );
}

async function tenetsTab(box) {
  const tenets = (await listAll('thoughts')).filter((t) => t.kind === 'tenet').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const spotlight = el('div', { className: 'tenet-spot' });
  const showOne = () => {
    if (!tenets.length) { spotlight.textContent = ''; return; }
    const t = tenets[Math.floor(Math.random() * tenets.length)];
    spotlight.replaceChildren(el('span', { className: 'eyebrow', text: 'Today\'s tenet' }), el('strong', { text: t.text }));
  };
  showOne();
  const text = input({ label: 'A rule I want to live by', placeholder: 'e.g. Leave every place a little better.' });
  box.replaceChildren(
    tenets.length ? el('section', { className: 'card' }, [spotlight, button({ label: '🔀 Shuffle', variant: 'ghost', onClick: showOne })]) : null,
    card({
      title: '🃏 Tenets deck', module: 'philosophy',
      children: [el('div', { className: 'stack' }, [
        text,
        button({
          label: '+ Add tenet', variant: 'primary',
          onClick: async () => {
            const t = text.input.value.trim();
            if (!t) { text.setError('Write your tenet.'); return; }
            await add('thoughts', { date: today(), kind: 'tenet', prompt: '', text: t.slice(0, 200) });
            floatXp(10);
            cheer('🃏 Tenet added to your deck');
            changed();
          },
        }),
        tenets.length ? null : el('div', { className: 'pills pills--small' }, STARTER_TENETS.map((t) => el('button', { type: 'button', className: 'pill', onClick: () => { text.input.value = t; } }, [t]))),
        el('div', { className: 'tenets' }, tenets.map((t, i) => el('div', { className: `tenet tenet--${i % 4}` }, [
          el('span', { className: 'tenet__n', text: String(i + 1).padStart(2, '0') }),
          el('strong', { text: t.text }),
          button({ icon: 'trash', variant: 'ghost', ariaLabel: 'Delete tenet', onClick: async () => { const x = await remove('thoughts', t.id); changed(); toast({ message: 'Tenet removed', actionLabel: 'Undo', onAction: async () => { await restore('thoughts', x); changed(); } }); } }),
        ]))),
      ])],
    }),
  );
}

export async function render(root, { path = [] } = {}) {
  let tab = TABS.some((t) => t.key === path[0]) ? path[0] : 'reflect';
  const box = el('div', { className: 'stack' });
  const draw = async (key) => {
    tab = key;
    if (key === 'tenets') await tenetsTab(box);
    else if (key === 'note') { box.replaceChildren(); await builderNote(box); } else await reflectTab(box, () => draw('reflect'));
  };
  const bar = subTabs({ tabs: TABS, active: tab, label: 'Philosophy sections', onChange: (key) => { history.replaceState(null, '', `#/philosophy${key === 'reflect' ? '' : `/${key}`}`); draw(key); } });
  root.append(el('div', { className: 'mod-philosophy stack' }, [bar, box]));
  const onChange = () => { if (!bar.isConnected) { document.removeEventListener('thoughtchange', onChange); return; } draw(tab); };
  document.addEventListener('thoughtchange', onChange);
  await draw(tab);
}

// ---------- ➕ Thought composer ----------
export async function composer() {
  const prompt = await nextStarter();
  const sheet = bottomSheet({ title: '⚫ A quick thought', module: 'philosophy' });
  const text = input({ label: prompt, type: 'textarea', placeholder: 'A sentence or two is plenty.' });
  sheet.body.append(
    text,
    button({ label: '💾 Save reflection', variant: 'primary', block: true, onClick: async () => { const t = text.input.value.trim(); if (!t) { text.setError('Write a few words first.'); return; } await add('thoughts', { date: today(), kind: 'reflection', prompt, text: t }); sheet.close(); floatXp(10); cheer(await quip('philosophy')); changed(); } }),
    button({ label: '🃏 Add a tenet instead', variant: 'secondary', block: true, onClick: () => { sheet.close(); location.hash = '#/philosophy/tenets'; } }),
  );
  sheet.open();
  setTimeout(() => text.input.focus(), 100);
}
