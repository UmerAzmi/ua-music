# UA Music - Personal Sound Vault

Personal music streaming web app built with React, TypeScript, Tailwind CSS v4, and Motion. Track metadata and stream URLs live inside an AES-256-GCM encrypted vault (`public/library.vault`), while audio and cover artwork stream directly from Cloudflare R2.

🔗 **Live:** [View Live App](https://umerazmi.github.io/ua-music/)

---

## 🖥 Preview

### Desktop
<img src="docs/desktop-preview.png" alt="Desktop Preview - Home and Now Playing" width="100%">

### Mobile
<img src="docs/mobile-preview.png" alt="Mobile Preview - Home and Now Playing" width="460">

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
