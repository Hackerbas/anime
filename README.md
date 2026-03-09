# ⛩️ Anime Watchlist

A sleek, full-featured anime watchlist app powered by the **Jikan API** (MyAnimeList).  
No backend needed — 100% frontend, deployable to Vercel in minutes.

## ✨ Features

- 🔍 **Search all 20,000+ anime** via Jikan API (free, no API key)
- 🎌 **Drag-and-drop priority** — set your personal watch order
- 📋 **Status tracking** — Plan to Watch / Watching / Completed / On Hold / Dropped
- 🔞 **18+ support** — mature titles labeled (violence, adult themes, etc.)
- ⭐ **Scores, genres, episode counts** from MyAnimeList
- 💾 **Auto-saved** to localStorage — your list persists across sessions
- 📱 **Fully responsive** — works on mobile too

## 🚀 Deploy to Vercel (3 steps)

1. Push this folder to a GitHub repo
2. Go to [vercel.com](https://vercel.com) → Import project → select your repo
3. Click Deploy — done! ✅

Vercel auto-detects Vite. No environment variables needed.

## 🛠 Local Development

```bash
npm install
npm run dev
```

Open http://localhost:5173

## 🏗 Build

```bash
npm run build
```

Output goes to `/dist` — Vercel handles this automatically.

## 📡 API

Uses [Jikan v4](https://jikan.moe/) — an unofficial MyAnimeList REST API.
- Free, no API key required
- Has rate limits (3 requests/sec) — the app handles this gracefully
- Includes adult/18+ content when `sfw=false` is passed

## Tech Stack

- **React 18** + **Vite**
- **@dnd-kit** for drag-and-drop
- **Jikan API** for anime data
- **localStorage** for persistence
- **Vercel** for hosting
