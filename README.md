# UA Music - Personal Sound Vault

Modern, responsive music streaming web application built with React, TypeScript, Tailwind CSS v4, and Motion (`motion/react`). Your track catalog and media links are protected inside an AES-256-GCM encrypted vault (`public/library.vault`) and streamed directly from Cloudflare R2 with floating frosted-glass navigation, live time-synced lyrics, and adaptive album-cover gradients.

🔗 **Live:** [View Live App](https://umerazmi.github.io/ua-music/)

---

## 🖥 Preview

### Desktop
<img src="docs/desktop-preview.png" alt="Desktop Preview" width="640">

### Mobile
<img src="docs/mobile-preview.png" alt="Mobile Preview" width="280">

---

## ✨ Features

* AES-256-GCM + PBKDF2-SHA256 encrypted library vault with multi-user password slots and optional device remember mode
* Floating frosted-glass top navigation bar, bottom player dock, and mobile tab bar with scroll-reactive refraction
* Adaptive album-cover gradients across the Samsung-style straight baseline + wave scrubber, volume bar, Play/Pause button, and ambient aura
* Editorial Home hero stage with giant background artist watermark, peeking spinning vinyl disc, and quick orbital track switcher
* Full-screen Now Playing stage with interactive orbital `QueueWheel` (desktop), compact `QueueStrip` (tablet), and clean swipe-to-skip cover (mobile)
* Live time-synced lyrics via LRCLIB with local caching, tap-line-to-seek, in-place cover swap (Option A), and a clickable `SYNCED` pill to dim off into static lyrics
* Distinct Albums crate grid (with year badges and vinyl peek on hover) and Artists directory (top spotlight row, `# A-Z` jump bar, compact roster rows)
* Mobile drag-to-scroll fast scrollbar with floating frosted alphabet bubble across Songs, Albums, and Artists
* Animated Sun/Moon theme switcher (dark obsidian & warm gallery silver-cream light mode via View Transitions API)
* Self-hosted `Syne` display typography (with patched lowercase `j` and `ss04` looped `g`), `DM Sans`, and `JetBrains Mono`

---

## 🛠 Tech Stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · Motion (`motion/react`) · Lucide Icons · Web Crypto API (AES-256-GCM) · LRCLIB API · Cloudflare R2 · GitHub Pages Actions

---

## 🔒 Vault & Multi-User Access

`public/library.vault` uses `v2` multi-user AES-256 key wrapping at `$0` cost on static GitHub Pages. See the original private backup repo (`ua-music-old`) for `encrypt_vault.mjs` and the Android/USB sync helper scripts.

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
