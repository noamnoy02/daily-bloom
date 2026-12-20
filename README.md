# Daily Bloom

A mobile-first healthy lifestyle tracker: water, food journal, weekly workouts and personal habits in one small pink planner. Built as a web app (Vite + React + TypeScript) with all data stored locally in the browser.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173 on your computer, or on your phone over the same Wi-Fi using the network address Vite prints. On a phone, "Add to Home Screen" gives it an app-like icon.

Other scripts:

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests for weekly counts, goal history and the reminder scheduler |
| `npm run build` | Type-check and build a single `dist/index.html` you can host anywhere |
| `node scripts/make-artifact.mjs` | Turns the build into `dist/artifact.html` for publishing as a Claude artifact |

**Live app:** https://noamnoy02.github.io/daily-bloom/ (open it on your phone and choose Add to Home Screen to install it).

## What it does

- **Today**: the next thing on your calendar with View / Mark done, today's plan from your own and Google events, water counted in glasses (250 mL) and bottles (500 mL) with Undo, habits with tap-and-hold counters, the food journal with calorie and protein totals, workouts, and medals for the week.
- **My Week**: a Calendar view (hour grid with workouts, your events and synced Google events; tap an empty slot to add) and an Overview (seven-day strip with each day's details), plus workout goal, upcoming sessions, water days, meal days and habit progress.
- **Quick add**: type "pilates every mon wed 8am", "dentist Tue 4pm", "mom's birthday dec 20" or "team call tomorrow 12:30-13:00". Workouts are detected and repeating ones become individual sessions for the next 8 weeks, so each can be marked done.
- **Habits**: specific days or N times a week, optional counter (for example 15 min of reading, hold + to count faster), "quit or cut back" habits that count clean days ("4 days sugar-free, next medal at 7"), streaks, pause, archive, reminders.
- **Goals**: top goals per year grouped by life area, optionally linked to a habit to show its weekly progress and streak, and a life wheel you rate 0 to 10.
- **Medals**: Hydrated, On the move, Food journal, Habit hero and Steady, calculated only from what you logged, plus clean-day milestones.
- **Food**: search common foods instantly (approximate values) or packaged foods and barcodes in Open Food Facts, set grams, and see totals against optional calorie and protein goals.
- **Big screens**: a sidebar and multi-column dashboard on tablets and laptops.
- **Data**: stored on your device (IndexedDB). Backup download, restore from backup, delete all. The phone's back button closes the open sheet. Works offline once installed.

## Google Calendar sync (read only)

Daily Bloom reads events from 30 days back to 90 days ahead and never writes to Google. It needs a free Google OAuth client ID, which you create once:

1. Create a project in Google Cloud Console and enable the Google Calendar API.
2. On the OAuth consent screen choose External and add your Gmail as a test user.
3. Create an OAuth client ID of type Web application with `https://noamnoy02.github.io` as an authorized JavaScript origin.
4. Paste the client ID in Settings, Calendars, and tap Connect and sync. Tap Sync now whenever you want fresh events.

Samsung Calendar events show up when they are saved to your Google account. Samsung-only calendars have no web access.

## Reminder modes and integrations (tested status)

- **In-app reminders ("While the app is open")**: tested in a Chromium preview at phone width.
- **System notifications**: used when permission is granted; the permission state is shown in Settings. The test browser had permission denied, so only the in-app fallback was exercised.
- **Reminders while the app is closed**: not available in this web build.
- **Google Calendar**: event conversion, display on the calendar and Today, calendar selection and disconnect were tested with sample events. The live Google sign-in was not tested, because it needs your own client ID and Google account.
- **Open Food Facts**: search and barcode lookup were tested live from the browser.
- **Samsung Health / Health Connect**: not available on the web and not shown as connected.

## Project layout

```
src/
  lib/        types, dates, persistence (IndexedDB + photos), store (zustand), selectors, reminders, notify
  components/ bottom sheets for meals, water, workouts, habits, settings, day detail, shared UI, illustrations
  screens/    Onboarding, Today, Week, Habits
```
