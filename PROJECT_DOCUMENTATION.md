# LeadScout — Complete Technical & Theoretical Project Documentation

---

## Part 1: Step-by-Step Run Commands (Windows PowerShell)

### Prerequisites
Verify Node.js (`v20+` / `v22+`), npm, and MongoDB Community Edition (`mongod`) are installed:
```powershell
node -v
npm -v
mongod --version
```

### Step 1 — Navigate to the Project Root
```powershell
cd c:\Users\Admin\OneDrive\Documents\Desktop\project\leadscout
```

### Step 2 — Create Environment File (Optional for Development, Required for Production)
`server/src/config/env.js` supplies safe local development defaults, or you can create `.env` from `.env.example`:
```powershell
Copy-Item .env.example .env
```
In production (`NODE_ENV=production`), set `JWT_SECRET` in `.env` to a random string of at least 32 characters.

### Step 3 — Install Dependencies (First-Time Setup)
*(Already installed in this workspace; run again only if cloning fresh)*
```powershell
npm run install:all
```
Or individually:
```powershell
npm --prefix server install
npm --prefix client install
```

### Step 4 — Start MongoDB (Terminal 1)
If MongoDB is not already running as a Windows Service on port `27017`:
```powershell
cd c:\Users\Admin\OneDrive\Documents\Desktop\project\leadscout
New-Item -ItemType Directory -Force -Path .mongo-data | Out-Null
mongod --dbpath .mongo-data --port 27017 --bind_ip 127.0.0.1
```
Keep this terminal open while using LeadScout.

### Step 5 — Start the Backend API Server (Terminal 2)
```powershell
cd c:\Users\Admin\OneDrive\Documents\Desktop\project\leadscout
npm run dev:server
```
- Runs `node --watch src/server.js` on `http://localhost:5000`.
- Health check endpoint: `http://localhost:5000/api/health`.

### Step 6 — Start the Frontend Dev Server (Terminal 3)
```powershell
cd c:\Users\Admin\OneDrive\Documents\Desktop\project\leadscout
npm run dev:client
```
- Runs Vite on `http://localhost:5173`.
- Proxies `/api/*` requests to `http://127.0.0.1:5000`.
- Open `http://localhost:5173` in Chrome/Edge, click **Create an account**, and start searching.

### Optional Commands (Testing & Production Build)
Run unit and integration tests (requires MongoDB running on `127.0.0.1:27017`):
```powershell
cd c:\Users\Admin\OneDrive\Documents\Desktop\project\leadscout
npm run test:server
```
Build the production React bundle:
```powershell
cd c:\Users\Admin\OneDrive\Documents\Desktop\project\leadscout
npm run build:client
```
Run the backend in non-watch mode:
```powershell
npm run start:server
```

---

## Part 2: Theoretical Foundations & System Architecture

### 1. Problem Domain & Requirement Conflict Resolution
B2B lead generation requires assembling structured business profiles (name, category, address, phone, email, website, social profiles) for a target industry and geography.

A key architectural conflict arises when a specification asks for Google Maps/GMB data (ratings, review counts, GMB links) while prohibiting paid APIs and prohibiting bypassing CAPTCHAs, access controls, or rate limits:
- **Legal & Technical Boundary**: Scraping proprietary maps/directories violates Terms of Service and triggers anti-bot defenses.
- **Architectural Resolution**:
  1. **Strategy / Adapter Pattern (`BaseProvider` + `ProviderRegistry`)**: Business discovery is abstracted behind a common interface (`geocodeLocation`, `searchBusinesses`) in `server/src/services/providers/BaseProvider.js`.
  2. **OpenStreetMap Initial Provider**: `OpenStreetMapProvider` queries public Nominatim and Overpass APIs under the Open Database License (ODbL) with proper `User-Agent` identification and rate limiting (`>= 1100ms` between requests).
  3. **Provenance & Honesty**: Every lead records `dataSource`, `sourceBusinessId`, and `sourceUrl`. Fields unavailable in OSM (`rating`, `reviewCount`, `googleMapsUrl`) stay `null` (`Not Available`), and `GooglePlacesPlaceholderProvider` documents where an authorized paid integration plugs in later.

---

### 2. High-Level Layered Architecture

LeadScout uses a **monorepo** (`client/` + `server/`) with strict separation of concerns:

```text
+-------------------------------------------------------------------+
|                        React Frontend (Vite)                      |
|  Pages -> Components -> Context (Auth/Notifications) -> Axios/SSE |
+---------------------------------+---------------------------------+
                                  | HTTP + Cookies + X-CSRF-Token
                                  v
+-------------------------------------------------------------------+
|                      Express REST API Layer                       |
|  Helmet / CORS / Rate Limit / CSRF / Auth JWT / Zod Validation    |
+---------------------------------+---------------------------------+
                                  |
         +------------------------+------------------------+
         v                        v                        v
+----------------+      +------------------+     +------------------+
|  Controllers   | ---> | Background Jobs  |     |  Export Engine   |
| (HTTP Mapping) |      | (searchJobRunner)|     | (CSV / ExcelJS)  |
+--------+-------+      +--------+---------+     +------------------+
         |                       |
         |        +--------------+--------------+
         |        v              v              v
         |  +-----------+  +-----------+  +-------------+
         |  | Providers |  | Enricher  |  | Deduplicator|
         |  | (OSM/Tag) |  | (SSRF/DOM)|  | (Haversine) |
         |  +-----------+  +-----------+  +-------------+
         |                       |
         v                       v
+-------------------------------------------------------------------+
|                  MongoDB + Mongoose ODM Layer                     |
|  User | Lead | SearchJob | SearchHistory | SavedLead | ExportHist |
+-------------------------------------------------------------------+
```

**Why this separation matters:**
- **Controllers** only translate HTTP requests/responses and invoke services.
- **Validators (Zod)** enforce schema constraints at the API boundary before business logic runs.
- **Services** are pure, modular units testable with mocked HTTP/DNS dependencies without spinning up an HTTP server.

---

### 3. Data Acquisition Pipeline Theory

#### Stage 1: Semantic Category Mapping (`CategoryMapper.js`)
OpenStreetMap uses key-value tag taxonomies (`amenity=dentist`, `office=accountant`, `man_made=works`, `office=estate_agent`) rather than free-text categories.
- **Singularization & Normalization**: Converts plural user terms (`"Dentists"` -> `"dentist"`) and matches against an industry dictionary.
- **Multi-Tag Union**: A single business type can appear under multiple OSM schemas (e.g., dentists may be tagged `amenity=dentist` or `healthcare=dentist`; IT firms may appear as `office=it`, `office=software`, or `office=company` filtered by name).
- **Safe Regex Fallback**: Unmapped keywords sanitize regex metacharacters to prevent Overpass QL injection and search `name~"<token>",i` across commercial keys (`amenity`, `office`, `shop`, `craft`, `industrial`, `healthcare`).

#### Stage 2: Spatial Geocoding & Overpass Querying (`OpenStreetMapProvider.js`)
1. **Nominatim Geocoding**: Resolves `areaOrPincode + location` (falling back to `location` if needed) into coordinates, bounding box `[south, north, west, east]`, and OSM relation/way ID.
2. **Overpass Area vs. Bounding Box / Radius**:
   - Administrative relations map to Overpass area IDs via the OSM convention `areaId = 3600000000 + osmId`.
   - If the area query returns fewer than 5 results or the location is a point/small neighborhood (`latSpan < 0.08°`), it falls back to an `around:radiusMeters,lat,lon` spatial query.
   - `out center tags <limit>` retrieves centroid coordinates even for polygon features (`way` and `relation`).
3. **Mirror Redundancy**: Queries primary `overpass-api.de` and automatically fails over to active public mirrors (`maps.mail.ru`, `overpass.private.coffee`) on `406`/`502`/`504` responses.

---

### 4. Website Enrichment Engine & Security Theory (`services/enrichment/`)

#### SSRF (Server-Side Request Forgery) Defense (`urlValidator.js`)
Fetching user- or directory-supplied URLs from a backend server introduces SSRF risk (attackers pointing URLs at `127.0.0.1`, `169.254.169.254` cloud metadata, or internal LAN hosts). LeadScout enforces defense-in-depth:
1. **Scheme Allowlist**: Permits only `http:` and `https:`; blocks `file:`, `javascript:`, `data:`, `ftp:`.
2. **Credential & Hostname Filtering**: Rejects embedded `user:pass@` URLs and internal suffixes (`.local`, `.internal`, `.localhost`, `localhost`).
3. **DNS Resolution Inspection**: Resolves all A/AAAA records (`dns.lookup(..., { all: true })`) and validates every IP against private/reserved CIDR ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `169.254.0.0/16`, `100.64.0.0/10`, `::1`, `fc00::/7`, `fe80::/10`, `::ffff:*`).
4. **Redirect Hop Validation**: Disables Axios automatic redirects (`maxRedirects: 0`) and manually follows up to 3 redirect hops, re-running DNS/IP validation on every `Location` target to defeat redirect-based SSRF.

#### Ethical Crawling & DOM Extraction (`robotsChecker.js`, `contactExtractor.js`)
- **`robots.txt` Compliance**: Parses `User-agent: *` `Disallow:` rules and caches per origin for 15 minutes.
- **Bounded Crawling**: Caps response bodies (`1.5 MB`), request timeouts (`8s`), exponential-backoff retries (2 retries on `429`/`502`/`503`/`504`), concurrency (`p-limit(4)`), and pages per domain (`3`: homepage + up to 2 Contact/About pages).
- **Contact Extraction**:
  - Parses `<a href="mailto:...">` and `<a href="tel:...">`.
  - Strips `<script>`, `<style>`, `<noscript>`, `<template>` and inserts whitespace between HTML tags (`html.replace(/</g, ' <')`) before running email regex on visible text, preventing adjacent tags (`<td>email@x.com</td><td>Call</td>`) from corrupting extracted addresses.
  - Filters non-business noise (image extensions like `@2x.png`, `noreply@`, `example.com`, social share intents `/sharer`).
  - Records `sourceUrl` on every extracted email, phone, and social profile for full auditability.

---

### 5. Normalization & Branch-Preserving Deduplication (`services/deduplication/`)

#### Normalization (`normalizer.js`)
- **Business Names**: Lowercases, converts `&` to `and`, strips punctuation and legal entity suffixes (`pvt`, `private`, `ltd`, `limited`, `llp`, `inc`, `llc`, `corp`) into `normalizedName` while keeping display `businessName` intact.
- **Phone Numbers**: Strips non-digits and normalizes common `0` or `+91` prefixes on 11/12-digit numbers into `normalizedPhone`.
- **Completeness Score**: Computes a 0–100% score across 10 attributes (`businessName`, `category`, `fullAddress`, `city`, `phone`, `website`, email, social link, `businessHours`, coordinates).

#### Deduplication & Haversine Distance (`deduplicator.js`)
Naively deduplicating by phone number or website domain causes false merges when distinct branches of a chain (e.g., *Apollo Dental Pune* vs. *Apollo Dental Mumbai*) share a corporate hotline or website. LeadScout avoids this using a multi-factor entity rule:
1. **Primary Identity**: Exact `(userId, dataSource, sourceBusinessId)` unique compound index in MongoDB.
2. **Secondary Entity Match**: Requires `normalizedName` equality **AND** either:
   - Matching `normalizedAddress`, OR
   - Geographical proximity `<= 150 meters` calculated via the **Haversine formula**:
     $$d = 2R \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)}\right)$$
   - Or same `(city + normalizedPhone)` when addresses do not conflict and coordinates are not `> 300m` apart.
3. **Non-Destructive Merge**: Preserves existing non-null contact attributes while filling missing fields and unioning discovered email arrays.

---

### 6. Asynchronous Job Processing & Real-Time Streaming (`searchJobRunner.js`)
Collecting and enriching 50–100 businesses can take 30–180 seconds, which exceeds standard HTTP request timeouts.
- **Asynchronous Pattern (`202 Accepted`)**: `POST /api/search` persists a `SearchJob` document, triggers `runSearchJob` via `setImmediate`, and returns the job ID immediately.
- **7-Stage State Machine**: `searching` -> `collecting` -> `enriching` -> `cleaning` -> `deduplicating` -> `saving` -> `completed`/`partial`/`failed`/`cancelled`.
- **Server-Sent Events (SSE) with Polling Fallback**: `GET /api/search/:jobId/status?stream=true` streams live `EventEmitter` updates (`text/event-stream`), and the frontend hook `useSearchJobStream` falls back to 1.5s polling if SSE disconnects.
- **Cooperative Cancellation**: `POST /api/search/:jobId/cancel` sets `cancelRequested: true` in MongoDB and triggers `AbortController.abort()` on active Axios requests.

---

### 7. Authentication, Authorization & Export Security

#### Cookie JWT + Double-Submit CSRF
- Passwords hashed with `bcrypt` (12 salt rounds).
- JWT signed with `HS256` and stored in an `httpOnly`, `SameSite=Lax` cookie (`leadscout_token`) so client JavaScript cannot read the auth token (mitigating XSS token theft).
- Because cookies are sent automatically by browsers on cross-site requests, `csrfMiddleware.js` issues a non-httpOnly `XSRF-TOKEN` cookie and verifies via `crypto.timingSafeEqual` that mutating cookie-authenticated requests include a matching `X-CSRF-Token` header.
- **Multi-Tenant Data Isolation**: Every `Lead`, `SearchJob`, `SearchHistory`, `SavedLead`, and `ExportHistory` query filters by `userId: req.user._id`.

#### Formula Injection Sanitization (`formulaSanitizer.js`)
When CSV or Excel files are opened in Excel/LibreOffice, cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` can execute arbitrary DDE formulas. `sanitizeSpreadsheetCell` detects leading control/formula characters (`/^[\s\u0000-\u001F]*[=+\-@\t\r]/`) and prefixes them with `'` in both `json2csv` and `ExcelJS` outputs.

---

### 8. Database Schema & Indexing Summary (`server/src/models/`)

| Collection | Key Purpose | Critical Indexes |
|---|---|---|
| `User` | Account credentials & search defaults | `email` (unique) |
| `Lead` | Enriched business records & provenance | `{ userId, dataSource, sourceBusinessId }` (unique), `{ userId, city, category }`, `{ userId, websiteDomain, normalizedName }`, `{ userId, primaryEmail }`, `{ userId, createdAt: -1 }` |
| `SearchJob` | Real-time pipeline state, metrics, cancellation | `{ userId, createdAt: -1 }`, `status` |
| `SearchHistory` | Immutable log of finished/failed/cancelled runs | `{ userId, createdAt: -1 }`, `searchJobId` |
| `SavedLead` | User bookmarks + outreach notes | `{ userId, leadId }` (unique) |
| `ExportHistory` | Audit trail of CSV/XLSX downloads & columns | `{ userId, createdAt: -1 }` |

---

### 9. Verification Summary

- **Automated Unit & Integration Tests (`npm run test:server`)**: 15/15 tests passed against MongoDB (`127.0.0.1:27017`), covering category mapping, SSRF IP/redirect blocking, `robots.txt` parsing, contact extraction, normalization, branch-preserving deduplication, formula-injection-safe CSV/XLSX exports, provider error handling, and full authenticated API isolation/CRUD.
- **Frontend Build (`npm run build:client`)**: Production Vite + Tailwind bundle builds cleanly with 0 errors.
- **Live OpenStreetMap Smoke Test**: Verified live geocoding, Overpass mirror failover, website enrichment, completeness scoring, dashboard aggregation, and CSV export on `Dentists in Pune`.
