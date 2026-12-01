# Lifetracker: Specification

A personal, offline-first tracker (PWA) for one user. All data stays on the device.
Build one unit at a time, in the order below unless I say otherwise.

## Common rules for all data
- Every record has: `id` (random UUID), `createdAt`, `updatedAt` (ISO timestamps).
- Dates are 'YYYY-MM-DD' and times are 'HH:MM' (24h), in Asia/Kolkata time.
- Money is stored as integer paise (₹1 = 100) and shown as ₹ with Indian digit grouping.
- Every entry can be edited and deleted. Deleting asks "Are you sure?" or offers Undo.
- Values that can be calculated (totals, durations, averages) are worked out on screen, not stored.

---

## CORE: shared foundation
| Code | Unit |
|---|---|
| CORE-1 | Styles and UI kit: CSS variables, cards, buttons, inputs, lists, empty states, light/dark mode |
| CORE-2 | Storage helper (`core/storage.js`): one IndexedDB database, a store per module, add/get/update/delete/list-by-date, versioning and migrations |
| CORE-3 | App shell: home screen, bottom navigation, simple router, per-module screens load in place |
| CORE-4 | Dates and formatting helpers: Kolkata dates, ₹ formatting, metric unit formatting |
| CORE-5 | PWA offline: manifest, icons, service worker, "Install app" prompt, works with no internet |
| CORE-6 | Charts: local Chart.js plus one wrapper for bar/line charts in the house style |
| CORE-7 | Backup: export all data to one JSON file, import it back (with a preview and confirmation); "Export to Excel" button (one sheet per module, including a "Medical log" sheet with every visit field) as an extra manual backup. The Google Sync link and key are never included. |
| CORE-8 | Settings screen: per-module goals and preferences in one place, plus "Customise menu" (see below). Keeps the Google Sync section added by SHEETS-SYNC. |
| CORE-9 | Notifications helper (`core/notify.js`): permission request, show a notification, in-app banner fallback |
| HOME-1 | Today dashboard: one card per module summarising today (water, sleep, food, spend, tasks due) |

**CORE-8 "Customise menu" (part of the Settings screen):**
- Home is always first and More is always last on the bottom bar.
- I choose which 4 modules appear in the bottom bar and reorder them with up/down arrows.
- Modules I don't pick go into the More panel.
- The same up/down arrows also set the order of the module cards on the home screen.
- My choice is saved in storage, so it stays after closing the app.
- A "Reset to default" button brings back the original menu (Water, Food, Money, Tasks) and card order.

---

## SHEETS-SYNC: automatic copy of every entry to my Google Sheets
Goal: every add, edit and delete is copied to a Google Sheet in my own Google account, so I never
have to think about backups. Reliability and security come before features. Keep it simple.

**How it works**
- Built into `core/storage.js` (CORE-2), so every module, now and future, syncs with no extra work.
  After an entry is safely saved on the phone, a note "send this" goes into a waiting list (outbox)
  that is also stored on the phone. The outbox keeps only the latest version of each entry.
- The outbox is sent to a Google Apps Script web app that runs in my Google account
  (no Google Cloud project, no "Sign in with Google" button). Works from the installed phone app.
- The phone always saves first. If I'm offline or sync fails, the app works normally and the outbox
  is sent automatically when the app is open and back online (on app open, on reconnect, after each change).
- Every record has `id`, `createdAt`, `updatedAt` (already true since CORE-2). The Sheet uses the ID:
  an edit updates the same row, a delete removes it, and sending twice never makes duplicates.
- Settings rows are never synced (they hold the secret key).

**Sheets and Drive**
- One Google Sheet file per year ("LifeTracker 2026"), created automatically, inside a "LifeTracker"
  folder in my Drive. An entry goes into the year of its date; library items with no date
  (foods, categories, books) go into the year they were created. If an edit moves an entry
  to another year, it is removed from the old year's file.
- Exactly 8 tabs, one per module: Water, Sleep, Weight, Food, Expenses, Tasks, Reading, Medical log.
  (Later: "Gym log" added in GYM-1 and "Refills" in REF-1, making 10. On 27 Nov 2026 FO-0 archives "Refills"
  as "Refills (archived)" and FO-1 adds "Find Out - Profile", "Find Out - Expenses" and "Find Out - Screen time".)
  Modules that save more than one kind of thing share their tab, with a "Type" column first:
  Food (Food log / Food library / Recipe), Expenses (Expense / Category),
  Reading (Book / Check-in / Weekly reflection). Medical log holds only visits, one row each.
  Anything a future unit stores that doesn't fit these goes into an "Other" tab.
- Readable column names (e.g. "Amount (ml)", "Amount (₹)"), dates as DD-MM-YYYY, times as HH:MM,
  money in rupees, lists (e.g. recipe ingredients) as readable text, links to other entries shown by
  name (e.g. the book or person name, not its ID). ID, Created and Updated columns last.
  Future modules get sensible column names automatically.
- Medical log attachments (photos/PDFs of reports, prescriptions, bills): photos are shrunk on the
  phone before upload; PDFs are sent as they are (up to a size limit). Files are saved in
  "LifeTracker/Reports" in Drive; the Sheet stores only the links.
  The Apps Script supports this now; the app side is built with the Medical log units (MED-3).

**Status icon (title bar)**
- ✅ synced / ⏳ X waiting / ⚠️ problem. Tapping it explains in plain words what's wrong
  (no internet, wrong key, link not working, Google error) with a "Try again" button.

**Settings → Google Sync** (a minimal Settings screen now; CORE-8 adds the rest later)
- Paste the Apps Script link and secret key; "Connect" tests them.
- Shows "Connected: name@gmail.com ✅".
- "Change account": step-by-step guide to set up the script in another Google account, paste its
  link and key, then upload all existing data to that account's Sheets.
- "Sync everything now": re-uploads all data. Safe anytime; never makes duplicates.
- Reminder to keep the Sheets and folder private (never "Anyone with the link").

**Security (the GitHub repo is public)**
- The Apps Script link and secret key are never in the code or on GitHub. I paste them into
  Settings and they're stored only on my phone. They are left out of backups/exports (CORE-7).
- The secret key is stored in the script's own private settings (Script Properties), not in its code,
  so the script code itself can safely live in the repo.
- Every request must carry the correct key or it is rejected. Anything that doesn't look like a
  valid entry (unknown tab, bad ID, wrong shapes, too big) is rejected. Text that could act as a
  spreadsheet formula is stored as plain text.
- Write-only: the script only accepts entries. It never sends my data back; its replies contain only
  "ok"/error, counts and the connected email. A leaked link reveals nothing.
- Narrowest Google permission: only files and folders the script itself creates (`drive.file`),
  plus seeing my own email address. Not my whole Drive.
- Release rule (CLAUDE.md): before every release, scan all files for links, keys, emails or
  secrets and stop if one is found.

| Code | Unit |
|---|---|
| SHEETS-SYNC | Outbox in storage, sync engine, status icon, Settings → Google Sync, Apps Script code, setup guide |

---

## WATER: water intake
**Entry:** `date`, `time`, `amountMl` (number).
**Settings:** `dailyGoalMl` (default 2500), `quickAmounts` (default 250, 500, 750 ml).

| Code | Unit |
|---|---|
| WTR-1 | Log water: quick-add buttons and a custom amount; today's list; delete/undo |
| WTR-2 | Today's progress toward the goal (progress bar or ring, ml and %) |
| WTR-3 | History: bar chart of the last 7 and 30 days with a goal line; streak of goal days |

---

## SLEEP: bed and wake time only
**Entry:** `date` (the morning you woke up), `bedTime` ('YYYY-MM-DD HH:MM'), `wakeTime` ('YYYY-MM-DD HH:MM').
Duration is calculated and must handle sleep past midnight correctly. One entry per night.
**Settings:** `targetHours` (default 8).

| Code | Unit |
|---|---|
| SLP-1 | Log a night: bed time and wake time (defaults to last night), edit/delete |
| SLP-2 | History: duration chart for 14/30 days, average duration, average bed and wake time |

---

## WEIGHT: daily weight
**Entry:** `date`, `weightKg` (1 decimal place). One per day; logging again replaces that day's value.
**Settings:** `heightCm` (optional, for BMI), `goalKg` (optional).

| Code | Unit |
|---|---|
| WGT-1 | Log today's weight; list of entries; edit/delete |
| WGT-2 | Chart: daily weight plus 7-day average line, 30/90/365-day views, change since start |
| WGT-3 | BMI (if height is set) and progress toward the goal |

---

## FOOD: macros and micros, library first
Foods are saved once in a personal library, then logged by picking from it.

**Food (library item):**
- `name`, `brand` (optional), `favourite` (yes/no)
- `servingName` (e.g. "1 katori", "1 roti") and `servingGrams`
- Nutrients per 100 g:
  - Macros: `kcal`, `proteinG`, `carbsG`, `fatG`, `fibreG`, `sugarG`, `satFatG`
  - Micros: `sodiumMg`, `potassiumMg`, `calciumMg`, `ironMg`, `magnesiumMg`, `zincMg`,
    `vitAUg`, `vitB12Ug`, `vitCMg`, `vitDUg`, `folateUg`
- Any nutrient can be left blank (blank means unknown, not zero).
- The user can enter values "per serving" instead; the app converts them to per 100 g.
  `enteredPer` ('100g' / 'serving', added in FOOD-1) only remembers which way they were typed,
  so editing shows them the same way.
- Your own extra nutrients (added 24 Nov 2026): a shared list in food settings, `customMicros`
  (`id`, `name`, `unit` mg / µg / g). Each food keeps their values per 100 g in `extraNutrients`
  ({ nutrient id: number }); blank ones are left out. Deleting a nutrient removes its values from every food.

**Recipe (optional, FOOD-5):** `name`, a list of `{ foodId, grams }`, `servings`. Nutrients are calculated.
Built in FOOD-5: the list is saved as `ingredients`. A nutrient is known only if every ingredient has it.
Logging a recipe saves `recipeId` (instead of `foodId`) and the same copy of nutrients as a food.

**Log entry:** `date`, `time`, `meal` (breakfast / lunch / dinner / snack), `foodId` or `recipeId`,
`quantity`, `quantityUnit` ('g' or 'serving'), plus a saved copy of the calculated nutrients
so that editing the library later doesn't change past days.
Added in FOOD-2: the copy is the same nutrient fields as a food (for the amount eaten, blank = unknown)
plus `extraNutrients`, and the entry also keeps `foodName`, `servingName`, `servingGrams` and `grams`
(total grams eaten), so it still shows correctly if the food is later changed or deleted.

**Settings:** daily targets for kcal, protein, carbs, fat, fibre and any micros the user chooses.
Added in FOOD-3: `targets` ({ kcal, proteinG, carbsG, fatG, fibreG }; null = no target), suggested
2,000 kcal, 60 g protein, 250 g carbs, 65 g fat, 30 g fibre until the user saves their own.
Added in FOOD-4: the same `targets` also hold optional micro targets, built-in ones by key (e.g. `ironMg`)
and your own extra nutrients by their id. No suggested values; empty = no target.

| Code | Unit |
|---|---|
| FOOD-1 | Food library: add, edit, delete, search, favourites, per-serving to per-100 g conversion |
| FOOD-2 | Log food: pick from the library (search, favourites, recent), choose meal and quantity |
| FOOD-3 | Today's macros: totals per meal and per day versus targets |
| FOOD-4 | Today's micros: totals versus targets, with unknown values clearly marked |
| FOOD-5 | Recipes: combine library foods into one item you can log |
| FOOD-6 | History: kcal and protein charts for 7/30 days, daily averages |

---

## MONEY: expenses
**Expense:** `date`, `amountPaise`, `category`, `paymentMethod` (UPI / cash / card / other), `note` (optional).
**Category:** `name`, `icon` (emoji), `monthlyBudgetPaise` (optional).
Default categories: Food, Groceries, Transport, Bills, Shopping, Health, Entertainment, Other.

| Code | Unit |
|---|---|
| MON-1 | Add expense (quick form, amount first); list grouped by day; edit/delete |
| MON-2 | Categories: add/edit/delete, choose an icon |
| MON-3 | Monthly summary: total, per-category totals, compare to last month |
| MON-4 | Charts: spend by category (month) and spend by day/month over time |
| MON-5 | Budgets: monthly budget per category with "spent / left" bars |
| MON-6 | Export expenses for a chosen month to an Excel file (.xlsx): a colourful Summary tab you understand in seconds, plus all expenses |

---

## TASKS: to-do with reminders
**Task:** `title`, `notes` (optional), `dueDate` (optional), `dueTime` (optional),
`reminderAt` (optional 'YYYY-MM-DD HH:MM'), `repeat` (none / daily / weekly / monthly),
`priority` (low / normal / high), `done` (yes/no), `doneAt`.
Completing a repeating task creates the next one automatically.

Note on reminders: a web app without an internet server cannot promise alerts when it is fully closed.
So reminders show as a phone notification when the app is open or recently used, overdue reminders
appear as a banner whenever the app opens, and any task can be saved to the phone calendar (.ics file)
for a guaranteed alert.

| Code | Unit |
|---|---|
| TSK-1 | Add, edit, complete, delete tasks; lists for Today, Upcoming, No date, Done |
| TSK-2 | Due dates, priority and repeating tasks |
| TSK-3 | Reminders: notification when due, overdue banner on app open |
| TSK-4 | "Add to calendar" button that downloads an .ics file for the task |

---

## READING: check-in every 3rd day and weekly reflection
**Book:** `title`, `author`, `totalPages`, `format` (paper / ebook / audio), `status`
(reading / wishlist / paused / finished / dropped), `startDate`, `finishDate` (optional), `rating` (1 to 5, optional).
A wishlist book has no `startDate`, and its `totalPages` is optional.
Optional people details (added 24 Nov 2026, so I remember to give credit and get books back):
`suggestedBy` (name), `lendType` ('' / lent / gifted / borrowed / gift), `lendPerson`, `lendDate`,
`lendBackDate` (only for lent and borrowed). Shown in a "Lent, gifted & suggested" card.

**Check-in (every 3rd day):** `date`, `bookId`, `currentPage`, `minutesRead` (optional), `note` (optional).
The app shows "Check-in due" when 3 or more days have passed since the last check-in.

**Weekly reflection (weeks run Monday to Sunday, prompted on Sunday):** `weekStart` (Monday's date),
`bookIds`, `keyIdea`, `howIUsedIt`, `weekRating` (1 to 5), `nextWeekGoal`.

| Code | Unit |
|---|---|
| RDG-1 | Books: add, edit, change status, list of current and finished books |
| RDG-2 | Check-ins: log page progress, "due" reminder after 3 days, progress % per book |
| RDG-3 | Weekly reflection: Sunday prompt, form, list of past reflections |
| RDG-4 | Stats: pages per week chart, books finished this year, check-in streak |

---

## MEDICAL: Medical log 🩺 (visits for me and my family)
A simple record of every medical visit for me and my family, plus easy insights on how often
we visit and how much we spend. (Replaced the planned "Blood tests" module on 24 Nov 2026.)
Folder `medical/`, screen `#/medical`, rose accent (`mod-medical`).

**Visit (drawer `visits`):**
- `date` (required)
- `personId` (required): who the visit was for. Default "Me".
- `typeId` (required): the kind of visit.
- `place` (optional): doctor / clinic / lab name. Names used before are suggested while typing.
- `costPaise` (optional)
- `attachments` (optional): one or more PDFs or photos (reports, prescriptions, bills). Photos are
  shrunk before saving. They sync to the "LifeTracker/Reports" Drive folder; the Sheet stores only the links.
- `note` (optional, free text): reason for the visit, symptoms, what the doctor said, medicines, anything.

**Settings:**
- `people`: a list of `{ id, name }`, starting with "Me". I can add family members (e.g. Mom, Son),
  rename or remove them. Renaming updates every visit (visits keep the id, not the name).
- `types`: a list of `{ id, name }`, starting with Blood test, Dentist, Paediatrician, General physician,
  General check-up, Other. I can add my own (e.g. Eye check-up, Physiotherapy), rename or remove them.
- A person or type that still has visits can't be removed (a friendly message says why).

**Log screen (tab "Log"):**
- All visits, newest first, each showing date, person, type, place and cost.
- Tap a visit to view, edit or delete it (Undo) and open its attachments.
- Filters: person, type, year. A search box searches place names and notes.
- A big "+ Add visit" button.

**Insights screen (tab "Insights"):** light and simple: numbers, small bars and short sentences, no complex charts.
- Year selector (defaults to the current year).
- Total medical spend for the year, with last year's total beside it.
- Spend by person and spend by type: sorted lists with a small horizontal bar next to each amount.
- Visit count table: rows = type, columns = person, cells = visits that year
  (e.g. "General physician — Me: 8, Son: 3").
- Average cost per visit for each type (only visits with a cost count).
- Last visit per person per type (e.g. "Dentist — Me — last visit 14 months ago").
- Insight cards from simple rules (no AI), for example:
  "You visited a general physician 8 times this year, 3 more than last year.",
  "Son's paediatrician visits went down from 6 to 2.", "Medical spend is up 40% compared to last year.",
  "It's been over 12 months since your last dentist visit.", "Most visits happened in July–August."
  Show only the 3–5 most useful, and only with enough data (at least 2 visits of a type).

**Sync and export:** Google Sheet tab "Medical log", one row per visit, with a column for every field
(Date, Person, Type, Doctor / clinic / lab, Cost (₹), Attachments as links, Note), names shown instead of IDs.
The Excel export (CORE-7) includes a "Medical log" sheet.

| Code | Unit |
|---|---|
| MED-1 | People and visit types: add, rename, remove (defaults "Me" and the 6 types above) |
| MED-2 | Add / edit / delete a visit (with Undo): date, person, type, place with suggestions, cost, note |
| MED-3 | Attachments: add PDFs/photos (photos shrunk), open them, upload to Drive "LifeTracker/Reports" with only the links in the Sheet |
| MED-4 | Log screen: all visits newest first, filters by person / type / year, search, big "+ Add visit" button |
| MED-5 | Insights: year selector, total spend vs last year, spend by person and by type with small bars, visit count table, average cost per type, last visit per person per type |
| MED-6 | Insight cards: 3–5 plain-language rule-based insights, shown only when there's enough data |

---

## GYM: Gym log 🏋️ (added 25 Nov 2026)
Log workouts, see what I did last time, celebrate personal records.
Folder `gym/`, screen `#/gym`, its own pastel accent (`mod-gym`, a soft coral), emoji 🏋️.

**Session (drawer `gymSessions`):** `date`, `typeId`, `durationMin` (optional), `note` (optional).
**Exercise in a session (drawer `gymSets`, one record per exercise done):** `sessionId`, `exerciseId`, `order`, and
- strength: `sets`, `reps`, `weightKg` (1 decimal place; blank = bodyweight)
- cardio: `durationMin`, `distanceKm` (optional, 2 decimal places)
**Exercise library (drawer `gymExercises`):** `name`, `kind` ('strength' / 'cardio'). Names are suggested while
typing so the same exercise is always called the same thing (needed for "last time" and records).
**Routine (drawer `gymRoutines`):** `name`, `typeId`, `items` (a list of `{ exerciseId, sets, reps, weightKg,
durationMin, distanceKm }`).
**Settings:** `types` (`{ id, name }` list, starting with Strength, Cardio, Yoga, Sports, Other; I can add,
rename, remove my own; a type still in use can't be removed), `weeklyGoal` (workouts per week, default 3).

**Rules**
- "Last time": while adding an exercise, show the most recent earlier time I did it
  (e.g. "Last time, 21 Nov: 3 × 10 @ 40 kg" or "Last time, 19 Nov: 25 min, 4.2 km").
- Personal record 🏆: strength = heaviest weight ever for that exercise; cardio = longest distance.
  Beating it shows a cheerful "New record!" badge on save, and the badge stays on that entry in the list.
- Weeks run Monday to Sunday. Gym streak = weeks in a row that reached the weekly goal
  (the current week counts once it's reached).
- Everything calculated (records, streaks, counts) is worked out on screen, not stored.

**Sync and export:** Google Sheet tab "Gym log" with a "Type" column first (Session / Exercise / Exercise library /
Routine) and a column for every field (Date, Type of workout, Duration (min), Note, Session (date + type),
Exercise, Kind, Sets, Reps, Weight (kg), Distance (km), Routine name, Routine items as readable text), names
instead of IDs. Same add / edit / delete / offline outbox / no duplicates as every other module (built into storage).
The Apps Script gets "Gym log" added to its tab list; existing yearly files get the tab added automatically the
first time a Gym row arrives, nothing else in them changes. (After this unit I must paste the new Code.gs into
Google once.) The Excel export (CORE-7) gets a "Gym log" sheet automatically.
The Sheet has no Summary tab, so no Sheet summaries are added.

| Code | Unit |
|---|---|
| GYM-1 | Gym screen, accent and 🏋️ in the Customise menu / More and Home tiles; workout types (defaults + my own); add / edit / delete a session (Undo); sessions list newest first; "Gym log" Sheet tab and Excel sheet |
| GYM-2 | Exercises inside a session: exercise library with name suggestions, strength (sets, reps, kg) or cardio (min, km), add / edit / delete / reorder |
| GYM-3 | "Last time" hint while adding an exercise |
| GYM-4 | Personal record 🏆 badge when I beat my best (on save and in the list) |
| GYM-5 | Routines: save a session as a routine, edit / delete routines, start a new session from one in one tap |
| GYM-6 | Insights: workouts per week chart (last 12 weeks), gym streak with weekly goal (goal in Settings), most-trained exercises list |
| GYM-7 | Home "Today" card: worked out today or not, workouts this week vs goal, streak |

---

## REFILLS: removed 27 Nov 2026 (replaced by ⏳ Find Out)
Refills (REF-1…7, built 25 Nov 2026) is taken out by FO-0. What happens to its data:
- **Archive first:** all Refills items and refills go into an Excel file I keep outside the project folder
  (never uploaded). The app keeps a one-time "📦 Download Refills archive" button in Settings → Backup as long as
  any Refills data is left on the phone, so the archive can be made on the phone that holds the real data.
- **Money expenses stay:** expenses that Refills made become normal Money expenses. Only the link is removed
  (storage migration drops `source: 'refill'` and `refillId`); the note, amount, date and category stay, and they
  can now be edited and deleted in Money like any other expense.
- **Reminder tasks stay:** any "🔄 Refill …" tasks already in ✅ Tasks stay as normal tasks.
- **Google Sheet:** the "Refills" tab in each yearly file is renamed "Refills (archived)" (not deleted) by the
  Apps Script, and nothing is sent to it any more. Refill rows still waiting in the outbox are dropped.
- **Removed from the app:** Refills screen, Home tile and card, Customise menu / More entry, Quick add entry, buddy
  line, Excel export sheet, sync, the 🔄 tag in Money and the "Refills per day" line in Money → 📈 Daily spend
  (the Daily spend chart itself stays). `refills/index.js` and `core/refills.js` are deleted.
- The two Refills drawers stay on the phone untouched (no data is destroyed); they are no longer synced, shown or
  put in the Excel export. The full JSON backup still includes them.

---

## FINDOUT: Find Out ⏳ (added 27 Nov 2026)
See my life, money and screen time in honest, motivating numbers. Never morbid: the wording is about time I
still have and can win back ("weeks ahead of you", "time you can take back"), never death.
Folder `findout/`, screen `#/findout`, its own pastel accent (`mod-findout`, the soft teal freed by Refills),
emoji ⏳. Tabs: 🗓️ Life, 💰 Time = money, 📱 Screen time, ⚙️ Settings.

**Privacy:** salary, date of birth and every personal number are typed in by me and stored only on my phone, my
backups and my own Google Sheet. They never appear in code, sample data, docs, commits or GitHub. Any example in
the app is clearly fake (e.g. "₹50,000", "Netflix ₹500").

### Saved data (new drawers, storage migration version 8; existing data untouched)
**Profile (drawer `findoutProfile`, a single record):**
- Part A: `birthDate` ('YYYY-MM-DD'), `expectAge` (whole years, e.g. 80),
  `hours` ({ sleep, ready, travel, chores, cooking, work }: average hours per day, 0–24, 1 decimal, each optional).
- Part B: `salaryPaise` (monthly), `workDaysPerWeek` (1–7), `offDaysPerYear` (holidays + leave), `workHoursPerDay`.
**Recurring expense (drawer `findoutExpenses`):** `name`, `amountPaise`, `frequency` (monthly / quarterly /
yearly / custom), `customEvery` + `customUnit` (days / weeks / months, only for custom), `categoryId`
(a Money category), `addToMoney` (yes/no), `firstDue` ('YYYY-MM-DD', needed only when `addToMoney`),
`paymentMethod` (UPI / cash / card / other, only when `addToMoney`), `postedUntil` (last due date already put
in Money; stops duplicates), `note` (optional).
**Screen time update (drawer `findoutScreen`, one per date, saving again on the same date replaces it):**
`date`, `totalMin` (total daily screen time), `apps` (up to 5 × { `name`, `minutes`, `tag`: productive /
doomscrolling / mixed }).
**Settings (not synced):** `hideCountdown` (yes/no, default no), `screenReminder` (yes/no, default no),
`reminderDay` (mon…sun, default sun).

### Part A: 🗓️ Life in weeks
- Weeks lived = whole weeks since `birthDate`. Total weeks = `expectAge` × 365.25 ÷ 7. Weeks ahead = total − lived.
- Life grid: one dot per week, one row per year (52 dots), lived weeks filled in the accent, this week glowing,
  weeks ahead soft. Drawn as one picture (not thousands of boxes) so it stays fast at 360px.
- Daily averages (optional): sleep, getting ready, travel, chores, cooking/eating, work. Sleep is pre-filled with
  my 30-day average from 😴 Sleep if there is one ("from your Sleep log"); work can be pre-filled from Part B
  (work hours × working days per year ÷ 365). Total over 24 h shows a gentle error.
- Insight: for each activity, the % of a day and how many of my weeks ahead it takes
  (weeks ahead × hours ÷ 24), plus "✨ Truly free: X weeks ahead" (the hours left after all of them).
- `hideCountdown` hides weeks lived / ahead and the grid everywhere (Home too); the activity % still show.

### Part B: 💰 Your time = your money
- Working days per year = work days per week × 52 − holidays/leave.
- Hourly salary = (monthly salary × 12) ÷ (working days per year × working hours per day). Shown with the formula
  in simple words, e.g. "₹50,000 × 12 months ÷ (250 days × 8 hours) = ₹300 an hour".
- Recurring expenses list: add, edit, delete (Undo). Monthly equivalent: monthly × 1, quarterly ÷ 3, yearly ÷ 12,
  custom by its days / weeks / months (1 month = 365.25 ÷ 12 days).
- For each expense and in total: cost per hour of life (yearly ÷ 365.25 ÷ 24), per day, per month, and work time
  needed per month at my hourly salary ("51 min of work per month", "1 day 3 h of work per month").
- Total insight: "Your fixed costs take X working days every month" (monthly total ÷ (hourly × hours per day))
  and "X% of your salary".
- Without a salary only the money numbers show, with a friendly "Add your salary in ⚙️ Settings to see work time".

**Into 💸 Money (optional, per item):** when `addToMoney` is on, each due date (from `firstDue`, stepping by the
frequency) that has arrived and is after `postedUntil` becomes one normal Money expense (date = due date, amount,
category, payment method, note "⏳ <name>"), and `postedUntil` moves forward. Runs when the app opens.
New optional expense fields `source: 'findout'` and `findoutExpenseId`; old expenses don't change. Because of
`postedUntil`, an expense I edit or delete in Money is never made again, and nothing is ever doubled. Turning
`addToMoney` on starts from the next due date on or after today (never backfills old months). These expenses
are normal Money expenses (edit / delete freely) with a small "⏳" tag.

### Part C: 📱 Screen time reality
- The app can't read screen time, so I type it in: total per day and my top 5 apps (name, hours/minutes per day,
  tag Productive / Doomscrolling / Mixed). Screen time not covered by the 5 apps counts as "Other".
- A "How do I find these numbers?" card: Android → Settings → Digital Wellbeing & parental controls (daily
  average and app list); iPhone → Settings → Screen Time → See All App & Website Activity (Week shows the daily
  average). Wording kept general because phone menus differ a little.
- Each update is saved with its date; a list of past updates (edit / delete, Undo). The numbers below use the
  latest update.
- Optional weekly reminder: on the chosen day, if I haven't updated for 7 days, Home shows a "📱 Time to update your
  screen time" banner and a phone notification (when the app is open or recently used, same as Tasks reminders).
- Projections if I continue: total hours and years (hours ÷ 24 ÷ 365.25) over the next 5 years, 10 years and the
  rest of my life (years ahead from Part A; hidden if Part A isn't filled), and the % of my waking hours
  (24 − sleep), each split Productive / Doomscrolling / Mixed / Other.
- 🥧 My average day (doughnut chart): sleep, work, the other Part A activities, productive screen, doomscrolling,
  mixed + other screen, and truly free time. If the total is over 24 h, a gentle note asks me to check the numbers.
- 📉 Doomscrolling trend: line chart of doomscrolling hours per day across my updates (needs 2 updates).
- Encouraging insights from simple rules (no AI), e.g. "Cutting doomscrolling by 30 min a day gives you back
  7.6 days a year", "Your doomscrolling is down 40 min since 3 Nov 🎉", "Your productive screen time is 2 h a day,
  nice". Shown only when they make sense; 3 at most.
- `core/charts.js` gets one new `doughnutChart()` in the house style (Chart.js already has it; nothing new loaded).

### Home, menu, sync and export
- Home tile and Today card (e.g. "1,820 weeks ahead · 6.2 truly free h a day", or with the countdown hidden
  "Fixed costs: 3.1 work days a month"), Customise menu and More entry, buddy line.
- Google Sheet tabs "Find Out - Profile", "Find Out - Expenses", "Find Out - Screen time" with readable columns
  (e.g. Date of birth, Expect to live to, Sleep (h), Monthly salary (₹), Amount (₹), Frequency, Category by name,
  Add to Money, Total screen time (h), App 1 … App 5 with hours and tag). Same add / edit / delete / offline outbox /
  no duplicates as every module. Apps Script gets the 3 tabs added (paste the new Code.gs into Google once).
  The Excel export (CORE-7) gets the same 3 sheets. Everything works offline.

| Code | Unit |
|---|---|
| FO-0 | Remove Refills safely: 📦 Refills archive download (Excel), migration that keeps Refills expenses as normal Money expenses, Sheet tab renamed "Refills (archived)" and no longer synced, Refills taken out of Home, Customise menu, More, Quick add, buddy, Excel export, sync, Money and the cache list |
| FO-1 | ⏳ Find Out screen, accent, tabs, Home tile and Customise menu / More entry; 3 new drawers (migration 8); ⚙️ Settings with every input (Part A, Part B, hide countdown, reminder); 3 Sheet tabs and Excel sheets |
| FO-2 | 🗓️ Life in weeks: weeks lived, weeks ahead, life grid; hide-countdown setting respected |
| FO-3 | Daily averages (sleep pre-filled from 😴 Sleep, work from Part B), % and weeks ahead per activity, "✨ truly free" weeks |
| FO-4 | 💰 Hourly salary with the formula in simple words |
| FO-5 | Recurring expenses: add / edit / delete (Undo), per item and total cost per hour of life, day, month and work time; "X working days every month" and "% of salary" |
| FO-6 | Optional "Add to 💸 Money on its due date" per expense, made when the app opens, no duplicates, ⏳ tag in Money |
| FO-7 | 📱 Screen time updates: total + top 5 apps with tags, "How do I find these numbers?" help, past updates list, optional weekly reminder |
| FO-8 | Screen time projections (5 years, 10 years, rest of life, % of waking hours, split by tag) and up to 3 encouraging insights |
| FO-9 | 🥧 My average day doughnut chart (new `doughnutChart()` in `core/charts.js`) and 📉 doomscrolling trend line |
| FO-10 | Home Today card with live Find Out numbers and buddy line |

---

## GYM LIBRARY: built-in exercises and routines (added 27 Nov 2026, build before FOOD LIBRARY)
A ready-made list of about 150 exercises and 4 starter routines that ships with the app, so I (and any friend
who installs it) can pick exercises instead of typing them.

**Library file `gym/library.js`** (part of the app code, works offline, about 14 KB, no personal data).
Names and categories only: no descriptions, instructions or images copied from anywhere.
- Each exercise: `id` (fixed, e.g. `bx-bench-press`, never reused or renamed), `name`, `muscle`
  (chest / back / shoulders / arms / legs / glutes / core / full body), `equipment`
  (gym machine / barbell / dumbbell / bodyweight / none), `type` (strength / cardio / yoga / sport).
- Includes Indian favourites: Surya Namaskar, common yoga asanas (e.g. Tadasana, Vrikshasana, Bhujangasana,
  Trikonasana, Shavasana), skipping, brisk walking, cricket, badminton, football, swimming, dance.
- Ready-made routines: Beginner full-body, Push / Pull / Legs (3 routines), Home workout (no equipment),
  Yoga flow. Each lists built-in exercise ids with suggested sets/reps or minutes.
- The library only changes with an app release. It is never saved in storage, synced or backed up.

**How it joins my own exercises (small data addition, no migration)**
- My exercise library (`gymExercises`) gets three optional fields: `builtinId`, `muscle`, `equipment`.
  Old exercises simply have none.
- The first time I use a built-in exercise, a copy is saved in my exercise library with its `builtinId`,
  so "last time", records, Sheets and Excel keep working exactly as now. If I already have an exercise with the
  same name (any capitals), that one is linked instead, so nothing is duplicated.
- Yoga, sport and cardio types are logged with minutes (and km where it makes sense); strength with sets/reps/kg.
- Using a ready-made routine saves a normal copy in my routines (`gymRoutines`) that I can change freely.

| Code | Unit |
|---|---|
| GYM-8 | `gym/library.js` with ~150 exercises (172 built); the 📖 Exercise library card shows built-in and my own together: search, filter by muscle and equipment (and type), "Built-in" / "Mine" tags; optional muscle and equipment on my own exercises |
| GYM-9 | Pick built-in exercises while adding to a workout (search + filters in the picker); first use saves a linked copy, same-name exercises are linked not duplicated |
| GYM-10 | 4 ready-made routines (Beginner full-body, Push / Pull / Legs, Home workout, Yoga flow): view, "▶ Start" or "Save to my routines" as my own copy |

---

## GYM QUICK LOG: log a day in 20–30 seconds (added 27 Nov 2026, approved from the mock-up)
Goal: a normal gym day takes 1–6 taps instead of ~40. Gym log opens on a new "☀️ Today" tab; the existing
Log, Routines and Insights tabs stay as they are, one tap away. Build after GYM-10, before FOOD LIBRARY.

**☀️ Today tab (the first tab, shown when Gym log opens)**, top to bottom:
1. Today's plan checklist (or "Same as last time" when there's no plan).
2. Quick add.
3. One-tap activities.
4. "Also done today": everything else logged today, each with ✏️ / 🗑️ (Undo).

**My week (weekly plan)**
- Each day Mon–Sun is set to one of my routines or "Rest". Set once from a "🗓️ My week" button on the Today tab.
  A ready-made routine can be picked too; picking it saves my own copy first (same as "Save to my routines").
- Saved in gym settings as `weekPlan` ({ mon … sun: routine id or '' }). New setting; nothing else changes.
- If a planned routine is deleted, that day simply shows as Rest.

**Today's plan checklist**
- Shows the day's routine as rows: ◯ name · sets × reps · kg. Numbers come from the **last time I did that exercise**
  (any workout), or from the routine if I've never done it. So a new weight only has to be entered once.
- Tick ◯ = that exercise is saved for today (as a normal exercise entry). Untick = it's removed again.
- The first tick (or any quick add / one-tap) creates today's workout automatically: date today, workout type from
  the routine (quick add / one-tap use the matching type by name: Strength, Cardio, Yoga, Sports; else the first type).
  One workout per day per workout type, so everything of the same type lands in the same workout.
- "Tick all" saves every row in one tap.
- Tap "3 × 10" to change sets or reps with – / + buttons; tap the kg to type any weight. Changing numbers on a ticked
  row updates its saved entry.
- Cardio / yoga / sport rows show minutes (and km) instead of sets × reps × kg.
- No plan today: a "↻ Same as last time" button shows my most recent workout ("Push day · Mon · 5 exercises");
  one tap saves it again for today with the same numbers (Undo).

**Quick add**
- A row of my 6 most-used exercises that aren't in today's plan, as big buttons, plus "🔍 More" (opens the GYM-9
  browse list). Tapping one shows its numbers filled in from last time with – / + buttons, then Save.
- New exercises picked through "More" follow the GYM-9 rules (linked copy, no doubles).

**One-tap activities**
- Buttons for my most-used cardio, yoga and sport exercises (up to 6), each with my usual minutes (the last time's
  minutes), e.g. "🏸 Badminton 45 min". One tap saves it for today; the message has Undo.
- Before I've logged any: Brisk walking 30 min, Surya Namaskar 10 min, Skipping 10 min, Badminton 45 min.

**Weight going up (progressive overload)**
- Rep ranges: each strength item in a routine can have a range (`repsMin`, `repsMax`, e.g. 8–12), set in the routine
  editor. These are two new optional fields inside routine items; routines without them work as now (no suggestions).
  Ready-made routines get sensible ranges (e.g. 8–12, 12–15). Sheets show them inside the routine items text.
- "+step" button on every strength row with a weight: one tap adds one step **and ticks the row**.
  Step by equipment: barbell +2.5 kg, dumbbell +1 kg, gym machine +5 kg, anything else +2.5 kg.
  Bodyweight rows (no kg) get "+1 rep" instead.
- "Ready to go up" suggestion: if last time I did all the planned sets at the top of the range (e.g. 3 × 12 for 8–12),
  the row shows the next weight and the bottom of the range (e.g. "3 × 8 · 42.5 kg ↑ Ready to go up · was 40 kg").
  Ticking accepts it; "keep" goes back to last time's numbers. Not all sets at the top = no suggestion.
- A heavier weight shows the existing 🏆 "New record!" cheer (GYM-4).
- Small progress note under a row when the weight has gone up: "up 5 kg this month" (now vs the lightest
  weight for that exercise in the last 30 days). Worked out on screen, nothing stored.

**Not included (ask later if wanted):** different weights for each set, rest timer, "in the gym" set-by-set mode.

| Code | Unit |
|---|---|
| GYM-11 | ☀️ Today tab (first tab, opens by default) and 🗓️ My week: each day → one of my routines (or a ready-made one, saved as my copy) or Rest; Today shows which routine is planned |
| GYM-12 | Today's plan checklist: numbers from last time, tick / untick saves / removes, today's workout made automatically, Tick all, change sets / reps / kg; "↻ Same as last time" when there's no plan; "Also done today" list |
| GYM-13 | Quick add (6 most-used exercises + 🔍 More, – / + numbers from last time, Save) and one-tap activities with my usual minutes and Undo |
| GYM-14 | Weight going up: rep ranges in routines (editor + ready-made ranges), "+step" button by equipment (ticks the row), "Ready to go up" suggestion with keep, record cheer, "up X kg this month" note |

## GYM MY WORKOUTS: I'm in charge of my workouts (added 27 Nov 2026)
- Gym log tabs become: ☀️ Today, 💪 My workouts, 📊 Insights. The 📋 Log and 📝 Routines tabs are removed
  (past-workout list, add-a-workout form, workout types list, exercise library card, "Start a routine").
- Nothing saved is deleted: past workouts still count for Insights, streaks, records and "last time" numbers.
  My workouts are the same saved routines (no change to how data is saved). ✏️ on "Also done today" still opens a workout.
- 💪 My workouts: "+ New workout" and tap a workout to edit it: name, type, and exercises. Each exercise has any name
  I type (with optional 🔍 ideas from the built-in list), "Weights" (sets × reps × kg, optional rep range) or
  "Time" (minutes, km); add, rename, remove, reorder. Each workout has "☀️ Do today" and Delete (Undo).
- ✨ Ready-made workouts stay as optional ideas in My workouts: view, "Save to my workouts", "☀️ Do today".
- ☀️ Today: "Choose today's workout" lists my workouts (and "Nothing today"); the choice is for today only.
  If I haven't chosen, 🗓️ My week's plan for today is used. New gym setting `todayPick` ({ date, routineId }).

| Code | Unit |
|---|---|
| GYM-15 | Remove Log and Routines tabs; 💪 My workouts tab (create / edit / delete my own workouts with my own exercise names, ready-made ideas); choose today's workout on ☀️ Today (overrides My week for today) |

---

## FOOD LIBRARY: built-in Indian foods (added 27 Nov 2026)
About 400–500 foods that ship with the app, so logging is quick without typing nutrition values.

**Accuracy rules (most important)**
- Nutrition values are never written from memory. Every value comes from a source file and every food
  stores its source.
- Raw ingredients: USDA FoodData Central (public domain, CC0; credit "USDA FoodData Central" in About).
  Each one stores its FDC number, e.g. `USDA FDC 169756`.
- IFCT 2017 (NIN/ICMR) is **not used**: the book says it may not be stored electronically to make a product
  without NIN's written permission. It can be added later only if I get that permission in writing.
- Raw ingredients USDA doesn't have are left out (listed in PROGRESS.md), not guessed.
- Cooked dishes, snacks, street food and sweets: calculated from one standard home recipe (ingredients in grams,
  cooked weight, portion) using the USDA ingredients above. The recipe is stored with the dish as its source,
  e.g. "Recipe: toor dal 30 g, ghee 5 g, onion 20 g … → 150 g cooked". These show an **"approx."** label.
- Packaged foods: generic kinds only (e.g. "Cornflakes", "Potato chips", "Instant noodles"), no brand names,
  from a matching USDA entry, labelled "approx.".
- A nutrient is filled only if every ingredient has it in USDA; otherwise blank (unknown), same rule as recipes.
- Values are rounded: kcal to 1, grams to 1 decimal, mg/µg to 1 decimal.

**Library file `food/library.js`** (part of the app code, works offline, target under 120 KB, loaded only
when the Food screen opens, no personal data). Made once on my laptop with a small helper that reads the
USDA files; the helper and the USDA files stay on the laptop and are not part of the app.
- Each food: `id` (fixed, e.g. `lib-dal-tadka`, never reused or renamed), `name`, `aka` (other names:
  Hindi / Hinglish / regional spellings, e.g. bhindi = okra = lady finger), `group` (staple / dal / vegetable /
  meat & egg / dairy / fruit / snack & street food / sweet / drink / packaged / raw ingredient), `region`
  (North / South / East / West / all-India, optional), `portions` (list of `{ name, grams }`, e.g. 1 katori 150 g,
  1 roti 40 g, 1 piece, 1 glass 250 ml, 1 plate, 1 tbsp; grams always available), `approx` (yes for dishes),
  `source`, and the same nutrients per 100 g as My Foods: kcal, protein, carbs, fat, fibre, sugar, saturated fat,
  sodium, plus the other micros where reliable.
- Groups covered: staples, regional dishes (North / South / East / West), snacks and street food, drinks, sweets,
  common packaged foods.

**Using it (small data additions, no migration)**
- Search shows built-in foods and My Foods together, matches every name in `aka`, and is spelling-tolerant
  (ignores capitals, spaces and doubled letters, common Hinglish swaps like aa/a, ee/i, oo/u, w/v, ph/f, and one
  or two wrong letters). My Foods come first.
- Logging a built-in food works like logging my own food: pick a portion (katori, roti, piece …) or grams. The log
  entry gets one new optional field `libId` (instead of `foodId`) and keeps its own copy of the nutrients, name and
  portion as today, so library updates never change past days.
- ⭐ favourites and "recent" work for built-in foods too. Favourite built-in foods are kept as a list of ids
  (`libFavourites`) in food settings.
- Editing a built-in food saves my own copy in My Foods (new optional field `fromLibId`). From then on search
  shows my copy instead of the built-in one. The library itself never changes on the phone.
- Library updates come only with app releases. They never touch My Foods, recipes, logs or settings.
- The library is not synced to Google Sheets and not included in backups (it is app code). Logged entries sync
  and back up as usual, showing the food name.
- Not included (ask later if wanted): using built-in foods as ingredients inside my own recipes (FOOD-5).

**Spot-check list before release:** the 50 most common foods with portion, kcal, protein, carbs, fat, fibre,
sugar, sodium and source, as a file on my laptop for me to check against a packet or app I trust.

| Code | Unit |
|---|---|
| FOOD-7 | Raw ingredients (~120–150) from USDA FoodData Central into `food/library.js`, each with names, other names, portions and its FDC number; list of ingredients USDA doesn't have |
| FOOD-8 | Cooked dishes, snacks, street food, sweets, drinks and packaged kinds (~300) calculated from standard home recipes, each with its recipe as source and "approx." |
| FOOD-9 | Spot-check list of the 50 most common foods with values and sources (I check it before the screens are built) |
| FOOD-10 | Spelling-tolerant search of built-in foods and My Foods together, other names, "approx." label and source shown on each built-in food |
| FOOD-11 | Log a built-in food with its portions (katori, roti, piece, glass, plate, tbsp, grams); favourites and recent for built-in foods |
| FOOD-12 | Edit a built-in food → my own copy in My Foods (copy replaces it in search); USDA credit in About; check that a library update leaves My Foods, recipes and logs untouched |

---

## PRIVACY: what leaves my phone, PIN lock, discreet mode (added 1 Dec 2026)
Built in pieces around the two new modules below. Nothing here changes saved entries.

**Per-section switches (Settings → 🔒 Privacy)**, one row per section (Water, Sleep, Weight, Food, Money, Tasks,
Reading, Medical log, Gym log, Find Out, Skincare, Period tracker), each with two switches:
- ☁️ **Google Sheet**: ON for every existing section (works exactly as now), ON for Skincare, **OFF for Period tracker**.
- 📊 **Excel export**: ON for every section, **OFF for Period tracker** (the doctor export in PER-6 is separate and
  always available).
- Switching ☁️ OFF: nothing more of that section is sent; anything still waiting in the outbox is dropped. Rows already
  in the Sheet stay (a note says I can delete that tab myself in Google Sheets).
- Switching ☁️ ON: asks "Upload your X existing entries now?" (same no-duplicates upload as "Sync everything now").
- "Sync everything now" and "Change account" skip sections that are OFF. A Sheet tab is made only when its first row
  arrives, so sections that are OFF never get a tab.
- Saved in a new `privacy` settings row (`sheetOff`, `excelOff`: lists of section names). Settings are never synced.
- 📸 Skin photos are never synced, never in Excel and never in the JSON backup (no switch for them).
- The full JSON backup (CORE-7) still contains every section's entries (it's my own restore file), except skin photos.

**PIN lock (optional)** for Period tracker and Medical log, each switched on separately, one shared 4-digit PIN.
- Stored only as a scrambled (hashed) value in settings, never the PIN itself.
- Asked when the section opens; stays unlocked until the app is closed or in the background for 5 minutes.
- While locked: the Home card shows only "🔒 Locked · tap to unlock" (no numbers), Quick add and the buddy skip it,
  and Skincare hides cycle-phase insights.
- "Forgot PIN?": type the word RESET to remove the PIN. No data is deleted.
- Plain note in Settings: it stops casual peeking on my phone; it is not encryption.

**Discreet mode (optional)**: Period tracker is called "Cycle 🌙" on Home, the menu, More, Quick add, notifications and
the buddy, with neutral wording ("Cycle day 1", "Next cycle in ~2 days", "Started ✓" / "Ended ✓", flow shown as
"Light / Medium / Heavy" only inside the section). Inside the section the real words stay.

| Code | Unit |
|---|---|
| PRIV-1 | Settings → 🔒 Privacy: ☁️ Google Sheet switch per section (Period OFF by default), outbox respects it, upload-on-switch-on, "Sync everything now" skips OFF sections |
| PRIV-2 | 📊 Excel export switch per section (Period OFF by default); skin photos never in Excel or JSON backup |
| PRIV-3 | Optional 4-digit PIN lock for Period tracker and Medical log (set / change / remove, auto-lock, locked Home card, Forgot PIN) |
| PRIV-4 | Optional discreet mode: "Cycle 🌙" name and neutral wording on Home, menu, Quick add, buddy and notifications |

**Changes on 1 Dec 2026 (after the redesign):** "Show live bias toasts" and "Order of spaces" removed; ⏳ Find Out has no "Time = ₹" tab and no work & salary settings, and Life + Screen time are one tab whose hours (activities + screen time) can't exceed 24; XP is called AP (Aura points); "Dump" is "One shot"; Home gets a pinned note (✏️ next to sync); the Day Aura gets a note and an image download.

---

## SKINCARE: Skincare 🧴 (added 1 Dec 2026)
Minimum taps: the AM / PM routine and the face rating are **1 tap on the Home card**.
Folder `skincare/`, screen `#/skincare`, its own pastel accent (`mod-skincare`, a soft latte/cream), emoji 🧴.
Tabs: ☀️ Today, 🧴 Products, 📊 Insights, 📸 Photos.

**Saved data (new drawers, one storage migration; existing data untouched)**
- **Product (`skinProducts`):** `name`, `step` (cleanser / toner / serum / moisturiser / sunscreen / mask / other),
  `when` (am / pm / both), `days` (list of mon…sun; default every day), `openedDate` (optional),
  `shelfMonths` (optional, months after opening), `startedDate` (first day it was in a routine; for New-product watch),
  `active` (yes/no; finished products are kept for history), `note` (optional).
- **Routine done (`skinRoutines`, one per date + slot):** `date`, `slot` (am / pm), `productIds` (ticked),
  `skippedIds` (scheduled but unticked).
- **Skin check (`skinChecks`, one per date, saving again replaces it):** `date`, `rating` (1–4 = 😣 😐 🙂 😍),
  `tags` (acne / dry / oily / redness / glowing), `note` (optional).
- **Photo (`skinPhotos`, phone only):** `date`, the shrunk image, `note`. Never in the outbox, Sheet, Excel or backup.

**Rules**
- Today's scheduled products = active products whose `when` matches the slot and whose `days` include today.
- "☀️ AM done" / "🌙 PM done" ticks all of them in one tap (Undo). Tapping a product afterwards unticks it (skipped).
- Routine streak = days in a row with every scheduled slot done (a day with nothing scheduled doesn't break it).
  Consistency % = slots done ÷ slots scheduled over the last 30 days.
- Expiry = `openedDate` + `shelfMonths`. Alert 14 days before and when expired (Skincare and the Home card).
- "🛒 Running low" on a product: one tap makes a ✅ Task "🧴 Buy <name>" (no date, normal priority). If that task is
  already open, it says so instead of making a second one.
- New-product watch: for 2–4 weeks after `startedDate`, compare my average rating with the 4 weeks before
  ("Since starting Test Serum: 🙂 3.4 vs 😐 2.6 before"). Shown only with at least 5 ratings on each side.
- Insights (simple rules, no AI), only with enough data (at least 14 skin checks and 5 days in each group):
  rating on days after ≥ my sleep target vs shorter nights (😴), on days I met my water goal vs not (💧),
  and by cycle phase (🌸, from `core/cycle.js`; hidden while Period tracker is PIN-locked, neutral words in discreet
  mode). "Acne vs cycle phase" counts acne tags (skin check) plus the acne symptom (Period tracker) per phase.

**Home, menu, sync and export:** Home tile and Today card with the two 1-tap buttons (AM / PM, showing ✓ when done),
the 1-tap face row, and an expiry warning when due. Customise menu / More entry and Quick add. Google Sheet tab
"Skincare" with a "Type" column (Product / Routine / Skin check) and readable columns, product names instead of IDs
(only when its ☁️ switch is ON). Excel sheet "Skincare" (when 📊 is ON). Apps Script: paste the new Code.gs once.

| Code | Unit |
|---|---|
| SKN-1 | 🧴 Skincare screen, accent, tabs, Home tile and Customise menu / More entry; drawers (migration); 🧴 Products: add / edit / delete (Undo), finished products; "Skincare" Sheet tab and Excel sheet |
| SKN-2 | ☀️ Today: 1-tap "AM done" / "PM done" (in Skincare and on the Home card) ticking today's scheduled products, tap to untick a skipped one, Undo |
| SKN-3 | Skin check: 1-tap face rating (Skincare and Home card), optional tags and note, one per day, past checks list |
| SKN-4 | Routine streak and consistency %, expiry alerts (Skincare + Home), 1-tap "🛒 Running low" → ✅ Task with no duplicates |
| SKN-5 | New-product watch (2–4 weeks after starting vs 4 weeks before) |
| SKN-6 | 📊 Insights: skin vs sleep, water and cycle phase, acne vs cycle phase (build after PER-3) |
| SKN-7 | 📸 Progress photos: add (shrunk), gallery by date, compare two side by side, delete; phone only, with a clear "not backed up" note |

---

## PERIOD: Period tracker 🌸 (added 1 Dec 2026)
Minimum taps: "Period started" / "Period ended" and today's flow are **1 tap on the Home card**.
Folder `period/`, screen `#/period`, its own pastel accent (`mod-period`, a soft mauve), emoji 🌸.
Tabs: ☀️ Today, 🗓️ Calendar, 📊 Cycles, ⚙️ Settings.

**Always shown clearly (Today tab, Calendar and doctor export):** "Predictions are estimates. Don't rely on them for
contraception. See a doctor if your cycles are very irregular, shorter than 21 days, longer than 35 days, or your
period lasts more than 7 days."

**Saved data (new drawers, one storage migration; existing data untouched)**
- **Period (`periods`):** `startDate`, `endDate` ('' while ongoing). Past periods can be added and edited (for history).
- **Day log (`periodDays`, one per date, saving again replaces it):** `date`, `flow` ('' / light / medium / heavy),
  `symptoms` (cramps / bloating / headache / back pain / acne / cravings / tiredness), `mood` ('' / 😊 / 😐 / 😢 / 😠),
  `note` (optional).
- **Settings (not synced):** `expectReminder` (yes/no, default yes), `pillReminder` (yes/no, default no), `pillTime`
  ('HH:MM'), `pillTaken` (last date ticked), `gynaeTypeId` (which Medical log visit type to show; pre-picked by a
  name containing "gynae", may be empty).

**Calculations (`core/cycle.js`, so Skincare can use them without importing the Period module)**
- Cycle length = days from one start to the next. Averages use the last 6 complete cycles (default 28 / 5 days
  until 2 cycles are logged, clearly marked "not enough data yet").
- Predicted next start = last start + average cycle. Estimated fertile window = predicted start − 19 to − 13 days
  (ovulation about 14 days before). Shown for the next cycle only.
- Cycle day and phase: menstrual (period days), follicular, ovulation (estimated window), luteal.
- Irregular flag: shortest and longest of the last 6 cycles differ by more than 7 days, or any cycle < 21 or > 35 days,
  or a period > 7 days. Shows the gentle "see a doctor" note.

**Reminders** (phone notification when the app is open or recently used, banner on app open, same limits as Tasks):
"Period expected in 2 days" (once per cycle) and the optional daily pill reminder at a chosen time with a 1-tap
"✓ Taken" (on Home card and in the banner).

**Links:** Medical log visits of the chosen type appear on the calendar as 🩺 (date only; tap opens the visit).
Skincare uses `core/cycle.js` for cycle-phase insights (SKN-6).

**Export for my doctor:** choose a range (last 6 months / 12 months / all). Excel file with a Summary sheet (average
cycle and period length, irregular flag, the estimate note), a Cycles sheet (start, end, cycle length, period length)
and a Daily log sheet (date, flow, symptoms, mood, note). PDF: a printable page in the same layout → phone's Print →
"Save as PDF" (no library, works offline). Works whatever the 📊 Excel switch says, because I start it myself.

**Home, menu, sync and export:** Home tile and Today card with the 1-tap "🌸 Period started" (changes to
"Period ended" during a period), the 1-tap flow row during a period, cycle day and "next in ~X days"; Customise menu /
More entry and Quick add. Google Sheet tab "Cycle" with a "Type" column (Period / Day log) only when its ☁️ switch is
turned ON (OFF by default). Excel sheet "Cycle" only when its 📊 switch is ON (OFF by default).

| Code | Unit |
|---|---|
| PER-1 | 🌸 Period screen, accent, tabs, Home tile and Customise menu / More entry; drawers (migration); 1-tap "Period started" / "Period ended" (screen and Home card, Undo); add / edit / delete past periods; estimate note; "Cycle" Sheet tab and Excel sheet (OFF by default) |
| PER-2 | Day log: 1-tap flow during a period (screen and Home card), symptom chips, mood and note on any day |
| PER-3 | `core/cycle.js`: average cycle and period length, predicted next period, fertile window, cycle day and phase, irregular flag; 📊 Cycles tab and Home card line |
| PER-4 | 🗓️ Calendar: month view with period days, logged days, predicted period, fertile window, 🩺 gynaecologist visits from Medical log; tap a day to log |
| PER-5 | Reminders: "expected in 2 days" and optional daily pill reminder with 1-tap "✓ Taken" |
| PER-6 | "Export for my doctor": range picker, Excel file (Summary, Cycles, Daily log) and printable page for PDF |

---

## REDESIGN: cozy 13-space redesign (planned 1 Dec 2026)
Visual and interaction reference: `lifetracker_full_interactive_prototype.html` (laptop only, never uploaded).
The full wish list is the "Master product & UI/UX redesign prompt" from 1 Dec 2026; this section is how it is built.

**Decisions (1 Dec 2026)**
- The look is rebuilt in our own CSS (no Tailwind, no internet). The font stays Nunito (saved locally).
- Colours follow the prototype (CLAUDE.md updated): cream canvas `#FFFBF7`, white cards, charcoal text.
  Lavender: home, sleep, philosophy. Sky blue: water. Peach/coral: food, gym. Mint/emerald: money, tasks, weight.
  Beige/amber: skincare. Rose/blush: medical, period. Lime/sage: reading. Teal: find out.
- Nothing already built is lost. Features the prototype doesn't show stay and move into the new layout
  (Find Out's Life in weeks and Screen time, Period day log, reminders and doctor export, Google Sync,
  themes and fonts, backup, privacy switches). "Your time = your money" moves into Money → Tools → ⚡ Reality.
- Still IndexedDB through `core/storage.js` only (the prototype's localStorage is not copied).
  Every new field is optional with a safe default; new drawers come with a storage migration; existing
  entries are never rewritten. Each unit lists its data changes in PROGRESS.md before building.
- Numbers that can be worked out (XP, level, streaks, scores, Reality maths, aura colours) are calculated on
  screen, not stored. Only choices are stored (Grace Shield days, humor mode, Low-Battery days, etc.).
- SKN-6, SKN-7, PRIV-3 and PRIV-4 are built after the redesign, in the new look.
- Not copied: anything that needs the internet or an outside service. Voice input uses the phone's own speech
  feature only where it works offline-friendly; otherwise the sample phrases and typing are used.

**Shared pieces (build first)**
| Code | Unit |
|---|---|
| RD-1 | New look: colour tokens for all 13 spaces, cream canvas, white rounded cards, soft shadows, Cozy Night mode (works with the existing appearance settings), sub-tab pills, chips, steppers, sliders, bottom sheet and "Optional details ▾" drawer in `core/ui.js` |
| RD-2 | App shell: 5-tab bottom bar (🏠 Home, 🧭 Spaces, morphing ➕, 📊 Insights, 🍄 Me), header with "[emoji] [Space] ▾" switcher sheet and 💬 Dump button. Replaces More panel and "Customise menu" (old menu setting kept, unused). Old links keep working |
| RD-3 | Morphing ➕ button: colour and label follow the space (+ Log, + Drink, + Meal, + Spend…); opens that space's quick composer sheet. Spaces whose composer comes later open their current add form |
| RD-4 | 🧭 Spaces hub: live search, 3 groups (Daily Core, Body & Care, Mind & Growth), every tile with a live status pill |
| RD-5 | 🍄 Me tab: XP and level bar (worked out from what you log), streak with 🛡️ Grace Shields, Cozy Night toggle, humor vibe (🎬 Sitcom Wit / 🌿 Soft & Calm), "Show live bias toasts", and all existing settings, backup, export, sync and appearance moved in |
| RD-6 | Humor engine (never the same line twice in a row), toast system, confetti, mushroom buddy moods (sleeping, glowing, hyped, cozy, calm) and tappable speech bubble |
| RD-7 | Home: story rings + full-screen story quick-log (tap left/right), filter chips, Today cards with long-press quick reactions |
| RD-8 | 🪫 Low-Battery mode: quiet Home, Grace Shield for today, 4-7-8 breathing orb, 3 gentle micro-wins |
| RD-9 | 🔮 Day Aura (animated canvas from what you logged today) and 🧾 Life Receipt (thermal receipt animation, persona stamp, barcode, copy summary) |
| RD-10 | 💬 Text your day: chat-style sheet, simple offline sentence reader for water, food, money, gym, skincare, reading, meds, tasks, sleep, philosophy; toggle pills; logs all at once with combo toast |
| RD-11 | 📊 Insights tab: 4-pillar Readiness/Synergy score (food, water, gym, sleep), gap cards with 1-tap fix buttons, cross-space links summary |

**Cross-space links (built inside the space units below)**
- Medical visit with an amount ↔ a linked Money expense (Health & Gym), kept in step on edit/delete, "💸 In Money ↗" badge.
- Skincare product price/lasts ↔ Money purchase on add and "🔄 Refill", and daily cost into ⚡ Reality.
- Gym workout → Food targets (+220 kcal, +20 g protein, if switched on) and Water (+500 ml boost).
- Weight → "🍱 Auto-Sync Food Targets". Saved recipe cooked → "Sweep to Savings Jar" card.

**Spaces (in this order)**
| Code | Unit |
|---|---|
| WTR-R1 | 💧 Today: wave orb, 25/50/75/100% checkpoints, 1-tap vessel grid, drink types with hydration %, custom pour, + Drink sheet (save new vessel) |
| WTR-R2 | 💧 History (7-day summary, tappable chart, filters, +1 / Log today, Undo) and Daily Goals (presets, slider, context boosts, morning/afternoon/evening split, vessel customiser) |
| FOOD-R1 | 🍱 Today: calories, Calorie Quality Score, macro bars, meal slot and portion chips, recipes strip, Same as yesterday, Undo, synergy nudge; 3-mode + Meal |
| FOOD-R2 | 🍱 Micros: vitamins, minerals, supplements and custom micros; whole-food vs supplement stacked bars; supplement checklist; biggest gaps |
| FOOD-R3 | 🍱 Recipes: food library builder with custom micronutrients, recipe combiner with ±0.5× steppers and live totals |
| FOOD-R4 | 🍱 History (calories / quality chart, tap a day, Log today) and Goals (Lean Cut / Balanced / Muscle, sliders, micro targets, Gym auto-sync) |
| MON-R1 | 💸 Today: Safe to Spend Today, savings rate, month left, usual spends, ₹0 No-Spend Day with streak, joy tags; 3-mode + Spend (expense, income, freeze buy) |
| MON-R2 | 💸 History (chart with no-spend days, worth-it vs impulse, filters, Log today) and Budgets (category envelopes with sliders, bills & subscriptions radar with Pay) |
| MON-R3 | 💸 Savings: jars with top-ups, 48-hour Impulse Cool-Off Vault, "Resisted! Move to Jar" |
| MON-R4 | 💸 Tools → ⚡ Reality: daily/hourly income and spend, all cycles (monthly, 28-day, LPG, multi-year, skincare, variable), Solo/Couple/Family/Flatmates, Consumption share vs Earner burden, Freedom Clock, time-price converter, editable breakdown. Takes over Find Out's "Your time = your money" data |
| MON-R5 | 💸 Tools → 🤝 Split (Equal with checkboxes, Exact, %, Shares; fewest transfers; Settle) and 🔄 IOU (lent / borrowed, part payments, Settle all, 💬 Ping copy) in the new look, keeping existing groups and loans |
| MON-R6 | 💸 Tools → 📊 Export: From/To and presets, choose parts, live preview, Excel, CSV, Copy for Google Sheets |
| SLP-R1 | 😴 Tonight: 1-tap Bed/Awake with time windows and "Log anyway", wake-up cut-off auto-close with Edit, 📅 Log date & time composer (quality, factor tags), edit/delete any night |
| SLP-R2 | 😴 Naps (live timer, presets, late-nap heads-up), History (night + nap stacked chart, goal line, Sleep Bank), Goal & Rules |
| MED-R1 | 🩺 Visit composer: who chips (+ custom), doctor with recent chips, blood test Yes/No and test tags, amount ↔ Money link, date, notes, photo/PDF with preview |
| MED-R2 | 🩺 Visits (search, person/type filters, sort, Edit, 🔁 Follow-up, Delete with linked expense) and Insights (frequency, 6-month chart, family spend, doctors, blood-test share, copy doctor summary) |
| MED-R3 | 🩺 Pill Box: daily medicine checklist, Take all, add/edit schedule |
| WGT-R1 | ⚖️ Log & BMI: anchored ±0.5/±0.1 stepper, kg/lbs, context tags, date picker, BMI and target BMI, colour gauge, healthy range |
| WGT-R2 | ⚖️ History (7-day smooth average, raw points, target line) and Target & Height (cm or ft/in, goal bar, weekly pace ETA, Auto-Sync Food Targets) |
| GYM-R1 | 🏋️ Live Workout: pre-filled last weight/reps, 1 tap per set, 60 s rest bar (+15 s / Skip), PR confetti, Finish & Save with Food/Water links |
| GYM-R2 | 🏋️ Build Week (split templates, Mon–Sun planner, Load into Live Workout) and Activities (8 kinds, duration, intensity, calorie estimate) |
| GYM-R3 | 🏋️ Insights: weekly goals with bars, 7-day minutes/volume chart, past sessions with Repeat, PR Trophy Cabinet |
| SKN-R1 | 🧴 Today (AM/PM, Complete all, skin mood bar) and Shelf (+ Product presets, pill toggles, price and lasts, PAO drawer, ₹/day and work-minutes/day, Refill → Money, feeds Reality) |
| SKN-R2 | 🧴 Insights (calm cards: water, food, gym, sleep, routine) and Photos (3-column grid) |
| PER-R1 | 🌸 Cycle: countdown ring, Period started / ended, Next period, Ovulation est. (−14 d), cycle span, optional chips. Existing day log, reminders and doctor export kept |
| PER-R2 | 🌸 Forecast (month calendar, tap to mark, next 4 cycles) and History (list, edit/delete, + Log past period, Auto-avg / Manual with steppers) |
| TSK-R1 | ✅ Eat-the-frog card, Pomodoro (25/15/5), priority pills, quick task presets |
| RDG-R1 | 📚 Current book hero, page slider, reading timer, streak, quote cards |
| FO-R1 | ⏳ 7-day N=1 experiments (hypothesis, daily verdict) and Curiosity Queue; Life in weeks and Screen time kept as tabs |
| PHIL-R1 | ⚫ Philosophy space (`philosophy/`): rotating thought starters, quick reflections, Tenets deck; builder's note kept |
| RD-12 | Final check: every space at 360px and desktop, light and dark, offline, all cross-space links, exports; fix what's found |

---

## Suggested build order
CORE-1 → CORE-2 → CORE-3 → CORE-4 → CORE-5 → WTR-1 → SHEETS-SYNC → WTR-2 → CORE-6 → WTR-3 → WGT-1…3 →
SLP-1…2 → MON-1…6 → TSK-1…2 → CORE-9 → TSK-3…4 → RDG-1…4 → FOOD-1…6 → MED-1…6 →
CORE-7 → CORE-8 → HOME-1 → HOME-SUMMARY → GYM-1…7 → REF-1…7 → GYM-8…10 → GYM-11…15 → FO-0…10 → FOOD-7…12 →
PRIV-1 → PRIV-2 → SKN-1…5 → PER-1…6 →
REDESIGN: RD-1…11 → WTR-R1…2 → FOOD-R1…4 → MON-R1…6 → SLP-R1…2 → MED-R1…3 → WGT-R1…2 → GYM-R1…3 →
SKN-R1…2 → PER-R1…2 → TSK-R1 → RDG-R1 → FO-R1 → PHIL-R1 → RD-12 → SKN-6 → SKN-7 → PRIV-3 → PRIV-4

---

## HOME-SUMMARY: richer home screen (build after all modules)
Replaces the "Your daily summary will appear here ✨" placeholder card and adds to the home screen.
Everything is worked out from saved data on screen; nothing new is stored.

| Code | Unit |
|---|---|
| HOME-SUMMARY | Streak chip; today's progress rings (water, calories, sleep); mini 7-day chart; rule-based encouraging message from my own data; live stats on each module card; reading check-in banner; floating quick-add "+" button |
