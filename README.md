# Petal Planner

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

## What is in the MVP

- **First launch**: pick the areas for your home screen; water goal and weekly workout goal are asked only for the areas you chose. Setup can be skipped and changed later in Settings.
- **Today**: date, the next scheduled workout with View / Mark done, then only the trackers you enabled. One tap adds 250 or 500 mL of water, with Undo.
- **Food journal**: meal with description and/or photo, quick labels, editable date and time, history by day, edit and delete. Photos are shrunk and stored locally in IndexedDB.
- **Water**: custom daily goal in mL, quick-add, custom amount with time, undo, per-drink history, reminders with interval and start/end time that pause once the day's goal is reached.
- **Workouts**: saved plans in your own words (line breaks kept, optional link), scheduling with optional time and reminder, logging completed workouts, per-week goals that preserve previous weeks, skip and reschedule.
- **Habits**: specific days or flexible "N times a week", optional icon, optional quantity, optional reminder, pause, archive (history kept), delete, editable suggestions.
- **My Week**: seven-day strip with details per day, workouts against goal, upcoming sessions, water days reached, days with meals, habit progress. First day of the week is configurable.
- **Data**: everything persists between sessions in IndexedDB (falls back to localStorage). Backup as JSON file or copied text. Delete all data with confirmation.

## Reminder modes and integrations (tested status)

- **In-app reminders ("While the app is open")**: implemented and tested in a desktop Chromium preview at phone width. The scheduler checks every 20 seconds while a tab with the app is open, fires each slot once, and recomputes the schedule from the current settings, so changing or disabling a reminder cancels the old slots.
- **System notifications**: the app uses the browser Notification API when permission is granted and asks for permission when you turn on your first reminder. Settings shows the real permission state. In the test environment permission was denied, so the system-banner path was not exercised; the in-app fallback was.
- **Background or push notifications while the app is closed**: not available in this web build. Web browsers do not offer reliable scheduled delivery without a server, so this is left for a native or server-backed release.
- **Samsung Health / Health Connect**: not available in the web build and not shown as connected. Settings explains this. No sample health readings are displayed anywhere.

## Project layout

```
src/
  lib/        types, dates, persistence (IndexedDB + photos), store (zustand), selectors, reminders, notify
  components/ bottom sheets for meals, water, workouts, habits, settings, day detail, shared UI, illustrations
  screens/    Onboarding, Today, Week, Habits
```
