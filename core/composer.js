// ➕ The morphing centre button (RD-3).
// On Home it opens a 2-tap quick-log sheet (pick a space → its quick composer).
// Inside a space it opens that space's own quick composer: a space's index.js can export
// `composer()` which opens its bottom sheet. Spaces without one yet get their add form opened
// and focused instead, so the ➕ always does something useful.
import { el, modules, bottomSheet } from './ui.js';
import { GROUPS, PLUS_LABEL } from './spaces.js';
import { isLocked } from './lock.js';

function currentKey() {
  return location.hash.replace(/^#\/?/, '').split('/')[0];
}

// Scrolls to the first box on the screen and puts the cursor in it.
function focusFirstField() {
  const field = document.querySelector('#app .input:not([type="search"]), #app input:not([type="hidden"]):not([type="search"]):not([type="range"])');
  if (!field) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  field.scrollIntoView({ block: 'center', behavior: 'smooth' });
  field.focus({ preventScroll: true });
}

function openAddForm(key) {
  if (currentKey() === key && location.hash.split('/').length <= 2) { focusFirstField(); return; }
  document.addEventListener('screenready', () => setTimeout(focusFirstField, 50), { once: true });
  location.hash = `#/${key}`;
}

/** The 2-tap "+ Log" sheet from Home: tap a space, then log in its own composer. */
function openUniversal() {
  const sheet = bottomSheet({ title: '✨ Quick log', module: 'home' });
  sheet.body.append(
    el('p', { className: 'muted', text: 'Pick a space. Two taps and it\'s logged.' }),
    ...GROUPS.map((g) => el('section', { className: 'switcher__group' }, [
      el('h3', { className: 'eyebrow', text: g.label }),
      el('div', { className: 'switcher__grid' }, g.spaces.map((key) => el('button', {
        type: 'button', className: `space-tile space-tile--small mod-${key}`,
        onClick: () => { sheet.close(); openComposer(key); },
      }, [
        el('span', { className: 'space-tile__emoji', 'aria-hidden': 'true', text: modules[key].emoji }),
        el('span', { className: 'space-tile__name', text: PLUS_LABEL[key] || modules[key].label }),
      ]))),
    ])),
  );
  sheet.open();
}

/** Open the quick composer for a space ('home' = the universal quick-log sheet). */
export async function openComposer(key) {
  // PRIV-3: a locked space opens its PIN screen first.
  if (modules[key] && isLocked(key)) { location.hash = `#/${key}`; return; }
  if (!modules[key]) { openUniversal(); return; }
  try {
    const mod = await import(`../${key}/index.js`);
    if (typeof mod.composer === 'function') { await mod.composer(); return; }
  } catch (err) {
    console.error(err);
  }
  openAddForm(key);
}
