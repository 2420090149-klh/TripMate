# TripMate

A calm, editorial **Trip Expense Manager** built with React and Vite. Plan trip budgets, log shared expenses in multiple currencies, calculate the fewest transfers needed to settle up, visualize spending insights, and export clean CSV or JSON ledgers — all persisted locally in your browser with zero backend required.

## Features

- **Google Sign-In & Cloud Sync**: Sign in with Google (Firebase Auth) to store and sync your trips in real time across devices via **Firestore Enterprise** (`tripmate-db`), using normalized subcollections (`/trips/{tripId}/members`, `/expenses`, `/settlements`) protected by verified Google-only, owner/collaborator security rules.
- **Shareable Trip Codes & Collaboration**:
  - Every cloud trip gets a unique high-entropy Trip Code (`TM-XXXXX-XXXXX`) and copyable invite link (`/?join=<code>`).
  - Friends signed in with Google can click **Join with Code** (or open the invite link) to join the trip, view all expenses, balances, insights, PDF reports, and log expenses together in real time.
  - Trip owners can pause/re-enable joining anytime, while collaborators can leave a shared trip without affecting others.
  - Author attribution (`addedByUid`) keeps edits and deletions scoped strictly to the item author or trip owner.
- **Multi-Trip Workspace**: Manage multiple trips with custom destinations, dates, base currencies, budgets, notes, status (`Active` / `Completed`), and editorial cover artwork.
- **Smart Expense Ledger**:
  - Add, edit, and delete expenses with Undo toast recovery.
  - Multi-currency support (`INR`, `USD`, `EUR`, `GBP`, `JPY`, `THB`, `AED`, `SGD`, `AUD`, `CAD`) with manual conversion rates and original-amount display.
  - Flexible split modes: **Equal**, **Exact amounts**, **Percentages (%)**, and **Weighted shares** — computed in integer minor units (paise/cents) with largest-remainder rounding so splits always sum to the exact total.
  - Search, category/payer filters, date-grouped ledger, and sorting.
- **Minimum-Transaction Settlement Engine**:
  - Live per-person balances (`Total Paid`, `Fair Share`, `Sent`, `Received`, `Net Balance`).
  - Greedy debt simplifier that minimizes the number of transfers required to settle everyone to zero.
  - One-click **Settle** actions, custom settlement recording, and **Copy Summary** for group chats (WhatsApp, Slack, etc.).
- **Interactive Insights**:
  - Clickable SVG category donut chart (click any slice or legend row to cross-filter the ledger).
  - Paid vs. Fair Share member comparison bars.
  - Daily spending bar chart across your trip dates.
  - Print-friendly trip report stylesheet (`@media print`).
- **Export, Backup & Import**:
  - Download a formatted **PDF Report** (KPIs, settlement plan, member balances, category summary, and full itemized ledger).
  - Export any trip as an RFC 4180 **CSV** spreadsheet or **JSON** backup.
  - Export all trips in a single JSON backup.
  - Import validated JSON backups in **Merge** or **Replace** mode.
- **Add to Home Screen (PWA)**: Install TripMate directly on Android, iOS (Safari Share → Add to Home Screen), or desktop with custom icons, standalone window, and offline app-shell caching.
- **Keyboard & Mobile Friendly**:
  - Press `N` to quickly add an expense when inside a trip; `Esc` to close drawers/modals.
  - Responsive desktop sidebar + mobile sticky bottom navigation bar.

## Tech Stack

- **React 19** & **Vite 8**
- **Firebase Auth (Google Sign-In)** & **Cloud Firestore Enterprise** (`tripmate-db`)
- **Vanilla CSS** design system (warm paper editorial palette, `Fraunces` + `Plus Jakarta Sans` + `JetBrains Mono`)
- **Lucide React** icons
- **Vercel** static SPA deployment via `vercel.json`

## Local Development

```bash
npm install
npm run dev
```

Other scripts:

```bash
npm run lint     # Run oxlint checks
npm run build    # Create production bundle in dist/
npm run preview  # Preview the production build locally
```

## Deploy to Vercel

1. Push this repository to GitHub (already configured on `main`).
2. Sign in to [Vercel](https://vercel.com/new) and click **Add New → Project**.
3. Import **`2420090149-klh/TripMate`** (Git Scope: **`2420090149-klh`**).
4. Vercel automatically detects Vite and applies [`vercel.json`](./vercel.json):
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
5. Click **Deploy** — future pushes to `main` deploy automatically.
6. **Authorize your Vercel domain for Google Sign-In**: In the Firebase Console (**Authentication → Settings → Authorized domains**), add your deployed Vercel domain (e.g., `tripmate-xxxx.vercel.app`) so Google Sign-In popups work in production.

## Project Structure

```text
TripMate/
├── public/
│   ├── covers/                 # Optimized editorial trip cover images
│   └── favicon.svg             # Custom TripMate compass icon
├── src/
│   ├── components/             # Modular UI views, auth controls, charts, drawer, modals
│   ├── data/                   # Categories, currencies, and starter sample trips
│   ├── utils/                  # Formatting, settlement math, Firestore sync, CSV/JSON export
│   ├── firebase.js             # Firebase App, Google Auth popup, Firestore DB init
│   ├── App.jsx                 # State orchestration, deferred auth, realtime sync
│   ├── index.css               # Warm editorial design system & print styles
│   └── main.jsx                # React entry point
├── firebase-applet-config.json # Public Firebase Web App config & Firestore DB ID
├── firebase-blueprint.json     # Firestore data model blueprint
├── firestore.rules             # Owner-isolated Firestore security rules
├── index.html                  # SEO metadata, Open Graph tags, Google Fonts
├── vercel.json                 # SPA fallback rewrites & immutable asset caching
└── package.json
```

## Sample Data

Before signing in, TripMate displays two sample trips (**Goa Coastal Escape** in INR and **Kyoto Autumn Trail** in JPY) so you can explore balances, splits, and charts immediately. On first Google Sign-In, starter copies are added to your private Firestore workspace where you can edit, delete, or replace them anytime.
