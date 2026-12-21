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

## Appearance

Use the theme button in the header to switch between dark and light themes.
The selected theme is saved in browser storage.
