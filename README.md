# AI-Assisted DevOps Incident & Service Health Tracker

A full-stack MERN application built to help engineering teams ingest, deduplicate, triage, and resolve production incidents with AI-assisted root-cause recommendations.

## Problem Solved & Core Workflows
During production outages, engineering teams often face duplicate alert spam and slow manual error diagnosis. This application provides:
1. **Automated Webhook Ingestion & Deduplication (`POST /api/webhooks/alert`):** External services (or the dashboard's one-click **Simulate Webhook** bar) send alert payloads. Active duplicate alerts on the same service increment an occurrence counter (`Occurred 2x`) instead of creating duplicate cards.
2. **Manual Incident Reporting & Dual Validation:** Engineers can log incidents manually with frontend field checks and backend Mongoose schema constraints.
3. **AI Root-Cause & Fix Triage (`POST /api/incidents/:id/analyze`):** Integrates with OpenRouter AI to generate concise root-cause and remediation advice stored directly on the incident.
4. **Lifecycle Tracking, MTTR & Post-Mortems:** Tracks `Open` → `Investigating` → `Resolved`, calculates Mean Time to Resolve (MTTR) in minutes, and generates a one-click Markdown Post-Mortem report.

## Technologies Used
- **Frontend:** React.js (Vite), Axios, CSS3
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **AI Integration & Tooling:** OpenRouter API, Frigga Code0 VS Code Extension

## Application Architecture
```text
frigga-incident-tracker/
├── client/                  # React (Vite) Frontend
│   └── src/
│       ├── components/      # Modular UI components (IncidentCard.jsx)
│       ├── services/        # Centralized Axios API client (api.js)
│       ├── App.jsx          # Main dashboard, metrics, filters & form validation
│       └── App.css          # Slate-blue responsive theme
├── server/                  # Node.js + Express Backend
│   ├── config/db.js         # MongoDB connection setup
│   ├── controllers/         # CRUD, webhook deduplication, AI triage & MTTR logic
│   ├── models/Incident.js   # Mongoose schema & validation rules
│   ├── routes/              # Express REST route mappings
│   ├── server.js            # Express app, security middleware & sample data seeder
│   └── test-api.js          # Automated API & database integration tests
└── README.md
```

## Setup & Installation Instructions

### Prerequisites
- Node.js (v18+ or v20+)
- MongoDB (local instance on `127.0.0.1:27017` or MongoDB Atlas URI)
- OpenRouter API Key (free tier at https://openrouter.ai)

### 1. Clone the Repository
```bash
git clone https://github.com
cd Frigga-incident-tracker
```

### 2. Configure & Start the Backend
```bash
cd server
npm install
cp .env.example .env
# Edit .env and add your MONGO_URI and OPENROUTER_API_KEY
npm start
```
*(Note: On first startup with an empty database, the server automatically seeds 3 realistic sample incidents for immediate testing.)*

### 3. Configure & Start the Frontend
Open a second terminal in the root directory:
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### 4. Run Automated API Tests
```bash
cd server
npm test
```

## AI Development Experience (Code0)

I used the **Frigga Code0 VS Code Extension** throughout development and independently verified every AI suggestion before applying it:

1. **Backend Security & Payload Audit (`@Security Reviewer`):**
   - *How Code0 Helped:* Flagged unrestricted JSON body sizes, open CORS defaults, and missing string-type validation on `POST /api/webhooks/alert`.
   - *Independent Verification:* Rejected Code0's suggestion to move error-handling middleware above routes (since Express requires error handlers after routes) and confirmed `{ timestamps: true }` already provides `createdAt`.
   - *Outcome:* Added `express.json({ limit: '10kb' })`, origin-restricted CORS, and strict `typeof === 'string'` checks.
2. **Schema Validation & Bug Diagnosis:**
   - *How Code0 Helped:* Assisted in tracing a Mongoose validation failure during initial data seeding where `severity` enum values mismatched incoming payloads.
   - *Independent Verification:* Inspected `server/models/Incident.js` directly, corrected the `severity` enum (`['Low', 'Medium', 'High', 'Critical']`), and verified automatic seeding on server startup.
   - *Outcome:* Clean startup seeding and accurate HTTP `400` validation responses.
3. **Automated API Integration Testing (`@Test Writer`):**
   - *How Code0 Helped:* Generated an `axios`-based integration test script (`server/test-api.js`) covering health checks, validation errors, webhook deduplication, and deletion.
   - *Independent Verification:* Refactored the script to bind dynamically via `server.address().port` with `proxy: false` to prevent local Windows IPv6/proxy timeout issues, and verified all 4 assertions pass against MongoDB.
   - *Outcome:* Reproducible single-command verification (`npm test`).

## Known Limitations
- **Authentication:** Currently single-workspace without user login/JWT roles so evaluators can test all workflows immediately without creating accounts.
- **Free AI Rate Limits:** Uses `openrouter/free`, which may occasionally experience brief rate limits during heavy consecutive requests.
## Screenshots

### 1. Live Incident Dashboard & Service Health Overview
![Dashboard Overview](./screenshots/dashboard1.png)

### 2. AI Root-Cause Triage & Post-Mortem Workflow
![AI Root-Cause Triage](./screenshots/dashboard2.png)

### 3. GuideLines to USe
![AI Root-Cause Triage](./screenshots/GuidelinesToUse.png)
