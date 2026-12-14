# TechFeed frontend

React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, and Axios
frontend foundation. No product pages or API features are included yet.

## Setup

Use Node.js 20.19+ or 22.12+.

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

The Vite server runs at `http://localhost:5173`. Its `/api` proxy forwards to
the Express server at `http://localhost:3000`.

`VITE_API_BASE_URL` sets the Axios base URL. For local development, the default
is `/api`; update `.env` if the backend URL differs.

## Validation

```powershell
npm run typecheck
npm run build
```

## Source layout

- `src/app/` - app shell, providers, and route configuration
- `src/lib/` - shared infrastructure such as the Axios API client
- `src/index.css` - Tailwind CSS entry point and global styles
- `src/main.tsx` - browser entry point
