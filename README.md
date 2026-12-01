# Bloom Again

A private recovery companion for the body and mind after a miscarriage or abortion.
CS 522 final prototype · Faria Habib · University of Illinois Chicago.

Bloom Again is a prototype for a course project. It does not give medical advice, and its thresholds have not been reviewed by a clinician.

## Run it

Needs Node.js 22.13 or newer. Nothing to install.

```
npm start            # http://localhost:3000
npm test             # 11 backend tests
```

Open the address on a phone on the same Wi-Fi network (use the computer's IP address, e.g. `http://192.168.1.20:3000`), then use Safari's Share › Add to Home Screen.

Options:

```
PORT=4000 npm start                          # another port
DB=/path/bloom.db npm start                  # another database file (default: data/bloom.db)
CLOCK="2026-11-30T23:38:00" npm start        # run at a fixed story time for a demo
```

The app opens with example data (clearly a prototype). Privacy › Reset example data restores it.

## Flutter phone app (iOS and Android)

The Flutter app is in `mobile/` and talks to the same server. Needs the Flutter SDK.

```
cd mobile
flutter create --platforms=android,ios .     # first time only: adds the platform folders
flutter pub get
flutter run --dart-define=API_URL=http://<computer IP>:3000
```

Start the server first (`npm start`). On the Android emulator use `http://10.0.2.2:3000`.

## How it is built

```
public/            the web app (HTML, CSS, JavaScript modules, no build step)
  app.js           all screens and interactions (DG1–DG5, changes C1–C10)
  api.js           calls the server; if none is reachable, runs the same API in the browser
  store-local.js   browser storage used when offline
server/
  server.js        Node HTTP server: static files + REST API
  store-sqlite.js  SQLite store (node:sqlite), 9 tables
mobile/            Flutter phone app (lib/main.dart, lib/screens/)
shared/
  logic.js         triage rules, reading validation, weekly summary, mood pattern
  core.js          the 30 API routes, shared by server and offline mode
  seed.js          example data
tests/api.test.js  backend tests (node:test)
```

The same `shared/` code runs on the server and in the phone, so the answers are identical online and offline (UR4).

## API (summary)

| Area | Endpoints |
|---|---|
| State | `GET /api/state`, `PATCH /api/profile`, `POST /api/lock/verify` |
| Watch and readings | `POST /api/watch/sync`, `POST /api/vitals`, `DELETE /api/vitals/override/:kind` |
| Body check (DG1) | `POST /api/checkins`, `GET /api/checkins/:id`, `POST /api/checkins/:id/recheck`, `GET /api/care`, `POST /api/messages` |
| Medicine (DG2) | `GET /api/medicines`, `GET /api/medicines/scan`, `POST /api/medicines`, `DELETE /api/medicines/:id`, `POST /api/doses/:id/take`, `POST /api/doses/:id/undo` |
| Feelings (DG3) | `GET /api/moods`, `POST /api/moods`, `PATCH /api/moods/:id`, `GET /api/journal`, `POST /api/journal` |
| Summary and sharing (DG4, DG5) | `GET /api/summary`, `POST /api/shares`, `DELETE /api/shares/:id`, `DELETE /api/shares`, `GET /api/clinic/:token`, `GET /api/journey` |
| Data control (DG5) | `DELETE /api/data`, `POST /api/demo/reset` |

## What is simulated

- Watch readings (a "Measure again" button adds a reading).
- Phone calls and the nurse's text reply. No real call or message is sent.
- Reading the prescription card (the photo is not read; example medicines are shown to check).
- Vibration works only where the browser supports it (not iPhone Safari).

## Known limits

- The app lock PIN is stored as plain text in this prototype.
- No push reminders; English only; no SMS or keypad-phone version.
