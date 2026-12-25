# Binged

Binged is a responsive, mobile-first web application for tracking movies and series, organizing themed watchlists, and sharing activity with friends. Built with React 18, TypeScript, Tailwind CSS, TanStack Query, Supabase, and the TMDB API, it is designed to run as a static single-page app on GitHub Pages.

## Features

- **Separate Movies & Series Tracking:** Log movies and series with half-star ratings (`0.5` to `5.0`), optional short reviews (up to 500 characters), watched dates, and episode counts for series.
- **Watched History (`/watched`):** Filter by genre, sort by recently watched, highest rated, or title A–Z, and edit or remove logs.
- **Themed Watchlists (`/lists`):** Create separate lists for movies and series, preview the 3 most recently added titles per list, add titles from search or title pages, and auto-group lists by genre or original language.
- **Search & Discovery (`/search`):** Browse weekly trending movies and series, search TMDB with infinite pagination, and view title detail pages with trailers, cast, seasons, and recommendations.
- **Profile & Genre Shelves (`/u/:username`):** Automatic Top-3 shelves per genre derived from your rated history, plus your movie and series lists, follower/following lists, and profile editing.
- **Social Feed (`/`):** Search for people, follow/unfollow users, and view a chronological friend activity feed (`get_friend_feed`).
- **Installable PWA:** Includes a web app manifest, icons, dark-first Afterglow theme, offline banner, and route-level code splitting.

## Screenshots

| View | Desktop (`1440px`) | Mobile (`390px`) |
| --- | --- | --- |
| Stats & Persona | ![Stats desktop](docs/screenshots/stats-desktop.png) | ![Stats mobile](docs/screenshots/stats-mobile.png) |
| Stats (Newcomer) | ![Stats newcomer desktop](docs/screenshots/stats-newcomer-desktop.png) | _Add mobile screenshot_ |
| Home Feed | _Add desktop screenshot_ | _Add mobile screenshot_ |
| Search & Discover | _Add desktop screenshot_ | _Add mobile screenshot_ |
| Title Detail | _Add desktop screenshot_ | _Add mobile screenshot_ |
| Watchlists | _Add desktop screenshot_ | _Add mobile screenshot_ |
| Profile & Genre Shelves | _Add desktop screenshot_ | _Add mobile screenshot_ |

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript (`strict: true`), Tailwind CSS
- **Routing & State:** React Router (`HashRouter`), TanStack Query
- **UI & Motion:** Framer Motion, Lucide React, Recharts
- **Backend:** Supabase (Auth + Postgres + Row Level Security)
- **Media Metadata:** TMDB API v3 (Read Access Token)
- **Testing:** Vitest, Playwright, `@axe-core/playwright`
- **Hosting:** GitHub Pages via GitHub Actions

## Architecture

```mermaid
flowchart LR
  User["Browser (React + HashRouter + TanStack Query)"]
  GH["GitHub Pages (Static SPA)"]
  GHA["GitHub Actions (Build & Deploy)"]
  Auth["Supabase Auth"]
  DB["Supabase Postgres + RLS"]
  TMDB["TMDB API v3"]

  GHA -->|deploys dist/ on push to main| GH
  GH -->|serves app| User
  User -->|email/password session| Auth
  User -->|typed queries & RPCs| DB
  User -->|search, trending, details| TMDB
```

## Data Model Summary

- `profiles`: One row per `auth.users` account (`username`, `display_name`, `bio`, `persona`).
- `titles`: Shared local cache of TMDB movies and series (`tmdb_id`, `type`, `genres`, `runtime_minutes`, `episode_count`, `original_language`).
- `watch_logs`: One log per user per title (`rating`, `review`, `watched_on`, `episodes_watched`).
- `collections` & `collection_items`: User watchlists scoped to either `movie` or `series` (enforced by a database trigger).
- `follows`: Follower/following relationships between profiles.
- Views & RPCs: `user_stats`, `genre_breakdown`, `get_friend_feed`, `username_available`.

## Local Setup

### Prerequisites

- Node.js 20+ (tested on Node 22)
- A Supabase project
- A TMDB API v3 Read Access Token

### Steps

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` from `.env.example`:

   ```bash
   cp .env.example .env
   ```

   Fill in:
   - `VITE_SUPABASE_URL` — Your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — Your Supabase anon/public key
   - `VITE_TMDB_TOKEN` — Your TMDB API v3 **Read Access Token** (the JWT Bearer token from TMDB **Settings → API**)

   > **Note on `VITE_TMDB_TOKEN`:** Because Binged is a static site hosted on GitHub Pages, `VITE_TMDB_TOKEN` is bundled into the client and visible in browser network requests. This is expected for a personal project using a read-only token.

3. Set up the Supabase database by running the SQL files in **Supabase Dashboard → SQL Editor → New query** in this exact order:
   1. `schema.sql`
   2. `username-migration.sql`
   3. `phase-4-migration.sql`

4. Start the local dev server:

   ```bash
   npm run dev
   ```

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Typecheck with `tsc -b` and build `dist/` |
| `npm run preview` | Preview the production build at `/Binged/` |
| `npm test` | Run Vitest unit tests |
| `npm run e2e` | Run Playwright + axe-core smoke tests against `preview` |
| `npm run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |

## Deployment (GitHub Pages)

1. In your GitHub repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Go to **Settings → Secrets and variables → Actions** and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_TMDB_TOKEN`
3. In **Supabase → Authentication → URL Configuration**, set **Site URL** to `https://poorvi-av.github.io/Binged/` and add both `https://poorvi-av.github.io/Binged/` and `http://localhost:5173/Binged/` to **Redirect URLs**.
4. Push to `main`. `.github/workflows/deploy.yml` builds with `base: '/Binged/'` and deploys `dist/` to GitHub Pages.

## Design System ("Afterglow")

- **Palette:** Dark-first (`bg` `#0F0D24`, `surface` `#1C1940`, `surface-2` `#262257`, `border` `#3A3580`, `text` `#F4F2FF`, `muted` `#A9A4D6`, `pink` `#FF5C7A`, `teal` `#3EE0C4`).
- **Typography:** `Bricolage Grotesque` (500, 700) for headings and numbers; `DM Sans` (400, 500) for UI and body text.
- **Shape:** `4px` buttons, `8px` posters, `12px` cards/modals, full-pill chips.

See [docs/DESIGN.md](./docs/DESIGN.md) for full token and layout rules.

## Known Limitations & Roadmap

- **Current limitations:** Stats dashboard and persona calculation/sharing, title review likes/threads, and in-app reporting UI are planned next.
- **Roadmap:** Notifications, user blocking, avatar uploads, and private accounts.

## Credits

This product uses the TMDB API but is not endorsed or certified by TMDB.

Streaming data provided by [JustWatch](https://www.justwatch.com).
