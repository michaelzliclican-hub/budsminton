# Budsminton — Badminton Scoreboard Web App (PWA)

A fast, court-side Badminton Scoreboard web app inspired by Naoya Ono's *Badminton Scoreboard*, built with React, TypeScript, and Vite, and packaged for hosting with **Docker + Nginx**.

## Key Features

- **Tap-to-Score & Smart Undo**: Tap a team's oversized score panel to add `+1`, tap `-` to deduct, or press **Undo** to revert points, serve possession, doubles court positions, and even game-winning transitions cleanly.
- **Customizable Team Colors**: Defaults to **Team 1 = Blue** (`#2563EB`) and **Team 2 = Red** (`#DC2626`), with curated court swatches and a full color picker. Team colors follow each team automatically on **Court Change**.
- **Full BWF Rules + Custom Formats**: 21-point games, win-by-2 deuce, 30-point cap, Best of 1/3/5, plus custom target scores up to 50 points.
- **Singles & Doubles Court Tracking**: Optional Right (`R` / even) & Left (`L` / odd) service box badges and active server shuttlecock indicator following BWF doubles rotation rules, plus manual `Swap R/L`.
- **Voice Score Readout**: Browser Web Speech API with 3 speech orders (`Server → Receiver`, `Left → Right`, `Point-getter first`), multi-language voices, badminton callouts (*"love"*, *"all"*, *"game point"*), and one-tap **Speak**.
- **Timer & Match History**: Count-up match stopwatch, editable countdown intervals (`60s`, `2m`, `3m`, `5m`, custom), saved match log with CSV/JSON export, and Saved Player Roster. Both Timer and History tabs can be hidden in Settings.
- **Court-Side Ergonomics**: Responsive Landscape & Portrait layouts, Dark / Light / Court-Green themes, customizable font & digit weight, keyboard shortcuts (`←`/`→`, `Z`, `C`, `S`, `Space`, `F`), Screen Wake Lock, Fullscreen mode, and offline PWA support.

## Local Development & Tests

```bash
npm install
npm test        # Run Vitest unit tests for BWF scoring & speech
npm run dev     # Start local Vite dev server
npm run build   # Type-check and build production static bundle (dist/)
```

## Hosting with Docker + Nginx

### 1. Run with Docker Compose (behind an existing reverse proxy or on LAN)

```bash
cd deploy
docker compose up -d --build
```

By default, the Nginx container listens on port `8080` (`http://<server-ip>:8080`). To bind directly to port `80`:

```bash
PORT=80 docker compose up -d --build
```

Health check endpoint: `GET /healthz` → `200 ok`.

### 2. Enable HTTPS (Recommended for PWA Install & Screen Wake Lock)

Point your existing reverse proxy (Nginx, Traefik, or Caddy) to `http://<container-or-host>:8080`. An example Caddy configuration for automatic Let's Encrypt HTTPS is included in `deploy/Caddyfile.example`.

## Hosting on Vercel (Free HTTPS & Auto-Deploy)

A ready-to-use `vercel.json` is included in the project root.

1. Push this project to a GitHub repository.
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → import the repository → click **Deploy**.

## Supabase Database Sync (Shared Players & Scores)

Budsminton can sync your shared player roster (`players` table) and match scores (`matches` table) to **Supabase (Postgres)** with local-first offline caching:

1. Create a free project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor → New query**, paste `supabase/schema.sql`, and click **Run**.
3. Copy your **Project URL** and **Publishable / Anon Key** from **Project Settings → API** (or **Data API** / **API Keys**).
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel **Environment Variables** (so every club device connects automatically), or paste them into **Settings → Database** inside the app.
5. View, filter, or edit your saved players and scores anytime in your browser via **Supabase Dashboard → Table Editor** (`players` and `matches` tables).

## Hosting on Firebase Hosting (Free HTTPS)

A ready-to-use `firebase.json` is included in the project root.

```bash
npm install
npm run build
npx firebase-tools login
npx firebase-tools use --add   # select your Firebase project
npx firebase-tools deploy --only hosting
```
