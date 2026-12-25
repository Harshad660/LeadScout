# LeadScout — Simple Project Overview & Resume Guide

> **Note:** Everything below is explained in plain, everyday language from a **user's point of view**, so anyone (non-technical reviewers, teachers, recruiters, or teammates) can immediately understand what LeadScout does.

---

## 1. What is the Purpose of the Project?

Finding potential business customers (called **leads**) is usually slow, boring, and repetitive. Sales teams, marketers, freelancers, and small business owners often spend hours jumping between maps, directories, and company websites just to copy down a business's name, phone number, email, address, and social links into a spreadsheet — and they often end up with duplicate entries.

**The purpose of LeadScout is to automate that entire process.**

Instead of searching one business at a time by hand, a user simply tells LeadScout *what kind of business* they are looking for (for example, `"Dentists"`, `"Software Companies"`, or `"Chartered Accountants"`) and *where* (for example, `"Pune"` or `"Bengaluru"`), and LeadScout collects, cleans, enriches, removes duplicates from, and organizes those business contacts into one ready-to-export dashboard.

---

## 2. About the Project

**LeadScout** is a full-stack B2B (Business-to-Business) lead generation web application built using the **MERN stack** (MongoDB, Express.js, React.js, Node.js).

Here is what happens behind the scenes when a user uses it:
1. A user signs up and logs into their own private workspace (so nobody else can see their saved leads).
2. The user enters a **business keyword** (e.g., *Dentists*), a **city/location** (e.g., *Pune*), an optional **area or pincode** (e.g., *Baner* or *411045*), and how many leads they want (5 to 200).
3. LeadScout converts the search into OpenStreetMap queries (using **Nominatim** to find the city/area and **Overpass API** to gather businesses — with an automatic **Nominatim fallback** if Overpass servers are busy or down).
4. If the user turns on website enrichment, LeadScout safely visits each business's public website (homepage plus Contact/About pages) to find public email addresses, phone numbers, and social media links (Facebook, Instagram, LinkedIn, Twitter/X).
5. It cleans up phone numbers and company names, **removes duplicate records without merging separate branches**, scores how complete each lead is (0%–100%), and saves everything to MongoDB.
6. While this runs in the background, the user watches a **live 7-step progress tracker** (and can cancel anytime).
7. Afterward, the user can browse, search, filter, edit, bookmark, add notes to, refresh, or download the leads as a **CSV** or **Excel (`.xlsx`)** file.

> **Honest Data Policy:** LeadScout only uses free, permitted public sources (**OpenStreetMap** + public company websites). Fields that OpenStreetMap does not provide — like Google ratings, review counts, or Google Maps links — are clearly shown as **"Not Available"** instead of making up fake numbers. Extracted emails are also clearly noted as *publicly found* (not SMTP-verified).

---

## 3. Features of the Project (User's Perspective)

### Accounts & Private Workspaces
- **User can register, log in, and log out** securely using encrypted passwords and protected browser sessions.
- **User gets a private workspace** — every user only sees their own leads, bookmarks, searches, and exports.
- **User can save default preferences** (like default max leads per search and whether website enrichment starts turned on or off) in the **Settings** page.

### Lead Discovery & Real-Time Tracking
- **User can generate business leads** by typing a business type (like *Dentists*, *Real Estate Agents*, *Restaurants*, *Lawyers*, *Manufacturers*, or any custom keyword) and a city/area/pincode.
- **User can click quick example searches** to try the app instantly.
- **User can choose to automatically scan public websites** to pull emails, phone numbers, and social links (while respecting `robots.txt` and blocking unsafe/private URLs).
- **User can watch live 7-step progress** as the job runs:
  1. Searching businesses
  2. Collecting available records
  3. Extracting website contacts
  4. Cleaning data
  5. Removing duplicates
  6. Saving results
  7. Search completed
- **User can see live stats and cancel a running search** (found, processed, enriched, duplicates removed, saved/updated, and elapsed time).
- **User can receive in-app notifications** when a search finishes, fails, or an export is ready.

### Smart Data Cleaning & Deduplication
- **Duplicate businesses are automatically removed** while still keeping *different branches* of the same chain (for example, two clinics with the same brand name in different parts of the city or more than 150 meters apart).
- **Every lead gets a Completeness Score (0%–100%)** based on how much useful information it has (name, category, address, city, phone, website, email, social links, hours, coordinates).
- **Every piece of data tracks its source** — user can see exactly which OpenStreetMap record or website page an email/phone came from.

### Lead Management & Details
- **User can view all collected leads** in a clean, paginated table with sorting (by name, industry, city, completeness, last updated).
- **User can search and filter leads** by keyword (name, city, phone, email), category, city, minimum rating, and checkboxes/filters for *Has Email*, *Has Phone*, or *Has Website*.
- **User can click any lead to open a detail panel** showing contact info, all extracted public emails with source links, address & GPS coordinates, social media links, business hours, and collection timestamps.
- **User can manually edit lead details** (name, phone, email, website, address, hours).
- **User can refresh a single lead's website** to re-check for updated contact details.
- **User can bookmark ("Save") important leads and write personal notes** about them on the **Saved Leads** page.
- **User can delete one lead, bulk-delete selected leads, or clear all leads** with confirmation dialogs so nothing is deleted by accident.

### Dashboard, History & Exports
- **User can see an Overview Dashboard** with live summary cards (Total Leads, Unique Businesses, Leads with Email, Phone, and Website), bar charts (**Leads by City** and **Leads by Industry**), and **Contact Data Completeness** progress bars.
- **User can check Search History** to review past searches, how many leads were found/enriched, duplicates skipped, run duration, status — and **re-run any past search in one click**.
- **User can export leads to CSV (`.csv`) or Excel (`.xlsx`)**, choosing:
  - *Scope:* selected leads, filtered leads, or all leads
  - *Columns:* pick exactly which columns to include
  - Files are automatically protected against spreadsheet formula injection.
- **User can view Export History** to audit past downloads.
- **User can inspect Data Providers in Settings** to see which sources are active (OpenStreetMap) and what fields they support (with a placeholder ready if Google Places API is added later).

*(Note: LeadScout stores GPS latitude/longitude coordinates and shows them as text in each lead's details, and uses bar charts on the dashboard — it does not currently include an interactive visual map view.)*

---

## 4. Tech Stack Used

### Frontend (`client/`) — What the user sees and interacts with
| Technology | What it does (in simple words) |
|---|---|
| **React 19** | Builds the interactive user interface (pages, tables, forms, modals, detail drawer). |
| **Vite 6** | Runs the fast development server and bundles the frontend for production. |
| **Tailwind CSS v4** | Styles the dashboard, layout, colors, spacing, and mobile-friendly responsiveness. |
| **React Router DOM v7** | Handles switching between pages (Overview, Generate Leads, All Leads, Saved Leads, Search History, Export History, Settings, Login/Register). |
| **Axios** | Sends requests from the browser to the backend API (automatically includes login cookies and security tokens). |
| **Recharts** | Draws the dashboard bar charts (*Leads by City* and *Leads by Industry*). |
| **Lucide React** | Provides clean icons across buttons, navigation, and cards. |
| **React Hot Toast** | Shows quick popup notifications (e.g., *"Lead bookmarked"*, *"Downloaded .csv"*). |

### Backend (`server/`) — The brain behind the scenes
| Technology | What it does (in simple words) |
|---|---|
| **Node.js & Express.js** | Runs the server and provides REST APIs plus live progress streaming (Server-Sent Events). |
| **MongoDB & Mongoose** | Stores users, leads, saved bookmarks, search jobs, search history, and export logs. |
| **OpenStreetMap APIs (Nominatim & Overpass)** | Free public data source used to locate cities/areas and fetch business records (with automatic fallback from Overpass to Nominatim). |
| **Axios & Cheerio** | Visits public business websites and reads their HTML to pull out emails, phone numbers, and social links. |
| **p-limit** | Controls how many websites are scanned at the same time so the server doesn't get overloaded. |
| **Zod** | Validates all incoming user inputs (emails, search keywords, limits, filters) to catch bad data early. |
| **bcrypt & JSON Web Tokens (JWT)** | Safely hashes passwords and keeps users logged in with HTTP-only cookies. |
| **Helmet, CORS, Cookie Parser, Express Rate Limit & CSRF Middleware** | Protects the app from common web attacks, spam requests, and cross-site request forgery. |
| **ExcelJS & json2csv** | Generates downloadable Excel (`.xlsx`) and CSV (`.csv`) files safely. |
| **node-cron** | Optional background scheduler to refresh stale website contacts. |
| **Node.js Test Runner & Supertest** | Runs automated unit and integration tests for backend logic and APIs. |

---

## 5. What to Write About the Project in a Resume

### Option A: Standard Resume Entry (Recommended)

**LeadScout — B2B Business Lead Generation & Enrichment Platform**  
*Tech Stack: React, Vite, Tailwind CSS, Node.js, Express.js, MongoDB, Mongoose, Recharts, OpenStreetMap API*

- Built a full-stack **MERN** web application that automates B2B lead discovery by letting users search businesses by industry and location, track progress live, manage contacts, and export structured **CSV/Excel** datasets.
- Integrated **OpenStreetMap (Nominatim & Overpass APIs)** behind a modular provider interface with rate limiting, mirror failover, and automatic Nominatim bounded POI fallback for resilient data collection.
- Engineered an **SSRF-safe website enrichment engine** (Axios, Cheerio, `p-limit`) respecting `robots.txt`, redirect/private-IP blocking, timeouts, and size caps to extract public emails, phone numbers, and social links with source URLs.
- Implemented **branch-preserving deduplication** (MongoDB unique compound indexes, name/phone normalization, and Haversine distance checks), real-time background job streaming via **Server-Sent Events (SSE)** with polling fallback, and **JWT + CSRF-protected** multi-user workspaces.
- Created formula-injection-safe **CSV and Excel (`.xlsx`)** exports, server-side search/filter/pagination, analytics charts (**Recharts**), and automated **unit & integration tests** covering security, deduplication, enrichment, and exports.

---

### Option B: Short 2-Bullet Version (For a 1-page resume with tight space)

**LeadScout — B2B Lead Generation Platform** *(React, Node.js, Express, MongoDB, Tailwind CSS)*
- Developed a full-stack MERN platform enabling users to discover local businesses via OpenStreetMap APIs, automatically enrich public website contacts (with SSRF protection and `robots.txt` compliance), deduplicate records while preserving distinct branches, and export formula-safe CSV/XLSX files.
- Implemented asynchronous 7-stage background jobs with real-time **SSE** progress updates and cancellation, analytics dashboard (**Recharts**), bookmarking/notes, search & export audit logs, and secure HTTP-only **JWT + CSRF** authentication.

---

### Option C: One-Line Summary (For LinkedIn / Portfolio Card)
> *"Full-stack MERN app that turns a keyword and city into a clean, enriched, deduplicated B2B lead list using OpenStreetMap and safe public website scanning — with live progress tracking, analytics, and Excel/CSV export."*

---

### Quick Interview Tip (How to explain it in 30 seconds)
> *"LeadScout solves the manual work of building B2B sales lists. A user enters a business type like 'Dentists' and a city like 'Pune'. My backend runs a 7-step background job that collects public records from OpenStreetMap (with automatic fallback if Overpass servers are down), safely scans company websites to extract emails and social links, removes duplicates without merging separate branches, and streams live progress to the React dashboard using Server-Sent Events. Users can then filter, edit, bookmark, and export their leads to CSV or Excel. Every user's data is isolated with HTTP-only JWT cookies and CSRF protection."*
