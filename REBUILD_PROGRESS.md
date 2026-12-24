# Rebirth rebuild

## Current release · smoking recovery

Home, Achievements, Coach and Profile replace the original multi-tracker interface. Older fitness, finance, habit and journal entries remain in storage and backups. Daily check-ins use a separate record per local day. Restart records a lapse and keeps the earlier streaks. Milestones extend to 730 days with no timer cutoff.

Coach uses the existing /api/review endpoint. Sending a message shares the user's name, smoking baseline, personal reminders, recovery totals, up to 20 recent recovery records including notes and the last 10 messages with Groq. The app retains up to 100 messages locally and includes them in user-requested backups. Configure GROQ_API_KEY and GROQ_MODEL server-side. Earlier multi-tracker notes below describe the previous release.

## Audit and plan

React 18, TypeScript and Vite. The previous screens each read localStorage, used UTC day keys and had independent timers. A notification effect could throw on launch, the sync hook patched Storage at module load, and the offline cache omitted hashed bundles. Supabase used one anonymous shared row. Reset removed history. No test script existed.

Keep React, Lucide, date-fns and Zod. Build Today, Recovery, Fitness, Finance and More with shared SOS and quick entry. Use charcoal surfaces, warm type, mint progress and amber attention. Store profile and dated events in IndexedDB, retain raw legacy records, derive reports from events. Keep personal material off the shared row. Verify production in browser engines and with calculation tests.

## Implemented

- Today, Recovery, Fitness, Finance and More share quick entry, SOS and undo. Rankings and the destructive reset flow were removed.
- Recovery uses timestamp differences, configurable goals and rewards, a calendar, lapse history, breathing guidance and craving ratings. Health guidance links to the CDC. Complete smoke-free days count 24-hour blocks within individual attempts. Savings use elapsed time and deduct logged smoking.
- Habits support active days, weekly and weighted goals, check-offs, units, minutes, history and editing. Fitness includes measurements, photos, routines, sets, records, timers and meals.
- Finance includes monthly recurrence, budgets, category totals and separate deposits and estimated savings. Journal includes dated reflections, mood history and scheduled letters. Reports cover rolling 7- and 30-day periods. Timeline includes earned and personal milestones.
- IndexedDB saves versioned snapshots with a revision check. Local legacy keys are retained. Old monthly expenses have no invented daily spending. Old daily smoking counts use approximate times. JSON backups include sensitive data and are readable. Letter unlocks are enforced in the UI.
- The worker precaches the production bundles and shell. Notification permission requires user action. Reminders run while the app is open.

## Verification

Node 22.22.2. Production build, generated worker syntax, type check and nine tests passed. Lint passed with eight Fast Refresh warnings in shared UI components. No test script existed before this rebuild.

Checked the production preview with Playwright WebKit and Edge on Windows. Ran setup, habit creation and toggles, SOS outcome, lapse, custom reward, weight, training, meal, rest, budget, transaction, goal, check-in, letter, memory, JSON export and restore. Checked legacy startup, unavailable storage and notifications, offline edits and reload. Checked horizontal overflow across ten screens at 360, 390, 430, 768 and 1280 px. Inspected empty and populated mobile screenshots.

## Setup and remaining verification

- Serve the production build at the origin root over HTTPS. Verify on a physical iPhone 17 in Safari, Chrome and Home Screen mode, including upgrade from an old worker, photo selection, notification delivery, keyboard and installation. Browser automation covered primary flows. Exhaustive control and assistive-technology checks remain.
- Configure GROQ_API_KEY and GROQ_MODEL only in the server environment. Development and preview use Vite middleware. Production needs a Node handler at /api/review using api/review.mjs. Local reports run independently. The review test mocks the provider. Live requests need credentials.
- Optional Supabase backups require email sign-in, approved redirect URLs and private-backup.sql applied by the database owner. Use Settings to import an existing legacy row by ID if its access policies permit. Private uploads require explicit action, queue offline and use a per-account revision. Verify live authentication, access policies, conflicts and reconnect against a configured test project. No production database changes were made.
