# Frigga-incident-tracker
## AI Development Experience (Code0)

During development, I used the **Frigga Code0 VS Code Extension** to assist with architecture planning, security auditing, debugging, and testing.

### Activity 1: Backend Security & Input Validation Audit
- **How Code0 Helped:** Used Code0's `@Security Reviewer` agent to inspect `server.js`, `Incident.js`, and `incidentController.js`. It flagged missing JSON body size limits (`express.json`), unrestricted wildcard CORS settings, and missing string-type validation in the webhook ingestion endpoint (which could allow NoSQL injection).
- **What I Independently Verified:** Reviewed Express.js middleware execution rules and verified that error-handling middleware must remain **after** route definitions (rejecting an AI suggestion to move it above routes) and confirmed `{ timestamps: true }` already generates `createdAt` automatically.
- **Outcome:** Added `express.json({ limit: '10kb' })`, configured origin-restricted CORS, and added strict `typeof === 'string'` validation on `POST /api/webhooks/alert`.
