# Lifetracker: Progress

## CORE-1: Styles and UI kit (23 Nov 2026)
**Built**
- `core/styles.css`: all colours, spacing, corner rounding and text sizes as CSS variables;
  light and dark sets that follow the phone setting; system fonts only.
- `core/ui.js`: shared pieces — card, button (primary / secondary / ghost / danger, with
  optional icon), labelled input (text, number, date, time, textarea, select) with an error
  message, list and list row (title, subtitle, right-side text, action buttons, tappable),
  empty state, and a few inline SVG icons.
- `index.html`: a sample page showing every piece. CORE-3 will replace it with the real home screen.
- Checked at 360px wide in light and dark mode: no sideways scrolling, all tap areas ≥ 44px.

**Update (23 Nov 2026): cute pastel restyle**
- Soft pastel colours with one pastel accent per module (class `mod-<module>`), extra-rounded
  cards, pill buttons, soft shadows instead of borders and divider lines, a small bounce on tap
  (off when the phone asks for reduced motion), and dark text on pastels for contrast in both modes.
- `core/ui.js`: new `modules` list (emoji + name), `badge()`, `card({ module })` adds the emoji
  to the title, `emptyState({ emoji })`.
- Sample page now shows all 8 module colours.
- CLAUDE.md design rules updated so every future unit uses this style.

**Update (23 Nov 2026): Nunito font saved locally**
- `core/fonts/Nunito-Variable.ttf` (277 KB, one file for all weights) from Google's official
  Nunito project, with its free licence in `core/fonts/OFL.txt`. Loaded from `core/styles.css`.

**Known issues**
- CORE-5 must add `core/fonts/Nunito-Variable.ttf` to the offline cache list (no `sw.js` yet).
- The page must be opened through a local web server (e.g. http://localhost:...), not by
  double-clicking the file, because browsers block this kind of script from plain files.
- Not yet offline or installable (that is CORE-5), so `sw.js` doesn't exist yet.

## CORE-2: Storage helper (23 Nov 2026)
**Built**
- `core/storage.js`: one on-device database called `lifetracker` (version 1) with one drawer per kind
  of data: water, sleep, weight, foods, foodLog, recipes, expenses, categories, tasks, books,
  checkins, reflections, markers, reports, plus a settings drawer with one row per module.
- Actions: `add`, `get`, `update`, `remove` (gives back the deleted entry), `restore` (for Undo),
  `list`, `listByDate`, `listByDateRange`, `getSettings` (fills in defaults) and `saveSettings`.
- Every new entry automatically gets a random ID plus "created" and "updated" times.
- Dated drawers can be searched by date: most use `date`, tasks use `dueDate`, books use `startDate`
  and reflections use `weekStart`.
- Safe upgrades: a numbered list of upgrade steps. Future changes add a new step, so saved data is kept.
- Sample page has a temporary "Storage check (CORE-2)" card. It saves a test entry, then checks,
  changes, deletes, restores and removes it, leaving nothing behind. All checks pass.

**Known issues**
- The storage check card is temporary; CORE-3 replaces the sample page.
- Nothing is backed up off the phone yet (that is CORE-7). Clearing the browser's site data deletes it.

**Update (23 Nov 2026): temporary test notes box**
- A "Test notes" box (type a note, save it, see saved notes) was added to the sample page to try
  saving real data, tested, then removed. It was never committed; the sample page is unchanged.
- Leftover: any notes saved during the test stay in the settings storage under `_testNotes`.
  They are unused and harmless, and can be cleared later if wanted.

## CORE-3: App shell (23 Nov 2026)
**Built**
- `index.html` is now the real app (the sample page and storage check are gone): a title bar showing
  the current screen's emoji and name, the screen area, and a bottom menu bar.
- Bottom menu bar: 🏠 Home, 💧 Water, 🍱 Food, 💸 Money, ✅ Tasks and 🌈 More. The open screen's button
  lights up in its module colour. "More" opens a panel with 😴 Sleep, ⚖️ Weight, 📚 Reading and
  🩸 Blood tests (close it with ✕, by tapping outside, or Back/Escape).
- `core/router.js`: each screen has its own address (e.g. `#/water`), so Back and refresh work.
  A module's file loads only when first opened. Unknown addresses go home. Each module's
  `index.js` exports `render(root, { path })`.
- Home screen: a greeting and one pastel tile per module. (The "today" summary is HOME-1.)
- Each module folder has a starter `index.js` showing a "Coming soon" card in its colour.
- `core/styles.css`: styles for the title bar, menu bar, More panel and tiles. `core/ui.js`: new ✕ icon.
- Checked at 360px wide in light and dark mode: all 8 screens open, no sideways scrolling,
  menu buttons 56px tall, no errors.

**Known issues**
- CORE-5 must add `core/router.js` and the 8 module `index.js` files to the offline cache list.

**Update (23 Nov 2026): home screen polish**
- 20px space between content and the screen edges everywhere. The bottom menu bar now floats
  with a gap on all sides instead of touching the edges.
- Greeting by time of day in Kolkata ("Good morning / afternoon / evening", with ☀️ 🌤️ 🌙),
  plus your name if one is saved, and today's date below it (e.g. "Monday, 23 Nov 2026").
- Placeholder card "Your daily summary will appear here ✨" above the module tiles.
- Dark mode uses slightly softer pastels (dark text stays readable). Phones show 2 tiles per row.
- `core/dates.js` started early with 3 helpers (today's date, current hour, show a date);
  CORE-4 adds the rest.
- SPEC.md: new unit HOME-SUMMARY added at the end of the build order.

**Known issues**
- There's no way to type your name yet: it's read from a "profile" settings row that CORE-8
  (Settings screen) should add a box for. Until then the greeting has no name.
- CORE-5 must also add `core/dates.js` to the offline cache list.

## Spec update (23 Nov 2026): Customise menu planned for CORE-8
- SPEC.md: the Settings unit (CORE-8) now includes "Customise menu". Home stays first and More last;
  I pick 4 modules for the bottom bar and order them with up/down arrows; the rest go into More;
  the same arrows set the home card order; the choice is saved; "Reset to default" brings back
  Water, Food, Money, Tasks. Not built yet.
- Reminder for CORE-8: also add a box to type your name for the home greeting.

## CORE-4: Dates and formatting helpers (23 Nov 2026)
**Built**
- `core/dates.js` finished (the 3 existing helpers are unchanged). New helpers, all in Kolkata time:
  yesterday, current time and date-time, add/subtract days, days between two dates, Monday of the
  week, "is it Sunday", first/last day of a month, a list of dates in a range, and nice display of
  months ("Nov 2026"), times ("6:15 am") and date-times ("23 Nov 2026, 6:15 am").
- Sleep: works out minutes asleep from bed time to wake time, correct past midnight
  (23:30 → 06:15 = 6 h 45 m), and shows durations as "6 h 45 m".
- New `core/format.js`: paise → ₹ with Indian grouping (₹1,23,456.50; whole rupees show as ₹500),
  typed amounts → whole paise ("1,23,456.50", "₹ 99"; rejects negatives and 3+ decimals), and
  metric units: ml/L, kg (1 decimal), cm, kcal, g, mg, µg. Blank (unknown) values show as "—".
- Tested 58 tricky examples (month ends, new year, leap years, midnight, crore amounts): all pass.
  Home screen still works with no errors. No screens or saved data changed.

**Known issues**
- Decided (23 Nov 2026): times are shown in 12-hour style ("11:30 pm") and stored as 24h.
- CORE-5 must also add `core/format.js` to the offline cache list.

## CORE-5: Offline app and install (23 Nov 2026)
**Built**
- `manifest.webmanifest`: app name "Lifetracker", cream background, full-screen phone look,
  opens on Home.
- `icons/`: a cute smiley face on a lavender-to-pink background, at the sizes phones need
  (192, 512, a round-shape-safe 512 for Android, 180 for iPhone, 32 for the browser tab).
- `sw.js` (offline helper, cache version 1): saves every app file on the phone (page, all `core/`
  files, the Nunito font, the 8 module screens, icons) so the app opens with no internet. Opening
  any address gives the saved app. When a new version is saved, the app reloads itself once.
- `index.html`: links the manifest and icons and turns on the offline helper. When the phone offers
  to install the app, a "📲 Install app" button shows on Home. It disappears after it's tapped or
  the app is installed. iPhones don't offer this; use Share → "Add to Home Screen".
- `core/styles.css`: hides the empty install spot so it leaves no gap.
- Checked in the built-in browser at 360px wide, light and dark: manifest and all icons load,
  the install button appears, is 44px tall, opens the install offer and then hides, all 9 screens
  open, no sideways scrolling.

**Known issues**
- Offline confirmed on the phone (23 Nov 2026): installed from the live link, opened in airplane
  mode, and every screen worked. (The browser built into Claude's app can't run offline helpers,
  so future offline checks need a phone or normal Chrome.)
- Rule from now on: every new file goes into the list in `sw.js` and `CACHE_VERSION` goes up by 1.
- Leftover test notes under `_testNotes` in settings (from CORE-2) are still there, harmless.

## Hosting (23 Nov 2026)
- The app is online with GitHub Pages: https://lifetracker73-creator.github.io/lifetracker/
  (code at https://github.com/lifetracker73-creator/lifetracker, branch `main`, folder `/ (root)`).
- Installed on the phone from that link. Uploading a new version (git push) updates the phone
  app the next time it's opened with internet. Saved data stays on each device and is never uploaded.

## Release v2: update message, release rule, upload safety (23 Nov 2026)
**Built**
- "✨ New version available — tap to refresh" message floats above the bottom menu bar when a new
  version has downloaded. Tapping it switches to the new version and reloads. New versions no longer
  switch over on their own. The app looks for a new version each time it comes back on screen.
- `sw.js`: cache version 2; a new version now waits until the message is tapped.
- `.gitignore`: backups, exports (.csv, .ics, backup .json), secret files and computer clutter
  can never be uploaded to GitHub. Your tracker data lives inside the phone/browser, never in this folder.
- CLAUDE.md: "Uploading" rules. "commit it" saves on the laptop only; "release" bumps the cache
  version, commits and uploads to GitHub.
- Checked at 360px, light and dark: message sits just above the menu bar, no sideways scrolling.

**Known issues**
- The message can't be tested in Claude's built-in browser (it can't run offline helpers). It will
  first appear on the phone at the next release after this one.
- This one time, the phone switches to v2 only after the app is fully closed and reopened, because
  the v1 app on the phone doesn't have the message yet.
- Every commit so far shows the email address saved in git, and GitHub shows it publicly.

## WTR-1: Log water (23 Nov 2026)
**Built**
- 💧 Water screen (baby blue): quick-add buttons for 250, 500 and 750 ml (one tap saves today's
  date, the Kolkata time and the amount). The amounts come from water settings, so CORE-8 can change them.
- "Other amount (ml)" box with an Add button. It accepts whole numbers from 1 to 5,000 ml and shows a
  friendly message otherwise.
- "Today" list, newest first, showing amount and time (e.g. "300 ml · 7:24 pm"), with a friendly
  empty message. Each row has a delete button.
- Deleting shows "Deleted 300 ml · Undo" above the menu bar for 5 seconds; Undo puts it back.
- New shared pieces: `toast()` in `core/ui.js` (short message with a button, reusable by every
  module for Undo) and `.btn-row` in `core/styles.css` (equal-width buttons on one line).
- Checked at 360px, light and dark: add, error message, delete and Undo all work, no sideways
  scrolling, all buttons ≥ 44px, no errors.

**Known issues**
- No new files, so `sw.js` didn't need changing; the phone gets this at the next "release".
- Today's total and goal progress come in WTR-2. Editing an entry isn't part of WTR-1 (delete and re-add).

## Moved to a new GitHub account (23 Nov 2026)
- The project now lives on the account `lifetracker73-creator`; new link:
  https://lifetracker73-creator.github.io/lifetracker/
- Git history was restarted with one first commit, saved under the account's private
  GitHub "noreply" email, so no personal email is in the project or its history.
- Known issue: data logged on the old link stays with the old link (a different web address);
  it doesn't carry over. The app has to be installed again on the phone from the new link.

## SHEETS-SYNC: automatic copy to Google Sheets (24 Nov 2026)
**Built**
- Every add, change, delete and Undo in any module (now and future) is saved on the phone first,
  then copied to a Google Sheet in my Google account. Nothing extra is needed per module.
- `core/storage.js`: new "outbox" drawer (database version 2, a safe upgrade; existing data untouched).
  It's written together with each entry, so no change can be missed, and keeps only the latest
  change of each entry. Settings are never synced.
- `core/sync.js`: sends the outbox in batches when the app opens, comes back on screen, comes back
  online, and shortly after each change. Retries on its own (30 s up to 10 min). Turns entries into
  readable rows: column names like "Amount (ml)" / "Amount (₹)", dates as 23-11-2026, money in
  rupees, linked items shown by name, lists as readable text.
- Status icon in the title bar: ✅ synced / ⏳ X waiting / ⚠️ problem. Tapping it explains in plain
  words, with "Try again" and "Settings".
- ⚙️ Settings screen (from More, `core/settings.js`): Google Sync section with link + key + Connect,
  "Connected: …@gmail.com ✅", "Sync everything now", "Change account" (with steps), privacy reminder.
  CORE-8 adds the rest of Settings later.
- `google-apps-script/` (Code.gs + appsscript.json): the script pasted into Google. Write-only,
  checks a secret key kept in Google's Script Properties, rejects anything that isn't a valid
  entry, saves text as plain text (never as a formula), uses the narrowest permission (only
  files it creates + my email). Creates "LifeTracker/LifeTracker <year>" files with 8 tabs, India
  region; mixed tabs have a "Type" column. Ready to save blood test photos/PDFs in
  "LifeTracker/Reports" (the app side comes with BLD-2).
- `sw.js`: cache version 3 with the 2 new files. CLAUDE.md: secret scan added as step 1 of "release".
- Set up in my Google account and tested from the laptop with real Google: connect,
  new entry, delete, offline then back online, "Sync everything now" (no duplicates). All passed.
  Edit, wrong key, broken link and offline were also tested with a pretend Google endpoint.

**Known issues**
- The phone app gets this only at the next "release"; then connect it in Settings with the same
  link and key.
- The laptop test entries live only in the laptop browser (localhost), not on the phone.
- Change account is untested (needs a second Google account).
- If the Apps Script project is ever re-created, it can't see the old files (narrow permission), so it
  makes a new LifeTracker folder; "Sync everything now" refills it.
- If the outbox ever has an entry Google refuses, sync stops with ⚠️ until fixed (data stays safe on the phone).
- CORE-7 (Backup) must leave out the Google Sync link and key, and add "Export to Excel".

## Plan decision (24 Nov 2026): release once, when the whole app is built
- All remaining units are built and committed on the laptop first; the phone gets them in one
  "release" at the end. Until then, entries made on the phone have no Google backup.
- After that release: on the phone, open More → ⚙️ Settings → Google Sync, paste the same Apps Script
  link and type the key, tap Connect. Everything logged so far is then uploaded.

## WTR-2: Today's water progress (24 Nov 2026)
**Built**
- 💧 Water screen: new "Today's progress" card at the top with a soft baby-blue bar that fills
  toward the daily goal (2.5 L for now; changeable in Settings with CORE-8).
- Under the bar: "1.25 L of 2.5 L" and "50%", plus "1.25 L to go" or "Goal reached! 🎉".
  The bar stops at full above the goal, but the % keeps counting (e.g. 130%).
- Updates straight away after adding, deleting or Undo. The total is worked out on screen;
  saved data is unchanged.
- New shared piece `progressBar()` in `core/ui.js` (with its styles in `core/styles.css`), in the
  module's colour, so later units (goals, budgets, reading) can reuse it. Screen readers hear it as a progress bar.
- Checked at 360px, light and dark: 0%, 20%, 50%, 100% and 130% all show correctly, delete and Undo
  update it, no sideways scrolling, no new errors.

**Known issues**
- Amounts of 1,000 ml or more show in litres (e.g. "1.25 L"), using the existing shared ml/L format.
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".
- Python on this laptop is broken (the "py"/"python" commands fail), so the test used a small
  temporary PowerShell web server instead.

## Laptop always shows the newest version (24 Nov 2026)
- `sw.js` (cache version 4): when the app is opened on the laptop (localhost / 127.0.0.1), it always
  loads the newest files, so every change shows after a normal reload. It uses the saved copy only
  if the laptop's web server isn't running. The phone and the live link work exactly as before.
- One time only: in laptop Chrome, tap "New version available — tap to refresh" (or close and reopen
  the tab) so this new helper takes over.

## CORE-6: Charts (24 Nov 2026)
**Built**
- `core/vendor/chart.umd.min.js`: the free chart tool Chart.js (version 4.4.7, MIT licence), saved
  in the app so charts work offline. Downloaded once; the download site's note was removed,
  Chart.js's own licence note kept.
- New `core/charts.js`: the only file that uses the chart tool. Modules call `barChart()` or
  `lineChart()` with dates and numbers and get a chart in the house style: Nunito font, the module's
  pastel colour, rounded bars, a soft pastel wash under lines, soft grid, no hard borders.
- Extras ready for later units: a dashed goal line with a small label (water goal, sleep target,
  weight goal), a second softer dashed line for averages (weight 7-day average) with a small
  legend, dates shown as "23 Nov" (full date when tapped), gaps for days with no data,
  numbers shown with the module's own format (e.g. "2.5 L", "72.0 kg").
- Redraws in the new colours when the phone switches light/dark; no animation when the phone asks
  for reduced motion; screen readers hear a short summary (date range, lowest and highest).
- `core/styles.css`: small `.chart-box` style. `sw.js`: cache version 5 with the 2 new files.
- Checked with a temporary sample page at 360px, light and dark: bar chart (30 days with goal line),
  line chart with average, and an empty chart all draw correctly, no sideways scrolling, no errors.
  The sample page was only a temporary file and is not in the app. Home screen still opens.

**Known issues**
- No charts in the app yet; the first one comes with WTR-3.
- The chart file contains two web links in its licence notes (chartjs.org and a GitHub page). The
  release secret scan will find them; they are harmless licence/credit links, not secrets.
  Decided (24 Nov 2026): keep them, and don't add them to the allowed list yet. At the final
  "release", Claude reminds me briefly what they are and I approve or decline then.
- The phone gets this at the final "release".

## WTR-3: Water history and streak (24 Nov 2026)
**Built**
- 💧 Water screen: new "History" card (baby blue) under the Today list.
- "Days to show" pill buttons: 7, 14, 21 and 30 (changed from the spec's 7/30, as asked). The chosen one
  lights up; it opens on 7. The buttons show just the number, because "7 days" doesn't fit four across
  on a 360px phone.
- Bar chart of each day's total water, with a dashed "Goal" line at the daily goal. Days with nothing
  logged show as empty (a gap, not zero).
- Streak line under the chart: "🔥 5-day streak of goal days", counting days in a row that reached the
  goal. An unfinished today doesn't break the streak; it is added once today's goal is reached. With no
  streak: "Reach your goal today to start a streak 💪".
- Chart and streak update straight away after adding, deleting or Undo. Everything is worked out on
  screen; saved data is unchanged.
- Checked at 360px, light and dark, with pretend entries over 30 days (removed afterwards): all 4
  views, streak 4 → 5 on reaching today's goal, delete back to 4, Undo back to 5, empty chart and
  no-streak message, no sideways scrolling, no new errors.

**Known issues**
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".
- The 30-day view shows a date label about every 8 days to fit the phone; tap a bar to see its full date.

## WGT-1: Log weight (24 Nov 2026)
**Built**
- ⚖️ Weight screen (mint): "Today's weight (kg)" box with a Save button. Accepts 20–300 kg (a comma
  works as the decimal point too) and rounds to 1 decimal (72.46 → 72.5). Anything else gets a friendly message.
- One weight per day: saving again replaces today's value. When today has a weight, the box shows it,
  the button says "Update", and a note says "Saved for today: 72.1 kg ✨".
- "Entries" list of all weights, newest first ("72.1 kg · Today · 24 Nov 2026"), with a friendly empty message.
- Each row has edit (opens a weight box in the row with Cancel / Save) and delete. Deleting shows
  "Deleted 72.1 kg · Undo" for 5 seconds. If that day got a new weight before Undo, the new one is kept
  and a short message says so (still one per day).
- Checked at 360px, light and dark, with pretend entries (removed afterwards, nothing sent to Google):
  bad value message, rounding, replace today, edit, delete and Undo all work, no sideways scrolling,
  buttons ≥ 44px, no new errors.

**Known issues**
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".
- Only the weight can be edited, not the date. Past days can't be logged yet (only today).

## WGT-2: Weight chart (24 Nov 2026)
**Built**
- ⚖️ Weight screen: new "History" card (mint) under the Entries list.
- "Days to show" pill buttons: 30, 90 and 365. The chosen one lights up; it opens on 30.
- Line chart of daily weight with a soft wash under it, plus a softer dashed "7-day average" line
  (the average of the weights logged in the 7 days up to each day) and a small legend. Days with no
  weight are skipped (the line joins across them).
- Under the chart: "📉 −2.4 kg since 25 Oct 2026" (or 📈 +… / ➖ No change), comparing the first and
  latest weights in the chosen view. With fewer than 2 weights in view: "Log a few more days to see your change ✨".
- Updates straight away after saving, editing, deleting or Undo. Worked out on screen; saved data unchanged.
- `core/charts.js`: line charts with more than 60 days now hide the dots (line only), so the 90 and
  365-day views don't look crowded. Shorter charts are unchanged; bar charts (water) are unaffected.
- Checked at 360px, light and dark, with 67 pretend weights over 100 days (removed afterwards; Google
  Sync isn't set up in the test browser, so nothing was sent): all 3 views, change line, delete and Undo,
  empty state, no sideways scrolling, no new errors.

**Known issues**
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".
- The 365-day view always shows a full year, so with only a few months of weights most of it is empty.
- With a long list of weights, you have to scroll past the Entries list to reach the chart.

## WGT-3: BMI and goal progress (24 Nov 2026)
**Built**
- ⚖️ Weight screen: new "My height & goal" card at the bottom. Height can be typed in **cm** or
  **feet + inches** (pill buttons to switch; switching converts what's typed). Goal weight in kg.
  Both are optional; leaving a box empty clears it. Accepts heights of 100–250 cm (3 ft 4 in to 8 ft 2 in).
- New "BMI & goal" card under "Log weight":
  - BMI from the latest weight, e.g. "BMI 23.4 · Healthy" (bands: Underweight under 18.5, Healthy
    18.5–24.9, Overweight 25–29.9, Obese 30+), with the height shown both ways ("170 cm (5 ft 7 in)").
    No height: "Add your height below to see your BMI ✨".
  - Goal progress: a mint bar from the first-ever weight to the goal, "4.0 kg to go · 50%", or
    "Goal reached! 🎉". Works for losing or gaining. No goal: "Set a goal weight below…".
- Updates straight away after saving, editing, deleting or Undo, and after saving height/goal.
- Saved data: weight settings now hold `heightCm` (always in cm), `goalKg` and a new `heightUnit`
  ('cm' or 'ftin', only remembers how you like to type height). Weights themselves are unchanged.
- Checked at 360px, light and dark, with pretend weights (removed afterwards; Google Sync isn't set up
  in the test browser, so nothing was sent): feet + inches and cm, unit switch, error messages,
  goal reached, clearing, delete and Undo, no sideways scrolling, buttons ≥ 44px, no new errors.

**Known issues**
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".
- Feet + inches are shown rounded to the nearest inch. Height and goal move to the full Settings
  screen with CORE-8 (they stay in the same saved place, so nothing is lost).

## SLP-1: Log a night (24 Nov 2026)
**Built**
- 😴 Sleep screen (lavender), four cards:
  - **Bedtime**: "🌙 Going to bed" saves the bed time now and shows "😴 Sleeping since 11:15 pm" with
    "☀️ I'm awake" (saves the night, "Good morning ☀️ You slept 7 h 30 m") and Cancel.
  - **Log a night**: bed date + time and wake date + time, starting on last night (11:00 pm → 7:00 am;
    before 7 am it starts on the night before). Shows "You slept 8 h 💤" before saving. Friendly
    messages if wake isn't after bed, the night is over 24 hours, or the wake time is in the future.
  - **Nights** list, newest first ("7 h 30 m · 11:00 pm → 7:00 am · 23 Nov 2026"), with edit (all four
    boxes in the row) and delete with "Deleted 7 h 30 m · Undo".
  - **Wake-up cut-off** (my extra request): a time, 10:00 am to start with; leave empty to switch off.
    If "Going to bed" was tapped and "I'm awake" forgotten, the night is saved with the wake time at the
    cut-off (the first cut-off after bed time), marked "⏰ auto wake", with a message to edit if needed.
- One entry per night, filed under the morning you woke up; saving a night for a morning that already
  has one replaces it (the button says "Update" and a note warns). Editing can't move a night onto a
  morning that already has one.
- Saved data: sleep entries are `date`, `bedTime`, `wakeTime` as in the spec, plus a new `autoWake`
  (Yes/No; shown as an "Auto wake" column in Google Sheets). Editing a night sets it back to No.
  Sleep settings now also hold `wakeCutoff` and `pendingBedTime` (the bed time while a night is open;
  settings are never synced). Nothing existing was changed.
- `core/styles.css`: new shared `.field-row` (date box wider than time box) so dates aren't cut off at 360px.
- Checked at 360px, light and dark, with pretend nights (removed afterwards; Google Sync isn't set up in
  the test browser): save, replace, all 3 error messages, bed → awake, forgotten wake → auto 10:00 am,
  edit, edit clash, delete and Undo, cut-off off/on, no sideways scrolling, buttons ≥ 44px, no new errors.

**Known issues**
- The automatic wake time is filled in when the 😴 Sleep screen is opened (or while it's open), not
  while the app is closed. The time saved is still the cut-off, so nothing is lost; it just reaches
  Google Sheets once the Sleep screen is opened. (HOME-1 could also do this from the home screen.)
- Tapping "I'm awake" after the cut-off has passed saves the cut-off time, not the actual time; edit it if needed.
- The cut-off setting moves to the full Settings screen with CORE-8 (same saved place, nothing lost).
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".

**Update (24 Nov 2026): Sleep buttons on the Home screen**
- 🏠 Home now has a small 😴 Sleep card at the top, so sleep is logged without opening the Sleep screen:
  - From 10 pm to 6 am (and no night open): "🌙 Going to bed" (message "Good night 🌙" with Undo).
  - While a night is open: "😴 Sleeping since 10:30 pm", and from the first 6 am after bed time an
    "☀️ I'm awake" button. Tapping it works out the sleep (bed → awake) and saves the night
    ("Good morning ☀️ You slept 8 h 15 m").
  - At other times (6 am–10 pm with no night open) the card is hidden.
  - The wake-up cut-off now also works from Home: a forgotten "I'm awake" is filled in when Home opens.
  - The card updates by itself every minute while Home is open (e.g. at 10 pm and 6 am).
- The 😴 Sleep screen keeps its Bedtime card (any time of day), the manual "Log a night" form and the list.
  "Going to bed" there now also offers Undo.
- `sleep/index.js` gives the Home screen its card (`homeCard`); `index.html` shows it;
  `core/styles.css` new `.home-sleep` so a hidden card leaves no gap. No saved-data changes, no new files.
- Checked at 360px, light and dark, with a pretend clock and pretend nights (removed afterwards): 3 pm and
  9:59 pm hidden, 10:30 pm bed, Undo, 4 am "from 6 am" note, 6:45 am awake → 8 h 15 m saved, forgotten
  wake → auto 10:00 am from Home, Sleep screen still works, no sideways scrolling, no new errors.

**Known issues**
- Between 10 pm and 6 am, "I'm awake" isn't on Home (e.g. waking at 5:30 am); use the 😴 Sleep screen then.
- Going to bed before 10 pm also needs the 😴 Sleep screen.

## SLP-2: Sleep history (24 Nov 2026)
**Built**
- 😴 Sleep screen: new "History" card (lavender) under the Nights list.
- "Days to show" pill buttons: 7, 14 and 30 (7 added to the spec's 14/30, as asked). The chosen one
  lights up; it opens on 7.
- Bar chart of hours slept each night (filed under the morning you woke up), with a dashed "Target"
  line at 8 h (sleep settings, so CORE-8 can change it). Nights with nothing logged show as gaps.
  The side axis reads "0 h, 5 h, 10 h"; tapping a bar shows e.g. "7 h 30 m".
- Under the chart: average sleep ("7 h 22 m"), average bedtime ("11:36 pm") and average wake time
  ("6:58 am") for the nights in the chosen view, plus "From 6 nights in the last 7 days."
  Bedtimes either side of midnight average correctly (11:30 pm and 12:30 am → 12:00 am, not noon).
  With no nights in view: "Log a few nights to see your averages ✨".
- Updates straight away after saving, editing, deleting, Undo, "I'm awake" or an auto wake.
  Worked out on screen; saved data unchanged.
- Checked at 360px, light and dark, with 19 pretend nights over 25 days (removed afterwards, with their
  waiting Google Sync changes; Google Sync isn't set up in the test browser): all 3 views, averages
  checked by hand, delete and Undo, empty message, no sideways scrolling, buttons 44px, no new errors.

**Known issues**
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".
- With a long Nights list, you have to scroll past it to reach the History card.

## MON-1: Add expense (24 Nov 2026)
**Built**
- 💸 Money screen (butter yellow), two cards:
  - **Add expense**: Amount (₹) first, then Category and "Paid by" (UPI / Cash / Card / Other) side by
    side, Date (today to start with) and an optional Note. After saving, the amount and note clear and
    category, payment and date stay, ready for the next one ("Saved ₹250 · 🍔 Food ✨").
    Friendly messages for an empty, zero, wrongly typed (e.g. 12.345) or huge (over ₹1 crore) amount
    and for a future date. Amounts like "1,23,456.50" are accepted.
  - **Expenses** list grouped by day, newest first; each day heading shows its total
    ("Today · 24 Nov 2026 … ₹1,23,706.50"). Rows read "🍔 Food · UPI · lunch … ₹250".
    Tap a row to edit all five boxes (Cancel / Save); the bin button deletes with "Deleted ₹250 · Undo".
- 8 starter categories (🍔 Food, 🛒 Groceries, 🚌 Transport, 🧾 Bills, 🛍️ Shopping, 💊 Health,
  🎬 Entertainment, 📦 Other) are saved once, the first time the Money screen opens. A note in money
  settings (`categoriesSeeded`) stops them coming back if you delete them all later (MON-2).
- Saved data: expenses are `date`, `amountPaise`, `category`, `paymentMethod`, `note` as in the spec;
  `category` holds the category's ID so renaming a category later won't break old expenses.
  Categories are `name`, `icon`, `monthlyBudgetPaise` (empty for now). Nothing existing was changed.
- Google Sheets shows the category's name (not its ID) in the Expenses tab (`core/sync.js`).
- `core/styles.css`: new shared `.list-group__title` (a heading with a total over a group of rows).
- Checked at 360px, light and dark, with pretend expenses (removed afterwards, with their waiting Google
  Sync changes; Google Sync isn't set up in the test browser): all 4 error messages, save, day totals,
  edit (moved to another day), delete and Undo, no sideways scrolling, all boxes and buttons ≥ 44px.

**Known issues**
- The list shows every expense ever; with many months it gets long (MON-3 adds a monthly view).
- If a category is deleted later (MON-2), its expenses show "❓ Unknown category" until changed.
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".

## MON-2: Categories (24 Nov 2026)
**Built**
- 💸 Money screen: new "Categories" card (butter yellow) under the Expenses list.
  - **Add a category**: a name box, an icon picker with 24 ready-made emoji to tap, and "Or type your own
    emoji" for any other. Friendly messages for an empty name, a name over 30 letters, a name you already
    have (any capital letters), or more than one emoji / not an emoji.
  - **List** of all categories (oldest first) with how many expenses use each ("2 expenses"). Tap a row or
    the pencil to edit name and icon in the row (Cancel / Save); the bin deletes with
    "Deleted 🐾 Pet care (used by 2 expenses) · Undo".
- Renaming or changing an icon shows straight away on old expenses (they're linked by ID). Deleted
  categories leave their expenses as "❓ Unknown category" until Undo or a new category is picked.
- The Add expense category choices update straight away after any change. If every category is deleted,
  saving an expense asks you to add a category first.
- New shared `.emoji-grid` style in `core/styles.css` (5 emoji buttons per row at 360px, each ≥ 44px).
- Saved data unchanged: categories are `name`, `icon`, `monthlyBudgetPaise` as before.
- Checked at 360px, light and dark, with pretend categories and expenses (removed afterwards, with their
  waiting Google Sync changes): all error messages, add, edit (incl. clash with another name), rename shows
  on expenses, delete and Undo, counts update after adding/deleting expenses, no sideways scrolling,
  all buttons and boxes ≥ 44px, no new errors.

**Known issues**
- With many expenses, you have to scroll past the Expenses list to reach Categories.
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".

**Update (24 Nov 2026): clearer edit rows**
- `core/styles.css`: boxes and secondary buttons (e.g. Cancel, unselected emoji) inside a list row now use
  the card colour, so they stand out from the row's pale background. This helps every edit row in the
  app (weight, sleep, expenses, categories). Checked at 360px in light and dark.

## MON-3: Monthly summary (24 Nov 2026)
**Built**
- 💸 Money screen: new "This month" card (butter yellow) between "Add expense" and the Expenses list.
- ◀ ▶ buttons around the month name ("Nov 2026") to look back at earlier months; ▶ is greyed out on the
  current month.
- The month's total in large text ("₹2,250.50") and "4 expenses in Nov 2026" (or "No expenses in Nov 2026 yet").
- Compared with the month before: "📈 ₹450.50 more than Oct 2026", "📉 … less than …" or "➖ Same as …".
  If the month before has no expenses: "No expenses in Oct 2026 to compare with."
- One row per category, biggest first: emoji and name, share of the month and count ("56% · 1 expense"),
  and its total. Expenses with a deleted category are counted under "❓ Unknown category".
- Updates straight away after adding, editing (also moving an expense to another month), deleting, Undo
  and renaming a category. Worked out on screen; saved data unchanged.
- `core/styles.css`: new small `.month-nav` style (◀ month ▶ in one row).
- Checked at 360px, light and dark, with 7 pretend expenses over Sep–Nov (removed afterwards, with their
  waiting Google Sync changes): totals and differences checked by hand, all months back to an empty one,
  ▶ stops at this month, delete and Undo, edit moving to October, category rename, no sideways scrolling,
  buttons 44px, no new errors.

**Known issues**
- For the current month, the comparison is this month so far against the whole of last month, so early
  in the month it usually says "less".
- Percentages are rounded, so they can add up to 99% or 101%.
- Months show the way the shared date helper writes them, so September is "Sept 2026".
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".

## MON-4: Money charts (24 Nov 2026)
**Built**
- 💸 Money screen: new "Charts" card (butter yellow) under "This month". It follows the month picked
  there with ◀ ▶.
- **By category**: one sideways bar per category for that month, biggest first ("🧾 Bills", "🛒 Groceries"…),
  with ₹ along the bottom. Tap a bar to see its total ("₹899.50"). A month with no expenses shows
  "No expenses in Aug 2026 to show yet." instead.
- **Over time**: "Days" / "Months" pill buttons. Days = a bar for each day of that month (up to today);
  Months = the 12 months up to that month ("Dec … Nov", full month name when tapped).
- Updates straight away after adding, editing, deleting, Undo and renaming a category. Worked out on
  screen; saved data unchanged.
- `core/charts.js`: bar charts can now lie sideways (`horizontal: true`), labels can be months
  ('2026-11' → "Nov") or any text (shortened with "…" after 14 letters, full when tapped), and a chart's
  height can change on update. Water, weight and sleep charts are unchanged (water re-checked).
- Checked at 360px, light and dark, with 11 pretend expenses over Dec 2025–Nov 2026 (removed afterwards,
  with their waiting Google Sync changes): totals checked by hand, both views, ◀ ▶ incl. an empty month
  and back, delete and Undo, no sideways scrolling, no new errors.

**Known issues**
- Month labels on the axis are just the month ("Dec", "Jan"), so the year shows only when a bar is tapped.
- Days with no spending show as no bar (₹0).
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".

## MON-5: Budgets (24 Nov 2026)
**Built**
- 💸 Money screen: new "Budgets" card (butter yellow) under "This month". It follows the month picked
  there with ◀ ▶. The same budget counts for every month.
- Every category is listed. Tap a category (or its pencil) to set or change its monthly budget in the row
  (Cancel / Save). Leave the box empty to have no budget. "Remove budget" takes it off, with Undo.
  Friendly messages for a wrongly typed, zero or huge amount.
- Categories with a budget come first, each with "₹2,150.50 spent of ₹3,000 · ₹849.50 left" and a soft bar.
  When over: "⚠️ ₹400 over budget" and the bar turns soft coral. Categories without a budget say
  "No budget · tap to set one" (plus what was spent, if anything).
- At the top: all budgets together ("₹449.50 left", "₹3,550.50 spent of ₹4,000 budget in Nov 2026") with a bar.
  Only categories that have a budget count here.
- Saved data unchanged: the budget goes in the category's existing `monthlyBudgetPaise` (empty = none).
  Deleting a category and tapping Undo brings its budget back. Budgets sync to Google Sheets like before.
- `core/styles.css`: bars can show "over" in soft coral (`.progress--over`); slimmer bars inside list rows.
- Checked at 360px, light and dark, with 6 pretend expenses and budgets over Oct–Nov (removed afterwards,
  and the waiting Google Sync list put back exactly as it was): totals checked by hand, set / change /
  empty box / remove + Undo, wrong amount message, ◀ to Oct, category delete + Undo keeps the budget,
  no sideways scrolling, buttons ≥ 44px, no new errors.

**Known issues**
- Changing a budget also changes it for past months (there is one budget per category, not one per month).
- The Budgets list shows every category, so with many categories it gets long.
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".

## MON-6: Export a month to Excel (24 Nov 2026)
**Built**
- Changed from the spec's CSV to a real Excel file (.xlsx), as asked, so it can have colours and be
  understood in 15–20 seconds. SPEC.md updated.
- 💸 Money screen: new "Export" card under Charts. It follows the month picked in "This month" with ◀ ▶.
  "⬇️ Download Nov 2026 (Excel)" saves `lifetracker-expenses-2026-11.xlsx` to Downloads, with a message.
  A month with no expenses shows "No expenses in Sept 2026 to export." and the button is greyed out.
- **Summary tab** (no grid lines, butter-yellow headings): big total; number of expenses; compared with
  last month (green if less, red if more); daily average; biggest expense; top category; budgets left/over.
  Then three small tables with coloured bars made of █ blocks: "Where the money went" (category, amount,
  share %, count, total row), "Budgets" (budget, spent, % used, a green or red bar with ₹ left/over; only
  if a budget is set) and "How you paid" (UPI / Cash / Card / Other).
- **Expenses tab**: every expense, oldest first: Date ("01 Nov 2026"), Amount (₹), Category, Paid by, Note,
  with a total row, the header row frozen and filter buttons. Amounts are real numbers (Excel can add
  them up) shown with Indian grouping (₹1,23,45,678.90); dates are real dates.
- New `core/xlsx.js`: a small Excel file maker built into the app (no outside library, works offline),
  using the colours from `core/styles.css`. CORE-7's "Export to Excel" can reuse it. Text from the app is
  always saved as plain text, so a note like "=SUM(A1)" can't act as a formula.
- `sw.js`: cache version 6 with the new file.
- Checked: the file opens in real Excel on this laptop with no repair message; all values, ₹ crore
  grouping, dates, colours and bars checked. Money screen checked at 360px in light and dark mode:
  Nov, Oct and an empty Sept, button 44px tall, no sideways scrolling, no new errors. The 13 pretend
  expenses and 2 budgets were removed afterwards, and the waiting Google Sync list put back to its 12 entries.

**Known issues**
- Not yet opened in Google Sheets or a phone spreadsheet app (should work: it's a standard Excel file).
  If Google Sheets shows the ₹ amounts oddly, tell me.
- The bars are made of █ blocks (they work everywhere); there are no Excel charts in the file.
- On iPhone, the file may open in a preview first; use Share → Save to Files.
- The phone gets this at the final "release".

**Update (24 Nov 2026): export any dates**
- The Export card now has two pill buttons: "Month" (as before) and "Pick dates" (From and To boxes,
  starting on this month so far). "⬇️ Download (Excel)" saves e.g.
  `lifetracker-expenses-2026-09-01-to-2026-11-24.xlsx`, with the same colourful Summary tab and Expenses tab.
- For picked dates, the comparison is with the same number of days just before (e.g. 1–15 Nov vs
  17–31 Oct). Daily average counts the days picked (up to today). If the dates cover more than one month,
  a "📅 Month by month" table with bars is added.
- Friendly messages for a future date, "To" before "From", and dates with no expenses.
- Saved data unchanged; no new files.
- Checked: a Sep–Nov file opened in real Excel with correct totals, daily average, month-by-month table
  and comparison; Money screen at 360px in light and dark mode, all boxes and buttons ≥ 44px, no sideways
  scrolling. The 11 pretend expenses were removed and the waiting Google Sync list is back to its 12 entries.

**Known issues**
- Budgets are monthly, so the Budgets table appears only in "Month" exports, not for picked dates.

## TSK-1: Tasks (24 Nov 2026)
**Built**
- ✅ Tasks screen, "Add a task" card: task name, optional due date (with quick "Today", "Tomorrow" and
  "No date" pills) and optional notes. A friendly message if the name is left empty. After adding, the
  list it went into opens so you see it.
- "My tasks" card with four pill buttons (2 × 2 on a phone): **Today** (due today plus overdue, marked
  "⚠️ Overdue"), **Upcoming** (later dates, soonest first), **No date** and **Done** (newest first,
  crossed out, with when it was done). A small line shows e.g. "2 to do · 1 overdue". Each list has its
  own friendly empty message. Long task names wrap instead of being cut off.
- Tap the circle to tick a task off ("Done! 🎉" with Undo); tap the tick in Done to bring it back.
- Tap a task to edit it in place (Cancel / Save); if its date changes list, a message says where it went.
- 🗑️ deletes with Undo.
- Saved fields: `title`, `notes`, `dueDate` (or empty), `done`, `doneAt` ('YYYY-MM-DD HH:MM'). Due time,
  priority and repeating come in TSK-2.
- `core/storage.js`: "list everything" used to skip records with no date (it would have hidden tasks with
  no due date). Fixed; other modules get exactly the same results and order as before. Saved data unchanged.
- `core/ui.js`: two new icons (circle, tick). `core/styles.css`: done rows, wrapping rows, 2 × 2 button grid.
- `sw.js`: cache version 7.
- Checked at 360px in light and dark mode: add, empty-name message, tick + Undo, untick + Undo, edit
  (moved to Upcoming), delete + Undo; all buttons and boxes ≥ 44px, no sideways scrolling. The 4 pretend
  tasks were removed and the waiting Google Sync list is back to its 12 entries.

**Known issues**
- The built-in preview browser on this laptop refuses to start the offline helper for any file (a limit of
  that browser, not the app); everything else worked there. Offline use is unchanged in real browsers.
- The phone gets this at the final "release".

## TSK-2: Due time, priority and repeating tasks (24 Nov 2026)
**Built**
- ✅ Tasks screen, add form and edit row: an optional **Time** box beside the due date (in the edit row
  they sit on separate lines so nothing is cut off), **Priority** pills (Low / Normal / High, Normal to
  start) and **Repeat** pills (None / Daily / Weekly / Monthly, 2 × 2). After adding, they go back to Normal / None.
- A time needs a date: "Pick a due date too, or clear the time." The "No date" pill also clears the time.
  A repeating task with no date starts today.
- Rows show e.g. "🔴 High · Due today · 7:30 am · 🔁 Weekly"; low tasks show "Low". High tasks go to the top
  of Today, Upcoming and No date, then soonest date; on the same day, tasks with a time come first, earliest first.
- Ticking off a repeating task adds the next one ("Done! 🎉 Next one: 1 Dec 2026"), with the same time,
  priority, notes and repeat. Undo takes the next one away again. The next date is always after today, so
  ticking off an old overdue task doesn't make another overdue one. Monthly on the 31st → last day of a
  shorter month. Ticking, unticking and ticking again doesn't make a second copy.
- Saved data: tasks now also have `dueTime` ('HH:MM' or empty), `priority` ('low' / 'normal' / 'high') and
  `repeat` ('none' / 'daily' / 'weekly' / 'monthly'), as in the spec. Older tasks without them count as
  Normal, no repeat; nothing needed converting. Google Sheets gets "Due time", "Priority" and "Repeat" columns.
- Checked at 360px in light and dark mode: time-without-date message, add with all options, sorting,
  repeating weekly / daily / monthly (31 Oct → 30 Nov), Undo removes the next one, no duplicate, edit
  (priority and time), all buttons and boxes ≥ 44px, no sideways scrolling. The pretend tasks were removed
  and the waiting Google Sync list is back to its 12 entries.

**Known issues**
- Monthly repeats can drift after a short month (31 Oct → 30 Nov → 30 Dec), because each one follows the last.
- Priority and repeat show in Google Sheets as plain words in lowercase ("high", "weekly").
- No new files, so `sw.js` didn't need changing; the phone gets this at the final "release".

## CORE-9: Notifications helper (24 Nov 2026)
**Built**
- New `core/notify.js`, a helper any module can use (TSK-3 reminders will be the first):
  - tells whether notifications are On / Off / Blocked / Not available here
  - asks the phone for permission, only after a button is tapped (never by itself on opening)
  - shows a phone notification with a title, short message, emoji and the screen to open when tapped.
    On phones it goes through the offline helper (`sw.js`), which Android needs.
- Backup banner: if notifications are off, blocked or not available (e.g. iPhone outside the installed app),
  the same message shows as a soft rounded banner at the top of the app, with ✕ to close it and an optional
  "Open" button that goes to the right screen. The same message can't show twice (it replaces itself).
  Banners stay until closed, even when changing screens.
- `sw.js`: tapping a phone notification brings the app forward on the right screen (or opens it).
  Cache version 8 with the new file.
- ⚙️ Settings: new "🔔 Notifications" card showing the state in plain words, "🔔 Turn on notifications"
  (only when Off) and "Send a test". Blocked and Not available explain what to do.
- `core/styles.css`: banner styles (small slide-in, off when the phone asks for reduced motion), and a fix so a
  hidden button really disappears. This also fixes "Change account" in Google Sync, which stayed visible
  after being tapped.
- No saved data changed; nothing new is stored.
- Checked at 360px in light and dark mode: Blocked state text, Send a test → banner, tapping twice gives one
  banner, "Open" goes to Tasks, ✕ closes, close button 44px, no sideways scrolling. The "On" path was
  checked with a pretend notification system (it shows a notification, not a banner).

**Known issues**
- The preview browser on this laptop has notifications blocked and can't run the offline helper, so a real
  phone notification and tapping it haven't been seen yet; check on the phone after the final "release".
- Notifications only appear while the app is open or recently used (no internet server), as SPEC.md says.
  TSK-3 adds the actual task reminders and the overdue banner.
- The phone gets this at the final "release".

## TSK-3: Task reminders (24 Nov 2026)
**Built**
- ✅ Tasks screen, add form and edit row: new "🔔 Reminder" pills: None, At due time, 10 min before,
  1 hour before, Custom. Custom shows "Remind me on" + "At" boxes (starting on the due date, or today).
  The set choices need a due date and time ("Pick a due date and time too, or choose Custom."). A new or
  changed reminder can't be in the past ("That reminder time has already passed.").
- Saving a task with a reminder asks the phone for notification permission, if it hasn't been asked yet.
- Task rows show the reminder, e.g. "Due today · 10:00 am · 🔔 9:00 am" (with the date if it's another day).
- While the app is open, reminders are checked every 30 seconds and whenever the app comes back on screen.
  A reminder that has just come due (within 5 minutes) shows as a phone notification "⏰ Pay rent · Due today
  · 7:30 pm" that opens Tasks when tapped, or as a banner if notifications are off or blocked.
- Reminders that passed while the app was closed show on opening as one banner: "⏰ 2 missed reminders"
  with the task names (up to 3, then "and 2 more") and an "Open" button to Tasks.
- Each reminder shows only once. Changing a task's reminder makes it count as new. Done tasks never remind.
- Repeating tasks: the next one keeps the same gap (10 min before 7:30 pm → 10 min before 7:30 pm next time).
- Saved data: tasks now use `reminderAt` ('YYYY-MM-DD HH:MM' or empty), as in the spec (Google Sheets gets a
  "Reminder at" column automatically). Tasks settings have a new `remindersShown` (which reminders were
  already shown; settings are never synced). Older tasks have no reminder; nothing needed converting.
- `index.html` starts the reminder checker when the app opens (from `tasks/index.js`). No new files.
- Checked at 360px-wide phone size in light and dark mode, with pretend tasks and a reminder set 2 minutes
  back: both error messages, Custom boxes, at-due-time/10 min/1 hour saved correctly, reminder banner,
  "2 missed reminders" banner, no repeat after reopening, weekly repeat carries the reminder (25 Nov 9:15 am →
  2 Dec 9:15 am), editing picks the right pill, done task is tidied away, no sideways scrolling. The pretend
  tasks were removed and the waiting Google Sync list is back to its 12 entries.

**Known issues**
- Reminders only fire while the app is open or recently used (no internet server), as SPEC.md says. A reminder
  missed while closed shows in the "missed" banner on the next opening. TSK-4 (calendar file) gives guaranteed alerts.
- The preview browser has notifications blocked, so only the banner was seen; check the real phone
  notification after the final "release".
- A reminder that passes while a task is deleted and then brought back with Undo may show again once.
- The phone gets this at the final "release".

## TSK-4: Add to calendar (24 Nov 2026)
**Built**
- ✅ Tasks: each not-done task with a due date has a small 📅 calendar button next to the bin. Tapping it saves
  an .ics file (named after the task, e.g. "Pay rent.ics") to Downloads; opening it adds the task to the
  phone's calendar, which alerts even when Lifetracker is closed. A message says "Saved … · open it to add to
  your calendar 📅".
- The edit row has an "Add to calendar" button that uses what's in the boxes right now (no need to save first).
  Without a due date it says "Give the task a due date first 📅".
- What goes into the calendar: the task name (with ✅) and notes; a task with a time becomes a 30-minute event,
  a date only becomes an all-day event. The alarm is the task's reminder (e.g. 10 min before), or at the due time
  if it has none (9:00 am for all-day tasks). Repeating tasks repeat in the calendar too (daily / weekly /
  monthly; a monthly task on the 29th–31st falls back to a shorter month's last day, like the app).
- Times are India time, written so any calendar shows them correctly. The same task always gets the same
  event ID, so some calendars update the event instead of adding a second one.
- `core/ui.js`: new small calendar icon. No new files, no saved data changed, nothing new stored.
- Checked at 360px in dark mode with pretend tasks: timed monthly task (7:30 pm → correct time, alarm 10 min
  before, commas/semicolons/line breaks in the name and notes handled), all-day task (alarm 9:00 am), edit row
  with a changed date (31 Dec → "last day of the month" repeat), undated task message, very long Hindi name
  (lines split correctly), no sideways scrolling. Pretend tasks removed; Google Sync waiting list is back to 12.

**Known issues**
- The file couldn't be opened in a real calendar from the preview browser; check on the phone after the final
  "release". On Android, open the downloaded file and pick your calendar app (Google Calendar may ask which
  account). On iPhone, tap the download, then "Add to Calendar".
- The calendar event is a copy: later changes or ticking the task off in Lifetracker don't change it. Tapping
  📅 again after a change may update it or add a second event, depending on the calendar app.
- Some calendar apps ignore alarms in imported files and use their own default alert instead.
- The phone gets this at the final "release".

### TSK-4 update: Google Calendar choice (24 Nov 2026)
- Tapping 📅 on a task now shows "📅 Add to calendar" under it with two buttons: **Google Calendar** and
  **Calendar file (any calendar)**. Tapping 📅 again, another task or another list closes it. The edit row shows
  the same two buttons (using what's in the boxes now).
- Google Calendar opens calendar.google.com (or the Google Calendar app) with the task's name, date and time
  (India time), notes and repeat filled in; tap Save there. It needs internet, and Google can't take the
  reminder this way, so it uses your calendar's usual alert. The calendar file still keeps the exact reminder
  and works offline (on the laptop it opens in Outlook because that's the laptop's calendar app).
- Checked at 360px in dark mode with a pretend task: both buttons, the Google link (timed and all-day, monthly
  repeat, notes), the file download, no sideways scrolling. Pretend task removed (this preview had an empty Google Sync waiting list, and it is empty again).
- Known issue: the release secret scan only allows certain links, so `calendar.google.com` in `tasks/index.js`
  needs to be on the allowed list (CLAUDE.md) or the release will stop on it.

## RDG-1: Books (24 Nov 2026)
**Built**
- 📚 Reading screen: "Add a book" card (title, author, total pages, format 📖 paper / 📱 ebook / 🎧 audio,
  "Add to" Reading now or Wishlist, start date filled with today). Title is needed; pages are needed except
  for the wishlist and must be a whole number from 1 to 20,000.
- Lists: **Reading now**, **Wishlist** (asked for by you; each book has a "Start" button that moves it to
  Reading now with today's start date), **Finished** (finish date and ⭐ rating shown), and **Paused & dropped**
  (only shows when it has books).
- Tap a book to edit it: every detail, any status, start date, and (when Finished) finish date and optional
  1–5 ⭐ rating. Dates fill in with today when a status needs them; dates can't be in the future and the
  finish date can't be before the start. "Delete book" in the edit box, or the bin on the row, with Undo.
- Saved data: uses the existing books store; one new status value, "wishlist" (SPEC.md updated). No change
  to how data is stored, no new files, so the offline list stays the same. Copied to the "Reading" tab of
  Google Sheets like everything else.
- Checked at 360px in light and dark mode with pretend books: all errors, wishlist → Start, edit to Finished
  with rating, paused, delete + Undo, long Hindi title, no sideways scrolling. Pretend books removed (this
  preview's Google Sync waiting list was empty and is empty again).

**Known issues**
- Long titles are cut short with "…" in the lists (same as other screens); tap the book to see it all.
- A wishlist book started without a page count asks for pages the next time you edit and save it.
- The phone gets this at the final "release".

## RDG-2: Check-ins (24 Nov 2026)
**Built**
- 📚 Reading screen: new "Check in" card at the top (above "Reading now"; "Add a book" moved below them, since
  checking in is the everyday job). Pick a book you're reading now, then Date (today to start with), "Page I'm on",
  optional minutes read and note. A line under the book shows "Last time: p. 60 of 300 · 20% · 5 days ago".
  With no book on the go it says so instead.
- Friendly messages for a page past the book's last page (or not a whole number), a future date, a date before
  you started the book, and minutes that aren't 1–1,440.
- One check-in per book per day: checking in again that day replaces the first ("Updated: p. 150 of 300 · 50% 📚").
  Reaching the last page says "Last page! 🎉 Tap the book to mark it Finished."
- "Reading now" rows: a sage progress bar from the latest check-in and a line "p. 150 of 300 · 50% · today"
  (or "No check-ins yet"). "📌 Check-in due" shows when 3 or more days have passed since the last check-in
  (or since the start date if there's none).
- Tap a book: under its edit boxes, "📍 Check-ins" lists them newest first ("p. 75 of 300 · 25%",
  "20 Nov 2026 · 20 min · Good start"). Tap one to edit it in place (can't move it onto a day that already has
  one); 🗑️ deletes with Undo.
- Deleting a book also deletes its check-ins; Undo brings both back.
- Saved data: check-ins use the existing drawer with `date`, `bookId`, `currentPage`, `minutesRead` (or empty),
  `note`, as in the spec. They copy to the "Reading" tab in Google Sheets (type "Check-in", book shown by name).
  Nothing existing changed; no new files, so `sw.js` didn't need changing.
- Checked at 360px in light and dark mode with pretend books and check-ins (removed afterwards, with their
  waiting Google Sync changes; this was a fresh test browser): all error messages, save, same-day replace,
  due note on and off, edit + clash message, delete + Undo, book delete + Undo, no sideways scrolling,
  all boxes and buttons ≥ 44px, no errors.

**Known issues**
- Checking in again on the same day replaces everything for that day, so leaving minutes empty the second time
  clears the minutes from the first.
- Check-ins are for "Reading now" books only; paused or finished books' check-ins can still be seen and edited
  by tapping the book.
- The phone gets this at the final "release".

## RDG extra: lent, gifted & suggested books (24 Nov 2026)
Asked for after RDG-2 (not a separate unit in SPEC.md; the book details there were updated).
**Built**
- 📚 Reading, add form and every book's edit box: new optional "💡 Suggested by" name, and
  "🤝 Lent, gifted or borrowed?" with No / 📤 Lent to / 🎁 Gifted to / 📥 Borrowed from / 💝 Gift from.
  Choosing one shows a name box (labelled e.g. "Borrowed from (name)") and a date (today to start with);
  Lent and Borrowed also get "Got it back on" / "Gave it back on" (optional). Friendly messages for a missing
  name, a name over 60 letters, a future date, or a back date before the lend date.
- Book rows show a people line, e.g. "💡 Suggested by Priya · 📤 Lent to Rahul · 20 Nov 2026".
- New "Lent, gifted & suggested" card at the bottom, in groups (empty groups are hidden):
  📤 With someone else ("Got it back" button), 📥 To give back ("Gave it back" button), 🎁 Gifts,
  ↩️ Back home, and 💡 Suggested by (sorted by the person's name). Both buttons offer Undo.
  Tapping a row opens that book's edit box and scrolls to it.
- Saved data: books get 5 new optional fields: `suggestedBy`, `lendType`, `lendPerson`, `lendDate`,
  `lendBackDate`. Older books simply have none (nothing to convert, no data changed). Google Sheets
  "Reading" tab gets columns "Suggested by", "Lent / gifted / borrowed", "Person", "Lent / gifted on", "Back on"
  (`core/sync.js` column names). No new files.
- Also: "Nothing on the go" now says "Add a book below" (the add form moved below in RDG-2).
- Checked at 360px in light and dark mode with pretend books (removed afterwards, with their waiting Google
  Sync changes): add with each type, missing-name and back-date messages, Got it back + Undo, Gave it back via
  edit, tapping a row opens the book, no sideways scrolling, all boxes and buttons ≥ 44px, no errors.

**Known issues**
- Only books in your lists can be lent or gifted; a book you never logged needs adding first (e.g. as Finished).
- One lend/gift at a time per book: lending a book that was a gift replaces the "Gift from" details.
- Lent/gifted types show in Google Sheets as lowercase words ("lent", "borrowed").
- The phone gets this at the final "release".

## RDG-3: Weekly reflection (24 Nov 2026)
**Built**
- 📚 Reading screen: new "Weekly reflection" card (sage), below Finished. Weeks run Monday to Sunday.
- **Sunday nudge:** on a Sunday with no reflection for this week yet, the card moves to the very top with
  "🌿 It's Sunday! Time to look back on your reading week ✨". Other days show a small line instead:
  "✅ This week's reflection is saved", "Missed last Sunday? You can still reflect on last week", or when the
  nudge comes.
- **Form:** Week (this week and the 11 before it, e.g. "Last week · 16–22 Nov 2026"; it opens on this week on
  Sunday, otherwise on last week if that one has no reflection yet), "📚 Books I read this week" as tap-to-pick
  pills (books checked in, being read, or finished that week; those checked in that week are already picked),
  💡 Key idea, 🛠️ How I used it (optional), 1–5 ⭐ for the week, 🎯 Next week's goal (optional).
  Friendly messages for a missing key idea or stars, and text over 2,000 letters.
- One reflection per week: picking a week that already has one fills the form with it, says so, and the button
  becomes "Update reflection".
- **Past reflections** list, newest first ("16–22 Nov 2026", books, key idea, ⭐ on the right). Tap one to edit it
  in place (can't move it onto a week that already has one); 🗑️ deletes with Undo.
- Saved data: reflections use the existing drawer with `weekStart`, `bookIds`, `keyIdea`, `howIUsedIt`,
  `weekRating`, `nextWeekGoal`, as in the spec. Nothing existing changed. Google Sheets "Reading" tab gets
  them as "Weekly reflection" with book names; `core/sync.js` names the column "How I used it".
- `core/styles.css`: new shared `.pill-wrap` (pill buttons that wrap onto more lines; long names end in "…").
  No new files, so `sw.js` didn't need changing.
- Checked at 360px in light and dark mode with pretend books, check-ins and reflections (a fresh test browser,
  cleared afterwards, including its Google Sync waiting list): both error messages, save, week already saved →
  update, edit + week clash message, delete + Undo, Sunday nudge (with a pretend Sunday clock), long book title,
  no sideways scrolling, all buttons and boxes ≥ 44px, no errors.

**Known issues**
- The Sunday nudge shows on the 📚 Reading screen only (a home-screen nudge could come with HOME-1/HOME-SUMMARY).
- Only the last 12 weeks can be picked for a new reflection.
- If a book is deleted, it disappears from the reflections that mention it (the rest of the reflection stays).
- The phone gets this at the final "release".

### Update (24 Nov 2026): longer writing boxes
- The boxes that hold paragraphs now take up to **20,000 letters** each (about 3,000 words), up from 2,000:
  weekly reflection (Key idea, How I used it, Next week's goal), task Notes, and the reading check-in Note
  (which had no limit before). 20,000 is the most the Google Sync script accepts in one box; anything longer
  would be refused by Google and stop syncing, so the app asks you to shorten it instead.
- Checked: 20,001 letters gives a friendly message in all three places; exactly 20,000 saves. Test data removed.
- Known issue: going higher (Google Sheets' own limit is 50,000 per cell) would need a change to
  `google-apps-script/Code.gs` and pasting it into Google again by hand.

## RDG-4: Reading stats (24 Nov 2026)
**Built**
- 📚 Reading screen: new "Stats" card (sage) under "Weekly reflection".
- **Pages read per week:** bar chart with "weeks to show" pills 4, 8 and 12 (opens on 4). Weeks run Monday to
  Sunday and each bar is labelled with its Monday ("9 Nov"). Pages come from check-ins: how far each check-in moved
  on from that book's check-in before (a book's first check-in counts from page 0; going back counts as 0).
  Under it: "320 pages in the last 4 weeks · about 80 a week", or a friendly message when there are none.
- **This year:** "📚 1 book finished in 2026" (Finished books with a finish date this year), plus pages read this
  year and the average ⭐ of those books (if any are rated).
- **Check-in streak:** "🔥 8 check-ins in a row on time": days with a check-in (any book), each no more than 3 days
  after the one before. It stays alive until a check-in is more than 3 days late; once one is due it adds
  "📌 check in today to keep it going". With no streak: "Check in to start a streak 💪".
- Updates straight away after check-ins, book changes, deletes and Undo. Worked out on screen; saved data unchanged,
  no new files, so `sw.js` didn't need changing.
- Checked at phone size (375px) in light and dark mode with 3 pretend books and 11 check-ins (removed afterwards,
  with their waiting Google Sync changes; fresh test browser): numbers checked by hand for 4 and 12 weeks, this year,
  streak, "due" note, streak broken, delete and Undo, empty state, buttons 44px, no sideways scrolling, no errors.

**Known issues**
- Pages are counted on the day of the check-in, so 3 days of reading logged in one check-in all land on that day
  (and in that day's week).
- A book read before you started using check-ins counts its first check-in's page as read that day.
- The phone gets this at the final "release".

## FOOD-1: Food library (24 Nov 2026)
**Built**
- 🍱 Food screen (peach), two cards:
  - **Add a food**: name, optional brand, a "⭐ Favourite" switch, optional serving ("1 katori") with its grams,
    then the nutrients. Calories, protein, carbs, fat, fibre, sugar and saturated fat are always shown, two boxes per
    line; the 11 vitamins and minerals are in a fold-out "Vitamins & minerals (optional)" part. Any box can be left
    empty (empty = unknown, not zero).
  - **"Per 100 g" / "Per serving" pills**: values can be typed from either column of a packet. Per serving needs the
    grams; the app saves everything per 100 g. Switching pills converts what's already typed. Editing a food shows
    the values the way they were typed.
  - **My foods**: search box (name or brand), "2 foods · 1 ⭐ favourite", favourites first then A–Z. Rows read
    "Poha · 1 katori · 150 g · 270 kcal" (or "58 kcal per 100 g" with no serving). Tap a food to edit everything in
    place (Cancel / Save), ☆ / ★ button makes it a favourite, 🗑️ deletes with Undo.
- Friendly messages: missing name, same food already saved (same name and brand, any capitals), serving without grams,
  grams not 0.1–5,000, not a number, over 900 kcal per 100 g, a nutrient heavier than the food, sugar more than carbs,
  saturated fat more than fat. A mistake in a vitamin box opens the fold-out.
- Saved data: foods use the existing food library drawer with the spec's fields (nutrients per 100 g, empty ones as
  blank). One new field `enteredPer` ('100g' or 'serving') only remembers how values were typed (SPEC.md updated).
  Copied to the "Food" tab in Google Sheets as "Food library". Nothing existing changed.
- `core/ui.js`: new star icons. `core/styles.css`: new shared `.field-grid` (two small boxes per line).
  No new files, so `sw.js` didn't need changing.
- Checked at 360px in light and dark mode with 2 pretend foods (removed afterwards, with their waiting Google Sync
  changes; the waiting list is back to 0): every error message, per-serving → per 100 g (270 kcal in 150 g → 180),
  edit shows per-serving values, pill switch converts, duplicate name, search and no-match message, favourite,
  delete + Undo, all buttons and boxes ≥ 44px, no sideways scrolling, no errors.

**Known issues**
- Switching the pills rounds to 2 decimals, so a value can shift very slightly (4.667 → 4.67).
- In Google Sheets the nutrient columns (e.g. "Protein (g)") are per 100 g, but the column names don't say so.
- Deleting a food will matter once FOOD-2 logs it: past log entries keep their own copy of the nutrients.
- The phone gets this at the final "release".

### FOOD-1 extra: your own vitamins and minerals (24 Nov 2026)
**Built**
- 🍱 Food, "Vitamins & minerals" fold-out (add form and edit box): a "＋ Add your own" button opens a name box and
  unit pills (mg / µg / g). The new nutrient gets a box straight away, in every open food form, without losing
  what's typed.
- New "My extra nutrients" card at the bottom: add one, list ("Selenium (µg) · In 2 foods"), tap or ✏️ to rename
  or change the unit in place, 🗑️ to delete. Deleting also takes its values off every food; Undo puts both back.
- Friendly messages: empty name, over 30 letters, a name already in the built-in list (e.g. "Sodium"), or one you
  already made (any capitals). Values work like the built-in ones: per 100 g or per serving, converted when the pills
  switch, and can't weigh more than the food.
- Saved data: food settings get `customMicros` (the list; settings are never synced) and each food gets an optional
  `extraNutrients` (values per 100 g, by nutrient). Existing foods have none; nothing needed converting. SPEC.md updated.
- `core/sync.js`: Google Sheets shows these in one "Extra nutrients" column as readable text,
  e.g. "Selenium (µg): 30, Omega-3 (g): 0.2".
- Checked at 360px in light and dark mode with a pretend egg and two pretend nutrients (removed afterwards; the
  waiting Google Sync list is back to 0): all 3 name messages, add from the fold-out and from the card, per-serving
  values saved per 100 g (15 µg in 50 g → 30), too-heavy message, rename and delete + Undo while a food's edit box
  was open, no sideways scrolling, no errors.

**Known issues**
- Changing a nutrient's unit keeps the numbers as they are (it doesn't convert mg ↔ µg); a note says so.
- Renaming a nutrient shows the new name in Google Sheets only when a food using it is saved again, or after
  "Sync everything now".
- Food settings now hold an empty `customMicros` list from testing; harmless.
- These extra nutrients get targets and daily totals with FOOD-4.

## FOOD-2: Log food (24 Nov 2026)
**Built**
- 🍱 Food screen: two new cards at the top, above the library ("Add a food" and "My foods" moved below them).
- **Log food**: meal pills (🌅 Breakfast / 🍛 Lunch / 🌙 Dinner / 🍪 Snack, 2 × 2), picked by time of day to start
  (5–11 am breakfast, 11 am–4 pm lunch, 7–11 pm dinner, otherwise snack). Then pick a food: a search box (name or
  brand) and "Recent / Favourites / All" pills. Recent = the last 8 different foods logged. Lists show up to 20
  foods ("search to find more"). Friendly empty messages for each.
- After picking: the food with a "Change" button, "Servings / Grams" pills (Servings only if the food has a serving
  size; switching converts, 1.5 katori → 225 g), the amount, and a live line "1.5 katori · 225 g · 405 kcal".
  Date and time start at now. Friendly messages for an empty or zero amount, over 50 servings or 5,000 g, and a
  future day or time. "Logged Poha · 405 kcal 🍱" with Undo.
- **Food log**: one day at a time with ◀ ▶ (▶ stops at today; it opens on today and jumps to the day just logged),
  grouped by meal, earliest first: "Poha · 1.5 katori · 225 g · 8:30 am … 405 kcal". Tap a row to edit meal, amount,
  date and time in place (Cancel / Save); 🗑️ deletes with Undo.
- Saved data (food log drawer): `date`, `time`, `meal`, `foodId`, `quantity`, `quantityUnit` ('g' or 'serving') as in
  the spec, plus a copy of every nutrient for the amount eaten (blank stays blank, your own extra nutrients too),
  `foodName`, `servingName`, `servingGrams` and `grams`. Editing or deleting the food later doesn't change past days;
  editing an entry's amount scales its own copy. SPEC.md updated. Nothing existing changed. Copied to the "Food" tab
  in Google Sheets as "Food log" with readable columns.
- `core/styles.css`: a hidden group of boxes now really disappears (this also fixes the "＋ Add your own" nutrient
  box from FOOD-1, which could show when it should be hidden). No new files, so `sw.js` didn't need changing.
- Checked at 360px in light and dark mode with 2 pretend foods and 3 pretend entries (removed afterwards; the
  waiting Google Sync list is back to 0): all error messages, servings ↔ grams, nutrient copy checked by hand
  (225 g Poha = 405 kcal, iron 5.6 mg, selenium 22.5 µg), yesterday via ◀ ▶, edit (meal + amount → kcal doubled),
  delete + Undo, deleting a library food keeps its past entries, no sideways scrolling, all buttons and boxes ≥ 44px.

**Known issues**
- The edit row can't change which food was eaten (delete it and log the right one).
- Totals per meal and per day against targets come with FOOD-3; for now each row shows only its own kcal.
- "Today · 24 Nov 2026" above the log wraps onto two lines on a 360px phone.
- The usual test servers on this laptop weren't running, so testing used a temporary one on port 8771 (stopped).
  Two pretend foods may be left in the old test browser at localhost:8765 (test browser only, not your data).
- The phone gets this at the final "release".

## FOOD-3: Today's macros (24 Nov 2026)
**Built**
- 🍱 Food screen, new **Today's macros** card (between "Log food" and "Food log"): calories, protein, carbs, fat and
  fibre, each as "42.5 g of 60 g" with a soft peach bar, the % and "17.5 g to go", "Target reached 🎉" or
  "20 g over target" (gentle, no red). It follows the day shown in the food log: going back with ◀ changes the title
  to "Macros · 23 Nov 2026".
- Unknown values: if some foods logged have a value left blank, the total says "at least 8 g" with a short note
  explaining it; if none of them have it, it says "Unknown". Blank is never counted as zero.
- **Totals per meal**: each meal heading in the food log shows "405 kcal · 12.5 g protein" ("405+ kcal" if some
  foods have no value, "?" if none do).
- New **My daily targets** card (below the food log): 5 boxes, two per line. Suggested 2,000 kcal, 60 g protein,
  250 g carbs, 65 g fat, 30 g fibre until you save your own. Leave a box empty for no target. "2,500" is read as
  2500. Friendly messages: not a number, 0 or less, under 500 kcal, over 10,000 kcal or 1,000 g.
- Saved data: food settings get `targets` (settings are never sent to Google Sheets). Nothing existing changed.
  SPEC.md updated. No new files, so `sw.js` didn't need changing.
- Checked at 360px in light and dark mode with 2 pretend entries, one with fibre left blank (removed afterwards,
  with their waiting Google Sync changes; test targets removed too): totals checked by hand, "at least", over
  target, every error message, targets kept after reload, previous day, all boxes ≥ 44px, no sideways scrolling.

**Known issues**
- Targets will also appear in the Settings screen when CORE-8 is built.
- In the food log (and other food boxes) "12,5" still means 12.5; only the targets boxes read the comma as thousands.
- The usual test servers on this laptop belong to other chats, so testing used the old test browser at
  localhost:8765. It still has 2 pretend foods (Poha, Milk) waiting for Google Sync there (test browser only).
- The phone gets this at the final "release".

## FOOD-4: Today's vitamins & minerals (24 Nov 2026)
**Built**
- 🍱 Food screen, new **Today's vitamins & minerals** card under "Today's macros". It follows the day shown in the
  food log (◀ ▶ changes the title to "Vitamins & minerals · 23 Nov 2026").
- Covers the 11 built-in ones (sodium, potassium, calcium, iron, magnesium, zinc, vitamins A, B12, C, D, folate) and
  your own extra nutrients (e.g. Selenium).
- Ones with a target: like the macros, "at least 5.6 mg of 18 mg" with a soft peach bar, %, and "12.4 mg to go",
  "Target reached 🎉" or "5.5 mg over target". If no food logged that day has a value: "Unknown" (no bar).
- Ones without a target: under "No target set", just the total ("Calcium · 100 mg").
- Unknown values clearly marked: "at least …" when some foods have that value blank (with a short note), and one line
  "❔ Unknown (no info in the foods logged): Sodium, Vitamin D, …" for the rest. Blank is never counted as zero.
- A day with nothing logged and no targets shows a friendly empty message.
- **My daily targets** card: new fold-out "Vitamins & minerals (optional)" with a box for each one (your own too; a new
  nutrient gets a box straight away, keeping what's typed). Empty = no target. No suggested values are filled in.
  Friendly messages for not a number, 0 or less, and too big (over 1,00,000, or 1,000 for a nutrient in g); a mistake
  opens the fold-out.
- Saved data: micro targets go into the existing food settings `targets` (built-in ones by name, e.g. `ironMg`; your
  own by the nutrient's ID). Settings are never sent to Google Sheets. Nothing existing changed; no new files, so
  `sw.js` didn't need changing.
- Checked at 360px in light and dark mode with 2 pretend entries and a pretend Selenium nutrient (fresh test browser
  on port 8772, database deleted afterwards): totals checked by hand, "at least", over target, Unknown target row,
  error message opens the fold-out, previous day with targets, new nutrient gets a box, boxes 44px, no sideways scrolling.

**Known issues**
- Changing a nutrient's unit (mg ↔ µg) keeps its target number as it is, like the food values.
- Deleting your own nutrient keeps its target in settings (unused), so Undo brings it back with its target.
- All 5 test-server slots belonged to other chats, so testing used a temporary server on port 8772 (stopped).
- The phone gets this at the final "release".

## FOOD-5: Recipes (24 Nov 2026)
**Built**
- 🍱 Food screen: new **My recipes** card (peach) under "My foods". Make a recipe: name, "Makes how many servings"
  (whole number 1–100), then add ingredients by picking a food from your library and typing its grams (the food's
  serving size shows as a hint, e.g. "1 katori = 150 g"). Adding the same food again changes its grams; 🗑️ removes
  an ingredient. A live line shows "Total 600 g · 738 kcal · 1 serving = 150 g · 185 kcal · 8.8 g protein".
- Friendly messages: missing name, over 60 letters, a recipe with that name already (any capitals), servings not a
  whole number 1–100, no ingredients, no food picked, grams empty / 0 / over 5,000, more than 50 ingredients.
- **Saved recipes** list (A–Z): "🍲 Dal chawal · 5 servings · 610 g · 166 kcal · 7 g protein each · 3 ingredients".
  Tap a recipe (or ✏️) to edit everything in place (Cancel / Save); 🗑️ deletes with Undo.
- A recipe's nutrients are worked out from your library foods, so changing a food updates the recipe. If a food in it
  is deleted, the recipe shows "⚠️ 1 missing food" and that ingredient shows "❓ Missing food (deleted)".
- **Log food**: the "Show" pills are now Recent / Favourites / 🍲 Recipes / All foods (2 × 2). Searching finds recipes
  too, and Recent includes recipes you logged. A recipe is logged by servings or grams like a food
  ("2 servings · 244 g · 331 kcal"), shows as "🍲 Dal chawal" in the food log, and counts in today's macros and
  vitamins & minerals.
- Saved data: recipes use the existing recipes drawer with `name`, `servings` and `ingredients` (a list of
  `{ foodId, grams }`), as in the spec (SPEC.md notes the name `ingredients`). A logged recipe saves `recipeId` instead
  of `foodId`, plus its own copy of the nutrients, so editing or deleting the recipe later doesn't change past days.
  Nothing existing changed. Google Sheets "Food" tab gets them as "Recipe" (already set up by SHEETS-SYNC).
  No new files, so `sw.js` didn't need changing.
- Checked at 360px in light and dark mode with 3 pretend foods and 2 pretend recipes (temporary test server on port
  8773, test database deleted afterwards): every error message, totals checked by hand (738 kcal ÷ 4 = 185),
  edit servings, recipe follows a food change, log 2 servings (servings ↔ grams converts), Recent and search show it,
  macros update, recipe delete + Undo (past log entry kept), deleted food → missing warning, no sideways scrolling,
  all buttons and boxes ≥ 44px, no new errors.

**Known issues**
- A nutrient counts as unknown for the whole recipe if any ingredient has it blank (e.g. one food without iron makes
  the recipe's iron "Unknown"), so blanks are never treated as zero.
- Ingredients are typed in grams only (the serving size is shown as a hint).
- Changing a recipe while it's picked in "Log food" needs "Change" and picking it again to use the new values.
- The phone gets this at the final "release".

## FOOD-6: Food history (24 Nov 2026)
**Built**
- 🍱 Food screen: new **History** card (peach) under the Food log, with "Days to show" pill buttons **7 days** and
  **30 days** (opens on 7; the chosen one lights up).
- **Calories per day** bar chart with a dashed "Target" line at your daily calorie target, and a **Protein per day**
  bar chart with its own target line. Days with nothing logged (or only unknown values) show as a gap, not zero.
  With no target saved, there's no line.
- Under the charts: "📊 Daily average: 1,970 kcal · 63 g protein (over 6 logged days)". Only days with food logged
  count, so empty days don't pull the average down; unknown (blank) values are left out, never counted as zero.
  With nothing logged: "Log food to see your daily averages for the last 7 days ✨".
- Charts and averages update straight away after logging, editing, deleting, Undo, or saving new targets
  (the target line moves). Everything is worked out on screen; saved data is unchanged. No new files, so `sw.js`
  didn't need changing.
- Checked at 360px in light and dark mode with 20 pretend entries over 20 days (removed afterwards; Google Sync isn't
  set up in the test browser, so nothing was sent): averages checked by hand for 7 and 30 days (9,850 ÷ 5 = 1,970),
  delete and Undo, target change 2,000 → 2,500 kcal, empty message, no sideways scrolling, no new errors.

**Known issues**
- "Logged days" counts every day with food logged; if a day's foods all have blank calories, that day is left out of
  the calorie average but still counted in the number of days shown.
- The 30-day view shows a date label about every 8 days to fit the phone; tap a bar to see its full date.
- The phone gets this at the final "release".

## Plan change (24 Nov 2026): Blood tests → 🩺 Medical log
**Changed**
- SPEC.md: the Blood tests section (markers, reference ranges, trend charts) is replaced by **Medical log**:
  a record of every medical visit for me and my family (date, person, type, doctor / clinic / lab, cost,
  attachments, note), a Log screen with filters and search, and an Insights tab (spend, visit counts,
  last visits, rule-based insight cards). New units MED-1…6 take the place of BLD-1…5 in the build order.
  Google Sheets tab and Excel export now say "Medical log".
- App: the module is now 🩺 Medical log everywhere (home tile, More panel, title bar), folder `medical/`,
  screen `#/medical`, same rose colour. It still shows "Coming soon" (the module itself isn't built yet).
- Saved data: database version 3 (safe upgrade) adds a `visits` drawer and removes the never-used
  `markers` and `reports` drawers. Nothing else is touched; checked on a fresh start and on an upgrade
  from version 2 (existing entries kept).
- Google Apps Script (`Code.gs`): the 8th tab is now "Medical log". Offline cache version 9.
- CLAUDE.md: module list, colour and folder name updated.

**Known issues**
- The updated `Code.gs` must be pasted into Google again before Medical log can sync (do it at release).
  The 2026 Sheet keeps its old, empty "Blood tests" tab; it can be deleted by hand. "Medical log" is
  created automatically on the first visit saved.
- The phone gets this at the final "release".

## MED-1: People and visit types (24 Nov 2026)
**Built**
- 🩺 Medical log screen now has a **People & visit types** card (rose accent) with two lists.
- People start with "Me"; visit types start with Blood test, Dentist, Paediatrician, General physician,
  General check-up and Other. The starter lists are saved once, the first time the screen opens,
  so removed ones never come back by themselves.
- Add, rename (tap the row or ✏️) and remove (🗑️, with Undo). Each row shows how many visits use it.
- Checks: no blank names, no duplicates (ignoring capitals), 30 letters at most.
- A person or type that still has visits can't be removed (a friendly message says why), and the last
  person / last type can't be removed either (a visit always needs one).
- Saved data: the lists live in the Medical log settings as `people` and `types` (each `{ id, name }`).
  Visits will keep only the id, so renaming updates every visit. Nothing else changed; no new files.

**Known issues**
- Settings aren't copied to Google Sheets; the Sheet will show names when visits are added (MED-2).
- Removing uses Undo instead of an "Are you sure?" question, the same as the rest of the app.

## MED-2: Add, edit and delete a visit (24 Nov 2026)
**Built**
- 🩺 Medical log screen now starts with an **Add a visit** card: date (today), who ("Me" first),
  visit type, doctor / clinic / lab, cost in ₹ and a note. Only date, who and type are needed.
- Doctor / clinic / lab suggests names you've used before while you type (newest first, no repeats).
- Checks: no future dates, cost like 500 or 99.50 (or blank), place 80 letters at most.
- A simple **Visits** list (newest first) shows type · person, date, place, note and cost.
  Tap a visit to edit it (with a Delete button there too); 🗑️ deletes with Undo.
- Renaming a person or type (MED-1 card) instantly updates the form and every visit in the list;
  the visit counts in the People & visit types card update after each save or delete.
- Google Sheets: the "Medical log" tab gets one row per visit with columns Date, Person, Type,
  Doctor / clinic / lab, Cost (₹), Note, showing names instead of codes.
- Saved data: visits go into the existing `visits` drawer as `{ date, personId, typeId, place,
  costPaise, note }`. No change to existing data and no new files.

**Known issues**
- After renaming a person or type, rows already in the Google Sheet keep the old name until that
  visit is changed again (or "🔄 Sync everything now" in Settings is tapped).
- Filters, search and the big "+ Add visit" button come in MED-4; attachments in MED-3.

## MED-3: Photos & PDFs on a visit (24 Nov 2026)
**Built**
- The visit form (add and edit) has a **Photos & PDFs** part with "📎 Add photo or PDF" (you can pick
  several at once, up to 10 per visit). Photos are made smaller on the phone (longest side 1600 px,
  JPG): a 4.9 MB test photo became 27 KB. PDFs are kept as they are, 15 MB at most. Other files get
  a friendly "only photos and PDFs" message.
- Each file shows a small preview (📄 for PDFs), its size and where it is: ⏳ Uploads when synced,
  ☁️ In Google Drive, or ⚠️ Google couldn't take this file. 🗑️ removes it from the visit (with Undo).
- Tap a file to open it: photos show inside the app, with "Open full size"; PDFs get "Open PDF";
  uploaded files also get "Open in Google Drive". The visit list shows 📎 and the number of files.
- Google: when connected and online, each new file is uploaded once to Drive "LifeTracker/Reports"
  (before the Sheet rows are sent). Its link is saved on the visit, and the "Medical log" tab gets an
  **Attachments** column with only the Drive links (never the files). Offline, it waits and retries.
  If Google refuses one file, that file is marked ⚠️ and everything else keeps syncing.
  The sync icon counts files waiting to upload as well.
- Saved data: database version 4 (safe upgrade) adds a **files** drawer for the photos/PDFs.
  Visits get a short list `attachments` (name, type, size, Drive link). Nothing else changed; tested
  on a fresh start and on an upgrade from version 3 (old visits and other entries kept).
- Files no visit uses any more (removed from a visit, or from a deleted visit) are cleared from the
  phone 10 minutes later, the next time Medical log opens, so Undo still works meanwhile.
- No new files, so `sw.js` didn't change. The Apps Script (`Code.gs`) already had the upload part.

**Known issues**
- Uploading was tested with a pretend Google; the real upload gets tested at release (after pasting
  the updated `Code.gs`).
- Removing a file or deleting a visit doesn't delete its copy in Google Drive (delete it there by hand).
- On an Android phone, "Open PDF" may save the PDF to Downloads instead of showing it;
  "Open in Google Drive" works once it's uploaded.
- Some phone photo formats (e.g. HEIC) may not open in the browser; then a message asks for JPG/PNG.
- The ⏳ / ☁️ labels in an open form update the next time the screen is opened.
- CORE-7 (Backup) must decide how to include these files (they can make the backup big).

## Appearance: light/dark button, 3 calm themes, 5 fonts (24 Nov 2026)
**Built**
- ☀️/🌙 button in the title bar on every screen: one tap switches between light and dark.
- Settings → 🎨 **Appearance** (first card): Light or dark (📱 Auto follows the phone, ☀️ Light, 🌙 Dark),
  3 calm colour themes (🪻 Lavender calm, the original look and the default; 🌊 Ocean breeze, misty blues;
  🌿 Forest mist, soft sage greens), each with its own gentle night version, and 5 fonts shown in their
  own style (Nunito default, Quicksand, Comfortaa, Lexend, Lora). Changes show at once and are saved.
- Module pastels (water blue, food peach…) stay the same in every theme. Charts redraw in the new
  colours and font. The phone's top bar colour follows the theme.
- 4 free fonts saved in `core/fonts/` (about 700 KB, same free licence; their copyright lines added
  to `OFL.txt`), so everything works offline. New file `core/appearance.js`.
- Saved data: one new settings row "appearance" `{ mode, theme, font }`. Settings are never synced.
- `sw.js`: new files added, `CACHE_VERSION` 9 → 10.
- Checked at 375px in light and dark: all choices, the top button, staying after reload, a chart
  redrawing, no sideways scrolling, no errors.

**Known issues**
- If you force a mode different from the phone's, the phone's colours may flash for a split second
  when the app opens, before your choice applies.

## MED-4: Medical log screen (24 Nov 2026)
**Built**
- 🩺 Medical log now opens on a big **+ Add visit** button. Tapping it opens the add form;
  **Cancel** or **Save visit** tucks it away again.
- The **Visits** card has a **Search** box (finds words in the doctor / clinic / lab name and the note,
  capitals don't matter, every word must match) and three filters: **Person** (Everyone), **Type**
  (All types) and **Year** (All years; only years that have visits are listed).
- While filtering, a line says e.g. "Showing 2 of 5 visits". When nothing matches, a friendly
  "No visits match" message has a **Clear filters** button.
- Visits stay newest first; tap one to edit, delete (Undo) or open its files, as before.
  Renaming a person or type updates the filter choices and keeps the chosen filter.
- Filters reset each time the screen opens (they aren't saved). No change to saved data, no new files.
- Checked at 375px in light and dark: open/cancel/save the form, each filter, search, no-match and
  Clear filters, renaming while filtered, no sideways scrolling, no errors.

**Known issues**
- None found. The Insights tab comes in MED-5.

## MED-5: Medical insights (24 Nov 2026)
**Built**
- 🩺 Medical log now has two tabs at the top: **📋 Log** (the screen from MED-4, unchanged) and
  **📊 Insights**. It always opens on Log.
- Insights, worked out on screen each time the tab opens (nothing new is saved):
  - **Spend in <year>**: a year picker (this year by default; only years with visits, plus this year),
    the year's total, the number of visits, and last year's total with "₹X more / less this year".
  - **Spend by person** and **Spend by type**: highest first, each with its visit count and a small rose bar.
  - **Visits in <year>**: a table, types down the side and people across the top (– means none).
    Only people and types with visits that year are shown; with many people it scrolls sideways inside its card.
  - **Average cost per visit** for each type (only visits with a cost count).
  - **Last visit**: for each person, every kind of visit they've had and how long ago the latest was
    (e.g. "Last visit 14 months ago · 23 Sept 2025"). This one covers all years.
- Friendly messages when there are no visits yet, none in the chosen year, or no costs entered.
- Small table style added to `core/styles.css`. No change to saved data, no new files, so `sw.js` didn't change.
- Checked at 375px in light and dark: tabs, year change, a year with no visits the year before,
  table fits with no sideways page scrolling, no errors.

**Known issues**
- None found. The plain-language insight cards come in MED-6.

## MED-6: Medical highlights (24 Nov 2026)
**Built**
- New **💡 Highlights** card on the 🩺 Medical log's 📊 Insights tab, just under the year picker.
  It shows up to 5 short sentences worked out from simple rules (no AI, nothing new saved):
  - Visits of one kind compared with last year, e.g. "You had 5 general physician visits this year,
    4 more than in 2025." or "Son's paediatrician visits went down from 6 in 2025 to 2 this year."
  - Medical spend up or down by 10% or more compared with last year.
  - One kind of visit that made up 40% or more of the year's spend.
  - Long gaps: "It's been 14 months since your last dentist visit." (only for kinds of visit had 2+ times).
  - Busiest months: "Most visits this year happened in July–August (4 of 8)." (needs 4+ visits that year).
- Each rule only shows with enough data (at least 2 visits of that kind). The most useful ones (biggest
  changes, longest gaps) come first. With too little data the card says highlights will appear later.
- Follows the chosen year ("this year" for the current year, "in 2025" for a past year).
- Small highlight bubble style added to `core/styles.css`. No change to saved data, no new files.
- Checked at 375px in light and dark with made-up test visits; no sideways scrolling, no errors.

**Known issues**
- None found.

## CORE-7: Backup (24 Nov 2026)
**Built**
- Settings has a new **💾 Backup** card with three buttons:
  - **⬇️ Download backup**: saves everything in one file, `lifetracker-backup-YYYY-MM-DD.json`, to Downloads:
    every entry of all 8 modules, all module settings (goals, people, types, appearance, name…) and the
    medical photos and PDFs (as you asked). The Google Sync link and secret key are never in it.
  - **📊 Export to Excel**: `lifetracker-all-data-YYYY-MM-DD.xlsx` with the same 8 tabs and readable columns
    as the Google Sheet (Water, Sleep, Weight, Food, Expenses, Tasks, Reading, Medical log), in each
    module's colour, with names instead of IDs and ₹ amounts. Photos and PDFs show only as Drive links.
  - **⬆️ Restore from backup**: pick the file, see what's in it first ("Backup from 24 Nov 2026, 7:05 pm",
    counts per module, number and size of photos/PDFs), then "Yes, restore" or "Cancel". Restoring replaces
    everything on the phone with the backup, keeps the Google Sync link and key, then reopens the app.
    A wrong or damaged file gets a friendly message and nothing changes.
- After a restore, the Google Sheets are brought in line too: restored entries are re-sent (no duplicates)
  and entries that aren't in the backup are removed from the Sheet.
- New file `core/backup.js` (added to the offline list, cache version 11; `.gitignore` lets this one code file through while still blocking real backup files). `core/storage.js` got
  backup/check/restore helpers; `core/sync.js` shares its readable Sheet rows with the Excel export.
  Saved data structure did not change.
- Tested: download, Excel (8 tabs), restore (extra entry removed, PDF back exactly, sync key kept),
  bad files rejected, phone width 375px with no sideways scrolling.

**Known issues**
- Backups with many PDFs can be large (each PDF up to 15 MB); restoring a very large file may be slow on an old phone.
- A backup made by a newer app version is refused (update the app first). Older backups restore fine as
  long as a future unit doesn't change the data structure; if one does, it must also update old backups.
- The app can't remind you to make backups yet; do it now and then by hand.

## CORE-8: Settings, goals and Customise menu (25 Nov 2026)
**Built**
- Settings now starts with three new cards (Appearance, Google Sync, Notifications, Backup and
  Keep it private are unchanged, below them):
  - **👋 You**: type your name; the home greeting then says "Good evening, <name> 🌙".
  - **🎯 Goals**: water daily goal and the 3 quick-add buttons, hours of sleep, height and goal weight,
    and the food daily targets (kcal, protein, carbs, fat, fibre), with one "Save goals" button and
    friendly messages for wrong numbers. These are the same saved values the modules use, so a change
    here shows in the module too (and the other way round). Your vitamin/mineral targets are kept.
    Shortcut buttons open Money (budgets, categories), Medical log (people, visit types) and
    Sleep (automatic wake-up time), which are set inside those modules.
  - **🧭 Customise menu**: one row per module with a "⭐ Bar / 🌈 More" button and ↑/↓ arrows. Tap one
    module's button, then one from the other group, and they swap; the bar always has exactly 4.
    The arrows set the order on the bar, in More and of the home screen tiles. Changes show at once
    and stay after closing the app. "Reset to default" brings back Water, Food, Money, Tasks.
- Water goal and sleep target can now be changed for the first time (before, they were fixed at
  2,500 ml and 8 hours).
- New file `core/menu.js` (added to the offline list, cache version 12). Saved data: two new settings
  rows, "menu" and "profile" (name). No existing data changed. Both are in backups; neither goes to Google.
- Tested at 360px: swap, arrows, reset, wrong numbers, name greeting, goals showing in Water, Weight
  and Food, everything kept after reload, no sideways scrolling.

**Known issues**
- In Settings, height is always in cm; the ft/in choice is still in ⚖️ Weight (it is kept as you set it).
- Reading has no goals to set yet, so it isn't in the Goals card.

## HOME-1: Today dashboard (25 Nov 2026)
**Built**
- 🏠 Home has a new "📅 Today" section under the greeting and the 😴 sleep card, with one card per module
  in its own colour. Tapping a card opens that module.
  - 💧 Water: "1.25 L of 2.5 L · 50%", "1.25 L to go" (or "Goal reached! 🎉"), with a thin bar.
  - 😴 Sleep: last night, e.g. "7 h 30 m last night · 11:15 pm → 6:45 am" (with "⏰ auto wake" if it was automatic).
  - 🍱 Food: "640 of 2,000 kcal", protein vs target, number of items, a bar, and "some kcal unknown"
    when a food has no calories saved.
  - 💸 Money: "Spent ₹570.50 today · 2 expenses".
  - ✅ Tasks: "1 due today · ⚠️ 1 overdue" and the next task (high priority first, then the oldest date and earliest time).
  - When nothing is logged yet, a card shows a friendly line, e.g. "No water yet · tap to add 💧".
- The cards follow the order set in Settings → Customise menu.
- Worked out on screen from saved data; nothing new is stored and no saved data changed.
- The "Your daily summary will appear here ✨" card stays for HOME-SUMMARY to replace.
- New file `core/home.js` (added to the offline list, cache version 13); small new styles in `core/styles.css`.
- Checked at 360px in light and dark mode with test entries (in a test-only browser address, all deleted
  afterwards): all 5 empty messages, correct totals, card order follows the menu, tapping opens the module,
  no sideways scrolling, no errors.

**Known issues**
- Weight, Reading and Medical log have no Today card (not in the spec for HOME-1).
- The cards refresh when Home is opened again, not while it stays open (e.g. at midnight).
- The phone gets this at the final "release".

## HOME-SUMMARY: richer home screen (25 Nov 2026)
**Built**
- The "Your daily summary will appear here ✨" card is replaced by a summary card under the 😴 sleep card:
  - **🔥 Streak chip**: days in a row you logged anything (water, sleep, weight, food, expense, reading
    check-in, medical visit or a finished task), ending today or yesterday. With none: "🌱 Log something to start a streak".
  - **Three rings** for today: 💧 water vs your goal, 🍱 calories vs your target, 😴 last night's sleep vs
    your target hours. Each shows % in the middle and the amount below; tapping one opens that module.
  - **Mini chart**: water for the last 7 days with the goal line.
  - **One friendly message** from simple rules about your own data, e.g. "💧 3 days in a row at your water
    goal. Lovely!", sleep longer/shorter than usual, logging streak, tasks finished today; otherwise a gentle
    line for the time of day.
- **📚 Check-in due banner** when a book you're reading has had no check-in for 3+ days; tapping it opens Reading.
- **Live numbers on the module tiles**: e.g. "1.25 L today", "8 h last night", "72.4 kg", "640 kcal today",
  "₹571 this month", "1 to do", "1 reading now", "2 visits this year". Nothing shows when there's no data yet.
- **Floating "+" button** on Home (above the menu bar): opens "✨ Quick add" with one tile per module
  ("Add water", "Add expense", "Add task"…) that opens that module, where its add form is at the top.
- Worked out on screen from saved data; nothing new is stored and no saved data changed. No new files;
  cache version 14 so phones pick up the change.
- Checked at 375px in light and dark mode with made-up test entries (in a test-only browser address, all
  deleted afterwards), and with no data at all: no sideways scrolling, no errors.

**Known issues**
- Quick add opens the module's screen; it doesn't open a separate pop-up form.
- Like the Today cards, the summary refreshes when Home is opened again, not while it stays open.
- The "+" button can sit over the right edge of a card while scrolling (it floats on top, as usual for this kind of button).

## REFINE-1: Settings button in the title bar (25 Nov 2026)
**Built**
- A round ⚙️ button in the title bar, right after ☀️/🌙. The order is now: sync icon, dark mode, settings.
  Tapping it opens Settings. It looks "pressed" (coloured) while you're on the Settings screen.
- The ⚙️ Settings button at the bottom of the "More" panel is removed. The "More" menu button no longer
  lights up on the Settings screen.
- No new files and no saved data changed. Cache version 15 so phones pick up the change.
- Checked at 375px: button order, tapping opens Settings, More panel has no Settings button, no errors.

**Known issues**
- None. The phone gets this at the final "release".

## REFINE-2: 🍄 Buddy, your doodle as a cute animated friend (25 Nov 2026)
**Built**
- Your doodle redrawn as a sharp picture in soft pastels (cream body, pink spotted cap, cream pom-pom,
  peach feet, dark plum outline). Same colours in light and dark mode. New file `core/buddy.js`.
- Moves gently: bobs up and down, blinks, wiggles its pom-pom. Sleepy mood: eyes closed, floating "z z z".
  Happy hop with a ✨ sparkle. All movement stops if the phone asks for reduced motion.
- **Home**: sits next to the greeting. Sleepy from 10 pm to 6 am and after "Going to bed" (wakes after "I'm awake").
  Tap it: it hops and says a cute line ("Zzz… sweet dreams 🌙" when sleepy). On a 2+ day logging streak that
  includes today, it hops and says "🔥 N days in a row! Yay!" (once a day while the app is open).
- **Empty screens** in every module show the buddy with the module emoji in a little bubble.
- **Cheers**: it pops up and hops when a glass of water reaches today's goal, and when a task is ticked off.
- No saved data changed. Cache version 16.
- Checked at 360px and 375px in light and dark mode with a test water entry and test task (deleted afterwards):
  no sideways scrolling, no errors.

**Known issues**
- The streak cheer can show again if the app is fully closed and reopened the same day.
- The phone gets this at the final "release".

## REFINE-3: Name your buddy, outfits and faces for each section (25 Nov 2026)
**Built**
- **Name**: Settings → 🍄 Your buddy, with a name box (e.g. "Mochi"). The name is used in its messages
  ("Mochi says: Proud of you ✨", "Mochi is cheering! 💧 Water goal reached"). No name = "your buddy".
  Saved as a new setting `buddy` ({ name }); nothing else in saved data changed.
- **Outfits**: 💧 water drop, 😴 eye mask and pillow, ⚖️ headband and dumbbell, 🍱 bib and spoon, 💸 gold ₹ coin,
  ✅ clipboard with a tick, 📚 round glasses and a book, 🩺 stethoscope and a plaster.
- **Faces**: calm, okay, content (smile and rosy cheeks), happy (happy eyes, big smile), hungry (sad brows,
  open mouth, drool), thirsty (sad brows, sweat drop), worried (wavy mouth, sweat drop).
- **Buddy card at the top of every section**, in that section's colour and outfit, with a short line. Tap it to hop.
  - 🍱 Food (today): hungry with nothing logged → "getting there" under 50% of the calorie target → fed under 90% → full and happy.
  - 💧 Water: thirsty at 0 → sipping → more than halfway → happy at the goal.
  - ✅ Tasks: calm → proud when something is done today → happy when nothing is left for today.
  - 💸 Money (this month): calm with no budgets → happy inside every budget → worried when one goes over.
  - Sleep, weight, reading and medical log: friendly face with their outfit.
- Empty screens and cheer pop-ups use the outfit of the section you're on (hungry in Food, thirsty in Water).
- No new files. Cache version 17.
- Checked at 360px and 375px in light and dark mode with test meals, a test budget and expense and a test task
  (all deleted afterwards): every outfit and face, the name in messages, no sideways scrolling, no errors.

**Known issues**
- The faces follow today's data when a section is opened or changed; they don't change on their own at midnight.
- The phone gets this at the final "release".

## REFINE-4: First-time welcome from the buddy (25 Nov 2026)
**Built**
- The very first time the app opens on a phone (installed or in the browser), only the 🍄 buddy shows:
  no title bar, menu or cards. It hops, waves 👋 and asks "Hey there! What's your good name?".
- One name box and a "Let's go ✨" button that only works once a name is typed. The buddy then says
  "Nice to meet you, Asha! 🌸 And what would you like to call me?" with a buddy-name box, "Save name ✨" and "Skip".
- After that it says goodbye ("Yay! I'm Mochi now 🍄 Let's go!") and Home fades in with "Good evening, Asha".
- Your name is saved where Settings → 👋 You keeps it, plus `welcomed: true` in the same `profile` setting,
  so the welcome shows only once (even if you clear your name later). Anyone who already saved a name never sees it.
  The buddy's name goes in the `buddy` setting, like in Settings. No other saved data changed.
- New file `core/welcome.js` (added to the offline list, cache version 18).
- Checked at 375px in light and dark mode on a fresh test copy: welcome shows alone, button stays off with
  no name, buddy name saved and Skip both lead to Home, welcome doesn't come back after reload, no errors.
  The test copy was reset afterwards.

**Known issues**
- The phone gets this at the final "release".

## REFINE-5: 🤝 Split bills and 📒 Lent & borrowed (25 Nov 2026)
**Built**
- A "More money tools" card at the very end of 💸 Money with just two buttons. Each opens its own page;
  nothing about them shows on the Money screen or Home, and they never touch expenses or budgets.
- **🤝 Split bills** ("#/money/split"):
  - Totals across groups (you get back / you owe), groups list with your balance, archived groups tucked away.
  - New group: name, emoji, people separated by commas (You are always in). One person works for a friend split.
  - Group page: add a bill (what for, amount, who paid, split Equally / Exact ₹ / Percent % / Shares, between whom,
    date) with a live "₹300 each" / "₹60 still to share out" / "100% ✅" line. Shares always add up to the exact paisa.
  - Balances per person, "Who pays whom" with the fewest payments, "Settle up" (amount filled in, can change), Undo.
  - History (tap a bill to edit, delete with Undo), "Share summary" (phone share menu, or copied).
  - Group settings: rename, emoji, add/remove people (not if they're in bills), archive, delete with Undo.
- **📒 Lent & borrowed** ("#/money/lent"): I lent / I borrowed, person (names used before are suggested),
  amount, date, optional "back by" date and note. Summary: others owe you / you owe others, and net per person.
  Tap an entry to note money back (full or part), remove a repayment, edit or delete (with Undo).
  Overdue ones show ⏰ and come first; settled ones go to "Settled".
- Saved data: three new drawers (`splitGroups`, `splitItems`, `loans`) added by storage migration version 5;
  existing data untouched. Included in backups, Export to Excel and Google Sync (Expenses tab, new Types).
- New files `money/split.js`, `money/lent.js` (added to the offline list, cache version 19).
- Checked at 360/375px in light and dark mode with a test group, bills in all 4 split ways, a settle-up,
  edit, and lent/borrowed entries with part payment and overdue (all deleted afterwards): sums exact,
  no sideways scrolling, nothing on Home, no errors.

**Known issues**
- People in a group are names only (no contacts or phone numbers).
- The phone gets this at the final "release".

## REFINE-6: Cash / Online in 📒 Lent & borrowed (25 Nov 2026)
**Built**
- "Paid by" pill buttons, 💵 Cash or 📱 Online (Online picked first), on the add and edit form and on the
  "Got it back" / "Paid it back" step. Shown in each entry's details and next to each repayment.
- Saved as `paymentMode` ('cash' / 'online') on the entry and on each repayment. Entries saved before
  simply show no mode; no saved data was changed. Google Sync / Excel get a "Payment mode" column by themselves.
- No new files. Cache version 20.
- Checked at 360px in dark mode with test entries (deleted afterwards): saved and shown correctly, old entry fine,
  no sideways scrolling, no errors.

**Known issues**
- The phone gets this at the final "release".

## REFINE-7: Neutral "More" icon (25 Nov 2026)
**Built**
- The bottom "More" button shows a plain ☰ (three lines) drawn in the text colour instead of 🌈.
  Same size and place; it still takes the colour of a More section while you're on one.
- New `menu` icon in `core/ui.js`. No saved data changed. Cache version 21.
- Checked at 360px in light and dark mode: icon shows, active colour works, no errors.

**Known issues**
- The phone gets this at the final "release".

## REFINE-8: Equal Home cards, Install button at the end (25 Nov 2026)
**Built**
- 📅 Today cards are all one size: each keeps room for its name, main line, small line and a progress bar
  (blank when there's none). Long lines end with "…" (the full text shows on a long-press/hover).
- Section tiles are all one size: each keeps a line for its live number (blank until there is one), and
  names and numbers stay on one line with "…".
- The "📲 Install app" button moved to the very end of Home, after the tiles (still only shows when the phone offers it).
- No saved data changed. No new files. Cache version 22.
- Checked at 360px in light and dark mode with a test water entry (deleted afterwards): every Today card 124px,
  every tile 137px, Install button last and clear of the menu bar, no sideways scrolling, no errors.

**Known issues**
- The floating "+" button can sit over the right end of the Install button while scrolling (it floats on top).
- The phone gets this at the final "release".

## Plan change (25 Nov 2026): 🏋️ Gym log and 🔄 Refills added to SPEC.md
- New units GYM-1…7 and REF-1…7 planned (not built yet). Build order: Gym first, then Refills.
- TELEGRAM-BOT was not in SPEC.md, so nothing was removed.
- The Google Sheet has no Summary tab, so no Sheet summaries are planned.

## GYM-1 to GYM-7: 🏋️ Gym log (25 Nov 2026)
**Built**
- **GYM-1:** new 🏋️ Gym log section ("#/gym") in its own soft coral colour, in the Customise menu, More panel,
  Home tiles (live "workouts this week") and Quick add. Workout types (Strength, Cardio, Yoga, Sports, Other,
  plus your own): add, rename, remove (not while used; Undo). "+ Add workout" (date, type, duration, note) opens
  the workout page. Workouts list newest first; delete with Undo (its exercises come back too).
  "Gym log" tab for Google Sync and Excel (Session / Exercise / Exercise library / Routine rows, names instead of IDs).
- **GYM-2:** workout page ("#/gym/session/<id>"): add exercises with name suggestions from your library,
  🏋️ Strength (sets, reps, kg; empty kg = bodyweight) or 🏃 Cardio (minutes, km). Tap one to edit or delete (Undo),
  ↑/↓ to reorder. New names are saved to the 📖 Exercise library (rename, or remove if never used).
- **GYM-3:** while typing an exercise, a "🕒 Last time, 21 Nov: 3 × 10 @ 40 kg" hint from the most recent earlier workout.
- **GYM-4:** 🏆 personal record when you beat your heaviest kg (strength) or longest km (cardio): the buddy cheers
  "New record!" on save, and the 🏆 stays on that exercise and on the workout in the list. The first time doesn't count.
- **GYM-5:** "📝 Save as routine" on a workout. 📝 Routines tab: tap one to change its name, type, numbers, order or
  remove exercises; delete with Undo. "▶ Start" (on Routines and on Log) makes today's workout with everything filled in.
- **GYM-6:** 📊 Insights tab: this week vs weekly goal with a bar, gym streak (weeks in a row at the goal; this week
  counts once reached), workouts-per-week chart for the last 12 weeks with a goal line, top 5 most-trained exercises.
  Weekly goal (default 3) is set in Settings → 🎯 Goals → Gym log.
- **GYM-7:** Home 📅 Today card: "Worked out today 💪 Strength" or "No workout yet today", "2 of 3 this week ·
  🔥 2-week streak" and a bar. Workouts also count towards the Home 🔥 logging streak.
- Saved data: four new drawers (`gymSessions`, `gymSets`, `gymExercises`, `gymRoutines`) added by storage
  migration version 6; gym settings (`types`, `weeklyGoal`) in the "gym" settings row. Existing data untouched.
- **Fix:** on a brand-new phone the first storage step already made the Split bills drawers, so the REFINE-5 step
  failed and the app couldn't open. The first step now makes only the original drawers. Phones already set up
  (like yours) were never affected.
- New file `gym/index.js` (added to the offline list, cache version 23). Apps Script `Code.gs` has "Gym log" in its
  tab list: **paste the new Code.gs into Google once** (existing yearly files get the tab by themselves).
- Checked at 360/375px in light and dark mode on a fresh test copy (deleted afterwards): add workout, strength/cardio/
  bodyweight exercises, reorder, last-time hint, record cheer and 🏆, save/edit/start routine, insights chart and streak,
  goal from Settings, Home card, delete + Undo, Sheet/Excel rows. No sideways scrolling, no errors.

**Known issues**
- A routine can't get new exercises in the routine editor; add them to a workout and save it as a new routine.
- The Sheet's "Kind" column shows "strength" / "cardio" in small letters.
- The phone gets this at the final "release".

## REF-1 to REF-7: 🔄 Refills (25 Nov 2026)
**Built**
- **REF-1:** new 🔄 Refills section ("#/refills") in a soft teal, in the Customise menu, More panel, Home tiles
  (live "₹42 a day") and Quick add. Items: name, unit (can / kg / litre / pack / month or your own), Money category;
  add, edit, delete (its refills, their expenses and open reminder go too; Undo brings all back).
  "Refills" tab for Google Sync and Excel (Item / Refill rows, item and category by name, Unit and Total (₹) columns).
- **REF-2:** item page ("#/refills/item/<id>"): "+ Log a refill" with quantity, price per unit, live total, date,
  vendor (names used before are suggested), Paid by (UPI / Cash / Card / Other), note. Starts filled with the last
  refill's numbers. Refills list newest first; tap to edit or delete (Undo).
- **REF-3:** every refill saves one 💸 Money expense (note "🔄 Refill: Gas cylinder (1 can)"); editing or deleting the
  refill changes or removes it. In Money it shows "· 🔄 Refill" and has no delete button; tapping it says
  "This comes from Refills" with "🔄 Edit in Refills". Opening Refills runs a quick repair: missing expenses are
  made again, extra copies removed. Expenses get two new optional fields (`source`, `refillId`); old ones unchanged.
- **REF-4:** 📊 Numbers per item (needs 2 refills on different days): next refill date ("in 4 days" / "2 days late"),
  how long a refill lasts (last 6), cost per day and per month, price now vs first and previous (₹ and %),
  price-per-unit line chart.
- **REF-5:** ⏰ Reminder per item (Off / On, days before, default 1): a task "🔄 Refill Gas cylinder" in ✅ Tasks, due
  that many days before the expected date. Logging the next refill ticks it off and makes the next one; switching it
  off removes it; deleting the newest refill brings the earlier one back.
- **REF-6:** 🧮 "Daily cost of living" card on Refills (per day, per month × 30, each item's share with a bar) and a
  Home 📅 Today card ("Gas cylinder in 22 days", "Daily cost ₹42.05 · ₹1,261 a month").
- **REF-7:** Money → More money tools → "📈 Daily spend" ("#/money/daily"): bars of actual spend per day for the
  last 30 days, average daily spend, and a dashed "Refills per day" guide line (never added on top).
- The maths lives in the new shared helper `core/refills.js` (used by Refills, Home and Money).
- Saved data: two new drawers (`refillItems`, `refills`) added by storage migration version 7. Existing data untouched.
- New files `refills/index.js`, `core/refills.js`, `money/daily.js` (offline list, cache version 24).
  Apps Script `Code.gs` has "Refills" in its tab list: **paste the new Code.gs into Google once**.
- Checked at 360px on a test copy (deleted afterwards): add item, own unit, 4 refills, live total, numbers and chart,
  reminder task made / ticked / brought back, Money tag and "Edit in Refills" link, repair of a missing and an extra
  expense, delete + Undo for a refill and a whole item, Daily spend chart, Home card and tile. No sideways scrolling, no errors.

**Known issues**
- Item categories come from 💸 Money: on a brand-new phone, open Money once first (Refills says so).
- If you delete a refill reminder task in ✅ Tasks yourself, it stays gone until the next refill.
- In Money a refill row shows 🔄 twice (the tag and the note).
- The phone gets this at the final "release".

## PRIVACY + AUDIT: Privacy protection, full app check and fixes (25 Nov 2026)
**Privacy**
- `.gitignore` is now an allowlist: only app code, icons, fonts and the docs can be uploaded. Backups, exports,
  Excel/CSV, PDFs, screenshots, `.claude/`, `.env` and `PRIVATE.md` are blocked by name as well.
- `PRIVATE.md` (laptop only, never uploaded) lists words that must never be public.
- Local privacy guard in `.git/hooks` (laptop only): checks every commit and commit message for anything in
  PRIVATE.md, the computer username, emails (except noreply), phone numbers, Google Script/Drive/Docs/Sheet links,
  secret keys, tokens, passwords and risky file types. `sh .git/hooks/privacy-check.sh full` scans all history.
  Tested: 10 kinds of fake secrets were all blocked.
- Full audit: nothing personal in any file, in all past commits, on GitHub or on the live site. Git author is the
  neutral noreply one in every commit. Icons hold no hidden metadata.
- `index.html` asks search engines not to list the app (noindex).
- CLAUDE.md release rule: full privacy scan → preview of files and changes → wait for "yes" → bump, push,
  re-scan what is live. Sample/test data must always be clearly fake.

**Full app check (on a fresh test copy with fake data, pretend Google)**
- All 12 sections and inner pages open with no errors. Add / edit / delete / Undo checked in every section.
- Refills ↔ Money: one expense per refill, edits update it, deletes remove it, Undo brings both back, no duplicates.
- Customise menu, settings, appearance and the first-run welcome work. Data survives refresh and closing the browser.
- Export to Excel has all 10 tabs. Backup → Restore brings everything back exactly (Sheet follows too).
- Offline (real Chrome, no server): app opens, all screens work, new entries are kept.
- Google Sync: adds, edits, deletes reach the right tabs; offline entries sent later; no duplicates; wrong key,
  bad link and Google errors handled; year moves; attachments upload once; status icon ✅ / ⏳ / ⚠️ correct.
- 360px phone width in light and dark: no sideways scrolling, all buttons ≥ 44px, all text readable.

**Fixed**
- 🏋️ Deleting a whole workout and 🤝 deleting a split group now show the Undo message (it used to vanish at once).
- The app asks the phone to protect its saved data from automatic clean-up (`askToKeepData` in storage.js).
- Google Sheet and Excel export show "Cash / Card / Other / Online" instead of small letters.

**Known issues**
- The "New version available" message and notifications can't be tested in Claude's built-in browser; check on the phone.
- Whether the phone agrees to protect the data is up to the phone (usually yes for an installed app).
- Recipes, weekly reflections, "Going to bed" and Daily spend opened without errors but weren't tested in depth.

## RELEASE v25 (25 Nov 2026)
- Released the whole app to GitHub Pages (cache version 25). Before: full privacy scan ✅ clean.
  After: all 52 files on GitHub and the live link checked identical to the laptop and scanned ✅ clean;
  PRIVATE.md, `.claude/` and the privacy guard are not online; noindex is live.
- Chart.js credit links and the Google Calendar link added to the release allow-list (user approved).
- Next on the phone: paste the latest `Code.gs` into Google (new version, same link), update the app,
  clear old test entries, bin the old test Sheet, connect Google Sync, then start real use on 26 Nov 2026.

## ABOUT: ℹ️ About your data (25 Nov 2026)
**Built**
- Settings → new last card "ℹ️ About your data" with 9 tap-to-open questions in very simple words: where data is
  kept, offline, when data could be lost, other phones, backups, Export to Excel, how the Google Sheet link works,
  a step-by-step guide, and keeping it private (replaces the old "🔒 Keep it private" card).
- "🧩 Step by step: link your Google Sheet": 9 parts (get ready → new script → show appsscript.json → paste
  Code.gs → paste appsscript.json → run setup → deploy → connect phone → check), plus "update the script later"
  and "if something goes wrong" (lost key, bad link, leaked key). Links to the two script files as plain text on
  the app's own GitHub (raw.githubusercontent.com), so they can be copied, not downloaded.
- The Google Sync card's short steps are replaced by a "📖 How to link a Google Sheet, step by step" button that
  opens the guide and scrolls to it (stops below the header).
- Only `core/settings.js` and `core/styles.css` changed. No new files, no change to saved data.
- Checked at 360px in light and dark: all questions start closed, guide opens from the button, links open in a
  new tab, all text readable, no sideways scrolling, no errors.

**Known issues**
- The guide describes Google's screens as they look today; Google sometimes renames buttons.
- Guide step 9 (in v26) now says "open Google Drive" instead of showing a web address (goes up with the next release).

## TEXT SIZE: 🔠 Text size in Settings → Appearance (25 Nov 2026)
**Built**
- New "Text size" row in ⚙️ Settings → 🎨 Appearance: Small / Normal / Large / Extra large (15 / 16 / 18 / 20 px base),
  each button shows an "A" at its own size. Normal is the size the app always had.
- All text in the app grows or shrinks together (one `--text-scale` setting in styles.css); buttons and spacing
  keep their size. Chart labels and the goal-line label follow the chosen size too.
- Saved with the other appearance choices (settings row "appearance" gets a new `size` field, default "normal").
  Older data and backups without it simply use Normal. Nothing else in saved data changed.
- Files: `core/appearance.js`, `core/settings.js`, `core/styles.css`, `core/charts.js`. No new files.
- Checked at 360px: every size on 14 screens with no sideways scrolling or cut-off text, choice kept after reload,
  chart labels 12 → 15 px at Extra large, no errors.

**Known issues**
- The phone's own text-size setting still works on top of this.
- Also fixed: "Reset to default" in 🧭 Customise menu now has the same gap above it as the rest of Settings.
- Also fixed: 🧭 Customise menu shows the same ☰ (three lines) icon for "More" as the bottom bar, instead of 🌈.

## PHILOSOPHY: 💭 Philosophy page in More (25 Nov 2026)
**Built**
- ☰ More panel: a new last tile "Philosophy" with a simple dot (•) icon. It opens "#/philosophy"
  (☰ More stays highlighted there; the page title has no badge so the long word fits on a 360px phone).
- New file `core/philosophy.js` (added to the offline list). The builder's essay goes in its `ESSAY` list,
  one paragraph per line. While it is empty, the page shows the buddy in a new 😎 "swag" outfit (sunglasses,
  added in `core/buddy.js`), holding up a banner on two poles: "Builder is cooking something, it will be worth the wait".
- Title bar text now has its own fixed size (`--font-size-title`, same as before at Normal), so the Text size
  setting never pushes ⚙️ off the bar. Found while testing: at Extra large, Home, Reading, Medical log and
  Settings used to overflow.
- Checked at 360px: all 13 screens × 4 text sizes fit in the title bar (52 checks), tile same size as the others,
  page and tile look right in light and dark, no errors.

**Known issues**
- None known.

## TWEAKS: Gym 0 goal, calendar button, goals with "now", medical add/filter, buddy switch, Serious theme (25 Nov 2026)
**Built**
- 🏋️ Gym: "Workouts each week" (Settings → Goals) can be 0 = no weekly goal. Then Gym → Insights shows
  "This week: N workouts" with no bar, streak or goal line, and the Home card shows just the count.
- ✅ Tasks: the "No date" quick button is now "📅 Choose from calendar" (own full-width row), which opens the
  phone's date picker. No date is still possible: leave the box empty or use the picker's Clear.
- ⚙️ Settings → 🎯 Goals: a "now" line under each heading: water today, sleep last night, latest weight (with date),
  today's food totals, workouts this week. Worked out from saved data; nothing new is stored.
- 🩺 Medical log → Add visit (and edit a visit): the Who and Visit type lists end with "➕ Add a new person…" /
  "➕ Add a new visit type…". It opens a small box right there; the new one is saved and picked at once.
- 🩺 Medical log → Visits: search + Person / Type / Year now sit behind one "🔍 Filter visits" button, which shows
  "· N on" when filters are set; the panel has "Clear filters". Search box renamed "Doctor, clinic or note words".
- 🎨 Settings → Appearance: "Show buddy" On/Off (hides the buddy on Home, module screens, empty screens,
  Philosophy and the Your buddy card; goal cheers become a plain message).
- 🎨 New "🖤 Serious" colour theme: always dark, greys with one cool blue, sharper corners, thin lines instead of
  shadows, plain system font, no bounce, no buddy, no ☀️/🌙 button. Light/dark and Font rows hide there, and a
  "Show emoji on headings" On/Off appears (Off hides section badges and takes emoji out of headings).
- Saved data: the "appearance" settings row gets two new fields, `buddy` and `emoji` (default "on"); theme can be
  "serious"; gym `weeklyGoal` may now be 0. Older data and backups simply use the defaults. No new files.
- Files: `core/appearance.js`, `core/buddy.js`, `core/home.js`, `core/settings.js`, `core/styles.css`,
  `gym/index.js`, `medical/index.js`, `tasks/index.js`.
- Checked at 375px with fake data: all of the above, no sideways scrolling on 5 screens, no errors.

**Known issues**
- On a cold start in Serious theme the screen can flash the phone's light/dark colour for a moment before going dark.
- Emoji Off covers headings and badges only; emoji inside buttons, the bottom bar and messages stay.

## TWEAKS-2: Goals moved into each module, Height & weight in Settings, People & types folded away (25 Nov 2026)
**Built**
- ⚙️ Settings: the 🎯 Goals card is gone (with its "now" lines and module shortcuts). New card "📏 Height & weight":
  height (cm, 100–250) and current weight (kg). Height is the same saved value the Weight screen uses for BMI.
  Saving a current weight logs it as today's weigh-in (replaces one already saved today); unchanged = nothing logged.
- ⚖️ Weight: "My height & goal" is now "My goal" (goal weight only). With no height, the BMI card points to Settings.
  Daily weigh-ins, chart and history stay.
- 💧 Water: new "My goal" card (daily goal + the 3 quick-add amounts); saving updates the bar, buttons and chart at once.
- 😴 Sleep: new "My goal" card (hours each night, 3–14); saving moves the chart's target line.
- 🏋️ Gym → Insights: the "change in Settings" link is now a weekly goal box right there (0 = no weekly goal).
- 🩺 Medical log: the People & visit types card is folded behind a small "⚙️ Manage people & visit types" button at the
  bottom; it only renames/removes now (its "New person / New visit type" boxes are gone — add from "Add visit").
- No change to how data is saved. Files: `core/settings.js`, `core/styles.css`, `core/appearance.js`,
  `weight/index.js`, `water/index.js`, `sleep/index.js`, `gym/index.js`, `medical/index.js`.
- Checked at 375px with fake data: every new box saves and updates its screen, no sideways scrolling, no errors.

**Known issues**
- Height in Settings is typed in cm only (the Weight screen's old ft + in option is gone). A height saved earlier
  in ft + in still shows that way in the BMI note.

## Plan change (27 Nov 2026): 🏋️ built-in exercise library and 🍱 built-in Indian food library added to SPEC.md
- New units GYM-8…10 (exercises first) and FOOD-7…12 planned (not built yet).
- IFCT 2017 is not used: the book says it may not be stored electronically to make a product without NIN's
  written permission. Raw ingredients come from USDA FoodData Central (public domain) only.

## GYM-8: Built-in exercise library (27 Nov 2026)
**Built**
- New file `gym/library.js`: 172 built-in exercises (names and categories only), each with a fixed id, muscle
  (chest / back / shoulders / arms / legs / glutes / core / full body), equipment (gym machine / barbell / dumbbell /
  bodyweight / none) and type (strength / cardio / yoga / sport). Includes Surya Namaskar plus 22 yoga poses and
  breathing, skipping, brisk walking, swimming, dance, cricket, badminton, football, kabaddi, kho-kho and more.
- 🏋️ Gym → 📖 Exercise library card: built-in and my own exercises in one A–Z list, tagged "Built-in" or "Mine".
  Search box, All / Mine / Built-in pills, Muscle, Equipment and Type filters, "Showing N of …", "Clear filters"
  when nothing matches, 25 at a time with "Show more".
- If one of my exercises has the same name as a built-in one, only mine is shown (it borrows the built-in muscle,
  equipment and type until I set my own).
- Editing one of my exercises now also has optional Muscle and Equipment boxes. Rename / remove (Undo) work as before.
- Saved data: my exercises can get two new optional fields, `muscle` and `equipment` (only when I set them).
  Old exercises are unchanged; no migration. They show as "Muscle" and "Equipment" columns in the Sheet.
- `sw.js`: `gym/library.js` added to the offline list, cache version 28.
- Checked at 375px in light and dark mode on a test copy with 2 pretend exercises (removed afterwards, waiting
  Sync list back to 0): same-name merge, filters, search, Mine view, edit muscle/equipment, no sideways scroll, no errors.

**Known issues**
- Built-in exercises can't be picked in a workout yet (that is GYM-9); tapping one does nothing for now.
- The Sheet shows muscle and equipment in small letters (e.g. "chest"), like the existing "Kind" column.
- The phone gets this at the next "release".

## GYM-9: Pick built-in exercises in a workout (27 Nov 2026)
**Built**
- 🏋️ Workout page → Add an exercise: name suggestions now include the built-in exercises too. New
  "📖 Browse exercises" button opens a list that follows what's typed in the Exercise box, plus Muscle, Equipment
  and Type filters; tap one to fill in its name (25 at a time, "Show more").
- A built-in exercise sets its kind by itself: strength = sets / reps / kg; cardio, yoga and sport = minutes (and km).
  The note says e.g. "Built-in sport exercise. It will be saved to your library."
- First use saves my own linked copy in the 📖 Exercise library (with its muscle and equipment), so "last time",
  records 🏆, routines, Sheets and Excel work as before. Next time it says "From your library."
- No doubles: if I already have an exercise with that name (any capitals), mine is used and quietly linked to the
  built-in one. A linked copy I've renamed is still found when I type the built-in name.
- Saved data: my exercises can now also get `builtinId` (the built-in link, kept out of the Sheet). Optional; no migration.
- Files: `gym/index.js`, `core/sync.js`. No new files.
- Checked at 375px on a test copy with a pretend workout (removed afterwards, waiting Sync list back to 0): browse +
  tap a row, typed built-in name, same name twice, older same-name exercise, renamed copy, own new exercise,
  no sideways scrolling, no errors.
- Fixed while testing: tapping a row in the browse list right after typing could be ignored; the list now only
  refreshes while typing.

**Known issues**
- Tapping a built-in exercise in the 📖 Exercise library card (on the Log tab) still does nothing; pick it in a workout.
- The phone gets this at the next "release".

## GYM-10: Ready-made routines (27 Nov 2026)
**Built**
- `gym/library.js` now also has 6 ready-made routines with suggested numbers: Beginner full-body, Push day, Pull day,
  Legs day (Push / Pull / Legs), Home workout (no equipment) and Yoga flow (minutes per pose).
- 🏋️ Gym → 📝 Routines: new "✨ Ready-made routines" card under my routines. Each row shows its group, workout type and
  number of exercises, with "▶ Start". Tap a row to see every exercise with its numbers, "Save to my routines",
  "▶ Start now" or "Close".
- "▶ Start" makes today's workout with everything filled in (like starting my own routine). "Save to my routines"
  saves my own copy to change freely; saving the same one twice says it's already there.
- Exercises used get my own linked copies in the 📖 Exercise library (or reuse mine with the same name), so no doubles.
- Workout type is picked by name (Strength / Yoga); if I've renamed or removed it, my first workout type is used.
- No change to how data is saved. Files: `gym/library.js`, `gym/index.js`. No new files.
- Checked at 375px in dark mode on a test copy (removed afterwards, waiting Sync list back to 0): open details, save,
  save again, start Yoga flow (9 poses, minutes), existing "Push-up" reused, no sideways scrolling, no errors.

**Known issues**
- Starting a ready-made routine adds its exercises to my 📖 Exercise library even if I then delete the workout
  (unused ones can be removed there).
- The phone gets GYM-8, 9 and 10 at the next "release".

## Plan change (27 Nov 2026): ☀️ Gym quick log added to SPEC.md
- New units GYM-11…14 planned (not built yet), approved from a clickable mock-up: Today tab with a weekly plan
  checklist, quick add, one-tap activities, and faster weight increases (+step button, "Ready to go up").
- Build order: GYM-11…14 before FOOD-7…12.
- Planned data additions (no migration): gym settings `weekPlan`; optional `repsMin` / `repsMax` in routine items.

## GYM-11: ☀️ Today tab and 🗓️ My week (27 Nov 2026)
**Built**
- 🏋️ Gym log now opens on a new first tab, "☀️ Today" (then 📋 Log, 📝 Routines, 📊 Insights as before).
- Today card: today's date and the planned routine ("🗓️ Planned: Push day", its type and exercises) with a
  "▶ Start Push day" button (same as starting a routine). A day with nothing planned shows "Rest day"; with no week
  planned at all it shows "Plan your week".
- 🗓️ My week card: a one-line summary (Mon Rest · Tue … ) and "Plan my week" / "Change my week". The editor has one
  dropdown per day (today is marked) with 😌 Rest, my routines (📝) and the ✨ ready-made ones I don't have yet.
  Picking a ready-made one saves it to my routines (once, even if picked for several days).
- A planned routine that gets deleted simply shows as Rest.
- Saved data: gym settings get `weekPlan` ({ mon … sun: routine id or '' }). Settings aren't synced to Sheets.
  No migration; empty until I plan my week.
- Files: `gym/index.js`, plus SPEC.md / PROGRESS.md for the approved GYM-11…14 plan. No new files.
- Checked at 360px in light and dark mode on a test copy (removed afterwards, waiting Sync list back to 0):
  empty state, plan with 2 ready-made routines (Push day on 2 days saved once), today shows Push day, editor shows
  saved routines, deleted routine → Rest, no sideways scrolling, no errors.

**Known issues**
- With 4 tabs, the tab emoji sit above the words on a 360px phone (still one row, all readable).
- The tick-off checklist comes in GYM-12; for now "▶ Start" opens the workout page as before.
- The phone gets this at the next "release".

## GYM-12: Today's plan checklist (27 Nov 2026)
**Built**
- ☀️ Today now shows today's planned routine as a checklist: "🗓️ Push day · Strength · 2 of 6 done", a progress bar,
  and one row per exercise with a ◯ tick button, its numbers as two buttons ("3 × 12" and "40 kg", or "30 min" and
  "+ km" for cardio / yoga / sport) and a note: "Last time, 23 Nov", "From the routine", "Changed · tick to save"
  or "Saved for today ✓".
- Numbers come from the last time I did that exercise (any workout), else from the routine (3 × 10 / 30 min if blank).
  Never-done weight exercises show "+ kg"; only bodyweight ones say "bodyweight".
- Tick ◯ saves that exercise for today; tick again removes it (its numbers are kept, so re-ticking brings them back).
  The first tick makes today's workout by itself (one per day per workout type); unticking everything removes it again.
- "Tick all" / "Tick the rest" saves every unticked row in one tap; when all are done: "All done for today. Great work! 🎉".
- Tap "3 × 12" for – / + buttons (sets and reps, or minutes in 5s); tap the kg (or km) to type a new value.
  On a ticked row the saved entry updates at once; on an unticked row the change waits until it's ticked.
- No plan today (rest day, or no week planned): "↻ Same as last time" with "Strength · 23 Nov · 2 exercises" under it.
  One tap saves that whole workout again for today; Undo takes it all back (and the empty workout).
- "Also done today" card: anything logged today that isn't a plan row, with ✏️ (opens that workout) and 🗑️ (Undo).
- No change to how data is saved: ticks are normal workouts and exercise entries. Files: `gym/index.js`. No new files.
- Checked at 360px in light and dark mode on a test copy (removed afterwards, waiting Sync list back to 0): same as
  last time + Undo, plan rows from last time / routine, tick, untick, change reps before ticking, type kg on a ticked
  row, untick keeps the change, tick all, untick all removes the workout, no sideways scrolling, no errors.
- Fixed while testing: unticking lost a typed weight; never-done barbell exercises said "bodyweight".

**Known issues**
- Each exercise is one entry per day: ticking the same exercise twice in one day isn't possible from Today
  (use the Log tab for extra entries).
- The phone gets this at the next "release".

## GYM-13: Quick add and one-tap activities (27 Nov 2026)
**Built**
- ☀️ Today has two new cards under today's plan:
- "⚡ Quick add": my 6 most-used exercises (not in today's plan and not one of the one-tap buttons) as buttons, plus
  "🔍 More" (search box + muscle / equipment / type filters, built-in and mine). Tapping one shows its numbers from
  last time ("Last time, 23 Nov", or 3 × 10 when new) with – / + for sets, reps and kg (2.5 kg steps), or minutes
  (5s) and km (0.5s) for cardio / yoga / sport. Save adds it to today's workout; the message has Undo.
  A never-done weight exercise shows "+ kg"; only bodyweight ones say "bodyweight".
- "🏃 One-tap activities": my most-used cardio / yoga / sport exercises (up to 6) with my usual minutes, e.g.
  "🏸 Badminton 45 min". One tap saves it for today, with Undo. Until I've used 4, the starters fill the row:
  Brisk walking 30, Surya Namaskar 10, Skipping 10, Badminton 45 min.
- Today's workout is made by itself, by type name: Strength, Cardio, Yoga or Sports (else my first type);
  Undo also removes a workout that's left empty.
- Picking a built-in exercise saves my linked copy the first time (GYM-9 rules, no doubles).
- No change to how data is saved. Files: `gym/index.js`. No new files.
- Checked at 360px in light and dark mode on a test copy (wiped afterwards): starter buttons, one tap → Sports /
  Yoga / Cardio workouts, Undo removes the entry and empty workout, More → search "back squat" → + weight → Save,
  it then shows as a Quick add button with last time's numbers, no sideways scrolling, no errors.
- Fixed while testing: after the first one-tap the other starter buttons vanished; a barbell exercise said "bodyweight".

**Known issues**
- One-tap saves minutes only (no km); use Quick add for distance.
- Quick add doesn't show the 🏆 record cheer yet (comes with GYM-14).
- The phone gets this at the next "release".

## GYM-14: Weight going up (27 Nov 2026)
**Built**
- Rep ranges: the routine editor has optional "Reps from" / "Reps to" boxes on each strength exercise (both or
  neither; "from" can't be bigger than "to"). Ready-made routines now come with ranges, picked by their suggested
  reps (5 → 5–8, 8 or 10 → 8–12, 12 → 12–15, 15 → 15–20, 20 → 20–25), shown in their details, e.g. "4 × 8 (8–12 reps)".
- ☀️ Today plan rows (strength) get a "+step" button: one tap adds one step and ticks the row (or updates it if
  already ticked). Step by equipment: barbell +2.5 kg, dumbbell +1 kg, gym machine +5 kg, others +2.5 kg.
  Rows with no kg get "+1 rep".
- "Ready to go up": if last time I did all the planned sets at the top of the range with a weight, the row shows the
  next weight at the bottom of the range ("4 × 8 · 42.5 kg", "↑ Ready to go up · was 40 kg"). Ticking saves it;
  "keep" goes back to last time's numbers.
- The 🏆 "New record!" cheer now also shows from Today: tick, Tick all, +step, changing a ticked row, and Quick add.
- "📈 up 5 kg this month" under a row: my latest weight vs the lightest in the last 30 days (worked out on screen).
- Saved data: routine items can have `repsMin` / `repsMax` (new, optional; no migration). The Sheet shows them as
  "Reps from" / "Reps to" inside "Routine items". Files: `gym/index.js`, `gym/library.js`, `core/sync.js`.
- Checked at 360px in light and dark mode on a test copy (wiped afterwards): Push day from My week gets ranges,
  Ready to go up from 4 × 12 @ 40 kg, keep, tick → 4 × 8 @ 42.5 kg, +1 kg on a dumbbell row ticks it with the
  record cheer, monthly note, range errors in the editor, no sideways scrolling, no errors.

**Known issues**
- Routines saved from ready-made ones before GYM-14 have no ranges: add them in the routine editor.
- "keep" lasts until I leave the Gym screen; the suggestion comes back next time until I tick.
- Never-done weight exercises (no kg yet) show "+1 rep" until a weight is entered.
- The phone gets this at the next "release".

## GYM-15: 💪 My workouts, Log and Routines tabs removed (27 Nov 2026)
**Built**
- 🏋️ Gym log tabs are now ☀️ Today, 💪 My workouts, 📊 Insights. The 📋 Log tab (add a workout, past workouts list,
  workout types, exercise library card, "Start a routine") and the 📝 Routines tab are gone.
- 💪 My workouts: "New workout" and tap a workout to edit it: name, type, and its exercises. Each exercise is any name
  I type (🔍 Ideas lists built-in names if I want them), as 🏋️ Weights (sets, reps, kg, optional reps from / to) or
  ⏱️ Time (minutes, km). Add, rename, remove (🗑️), move ↑ ↓. A name I've used before keeps its kind and its
  "last time" numbers. Delete workout has Undo. Each workout has "☀️ Today".
- ✨ Ready-made ideas (the 6 starters) are an optional card under My workouts: view, "Save to my workouts", "☀️ Do today".
- ☀️ Today: shows the workout I chose for today, else My week's plan for today. "Choose today's workout" /
  "Change today's workout" lists my workouts and "😌 Nothing today". With no workouts yet: "Make your first workout".
- "Save as routine" inside a workout is now "💪 Save to my workouts". Wording says "workout" instead of "routine".
- Nothing deleted: past workouts still count for Insights, streak, records and "last time"; ✏️ on "Also done today"
  still opens a workout.
- Saved data: my workouts are the same saved routines (no change). New gym setting `todayPick` ({ date, routineId },
  '' = nothing today); settings aren't synced to Sheets. No migration. Files: `gym/index.js`, SPEC.md.
- Checked at 360px in light and dark mode on a test copy (wiped afterwards): first-workout start, new workout with my
  own name + an idea (kind locked to Time), errors for no exercises / doubles / a name that's already the other kind,
  ☀️ Today → checklist, change to Nothing today, rename + reorder + save, delete + Undo, ready-made "Do today",
  no sideways scrolling, no errors.
- Fixed while testing: exercise boxes were squashed by the ↑ ↓ 🗑️ buttons beside them (moved underneath).

**Known issues**
- No way any more to log a workout on a past date, add new workout types, or rename / remove exercises in a library
  (the Log tab held these). Ask if any should come back.
- Renaming an exercise inside a workout links that row to the new name; past entries keep the old name.
- The phone gets this at the next "release".

## Plan change (27 Nov 2026): 🔄 Refills replaced by ⏳ Find Out
- SPEC.md: Refills (REF-1…7) is removed by FO-0; new module ⏳ Find Out (first planned as "Reality Check") with
  units FO-0 to FO-10: life in weeks, your time = your money, screen time reality.

## FO-0: 🔄 Refills removed safely (27 Nov 2026)
**Built**
- 📦 Refills archive: Settings → 💾 Backup shows "📦 Download Refills archive" while there is Refills data on the phone.
  It saves one Excel file to the phone's Downloads (tabs "Refill items" and "Refills": item, unit, category, date,
  quantity, price per unit, total, vendor, payment, note). It is made on the phone, so it holds the real data.
- Expenses made by Refills are now normal 💸 Money expenses: storage migration version 8 takes off only the link
  (`source: 'refill'`, `refillId`); date, amount, category, payment and note stay. They can be edited and deleted in
  Money like any other expense, and the change is sent to the Sheet. Restoring an older backup does the same.
- Refills changes still waiting to be sent to Google are dropped. "🔄 Refill …" tasks in ✅ Tasks stay as normal tasks.
- Google Apps Script (`Code.gs`): "Refills" is no longer a tab it writes to; in each yearly file the old "Refills" tab
  is renamed "Refills (archived)" (never deleted) the next time anything syncs. `archiveRefillsNow` can be run from the
  editor to do it at once. **Paste the new Code.gs into Google once.**
- Taken out: Refills screen (`refills/index.js`), the shared maths (`core/refills.js`), Home tile, Today card and Quick add
  entry, Customise menu / More, buddy line, Excel export sheet, sync, the 🔄 tag and "Edit in Refills" in Money, the
  "Refills per day" line in Money → 📈 Daily spend (the chart stays), the teal colour, the cache list (version 29).
  A saved menu that had Refills on the bar fills the gap with the next module.
- The two Refills drawers stay on the phone untouched and are still in full backups, but are not shown, synced or put
  in the Excel export.
- Checked at 360px on a test copy with fake data (version 7 → 8): expenses lost the link and were queued, Refills
  outbox entry dropped, Refills data kept, archive button made the Excel file, Money shows the expenses as normal ones
  with 🗑️, Daily spend, Home and Excel export have no Refills, "#/refills" goes Home, no errors.

**Known issues**
- The old notes still start with "🔄 Refill: …" (kept as they were, so you know where they came from).
- The phone gets this at the next "release". Make the archive on the phone after that release (the button stays).

## FO-1: ⏳ Find Out screen, data and settings (27 Nov 2026)
**Built**
- New ⏳ Find Out section ("#/findout") in soft teal, in the Customise menu, More panel, Home tiles and Quick add,
  with a buddy line. Tabs: 🗓️ Life, 💰 Time = ₹, 📱 Screen, ⚙️ Settings (the first three are filled by FO-2 … FO-9).
- ⚙️ Settings: date of birth, age I expect to live to, optional hours a day for sleep, getting ready, travel, chores,
  cooking & eating and work (sleep pre-filled from the 😴 Sleep log's 30-day average; a button fills work from the
  work hours); monthly salary, working days a week, holidays + leave a year, working hours a day; "Hide the life
  countdown"; weekly screen time reminder and its day. Friendly checks (hours over 24, an age already behind you,
  no working days left).
- Saved data: storage migration version 9 adds three drawers: `findoutProfile` (one record), `findoutExpenses`,
  `findoutScreen`. Choices are in "findout" settings (not synced). Existing data untouched.
- Google Sheet tabs "Find Out - Profile", "Find Out - Expenses", "Find Out - Screen time" (hours and apps get their
  own columns) and the same 3 Excel sheets. **Paste the new Code.gs into Google once** (until then sync shows a problem).
- New shared maths file `core/findout.js` (used by Find Out, Home and the app start). Cache version 30.
- Checked at 360px on a test copy with fake numbers: save both forms, Sheet/Excel rows, outbox, menu entry, no errors.

**Known issues**
- Your salary and birth date are saved on the phone, in backups and in your own Google Sheet (never in the app code).
- The phone gets this at the next "release".

## FO-2 and FO-3: 🗓️ Life in weeks and where your days go (27 Nov 2026)
**Built**
- FO-2: 🗓️ Life tab: "2,249 weeks ahead of you ✨", weeks already lived, years ahead in friendly words, and a dot
  grid (one row per year, 52 dots each): filled = lived, a ringed dot = this week, faint = ahead. Drawn as one
  picture so it stays quick; redrawn when light/dark or the theme changes. With "Hide the life countdown" on, the
  numbers and grid are hidden.
- FO-3: "Where your days go": each activity's hours a day, % of the day, a small bar, and how many of your weeks ahead
  it takes; "✨ Truly free: X h a day (Y%)" and truly free weeks ahead. Sleep uses the 😴 Sleep log average when not
  typed in (marked "from your 😴 Sleep log"). Over 24 h shows a gentle note.
- Nothing new is saved: all worked out on screen. File: `findout/index.js`.
- Checked at 360px in dark mode on a test copy with fake numbers (born 1 Jan 1990, 80 years): 1,925 weeks lived,
  2,249 ahead, 43.1 years, activity weeks and truly free weeks match by hand; hide setting; no sideways scrolling, no errors.

**Known issues**
- The grid uses 52 dots a year, so the dot count can differ from "weeks lived" by a few (a year is 52.18 weeks).

## FO-4, FO-5 and FO-6: 💰 Your time = your money (27 Nov 2026)
**Built**
- FO-4: "Your hourly salary": e.g. "₹300 an hour", with both steps in words: "Working days a year: 5 days × 52 weeks −
  10 holidays & leave = 250 days" and "₹50,000 × 12 months ÷ (250 days × 8 hours) = ₹300 an hour". Without a salary
  it shows a button to ⚙️ Settings.
- FO-5: Recurring expenses: add, edit (tap), delete (Undo): name, amount, how often (monthly / every 3 months / yearly /
  custom every N days, weeks or months), Money category. Each row shows cost per month, per day, per hour of life and
  "⏱️ 1 h 40 min of work a month". "All together": totals, "Your fixed costs take 0.8 working days every month" and
  "4% of your salary".
- FO-6: "Add to 💸 Money on its due date" (Yes / No per expense) with a due date and Paid by. When the app opens (and
  after saving), each due date that has arrived becomes one normal Money expense (note "⏳ <name>"). Old dates are never
  back-filled. `postedUntil` remembers the last date added, so an expense deleted or changed in Money is never made
  again, and a second check stops doubles. The row shows "💸 Into Money · next 27 Dec 2026".
- Saved data: expenses made this way get two optional fields `source: 'findout'` and `findoutExpenseId` (kept out of the
  Sheet; the note shows where they came from). Old expenses don't change. Files: `findout/index.js`, `core/findout.js`,
  `core/sync.js`, `index.html`.
- Checked at 360px on a test copy with fake numbers: hourly salary and formula, 3 expenses (monthly, yearly, every
  10 days) with numbers matching by hand, today's due one added once, running again adds nothing, a deleted one isn't
  re-added, a rent switched on a year late adds no old months, later months arrive on their dates. No errors.

**Known issues**
- Money expenses are only added when the app is opened (a web app can't run in the background).
- Deleting a recurring expense keeps the expenses it already put in Money.

## FO-7, FO-8 and FO-9: 📱 Screen time reality (27 Nov 2026)
**Built**
- FO-7: "Update my screen time": date, total hours a day and up to 5 top apps (name, hours a day, kind: 🌱 Productive /
  🌀 Doomscrolling / 🔀 Mixed). A new update starts filled with the last one's apps. Saving on a day that already has an
  update replaces it (one per date). "How do I find these numbers?" with steps for Android (Digital Wellbeing) and
  iPhone (Screen Time). Past updates, newest first: tap to edit, 🗑️ with Undo. The weekly reminder (⚙️ Settings, chosen
  day) shows a phone notification or an in-app banner when the app opens if there's been no update for 7 days, once a week.
- FO-8: "If I keep going like this": hours a day, % of waking hours (24 − sleep), split by kind with bars; hours and
  years over the next 5 years, 10 years and all the years ahead (from 🗓️ Life; hidden when the countdown is hidden).
  Up to 3 encouraging insights (e.g. "Cutting doomscrolling by 30 min a day gives you back 7.6 days a year",
  "down 1 h a day since 20 Nov 🎉").
- FO-9: 🥧 "My average day" doughnut chart (sleep, work and the other activities, productive screen, doomscrolling,
  mixed & other screen, truly free) and a 📉 doomscrolling trend line (from 2 updates). New `doughnutChart()` in
  `core/charts.js` using the app's own pastel colours (nothing new loaded).
- Files: `findout/index.js`, `core/findout.js`, `core/charts.js`.
- Checked at 360px in dark mode on a test copy with fake updates (6 h then 5 h a day): projections match by hand,
  insights, both charts in the right colours, Sheet row with App 1–5 columns, reminder rules (due, too soon, once a
  week, off), no sideways scrolling, no errors.
- Fixed while testing: charts were drawn before their card was on screen and came out black.

**Known issues**
- Screen time usually overlaps work or travel, so the average day can add up to more than 24 h; it then says so.
- The reminder can't fire while the app is fully closed (same as Tasks reminders).

## FO-10: ⏳ Find Out on Home (27 Nov 2026)
**Built**
- 📅 Today card: "2,249 weeks ahead of you ✨" with "✨ 3 h truly free a day" (or the fixed-costs / screen time line).
  With the countdown hidden: truly free time and "Fixed costs: 0.8 work days a month". Before anything is filled in:
  "Find out where your time goes · Tap to add your numbers ⏳". When the weekly screen time update is due, the card says
  "📱 Time to update your screen time".
- Home tile number: weeks ahead, or screen hours a day, or work days of fixed costs. Quick add: "Add Find Out numbers".
- File: `core/home.js` (uses `core/findout.js`; nothing new saved).
- Checked at 360px in light and dark mode on a test copy (wiped afterwards): card, tile, hidden countdown, Quick add,
  no sideways scrolling, no errors.

**Known issues**
- The phone gets FO-0 … FO-10 at the next "release". After it: paste the new Code.gs into Google once, then open
  Settings → 💾 Backup → "📦 Download Refills archive" on the phone and keep the file safe.

## PRIV-1: 🔒 Privacy: Google Sheet switch per section (1 Dec 2026)
**Built**
- Settings → 🔒 Privacy (below ☁️ Google Sync): one row per section (Water, Sleep, Weight, Food, Money, Tasks, Reading,
  Medical log, Gym log, Find Out) with a "☁️ On / 🚫 Off" switch for sending it to the Google Sheet. All start ON, so
  nothing changes until I switch one off. Skincare and Period tracker join the list when they're built (Period OFF).
- OFF: nothing of that section is sent; anything of it still waiting is dropped and never counts as "waiting". Medical
  log OFF also stops its photo/PDF uploads to Drive. Rows already in the Sheet stay (the card says so).
- ON again: "Upload your X entries from … now?" with Upload / Not now (only when Google Sync is connected).
- "Sync everything now" and "Change account" skip sections that are OFF.
- Saved data: new settings row `privacy` with `sheetOff` (list of section names). Settings are never synced. No entries
  changed. Files: `core/sync.js` (section list, skipping), `core/storage.js` (`dropQueued`, `queueEverything` for some
  drawers), `core/settings.js` (the card). No new files.
- Checked at 360px in light and dark mode on a blank test copy with fake entries and a pretend Google (wiped afterwards):
  OFF section never sent, other sections still sent, Sync everything skips it, Upload sends all 4 of its entries once,
  no sideways scrolling, 44px buttons, no errors.

**Known issues**
- Entries deleted while a section is OFF stay in the Sheet after switching it back ON (the app can't know about them).
  Delete those rows (or the tab) in Google Sheets if needed.
- The Excel export doesn't follow these switches yet (that's PRIV-2).

## PRIV-2: 📊 Privacy: Excel export switch per section, skin photos kept out (1 Dec 2026)
**Built**
- Settings → 🔒 Privacy: each section row now has two switches, "☁️ On/Off" (Google Sheet, from PRIV-1) and
  "📊 On/Off" (Excel export). All start ON, so the Excel file is the same as before until I switch one off.
  Period tracker will start OFF when it's built. The ☁️ switch now says "☁️ Off" instead of "🚫 Off" so the two
  switches are easy to tell apart.
- 💾 Backup → "📊 Export to Excel" leaves out sections that are OFF (no tab for them) and says which were left out.
  If every section is OFF it says so instead of making an empty file.
- The full JSON backup still has every section's entries.
- 📸 Skin photos (ready for Skincare): a photo saved as a skin photo is never in the JSON backup. Excel never has
  photos, and skin photos are never sent to Google. Restoring a backup keeps the skin photos already on the phone.
- Saved data: the `privacy` settings row gets `excelOff` (list of section names) next to `sheetOff`; saved files can
  carry `skinPhoto: true`. No entries changed, no migration needed. Files: `core/sync.js`, `core/backup.js`,
  `core/settings.js`, `core/storage.js`. No new files.
- Checked at 360px in light and dark mode on a blank test copy with fake entries (wiped afterwards): OFF sections
  missing from Excel, ON sections still there, backup keeps every section, a test skin photo left out of the backup
  and kept after a restore, switches 44px, no sideways scrolling, no errors.

**Known issues**
- Skin photos exist only on the phone. If the phone is lost, they're gone (by design: no copy anywhere else).

## SKN-1: 🧴 Skincare screen and Products (1 Dec 2026)
**Built**
- New 🧴 Skincare section with its own soft latte/cream colour (light, dark and Serious themes) and four tabs:
  ☀️ Today, 🧴 Products, 📊 Insights, 📸 Photos. Today, Insights and Photos show a friendly "coming soon" note for now
  (SKN-2/3, SKN-6, SKN-7).
- In the Customise menu / More list, on Home as a tile ("2 products in use"), in Quick add, and in
  Settings → 🔒 Privacy (☁️ and 📊 both start ON). The buddy says "… is glowing with you 🧴".
- 🧴 Products: add a product (name, step, AM / PM / Both, every day or only some days, opened date and months it
  keeps, note; the last three optional). Morning and evening lists in routine order (cleanser → toner → serum →
  moisturiser → sunscreen → mask → other); a "Both" product shows in both. Tap a product to edit it, "✓ Mark as
  finished" (kept in a folded "Finished products" list, "🧴 Use it again" brings it back) or delete it. Delete and
  finish both have Undo.
- Google Sheet: new "Skincare" tab (Type = Product / Routine / Skin check) with readable words (Step, When, Days,
  Opened on, Keeps (months after opening), In use). The tab is made only when the first Skincare row arrives.
  Excel export: "Skincare" sheet in the latte colour. Restore preview lists Skincare products, routines and checks.
- Saved data: storage upgrade (version 10) adds four new drawers: `skinProducts`, `skinRoutines`, `skinChecks` and
  `skinPhotos`. Existing data is not touched (checked by upgrading a test copy made with the old version).
  `skinPhotos` is kept out of syncing, Excel and backups on purpose. New product fields as in SPEC; `startedDate`
  stays empty until SKN-2 fills it on the first routine.
- Files: new `skincare/index.js`; changed `core/ui.js`, `core/styles.css`, `core/storage.js`, `core/sync.js`,
  `core/home.js`, `core/buddy.js`, `core/backup.js`, `core/xlsx.js`, `google-apps-script/Code.gs`, `sw.js`
  (CACHE_VERSION 32), `.gitignore` (allows the `skincare/` folder).
- Checked at 360px in light and dark mode on a blank test copy with fake products (wiped afterwards): add / edit /
  finish / use again / delete with Undo, form checks, Sheet and Excel rows, Home tile, Privacy row, 44px buttons,
  no sideways scrolling, no errors.

**Known issues**
- Paste the new Code.gs into Google once after the next "release", or Skincare rows can't be sent to the Sheet.
- No Home Today card for Skincare yet (comes with the AM / PM buttons in SKN-2).

## SKN-2: ☀️ One-tap AM / PM skincare routine (1 Dec 2026)
**Built**
- 🧴 Skincare → ☀️ Today now shows a ☀️ Morning and a 🌙 Evening card with today's products in routine order
  (products in use, set for that time of day and for today's weekday). One tap on "☀️ AM done" / "🌙 PM done" ticks
  them all, with Undo. Afterwards, tapping a product unticks it (⏭️ skipped) or ticks it back, each with Undo.
  "Nothing scheduled 🌿" when a time of day has no products today; a "Go to Products" button when there are none.
- A product added after a routine is done waits until tomorrow (it isn't added to today's done routine).
- Home: new 🧴 Skincare Today card ("1 of 2 routines done", "☀️ 2 products · 🌙 2 products") with the two 1-tap
  buttons, which turn into "✓ AM done" / "✓ PM done" (tapping those opens Skincare). Undo works on Home too.
- Saved data: one `skinRoutines` record per day and time of day (products done + skipped), as planned in SPEC; no
  change to how data is structured. A product's `startedDate` is filled the first time it is ticked in a routine
  (Undo clears it again).
- Google Sheet "Skincare" tab and Excel: Routine rows with "Morning / evening", "Products done" and
  "Products skipped" as product names (set up in SKN-1).
- Files: new `core/skincare.js` (routine rules shared by Skincare and Home); changed `skincare/index.js`,
  `core/home.js`, `core/styles.css`, `sw.js` (CACHE_VERSION 33, new file in the list).
- Checked at 360px in light and dark mode on a blank test copy with fake products (wiped afterwards): weekday-only
  product hidden on other days, AM done, untick / tick back, Undo on both screens, product added later not shown,
  Sheet rows, 44px buttons, no sideways scrolling, no errors.

**Known issues**
- The Home Skincare card is a little taller than the other Today cards because of its two buttons.
- Paste the new Code.gs into Google once after the next "release" (from SKN-1), or Skincare rows can't be sent.

## SKN-3: 🪞 Skin check (1 Dec 2026)
**Built**
- 🧴 Skincare → ☀️ Today has a new "How's your skin today?" card: four faces 😣 😐 🙂 😍 (Bad / Okay / Good / Great).
  One tap saves today's rating, with Undo. Tapping another face changes it (still one check per day).
- After rating: optional tags (Acne, Dry, Oily, Redness, Glowing; one tap each, saved straight away) and an optional
  note with "Save note" (up to 500 letters). A half-typed note is kept when you tap a tag.
- "Past skin checks" card: a folded list of earlier days, newest first ("Monday, 30 Nov 2026 · 🙂 Good · 🏜️ Dry").
  Tap one to change its face, tags or note (Save has Undo), or delete it (🗑️ or "Delete skin check", with Undo).
- Home: the Skincare Today card now has a row of the four faces under the AM / PM buttons. One tap saves today's
  rating (Undo); the chosen face is filled. Tags and note stay in the Skincare screen.
- Google Sheet "Skincare" tab and Excel: Skin check rows with "Rating" as words ("🙂 Good") and "Tags" ("Acne, Dry").
- Saved data: uses the `skinChecks` drawer made in SKN-1 (date, rating 1–4, tags, note), as planned in SPEC; no change
  to how data is structured.
- Files: changed `core/skincare.js`, `skincare/index.js`, `core/home.js`, `core/sync.js`, `core/styles.css`, `sw.js`
  (CACHE_VERSION 34).
- Checked at 360px in light and dark mode on a blank test copy with fake data (wiped afterwards): rate, change, Undo,
  tags, note (and the 500-letter limit), editing / deleting past checks with Undo, Home faces with Undo, Sheet rows,
  44px buttons, no sideways scrolling, no errors.

**Known issues**
- The Home Skincare card is now a bit taller again (AM / PM buttons plus the face row).
- A day you missed can't be added later (not in SPEC); past checks can only be changed or deleted.
- Paste the new Code.gs into Google once after the next "release" (from SKN-1), or Skincare rows can't be sent.

## SKN-4: 🔥 Routine streak, ⏳ expiry alerts and 🛒 Running low (1 Dec 2026)
**Built**
- 🧴 Skincare → ☀️ Today: new "🔥 Routine streak" card ("🔥 4-day streak", "90% of routines done in the last 30 days
  (9 of 10)"). Streak = days in a row with every due routine done; a day with nothing scheduled doesn't break it, and an
  unfinished today doesn't either (it counts once both are done). Before the first routine it says how to start one.
- How past days are counted (the app doesn't remember what was due on a past day): a saved routine always counts as
  done (skipped products included); a routine counts as due when today's products in use (only those already added by
  that day) were scheduled for it; days before the very first routine aren't counted; today's routines not done yet
  don't lower the %.
- ⏳ Expiry (opened date + months it keeps): from 14 days before expiry and after it. Shown as an "⏳ Expiry" card at
  the top of ☀️ Today ("Expires in 9 days (10 Dec 2026)", "Expires today", "Expired on 1 Jun 2026 · time for a new
  one"), as a coloured line on the product in 🧴 Products, and as one short line on the Home Skincare card
  ("⚠️ 1 product expired · 2 expiring soon", tap opens Skincare). Products without those details, or finished, never
  get an alert.
- 🛒 on every product in use (🧴 Products): one tap adds the ✅ Task "🧴 Buy <name>" (no date, normal priority, Undo).
  If that task is still open it says "already on your tasks list ✅" with "Open tasks" instead of adding a second one.
  Once the task is ticked done, 🛒 can add a new one.
- Saved data: nothing new and no changes; all worked out from saved products, routines and tasks.
- Files: changed `core/skincare.js`, `core/dates.js` (new `addMonths` helper), `skincare/index.js`, `core/home.js`,
  `core/styles.css`, `sw.js` (CACHE_VERSION 35).
- Checked at 360px in light and dark mode on a blank test copy with fake products and routines (wiped afterwards):
  streak 4 → 5 after AM + PM, back to 4 with Undo, % (90% → 91%), expiry texts and colours, Home line, 🛒 adds one task
  only ("No date" in Tasks), 44px buttons, no sideways scrolling, no errors.

**Known issues**
- Finished products drop out of past days' counting too (the app doesn't keep a history of what was in use when).
- The Home Skincare card gets one more line when a product is expiring.
- Paste the new Code.gs into Google once after the next "release" (from SKN-1), or Skincare rows can't be sent.

## SKN-5: 🔬 New-product watch (1 Dec 2026)
**Built**
- 🧴 Skincare → ☀️ Today: new "🔬 New product watch" card under 🔥 Routine streak. One row per product in use that
  was started 14 to 28 days ago: product name, "Since starting: 🙂 3.4 vs 😐 2.6 before", then "📈 Your skin seems
  better" / "➖ About the same" / "📉 Your skin seems worse" (a difference under 0.3 counts as about the same), the start
  date and how many ratings each side has.
- "Since starting" = skin ratings from the start date to today; "before" = the 28 days before the start date. A row
  only shows with at least 5 ratings on each side; with no rows the card is hidden. The face is the level reached
  (2.6 → 😐, 3.4 → 🙂).
- Start date = the day the product was first ticked in a routine (already saved since SKN-2).
- The card updates straight away when today's rating is changed, or a past check is edited or deleted.
- Saved data: nothing new and no changes.
- Files: changed `core/skincare.js`, `skincare/index.js`, `sw.js` (CACHE_VERSION 36).
- Checked at 360px in light and dark mode on a blank test copy with fake products and ratings (wiped afterwards):
  better / same / worse wording, a product started 6 days ago hidden, shown on day 28 and gone on day 29, live update
  after rating today, no sideways scrolling, no errors.

**Known issues**
- Products already in use when ratings began get that day as their start date, so they never show here (no "before"
  ratings). The watch works for products started after a few weeks of skin checks.
- Not on the Home card (not asked for in the spec).

## PER-1: 🌸 Period tracker screen and one-tap "Period started / ended" (1 Dec 2026)
**Built**
- New 🌸 Period tracker section with its own soft mauve colour (light, dark and Serious themes) and four tabs:
  ☀️ Today, 🗓️ Calendar, 📊 Cycles, ⚙️ Settings. Calendar, Cycles and Settings show a friendly "coming soon" note
  for now (PER-4, PER-3, PER-5).
- ☀️ Today: one tap "🌸 Period started" (Undo). During a period it shows "🌸 Day 3 of your period · Started …" and a
  one-tap "Period ended" (Undo). If a period ended today it says so (no second "started" the same day).
- The estimate note from SPEC is always shown on ☀️ Today ("Predictions are estimates. Don't rely on them for
  contraception…").
- Your periods: list, newest first ("3 Nov 2026 → 7 Nov 2026 · 5 days", "1 Dec 2026 → still going · Day 1 so far").
  Tap one to change its dates or delete it; 🗑️ deletes with Undo. "Add a past period" (start, and end or empty if
  still going). Checks: no future dates, end not before start, no overlaps, only one period still going, and only
  the latest period can be left without an end.
- Home: 🌸 tile ("Day 1 of period" / "Last: 3 Nov 2026") and a Today card with the same one-tap
  "🌸 Period started" / "Period ended" (Undo). Also in the Customise menu / More list, Quick add ("Add period") and
  the buddy ("… is here for you 🌸").
- Privacy: new "Period tracker" row in Settings → 🔒 Privacy with ☁️ and 📊 both **OFF** to start. When ☁️ is
  turned ON, entries go to a new "Cycle" Sheet tab (Type = Period; Day log from PER-2), made only when its first row
  arrives. When 📊 is ON, the Excel file gets a "Cycle" sheet in the mauve colour. Backup and restore include it.
- Saved data: storage upgrade (version 11) adds two drawers, `periods` (`startDate`, `endDate`, '' while still
  going) and `periodDays` (empty until PER-2). Existing data is not touched (checked by upgrading a test copy made
  with the old version). The same upgrade adds "period" to the saved privacy OFF lists (if any were saved), and
  restoring a backup made before this version does the same, so the Period tracker always starts OFF. No new
  settings fields.
- Files: new `core/cycle.js` (period rules shared by the screen and Home; PER-3 adds the calculations here) and
  `period/index.js`; changed `core/storage.js`, `core/sync.js`, `core/ui.js`, `core/home.js`, `core/buddy.js`,
  `core/backup.js`, `core/xlsx.js`, `core/styles.css`, `google-apps-script/Code.gs`, `sw.js` (CACHE_VERSION 37),
  `.gitignore` (allows the `period/` folder).
- Checked at 360px in light and dark mode on a blank test copy with fake dates (wiped afterwards): start / end on
  Home and on the screen with Undo, every form check, change and delete with Undo, privacy OFF by default (also
  after upgrading and after restoring an older backup), no Cycle sheet in Excel while OFF and the right rows when
  ON, 44px buttons, no sideways scrolling, no errors.

**Known issues**
- Paste the new Code.gs into Google once after the next "release" (only matters if you ever turn ☁️ ON for the
  Period tracker).
- A period left "still going" by mistake keeps counting days until you tap "Period ended" or edit its dates.
- Not yet locked by PIN or hidden by discreet mode (PRIV-3 / PRIV-4).

## PER-2: 🌸 Day log: flow, symptoms, mood and note (1 Dec 2026)
**Built**
- ☀️ Today has a new "How are you?" card with a **Day** picker (today to start; any past day can be picked, future
  days go back to today). For the picked day:
  - **Flow** (only on period days): 💧 Light · 💧💧 Medium · 💧💧💧 Heavy. One tap saves (Undo); tapping the
    picked one again clears it. On other days it says "Flow can be logged on period days."
  - **Symptoms** chips: Cramps, Bloating, Headache, Back pain, Acne, Cravings, Tiredness. Each tap turns one on/off
    and saves.
  - **Mood**: 😊 😐 😢 😠, one tap (Undo); tap again to clear.
  - **Note** (optional, up to 500 letters) with "Save note".
  - A short line shows what's saved, e.g. "Today: 💧💧 Medium · 😢 · Cramps · 📝 note".
  - A day with everything cleared is removed, so empty days aren't kept.
- Home 🌸 card: on period days, the same one-tap flow row under "Period ended" (Undo).
- Sheet / Excel (only when their switches are ON, both still OFF by default): "Day log" rows in the "Cycle" tab with
  Date, Flow, Mood, Note and Symptoms in words (e.g. "Heavy", "😢 Sad", "Cramps, Back pain").
- Saved data: uses the `periodDays` drawer made in PER-1 (`date`, `flow`, `symptoms`, `mood` as the emoji, `note`),
  one per date. No storage upgrade, no new settings.
- Files: changed `core/cycle.js` (day log rules), `period/index.js`, `core/home.js`, `core/sync.js`,
  `core/styles.css`, `sw.js` (CACHE_VERSION 38). No new files.
- Checked at 360px in light and dark mode on a blank test copy with fake data (wiped afterwards): flow / symptom /
  mood / note on today and a past day, future date blocked, clearing removes the day, Undo, Home flow row, Excel
  rows correct and left out while 📊 is OFF, 44px buttons, no sideways scrolling, no errors.

**Known issues**
- Changing or deleting a period doesn't remove flow already saved on those days (it stays in the day log).
- There's no list of past logged days yet; pick the day to see or change it (the PER-4 calendar will show them).

## PER-3: 📊 Cycles tab and predictions (1 Dec 2026)
**Built**
- `core/cycle.js` now works out (so Skincare can use it later in SKN-6):
  - **Average cycle and period length** from the last 6 complete cycles / ended periods. Until there are 2, it
    uses 28 / 5 days, marked "not enough data yet".
  - **Next period** = last start + average cycle, and the **fertile window** (19 to 13 days before it), for the
    next cycle only.
  - **Cycle day and phase** for any date: 🌸 Period, 🌱 Follicular, 🥚 Ovulation (the estimated window), 🌙 Luteal.
  - **Irregular flag**: cycles differ by more than 7 days, any cycle under 21 or over 35 days, or a period over 7 days.
  - Late: when the expected day has passed, it says "3 days late" (and hides the fertile window).
  - Gaps: a cycle over 90 days (probably forgotten logging) is listed as "Gap?" but left out of the averages and the
    irregular check. If the last period started over 90 days ago, no prediction is shown.
- 📊 Cycles tab (was "Coming soon"): **This cycle** (cycle day and phase with a one-line explanation, next period
  date with "in ~X days" or "X days late", fertile window), **Your averages**, **A gentle note 💗** (only when
  irregular, saying why and suggesting a doctor), **Past cycles** (newest first, cycle and period length), and the
  estimate note.
- Home 🌸 card: new line "Cycle day 12 · Next in ~18 days" (or "3 days late"). Home tile shows "Next in ~18 days"
  instead of "Last: …" (still "Day 3 of period" during a period).
- Saved data: nothing new and no storage upgrade; it's all worked out from the saved periods.
- Files: changed `core/cycle.js`, `period/index.js`, `core/home.js`, `core/styles.css`, `sw.js` (CACHE_VERSION 39).
  No new files.
- Checked at 360px on a blank test copy with fake data (wiped afterwards): regular cycles, one ongoing period,
  irregular + gap, late, no periods, Home card and tile, no errors.

**Known issues**
- The ⚙️ Settings and 🗓️ Calendar tabs still say "Coming soon" (PER-5, PER-4).
- Phase is shown on the Cycles tab and Home only; the ☀️ Today tab doesn't show it (not asked for).

## PER-4: 🗓️ Calendar (1 Dec 2026)
**Built**
- 🗓️ Calendar tab (was "Coming soon"): a month grid (Monday to Sunday) with ◀ ▶ and a "This month" button. It goes
  back to the month of your first period and forward to next month (or further if the expected period runs on).
  - 🌸 **Period days** filled in mauve (a period still going is filled up to today).
  - **Logged days** (flow, symptoms, mood or note) get a small dot.
  - **Expected period**: dashed outline on the estimated days (predicted start, for your average period length).
  - 🥚 **Fertile window**: soft tint and 🥚, next cycle only. Estimates are hidden while the period is late (a line
    says so), like the Cycles tab.
  - Today has a ring. A small key explains the marks, and the estimate note is shown under the calendar.
- Tap a past day or today: opens ☀️ Today with that day already picked in "How are you?", ready to log.
  Tap a future day: a line says what's expected there ("Future days can't be logged yet").
- Saved data: nothing new and no storage upgrade.
- Files: changed `core/cycle.js` (what each calendar day shows), `period/index.js`, `core/styles.css`,
  `sw.js` (CACHE_VERSION 40). No new files.
- Checked at 360px in light and dark mode on a blank test copy with fake dates (wiped afterwards): period days,
  logged dots, expected period, fertile window, late, no periods, month limits, tap past day → Today with that day,
  tap future day, day cells 44px+ wide, no sideways scrolling, no errors.

**Known issues**
- 🩺 Medical log visits on the calendar moved to PER-5 (with the visit-type choice in ⚙️ Settings), as agreed.
- After tapping a day, the "How are you?" heading sits just under the top bar; the day picker is in view.

## PER-5: 🔔 Reminders, ⚙️ Settings and 🩺 visits on the calendar (1 Dec 2026)
**Built**
- ⚙️ Settings tab (was "Coming soon"), each change saves straight away:
  - 🌸 "Period expected in 2 days" reminder (Yes to start).
  - 💊 Daily pill reminder (No to start), its time (21:00 to start) and "Last ticked: …".
  - A line about phone notifications, with a "🔔 Turn on phone notifications" button while they're off. Turning a
    reminder on also asks for them.
  - 🩺 Which Medical log visit type shows on the calendar (None or any type). A type with "gyn" in its name is
    picked for you until you choose. If the Medical log was never opened, a line says to open it once.
- 🌸 "Period expected in ~2 days" (or tomorrow / today): checked when the app opens, every 30 seconds while open and
  when you come back to it. Once per cycle. Quiet with no periods, during a period, when late, or after a 90+ day gap.
  Phone notification if allowed, otherwise a banner; tap opens 📊 Cycles.
- 💊 Pill: from the chosen time, if today isn't ticked, a phone notification once a day (if allowed) and a banner
  in the app with a 1-tap "✓ Taken". The Home 🌸 card has "💊 Pill · ✓ Taken" all day while the reminder is on
  (then "💊 Pill taken today ✓"). Ticking shows a toast with Undo, closes the banner and updates the Home card.
- 🗓️ Calendar: days with a visit of the chosen type get 🩺 (plus a line in the key). Tapping one says what it is and
  shows "🩺 Open visit" (and "Log this day" for past days and today). "Open visit" opens that visit in 🩺 Medical
  log, ready to see or change (new link `#/medical/visit/<id>`).
- Saved data: no storage upgrade and no change to entries. New `period` settings row (never synced): the SPEC fields
  `expectReminder`, `pillReminder`, `pillTime`, `pillTaken`, `gynaeTypeId`, plus two small ones so reminders don't
  repeat: `expectNotifiedFor` (start date of the cycle already reminded about) and `pillNudged` (last day the pill
  notification went off).
- Files: changed `core/cycle.js`, `period/index.js`, `core/home.js`, `medical/index.js`, `index.html`,
  `sw.js` (CACHE_VERSION 41). No new files.
- Checked at 360px on a blank test copy with fake data (wiped afterwards): both banners on opening, no repeat of the
  expected reminder, "✓ Taken" on Home (card updates, banner closes, Undo), Settings tab values and auto-picked type,
  🩺 only for the chosen type (Nov and Dec), "Open visit" opens the visit, 44px buttons, no sideways scrolling, no errors.

**Known issues**
- Like Tasks, reminders can't arrive while the app is fully closed; they show as a banner when it's next opened.
- The phone notification for the pill has no "Taken" button of its own; tap it to open the app and tick on Home.
- After "Open visit", the top of the visit form can sit under the top bar; scroll up a little to see the date.
- Not yet hidden by discreet mode or the PIN lock (PRIV-3 / PRIV-4).

## PER-6: 🩺 Export for my doctor (1 Dec 2026)
**Built**
- 📊 Cycles tab has a new "Export for my doctor" card (just above the estimate note): **Dates** (Last 6 months to start,
  Last 12 months, All) and two buttons. Both work whatever the 📊 Excel switch says, because you start them yourself.
  Nothing is sent anywhere; the file only lands on your phone.
- **📊 Excel file** (`lifetracker-cycle-report-<date>.xlsx`, no name in it), in the mauve colour:
  - **Summary:** dates, made on, periods logged, cycles counted, average cycle and period, shortest and longest cycle,
    long gaps (only if any), irregular yes/no with the reasons, and the "Predictions are estimates…" note.
  - **Cycles:** one row per period, oldest first: start, end ("Still going"), period days, cycle days, note
    ("Gap? Not counted in averages", "Latest period").
  - **Daily log:** date, flow, symptoms, mood (e.g. "😢 Sad"), note.
- **🖨️ Printable page (PDF):** the same three parts as tables, with "◀ Back" and "🖨️ Print / Save as PDF" (opens the
  phone's Print screen). When printing, only the report shows, white with dark text even in dark mode; the top bar,
  menu, buddy and buttons are hidden. On a phone the tables slide sideways inside their card; only notes wrap.
  On an iPhone with the app on the Home Screen, a line says to open it in Safari if Print does nothing.
- Numbers: a period counts if it started in the chosen dates. Averages use **every** cycle in those dates (not just
  the last 6, as agreed), need 2 to show, and leave out gaps over 90 days. The irregular check is the same one the
  Cycles tab uses (now shared, so both always agree).
- Saved data: nothing new, no storage upgrade, no settings.
- Files: changed `core/cycle.js`, `period/index.js`, `core/styles.css`, `sw.js` (CACHE_VERSION 42). No new files.
- Checked at 360px in dark mode on a blank test copy with fake data (wiped afterwards): numbers for all three ranges
  (incl. a gap and an irregular year), Excel file with 3 correct sheets and toast, printable page, print look (white,
  bars hidden), Back keeps the chosen dates, Cycles tab unchanged, 44px buttons, no sideways scrolling, no errors.

**Known issues**
- The real Print screen couldn't be opened in the test browser; the print look was checked by switching on the print
  rules. Try "Save as PDF" once on your phone.
- Not yet hidden by the PIN lock (PRIV-3).

## Plan change (1 Dec 2026): 🎨 cozy 13-space redesign
- New plan written in SPEC.md → "REDESIGN" (units RD-1…12 and the -R units for every space), using
  `lifetracker_full_interactive_prototype.html` as the look-and-feel reference. Nothing built yet.
- Decided: look rebuilt in our own CSS, Nunito kept, prototype colours (CLAUDE.md updated), every existing
  feature kept and moved into the new layout, SKN-6 / SKN-7 / PRIV-3 / PRIV-4 after the redesign.
- No code or saved data changed.

## RD-1 to RD-11: 🎨 New look, new shell, Home, Me and Insights (1 Dec 2026)
**Built**
- **RD-1 New look:** cream canvas, white extra-round cards, warm soft shadows, prototype pastels for all 13 spaces
  (plus a strong colour per space for rings and the ➕ button), Cozy Night colours. New shared pieces in `core/ui.js`:
  sub-tab pills, pill toggles (instead of dropdowns), −/+ steppers, sliders, "Optional details ▾" drawers,
  slide-up sheets, progress rings, status pills, big metrics, a tappable bar chart (stacked bars, dashed goal line)
  and long-press.
- **RD-2 Shell:** 5-tab bottom bar (🏠 Home, 🧭 Spaces, ➕, 📊 Insights, 🍄 Me). Inside a space the title bar shows
  ← back and "[emoji] Name ▾" (tap to jump to any space). 💬 Dump and ☀️/🌙 are always in the title bar, with
  "Lifetracker 🔥 streak" on the main tabs. The ☰ More panel and the ⚙️ button are gone; "#/settings" opens 🍄 Me.
  ⚫ Philosophy is now a space (still the builder's note until PHIL-R1).
- **RD-3 Morphing ➕:** takes the space's colour and words (+ Drink, + Meal, + Spend…). On Home it opens a 2-tap
  "Quick log" sheet. Until a space gets its own quick composer, ➕ opens and focuses that space's add form.
- **RD-4 🧭 Spaces:** search box (understands words like "spend" or "pill"), Daily Core / Body & Care / Mind & Growth,
  live status pill on each tile (e.g. "500 ml / 3 L", "₹0 today", "1/2 routines").
- **RD-5 🍄 Me:** level and XP bar (10 XP per thing logged, 200 XP a level, worked out, not stored), 🔥 streak,
  🛡️ Grace Shields (start with 1; every 7 days in a row earns one, up to 3; a missed day is protected automatically,
  and 🪫 Low-Battery days always count), XP today, 🧾 Life Receipt, Cozy Night, humor vibe, bias toasts,
  🎙️ voice typing (off), then all the old settings. "Customise menu" is now "Order of spaces" (Home card order).
- **RD-6:** humor engine with 🎬 Sitcom Wit / 🌿 Soft & Calm lines that never repeat twice in a row (remembered even
  after closing the app), cheer toasts at the top, confetti, "+XP" floats, 🧠 bias toasts.
- **RD-7 Home:** ⚡ Peak / 🌿 Cozy / 🪫 Low Battery, greeting with XP bar, buddy with mood (sleeping, glowing, hyped,
  cozy, calm) and a tappable quote bubble, pulsing "💬 Text your day" bar, 7 story rings (Glow, Water, Food, Tasks,
  Gym, Sleep, Money) that open full-screen stories with 1-tap logging (tap the edges to move), the 😴 Bed/Awake card,
  🔮 Day Aura, filter chips and the Today cards. Hold (or right-click) a card for quick actions: +250/+500 ml,
  Electrolyte, ₹100 Tea, No-Spend, Same as yesterday, 20 min nap, Quick 30 min workout. Cozy shows only Daily Core.
  The old rings/mini-chart summary card and the module tiles left Home (🧭 Spaces replaces them).
- **RD-8 🪫 Low Battery:** a quiet sanctuary with a gentle line, Grace Shield for today, 4-7-8 breathing orb
  (4 rounds) and 3 tiny wins (a glass of water logs 250 ml).
- **RD-9:** 🔮 Day Aura canvas (a glowing colour for each space logged today, brighter with more logs) with a persona
  stamp, and the 🧾 Life Receipt (printer slot, sliding zig-zag paper, timestamped logs, XP, streak, stamp, barcode,
  📋 Copy / share story card).
- **RD-10 💬 Text your day:** sample sentences, a chat-style box, a simple offline reader that finds water, drinks,
  food, spending, income, gym/activities, skincare, reading pages, medicines/supplements, tasks, naps, "going to bed",
  weight and feelings; each shows as a pill you can switch off; logs all at once with an "Nx MULTI-SPACE COMBO" cheer,
  confetti and bonus XP (5 per space). 🎙️ Voice: a demo phrase unless voice typing is switched on in Me.
- **RD-11 📊 Insights:** Readiness / Synergy score (food, water, movement, sleep, 25 each), gap cards with 1-tap fixes
  (sweat deficit +500 ml, protein recovery, hydration pace, short night, late meals × sleep), 7-day stacked score
  chart, spaces logged this week, and the live links between spaces (Gym → Food switch, Gym → Water, Medical → Money,
  Skincare → Money & Reality, Weight → Food).

**Saved data (please read)**
- Storage upgrade to version 12: new **empty** drawers only — naps, incomes, savingsJars, frozenBuys, meds, medDoses,
  suppDoses, readingSessions, quotes, experiments, curiosity, thoughts. Nothing existing is changed or moved.
  On Google they go into the "Other" tab with a Type column, so your Sheet's tabs and columns stay the same.
- ⚫ Philosophy (thoughts) starts **OFF** for Google Sheets and Excel, like the Period tracker (switch it on in
  🍄 Me → 🔒 Privacy). An older backup restored later gets the same.
- New optional fields: water `drink` (water / electrolyte / tea / coffee; old entries count as water), expense `time`
  and `linkedSource` (for expenses made by Medical / Skincare), food log `fromDump`.
- New settings rows (never synced): `me` (shields, protected days, Low-Battery days, energy, tiny wins, bonus XP,
  no-spend days) and `humor` (vibe, bias toasts, voice typing, last joke used).
- Expenses from Home or the brain dump may create a missing category (Transport, Health & Gym…); if 💸 Money was never
  opened, its 8 starter categories are saved first, as Money itself would.

**Files:** new `core/spaces.js composer.js fx.js xp.js me.js synergy.js insights.js moneylink.js homefeed.js aura.js
braindump.js`, `philosophy/index.js`; changed `index.html core/ui.js styles.css storage.js sync.js settings.js
router.js home.js buddy.js backup.js .gitignore sw.js` (CACHE_VERSION 43).
Checked at 375px in light and dark on a blank test copy with fake data: welcome, all 5 tabs, switcher, Spaces search,
➕ colours, Insights, Me, a 5-space combo, receipt, stories, Low Battery, no errors.

**Known issues**
- Spaces still show their old screens inside the new shell until their -R units are built.
- 🎙️ voice typing depends on the phone; where it isn't available the mic adds a demo phrase.

## WTR-R1 + WTR-R2: 💧 Water redesign (1 Dec 2026)
**Built**
- Tabs 💧 Today | 📜 History | 🎯 Daily Goals (`#/water`, `#/water/history`, `#/water/goals`).
- Today: wave orb (%, ml), "A little behind / Good flow / Goal met" badge, ml left, next checkpoint hint, pace for
  the time of day, 25/50/75/100% checkpoints, 4 one-tap bottles (Quick Sip 150, Tall Glass 250, Desk Bottle 500,
  Gym Flask 750), drink type pills with hydration credit (💧 100%, ⚡ electrolyte 110%, 🍵 tea 90%, ☕ coffee 80%) and a
  custom pour slider, synergy nudge (e.g. "Sweat deficit +500 ml now"), today's pours with +1 and delete/Undo.
- History: daily average, goals met, best day; tappable 7/14/30-day chart with a dashed goal line; All / Water /
  Other filter; tap a day to see its pours with "Log today"; goal-day streak.
- Daily Goals: 2.0/2.5/3.0/3.5 L presets and a slider, boosts (🏋️ Gym +500 ml is automatic on workout days,
  ☀️ Hot weather +300, ☕ Coffee day +200), morning/afternoon/evening pacing, your own bottles (emoji, name, size,
  add/remove/reset).
- ➕ Drink: bottles, drink type, slider, "Pour" and "💾 Save as bottle".
- Each pour: a humor line, +10 XP; reaching the goal: confetti and the buddy cheer.
- Space screens now start with a smaller buddy line; inside a space the 💬 Dump button is just 💬 on phones.

**Saved data:** water entries get an optional `drink` (old ones count as plain water). Water settings get
`vessels` and `boosts`; `dailyGoalMl` is the base goal. The old `quickAmounts` setting stays saved but unused.
Files: `water/index.js` (rewritten), `core/buddy.js`, `core/styles.css`.

**Known issues**
- The goal shown elsewhere in older cards uses the base goal without boosts.

## FOOD-R1…R4: 🍱 Food redesign (1 Dec 2026)
**Built** (the food library, recipes, targets and nutrient maths from FOOD-1…12 are kept and reused)
- Tabs 🍽️ Today | 💊 Micros | 🍲 Recipes | 📊 History | 🎯 Goals (`#/food/<tab>`). The old cards are shared out over
  the tabs (Log from your library and Food log on Today; macros/vitamins tables and your extra nutrients on Micros;
  My recipes, Add a food and Food library on Recipes; Longer history on History; My daily targets on Goals).
- Today: calories ring, 🌟 Calorie Quality Score 0–100 (protein share 35, fibre per 1000 kcal 25, vitamin & mineral
  coverage 30, less sugar/saturated fat 10) with kind words, protein/carbs/fat/fibre bars, workout-day bonus line,
  synergy nudge (e.g. protein recovery), Quick log: meal and 0.5×/1×/1.5×/2× portion chips, 1-tap saved recipes,
  🔁 Same as yesterday, ➕ Meal.
- 🍳 Logging a saved recipe offers "Sweep ₹X to Savings Jar" (eating-out price is set in Goals, ₹150 to start); the
  money goes into the first home-cooking jar (made if needed).
- Micros: 10 vitamins/minerals with whole food (amber) vs supplement (purple) stacked bars, your own nutrients too,
  biggest 3 gaps with Indian food ideas, daily supplement checklist (Omega-3, Vitamin D3, Creatine, Whey to start) and
  "+ Add a supplement".
- Recipes: Recipe combiner — search your library, ±0.5× servings, live calories, macros, micros and quality, save
  (saved the same way as FOOD-5 recipes).
- History: 7-day chart switching 🔥 Calories / 🌟 Quality; tap a day to see its meals with "Log today".
- Goals: 1-tap 🔥 Lean Cut / ⚖️ Balanced / 💪 Muscle (from your latest weight), 🏋️ Auto-Sync with Gym log switch,
  eating-out price.
- ➕ Meal: 🍽️ Log (search foods and recipes, meal, portion, Same as yesterday), ➕ Add food (full food form including
  "＋ Add your own" micronutrient), 🍲 Recipe (the combiner).

**Saved data:** new food settings `supplements`, `gymSync`, `eatOutPaise`, `preset`; supplements ticked go in the new
`suppDoses` drawer. Food entries from "Text your day" have only a name (and kcal if typed). Files: new
`food/redesign.js`; `food/index.js` (tabs at the end, helpers exported), `core/styles.css`, `sw.js`.

## MON-R1…R6: 💸 Money redesign (1 Dec 2026)
**Built** (expenses, categories, month summary, charts, budgets, month Excel report, Split, Lent and Daily spend
are all kept)
- Tabs 💸 Today | 📜 History | 🧾 Budgets | 🏺 Savings | 🧰 Tools (also shown on the Split, IOU and Daily spend pages).
- Today: **Safe to Spend Today** (from your category budgets, or 80% of your salary if no budgets: what's left this
  month ÷ days left, minus today), savings rate, month left, spent today; 1-tap usual spends (☕ Chai ₹20, 🛺 Auto ₹100,
  🛒 Groceries ₹500, 🍛 Lunch ₹150); 🎉 Claim ₹0 No-Spend Day (+15 XP, confetti) with its streak; today's spends with
  ✨ Worth it / 🎯 Need / 😅 Impulse tags. The full add form and expense list stay below.
- History: 7-day chart (🎉 0 on claimed no-spend days), category and feeling filters, tap a day for its spends with
  "Log today", Worth-it / Need / Impulse bar for 30 days; This month and Charts cards below, 📈 Daily spend link.
- Budgets: category envelopes with spent-vs-limit bars and a limit slider; bills & subscriptions radar (next due,
  overdue / due today, 1-tap Pay logs it in Money); "+ Add subscription or bill" (Monthly, 28-day plan, Quarterly,
  Yearly, LPG ~90 days). These are saved as ⏳ Find Out recurring expenses, so they feed Reality and Find Out too.
- Savings: savings jars (Emergency Fund / Dream Trip / Gifts or your own, goal, +₹100/+₹500/+₹1,000, delete with Undo);
  🧊 Impulse Cool-Off Vault with a 48-hour countdown, "🎉 Resisted! Move to Jar" (+25 XP, confetti) or "Buy it" after
  48 hours.
- Tools → ⚡ Reality: Solo / Couple / Family / Flatmates with member and earner steppers; Consumption share (÷ members)
  or Earner burden (÷ earners); salary and work hours (shared with Find Out, kept on the phone); daily and hourly
  income vs expense; hourly wage; 🕰️ Daily Freedom Clock; time-price converter; breakdown of every bill (monthly,
  28-day, custom days like LPG, multi-month big buys), 🧴 skincare products (price ÷ lasts days) and the 30-day
  everyday average, each switchable 👥 Shared / 🧍 Mine, with cycle-day steppers for day-based bills.
- Tools → 🤝 Split and 🔄 IOU open the existing pages (Equal with people ticks, Exact ₹, %, Shares, fewest payments,
  Settle). IOU now has +50% paid, ✓ Settle all and 💬 Ping (copies a polite WhatsApp reminder).
- Tools → 📊 Export: This Month / Last 30 / Last 90 / All Time or From–To, choose Transactions, Budgets, Splitwise, IOU,
  Daily & Hourly Reality, live row counts and net, 📊 Excel (.xlsx), 🧾 CSV, 📋 Copy for Google Sheets. Paused when
  Money's Excel switch is off in 🔒 Privacy. The old month report card is kept below.
- ➕ Spend: 💸 Expense (amount + quick amounts, category, UPI/Card/Cash, feeling, optional note), 💰 Income,
  🧊 Freeze Buy.

**Saved data:** expenses may get `joy`; new drawers `incomes`, `savingsJars`, `frozenBuys` (from migration 12);
money settings `usual` and `reality`; `me.noSpendDays`. Files: new `money/redesign.js`; `money/index.js` (tabs),
`money/lent.js` (Ping etc.), `core/styles.css`, `sw.js`.

## SLP-R1 + SLP-R2: 😴 Sleep redesign (1 Dec 2026)
**Built** (bed/awake, cut-off, nights list with edit/delete and the longer history chart are kept)
- Tabs 🌙 Tonight | ⚡ Naps | 📊 History | 🎯 Goal & Rules (`#/sleep/<tab>`).
- Tonight: 🌙 Going to Bed opens from the bedtime window (9 pm to start), ☀️ I'm Awake from the wake-up window (5 am);
  outside them a calm 🔒 note says when it opens, with "Log / Override anyway". The Home sleep card uses the same windows.
  If a night was closed at the cut-off: amber "⏰ Auto-recorded at your … cut-off" banner with ✏️ Edit Wake-Up Time.
  📅 Log Date & Time: sleep date, bedtime, wake date (rolls to the next day by itself), wake time, live duration,
  rest quality 😫…😍 and optional factors (☕ Caffeine, 📱 Screen, ❄️ Cool room, 🍛 Late meal, 🏋️ Exercise, 😰 Stress).
- Naps: live timer (Start / Stop & Save, keeps running if you leave), ⚡ 20m / 🌿 30m / 🌙 45m / 🛌 90m presets ending
  now, custom length and start time, heads-up within 3 hours of bedtime, recent naps with delete/Undo.
- History: 🏦 Sleep Bank (week surplus or catch-up vs goal, average, goal nights) and a tappable 7-day stacked chart
  (night + naps, dashed goal line; tap a day for quality and factors).
- Goal & Rules: goal stepper (½ h), bedtime window, wake-up window, cut-off (or switch it off / on).
- ➕ Nap/Log: nap presets or 📅 Log a night.

**Saved data:** nights may get `quality` (1–5) and `tags`; naps go in the new `naps` drawer; sleep settings get
`bedWindow`, `awakeWindow`, `napStart`. The cut-off now starts at 10:30 for anyone who never set it (was 10:00).
Files: new `sleep/redesign.js`; `sleep/index.js`, `core/styles.css`, `sw.js`.

## MED-R1…R3: 🩺 Medical log redesign (1 Dec 2026)
**Built** (people & visit types, photos/PDFs with Drive upload, the year insights and highlights are kept)
- Tabs 📋 Visits | 📊 Insights | 💊 Pill Box (`#/medical`, `#/medical/insights`, `#/medical/pills`).
- Visit composer (➕ Add Visit, the ➕ button, 1-tap person tiles or 🔁 Follow-up): Who chips (+ Mom, Dad, Sister, Friend,
  ✨ Custom — new names are added to your people list), doctor with recent-doctor chips, 🩸 Blood test No / Yes with
  CBC / Lipid / Thyroid / Vit D / Vit B12 / HbA1c / LFT/KFT tags, amount, date, notes, and in "Optional" the visit type
  (picked for you from Blood test) and photos & PDFs. Editing opens the same sheet with 🗑️ Delete.
- **Medical → Money (as you chose):** a visit with an amount makes one Money expense in Health (or "Health & Gym") with
  only "🩺 Medical" and the amount — no doctor, person, tests or notes. Editing the visit updates it; deleting removes it
  (Undo brings both back). Only new or edited visits are linked; older visits were not added to Money.
- Visits list: search (doctor, person, test, notes), person chips, All / 🩸 Blood Test / 🩺 Consult Only / 📎 Has
  PDF/Photo, Newest / Highest ₹ / Oldest, cards with tests, notes, attachments (tap to view), "💸 In Money ↗",
  ✏️ Edit, 🔁 Follow-up (same person and doctor) and 🗑️ Delete.
- Insights: total visits, visits a month, average days between, days since the last blood test; 6-month chart split
  blood test / consult; family care & spend per person; frequent doctors; blood-test share of spend; 📋 doctor
  summary with Copy. The older year cards follow below.
- Pill Box: medicines with ☀️ / 🌤️ / 🌙 times, 1-tap ticks per time, "✅ Take all", add / edit / remove.
- ➕ Med/Log: Add a visit, tick a medicine now, or open the Pill Box. The 🌸 calendar's "Open visit" opens the composer.

**Saved data:** visits may get `bloodTest` and `tests`; expenses from visits carry `linkedSource: { type: 'medical', id }`;
medicines in the new `meds` drawer and ticks in `medDoses`. Files: new `medical/redesign.js`; `medical/index.js`,
`core/styles.css`, `sw.js`.

## WGT-R1 + WGT-R2: ⚖️ Weight redesign (1 Dec 2026)
**Built**
- Tabs ⚖️ Log & BMI | 📈 History | 🎯 Target & Height (`#/weight`, `#/weight/history`, `#/weight/target`).
- Log & BMI: −0.5 / −0.1 / +0.1 / +0.5 stepper starting at your last weigh-in (the middle can be typed), kg / lbs
  switch (always saved in kg), date picker for past days (one per day, saving again replaces it), calm tags
  (🌅 Fasted, 🏋️ Post-Gym, 💧 Hydrated, 🧂 Late Meal), current and target BMI, colour BMI gauge with a pointer and a
  target dot, healthy weight range for your height, recent weigh-ins with change, ✏️ (load into the stepper) and
  delete/Undo.
- History: 7-day smooth average plus weigh-in points with a dashed target line, 30 / 90 / 365 days, change of the
  average since the start.
- Target & Height: height in cm or ft / in (kept in sync), target weight stepper, weight loss / maintenance / gain
  wording, progress bar from your start, weekly pace (last 4 weeks of the average) and weeks to go, 🍱 Auto-Sync Food
  Targets (Lean Cut / Balanced / Muscle from your goal direction).
- ➕ Weigh-in: stepper + tags, saves today.
- The Food presets moved into `core/foodtargets.js` so Food and Weight share them.
- Anything hidden with the `hidden` attribute now always disappears (one global style rule).

**Saved data:** weight entries may get `tags`; weight settings get `unit` and `startKg`. Files: `weight/index.js`
(rewritten), new `core/foodtargets.js`, `food/redesign.js`, `core/styles.css`, `sw.js`.

## GYM-R1…R3: 🏋️ Gym log redesign (1 Dec 2026)
**Built** (☀️ Today quick log, plan checklist, +step, one-tap activities, 💪 My workouts, exercise library, sessions
and the older insights are all kept)
- Tabs ⚡ Live Workout | ☀️ Today | 🗓️ Build Week | 🏃 Activities | 📊 Insights | 💪 My workouts (`#/gym/<tab>`). Gym opens on
  Live Workout while one is running, otherwise on Today.
- ⚡ Live Workout: start today's planned workout, any of your workouts, or build one from your exercises. Each card
  shows last time's weight × reps (pre-filled), ±2.5 kg and ±1 rep steppers, set chips, "✓ Log set N" (1 tap), Undo last
  set; cardio cards have minutes and "Mark done". After each set a 60-second rest bar with +15s / Skip (buzzes when
  done, if the phone can). A heavier weight than ever before = 🏆 PR with confetti. Live time, sets and kg volume at the
  top. 🏆 Finish & Save saves one workout (minutes, volume) with each exercise (sets, last reps, top weight and every set
  in `setLog`); Food +220 kcal / +20 g protein and Water +500 ml follow automatically. Discard asks first. A running
  workout survives closing the app.
- 🗓️ Build Week: 1-tap Push / Pull / Legs, Upper / Lower, Full Body 3× (ready-made workouts are saved as your copies
  where they exist); Mon–Sun cards with day type (Strength / Cardio / Active Recovery / Rest), focus, workout, planned
  exercises / notes, ✅ Done badges from this week's workouts and "▶ Load into Live Workout". Same `weekPlan` as
  "My week", plus `weekDetail`.
- 🏃 Activities: Running, Brisk Walk, Cycling, Yoga, Badminton, Swimming, HIIT, Sports; duration slider, Light /
  Moderate / Intense, calorie estimate from your latest weight; saved as a workout so it counts toward the week.
- 📊 Insights: weekly goals (active days, minutes, kg volume) with bars and steppers; 7-day Minutes / Volume chart;
  recent sessions with Repeat (into Live Workout, or logs an activity again); 🏆 PR Trophy Cabinet.
- ➕ Set/Act: start / resume the live workout, or a 1-tap 30-minute activity.

**Saved data:** workouts may get `volumeKg`, `activity`, `intensity`, `kcal`; exercise entries may get `setLog`
([{ weightKg, reps }]); gym settings get `live`, `weekDetail`, `weeklyTargets`. Files: new `gym/redesign.js`;
`gym/index.js` (tabs), `core/styles.css`, `sw.js`.

## SKN-R1 + SKN-R2: 🧴 Skincare redesign (1 Dec 2026)
**Built** (Today with AM/PM 1-tap done, ticks, skin check faces, streak, expiry, new-product watch, and the routine
lists with edit / finish are kept)
- Tabs as sub-tab pills: ☀️ Today | 🧴 Shelf | 📊 Insights | 📸 Photos.
- ➕ Product: 1-tap starters (🫧 Cleanser, 🍊 Vit C Serum, 🧴 Moisturizer, ☀️ SPF 50), pill toggles for step, when and days,
  price and lasts (days), and a folded "Optional: opened date & PAO". With a price it's logged in 💸 Money (Self-Care,
  note "🧴 <name>").
- Shelf: summary (products, ₹/day, work-minutes/day), each product with PAO status (expiring / good until), ₹/day,
  ⏳ work-min/day (from your hourly wage in Reality), price & lasts editing in a drawer, 🔄 Refill (resets the opened
  date and logs a new purchase). Daily cost feeds ⚡ Reality automatically.
- Insights (calm, data-first): water %, food (Vitamin C, fibre, Omega-3 ticked), gym day with a gentle cleanse note,
  last night's sleep vs goal, routine consistency and streak; recent skin checks. (SKN-6's cycle-phase insights still
  come later.)
- Photos: 3-column grid with dates, 📸 Add photo (shrunk), tap to view or delete. Phone only — never synced, never in
  Excel or backups (a clear note says so). (SKN-7 still adds side-by-side compare later.)
- **Safety fix:** opening 🩺 Medical log used to tidy away every stored file not attached to a visit; it now never
  touches 📸 skin photos.

**Saved data:** products may get `pricePaise` and `lastsDays`; purchases are Money expenses with
`linkedSource: { type: 'skincare', id }`; photos are phone-only files marked `skinPhoto`. Files: new
`skincare/redesign.js`; `skincare/index.js`, `medical/index.js` (photo-safe clean-up), `core/styles.css`, `sw.js`.

## PER-R1 + PER-R2: 🌸 Period tracker redesign (1 Dec 2026)
**Built** (day log, calendar, averages and irregular notes, doctor export, reminders and settings are kept)
- Tabs as sub-tab pills: 🌸 Cycle | 🗓️ Forecast | 📜 History | ⚙️ Settings (old links `today` / `calendar` / `cycles`
  still work).
- Cycle: soft countdown ring ("N days to period", "Day N of your period", or "N d later than expected"), one big
  🩸 Period Started Today / ✓ Period Ended (Undo), rhythm strip (Next Period, Ovulation Est. −14 d, Cycle Span) with the
  arithmetic explained in one line, optional 1-tap chips (Light / Medium / Heavy on period days, Cramps, Fine) saved to
  the day log. No questions, no invasive prompts. The full day log stays below.
- Forecast: next 4 cycles (period days, ovulation estimate, days to go; starts from today when late) above the calendar.
- History: every period with start → end, length and the gap from the one before (✏️ change / 🗑️ delete with Undo),
  "+ Log Past Period", and the Forecast basis: 📊 Auto-avg (your logged gaps, gaps over 90 days left out) or ✋ Manual
  with − / + cycle length and period duration. The basis is used everywhere (Home, calendar, reminders, export).

**Saved data:** period settings get `basis`, `manualCycle`, `manualPeriod` (never synced). Files: new
`period/redesign.js`; `period/index.js`, `core/cycle.js`, `core/styles.css`, `sw.js`.

## TSK-R1: ✅ Tasks redesign (1 Dec 2026)
**Built** (lists, priorities, repeats, reminders and calendar files are kept)
- 🐸 #1 Eat-The-Frog card on top: the most important open task (high priority first, then overdue / due today), with
  "✓ Eaten!" (confetti, repeating tasks get their next date) and "🍅 Focus on it".
- 🍅 Focus timer: 25m Focus / 15m / 5m Break, keeps running if you leave, buzzes and cheers when done.
- ⚡ Quick tasks: 1-tap presets added for today (📞 Call back, 🛒 Buy groceries, 💸 Pay a bill, 📧 Reply to emails,
  🧹 Tidy up, 💊 Refill medicine), with today's done / open counts.
- ➕ Task: title, 🔴 / 🟡 / 🟢 priority pills, Today / Tomorrow / No date, optional time and notes. The full add form
  (repeat, reminders) is folded below the list.
- Ticking tasks from Home stories or "Text your day" now saves the finish time the same way the Tasks list does.

**Saved data:** tasks settings get `pomo` (the running timer). Files: new `tasks/redesign.js`; `tasks/index.js`,
`core/aura.js`, `core/braindump.js`, `core/homefeed.js`, `core/styles.css`, `sw.js`.

## RDG-R1: 📚 Reading redesign (1 Dec 2026)
**Built** (books, check-ins, weekly reflection, stats and lent / suggested are kept below)
- Current book hero: progress ring (%), title and author, 🔥 reading streak (days with a check-in or a timer session),
  a page slider ("p. 120 of 300", no typing) with Save page (makes or updates today's check-in), and a 📖 live reading
  timer (▶ Start / ⏹ Stop & save: minutes and pages go into a reading session and today's check-in). Other books you're
  reading are listed under it.
- ✨ Quote cards: save a line (and page) from the current book; shown as soft coloured cards, delete with Undo.
- ➕ Read: page slider for the current book, save a quote, or start the timer.

**Saved data:** timer sessions in the new `readingSessions` drawer, quotes in `quotes`; reading settings get `timer`.
Check-ins from the slider may add `minutesRead`. Files: new `reading/redesign.js`; `reading/index.js`,
`core/styles.css`, `sw.js`.

## FO-R1: ⏳ Find Out — experiments and curiosity (1 Dec 2026)
**Built** (🗓️ Life in weeks, 💰 Time = ₹, 📱 Screen time and ⚙️ Settings are kept as tabs)
- Tabs as sub-tab pills: 🧪 Experiments (opens first) | ❓ Curiosity | 🗓️ Life | 💰 Time = ₹ | 📱 Screen | ⚙️ Settings.
- 🧪 7-day N=1 experiments: "If I … then I expect …" (with 5 ready ideas), 7 day dots, one 1-tap verdict a day
  (✅ Yes / 😐 Meh / ❌ No, changeable the same day), a plain result at the end (works / didn't / mixed), past experiments,
  delete with Undo.
- ❓ Curiosity Queue: add questions or things to learn, tick when explored, "🧪 Test it" turns one into an experiment.
- ➕ Curiosity: add to the queue or start an experiment.

## PHIL-R1: ⚫ Philosophy space (1 Dec 2026)
**Built**
- Tabs 💭 Reflect | 🃏 Tenets | 📜 Builder's note (`#/philosophy`, `/tenets`, `/note`).
- Reflect: a rotating thought starter (15 prompts, 🔀 for another, never the same twice in a row), a reflection box,
  past reflections with delete/Undo.
- Tenets: your rules to live by as a numbered colourful deck, "Today's tenet" with 🔀 Shuffle, starter ideas, delete/Undo.
- Builder's note: the same note as before.
- ➕ Thought: a starter question with a box, or jump to Tenets.

**Saved data:** experiments in the new `experiments` drawer ({ title, hypothesis, startDate, days, verdicts }), queue in
`curiosity`, reflections and tenets in `thoughts` (Philosophy starts OFF for Google Sheets and Excel); philosophy
settings remember the last starter. Files: new `findout/redesign.js`; `findout/index.js`, `philosophy/index.js`
(rewritten), `core/styles.css`, `sw.js`.

## RD-12: Final check of the redesign (1 Dec 2026)
- Every app file is in the offline list; all 60 code files load without errors; all 13 spaces have their own ➕ composer.
- Every screen checked at 360px: no sideways scrolling (fixed the title bar, story rings and Today cards), every
  button at least 44px (raised the small pills, tabs and buttons), dark mode looked at.
- Synergy nudges now also show inside 😴 Sleep (Tonight) and 🏋️ Gym (Activities).
- sw.js CACHE_VERSION 44.

**Known issues / still to do**
- Not yet checked on a real phone; please try the "How to test" steps.
- SKN-6 (cycle-phase skin insights), SKN-7 (photo compare), PRIV-3 (PIN lock), PRIV-4 (discreet mode) are next in the plan.

## PRIV-3 + PRIV-4: 🔒 PIN lock and 🌙 discreet mode (1 Dec 2026)
- 🍄 Me → "🔒 PIN lock & discreet mode": set a 4-digit PIN (typed twice), lock 🌸 Period tracker and / or 🩺 Medical log,
  Change PIN, Remove PIN, Lock now. Only a salted, scrambled (SHA-256) value is saved, in the never-synced `lock` row.
- A locked space shows a PIN pad first; it stays open until the app is closed or away for 5 minutes. "Forgot PIN?":
  type RESET to remove the PIN (nothing is deleted). Plain note: stops casual peeking, not encryption.
- While locked: Home card "🔒 Locked · tap to unlock" (no numbers), Spaces tile "🔒 Locked", the ➕ button opens the PIN
  pad, the Life Receipt / Day Aura and Insights skip it, and Skincare hides its cycle-phase patterns.
- 🌙 Discreet mode: the Period tracker is "Cycle 🌙" on Home, Spaces, the ➕ menu, Insights and notifications
  ("Next cycle in ~2 days", "Started ✓" / "Ended ✓", "Cycle day 1"). Inside the space the real words stay.

## SKN-6 + SKN-7: 🧴 Skin patterns and photo compare (1 Dec 2026)
- 📊 Skin patterns (Insights tab, simple rules, no AI; needs 14 skin checks and 5 days in each group): average skin
  rating after enough sleep vs short nights, on water-goal days vs not, by cycle phase, and acne days by phase (acne tag
  or the Period tracker's acne symptom). Cycle rows are hidden while the Period tracker is locked and neutral in
  discreet mode.
- 📸 "↔️ Compare two": tap two photos to see them side by side (older first, days apart). Photos stay phone-only.

## Your changes from 1 Dec 2026 (after the redesign)
- a) "Show live bias toasts" removed. b) "Order of spaces" removed (Home keeps its last order).
- c) 🔒 Privacy: the per-section Google Sheet / Excel list is folded behind one "open" button.
- d) ⏳ Find Out: "Time = ₹" removed; 🗓️ Life and 📱 Screen time are one tab "Life & Screen"; your activity hours plus your
  screen time can't be more than 24 hours (a clear error when saving either, and a red note if old numbers add up to
  more); the Work & salary section is gone from Find Out settings (salary now lives only in 💸 Money → Reality).
- e) ✏️ Pen button beside the sync icon: write anything and pin it on Home (a sticky note; tap it to change or unpin).
- f) First-time welcome: the buddy waves and says "Hi!" with its mouth moving, asks your name and its own, then grins,
  dances and says "Welcome, <your name>!".
- g) Day Aura: "✍️ Write" (a few words for today, shown on the aura and printed on the receipt between "THANK YOU," and
  "COME AGAIN TOMORROW") and "⬇️ Image" (a 1080 × 1350 picture for Instagram / friends: share sheet on phones, download
  elsewhere).
- h) XP is now AP — Aura points — everywhere ("Aura today" in Me, "+10 AP" floats, "AURA POINTS TODAY" on the receipt).
- h) Humor: a library of 63 openers (memes, puns, Bollywood, movies, series) × app-specific endings for each moment —
  about 14,400 lines, plus the classics; "Sitcom" renamed "😄 Witty".
- i) Small status pills ("1/1 done" etc.) are a little smaller. j) "Dump" is now "💬 One shot" (just 💬 on phones).
- k) Story rings are full Instagram-style gradient rings, with a ✓ when that goal is complete.
- l) Period tracker: minimal calendar (round days, soft period colour, dashed expected period, dotted fertile window,
  no emoji in the legend or the forecast list) and a "Disclaimer" card saying it's a tracker, not medical advice.

**Saved data:** new never-synced settings rows `lock` (PIN hash, salt, which spaces, discreet) and `home` (pinned note,
today's aura note). Nothing else changes. Files: new `core/lock.js`, `core/jokes.js`; changed `index.html`,
`core/router.js home.js homefeed.js aura.js me.js settings.js fx.js welcome.js spaces.js composer.js insights.js cycle.js
styles.css`, `findout/index.js`, `skincare/index.js redesign.js`, `period/index.js redesign.js`, `sw.js` (CACHE_VERSION 45).
Checked in the test browser with fake data: PIN lock and unlock, locked Home card, discreet names, Find Out 24-hour
error, Home note / rings / aura buttons, Me without bias toasts and order of spaces, folded privacy, Period legend.

**Known issues**
- "⬇️ Image" wasn't run all the way in the test browser (it would download a file); please try it on your phone.
- The PIN is a peek-stopper, not encryption: data stays readable to anyone with the phone's files.

## Fix after v46 (1 Dec 2026): app didn't open on a fresh install
- Cause: on a brand-new install, the first storage step already made the 12 new redesign drawers, so the later upgrade
  step (version 12) tried to make them again and stopped with an error ("Something went wrong"). Phones upgrading from
  v31 were not affected by this part.
- Fix: the first step now leaves those drawers to step 12, and step 12 skips any drawer that already exists.
- Also fixed: when a phone jumps several versions at once, the Period and the Philosophy "start OFF" privacy changes are
  now both kept (before, the second could overwrite the first).
- Checked: a fresh install opens (welcome shows, version 12, no errors); a copy of a v31-style database with fake
  entries upgrades to version 12 with every entry kept and both privacy changes in place.
- Files: `core/storage.js`.

## Two changes (1 Dec 2026)
- a) Title bar on phones: "Lifetracker" now shows in full. On screens up to 440px wide the ☀️/🌙 button is left out
  of the title bar (Cozy Night mode is in 🍄 Me → Preferences); ✏️, 💬 and the sync icon stay.
- b) Day Aura: "⬇️ Receipt" (was "⬇️ Image") saves a picture of today's Life Receipt — thermal paper with zig-zag edges,
  your logs, Aura points, streak, stamp, your note between "THANK YOU," and "COME AGAIN TOMORROW", and a barcode.
  The open receipt has the same "⬇️ Save" button. Phones get the share sheet; computers download a PNG. The aura's
  three buttons have smaller text and padding (still 44px tall to tap easily).
- Files: `core/aura.js`, `core/styles.css`.

## App icon is now Buddy (1 Dec 2026)
- The app icon (home screen, browser tab, Apple touch icon and the Android "maskable" icon) is the 🍄 buddy with a happy
  face on a soft lavender-to-pink background, drawn from the app's own buddy picture. No hidden metadata in the images.
- The install colours follow the new cream canvas (#fffbf7). Files: `icons/*.png`, `manifest.webmanifest`, `sw.js`.
- Your phone may keep showing the old icon until the app is removed and added to the Home Screen again.

## Self-repair when a screen fails (1 Dec 2026)
- If a screen can't be drawn (usually an older saved copy of the app on the phone), the app now fetches its newest
  version by itself and reloads. If that doesn't help, it shows the error details and a "🔄 Repair app" button that
  clears only the saved copy of the app files (not your entries) and reloads.
- Files: `core/router.js`, `core/styles.css`.

## Voice button fix (1 Dec 2026)
- 💬 Text your day: the 🎙️ Voice button used to play a pretend demo unless voice typing was switched on in 🍄 Me,
  and its errors were unclear. Now it really listens on phones that support it (Chrome on Android).
- The first tap asks once ("Use voice typing?") because the phone's speech service may send the voice online.
- Words show live while you speak; tap again to stop. Clear messages if the mic is blocked, nothing was heard,
  or there's no internet.
- On phones without speech support (e.g. iPhone home-screen app, Firefox) the button is hidden and a tip
  suggests the keyboard's own 🎙️ instead.
- Known issue: the real mic can't be tested on the laptop preview; check it on the phone.
