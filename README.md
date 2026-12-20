# Binged

A responsive, dark-first web app for tracking movies and series, with themed watchlists, personal statistics, and social activity. Built with React 18, Vite, TypeScript, Tailwind CSS, TanStack Query, and Supabase.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env` and fill in your keys:

```bash
cp .env.example .env
```

Environment variables:

- `VITE_SUPABASE_URL` — Your Supabase project URL.
- `VITE_SUPABASE_ANON_KEY` — Your Supabase project anon/public key.
- `VITE_TMDB_TOKEN` — Your TMDB API v3 **Read Access Token** (Bearer token).

> **Note on `VITE_TMDB_TOKEN`:** Because Binged is a static single-page app hosted on GitHub Pages, `VITE_TMDB_TOKEN` is bundled into the client and visible in browser network requests. This is expected and acceptable for a personal project using a read-only TMDB token.

## Getting a TMDB Read Access Token

1. Create or sign in to an account at [themoviedb.org](https://www.themoviedb.org/).
2. Open **Settings → API** and request an API key (choose Developer).
3. Copy the **API Read Access Token** (the long JWT string, not the short v3 API key) and paste it into `VITE_TMDB_TOKEN` in `.env`.

## Database Setup (Supabase)

1. Open your Supabase project dashboard → **SQL Editor → New query**.
2. Paste the contents of [`schema.sql`](./schema.sql) and run it once.
3. If you are updating an existing project, also run your username migration SQL if applicable.

## Development & Tests

```bash
npm run dev        # Start local dev server
npm test           # Run Vitest unit tests
npm run typecheck  # Run TypeScript compiler check
npm run build      # Typecheck and build for production
```

## Deployment (GitHub Pages)

1. In your GitHub repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Go to **Settings → Secrets and variables → Actions** and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_TMDB_TOKEN`
3. Push to `main`. The workflow in `.github/workflows/deploy.yml` builds with `base: '/Binged/'` and deploys `dist/` to GitHub Pages.
