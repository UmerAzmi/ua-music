# UA Music - Free ($0) Security & Privacy Guide

## 1. What Is Already Active Right Now (Zero Cost, Zero Hassle)

UA Music now uses an **AES-256-GCM Encrypted Vault** (`public/library.vault`) instead of publishing plaintext `library.json`:

- Your song titles, artists, albums, lyrics, and Cloudflare R2 URLs are encrypted inside `public/library.vault` using **PBKDF2-SHA256 (250,000 iterations)** + **AES-256-GCM**.
- `library.json` is listed in `.gitignore` so future commits never push plaintext song lists to GitHub.
- When you unlock the app once with **"Keep this device unlocked"** enabled, your browser saves the derived key locally (`localStorage`) so your own phone and laptop open **straight into your music without asking for a password every time**.
- On any unknown device or browser, visitors only see the Lock Screen and cannot read `library.vault`.
- You can click **Lock Vault** in the sidebar at any time on a shared computer.

### How to Change Passphrases or Add Multiple Users

`public/library.vault` uses **v2 multi-user key wrapping** (`PBKDF2-SHA256` 250,000 iterations + `AES-256-GCM`), so you can have **one owner password** or give **separate users their own individual passwords**:

- **Set/change your single owner password:**
  ```bash
  node encrypt_vault.mjs "your-private-passphrase"
  ```
- **Add another user with a separate password (without needing other users' passwords):**
  ```bash
  node encrypt_vault.mjs add "friend" "their-password" "your-existing-password"
  ```
- **Set multiple users at once (also rotates the master vault key when revoking someone):**
  ```bash
  node encrypt_vault.mjs set "owner:YourPass" "friend1:TheirPass"
  ```
- **List or remove a user slot:**
  ```bash
  node encrypt_vault.mjs list
  node encrypt_vault.mjs remove "friend1"
  ```

After updating songs (`generate_library.py` -> `python extract_palettes.py`) or changing users, commit and push `public/library.vault` (`git add public/library.vault && git commit -m "Update encrypted vault" && git push`).
*(Never put real passphrases inside any tracked file.)*

---

## 2. Optional Upgrade: Total Lock-Down for $0 (Private Repo + 30-Day Google Login)

Because **free GitHub Pages requires a public repository** (and older git commits already contain the old `library.json`), someone digging through GitHub history could inspect older commits or guess public `r2.dev` links.

If you want **100% private hosting + a real server-side login wall that only asks you once a month** - still **$0/month**:

### Step A - Move Hosting from GitHub Pages to Cloudflare Pages (Free)
1. In your GitHub repo settings (`UmerAzmi/ua-music`), change visibility from **Public** to **Private**.
2. Open the **Cloudflare Dashboard** -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
3. Select your private `UmerAzmi/ua-music` repo (Build command: `npm run build`; Output directory: `dist`).
4. Cloudflare Pages free plan gives **unlimited bandwidth** and deploys private repos automatically on every `git push`.

### Step B - Put Cloudflare Zero Trust Access in Front (Free up to 50 Users)
1. In Cloudflare Dashboard -> **Zero Trust** -> **Access** -> **Applications** -> **Add an application** -> **Self-hosted**.
2. Point it at your Cloudflare Pages domain (`*.pages.dev` or custom domain).
3. Add an **Allow** policy: `Emails` = *your Gmail / email* (or Google/GitHub login).
4. Set **Session Duration** to **1 month** - so on your phone/laptop you sign in once a month and never get nagged.

### Step C - Optional Private R2 Worker (Stops Direct `.mp3` Hotlinking for $0)
1. Turn **off** public `r2.dev` access on your R2 bucket in Cloudflare.
2. Bind the R2 bucket (`MY_BUCKET`) to a free Cloudflare Worker (100,000 requests/day free) behind the same domain/Zero Trust Access so only authenticated sessions can fetch `/Music/*` and `/covers/*`:

```js
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const key = decodeURIComponent(url.pathname.slice(1));
    const object = await env.MY_BUCKET.get(key);
    if (!object) return new Response('Not found', { status: 404 });

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('accept-ranges', 'bytes');
    return new Response(object.body, { headers });
  }
};
```

