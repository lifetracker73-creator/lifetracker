// 📚 Reading redesign (RDG-R1): new pieces above the Reading engine in index.js.
// Current book hero: progress ring, page slider (no typing) that saves today's check-in, 📖 live reading timer,
// 🔥 reading streak (days with a check-in or a timer session), and collectible ✨ Quote Cards.
import { el, button, card, slider, bottomSheet, input, toast, progressRing, statPill } from '../core/ui.js';
import { add, update, remove, restore, list as listAll, getSettings, saveSettings } from '../core/storage.js';
import { today, addDays, formatDate } from '../core/dates.js';
import { quip, cheer, floatXp, bias, confetti } from '../core/fx.js';

const changed = () => document.dispatchEvent(new CustomEvent('readingchange'));
const TINTS = ['quote--a', 'quote--b', 'quote--c', 'quote--d'];

async function data() {
  const [books, checkins, sessions, quotes, s] = await Promise.all([
    listAll('books'), listAll('checkins'), listAll('readingSessions').catch(() => []), listAll('quotes').catch(() => []),
    getSettings('reading', { timer: null }),
  ]);
  const reading = books.filter((b) => b.status === 'reading').sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
  const pageOf = (book) => checkins.filter((c) => c.bookId === book.id).sort((a, b) => b.date.localeCompare(a.date))[0]?.currentPage || 0;
  const days = new Set([...checkins.map((c) => c.date), ...sessions.map((x) => x.date)]);
  let d = days.has(today()) ? today() : addDays(today(), -1);
  let streak = 0;
  while (days.has(d)) { streak += 1; d = addDays(d, -1); }
  return { books, checkins, sessions, quotes, s, reading, pageOf, streak };
}

/** Saves today's page for a book (one check-in per book per day). */
async function savePage(book, page, minutes = null) {
  const all = await listAll('checkins');
  const same = all.find((c) => c.bookId === book.id && c.date === today());
  if (same) await update('checkins', same.id, { currentPage: page, ...(minutes ? { minutesRead: (same.minutesRead || 0) + minutes } : {}) });
  else await add('checkins', { date: today(), bookId: book.id, currentPage: page, minutesRead: minutes, note: '' });
}

let timerTick = null;
export async function extras(redraw) {
  const D = await data();
  const parts = [];
  const book = D.reading.find((b) => b.id === D.s.timer?.bookId) || D.reading[0];
  if (book) {
    const page = D.pageOf(book);
    const total = Number(book.totalPages) || 0;
    const pct = total ? Math.round((page / total) * 100) : 0;
    const ring = progressRing({ percent: pct, size: 104, stroke: 9, label: `${pct}% read`, children: [el('strong', { className: 'book-hero__pct', text: `${pct}%` })] });
    ring.classList.add('mod-reading');
    const pageSlider = total ? slider({ min: 0, max: total, step: 1, value: page, label: 'Page I\'m on', format: (v) => `p. ${v} of ${total}` }) : null;
    const save = button({
      label: 'Save page', variant: 'primary', block: true,
      onClick: async () => {
        const p = pageSlider ? pageSlider.value : page;
        await savePage(book, p);
        floatXp(10);
        if (total && p >= total) { confetti(); cheer('🎉 Last page! Mark it Finished below when you like.'); } else cheer(await quip('reading'));
        bias('endowed');
        changed();
      },
    });
    // 📖 reading timer
    const timer = D.s.timer;
    const clock = el('span', { className: 'read-timer__clock' });
    const paint = () => {
      if (!timer) { clock.textContent = '00:00'; return; }
      const secs = Math.max(0, Math.round((Date.now() - new Date(timer.startedAt).getTime()) / 1000));
      clock.textContent = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    };
    clearInterval(timerTick);
    paint();
    if (timer) timerTick = setInterval(() => { if (!clock.isConnected) { clearInterval(timerTick); return; } paint(); }, 1000);
    const timerRow = el('div', { className: 'read-timer' }, [
      el('span', { text: '📖' }), clock,
      timer
        ? button({
          label: '⏹ Stop & save', variant: 'primary',
          onClick: async () => {
            const mins = Math.max(1, Math.round((Date.now() - new Date(timer.startedAt).getTime()) / 60000));
            const p = pageSlider ? pageSlider.value : page;
            await add('readingSessions', { date: today(), bookId: book.id, minutes: mins, pages: Math.max(0, p - page) });
            await saveSettings('reading', { timer: null });
            await savePage(book, p, mins);
            floatXp(10);
            cheer(`📖 ${mins} min read${p > page ? ` · ${p - page} pages` : ''}`);
            changed();
          },
        })
        : button({ label: '▶ Start reading', variant: 'secondary', onClick: async () => { await saveSettings('reading', { timer: { startedAt: new Date().toISOString(), bookId: book.id } }); redraw(); } }),
    ]);
    parts.push(el('section', { className: 'card book-hero' }, [
      el('div', { className: 'book-hero__row' }, [
        ring,
        el('div', { className: 'book-hero__text' }, [
          el('p', { className: 'eyebrow', text: 'Reading now' }),
          el('strong', { className: 'book-hero__title', text: book.title }),
          book.author ? el('span', { className: 'muted', text: book.author }) : null,
          statPill(`🔥 ${D.streak}-day reading streak`, { module: 'reading' }),
        ]),
      ]),
      pageSlider || el('p', { className: 'muted', text: 'Add the number of pages to this book (below) to use the slider.' }),
      save,
      timerRow,
      D.reading.length > 1 ? el('p', { className: 'muted', text: `Also reading: ${D.reading.filter((b) => b !== book).map((b) => b.title).join(', ')}` }) : null,
    ]));
  } else {
    parts.push(card({ title: '📚 Pick your next read', module: 'reading', children: [el('p', { className: 'muted', text: 'Add a book below and set it to "Reading" — it becomes your hero card here with a 1-tap page slider.' })] }));
  }
  // ✨ Quote cards
  const quotes = [...D.quotes].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const titleOf = (id) => D.books.find((b) => b.id === id)?.title || '';
  parts.push(card({
    title: `✨ Quote cards (${quotes.length})`, module: 'reading',
    children: [el('div', { className: 'stack' }, [
      button({ label: '+ Save a quote', variant: 'secondary', block: true, onClick: () => quoteComposer(book) }),
      quotes.length ? el('div', { className: 'quotes' }, quotes.map((q, i) => el('figure', { className: `quote ${TINTS[i % TINTS.length]}` }, [
        el('blockquote', { text: `“${q.text}”` }),
        el('figcaption', { text: [titleOf(q.bookId), q.page ? `p. ${q.page}` : '', formatDate(q.date)].filter(Boolean).join(' · ') }),
        button({
          icon: 'trash', variant: 'ghost', ariaLabel: 'Delete quote',
          onClick: async () => { const r = await remove('quotes', q.id); changed(); toast({ message: 'Quote deleted', actionLabel: 'Undo', onAction: async () => { await restore('quotes', r); changed(); } }); },
        }),
      ]))) : el('p', { className: 'muted', text: 'Collect lines that stay with you. They become pretty cards here.' }),
    ])],
  }));
  return parts;
}

function quoteComposer(book) {
  const sheet = bottomSheet({ title: '✨ Save a quote', module: 'reading' });
  const text = input({ label: 'Quote', type: 'textarea', placeholder: 'The line you want to keep' });
  const page = input({ label: 'Page (optional)', type: 'number', inputmode: 'numeric' });
  sheet.body.append(
    book ? el('p', { className: 'muted', text: `From: ${book.title}` }) : null,
    text, page,
    button({
      label: 'Save quote card', variant: 'primary', block: true,
      onClick: async () => {
        const t = text.input.value.trim();
        if (!t) { text.setError('Type the quote.'); return; }
        await add('quotes', { date: today(), bookId: book?.id || '', text: t.slice(0, 600), page: Number(page.input.value) || null });
        sheet.close();
        floatXp(10);
        cheer('✨ Quote card saved');
        changed();
      },
    }),
  );
  sheet.open();
}

// ---------- ➕ Read composer ----------
export async function composer() {
  const D = await data();
  const book = D.reading[0];
  const sheet = bottomSheet({ title: '📚 Reading', module: 'reading' });
  if (book && Number(book.totalPages)) {
    const pageSlider = slider({ min: 0, max: Number(book.totalPages), step: 1, value: D.pageOf(book), label: book.title, format: (v) => `p. ${v}` });
    sheet.body.append(pageSlider, button({ label: 'Save page', variant: 'primary', block: true, onClick: async () => { await savePage(book, pageSlider.value); sheet.close(); floatXp(10); cheer(await quip('reading')); changed(); } }));
  }
  sheet.body.append(
    button({ label: '✨ Save a quote', variant: 'secondary', block: true, onClick: () => { sheet.close(); quoteComposer(book); } }),
    button({ label: '📖 Start reading timer', variant: 'secondary', block: true, onClick: async () => { if (book) await saveSettings('reading', { timer: { startedAt: new Date().toISOString(), bookId: book.id } }); sheet.close(); location.hash = '#/reading'; changed(); } }),
  );
  sheet.open();
}

