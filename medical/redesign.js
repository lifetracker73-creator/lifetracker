// 🩺 Medical log redesign (MED-R1…R3): the new pieces around the Medical log engine in index.js.
// Visit composer: Who chips (+ ✨ Custom), doctor with recent chips, 🩸 Blood test Yes / No with test tags,
//   amount (→ 💸 Money, Health & Gym, as "🩺 Medical" + the amount only), date, notes, photos & PDFs.
// Visits: search, person and type chips, sort, cards with ✏️ Edit, 🔁 Follow-up, 🗑️ Delete and "💸 In Money ↗".
// Insights: visit frequency, 6-month blood-test vs consult chart, family care & spend, frequent doctors,
//   blood-test share, 1-tap copyable doctor summary.
// Pill Box: medicines with AM / PM / Night times, 1-tap ticks, "Take all", add / edit / remove.
import { el, button, card, pills, bottomSheet, input, drawer, toast, barsChart, statPill, metric } from '../core/ui.js';
import { add, update, remove, restore, list as listAll, listByDate, saveSettings, listFiles } from '../core/storage.js';
import { today, nowTime, formatDate, daysBetween, monthStart, addMonths, formatMonth, currentHour } from '../core/dates.js';
import { formatMoney, parseMoney, formatNumber } from '../core/format.js';
import { quip, cheer, floatXp, bias, confetti } from '../core/fx.js';
import { syncLinked, removeLinked } from '../core/moneylink.js';
import { loadLists, attachField, placesFrom, newId, openAttachment } from './index.js';

export const TESTS = ['CBC', 'Lipid', 'Thyroid', 'Vit D', 'Vit B12', 'HbA1c', 'LFT/KFT'];
const SLOTS = [['am', '☀️ Morning'], ['pm', '🌤️ Afternoon'], ['night', '🌙 Night']];
const changed = () => document.dispatchEvent(new CustomEvent('medicalchange'));

const isBlood = (v, lists) => Boolean(v.bloodTest) || /blood/i.test(lists.types.find((t) => t.id === v.typeId)?.name || '');

/** Keeps the visit's linked Money expense in step (only "🩺 Medical" and the amount go to Money). */
export async function syncVisitMoney(visit) {
  try {
    await syncLinked({ type: 'medical', id: visit.id, amountPaise: visit.costPaise || 0, date: visit.date, note: '🩺 Medical', kind: 'health' });
  } catch (err) { console.error(err); }
}

/** Deletes a visit and its Money expense, with Undo for both. */
export async function deleteVisit(visit, after) {
  const removed = await remove('visits', visit.id);
  const linked = await removeLinked('medical', visit.id);
  changed();
  after?.();
  if (!removed) return;
  toast({
    message: `Deleted visit · ${formatDate(removed.date)}${linked ? ' (and its Money entry)' : ''}`,
    actionLabel: 'Undo',
    onAction: async () => {
      await restore('visits', removed);
      if (linked) await restore('expenses', linked);
      changed();
      after?.();
    },
  });
}

// ---------- ➕ Visit composer ----------
export async function visitComposer({ visit = null, followUp = null } = {}) {
  let lists = await loadLists();
  const visits = await listAll('visits');
  const fileRows = new Map((await listFiles()).map((f) => [f.id, f]));
  const base = visit || followUp || {};
  const sheet = bottomSheet({ title: visit ? '✏️ Edit visit' : followUp ? '🔁 Follow-up visit' : '🩺 Add a visit', module: 'medical' });
  let personId = base.personId || lists.people[0]?.id;
  const customName = input({ label: 'Name', placeholder: 'e.g. Grandma' });
  customName.hidden = true;
  const personPills = () => pills({
    label: 'Who', value: personId,
    options: [...lists.people.map((p) => ({ value: p.id, label: p.name === 'Me' ? '🙋 Me' : p.name })), { value: '__custom', label: '✨ Custom' }],
    onChange: (v) => { personId = v; customName.hidden = v !== '__custom'; if (v === '__custom') customName.input.focus(); },
  });
  const quickPeople = ['Mom', 'Dad', 'Sister', 'Friend'].filter((n) => !lists.people.some((p) => p.name.toLowerCase() === n.toLowerCase()));
  const whoBox = el('div', { className: 'stack' }, [personPills()]);
  if (quickPeople.length) {
    whoBox.append(el('div', { className: 'pills pills--small' }, quickPeople.map((n) => el('button', {
      type: 'button', className: 'pill', onClick: () => { personId = '__custom'; customName.hidden = false; customName.input.value = n; whoBox.firstChild.value = '__custom'; },
    }, [`+ ${n}`]))));
  }
  whoBox.append(customName);

  const doctor = input({ label: 'Doctor / clinic / lab', value: base.place || '', placeholder: 'e.g. Dr Example' });
  const recent = placesFrom(visits).slice(0, 6);
  const doctorChips = recent.length ? pills({ label: 'Recent doctors', small: true, value: null, options: recent.map((p) => ({ value: p, label: p })), onChange: (v) => { doctor.input.value = v; } }) : null;

  let blood = visit ? isBlood(visit, lists) : false;
  let tests = [...(base.tests || [])];
  const testBox = el('div', { hidden: !blood }, [pills({ label: 'Test panels', multi: true, small: true, value: tests, options: TESTS.map((t) => ({ value: t, label: t })), onChange: (v) => { tests = v; } })]);
  const bloodPills = pills({
    label: 'Blood test', value: blood ? 'yes' : 'no',
    options: [{ value: 'no', label: 'No' }, { value: 'yes', label: '🩸 Yes' }],
    onChange: (v) => { blood = v === 'yes'; testBox.hidden = !blood; },
  });

  const amount = input({ label: 'Amount (₹)', type: 'number', inputmode: 'decimal', value: visit?.costPaise ? String(visit.costPaise / 100) : '', placeholder: 'e.g. 500', hint: 'Added to 💸 Money → Health & Gym as "🩺 Medical" (no names).' });
  const date = input({ label: 'Visit date', type: 'date', value: visit?.date || today(), max: today() });
  const note = input({ label: 'Notes', type: 'textarea', value: visit?.note || '', placeholder: 'Diagnosis, medicines, follow-up remarks…' });
  // Visit type (kept from MED-1): chosen for you from Blood test Yes/No, changeable here.
  const typeFor = () => {
    const bloodType = lists.types.find((t) => /blood/i.test(t.name));
    if (blood && bloodType) return bloodType.id;
    if (visit && !isBlood(visit, lists)) return visit.typeId;
    return lists.types.find((t) => /general physician/i.test(t.name))?.id || lists.types.find((t) => !/blood/i.test(t.name))?.id || lists.types[0]?.id;
  };
  let typeId = visit?.typeId || null;
  const typePills = pills({ label: 'Visit type', small: true, value: typeId || typeFor(), options: lists.types.map((t) => ({ value: t.id, label: t.name })), onChange: (v) => { typeId = v; } });
  const attach = attachField(visit?.attachments, fileRows);

  const save = button({
    label: visit ? 'Save changes' : '💾 Save visit', variant: 'primary', block: true,
    onClick: async () => {
      const paise = amount.input.value.trim() ? parseMoney(amount.input.value) : null;
      if (amount.input.value.trim() && !paise) { amount.setError('Type an amount like 500, or leave it empty.'); return; }
      if (!date.input.value || date.input.value > today()) { date.setError('Pick a date up to today.'); return; }
      if (personId === '__custom') {
        const name = customName.input.value.trim().replace(/\s+/g, ' ');
        if (!name) { customName.setError('Type a name.'); return; }
        const existing = lists.people.find((p) => p.name.toLowerCase() === name.toLowerCase());
        if (existing) personId = existing.id;
        else {
          const item = { id: newId(), name };
          const saved = await saveSettings('medical', { people: [...lists.people, item] });
          lists = { people: saved.people, types: saved.types };
          personId = item.id;
        }
      }
      const data = {
        date: date.input.value, personId, typeId: typeId || typeFor(), place: doctor.input.value.trim().replace(/\s+/g, ' ').slice(0, 80),
        costPaise: paise, note: note.input.value.trim(), attachments: attach.value(), bloodTest: blood, tests: blood ? tests : [],
      };
      const saved = visit ? await update('visits', visit.id, data) : await add('visits', data);
      await syncVisitMoney(saved);
      sheet.close();
      floatXp(10);
      cheer(await quip('medical'));
      changed();
    },
  });
  sheet.body.append(
    el('p', { className: 'field__label', text: 'Who' }), whoBox,
    doctor, doctorChips,
    el('p', { className: 'field__label', text: 'Blood test?' }), bloodPills, testBox,
    amount, date, note,
    drawer({ summary: 'Optional: visit type, photos & PDFs', open: Boolean(visit?.attachments?.length), children: [typePills, attach] }),
    save,
    visit ? button({ label: '🗑️ Delete visit', variant: 'danger', block: true, onClick: async () => { sheet.close(); await deleteVisit(visit); } }) : null,
  );
  sheet.open();
}

// ---------- 📋 Visits ----------
export async function visitsExtras(redraw) {
  const [lists, visits, expenses] = await Promise.all([loadLists(), listAll('visits'), listAll('expenses')]);
  const linkedIds = new Set(expenses.filter((e) => e.linkedSource?.type === 'medical').map((e) => e.linkedSource.id));
  const pName = (id) => lists.people.find((p) => p.id === id)?.name || 'Someone';
  const tName = (id) => lists.types.find((t) => t.id === id)?.name || 'Visit';
  let q = '';
  let who = 'all';
  let kind = 'all';
  let sort = 'new';
  const listBox = el('div', { className: 'stack' });
  function paint() {
    const words = q.toLowerCase();
    let rows = visits.filter((v) => (who === 'all' || v.personId === who)
      && (kind === 'all' || (kind === 'blood' ? isBlood(v, lists) : kind === 'consult' ? !isBlood(v, lists) : (v.attachments || []).length))
      && (!words || [v.place, pName(v.personId), tName(v.typeId), v.note, ...(v.tests || [])].join(' ').toLowerCase().includes(words)));
    rows = rows.sort((a, b) => (sort === 'cost' ? (b.costPaise || 0) - (a.costPaise || 0) : sort === 'old' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
    listBox.replaceChildren(...(rows.length ? rows.map((v) => el('article', { className: `visit${isBlood(v, lists) ? ' visit--blood' : ''}` }, [
      el('div', { className: 'visit__head' }, [
        el('span', { className: 'visit__emoji', 'aria-hidden': 'true', text: isBlood(v, lists) ? '🩸' : '🩺' }),
        el('div', { className: 'visit__title' }, [
          el('strong', { text: `${pName(v.personId)} · ${v.place || tName(v.typeId)}` }),
          el('span', { className: 'muted', text: `${formatDate(v.date)} · ${tName(v.typeId)}${v.costPaise ? ` · ${formatMoney(v.costPaise)}` : ''}` }),
        ]),
      ]),
      (v.tests || []).length ? el('div', { className: 'pills pills--small' }, v.tests.map((t) => statPill(t, { module: 'medical' }))) : null,
      v.note ? el('p', { className: 'visit__note', text: v.note }) : null,
      (v.attachments || []).length ? el('div', { className: 'pills pills--small' }, v.attachments.map((a) => el('button', {
        type: 'button', className: 'pill', onClick: async () => openAttachment(a, (await listFiles()).find((f) => f.id === a.id)),
      }, [`${a.type === 'application/pdf' ? '📄' : '🖼️'} ${a.name.slice(0, 18)}`]))) : null,
      el('div', { className: 'visit__actions' }, [
        linkedIds.has(v.id) ? el('a', { className: 'stat-pill visit__money', href: '#/money', text: '💸 In Money ↗' }) : null,
        button({ label: '✏️ Edit', variant: 'secondary', onClick: () => visitComposer({ visit: v }) }),
        button({ label: '🔁 Follow-up', variant: 'secondary', onClick: () => visitComposer({ followUp: { personId: v.personId, place: v.place } }) }),
        button({ icon: 'trash', variant: 'ghost', ariaLabel: `Delete visit on ${formatDate(v.date)}`, onClick: () => deleteVisit(v, redraw) }),
      ]),
    ])) : [el('p', { className: 'muted', text: visits.length ? 'No visits match.' : 'No visits yet. Tap a person above to add one in seconds.' })]));
  }
  const search = el('input', { className: 'input', type: 'search', placeholder: '🔍 Doctor, person, test or note', 'aria-label': 'Search visits' });
  search.addEventListener('input', () => { q = search.value.trim(); paint(); });
  const personChips = pills({ label: 'Person', small: true, value: 'all', options: [{ value: 'all', label: 'Everyone' }, ...lists.people.map((p) => ({ value: p.id, label: p.name }))], onChange: (v) => { who = v; paint(); } });
  personChips.classList.add('pills--scroll');
  const typeChips = pills({ label: 'Type', small: true, value: 'all', options: [['all', 'All'], ['blood', '🩸 Blood Test'], ['consult', '🩺 Consult Only'], ['files', '📎 Has PDF/Photo']].map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { kind = v; paint(); } });
  const sortChips = pills({ label: 'Sort', small: true, value: 'new', options: [['new', 'Newest'], ['cost', 'Highest ₹'], ['old', 'Oldest']].map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { sort = v; paint(); } });
  paint();
  const quick = el('div', { className: 'preset-grid' }, lists.people.slice(0, 4).map((p) => el('button', {
    type: 'button', className: 'preset', onClick: () => visitComposer({ followUp: { personId: p.id } }),
  }, [el('span', { className: 'preset__emoji', text: p.name === 'Me' ? '🙋' : '👤' }), el('span', { text: p.name }), el('span', { className: 'preset__sub', text: '+ visit' })])));
  return [
    card({ title: 'Add a visit', module: 'medical', children: [el('div', { className: 'stack' }, [quick, button({ label: '➕ Add Visit', variant: 'primary', block: true, onClick: () => visitComposer() })])] }),
    card({ title: `Visits (${visits.length})`, module: 'medical', children: [el('div', { className: 'stack' }, [search, personChips, typeChips, sortChips, listBox])] }),
  ];
}

// ---------- 📊 Insights ----------
export async function insightsExtras() {
  const [lists, visits] = await Promise.all([loadLists(), listAll('visits')]);
  const pName = (id) => lists.people.find((p) => p.id === id)?.name || 'Someone';
  const sorted = [...visits].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0]?.date;
  const months = first ? Math.max(1, daysBetween(first, today()) / 30.44) : 1;
  const gaps = sorted.slice(1).map((v, i) => daysBetween(sorted[i].date, v.date));
  const lastBlood = [...sorted].reverse().find((v) => isBlood(v, lists));
  const monthsList = Array.from({ length: 6 }, (_, i) => addMonths(monthStart(today()), i - 5).slice(0, 7));
  const chart = barsChart({
    label: 'Visits per month', format: (v) => String(v),
    bars: monthsList.map((m) => {
      const inM = visits.filter((v) => v.date.startsWith(m));
      return { key: m, label: formatMonth(m).slice(0, 3), segments: [{ value: inM.filter((v) => isBlood(v, lists)).length, tone: 'main' }, { value: inM.filter((v) => !isBlood(v, lists)).length, tone: 'alt' }] };
    }),
  });
  const byPerson = lists.people.map((p) => {
    const vs = visits.filter((v) => v.personId === p.id);
    return { p, n: vs.length, spend: vs.reduce((s, v) => s + (v.costPaise || 0), 0) };
  }).filter((x) => x.n).sort((a, b) => b.spend - a.spend || b.n - a.n);
  const doctors = new Map();
  for (const v of visits) if (v.place) doctors.set(v.place, (doctors.get(v.place) || 0) + 1);
  const topDocs = [...doctors].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const total = visits.reduce((s, v) => s + (v.costPaise || 0), 0);
  const bloodSpend = visits.filter((v) => isBlood(v, lists)).reduce((s, v) => s + (v.costPaise || 0), 0);
  const summary = () => {
    const recent = [...sorted].reverse().slice(0, 8);
    return [
      `Medical summary · ${formatDate(today())}`,
      `${visits.length} visits${first ? ` since ${formatDate(first)}` : ''}${lastBlood ? ` · last blood test ${formatDate(lastBlood.date)}${(lastBlood.tests || []).length ? ` (${lastBlood.tests.join(', ')})` : ''}` : ''}`,
      '',
      ...recent.map((v) => `• ${formatDate(v.date)} — ${pName(v.personId)} — ${v.place || lists.types.find((t) => t.id === v.typeId)?.name || 'Visit'}${(v.tests || []).length ? ` — ${v.tests.join(', ')}` : ''}${v.note ? ` — ${v.note}` : ''}`),
    ].join('\n');
  };
  return [
    card({
      title: 'Visit frequency', module: 'medical',
      children: [el('div', { className: 'metric-row' }, [
        el('div', { className: 'mini-card' }, [metric({ value: String(visits.length), label: 'Total visits' })]),
        el('div', { className: 'mini-card' }, [metric({ value: formatNumber(visits.length / months, 1), label: 'Per month' })]),
        el('div', { className: 'mini-card' }, [metric({ value: gaps.length ? `${Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length)} d` : '—', label: 'Avg gap' })]),
        el('div', { className: 'mini-card' }, [metric({ value: lastBlood ? `${daysBetween(lastBlood.date, today())} d` : '—', label: 'Since blood test' })]),
      ])],
    }),
    card({
      title: 'Last 6 months', module: 'medical',
      children: [el('div', { className: 'stack' }, [chart, el('div', { className: 'micro-key' }, [el('span', { className: 'key-night', text: '🩸 Blood test' }), el('span', { className: 'key-nap', text: '🩺 Consult' })])])],
    }),
    card({
      title: 'Family care & spend', module: 'medical',
      children: [el('div', { className: 'stack' }, byPerson.length ? byPerson.map((x) => el('div', { className: 'link-row' }, [
        el('span', { className: 'link-row__emoji', text: x.p.name === 'Me' ? '🙋' : '👤' }),
        el('div', { className: 'link-row__text' }, [el('strong', { text: x.p.name }), el('span', { className: 'muted', text: `${x.n} visit${x.n === 1 ? '' : 's'} · ${formatMoney(x.spend)}` })]),
      ])) : [el('p', { className: 'muted', text: 'Add visits to see this.' })])],
    }),
    card({
      title: 'Frequent doctors', module: 'medical',
      children: [el('div', { className: 'stack' }, [
        ...(topDocs.length ? topDocs.map(([d, n]) => el('div', { className: 'pace__row' }, [el('span', { text: d }), el('strong', { text: `${n}×` })])) : [el('p', { className: 'muted', text: 'Doctor names appear here.' })]),
        el('p', { className: 'muted', text: total ? `🩸 Blood tests are ${Math.round((bloodSpend / total) * 100)}% of your ${formatMoney(total)} medical spend.` : '' }),
      ])],
    }),
    card({
      title: '📋 Doctor summary', module: 'medical',
      children: [el('div', { className: 'stack' }, [
        el('pre', { className: 'doc-summary', text: summary() }),
        button({ label: '📋 Copy for my doctor', variant: 'primary', onClick: async () => { try { await navigator.clipboard.writeText(summary()); cheer('📋 Copied. Show it at your next visit.'); } catch { toast({ message: 'Copy didn\'t work here. Select the text instead.' }); } } }),
      ])],
    }),
  ];
}

// ---------- 💊 Pill Box ----------
async function medForm(med = null, done) {
  const sheet = bottomSheet({ title: med ? '✏️ Edit medicine' : '💊 Add a medicine', module: 'medical' });
  const name = input({ label: 'Medicine', value: med?.name || '', placeholder: 'e.g. Vitamin D3' });
  const dose = input({ label: 'Dose (optional)', value: med?.dose || '', placeholder: 'e.g. 1 tablet after food' });
  let times = med?.times || ['am'];
  sheet.body.append(
    name, dose,
    el('p', { className: 'field__label', text: 'When' }),
    pills({ label: 'When', multi: true, value: times, options: SLOTS.map(([v, l]) => ({ value: v, label: l })), onChange: (v) => { times = v; } }),
    button({
      label: 'Save', variant: 'primary', block: true,
      onClick: async () => {
        if (!name.input.value.trim()) { name.setError('Type the medicine name.'); return; }
        if (!times.length) { toast({ message: 'Pick at least one time.' }); return; }
        const data = { name: name.input.value.trim(), dose: dose.input.value.trim(), times, active: true };
        if (med) await update('meds', med.id, data); else await add('meds', data);
        sheet.close();
        done?.();
      },
    }),
    med ? button({ label: 'Remove medicine', variant: 'danger', block: true, onClick: async () => { await update('meds', med.id, { active: false }); sheet.close(); done?.(); } }) : null,
  );
  sheet.open();
}

export async function pillboxExtras(redraw) {
  const day = today();
  const [meds, doses] = await Promise.all([listAll('meds'), listByDate('medDoses', day)]);
  const active = meds.filter((m) => m.active !== false);
  const takenKey = new Set(doses.map((d) => `${d.medId}|${d.slot}`));
  const due = active.flatMap((m) => (m.times || ['am']).map((slot) => ({ m, slot })));
  const left = due.filter(({ m, slot }) => !takenKey.has(`${m.id}|${slot}`));
  const tick = async ({ m, slot }) => {
    const existing = doses.find((d) => d.medId === m.id && d.slot === slot);
    if (existing) await remove('medDoses', existing.id);
    else { await add('medDoses', { date: day, medId: m.id, slot, time: nowTime() }); floatXp(10); }
    redraw();
  };
  const groups = SLOTS.map(([slot, label]) => {
    const items = due.filter((d) => d.slot === slot);
    if (!items.length) return null;
    return el('div', { className: 'stack' }, [
      el('p', { className: 'eyebrow', text: label }),
      ...items.map((d) => {
        const on = takenKey.has(`${d.m.id}|${slot}`);
        return el('div', { className: 'pill-row' }, [
          el('button', { type: 'button', className: `micro-win${on ? ' is-done' : ''}`, 'aria-pressed': String(on), onClick: () => tick(d) }, [
            el('span', { className: 'micro-win__tick', text: on ? '✓' : '' }),
            el('span', { text: `💊 ${d.m.name}${d.m.dose ? ` · ${d.m.dose}` : ''}` }),
          ]),
          button({ icon: 'edit', variant: 'ghost', ariaLabel: `Edit ${d.m.name}`, onClick: () => medForm(d.m, redraw) }),
        ]);
      }),
    ]);
  }).filter(Boolean);
  return [
    card({
      title: `Pill Box · ${due.length - left.length}/${due.length} today`, module: 'medical',
      children: [el('div', { className: 'stack' }, [
        ...(due.length ? groups : [el('p', { className: 'muted', text: 'No medicines yet. Add one below — it shows here every day.' })]),
        due.length ? button({
          label: left.length ? `✅ Take all (${left.length})` : '🎉 All taken today', variant: 'primary', block: true, disabled: !left.length,
          onClick: async () => {
            for (const d of left) await add('medDoses', { date: day, medId: d.m.id, slot: d.slot, time: nowTime() });
            confetti();
            cheer(await quip('meds'));
            bias('fogg');
            redraw();
          },
        }) : null,
        button({ label: '+ Add medicine', variant: 'secondary', block: true, onClick: () => medForm(null, redraw) }),
      ])],
    }),
  ];
}

// ---------- ➕ Med/Log composer ----------
export async function composer() {
  const sheet = bottomSheet({ title: '🩺 Medical', module: 'medical' });
  const meds = (await listAll('meds')).filter((m) => m.active !== false);
  const slot = currentHour() < 12 ? 'am' : currentHour() < 18 ? 'pm' : 'night';
  sheet.body.append(
    button({ label: '🩺 Add a visit', variant: 'primary', block: true, onClick: () => { sheet.close(); visitComposer(); } }),
    ...(meds.length ? [
      el('p', { className: 'eyebrow', text: 'Tick a medicine now' }),
      el('div', { className: 'pills' }, meds.map((m) => el('button', {
        type: 'button', className: 'pill',
        onClick: async () => { await add('medDoses', { date: today(), medId: m.id, slot, time: nowTime() }); sheet.close(); floatXp(10); cheer(`💊 ${m.name} taken`); changed(); },
      }, [`💊 ${m.name}`]))),
    ] : []),
    button({ label: '💊 Open Pill Box', variant: 'secondary', block: true, onClick: () => { sheet.close(); location.hash = '#/medical/pills'; } }),
  );
  sheet.open();
}

