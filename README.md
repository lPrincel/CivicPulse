# CivicPulse

CivicPulse is a full-stack web app for reporting local civic hazards and tracking municipal repairs. Visitors land on a public home page with live recent reports and can browse the issues feed and map without logging in; signed-in citizens submit geo-tagged reports with optional photos, check for nearby duplicates, upvote existing issues, and track status updates in real time. Administrators triage incoming tickets in a centered single-column dispatch queue with a focus detail modal (`OPEN` → `IN_PROGRESS` → `RESOLVED` or `REJECTED`).

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, Axios, Leaflet, Lucide React
- **Backend:** Node.js, Express 5, Mongoose 9, Zod, Multer, Helmet, `express-rate-limit`, `jsonwebtoken`
- **Database:** MongoDB (with `2dsphere` geospatial and `$text` search indexes)
- **Optional AI:** Google Gemini via `@google/genai` (falls back to deterministic keyword rules when unconfigured or unreachable)

## Core Features

- **Public landing page & auth:** Unauthenticated visitors land on a Home page showing live recent reports from the API and navigate between `Home`, `Issues`, `Map`, and `Sign in` (a two-column login/sign-up screen with citizen-only registration).
- **Citizen reporting:** Submit hazard descriptions, street addresses, and real `[lng, lat]` coordinates (via browser GPS or clickable map pin). Server checks for active same-category duplicates within a configurable radius and lets citizens upvote existing issues to raise priority.
- **Admin status workflow:** Centered single-column triage queue with a focus detail modal (`Prev`/`Next` stepping, Escape/backdrop close), status tabs, search/filter/sort controls, pagination, and strict state-machine transitions (`OPEN → IN_PROGRESS | REJECTED`, `IN_PROGRESS → RESOLVED | REJECTED`) recorded in a `statusHistory` audit trail. Rejections require a reason note in the UI.
- **Map view:** Interactive Leaflet map backed by OpenStreetMap tiles showing real GeoJSON coordinates, a configurable radius filter (`GET /api/issues/nearby`), and DOM-safe popups.
- **Photo upload:** Multipart upload (`POST /api/issues/upload`) allowing JPEG, PNG, and WebP files up to 5 MB with magic-byte validation, UUID filenames, and local disk `/uploads` storage (switchable via env vars to Cloudinary or S3).
- **Live updates:** Authenticated Server-Sent Events stream (`GET /api/issues/stream` using `Authorization: Bearer` headers) that pushes issue creation, status changes, AI enrichment results, upvotes, and deletions without leaking reporter emails or voter lists.

## API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server and MongoDB connection status |
| `POST` | `/api/auth/register` | Public | Create a citizen account |
| `POST` | `/api/auth/login` | Public | Sign in and receive a Bearer JWT |
| `GET` | `/api/auth/me` | Authenticated | Get the signed-in user profile |
| `GET` | `/api/issues` | Public / Auth | Paginated, filtered, sorted issue list with KPI stats |
| `GET` | `/api/issues/nearby` | Public / Auth | Nearby issues sorted by distance (`$geoNear`) |
| `GET` | `/api/issues/analytics` | Admin | KPI totals and category/urgency breakdowns |
| `GET` | `/api/issues/stream` | Authenticated | Real-time SSE stream (`Authorization: Bearer` header) |
| `GET` | `/api/issues/:id` | Public / Auth | Single issue with populated `statusHistory` |
| `POST` | `/api/issues` | Authenticated | Create a new GeoJSON hazard report |
| `POST` | `/api/issues/upload` | Authenticated | Upload a hazard photo (JPEG/PNG/WebP, max 5 MB) |
| `POST` | `/api/issues/triage` | Authenticated | Preview AI or fallback triage classification |
| `POST` | `/api/issues/check-duplicate` | Authenticated | Check for active same-category issues nearby |
| `POST` | `/api/issues/:id/upvote` | Authenticated | Toggle/add/remove an upvote (1 per user) |
| `PATCH` | `/api/issues/:id/status` | Admin | Transition issue status with optional audit note |
| `DELETE` | `/api/issues/:id` | Owner / Admin | Delete an issue report |

## Local Setup

Prerequisites: Node.js 20+ and a running MongoDB instance.

### 1. Backend

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env` and set `MONGO_URI` and a `JWT_SECRET` of at least 32 characters (you can leave `GEMINI_API_KEY` blank to use the deterministic fallback classifier). Include a database name in `MONGO_URI` (for example `/civicpulse` before `?`) so MongoDB Atlas does not default to `test`. If a `mongodb+srv://` URI fails with `querySrv ETIMEOUT`, switch your system DNS to `8.8.8.8` / `1.1.1.1` or use Atlas's standard non-SRV `mongodb://` URI.

Seed 21 sample issues (15 across Jaipur including Ram Nagar / Sodala, plus 6 around NIT Jalandhar / GT Road) and 2 dev accounts (refuses to run when `NODE_ENV=production`), then start the API:

```bash
npm run seed
npm run dev
```

Default seeded dev accounts (override with `SEED_CITIZEN_PASSWORD` / `SEED_ADMIN_PASSWORD`):
- Citizen: `citizen@civicpulse.org` / `citizen123`
- Admin: `admin@cityhall.gov` / `admin123`

The API runs on `http://localhost:5000`.

### 2. Frontend

In a second terminal:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

The app runs on `http://localhost:5173`.
