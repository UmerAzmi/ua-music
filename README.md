# UA Music - Personal Sound Vault

Modern, responsive music streaming web application built with React, TypeScript, Tailwind CSS v4, and Motion (`motion/react`). Your track catalog and media links are protected inside an AES-256-GCM encrypted vault (`public/library.vault`) and streamed directly from Cloudflare R2 with adaptive album-cover gradients and dark/light themes.

🔗 **Live:** [View Live App](https://umerazmi.github.io/ua-music/)

---

## 🖥 Preview

### Desktop
<img src="docs/desktop-preview.png" alt="Desktop Preview" width="600">

### Mobile
<img src="docs/mobile-preview.png" alt="Mobile Preview" width="280">

---

## ✨ Features

* AES-256-GCM + PBKDF2-SHA256 encrypted library vault with multi-user password slots and optional device remember mode
* Dynamic gradients extracted from each album cover across the Samsung-style straight baseline + wave scrubber, volume bar, ambient glow, and featured borders
* Floating glass studio sidebar with animated active indicators, custom playlists, Liked Songs, and quick Lock Vault control
* Animated Sun/Moon theme switcher (dark obsidian & warm light modes via View Transitions API)
* Full-screen immersive Now Playing stage with 3D tilt album sleeve, spinning vinyl disc peek, lyrics viewer, and Up Next queue
* Up Next queue, track details, right-click context menu, keyboard shortcuts, and Media Session hardware controls
* Mobile responsive layout with sticky mini-player and 5-tab bottom navigation
* Self-hosted `Syne` display typography (with patched lowercase `j` and `ss04` looped `g`), `DM Sans`, and `JetBrains Mono`

---

## 🛠 Tech Stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · Motion (`motion/react`) · Lucide Icons · Web Crypto API (AES-256-GCM) · Cloudflare R2 · GitHub Pages Actions

---

## 🔒 Vault & Multi-User Access

`public/library.vault` supports **single or multiple separate passwords** via per-user AES-256 key wrapping (`v2` vault format) at `$0` cost on static GitHub Pages:

* **Single owner passphrase:**
  ```bash
  node encrypt_vault.mjs "your-private-passphrase"
  ```
* **Add another user with their own password (keeps existing users intact):**
  ```bash
  node encrypt_vault.mjs add "friend" "their-password" "your-existing-password"
  ```
* **Configure multiple users or rotate keys:**
  ```bash
  node encrypt_vault.mjs set "owner:YourPass" "friend:FriendPass"
  ```
* **List or remove user slots:**
  ```bash
  node encrypt_vault.mjs list
  node encrypt_vault.mjs remove "friend"
  ```

See [SECURITY.md](SECURITY.md) for optional `$0` Cloudflare Pages + Zero Trust Access setup.

---

## 🚀 Run Locally

```bash
npm install
npm run dev
```

To automatically scan your Android phone's `Music` folder, upload only new tracks & covers to Cloudflare R2, update `library.json`, re-encrypt `public/library.vault`, and push to GitHub in 1 tap, see [ANDROID_SYNC.md](ANDROID_SYNC.md) (`sync_music.py`).

To extract album palettes, update the encrypted vault, and build for production:

```bash
python extract_palettes.py
node encrypt_vault.mjs "your-passphrase"
npm run build
npm run preview
```

---

Built by **Umer Azmi** · © 2026
