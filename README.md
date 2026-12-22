# ClassRescue — AI-Powered Smart Timetable Management System

Built for **AIgnite 2026**, ClassRescue helps college timetable coordinators resolve sudden disruptions (faculty leave, classroom outages, lab equipment failures) in seconds with deterministic zero-clash validation and automatic student notices.

## Features Implemented

- **Live Dashboard**: KPIs (Total Classes Today, Active Faculty, Available Rooms, Disruptions Resolved, Pending Disruptions), Today's Schedule, Recent Activity, Resource Availability matrix, Slot Load vs Free Rooms chart, and prominent AI Assistant card.
- **Today's Timetable**: Table & Time-Grid views, class/faculty/room filters, subject search, normal/affected/rescheduled legend, **Original vs Updated** comparison, and historical disrupted audit trail toggle.
- **AI Disruption Resolver**: Natural language input, example prompts, processing animation, optional Gemini API parsing with automatic rule-based NLP fallback, ambiguity/clarification handling, detailed change explanation card, independent clash validation checklist, and confirmation before commit.
- **Sequential Multi-Disruption Handling**: Always uses the **current updated timetable** as the starting point for subsequent disruptions and re-verifies previously rescheduled lectures.
- **Strict Resource & Clash Rules**: Uses only explicitly listed free periods, never invents faculty or rooms, never assigns lab sessions to regular classrooms, and prevents faculty, class, and room double-booking in backend validation logic.
- **Student Notice Generator**: Auto-generates concise notices + WhatsApp-ready drafts with one-click copy and notification history (transparently labeled as drafts — never claims messages were sent).
- **Live Demo Mode**: One-click **Run Live Demo** executes the full two-disruption scenario step-by-step and includes **Reset Demo**.
- **Persistence**: Built on Node.js native SQLite (`node:sqlite`, stored in `server/data/classrescue.db`).

## Quick Start

### Prerequisites
- Node.js **22.5+** (tested on v26.12.0 — uses built-in `node:sqlite`, no C++ compiler needed!)

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Optional Environment Variables
Copy `.env.example` to `.env` if you want to enable Gemini AI parsing:
```env
GEMINI_API_KEY=        # Optional; works 100% offline without a key
GEMINI_MODEL=gemini-2.5-flash
PORT=3001
```

### 3. Run Locally (Development)
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001`

### 4. Build & Run Production
```bash
npm run build
npm start
```
Production app serves both frontend and API on `http://localhost:3001`.

### 5. Run Automated Scenario Verification
```bash
npm run test:scenarios
```

## Architecture

- **`server/src/db.js`**: SQLite schema, exact initial seed dataset, state queries, and reset helper.
- **`server/src/parser.js`**: Optional Gemini REST API parser + deterministic rule-based NLP fallback + strict entity validation + clarification prompts.
- **`server/src/scheduler.js`**: Smart candidate generator, load-balanced faculty selection, lab-to-lab enforcement, and independent full-timetable clash validator.
- **`server/src/notifier.js`**: Standard & WhatsApp-formatted student notice generator.
- **`server/src/index.js`**: Express REST API with transactional commits and server-side re-validation before writing.
- **`client/src/`**: React + Vite + Tailwind CSS + Lucide React + Recharts SaaS dashboard UI.

