// 🏋️ Built-in exercise library (GYM-8). Part of the app code: works offline, never saved, synced or backed up.
// Names and categories only (no descriptions or pictures).
// Each row: [id, name, muscle, equipment, type].
// RULE: an id is fixed forever. Never rename or reuse one; to drop an exercise, delete its row.

export const MUSCLES = [
  ['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['arms', 'Arms'],
  ['legs', 'Legs'], ['glutes', 'Glutes'], ['core', 'Core'], ['full', 'Full body'],
];
export const EQUIPMENT = [
  ['machine', 'Gym machine'], ['barbell', 'Barbell'], ['dumbbell', 'Dumbbell'],
  ['bodyweight', 'Bodyweight'], ['none', 'None'],
];
export const TYPES = [['strength', 'Strength'], ['cardio', 'Cardio'], ['yoga', 'Yoga'], ['sport', 'Sport']];

const ROWS = [
  // ---- chest ----
  ['bx-bench-press', 'Barbell bench press', 'chest', 'barbell', 'strength'],
  ['bx-incline-bench-press', 'Incline barbell bench press', 'chest', 'barbell', 'strength'],
  ['bx-decline-bench-press', 'Decline barbell bench press', 'chest', 'barbell', 'strength'],
  ['bx-db-bench-press', 'Dumbbell bench press', 'chest', 'dumbbell', 'strength'],
  ['bx-incline-db-press', 'Incline dumbbell press', 'chest', 'dumbbell', 'strength'],
  ['bx-db-fly', 'Dumbbell fly', 'chest', 'dumbbell', 'strength'],
  ['bx-incline-db-fly', 'Incline dumbbell fly', 'chest', 'dumbbell', 'strength'],
  ['bx-db-pullover', 'Dumbbell pullover', 'chest', 'dumbbell', 'strength'],
  ['bx-chest-press-machine', 'Chest press machine', 'chest', 'machine', 'strength'],
  ['bx-pec-deck', 'Pec deck', 'chest', 'machine', 'strength'],
  ['bx-cable-crossover', 'Cable crossover', 'chest', 'machine', 'strength'],
  ['bx-push-up', 'Push-up', 'chest', 'bodyweight', 'strength'],
  ['bx-incline-push-up', 'Incline push-up', 'chest', 'bodyweight', 'strength'],
  ['bx-decline-push-up', 'Decline push-up', 'chest', 'bodyweight', 'strength'],
  ['bx-wide-push-up', 'Wide push-up', 'chest', 'bodyweight', 'strength'],
  ['bx-knee-push-up', 'Knee push-up', 'chest', 'bodyweight', 'strength'],
  ['bx-chest-dip', 'Chest dip', 'chest', 'bodyweight', 'strength'],

  // ---- back ----
  ['bx-deadlift', 'Deadlift', 'back', 'barbell', 'strength'],
  ['bx-barbell-row', 'Barbell row', 'back', 'barbell', 'strength'],
  ['bx-pendlay-row', 'Pendlay row', 'back', 'barbell', 'strength'],
  ['bx-t-bar-row', 'T-bar row', 'back', 'barbell', 'strength'],
  ['bx-rack-pull', 'Rack pull', 'back', 'barbell', 'strength'],
  ['bx-barbell-shrug', 'Barbell shrug', 'back', 'barbell', 'strength'],
  ['bx-one-arm-db-row', 'One-arm dumbbell row', 'back', 'dumbbell', 'strength'],
  ['bx-chest-supported-row', 'Chest-supported dumbbell row', 'back', 'dumbbell', 'strength'],
  ['bx-db-shrug', 'Dumbbell shrug', 'back', 'dumbbell', 'strength'],
  ['bx-lat-pulldown', 'Lat pulldown', 'back', 'machine', 'strength'],
  ['bx-close-grip-pulldown', 'Close-grip lat pulldown', 'back', 'machine', 'strength'],
  ['bx-seated-cable-row', 'Seated cable row', 'back', 'machine', 'strength'],
  ['bx-straight-arm-pulldown', 'Straight-arm pulldown', 'back', 'machine', 'strength'],
  ['bx-assisted-pull-up', 'Assisted pull-up machine', 'back', 'machine', 'strength'],
  ['bx-back-extension', 'Back extension', 'back', 'machine', 'strength'],
  ['bx-pull-up', 'Pull-up', 'back', 'bodyweight', 'strength'],
  ['bx-chin-up', 'Chin-up', 'back', 'bodyweight', 'strength'],
  ['bx-inverted-row', 'Inverted row', 'back', 'bodyweight', 'strength'],
  ['bx-superman', 'Superman', 'back', 'bodyweight', 'strength'],

  // ---- shoulders ----
  ['bx-overhead-press', 'Overhead press', 'shoulders', 'barbell', 'strength'],
  ['bx-upright-row', 'Upright row', 'shoulders', 'barbell', 'strength'],
  ['bx-db-shoulder-press', 'Seated dumbbell shoulder press', 'shoulders', 'dumbbell', 'strength'],
  ['bx-arnold-press', 'Arnold press', 'shoulders', 'dumbbell', 'strength'],
  ['bx-lateral-raise', 'Dumbbell lateral raise', 'shoulders', 'dumbbell', 'strength'],
  ['bx-front-raise', 'Dumbbell front raise', 'shoulders', 'dumbbell', 'strength'],
  ['bx-rear-delt-fly', 'Rear delt fly', 'shoulders', 'dumbbell', 'strength'],
  ['bx-shoulder-press-machine', 'Shoulder press machine', 'shoulders', 'machine', 'strength'],
  ['bx-lateral-raise-machine', 'Lateral raise machine', 'shoulders', 'machine', 'strength'],
  ['bx-reverse-pec-deck', 'Reverse pec deck', 'shoulders', 'machine', 'strength'],
  ['bx-face-pull', 'Face pull', 'shoulders', 'machine', 'strength'],
  ['bx-cable-lateral-raise', 'Cable lateral raise', 'shoulders', 'machine', 'strength'],
  ['bx-pike-push-up', 'Pike push-up', 'shoulders', 'bodyweight', 'strength'],

  // ---- arms ----
  ['bx-barbell-curl', 'Barbell curl', 'arms', 'barbell', 'strength'],
  ['bx-ez-bar-curl', 'EZ-bar curl', 'arms', 'barbell', 'strength'],
  ['bx-reverse-curl', 'Reverse curl', 'arms', 'barbell', 'strength'],
  ['bx-skull-crusher', 'Skull crusher', 'arms', 'barbell', 'strength'],
  ['bx-close-grip-bench', 'Close-grip bench press', 'arms', 'barbell', 'strength'],
  ['bx-db-curl', 'Dumbbell curl', 'arms', 'dumbbell', 'strength'],
  ['bx-hammer-curl', 'Hammer curl', 'arms', 'dumbbell', 'strength'],
  ['bx-concentration-curl', 'Concentration curl', 'arms', 'dumbbell', 'strength'],
  ['bx-incline-db-curl', 'Incline dumbbell curl', 'arms', 'dumbbell', 'strength'],
  ['bx-db-tricep-extension', 'Dumbbell overhead tricep extension', 'arms', 'dumbbell', 'strength'],
  ['bx-db-kickback', 'Dumbbell kickback', 'arms', 'dumbbell', 'strength'],
  ['bx-wrist-curl', 'Wrist curl', 'arms', 'dumbbell', 'strength'],
  ['bx-preacher-curl-machine', 'Preacher curl machine', 'arms', 'machine', 'strength'],
  ['bx-cable-curl', 'Cable curl', 'arms', 'machine', 'strength'],
  ['bx-tricep-pushdown', 'Tricep pushdown', 'arms', 'machine', 'strength'],
  ['bx-cable-overhead-extension', 'Overhead cable tricep extension', 'arms', 'machine', 'strength'],
  ['bx-bench-dip', 'Bench dip', 'arms', 'bodyweight', 'strength'],
  ['bx-diamond-push-up', 'Diamond push-up', 'arms', 'bodyweight', 'strength'],

  // ---- legs ----
  ['bx-back-squat', 'Back squat', 'legs', 'barbell', 'strength'],
  ['bx-front-squat', 'Front squat', 'legs', 'barbell', 'strength'],
  ['bx-romanian-deadlift', 'Romanian deadlift', 'legs', 'barbell', 'strength'],
  ['bx-barbell-lunge', 'Barbell lunge', 'legs', 'barbell', 'strength'],
  ['bx-goblet-squat', 'Goblet squat', 'legs', 'dumbbell', 'strength'],
  ['bx-bulgarian-split-squat', 'Bulgarian split squat', 'legs', 'dumbbell', 'strength'],
  ['bx-db-lunge', 'Dumbbell lunge', 'legs', 'dumbbell', 'strength'],
  ['bx-db-step-up', 'Dumbbell step-up', 'legs', 'dumbbell', 'strength'],
  ['bx-db-romanian-deadlift', 'Dumbbell Romanian deadlift', 'legs', 'dumbbell', 'strength'],
  ['bx-leg-press', 'Leg press', 'legs', 'machine', 'strength'],
  ['bx-hack-squat', 'Hack squat machine', 'legs', 'machine', 'strength'],
  ['bx-smith-squat', 'Smith machine squat', 'legs', 'machine', 'strength'],
  ['bx-leg-extension', 'Leg extension', 'legs', 'machine', 'strength'],
  ['bx-lying-leg-curl', 'Lying leg curl', 'legs', 'machine', 'strength'],
  ['bx-seated-leg-curl', 'Seated leg curl', 'legs', 'machine', 'strength'],
  ['bx-hip-adduction', 'Hip adduction machine', 'legs', 'machine', 'strength'],
  ['bx-standing-calf-raise', 'Standing calf raise machine', 'legs', 'machine', 'strength'],
  ['bx-seated-calf-raise', 'Seated calf raise machine', 'legs', 'machine', 'strength'],
  ['bx-bodyweight-squat', 'Bodyweight squat', 'legs', 'bodyweight', 'strength'],
  ['bx-walking-lunge', 'Walking lunge', 'legs', 'bodyweight', 'strength'],
  ['bx-jump-squat', 'Jump squat', 'legs', 'bodyweight', 'strength'],
  ['bx-wall-sit', 'Wall sit', 'legs', 'bodyweight', 'strength'],
  ['bx-calf-raise', 'Calf raise', 'legs', 'bodyweight', 'strength'],

  // ---- glutes ----
  ['bx-hip-thrust', 'Hip thrust', 'glutes', 'barbell', 'strength'],
  ['bx-sumo-deadlift', 'Sumo deadlift', 'glutes', 'barbell', 'strength'],
  ['bx-cable-kickback', 'Cable kickback', 'glutes', 'machine', 'strength'],
  ['bx-hip-abduction', 'Hip abduction machine', 'glutes', 'machine', 'strength'],
  ['bx-glute-bridge', 'Glute bridge', 'glutes', 'bodyweight', 'strength'],
  ['bx-single-leg-bridge', 'Single-leg glute bridge', 'glutes', 'bodyweight', 'strength'],
  ['bx-donkey-kick', 'Donkey kick', 'glutes', 'bodyweight', 'strength'],
  ['bx-fire-hydrant', 'Fire hydrant', 'glutes', 'bodyweight', 'strength'],

  // ---- core ----
  ['bx-cable-crunch', 'Cable crunch', 'core', 'machine', 'strength'],
  ['bx-ab-crunch-machine', 'Ab crunch machine', 'core', 'machine', 'strength'],
  ['bx-plank', 'Plank', 'core', 'bodyweight', 'strength'],
  ['bx-side-plank', 'Side plank', 'core', 'bodyweight', 'strength'],
  ['bx-crunch', 'Crunch', 'core', 'bodyweight', 'strength'],
  ['bx-sit-up', 'Sit-up', 'core', 'bodyweight', 'strength'],
  ['bx-bicycle-crunch', 'Bicycle crunch', 'core', 'bodyweight', 'strength'],
  ['bx-leg-raise', 'Leg raise', 'core', 'bodyweight', 'strength'],
  ['bx-hanging-leg-raise', 'Hanging leg raise', 'core', 'bodyweight', 'strength'],
  ['bx-russian-twist', 'Russian twist', 'core', 'bodyweight', 'strength'],
  ['bx-v-up', 'V-up', 'core', 'bodyweight', 'strength'],
  ['bx-flutter-kicks', 'Flutter kicks', 'core', 'bodyweight', 'strength'],
  ['bx-dead-bug', 'Dead bug', 'core', 'bodyweight', 'strength'],
  ['bx-bird-dog', 'Bird dog', 'core', 'bodyweight', 'strength'],

  // ---- full body strength ----
  ['bx-power-clean', 'Power clean', 'full', 'barbell', 'strength'],
  ['bx-clean-and-press', 'Clean and press', 'full', 'barbell', 'strength'],
  ['bx-db-thruster', 'Dumbbell thruster', 'full', 'dumbbell', 'strength'],
  ['bx-db-snatch', 'Dumbbell snatch', 'full', 'dumbbell', 'strength'],
  ['bx-farmers-walk', "Farmer's walk", 'full', 'dumbbell', 'strength'],

  // ---- cardio ----
  ['bx-treadmill-run', 'Treadmill running', 'legs', 'machine', 'cardio'],
  ['bx-incline-walk', 'Incline treadmill walk', 'legs', 'machine', 'cardio'],
  ['bx-stationary-bike', 'Stationary bike', 'legs', 'machine', 'cardio'],
  ['bx-stair-climber', 'Stair climber machine', 'legs', 'machine', 'cardio'],
  ['bx-elliptical', 'Elliptical', 'full', 'machine', 'cardio'],
  ['bx-rowing-machine', 'Rowing machine', 'full', 'machine', 'cardio'],
  ['bx-burpee', 'Burpee', 'full', 'bodyweight', 'cardio'],
  ['bx-jumping-jacks', 'Jumping jacks', 'full', 'bodyweight', 'cardio'],
  ['bx-mountain-climber', 'Mountain climber', 'core', 'bodyweight', 'cardio'],
  ['bx-high-knees', 'High knees', 'legs', 'bodyweight', 'cardio'],
  ['bx-brisk-walking', 'Brisk walking', 'legs', 'none', 'cardio'],
  ['bx-walking', 'Walking', 'legs', 'none', 'cardio'],
  ['bx-jogging', 'Jogging', 'legs', 'none', 'cardio'],
  ['bx-running', 'Running', 'legs', 'none', 'cardio'],
  ['bx-cycling', 'Cycling', 'legs', 'none', 'cardio'],
  ['bx-stair-climbing', 'Stair climbing', 'legs', 'none', 'cardio'],
  ['bx-trekking', 'Trekking', 'legs', 'none', 'cardio'],
  ['bx-skipping', 'Skipping', 'full', 'none', 'cardio'],
  ['bx-swimming', 'Swimming', 'full', 'none', 'cardio'],
  ['bx-dance', 'Dance', 'full', 'none', 'cardio'],
  ['bx-zumba', 'Zumba', 'full', 'none', 'cardio'],
  ['bx-aerobics', 'Aerobics', 'full', 'none', 'cardio'],

  // ---- yoga ----
  ['bx-surya-namaskar', 'Surya Namaskar', 'full', 'none', 'yoga'],
  ['bx-tadasana', 'Tadasana (mountain pose)', 'full', 'none', 'yoga'],
  ['bx-vrikshasana', 'Vrikshasana (tree pose)', 'legs', 'none', 'yoga'],
  ['bx-trikonasana', 'Trikonasana (triangle pose)', 'legs', 'none', 'yoga'],
  ['bx-virabhadrasana', 'Virabhadrasana (warrior pose)', 'legs', 'none', 'yoga'],
  ['bx-utkatasana', 'Utkatasana (chair pose)', 'legs', 'none', 'yoga'],
  ['bx-adho-mukha-svanasana', 'Adho Mukha Svanasana (downward dog)', 'full', 'none', 'yoga'],
  ['bx-bhujangasana', 'Bhujangasana (cobra pose)', 'back', 'none', 'yoga'],
  ['bx-dhanurasana', 'Dhanurasana (bow pose)', 'back', 'none', 'yoga'],
  ['bx-ustrasana', 'Ustrasana (camel pose)', 'back', 'none', 'yoga'],
  ['bx-marjaryasana', 'Marjaryasana (cat-cow)', 'back', 'none', 'yoga'],
  ['bx-balasana', "Balasana (child's pose)", 'back', 'none', 'yoga'],
  ['bx-paschimottanasana', 'Paschimottanasana (seated forward bend)', 'back', 'none', 'yoga'],
  ['bx-halasana', 'Halasana (plough pose)', 'back', 'none', 'yoga'],
  ['bx-matsyasana', 'Matsyasana (fish pose)', 'chest', 'none', 'yoga'],
  ['bx-sarvangasana', 'Sarvangasana (shoulder stand)', 'shoulders', 'none', 'yoga'],
  ['bx-setu-bandhasana', 'Setu Bandhasana (bridge pose)', 'glutes', 'none', 'yoga'],
  ['bx-naukasana', 'Naukasana (boat pose)', 'core', 'none', 'yoga'],
  ['bx-kapalbhati', 'Kapalbhati', 'core', 'none', 'yoga'],
  ['bx-anulom-vilom', 'Anulom Vilom', 'full', 'none', 'yoga'],
  ['bx-vajrasana', 'Vajrasana', 'full', 'none', 'yoga'],
  ['bx-padmasana', 'Padmasana (lotus pose)', 'full', 'none', 'yoga'],
  ['bx-shavasana', 'Shavasana', 'full', 'none', 'yoga'],

  // ---- sport ----
  ['bx-cricket', 'Cricket', 'full', 'none', 'sport'],
  ['bx-badminton', 'Badminton', 'full', 'none', 'sport'],
  ['bx-football', 'Football', 'full', 'none', 'sport'],
  ['bx-table-tennis', 'Table tennis', 'full', 'none', 'sport'],
  ['bx-tennis', 'Tennis', 'full', 'none', 'sport'],
  ['bx-basketball', 'Basketball', 'full', 'none', 'sport'],
  ['bx-volleyball', 'Volleyball', 'full', 'none', 'sport'],
  ['bx-hockey', 'Hockey', 'full', 'none', 'sport'],
  ['bx-kabaddi', 'Kabaddi', 'full', 'none', 'sport'],
  ['bx-kho-kho', 'Kho-kho', 'full', 'none', 'sport'],
];

// Ready-made routines (GYM-10). `type` is the workout type name. Items: [exercise id, sets, reps] for strength,
// [exercise id, minutes] for cardio / yoga / sport. Suggested numbers only; change them to suit you.
// Strength items also get a rep range from READY_RANGES (GYM-14), picked by their suggested reps.
export const READY_RANGES = { 5: [5, 8], 8: [8, 12], 10: [8, 12], 12: [12, 15], 15: [15, 20], 20: [20, 25] };
export const ROUTINES = [
  {
    id: 'br-beginner-full-body', name: 'Beginner full-body', group: 'Beginner', type: 'Strength',
    items: [
      ['bx-goblet-squat', 3, 10], ['bx-db-bench-press', 3, 10], ['bx-lat-pulldown', 3, 10],
      ['bx-db-shoulder-press', 3, 10], ['bx-db-romanian-deadlift', 3, 10], ['bx-dead-bug', 3, 10],
    ],
  },
  {
    id: 'br-push', name: 'Push day', group: 'Push / Pull / Legs', type: 'Strength',
    items: [
      ['bx-bench-press', 4, 8], ['bx-incline-db-press', 3, 10], ['bx-overhead-press', 3, 8],
      ['bx-lateral-raise', 3, 12], ['bx-tricep-pushdown', 3, 12], ['bx-cable-overhead-extension', 3, 12],
    ],
  },
  {
    id: 'br-pull', name: 'Pull day', group: 'Push / Pull / Legs', type: 'Strength',
    items: [
      ['bx-deadlift', 3, 5], ['bx-lat-pulldown', 3, 10], ['bx-barbell-row', 3, 8],
      ['bx-seated-cable-row', 3, 10], ['bx-face-pull', 3, 15], ['bx-barbell-curl', 3, 10], ['bx-hammer-curl', 3, 12],
    ],
  },
  {
    id: 'br-legs', name: 'Legs day', group: 'Push / Pull / Legs', type: 'Strength',
    items: [
      ['bx-back-squat', 4, 8], ['bx-romanian-deadlift', 3, 10], ['bx-leg-press', 3, 12],
      ['bx-lying-leg-curl', 3, 12], ['bx-walking-lunge', 3, 12], ['bx-standing-calf-raise', 4, 15],
    ],
  },
  {
    id: 'br-home', name: 'Home workout (no equipment)', group: 'Home', type: 'Strength',
    items: [
      ['bx-jumping-jacks', 5], ['bx-bodyweight-squat', 3, 15], ['bx-push-up', 3, 10], ['bx-glute-bridge', 3, 15],
      ['bx-walking-lunge', 3, 12], ['bx-superman', 3, 12], ['bx-bicycle-crunch', 3, 20], ['bx-mountain-climber', 3],
    ],
  },
  {
    id: 'br-yoga-flow', name: 'Yoga flow', group: 'Yoga', type: 'Yoga',
    items: [
      ['bx-surya-namaskar', 10], ['bx-tadasana', 2], ['bx-vrikshasana', 2], ['bx-trikonasana', 3],
      ['bx-virabhadrasana', 3], ['bx-bhujangasana', 2], ['bx-balasana', 2], ['bx-anulom-vilom', 5], ['bx-shavasana', 5],
    ],
  },
];

export const EXERCISES = ROWS.map(([id, name, muscle, equipment, type]) => ({ id, name, muscle, equipment, type }));
