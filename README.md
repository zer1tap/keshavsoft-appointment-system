# Appointment Registration & Notification System

A Node.js web application built for the **KeshavSoft Practical Developer Assessment**, integrating KeshavSoft's open-source packages for JSON CRUD persistence and declarative DOM rendering, paired with real-time WebSocket notifications and audio announcements.

---

## Features Implemented

### Core Features
- **Registration / Doctor Interface (`/doctor.html`)**
  - Register patients with Name and 10-digit Mobile Number.
  - Auto-generate sequential Appointment Numbers (`APT-001`, `APT-002`, ...).
  - Persist appointments in `data/appointments.json` using `@keshavsoft/kschema`.
  - Display live counts and full appointment table.
  - Call patients with one click and update statuses (`Waiting`, `Called`, `Completed`).
- **Display Interface (`/display.html`)**
  - Displays the currently called appointment number, patient name, and latest status.
  - Shows the upcoming waiting queue.

### Bonus Features Included
- **WebSocket Real-Time Updates:** Instant push notifications from the Doctor portal to all connected Display screens.
- **Audio Chime & Voice Announcements:** Web Audio API notification chime plus Web Speech API spoken patient announcement.
- **Multiple Display Screens:** Any number of browser tabs/screens connected to `/display.html` update simultaneously.
- **Refresh Recovery:** Reloading `/display.html` automatically recovers the currently called appointment from `/api/appointments/current` and WebSocket `INIT_STATE`.

---

## KeshavSoft Repositories & Packages Used

1. **`@keshavsoft/kschema`** ([github.com/keshavsoft/kschema](https://github.com/keshavsoft/kschema))
   - Used in `src/appointmentStore.js` for schema-driven file-based JSON CRUD storage (`data/appointments.json`).
2. **`@keshavsoft/json-to-tag`** ([github.com/keshavsoft/json-to-tag](https://github.com/keshavsoft/json-to-tag))
   - Served via `/vendor/json-to-tag` and used in `public/js/domHelper.js` to declaratively build DOM elements (table rows, badges, buttons, and queue cards) from JSON specifications.

### Additional Dependencies (and Why Required)
- **`express`**: Minimal Node.js HTTP server for serving static frontend assets and clean REST API endpoints.
- **`ws`**: Lightweight Node.js WebSocket server to enable real-time push updates across multiple display screens.

---

## Application Architecture

```
keshavsoft-appointment-system/
├── data/
│   └── appointments.json        # Persistent JSON database managed via @keshavsoft/kschema
├── src/
│   └── appointmentStore.js      # Data access layer wrapping @keshavsoft/kschema CRUD
├── public/
│   ├── index.html               # Home launcher page
│   ├── doctor.html              # Registration & Doctor portal UI
│   ├── display.html             # Live Waiting Area Display UI
│   ├── css/style.css            # Responsive styling for both interfaces
│   └── js/
│       ├── domHelper.js         # Declarative UI renderer using @keshavsoft/json-to-tag
│       ├── doctor.js            # Registration, status updates & WS sync
│       └── display.js           # Live display, chime/voice alerts & refresh recovery
├── screenshots/                 # Place your interface screenshots here before submitting
├── server.js                    # Express REST API + WebSocket broadcast server
└── package.json
```

**Data Flow:**
1. The Doctor Interface sends `POST /api/appointments` or `PATCH /api/appointments/:id/status` to `server.js`.
2. `server.js` invokes `src/appointmentStore.js`, which persists changes to `data/appointments.json` via `@keshavsoft/kschema`.
3. `server.js` broadcasts the updated state over WebSocket (`ws`) to all connected Display screens.
4. `display.js` updates the screen using `@keshavsoft/json-to-tag` (`domHelper.js`) and triggers the chime and voice announcement.

---

## Installation & Execution (Windows CMD)

```cmd
npm install
npm start
```

Open in your browser:
- **Home:** `http://localhost:3000`
- **Doctor / Registration Interface:** `http://localhost:3000/doctor.html`
- **Display Interface:** `http://localhost:3000/display.html`

---

## Screenshots

*(Add your screenshots to the `screenshots/` folder and update the filenames if needed)*

### 1. Registration / Doctor Interface
![Doctor Interface](screenshots/doctor-interface.png)

### 2. Display Interface
![Display Interface](screenshots/display-interface.png)
