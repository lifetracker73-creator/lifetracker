// ⏳ Find Out redesign (FO-R1): 🧪 7-day N=1 self-experiments and the ❓ Curiosity Queue, next to the existing
// 🗓️ Life, 💰 Time = ₹ and 📱 Screen tabs.
// Experiment: a hypothesis card ("If I … then …"), 7 days, one 1-tap verdict a day (✅ Yes / 😐 Meh / ❌ No), a result.
// Curiosity Queue: things you want to test or learn; 1 tap turns one into an experiment.
import { el, button, card, pills, bottomSheet, input, toast, statPill } from '../core/ui.js';
import { add, update, remove, restore, list as listAll } from '../core/storage.js';
import { today, addDays, daysBetween, formatDate } from '../core/dates.js';
import { quip, cheer, floatXp, bias, confetti } from '../core/fx.js';

const DAYS = 7;
const VERDICTS = [['yes', '✅ Yes'], ['meh', '😐 Meh'], ['no', '❌ No']];
const IDEAS = [
  ['☕', 'skip coffee after 2 pm', 'I fall asleep faster'],
  ['📵', 'keep my phone away for the first hour', 'my mornings feel calmer'],
  ['🚶', 'take a 10-minute walk after lunch', 'the 3 pm slump goes away'],
  ['💧', 'drink 2 glasses of water before noon', 'I get fewer headaches'],
  ['🌙', 'switch the lights off by 11 pm', 'I wake up fresher'],
];
const changed = () => document.dispatchEvent(new CustomEvent('findoutchange'));

export function experimentSheet(prefill = {}) {
  const sheet = bottomSheet({ title: '🧪 New 7-day experiment', module: 'findout' });
  const doThis = input({ label: 'If I…', value: prefill.title || '', placeholder: 'e.g. stop coffee after 2 pm' });
  const expect = input({ label: '…then I expect', value: prefill.expect || '', placeholder: 'e.g. to fall asleep faster' });
  const ideas = el('div', { className: 'pills pills--small' }, IDEAS.map(([e, t, x]) => el('button', { type: 'button', className: 'pill', onClick: () => { doThis.input.value = t; expect.input.value = x; } }, [`${e} ${t}`])));
  sheet.body.append(
    el('p', { className: 'muted', text: 'N = 1: you are the whole study. One tiny change, 7 days, one honest tap a day.' }),
    ideas, doThis, expect,
    button({
      label: '🧪 Start today', variant: 'primary', block: true,
      onClick: async () => {
        const t = doThis.input.value.trim();
        if (!t) { doThis.setError('What will you try?'); return; }
        await add('experiments', { title: t.slice(0, 120), hypothesis: expect.input.value.trim().slice(0, 200), startDate: today(), days: DAYS, verdicts: {} });
        if (prefill.curiosityId) await update('curiosity', prefill.curiosityId, { done: true });
        sheet.close();
        floatXp(10);
        cheer(await quip('findout'));
        bias('zeigarnik');
        changed();
      },
    }),
  );
  sheet.open();
}

export async function experimentsTab(redraw) {
  const rows = (await listAll('experiments')).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const day = today();
  const live = rows.filter((x) => daysBetween(x.startDate, day) < (x.days || DAYS));
  const past = rows.filter((x) => !live.includes(x));
  const result = (x) => {
    const v = Object.values(x.verdicts || {});
    const yes = v.filter((y) => y === 'yes').length;
    const no = v.filter((y) => y === 'no').length;
    if (v.length < 3) return '🌱 Not enough days to say';
    if (yes >= no * 2 && yes >= 4) return '✅ Looks like it works for you';
    if (no >= yes * 2) return '❌ Didn\'t work for you — that\'s still a result';
    return '😐 Mixed — maybe try a variation';
  };
  const expCard = (x, isLive) => {
    const dayNo = Math.min((x.days || DAYS), daysBetween(x.startDate, day) + 1);
    const todayVerdict = x.verdicts?.[day] || null;
    return el('section', { className: `card experiment${isLive ? '' : ' experiment--past'}` }, [
      el('p', { className: 'eyebrow', text: isLive ? `🧪 Day ${dayNo} of ${x.days || DAYS}` : `Finished · started ${formatDate(x.startDate)}` }),
      el('p', { className: 'experiment__title', text: `If I ${x.title.charAt(0).toLowerCase()}${x.title.slice(1)}${x.hypothesis ? `, then ${x.hypothesis}` : ''}.` }),
      el('div', { className: 'experiment__days' }, Array.from({ length: x.days || DAYS }, (_, i) => {
        const d = addDays(x.startDate, i);
        const v = x.verdicts?.[d];
        return el('span', { className: `exp-dot exp-dot--${v || 'none'}${d === day ? ' is-today' : ''}`, title: `${formatDate(d)}: ${v || 'no answer'}`, text: v === 'yes' ? '✓' : v === 'no' ? '✕' : v === 'meh' ? '~' : String(i + 1) });
      })),
      isLive ? el('div', { className: 'stack' }, [
        el('p', { className: 'field__label', text: 'Did it hold true today?' }),
        pills({
          label: 'Today\'s verdict', value: todayVerdict, options: VERDICTS.map(([v, l]) => ({ value: v, label: l })),
          onChange: async (v) => {
            await update('experiments', x.id, { verdicts: { ...(x.verdicts || {}), [day]: v } });
            floatXp(10);
            if (dayNo === (x.days || DAYS)) { confetti(); cheer(`🧪 Experiment complete! ${result({ ...x, verdicts: { ...x.verdicts, [day]: v } })}`); } else cheer(await quip('findout'));
            changed();
          },
        }),
      ]) : el('p', { className: 'experiment__result', text: result(x) }),
      button({ icon: 'trash', variant: 'ghost', ariaLabel: 'Delete experiment', onClick: async () => { const r = await remove('experiments', x.id); changed(); toast({ message: 'Experiment deleted', actionLabel: 'Undo', onAction: async () => { await restore('experiments', r); changed(); } }); } }),
    ]);
  };
  return [
    button({ label: '🧪 Start a 7-day experiment', variant: 'primary', block: true, onClick: () => experimentSheet() }),
    ...(live.length ? live.map((x) => expCard(x, true)) : [card({ title: 'No experiment running', module: 'findout', children: [el('p', { className: 'muted', text: 'Pick something small you\'re curious about. Seven days is enough to learn something real about yourself.' })] })]),
    ...(past.length ? [el('p', { className: 'eyebrow', text: 'Past experiments' }), ...past.map((x) => expCard(x, false))] : []),
  ];
}

export async function curiosityTab(redraw) {
  const rows = (await listAll('curiosity')).sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt.localeCompare(a.createdAt));
  const box = input({ label: 'I wonder…', placeholder: 'e.g. Does journaling help me sleep?' });
  const open = rows.filter((r) => !r.done);
  return [
    card({
      title: '❓ Curiosity Queue', module: 'findout',
      children: [el('div', { className: 'stack' }, [
        box,
        button({
          label: '+ Add to queue', variant: 'primary',
          onClick: async () => {
            const t = box.input.value.trim();
            if (!t) { box.setError('Type a question.'); return; }
            await add('curiosity', { text: t.slice(0, 200), kind: /\?|does|do|will|can/i.test(t) ? 'test' : 'learn', done: false });
            floatXp(10);
            changed();
          },
        }),
        statPill(`${open.length} open · ${rows.length - open.length} explored`, { module: 'findout' }),
        ...rows.map((r) => el('div', { className: `curio${r.done ? ' is-done' : ''}` }, [
          el('button', {
            type: 'button', className: 'curio__tick', 'aria-pressed': String(Boolean(r.done)), 'aria-label': r.done ? 'Mark as open' : 'Mark as explored',
            onClick: async () => { await update('curiosity', r.id, { done: !r.done }); changed(); },
          }, [r.done ? '✓' : '']),
          el('span', { className: 'curio__text', text: r.text }),
          r.done ? null : button({ label: '🧪 Test it', variant: 'secondary', onClick: () => experimentSheet({ title: r.text.replace(/\?$/, ''), curiosityId: r.id }) }),
          button({ icon: 'trash', variant: 'ghost', ariaLabel: 'Delete', onClick: async () => { const x = await remove('curiosity', r.id); changed(); toast({ message: 'Removed', actionLabel: 'Undo', onAction: async () => { await restore('curiosity', x); changed(); } }); } }),
        ])),
      ])],
    }),
  ];
}

// ---------- ➕ Curiosity composer ----------
export async function composer() {
  const sheet = bottomSheet({ title: '⏳ Find Out', module: 'findout' });
  const box = input({ label: 'I wonder…', placeholder: 'e.g. Does a walk after dinner help my sleep?' });
  sheet.body.append(
    box,
    button({ label: '❓ Add to Curiosity Queue', variant: 'primary', block: true, onClick: async () => { const t = box.input.value.trim(); if (!t) { box.setError('Type a question.'); return; } await add('curiosity', { text: t, done: false }); sheet.close(); cheer('❓ Added to your queue'); changed(); } }),
    button({ label: '🧪 Start a 7-day experiment', variant: 'secondary', block: true, onClick: () => { sheet.close(); experimentSheet(); } }),
  );
  sheet.open();
}

