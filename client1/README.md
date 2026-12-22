# TechFeed TV dashboard

The React + TypeScript signage client connects to the Express API through the
Vite `/api` proxy (`http://localhost:3100` by default). Set
`VITE_API_BASE_URL` when the API is hosted elsewhere.

## News API

`GET /api/news` returns `{ articles, pagination, featured, featuredArticles, facets, trending }`.
`articles` contains semantically deduplicated stories published today in the
Asia/Kolkata timezone, sorted newest first and paginated. `featured` remains the
top recent article or `null` for compatibility; `featuredArticles` contains up
to ten ranked candidates from the previous seven days. A story appears in
Latest on its Asia/Kolkata publication day and becomes eligible for Featured
from the next day. Featured stories rotate after at least 15 seconds; long,
scrollable descriptions stay visible until their auto-scroll completes.
`trending` contains grouped stories covered by at least two distinct publishers,
ranked by recency and source coverage. Same-day stories may appear in both
Latest and Trending. Query parameters include `page`, `limit` (up to
100), `category`, `source`, and `search`; these filters apply to all sections.
The client follows `pagination.hasNextPage` and submits an article's exact
category value when a category is selected.

`GET /api/news/events` streams `news-updated` events; the client also polls as
a fallback. The server's existing 30-minute RSS schedule and seven-day
retention are unchanged. Trending is ranked by recency and publisher coverage,
not popularity or engagement.

## Office events

Admins can sign in at `/admin/login` to create, edit, publish, unpublish, and
delete office events from the dashboard. Drafts are visible only in the admin
dashboard; the public TV dashboard shows upcoming published events and their
images. Event changes refresh both dashboards through server-sent events, with
a periodic refresh as a fallback.

Admins can attach up to five JPEG, PNG, or WebP images per save (5 MB each).
Images are stored on the API server's local disk at
`server/public/images/events` by default; set `EVENT_UPLOAD_DIR` to a persistent
directory if the app's working directory is not durable.

Excel `.xlsx` and CSV imports are limited to 2 MB and 500 rows. Use the
downloadable template's `title`, `description`, and `eventDate` columns. Text
dates must be ISO 8601 with a timezone offset (for example
`2026-12-24T11:30:00+05:30`); native Excel date cells are interpreted as
Asia/Kolkata. Imports create drafts only, and repeat imported rows are skipped.
Invalid rows are reported without discarding valid rows.

For an existing Nginx deployment, allow request bodies up to `32m` and disable
proxy buffering for `/api/events/stream`; the deploy script includes these
settings for new installations.

## Run and validate

Use Node.js 20.19+ or 22.12+.

```powershell
npm install
npm run dev
npm run typecheck
npm run build
```

The refresh and Latest News carousel intervals can be set in the client
environment, in milliseconds:

- `VITE_NEWS_REFRESH_INTERVAL_MS` (default `300000`)
- `VITE_LATEST_ROTATION_INTERVAL_MS` (default `15000`)

## Current location

The header uses each device's browser geolocation and OpenStreetMap Nominatim
to display a city and region. It requires a trusted HTTPS origin, browser
permission, and device location services; plain HTTP LAN addresses do not allow
browser geolocation. If location is unavailable, click the location control to
enter or change a city manually; the selected city is saved in browser
`localStorage` and is not sent to any service. A saved city is shown on reload
without requesting geolocation again. The deployment script allows the
required geolocation permission and Nominatim connection, but HTTPS must be
configured separately. Coordinates are sent to Nominatim only after the
browser provides the device position.

## Appearance

Use the theme button in the header to switch between dark and light themes.
The selected theme is saved in browser storage.
