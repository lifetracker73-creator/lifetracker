// 😄 The humor library (1 Dec 2026). Two parts that always fit together:
//   OPENERS: short, playful lead-ins (memes, puns, Bollywood, movies, series) that suit any small win.
//   ENDINGS: what just happened in the app, one list per moment (water, food, money…).
// Any opener + any ending reads as one line, so every moment has openers × endings different lines
// (well over 10,000 in total), plus the hand-written classics in fx.js. Nothing here is mean or about bodies.

export const OPENERS = [
  'Mogambo khush hua!', 'How\'s the josh? High, sir!', 'All izz well:', 'Picture abhi baaki hai, mere dost —',
  'Pushpa vibes: jhukega nahi —', 'Thalaiva approves:', 'Ek number!', 'Kya baat hai!', 'Bole toh, jhakaas:',
  'Breaking news:', 'Plot twist:', 'Achievement unlocked:', 'Main character energy:', 'No cap,', 'Big if true:',
  'Chef\'s kiss —', 'Certified fresh:', 'This is the way:', 'Sources confirm:', 'In this economy?!',
  'Gandalf says you shall pass:', 'May the force be with you —', 'Hakuna matata:', 'To infinity and beyond:',
  'Houston, we have a win:', 'Yeh dil maange more:', 'Kitne aadmi the? Just you, and you did it:', 'Rasode mein kaun tha? You, winning:',
  'Binod would be proud:', 'Utha le re baba… this win:', 'Don\'t worry, be happy:', 'Elementary, my dear Watson:',
  'Wakanda forever:', 'I am inevitable:', 'Avengers, assemble:', 'You\'re a wizard:', 'Mischief managed:',
  'Just keep swimming:', 'Winter is coming, but so is this:', 'I\'ll be back… for more of this:', 'Bazinga!',
  'How you doin\'?', 'Pivot!', 'Noice.', 'Cool cool cool:', 'Treat yo\' self:', 'Legen… wait for it… dary:',
  'Ah, the classic:', 'Not all heroes wear capes:', 'Simply put:', 'Fun fact:', 'Small step, big vibe:',
  'Swag se karenge sabka swagat:', 'Aal izz well, and also:', 'Chak de!', 'Shabaash!', 'Arre waah!',
  'Mission possible:', 'Stonks 📈:', 'Ctrl + S on this moment:', 'Loading greatness… 100%:', 'Low-key legendary:',
];

export const ENDINGS = {
  mascot: [
    'one tiny win today counts. 🍃', 'your future self is taking notes. ✍️', 'water first, world domination later. 💧',
    'consistency beats intensity. 🐢', 'logging is self-care with a calculator. 🧮', 'you showed up, that\'s the trick. ✨',
    'today is a fresh page. 📄', 'small steps, loud results. 👣', 'the streak believes in you. 🔥', 'progress over perfection. 🌱',
    'breathe in, log out. 😮‍💨', 'you vs you, and you\'re winning. 🏆', 'the app is proud, the buddy is prouder. 🍄',
    'hydrate, nourish, rest, repeat. 🔁', 'one tap now saves ten worries later. 👆', 'be kind to yourself today. 💗',
    'this is your sign to drink some water. 🪧', 'gentle pace, big heart. 🫶', 'your rings are waiting to glow. ⭕',
    'tiny habits, huge plot. 🎬', 'you are the main quest. 🗺️', 'snacks are allowed, so is rest. 🍪',
  ],
  water: [
    'one more glass logged. 💧', 'your kidneys just did a happy dance. 💃', 'hydration level: houseplant that got watered. 🪴',
    'you are basically a cucumber now. 🥒', 'H2-OH YES. 💦', 'water you doing? Winning, apparently. 🌊',
    'sip happens, and it\'s good. 🥤', 'your skin says thank you. ✨', 'the ring just got bluer. 🔵',
    'brain fog: cancelled. 🧠', 'a glass a day keeps the headache away. 🙂', 'tidal wave of good choices. 🌊',
    'you just out-hydrated a camel. 🐪', 'liquid courage, the healthy kind. 💪', 'mermaid mode: on. 🧜',
    'flow state achieved, literally. 〰️', 'your bottle is proud of you. 🍶', 'drop by drop, goal by goal. 💧',
    'aqua-holic and loving it. 💙', 'thirst trap avoided. 😌',
  ],
  waterGoal: [
    'daily water goal complete! 🎉', 'fully hydrated, fully glowing. ✨', 'the ocean called, it\'s jealous. 🌊',
    'goal reached — tap water, tap win. 🏆', '100% hydrated, 0% excuses. 💧', 'your inner plant is thriving. 🌿',
    'hydration hall of fame unlocked. 🏅', 'the water ring is full. 🔵', 'peak cucumber reached. 🥒', 'mission: hydration — accomplished. ✅',
  ],
  food: [
    'meal logged, energy loaded. 🍱', 'fuel in, good vibes out. ⛽', 'dal-icious choice. 🍛', 'roti-tally worth it. 🫓',
    'your plate, your rules. 🍽️', 'nourished and flourishing. 🌸', 'protein says hello. 🥚', 'a bowl full of good decisions. 🥗',
    'snack attack, handled. 🍪', 'tasty and tracked. 📝', 'paneer-fect. 🧀', 'rice to meet you. 🍚', 'chai-ful and tracked. ☕',
    'the calorie counter blinked twice. 👀', 'eat, log, conquer. 🏰', 'food is fuel, and you\'re fuelled. 🔋',
    'your gut sends a thank-you note. 💌', 'colour on the plate, colour in life. 🌈', 'balanced like a perfect thali. 🍽️', 'nom nom, noted. 😋',
  ],
  moneySpend: [
    'spend logged, mindfully. 💸', 'every rupee has a name now. 🏷️', 'wallet lighter, mind clearer. 🧘', 'budget boss move. 💼',
    'money tracked is money understood. 📊', 'the paise are accounted for. 🪙', 'UPI-ed and noted. 📲', 'spent with intention. 🎯',
    'treat yo\'self, within limits. 🎁', 'financial glow-up in progress. ✨', 'receipt? Nope — recorded. 🧾', 'cash flow, chill flow. 🌊',
    'your future self nods. 👍', 'no mystery spends here. 🔍', 'smart money moves only. 🧠', 'chai budget: respected. ☕',
  ],
  moneyNoSpend: [
    '₹0 spent today! 🎉', 'no-spend day unlocked. 🔓', 'the wallet is taking a nap. 😴', 'savings just did a backflip. 🤸',
    'zero spent, hero sent. 🦸', 'your piggy bank says oink of approval. 🐷', 'frugal and fabulous. 💅', 'resist mode: legendary. 🛡️',
  ],
  moneyIncome: [
    'money in! 💰', 'cha-ching! 🔔', 'the bank balance is smiling. 😊', 'payday energy. ⚡', 'income logged, dreams funded. 🌠',
    'cashflow positive vibes. 📈', 'your hard work just paid off. 🏆', 'rupees reporting for duty. 🫡',
  ],
  moneyJar: [
    'savings jar topped up. 🏺', 'future-you just did a happy dance. 💃', 'compounding looks good on you. 📈',
    'a little more for the dream. ✈️', 'jar goals getting real. 🎯', 'saved, not spent — iconic. 💎',
  ],
  moneyResisted: [
    'impulse defeated, {amt} saved. 🧊', 'the cool-off worked! 😎', 'you waited, you won. ⏳', 'wishlist 0, wallet 1. 🥊',
    'saved {amt} for future-you. 🌱', 'self-control level: monk. 🧘',
  ],
  taskDone: [
    'task crossed off. ✅', 'one less tab open in your brain. 🧠', 'done and dusted. 🧹', 'productivity unlocked. 🔓',
    'to-do just became ta-da. 🎉', 'check! ✔️', 'the list got shorter, you got stronger. 💪', 'handled like a pro. 🧑‍💼',
    'boss level: cleared. 👾', 'that felt good, right? 😌', 'momentum is a beautiful thing. 🏃', 'another one bites the dust. 🎸',
  ],
  taskFrog: [
    'the big frog is eaten! 🐸', 'hardest task first — legend. 🏆', 'the rest of the day is downhill. 🛷',
    'frog: devoured. Day: conquered. 👑', 'you ate that (the frog). 🍽️', 'nothing can scare you now. 🦁',
  ],
  sleepBed: [
    'powering down. 🌙', 'airplane mode for humans. ✈️', 'sweet dreams, see you at sunrise. 🌅', 'pillow, assemble. 🛏️',
    'the night shift belongs to your dreams. 💭', 'recharge mode: on. 🔋', 'good night, and good luck. 🌌', 'Zzz loading… 😴',
  ],
  sleepWake: [
    'good morning, sunshine! ☀️', 'back online. 🟢', 'rise and shine, champion. 🌞', 'battery recharged. 🔋',
    'new day, new Aura points. ✨', 'coffee first, world later. ☕', 'the alarm lost, you won. ⏰',
  ],
  skincare: [
    'routine complete, glow loading. ✨', 'skin barrier: protected. 🛡️', 'moisturised and unbothered. 💧', 'SPF is the real superhero. 🦸',
    'glow-up in progress. 🌟', 'skin-tastic. 💆', 'self-care, served fresh. 🍃', 'your face says thanks. 😊',
  ],
  skinMood: [
    'skin check saved. 🪞', 'honest check-ins beat perfect skin. 💗', 'every skin day is a valid day. 🌤️', 'noted with kindness. 🌸',
  ],
  gymSet: [
    'set done, rest up. ⏱️', 'gravity 0, you 1. 🏋️', 'muscles are taking notes. 💪', 'rep-utation growing. 📈',
    'cue the training montage. 🎵', 'one more rep closer to strong. 🔥', 'sweat now, shine later. 💦', 'lift, log, legend. 🏆',
  ],
  gymPR: [
    'NEW PR! 🏆', 'personal record smashed. 💥', 'stronger than yesterday. 💪', 'the bar didn\'t stand a chance. 🏋️',
    'record books updated. 📖', 'heavier, happier, healthier. 🎉',
  ],
  weight: [
    'weigh-in logged, calmly. ⚖️', 'the 7-day average is the real plot. 📈', 'numbers inform, they don\'t define. 💗',
    'steady trend wins the season. 🌿', 'data, not drama. 📊', 'scale checked, peace kept. ☮️',
  ],
  meds: [
    'medicines taken. 💊', 'pill box cleared. ✅', 'health on schedule. ⏰', 'future-you says thank you. 💌', 'care, delivered. 🩺',
  ],
  medical: [
    'visit logged. 🩺', 'records tidy, mind calm. 🗂️', 'your next doctor chat just got easier. 💬', 'health admin: done. ✅',
  ],
  reading: [
    'pages turned, brain thanked. 📚', 'chose pages over scrolling — iconic. 📖', 'bookworm level up. 🐛', 'plot thickening. 🧐',
    'one chapter closer to wise. 🦉', 'reading streak glowing. 🔥', 'words in, wisdom out. 💡',
  ],
  period: [
    'logged, calm and simple. 🌸', 'noted — take care of yourself. 💗', 'your calendar is up to date. 🗓️', 'gentle check-in saved. 🌷',
  ],
  findout: [
    'data point collected. 🧪', 'science, but make it you. 🔬', 'N = 1 and that one is awesome. 🌟', 'curiosity fed. 🧠', 'hypothesis in progress. 📋',
  ],
  philosophy: [
    'thought saved. ⚫', 'reflection vaulted for future-you. 🗝️', 'deep thoughts, light heart. 🕊️', 'wisdom, journaled. 📜', 'mind decluttered. 🧘',
  ],
  brainDump: [
    '{n} spaces in one shot! 🔥', '{n}x combo! 🎮', 'one sentence, {n} logs — efficient. ⚡', 'multitasking queen/king: {n} spaces. 👑',
    '{n} birds, one text. 🐦', 'speed-run complete: {n} spaces. 🏁',
  ],
  lowBattery: [
    'rest mode on, streak protected 🛡️', 'low battery is still a battery. 🪫', 'today, gentle is enough. 🌿', 'zero guilt, full shield. 🛡️',
  ],
  receiptFooter: [
    'THANK YOU FOR SHOWING UP.', 'SEE YOU TOMORROW, LEGEND.', 'SMALL STEPS, BIG STORY.', 'COME BACK FOR MORE GOOD DAYS.',
  ],
  levelUp: [
    'LEVEL UP! 🆙', 'new level, same lovely you. ✨', 'aura upgraded. 🌈', 'you\'ve grown — officially. 📏',
  ],
  shield: [
    'Grace Shield used, streak safe. 🛡️', 'one missed day, zero drama. 🛡️', 'the shield has your back. 🛡️',
  ],
};

/** How many different lines a moment has (openers × endings). */
export const countFor = (group) => (ENDINGS[group] ? OPENERS.length * ENDINGS[group].length : 0);
/** The i-th line of a moment (no list is ever built, so this stays light). */
export function lineFor(group, i) {
  const ends = ENDINGS[group];
  if (!ends) return '';
  const o = OPENERS[Math.floor(i / ends.length) % OPENERS.length];
  const e = ends[i % ends.length];
  // Receipts are printed in capitals.
  return group === 'receiptFooter' ? `“${o.toUpperCase()} ${e}”` : `${o} ${e}`;
}
