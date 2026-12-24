# UA Music - 1-Tap Automatic Android Sync

Automatically scan your Android `Music` folder, skip songs you already have, extract tags + album art + colors, upload only new songs/covers to Cloudflare R2, update `library.json`, re-encrypt `public/library.vault` (keeping all `owner` & `friend` passwords intact), and push to GitHub.

---

## 1. One-Time Setup on Android (~3 Minutes)

1. Install **Termux** and **Termux:Widget** from **F-Droid** (do not use the old Play Store version).
2. Open **Termux** and grant storage access + install dependencies:
   ```bash
   termux-setup-storage
   pkg update -y
   pkg install -y python python-pillow nodejs git
   pip install mutagen boto3
   ```
3. Clone your repo and set Git identity + credentials once:
   ```bash
   git clone https://github.com/UmerAzmi/ua-music.git
   cd ua-music
   git config user.name "UmerAzmi"
   git config user.email "your-github-email@example.com"
   git config credential.helper store
   ```
   *(Run one `git push` or create a GitHub Personal Access Token once when prompted so future syncs push without asking.)*

4. Run the one-time sync wizard:
   ```bash
   python sync_music.py --setup
   ```
   It asks once for:
   - Your phone Music folder (`/storage/emulated/0/Music`)
   - Your Cloudflare R2 Account ID, Bucket (`ua-music`), Access Key ID & Secret Key (from **Cloudflare Dashboard -> R2 -> Manage R2 API Tokens -> Create API Token with Object Read & Write**)
   - Your `owner` Vault Passphrase

   All credentials are saved locally on your phone in `.sync-config.json` (gitignored).

---

## 2. Put a 1-Tap Sync Button on Your Android Home Screen

Create a Termux:Widget shortcut script once:

```bash
mkdir -p ~/.shortcuts
cat << 'EOF' > ~/.shortcuts/Sync UA Music
#!/data/data/com.termux/files/usr/bin/bash
cd ~/ua-music
python sync_music.py --auto
echo ""
read -p "Done! Press Enter to close..."
EOF
chmod +x ~/.shortcuts/Sync\ UA\ Music
```

Now long-press your Android home screen -> **Widgets** -> drag **Termux:Widget** onto your home screen -> tap **Sync UA Music** anytime you download new songs!

---

## 3. Useful Flags (Works on Laptop Too)

```bash
python sync_music.py --dry-run   # Preview new songs without uploading or changing vault
python sync_music.py             # Normal interactive sync
python sync_music.py --auto      # Zero-prompt sync (for shortcuts / automation)
```
