# LeadScout — B2B Business Lead Generation & Enrichment Platform

LeadScout is a full-stack B2B business lead generation web application built with the MERN stack (MongoDB, Express.js, React.js, Node.js). It enables sales, marketing, and business development teams to search for local businesses by industry keyword and geographical location, collect publicly available business records via OpenStreetMap, enrich contact details from public business websites, deduplicate entities accurately, and export structured CSV or Excel (`.xlsx`) datasets.

---

## 1. Problem Statement & Solution Overview

### Problem Statement
Sales and marketing teams routinely spend hours manually searching maps, directories, and company websites to assemble prospect lists with business names, addresses, phone numbers, email addresses, and social media profiles. Manual collection is slow, error-prone, and produces duplicate records.

### Proposed Solution
LeadScout automates the end-to-end B2B lead discovery workflow:
1. **Keyword & Location Resolution**: Maps plain-English business categories (e.g., *Dentists*, *Chartered Accountants*, *Software Companies*, *Manufacturers*, *Real Estate Agents*) into structured OpenStreetMap tags and resolves city/area/pincode boundaries via Nominatim.
2. **Permitted Public Data Acquisition**: Queries OpenStreetMap's Overpass API using a pluggable provider interface (`BaseProvider`), keeping every lead tagged with its exact data source and source URL.
3. **SSRF-Safe Website Enrichment**: Concurrently visits public homepages and Contact/About pages using Axios and Cheerio (respecting `robots.txt`, timeouts, size caps, and private-IP SSRF protections) to extract public email addresses, `tel:` phone numbers, and social profiles.
4. **Normalization & Deduplication**: Normalizes names, phones, addresses, and domains, preventing duplicate records via MongoDB unique indexes while preserving separate business branches.
5. **Analytics & CRM-Ready Export**: Provides real-time job progress (SSE + polling), server-side filtering/pagination, lead detail drawers, bookmarking, and formula-safe CSV & Excel XLSX exports.

---

## 2. Explicit Data Source & Requirement Transparency

The original problem statement asks for Google-sourced business data (ratings, review counts, Google Maps links) while prohibiting paid APIs and prohibiting bypassing CAPTCHAs, access restrictions, or rate limits.

LeadScout resolves this conflict transparently:
- **Initial Provider**: Uses **OpenStreetMap (Nominatim & Overpass API)** — free, open-source, and compliant (`© OpenStreetMap contributors, ODbL`).
- **Modular Provider Interface**: `BaseProvider` and `ProviderRegistry` decouple business search from the provider implementation, including an explicit `GooglePlacesPlaceholderProvider` ready for an authorized API integration if credentials and budget are approved later.
- **No Fabricated Data**: Google-specific fields (`rating`, `reviewCount`, `googleMapsUrl`) remain `null` and display as `Not Available` unless supplied by an authorized provider. Publicly extracted email addresses are never labeled as SMTP-verified deliverable emails.

---

## 3. Technology Stack

**Frontend (`client/`)**
- React 19 + Vite
- Tailwind CSS v4
- React Router DOM
- Axios (with `withCredentials` & double-submit CSRF headers)
- Lucide React icons
- Recharts (dashboard analytics)
- React Hot Toast

**Backend (`server/`)**
- Node.js (v22+) + Express.js (REST API + SSE)
- MongoDB Community Edition + Mongoose ODM
- Zod (request validation)
- Axios + Cheerio + optional gated Playwright fallback
- `p-limit` (enrichment concurrency control)
- `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `bcrypt`, `jsonwebtoken`
- `node-cron` (optional scheduled stale-lead refresh)
- `exceljs`, `json2csv` (formula-injection-safe exports)

---

## 4. Project Architecture & Folder Structure

```text
leadscout/
  client/
    src/
      components/
        common/         # Button, Badge, Card, ConfirmDialog, EmptyState, Pagination, Skeleton
        dashboard/      # KpiGrid, AnalyticsCharts, RecentActivity
        layout/         # AppShell, Sidebar, Topbar
        leads/          # LeadFilters, LeadsTable, LeadsWorkspace, LeadDetailDrawer, ExportModal
      context/          # AuthContext, NotificationContext
      hooks/            # useDebounce, useSearchJobStream
      pages/            # Overview, GenerateLeads, AllLeads, SavedLeads, SearchHistory, ExportHistory, Settings, Login, Register
      services/         # api.js, authService, searchService, leadService, dashboardService, exportService
      utils/            # formatters.js
      App.jsx
      main.jsx
  server/
    src/
      config/           # env.js, db.js, logger.js
      controllers/      # authController, searchController, leadController, dashboardController, exportController, settingsController
      jobs/             # searchJobRunner.js, scheduledRefresh.js
      middleware/       # authMiddleware, csrfMiddleware, errorHandler, rateLimiter, validateRequest
      models/           # User, Lead, SearchJob, SearchHistory, SavedLead, ExportHistory
      routes/           # authRoutes, searchRoutes, leadRoutes, dashboardRoutes, exportRoutes, settingsRoutes
      services/
        providers/      # BaseProvider, OpenStreetMapProvider, GooglePlacesPlaceholderProvider, CategoryMapper, ProviderRegistry
        enrichment/     # urlValidator (SSRF), robotsChecker, contactExtractor, jsRenderer, websiteEnricher
        deduplication/  # normalizer, deduplicator
        export/         # formulaSanitizer, csvExporter, excelExporter
      validators/       # Zod schemas
      utils/            # AppError, asyncHandler
      app.js
      server.js
    tests/
      unit/
      integration/
  .env.example
  .gitignore
  package.json
  README.md
```

---

## 5. Prerequisites (Windows Setup)

1. **Node.js (v20 LTS or v22+)**: Download from [nodejs.org](https://nodejs.org/). Verify in PowerShell:
   ```powershell
   node -v
   npm -v
   ```
2. **MongoDB Community Edition (v7 or v8)**: Install from [mongodb.com](https://www.mongodb.com/try/download/community). Ensure `mongod` is on your `PATH` or running as a Windows Service on `127.0.0.1:27017`.
3. **Code Editor**: VS Code or Antigravity.

---

## 6. Installation & Startup (Windows PowerShell)

1. **Open the `leadscout` folder** in VS Code / Antigravity terminal:
   ```powershell
   cd leadscout
   ```
2. **Create environment configuration**:
   ```powershell
   Copy-Item .env.example .env
   ```
   Update `JWT_SECRET` in `.env` with a strong random string (at least 32 characters).
3. **Install backend & frontend dependencies**:
   ```powershell
   npm --prefix server install
   npm --prefix client install
   ```
4. **Ensure MongoDB is running**:
   If MongoDB is not running as a Windows service, start a local instance in a separate terminal:
   ```powershell
   New-Item -ItemType Directory -Force -Path .mongo-data | Out-Null
   mongod --dbpath .mongo-data --port 27017 --bind_ip 127.0.0.1
   ```
5. **Start the Backend API** (Terminal 1):
   ```powershell
   npm --prefix server run dev
   ```
   The API runs on `http://localhost:5000`.
6. **Start the Frontend App** (Terminal 2):
   ```powershell
   npm --prefix client run dev
   ```
   Open `http://localhost:5173` in your browser, register an account, and start generating leads.

---

## 7. Environment Variables

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `production`, or `test` |
| `PORT` | `5000` | Express server port |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/leadscout` | MongoDB connection string |
| `JWT_SECRET` | *(required in prod)* | Secret key for JWT signing |
| `JWT_EXPIRES_IN` | `7d` | JWT expiration window |
| `COOKIE_SECURE` | `false` | Set `true` behind HTTPS in production |
| `OSM_USER_AGENT` | `LeadScout/1.0 ...` | Required User-Agent for Nominatim/Overpass compliance |
| `PROVIDER_RATE_LIMIT_MS` | `1100` | Minimum delay between OSM API requests |
| `ENRICHMENT_CONCURRENCY` | `4` | Concurrent website fetchers via `p-limit` |
| `ENRICHMENT_TIMEOUT_MS` | `8000` | HTTP request timeout per page |
| `ENRICHMENT_MAX_PAGES` | `3` | Max pages crawled per domain (homepage + contact/about) |
| `ENRICHMENT_MAX_BYTES` | `1572864` | 1.5 MB response cap per page |
| `ENABLE_PLAYWRIGHT_FALLBACK` | `false` | Optional headless fallback for JS-rendered SPAs |
| `ENABLE_SCHEDULED_REFRESH` | `false` | Enables `node-cron` background refresh |
| `VITE_API_URL` | `http://localhost:5000/api` | API base URL used by Vite client |

---

## 8. API Documentation

All protected endpoints require a valid HTTP-only `leadscout_token` cookie (plus `X-CSRF-Token` header matching the `XSRF-TOKEN` cookie on mutating requests) or `Authorization: Bearer <token>`.

### Authentication
- `GET /api/auth/csrf` — Issues a CSRF token cookie.
- `POST /api/auth/register` — Register a new user (`name`, `email`, `password`).
- `POST /api/auth/login` — Authenticate and set HTTP-only JWT cookie.
- `POST /api/auth/logout` — Clear authentication cookie.
- `GET /api/auth/me` — Return the current authenticated user.
- `PATCH /api/auth/preferences` — Update profile name and search defaults.

### Lead Search & Background Jobs
- `POST /api/search` — Start background search job (`keyword`, `location`, `areaOrPincode`, `maxLeads`, `enableEnrichment`). Returns `202` with `job`.
- `GET /api/search/:jobId/status` — Returns JSON job status (or SSE stream when `?stream=true` or `Accept: text/event-stream`).
- `POST /api/search/:jobId/cancel` — Requests cancellation of an active search job.
- `GET /api/search/history` — Paginated search history for the current user.
- `GET /api/search/categories` — Returns supported category keyword mappings.

### Leads Management
- `GET /api/leads` — Server-side paginated & filtered leads (`page`, `limit`, `search`, `category`, `city`, `hasEmail`, `hasPhone`, `hasWebsite`, `savedOnly`, `minRating`, `sortBy`, `sortOrder`, `searchJobId`).
- `GET /api/leads/:id` — Detailed lead record.
- `PATCH /api/leads/:id` — Update editable lead fields.
- `DELETE /api/leads/:id` — Delete a single lead.
- `POST /api/leads/bulk-delete` — Delete up to 200 selected leads (`ids`).
- `DELETE /api/leads/all` — Delete all leads owned by the current user.
- `POST /api/leads/:id/enrich` — Re-run SSRF-safe website enrichment on a single lead.
- `POST /api/leads/:id/save` — Toggle bookmark or update `notes`.

### Analytics, Settings & Exports
- `GET /api/dashboard/stats` — Aggregated KPIs, city/industry counts, completeness breakdown, recent searches, and recent leads.
- `POST /api/export/csv` — Generate and download formula-sanitized CSV (`scope`, `columns`, `selectedIds`, `filters`).
- `POST /api/export/excel` — Generate and download formatted Excel `.xlsx` workbook.
- `GET /api/export/history` — Paginated export audit history.
- `GET /api/settings/providers` — List registered data providers and capabilities.

---

## 9. Running Tests

With MongoDB running locally on `127.0.0.1:27017`:

```powershell
cd leadscout\server
npm test
```

Tests cover:
- **Unit tests**: Category mapping, SSRF URL & redirect validation, `robots.txt` parsing, email/phone/social extraction, phone/name normalization, branch-preserving deduplication, formula-injection-safe CSV/XLSX generation, and OSM provider normalization & error handling.
- **Integration tests**: Full Express + MongoDB lifecycle including auth, CSRF enforcement, cross-user isolation, background search job execution, filtering, pagination, bookmarking, dashboard stats, and file exports.

---

## 10. Known Limitations & Compliance Considerations

1. **OpenStreetMap Data Coverage**: Completeness depends on community-contributed OSM tags in the target city. In many regions, phone numbers or websites are less densely tagged in OSM than in commercial directories; consequently, meeting the 80% phone/address or 40% email/website benchmarks depends on local OSM density and whether businesses publish websites with contact details.
2. **Public Overpass & Nominatim Rate Limits**: Public OSM endpoints enforce strict rate limits (~1 req/sec on Nominatim and query concurrency limits on Overpass). Large batches or rapid consecutive searches may be queued or throttled by upstream public servers.
3. **Email Verification**: Extracted emails reflect public website text / `mailto:` links and are **not** SMTP-verified for deliverability.
4. **JavaScript-Heavy Sites**: Standard Axios/Cheerio enrichment handles static and server-rendered websites cleanly; SPAs that render contacts purely client-side require `ENABLE_PLAYWRIGHT_FALLBACK=true` with Playwright browser binaries installed.
5. **Compliance**: Respects `robots.txt`, avoids login-protected routes, includes SSRF protection against private/internal IP ranges, isolates user data by `userId`, and includes no automated cold emailing or SMS features.

