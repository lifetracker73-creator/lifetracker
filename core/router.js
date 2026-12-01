// Lifetracker screen switcher (CORE-3).
// Each screen has its own address after the "#": "#/" is home, "#/water" is the water module,
// "#/water/history" is a deeper water screen. The phone's Back button and refresh both work.
//
// A module's screens live in "<module>/index.js", which exports:
//   export function render(root, { path }) { ... }
// `root` is an empty box to put the screen into. `path` is the rest of the address as a list,
// e.g. ['history'] for "#/water/history". The module file loads only when first opened.

import { modules, emptyState } from './ui.js';
import { screenBuddy } from './buddy.js';
import { isLocked, unlockScreen } from './lock.js';

/** The current address without "#/", split into parts. "#/water/history" -> ['water', 'history'] */
export function currentPath() {
  return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

/** Go to a screen. navigate('water') or navigate('water/history') or navigate('') for home. */
export function navigate(path = '') {
  location.hash = `#/${path}`;
}

/**
 * Start switching screens.
 * outlet: the element screens are drawn into.
 * home: function(root) that draws the home screen.
 * onChange: function(name) called before each screen is drawn ('home' or a module key).
 * screens: extra screens that aren't modules, e.g. { settings: () => import('./settings.js') }.
 */
export function startRouter({ outlet, home, onChange, screens = {} }) {
  let latest = 0;

  async function show() {
    const ticket = ++latest;
    const [name, ...rest] = currentPath();

    if (name && !modules[name] && !screens[name]) {
      // Unknown address: quietly go home instead.
      history.replaceState(null, '', '#/');
      return show();
    }

    let render = home;
    let failed = false;
    if (name) {
      try {
        render = (screens[name] ? await screens[name]() : await import(`../${name}/index.js`)).render;
      } catch (err) {
        console.error(err);
        failed = err;
      }
    }
    if (ticket !== latest) return; // the user already moved to another screen

    onChange?.(name || 'home');
    outlet.replaceChildren();
    window.scrollTo(0, 0);
    if (failed) {
      outlet.append(brokenScreen("Couldn't open this screen", failed));
      return;
    }
    // 🍄 A module screen starts with the buddy in that module's outfit (REFINE-3).
    // PRIV-3: a PIN-locked space asks for the PIN first.
    if (isLocked(name)) {
      await unlockScreen(outlet, name);
      if (ticket !== latest) return;
    }
    if (modules[name]) outlet.append(screenBuddy(name));
    try {
      await render(outlet, { path: rest });
    } catch (err) {
      console.error(err);
      outlet.replaceChildren(brokenScreen('Something went wrong', err));
      return;
    }
    // RD-3: tell the ➕ button the screen is drawn (it may want to open the add form on it).
    if (ticket === latest) document.dispatchEvent(new CustomEvent('screenready', { detail: name || 'home' }));
  }

  window.addEventListener('hashchange', show);
  return show();
}

// 1 Dec 2026: when a screen can't be drawn, the app first tries to fetch its newest version by itself (an
// older saved copy is the usual cause). If that doesn't help, it shows the error and a "🔄 Repair app" button
// that clears only the saved copy of the app files (never your entries) and reloads.
let triedUpdate = false;
async function tryUpdate() {
  if (triedUpdate || !('serviceWorker' in navigator)) return;
  triedUpdate = true;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    await reg.update();
    const worker = reg.waiting || reg.installing;
    if (!worker) return;
    const go = () => { worker.postMessage('SKIP_WAITING'); };
    if (worker.state === 'installed') go(); else worker.addEventListener('statechange', () => { if (worker.state === 'installed') go(); });
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  } catch (err) { console.error(err); }
}

export async function repairApp() {
  try {
    for (const reg of await navigator.serviceWorker?.getRegistrations?.() || []) await reg.unregister();
    for (const key of await caches.keys()) await caches.delete(key);
  } catch (err) { console.error(err); }
  location.reload();
}

function brokenScreen(title, err) {
  tryUpdate();
  const box = emptyState({ emoji: '😿', title, text: 'Getting the newest version… If this stays, tap Repair app. Your entries are safe.' });
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn--primary';
  btn.textContent = '🔄 Repair app';
  btn.addEventListener('click', repairApp);
  const detail = document.createElement('p');
  detail.className = 'muted broken__detail';
  detail.textContent = `Details: ${err?.name || 'Error'} — ${String(err?.message || err || '').slice(0, 160)}`;
  box.append(btn, detail);
  return box;
}
