# UA Music - Personal Sound Vault

Personal music streaming web app built with React, TypeScript, Tailwind CSS v4, and Motion. Track metadata and stream URLs live inside an AES-256-GCM encrypted vault (`public/library.vault`), while audio and cover artwork stream directly from Cloudflare R2.

🔗 **Live:** [View Live App](https://umerazmi.github.io/ua-music/)

---

## 🖥 Preview

### Desktop - Home
<img src="docs/desktop-home.png" alt="UA Music Desktop Home" width="760">

### Desktop - Now Playing & Lyrics
<img src="docs/desktop-stage.png" alt="UA Music Desktop Now Playing with Synced Lyrics" width="760">

### Mobile
<img src="docs/mobile-home.png" alt="UA Music Mobile Home" width="260">&nbsp;&nbsp;&nbsp;&nbsp;<img src="docs/mobile-stage.png" alt="UA Music Mobile Now Playing with Synced Lyrics" width="260">

---

## ✨ Features

* AES-256-GCM encrypted catalog with multi-user password slots (`v2` vault format)
* Live time-synced lyrics via LRCLIB with local caching, tap-to-seek, and a static lyrics toggle
* Adaptive accent colors derived from the active song's album art
* Separate views for Home, Songs, Albums, Artists, Liked Songs, and custom playlists
* Search, sorting, Up Next queue, keyboard shortcuts, and mobile fast-scroll
* Light and dark themes with responsive desktop, tablet, and mobile layouts

---

## 🛠 Tech Stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · Motion · Lucide Icons · Web Crypto API · LRCLIB · Cloudflare R2 · GitHub Pages

---

## 🚀 Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

Built by **Umer Azmi** · © 2026
