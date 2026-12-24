# UA Music - Phone Organizer & Automatic Sync (No Full Repo Required)

Two lightweight scripts run right on your Android phone inside a tiny `~/ua-sync` folder (~50 KB total - you do **not** need to clone `ua-music`):

1. **`organize_music.py`** - Arranges loose songs from `Download`, `Recordings`, `Sounds`, and stray `Music` folders into:
   ```
   Music/
     Arabic/<Artist>/<song>
     Hindi/<Artist>/<song>
     English/<Artist>/<song>
     Spanish/<Artist>/<song>
     Ringtones/<file>
     Recordings/<file>
     Unknown/<file>        (audio/recordings missing metadata)
   ```
   - Removes nested `<Album>` folders inside `<Artist>` (puts songs directly inside `<Artist>`).
   - Moves loose files from other folders inside `Music` and deletes truly empty folders cleanly.

2. **`sync_music.py`** - Scans your `Music` folder (skipping `Ringtones`, `Recordings`, `Unknown`), extracts tags/covers/colors for **new songs only**, uploads them directly to Cloudflare R2, updates `public/library.vault` (preserving `owner` + `friend` logins), and publishes directly via GitHub API.

---

## What to Keep vs What You Can Uninstall on Android

| App | Keep or Uninstall? | Why |
| :--- | :--- | :--- |
| **Termux** (from F-Droid) | **Keep installed** | Runs `organize_music.py` and `sync_music.py` on your Android storage. |
| **Termux:Widget** (from F-Droid) | **Keep if you want 1-tap buttons** | Adds home-screen icons. You can uninstall it if you prefer opening Termux and typing `python sync_music.py --auto`. |
| **F-Droid** | **Optional (can uninstall)** | Only needed to download Termux + Termux:Widget (or keep it for updates). |
| **Git / full `ua-music` repo** | **Not needed at all** | `sync_music.py` fetches and updates only `public/library.vault` via GitHub API. |

---

## One-Time Setup Steps on Android (~3 Minutes)

1. Install **Termux** and **Termux:Widget** from **F-Droid** (do not use the outdated Play Store version).
2. Open **Termux**, allow storage permission, install minimal packages, and download only the 4 scripts into `~/ua-sync`:
   ```bash
   termux-setup-storage
   pkg update -y
   pkg install -y python python-pillow nodejs curl
   pip install mutagen boto3

   mkdir -p ~/ua-sync && cd ~/ua-sync
   curl -fsSLO https://raw.githubusercontent.com/UmerAzmi/ua-music/main/organize_music.py
   curl -fsSLO https://raw.githubusercontent.com/UmerAzmi/ua-music/main/sync_music.py
   curl -fsSLO https://raw.githubusercontent.com/UmerAzmi/ua-music/main/extract_palettes.py
   curl -fsSLO https://raw.githubusercontent.com/UmerAzmi/ua-music/main/encrypt_vault.mjs
   ```
3. Run the first-time setup wizard once:
   ```bash
   cd ~/ua-sync
   python sync_music.py --setup
   ```
   Enter once (saved privately in `.sync-config.json` on your phone):
   - Music folder: `/storage/emulated/0/Music`
   - Cloudflare Account ID + R2 Bucket (`ua-music`) + R2 API Token (Read & Write)
   - Your `owner` Vault Passphrase
   - A fine-grained GitHub Token (with **Contents: Read and Write** permission on `UmerAzmi/ua-music` only)

4. *(Recommended safe check first)* Preview what `organize_music.py` will move without touching anything yet:
   ```bash
   python ~/ua-sync/organize_music.py --dry-run
   ```

---

## Add 1-Tap Buttons to Your Android Home Screen

Run this once in Termux to create two home-screen shortcuts:

```bash
mkdir -p ~/.shortcuts

cat << 'EOF' > ~/.shortcuts/1. Organize Music
#!/data/data/com.termux/files/usr/bin/bash
cd ~/ua-sync && python organize_music.py
echo ""
read -p "Organized! Press Enter to close..."
EOF

cat << 'EOF' > ~/.shortcuts/2. Sync UA Music
#!/data/data/com.termux/files/usr/bin/bash
cd ~/ua-sync && python sync_music.py --auto
echo ""
read -p "Synced! Press Enter to close..."
EOF

chmod +x ~/.shortcuts/*
```

Or combine both into one single button (`organize_music.py` followed immediately by `sync_music.py --auto`)! Long-press your Android home screen -> **Widgets** -> add **Termux:Widget**.
