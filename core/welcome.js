// 👋 First-time welcome (REFINE-4): the very first time the app opens, only the 🍄 buddy shows.
// It asks "Hey there! What's your good name?", then what you'd like to call it (or Skip),
// and then Home appears. Your name is saved in the same place as Settings → 👋 You, with
// `welcomed: true` so the welcome never comes back (even if you clear your name later).

import { el, button, input } from './ui.js';
import { getSettings, saveSettings } from './storage.js';
import { buddy, setBuddyName } from './buddy.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** True when this phone hasn't been welcomed yet (no welcome note and no name saved). */
export async function needsWelcome() {
  const profile = await getSettings('profile', { name: '', welcomed: false });
  return !profile.welcomed && !(profile.name || '').trim();
}

/** Shows the welcome screen; resolves once it's finished and gone. */
export function welcome() {
  return new Promise((resolve) => {
    const friend = buddy({ size: 160, face: 'happy' });
    friend.setAttribute('aria-hidden', 'true');
    const bubble = el('p', { className: 'welcome__bubble', 'aria-live': 'polite' });
    const formBox = el('div', { className: 'welcome__form' });
    const screen = el('section', { className: 'welcome', 'aria-label': 'Welcome' }, [
      bubble,
      el('div', { className: 'welcome__buddy' }, [
        friend,
        el('span', { className: 'welcome__wave', 'aria-hidden': 'true', text: '👋' }),
      ]),
      formBox,
    ]);
    document.body.append(screen);
    requestAnimationFrame(() => friend.hop());

    // 1 Dec 2026: the buddy "talks": its mouth opens and closes while a line appears.
    let talking = null;
    const say = (text, { talk = true } = {}) => {
      bubble.textContent = text;
      clearInterval(talking);
      if (!talk || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      let open = false;
      let n = 0;
      talking = setInterval(() => {
        open = !open;
        friend.setFace(open ? 'happy' : 'calm');
        n += 1;
        if (n > Math.min(14, 4 + text.length / 6)) { clearInterval(talking); friend.setFace('happy'); }
      }, 160);
    };
    const clean = (value) => value.trim().replace(/\s+/g, ' ');

    // A name box with a button that only wakes up once something is typed.
    function nameForm({ label, placeholder, maxLength, autocomplete, submitLabel, onSave, skip }) {
      const field = input({ label, name: 'name', placeholder });
      field.input.maxLength = maxLength;
      if (autocomplete) field.input.setAttribute('autocomplete', autocomplete);
      const go = button({ label: submitLabel, variant: 'primary', type: 'submit', block: true, disabled: true });
      field.input.addEventListener('input', () => { go.disabled = !clean(field.input.value); });
      const form = el('form', { className: 'stack', novalidate: true }, [
        field,
        go,
        skip ? button({ label: 'Skip', variant: 'ghost', block: true, onClick: skip }) : null,
      ]);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = clean(field.input.value);
        if (!name) return;
        go.disabled = true;
        onSave(name);
      });
      formBox.replaceChildren(form);
      setTimeout(() => field.input.focus(), 300);
    }

    async function finish() {
      formBox.replaceChildren();
      await wait(1400);
      screen.classList.add('welcome--out');
      await wait(350);
      screen.remove();
      resolve();
    }

    function askBuddyName(yourName) {
      say(`Nice to meet you, ${yourName}! 🌸 And what would you like to call me?`);
      nameForm({
        label: "Buddy's name",
        placeholder: 'e.g. Mochi',
        maxLength: 20,
        submitLabel: 'Save name ✨',
        onSave: async (name) => {
          await setBuddyName(name);
          await celebrateWelcome(yourName, `I'm ${name} now 🍄`);
        },
        skip: async () => {
          await celebrateWelcome(yourName, 'You can name me later in 🍄 Me.');
        },
      });
    }

    // A huge smile and a little dance, then "Welcome, <name>!".
    async function celebrateWelcome(yourName, extra) {
      formBox.replaceChildren();
      friend.setFace('happy');
      screen.classList.add('welcome--dance');
      say(`Welcome, ${yourName}! 🎉 ${extra}`);
      friend.hop();
      await wait(2200);
      await finish();
    }

    // First: a cheerful wave and "Hi!", with the mouth moving, then the name question.
    (async () => {
      say('Hi! 👋', { talk: true });
      await wait(1500);
      say("Hi! 👋 What's your good name?");
    })();
    nameForm({
      label: 'Your name',
      placeholder: 'e.g. Asha',
      maxLength: 30,
      autocomplete: 'given-name',
      submitLabel: "Let's go ✨",
      onSave: async (name) => {
        await saveSettings('profile', { name, welcomed: true });
        friend.hop();
        formBox.replaceChildren();
        say(`Nice to meet you, ${name}! 🌸`);
        await wait(1300);
        askBuddyName(name);
      },
    });
  });
}
