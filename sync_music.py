#!/usr/bin/env python3
"""
sync_music.py - Automatic Android (Termux) + Laptop Sync for UA Music.

Works in two modes seamlessly:
1. Full Git Repo Mode (when run inside a cloned ua-music git checkout on laptop).
2. Standalone Phone Mode (when placed in a small ~/ua-sync/ folder on Android -
   NO git clone needed! Fetches and pushes ONLY public/library.vault directly via GitHub API).

Automatically:
- Syncs latest public/library.vault from GitHub and decrypts your catalog.
- Scans your Music folder (excluding Ringtones, Recordings, Unknown) for new audio.
- Extracts ID3/MP4 tags, lyrics, album covers, and 2-color cover palettes.
- Uploads only missing audio + covers to Cloudflare R2 (Music/ and covers/).
- Updates public/library.vault (keeping all owner & friend slots intact) and publishes live!

Usage:
  python sync_music.py --setup      # One-time setup wizard
  python sync_music.py --auto       # Unattended sync (for Android home-screen shortcut)
  python sync_music.py --dry-run    # Preview what new songs & covers would sync
"""

import argparse
import base64
import getpass
import hashlib
import json
import os
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

try:
    from extract_palettes import DEFAULT_PALETTE, extract_palette_from_bytes
except Exception:
    DEFAULT_PALETTE = ["#e11d48", "#fb7185"]

    def extract_palette_from_bytes(_raw: bytes) -> list[str]:
        return list(DEFAULT_PALETTE)


ROOT = Path(__file__).resolve().parent
CONFIG_PATH = ROOT / ".sync-config.json"
LIB_PATH = ROOT / "library.json"
VAULT_PATH = ROOT / "public" / "library.vault"
COVERS_CACHE = ROOT / ".sync-covers"
AUDIO_EXTS = {".mp3", ".m4a", ".aac"}
DEFAULT_R2_PUBLIC_URL = "https://pub-24dbba953b5b4b12a9fdbd968454f295.r2.dev"
DEFAULT_ANDROID_MUSIC = "/storage/emulated/0/Music"
DEFAULT_GITHUB_REPO = "UmerAzmi/ua-music"
DEFAULT_EXCLUDED_DIRS = {"ringtones", "recordings", "unknown"}


def safe_filename(text: str) -> str:
    for ch in r'\/:*?"<>|':
        text = text.replace(ch, "_")
    return text.strip()


def make_id(artist: str, title: str, filename: str) -> str:
    raw = f"{artist}|{title}|{filename}".lower()
    return hashlib.md5(raw.encode("utf-8")).hexdigest()[:12]


def encode_url_segment(name: str) -> str:
    return urllib.parse.quote(name, safe="-_.!~*'()")


def is_git_repo() -> bool:
    return (ROOT / ".git").exists()


def github_request(url: str, token: str, method: str = "GET", body: dict | None = None) -> dict:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "UA-Music-Sync/1.0",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        headers["Content-Type"] = "application/json"

    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def pull_vault_via_github_api(repo: str, token: str) -> str:
    url = f"https://api.github.com/repos/{repo}/contents/public/library.vault?ref=main"
    res = github_request(url, token)
    raw = base64.b64decode(res["content"])
    VAULT_PATH.parent.mkdir(parents=True, exist_ok=True)
    VAULT_PATH.write_bytes(raw)
    return res["sha"]


def push_vault_via_github_api(repo: str, token: str, sha: str, new_count: int) -> None:
    if not token:
        raise RuntimeError(
            "Missing github_token in .sync-config.json. Run `python sync_music.py --setup`."
        )
    url = f"https://api.github.com/repos/{repo}/contents/public/library.vault"
    content_b64 = base64.b64encode(VAULT_PATH.read_bytes()).decode("ascii")
    msg = f"Sync {new_count} new track{'s' if new_count != 1 else ''} to vault"
    github_request(
        url,
        token,
        method="PUT",
        body={
            "message": msg,
            "content": content_b64,
            "sha": sha,
            "branch": "main",
        },
    )


def read_audio_metadata(filepath: Path) -> tuple[dict, bytes | None, str | None]:
    """Read tags, duration, lyrics, and embedded cover bytes from MP3/M4A."""
    from mutagen.easyid3 import EasyID3
    from mutagen.id3 import ID3
    from mutagen.mp3 import MP3
    from mutagen.mp4 import MP4

    ext = filepath.suffix.lower()
    tags: dict = {}
    cover_bytes: bytes | None = None
    cover_mime: str | None = None

    if ext == ".mp3":
        try:
            easy = EasyID3(str(filepath))
            tags["title"] = easy.get("title", [""])[0]
            tags["artist"] = easy.get("artist", [""])[0]
            tags["album"] = easy.get("album", [""])[0]
            tags["year"] = easy.get("date", [""])[0][:4]
            tags["genre"] = easy.get("genre", [""])[0]
            tags["track"] = easy.get("tracknumber", [""])[0].split("/")[0]
        except Exception:
            pass
        try:
            raw_id3 = ID3(str(filepath))
            for key in raw_id3.keys():
                if key.startswith("USLT") and "lyrics" not in tags:
                    tags["lyrics"] = str(raw_id3[key])
                elif key.startswith("APIC") and cover_bytes is None:
                    cover_bytes = raw_id3[key].data
                    cover_mime = raw_id3[key].mime or "image/jpeg"
        except Exception:
            pass
        try:
            tags["duration"] = round(MP3(str(filepath)).info.length, 2)
        except Exception:
            tags["duration"] = 0
    else:
        try:
            mp4 = MP4(str(filepath))
            t = mp4.tags or {}
            tags["title"] = str(t.get("\xa9nam", [""])[0])
            tags["artist"] = str(t.get("\xa9ART", [""])[0])
            tags["album"] = str(t.get("\xa9alb", [""])[0])
            tags["year"] = str(t.get("\xa9day", [""])[0])[:4]
            tags["genre"] = str(t.get("\xa9gen", [""])[0])
            trk = t.get("trkn", [(0, 0)])[0]
            tags["track"] = str(trk[0]) if isinstance(trk, tuple) else str(trk)
            lyr = t.get("\xa9lyr", [""])
            if lyr and lyr[0]:
                tags["lyrics"] = str(lyr[0])
            covr = t.get("covr")
            if covr:
                img = covr[0]
                cover_mime = "image/jpeg" if getattr(img, "imageformat", 13) == 13 else "image/png"
                cover_bytes = bytes(img)
            tags["duration"] = round(mp4.info.length, 2)
        except Exception:
            tags["duration"] = 0

    return tags, cover_bytes, cover_mime


def run_node_vault(args: list[str], passphrase: str) -> None:
    env = os.environ.copy()
    env["UA_VAULT_PASSPHRASE"] = passphrase
    proc = subprocess.run(
        ["node", str(ROOT / "encrypt_vault.mjs"), *args],
        cwd=str(ROOT),
        env=env,
        text=True,
        capture_output=True,
    )
    if proc.returncode != 0:
        msg = (proc.stderr or proc.stdout or "").strip()
        raise RuntimeError(msg or f"encrypt_vault.mjs failed ({proc.returncode})")
    if proc.stdout.strip():
        print(proc.stdout.strip())


def prompt_or_load_config(reconfigure: bool = False) -> dict:
    if CONFIG_PATH.exists() and not reconfigure:
        return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))

    print("=" * 56)
    print("  UA Music - First-Time Automatic Sync Setup")
    print("=" * 56)
    print("Saved locally only in .sync-config.json (never committed).\n")

    default_music = (
        DEFAULT_ANDROID_MUSIC
        if Path(DEFAULT_ANDROID_MUSIC).exists()
        else str(Path.home() / "Music")
    )

    music_dir = input(f"Phone/Local Music folder [{default_music}]: ").strip() or default_music
    r2_public = (
        input(f"R2 Public Base URL [{DEFAULT_R2_PUBLIC_URL}]: ").strip() or DEFAULT_R2_PUBLIC_URL
    ).rstrip("/")
    r2_account_id = input("Cloudflare Account ID (for R2 uploads): ").strip()
    r2_bucket = input("Cloudflare R2 Bucket Name [ua-music]: ").strip() or "ua-music"
    r2_access_key = input("R2 Access Key ID: ").strip()
    r2_secret_key = getpass.getpass("R2 Secret Access Key (hidden): ").strip()
    vault_pass = getpass.getpass("Owner Vault Passphrase (hidden): ").strip()

    github_repo = input(f"GitHub Repo [{DEFAULT_GITHUB_REPO}]: ").strip() or DEFAULT_GITHUB_REPO
    github_token = ""
    if not is_git_repo():
        print("\nStandalone mode (no repo clone): enter a GitHub token with Contents read/write")
        print("permission on ua-music so updates publish straight to GitHub.")
        github_token = getpass.getpass("GitHub Personal Access Token (hidden): ").strip()

    cfg = {
        "music_dir": music_dir,
        "recursive": True,
        "excluded_dirs": sorted(DEFAULT_EXCLUDED_DIRS),
        "r2_public_url": r2_public,
        "r2_account_id": r2_account_id,
        "r2_bucket": r2_bucket,
        "r2_access_key_id": r2_access_key,
        "r2_secret_access_key": r2_secret_key,
        "vault_passphrase": vault_pass,
        "github_repo": github_repo,
        "github_token": github_token,
        "audio_prefix": "Music",
        "covers_prefix": "covers",
    }
    CONFIG_PATH.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
    try:
        os.chmod(CONFIG_PATH, 0o600)
    except Exception:
        pass
    print(f"\nSaved config to {CONFIG_PATH.name}.\n")
    return cfg


def create_r2_client(cfg: dict):
    try:
        import boto3
        from botocore.config import Config
    except ImportError:
        print("ERROR: boto3 is required for Cloudflare R2 uploads. Run: pip install boto3")
        sys.exit(1)

    account_id = cfg.get("r2_account_id", "").strip()
    access_id = cfg.get("r2_access_key_id", "").strip()
    secret = cfg.get("r2_secret_access_key", "").strip()
    if not (account_id and access_id and secret):
        raise RuntimeError(
            "Missing Cloudflare R2 API credentials in .sync-config.json (run with --setup)."
        )

    return boto3.client(
        "s3",
        endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
        aws_access_key_id=access_id,
        aws_secret_access_key=secret,
        region_name="auto",
        config=Config(signature_version="s3v4"),
    )


def list_r2_keys(client, bucket: str, prefix: str) -> set[str]:
    existing: set[str] = set()
    paginator = client.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=bucket, Prefix=f"{prefix}/"):
        for obj in page.get("Contents", []):
            existing.add(obj["Key"])
    return existing


def scan_local_audio(music_dir: Path, recursive: bool, excluded_dirs: set[str]) -> list[Path]:
    if not music_dir.exists():
        raise RuntimeError(f"Music folder not found: {music_dir}")
    iterator = music_dir.rglob("*") if recursive else music_dir.iterdir()
    files: list[Path] = []
    for p in iterator:
        if not p.is_file() or p.suffix.lower() not in AUDIO_EXTS or p.name.startswith("."):
            continue
        try:
            rel_parts = p.relative_to(music_dir).parts
            if rel_parts and rel_parts[0].lower() in excluded_dirs:
                continue
        except ValueError:
            pass
        files.append(p)
    return sorted(files, key=lambda p: p.name.lower())


def git_commit_and_push(new_count: int) -> None:
    print("Committing & pushing updated public/library.vault...")
    subprocess.run(["git", "add", "public/library.vault"], cwd=str(ROOT), check=True)
    diff = subprocess.run(
        ["git", "diff", "--cached", "--quiet", "public/library.vault"], cwd=str(ROOT)
    )
    if diff.returncode == 0:
        print("No vault changes to commit.")
        return
    msg = f"Sync {new_count} new track{'s' if new_count != 1 else ''} to vault"
    subprocess.run(["git", "commit", "-m", msg], cwd=str(ROOT), check=True)
    subprocess.run(["git", "push", "origin", "main"], cwd=str(ROOT), check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Automatic UA Music Folder + R2 + Vault Sync")
    parser.add_argument("--setup", action="store_true", help="Re-enter R2 & folder configuration")
    parser.add_argument("--auto", action="store_true", help="Run non-interactively")
    parser.add_argument("--dry-run", action="store_true", help="Preview new tracks without uploading or writing")
    parser.add_argument("--no-pull", action="store_true", help="Skip fetching latest vault from GitHub")
    parser.add_argument("--no-push", action="store_true", help="Skip pushing updated vault to GitHub")
    parser.add_argument("--skip-r2", action="store_true", help="Skip R2 check/upload (local test mode)")
    args = parser.parse_args()

    try:
        import mutagen  # noqa: F401
    except ImportError:
        print("ERROR: mutagen is required. Install with: pip install mutagen")
        sys.exit(1)

    cfg = prompt_or_load_config(reconfigure=args.setup)
    vault_pass = cfg.get("vault_passphrase") or os.environ.get("UA_VAULT_PASSPHRASE", "")
    if not vault_pass and not args.auto:
        vault_pass = getpass.getpass("Owner Vault Passphrase: ").strip()
    if not vault_pass:
        raise SystemExit("Vault passphrase missing. Run `python sync_music.py --setup`.")

    use_git = is_git_repo()
    remote_vault_sha = ""
    repo_slug = cfg.get("github_repo", DEFAULT_GITHUB_REPO)
    gh_token = cfg.get("github_token", "")

    if not args.no_pull and not args.dry_run:
        if use_git:
            print("Pulling latest repository changes...")
            subprocess.run(["git", "pull", "--rebase", "--autostash"], cwd=str(ROOT), check=False)
        else:
            print("Fetching latest library.vault from GitHub...")
            remote_vault_sha = pull_vault_via_github_api(repo_slug, gh_token)

    if VAULT_PATH.exists():
        print("Decrypting public/library.vault...")
        run_node_vault(["decrypt", "library.json"], vault_pass)

    songs: list[dict] = (
        json.loads(LIB_PATH.read_text(encoding="utf-8")) if LIB_PATH.exists() else []
    )
    known_filenames = {s.get("filename", "") for s in songs if s.get("filename")}
    known_ids = {s.get("id", "") for s in songs if s.get("id")}

    music_dir = Path(cfg["music_dir"])
    excluded_dirs = {d.lower() for d in cfg.get("excluded_dirs", list(DEFAULT_EXCLUDED_DIRS))}
    local_files = scan_local_audio(music_dir, cfg.get("recursive", True), excluded_dirs)
    print(f"Found {len(local_files)} music tracks in {music_dir} (skipping {sorted(excluded_dirs)})")

    audio_prefix = cfg.get("audio_prefix", "Music").strip("/")
    covers_prefix = cfg.get("covers_prefix", "covers").strip("/")
    r2_base = cfg.get("r2_public_url", DEFAULT_R2_PUBLIC_URL).rstrip("/")
    bucket = cfg.get("r2_bucket", "ua-music")

    r2_client = None
    existing_r2_audio: set[str] = set()
    existing_r2_covers: set[str] = set()

    if not args.skip_r2 and not args.dry_run:
        r2_client = create_r2_client(cfg)
        print("Checking existing files on Cloudflare R2...")
        existing_r2_audio = list_r2_keys(r2_client, bucket, audio_prefix)
        existing_r2_covers = list_r2_keys(r2_client, bucket, covers_prefix)
        print(
            f"R2 currently holds {len(existing_r2_audio)} audio files and {len(existing_r2_covers)} covers."
        )

    COVERS_CACHE.mkdir(parents=True, exist_ok=True)
    added_songs: list[dict] = []
    uploaded_audio = 0
    uploaded_covers = 0
    palette_cache: dict[str, list[str]] = {}

    for filepath in local_files:
        fname = filepath.name
        tags, cover_bytes, cover_mime = read_audio_metadata(filepath)
        title = (tags.get("title") or filepath.stem).strip()
        artist = (tags.get("artist") or "").strip()
        album = (tags.get("album") or "").strip()
        track_id = make_id(artist, title, fname)

        audio_key = f"{audio_prefix}/{fname}"
        in_library = (fname in known_filenames) or (track_id in known_ids)
        need_audio_upload = r2_client is not None and (audio_key not in existing_r2_audio)

        if in_library and not need_audio_upload:
            continue

        cover_url = None
        palette = list(DEFAULT_PALETTE)

        if cover_bytes:
            ext = ".jpg" if "jpeg" in (cover_mime or "image/jpeg").lower() else ".png"
            base_label = f"{artist} - {album}" if (artist and album) else filepath.stem
            cover_filename = safe_filename(base_label) + ext
            cover_key = f"{covers_prefix}/{cover_filename}"

            if cover_filename in palette_cache:
                palette = palette_cache[cover_filename]
            else:
                try:
                    palette = extract_palette_from_bytes(cover_bytes)
                except Exception:
                    palette = list(DEFAULT_PALETTE)
                palette_cache[cover_filename] = palette

            if not args.dry_run:
                cover_local = COVERS_CACHE / cover_filename
                if not cover_local.exists():
                    cover_local.write_bytes(cover_bytes)

                if r2_client is not None and cover_key not in existing_r2_covers:
                    r2_client.upload_file(
                        str(cover_local),
                        bucket,
                        cover_key,
                        ExtraArgs={"ContentType": cover_mime or "image/jpeg"},
                    )
                    existing_r2_covers.add(cover_key)
                    uploaded_covers += 1

            cover_url = f"{r2_base}/{covers_prefix}/{encode_url_segment(cover_filename)}"

        if args.dry_run:
            action = "UPLOAD + ADD" if not in_library else "UPLOAD MISSING R2"
            print(f"  [DRY RUN] {action}: {title} - {artist or 'Unknown'} ({fname})")
            if not in_library:
                added_songs.append({"id": track_id, "title": title})
            continue

        if need_audio_upload and r2_client is not None:
            ctype = "audio/mpeg" if filepath.suffix.lower() == ".mp3" else "audio/mp4"
            print(f"  Uploading -> {audio_key}")
            r2_client.upload_file(
                str(filepath),
                bucket,
                audio_key,
                ExtraArgs={"ContentType": ctype},
            )
            existing_r2_audio.add(audio_key)
            uploaded_audio += 1

        if not in_library:
            entry = {
                "id": track_id,
                "title": title,
                "artist": artist,
                "album": album,
                "year": tags.get("year", ""),
                "genre": tags.get("genre", ""),
                "track": tags.get("track", ""),
                "duration": tags.get("duration", 0),
                "url": f"{r2_base}/{audio_prefix}/{encode_url_segment(fname)}",
                "filename": fname,
                "cover": cover_url,
                "palette": palette,
                "lyrics": tags.get("lyrics") or None,
            }
            songs.append(entry)
            known_filenames.add(fname)
            known_ids.add(track_id)
            added_songs.append(entry)

    if args.dry_run:
        print(f"\nDry run complete: {len(added_songs)} new song(s) detected.")
        return

    if not added_songs and uploaded_audio == 0 and uploaded_covers == 0:
        print("\nEverything is already synced! Zero new songs to upload.")
        return

    if added_songs:
        songs.sort(key=lambda s: ((s.get("artist") or "zzz").lower(), (s.get("title") or "").lower()))
        LIB_PATH.write_text(json.dumps(songs, ensure_ascii=False, indent=2), encoding="utf-8")
        print(
            f"\nAdded {len(added_songs)} new tracks -> library.json now has {len(songs)} songs."
        )
        print("Re-encrypting public/library.vault (preserving all existing user slots)...")
        run_node_vault(["update"], vault_pass)

        if not args.no_push:
            if use_git:
                git_commit_and_push(len(added_songs))
            else:
                if not remote_vault_sha:
                    remote_vault_sha = pull_vault_via_github_api(repo_slug, gh_token)
                print("Uploading updated library.vault via GitHub API...")
                push_vault_via_github_api(repo_slug, gh_token, remote_vault_sha, len(added_songs))
            print("Published! Live GitHub Pages site updates in ~20 seconds.")

    print(
        f"\nSync summary: +{len(added_songs)} tracks, {uploaded_audio} audio uploaded, {uploaded_covers} covers uploaded."
    )


if __name__ == "__main__":
    main()
