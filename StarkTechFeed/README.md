# StarKTechFeed (frontend-only)

React + TypeScript + Vite application that replaces the previous
`client1` + Express + PostgreSQL/Prisma stack. All persistence lives in the
browser: news articles, office events, birthdays, uploaded images (as Blobs),
admin settings and per-source sync status are stored in IndexedDB through
Dexie. No backend process, database server, Prisma runtime or backend API is
required.

## Run

```bash
cd StarkTechFeed
npm install
npm run dev        # http://localhost:5173
npm run test       # Vitest suite (logic + Dexie repositories via fake-indexeddb)
npm run typecheck  # strict TypeScript build check
npm run build      # typecheck + production bundle in dist/
```

Public dashboard: `/` · admin gate: `/admin/login`.

Administrator identity is verified with Firebase Authentication. The
designated admin user must be created manually in Firebase Console. This
application does not offer public or first-admin registration.

## Architecture

- `src/app` – providers, router, admin layout.
- `src/features/news` – source fetchers, ingestion pipeline, deduplication,
  section selection, repository, hooks, dashboard components.
- `src/features/office-events` – schema, repository, import service, public
  board, admin manager/form/import panel.
- `src/features/birthdays` – schema, repository, import service, birthday
  spotlight, admin manager/form/import panel.
- `src/features/auth` – Firebase login, UID authorization and session metadata.
- `src/features/admin` – overview, imports, data management and settings pages.
- `src/shared` – Dexie schema/database/migrations, settings/assets repositories,
  workbook import engine, hashing, URL/time utilities, shared components/hooks.
- `src/styles/index.css` – Tailwind v4 entry with theme tokens; styling is
  Tailwind-only, responsive from 360 px phones to 3840×2160 TVs.

## Libraries

| Library | Purpose |
| --- | --- |
| React 19 + TypeScript (strict) | UI and type-safe application code |
| Vite | dev server and production bundler |
| Tailwind CSS v4 | all styling (no hand-written CSS files) |
| Dexie | IndexedDB database, tables, indexes, bulk operations |
| TanStack Query | fetching, caching, 30-minute refresh, invalidation |
| React Router | dashboard and admin routes |
| React Hook Form + Zod resolvers | admin/event/birthday forms |
| Zod | validation for articles, events, birthdays, imports, auth |
| SheetJS (`xlsx`) | browser-side `.xlsx`/`.csv` parsing for imports |
| Vitest + fake-indexeddb | tests incl. real Dexie operations |

## News sources and browser compatibility

Directly fetched from the browser (verified `Access-Control-Allow-Origin`):
Hacker News (Algolia API), Dev.to API, GitHub REST releases for
React/Express/VS Code/LLVM, Rest of World, The Register, CNBC, Google Blog,
NVIDIA Newsroom, Python Insider, Rust Blog, Inside Java, Spring.

Legacy feeds that are listed in the admin overview but cannot be fetched from
a browser because they send no usable CORS headers: Ars Technica, The Verge,
TechCrunch, BBC Technology, The Hindu, Apple Newsroom, Microsoft blogs, Meta,
OpenAI, Node.js, TypeScript devblog, Angular, Next.js, PostgreSQL, Kubernetes,
GitHub Changelog (Atom), NVIDIA Developer Blog, BleepingComputer, Krebs on
Security, Android Developers Blog, Docker, AWS. The Guardian API requires a
secret API key and is therefore unsupported in a frontend-only deployment.
No third-party CORS proxy is used; each enabled source is fetched and reported
independently so one failure never blocks the others.

News retention: only articles published within the last 72 hours are stored or
displayed; every sync deletes older rows. Featured rotation, prev/next and
arrow-key navigation, category filter, search, pagination, latest/trending
sections, ticker, source labels, published time, image fallbacks and
deduplication are preserved from the legacy dashboard.

## Security limitations (documented intentionally)

- Firebase verifies the administrator identity, but UID checks and route
  guards in React do not protect IndexedDB or application data from direct
  browser/profile modification.
- Browser-only session metadata is not a trusted server session. IndexedDB
  data remains readable or writable by a user who controls the browser profile.
- Shared or sensitive admin-controlled data requires Firestore or another
  trusted backend with server-enforced authorization.
- News ingestion depends on public CORS-enabled endpoints and their rate
  limits (notably GitHub's unauthenticated 60 requests/hour per IP).
