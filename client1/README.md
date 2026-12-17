# TechFeed TV dashboard

The React + TypeScript signage client connects to the Express API through the
Vite `/api` proxy (`http://localhost:3000` by default). Set
`VITE_API_BASE_URL` when the API is hosted elsewhere.

## News API

`GET /api/news` returns `{ articles, pagination }`. Query parameters include
`page`, `limit` (up to 100), `category`, `source`, and `search`. Articles
include `id`, `title`, `description`, `url`, `image`, `publishedAt`, `category`,
and `source.name`. The server sorts by publish time, newest first. The client
follows `pagination.hasNextPage` to load subsequent pages and submits the
article's exact category value when a category is selected.

`GET /api/news/events` streams `news-updated` events; the client also polls as
a fallback. The server's existing 30-minute RSS schedule and seven-day
retention are unchanged. No popularity score is exposed, so the Trending Now
panel is explicitly ordered by published time.

## Run and validate

Use Node.js 20.19+ or 22.12+.

```powershell
npm install
npm run dev
npm run typecheck
npm run build
```

The refresh and carousel intervals can be set in the client environment, in
milliseconds:

- `VITE_NEWS_REFRESH_INTERVAL_MS` (default `300000`)
- `VITE_FEATURE_ROTATION_INTERVAL_MS` (default `20000`)
- `VITE_LATEST_ROTATION_INTERVAL_MS` (default `15000`)
