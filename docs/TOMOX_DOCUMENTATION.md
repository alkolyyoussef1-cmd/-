# TOMOX (توموكس) — Architecture, API, Deployment & Operations Guide

## 1. Implemented Architecture
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 (RTL/LTR Arabic, English, Turkish; Dark/Light themes).
- **Backend & Realtime Server**: Node.js + Express (`server.ts`) + WebSockets (`ws` on `/ws`) for real-time chat, presence, typing indicators, live voice room sync, and WebRTC signaling.
- **Database & Auth**: Firebase Authentication (Google Sign-In out of the box; Email/Password & Phone UI ready for Firebase Console enablement) + Cloud Firestore (`firebase-blueprint.json` + hardened `firestore.rules`) + Firebase Admin SDK (`verifyIdToken` on `/api/auth/verify`).
- **Domain Engine**: `src/lib/tomoxEngine.ts` (Levels 1–530 XP curve, configurable 10–15% commission splitting, anti-cheat balanced family scoring, withdrawal state machine, input validation), unit-tested in `src/lib/tomoxEngine.test.ts`.

## 2. Backend REST & WebSocket API
### REST Endpoints
- `GET /api/health` — Returns service health and server timestamp.
- `GET /api/payments/status` — Reports whether `STRIPE_SECRET_KEY` / `MOYASAR_SECRET_KEY` are configured (`liveTopUpsEnabled: boolean`).
- `GET /api/rtc/config` — Returns STUN/TURN ICE servers for WebRTC 1-to-1 calls.
- `POST /api/auth/verify` — Verifies `Authorization: Bearer <Firebase ID Token>` via `firebase-admin` and returns `{ uid, email, emailVerified, isBootstrappedAdmin }`.

### WebSocket Events (`/ws`)
- `auth:hello` — Registers connected user UID & display name, broadcasts `presence:list`.
- `chat:message` / `chat:typing` — Real-time conversation messaging and typing notifications.
- `voice_room:join` / `voice_room:leave` / `voice_room:chat` / `voice_room:gift` — Live voice room state & chat sync.
- `rtc:call_invite` / `rtc:call_accept` / `rtc:call_reject` / `rtc:call_end` / `rtc:offer` / `rtc:answer` / `rtc:ice` — WebRTC peer-to-peer signaling.

## 3. External Services & Required Credentials
Configure the following in your environment secrets (`.env.example`) before enabling live external services:
1. **Firebase Console Providers (Optional beyond Google Sign-In)**:
   - Enable Email/Password, Phone, and Apple Sign-In in Firebase Console -> Authentication -> Sign-in method.
2. **Payment Processing (Required for live top-ups & automated payouts)**:
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, or `MOYASAR_SECRET_KEY`.
3. **WebRTC TURN Server (Recommended for strict NATs)**:
   - `TURN_SERVER_URL`, `TURN_SERVER_USERNAME`, `TURN_SERVER_CREDENTIAL`.
4. **Web Push Notifications**:
   - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`.

## 4. Known Limitations
- Live card top-ups and automated payout transfers are intentionally disabled until a payment provider key (`STRIPE_SECRET_KEY` or `MOYASAR_SECRET_KEY`) is configured; withdrawals remain in `submitted` status until reviewed by an Admin.
- In-app seeded initial data (`src/data/seedData.ts`) provides initial social context and is separated from real Firestore records.
- Email/Password and Phone authentication show Firebase Console activation instructions if those providers are not yet enabled in the Firebase project.

## 5. Deployment, Backup & Recovery
- **Build & Start**:
  - `npm run build`
  - `npm start` (`tsx server.ts` on port `3000`)
- **Firestore Rules Deployment**:
  - `npx eslint firestore.rules`
  - Deploy via Firebase CLI (`firebase deploy --only firestore:rules`) or AI Studio `DeployRules`.
- **Backup & Recovery**:
  - Enable scheduled Cloud Firestore managed exports (`gcloud firestore export gs://<backup-bucket>`) on a daily schedule.
  - Retain `firebase-blueprint.json`, `firestore.rules`, and exported transaction ledgers (`Admin Dashboard -> Financial CSV export`) in versioned encrypted backups.
