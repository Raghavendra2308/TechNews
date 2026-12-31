# StarKTechFeed (frontend-only)

React + TypeScript + Vite application that replaces the previous
`client1` + Express + PostgreSQL/Prisma stack. External news is fetched
directly from the Cloudflare Worker API and is not copied into Firestore.
Firebase Authentication handles admin login; Firestore stores admin-managed
events, birthdays, settings, and uploaded images. Uploaded images are resized
and compressed in the browser, then stored as bounded image data in separate
Firestore asset documents. Dexie/IndexedDB remains for browser-local quiz data
and authentication session metadata, and as a source for migrating
admin-managed records.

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

## Firebase setup

Configure these Vite environment variables in the local `.env` file and in the
frontend hosting environment:

```text
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_ADMIN_UID=
```

Enable Firebase Authentication (Email/Password) and Cloud Firestore on the
Spark plan. Do not enable or configure Firebase Storage.
`VITE_FIREBASE_ADMIN_UID` must be the UID of the manually-created
administrator and must match the UID in `firestore.rules`. Firestore Rules
enforce permissions; frontend admin checks are only a UX guard. Firebase web
configuration is public client configuration, not an admin credential. Never
put service-account keys or admin passwords in this app.

Review and apply `firestore.rules` and `firestore.indexes.json` using the
project's authorized configuration process. This repository change does not
apply rules to a live project. Public Firestore reads are limited to published
events, active birthdays, their corresponding image documents, and approved
public settings. Public news is read from the Cloudflare Worker API. The
public `appSettings/siteMaintenance` status is also readable so the dashboard
can display the maintenance page. Admin writes are enforced by the configured
UID in Firestore Rules.

The public news dashboard reads external news from the Cloudflare Worker API.
It does not write those fetched articles to Firestore. The former scheduled
Firestore news-ingestion runner is disabled. Admin-created office events,
birthdays, and their assets continue to use their existing Firestore
collections.
New manual office events require at least one image; event title, description,
date, and time are optional. Spreadsheet imports keep their required event
details.

The maintenance flag defaults to disabled when the
`appSettings/siteMaintenance` document is absent. When enabled, the public app
shows a maintenance page and Firestore Rules deny public content reads and
freeze content writes. Admin routes remain available to restore service.
Publish the updated `firestore.rules` before using this control; changing the
local rules file does not update Firebase.

### Free-plan image limits

Event images are resized to at most 1920×1080; birthday photos to at most
512×512. Accepted uploads are encoded as WebP and must compress to no more than
300 KiB before being written as a separate Firestore asset document. This
keeps each image document below Firestore's 1 MiB document limit and prevents
original multi-megabyte images from being stored. Some image detail may be
lost. Firestore's Spark no-cost quotas are finite (including total stored
data, reads, writes, and egress); image documents and real-time listeners use
those quotas. If a quota is exhausted on Spark, requests can fail until quota
availability resets; there is no automatic billing without a billing account.
See [Firebase pricing](https://firebase.google.com/pricing) for current limits.

Previously uploaded Firebase Storage objects are not automatically converted.
Keep their original files and re-upload them through the admin forms if those
images must remain available after switching away from Storage. Existing local
IndexedDB image Blobs can be copied with the migration panel.

If the production site has a Content Security Policy, allow the Firebase
project's Auth and Firestore endpoints, plus the Cloudflare Worker and weather
API endpoints, in `connect-src`.

### Existing browser data

Sign in as the admin and open **Admin → Data management → Migrate this browser’s data to Firebase**. The
migration copies local events, birthdays, shared settings, source status, and
image Blobs; images are compressed before being copied to Firestore. Local
news articles are intentionally excluded. The migration does not delete
IndexedDB records. Run it separately in each browser profile/device that has
admin-managed records to preserve. Retries from the same browser profile are
create-if-missing and safe; data from different browser profiles is not
automatically deduplicated, so review before migrating the same content from
multiple profiles.

## Architecture

- `src/app` – providers, router, admin layout.
- `src/features/news` – Cloudflare Worker API client, article validation,
  deduplication, section selection, hooks, and dashboard components.
- `src/features/office-events` – schema, repository, import service, public
  board, admin manager/form/import panel.
- `src/features/birthdays` – schema, repository, import service, birthday
  spotlight, admin manager/form/import panel.
- `src/features/auth` – Firebase login, UID authorization and session metadata.
- `src/features/admin` – overview, imports, data management and settings pages.
- `src/shared` – Firebase cloud repositories/rules integration, local Dexie
  schema and migration, workbook import engine, hashing, URL/time utilities,
  shared components/hooks.
- `src/styles/index.css` – Tailwind v4 entry with theme tokens; styling is
  Tailwind-only, responsive from 360 px phones to 3840×2160 TVs.

## Libraries

| Library | Purpose |
| --- | --- |
| React 19 + TypeScript (strict) | UI and type-safe application code |
| Vite | dev server and production bundler |
| Tailwind CSS v4 | all styling (no hand-written CSS files) |
| Dexie | Browser-local quiz/auth data and legacy admin-data migration source |
| Firebase Firestore | Admin-managed events, birthdays, settings, and compressed images |
| TanStack Query | In-memory API caching, polling, Firestore subscriptions, invalidation |
| React Router | dashboard and admin routes |
| React Hook Form + Zod resolvers | admin/event/birthday forms |
| Zod | validation for articles, events, birthdays, imports, auth |
| SheetJS (`xlsx`) | browser-side `.xlsx`/`.csv` parsing for imports |
| Vitest + fake-indexeddb | tests incl. real Dexie operations |

## News feed

The public dashboard makes a single GET request to
`https://starktechfeed-worker.ragavendrra9.workers.dev`, validates and maps the
response, keeps articles from the latest 72 hours, and polls every five
minutes. The dashboard uses an in-memory React Query cache; it does not persist
Worker articles in Firebase or IndexedDB. Worker source configuration and
upstream storage are managed outside this repository.

The former scheduled Firestore news-ingestion runner and its npm command have
been removed. Local browser news is also excluded from the admin data
migration. Existing Firestore news documents are not automatically deleted;
review them before any cleanup.
