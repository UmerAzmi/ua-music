#!/usr/bin/env python3
"""
organize_music.py - Automatic Phone & Local Music Library Organizer.

Arranges messy audio files from Download / Recordings / Music subfolders into:
  <Music>/
    Arabic/<Artist>/<song>
    Hindi/<Artist>/<song>
    English/<Artist>/<song>
    Spanish/<Artist>/<song>
    Ringtones/<file>
    Recordings/<file>
    Unknown/<file>      (recordings / audio files with no metadata)

Rules enforced:
- No Album folders inside Artist folders (flattens existing <Artist>/<Album>/<song> up).
- Any other non-standard folder inside <Music> has its audio files sorted & moved cleanly.
- Truly empty folders inside <Music> are deleted cleanly.
- Zero destructive overwrites (never deletes user audio; duplicate names or identical files handled safely).

Usage:
  python organize_music.py --dry-run    # Preview all moves safely (recommended first!)
  python organize_music.py              # Execute organization
"""

import argparse
import hashlib
import json
import os
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CONFIG_PATH = ROOT / ".sync-config.json"

AUDIO_EXTS = {".mp3", ".m4a", ".aac", ".flac", ".ogg", ".opus", ".wav", ".amr", ".3gp", ".wma"}
LANG_FOLDERS = {"arabic", "hindi", "english", "spanish"}
LANG_PROPER = {
    "arabic": "Arabic",
    "hindi": "Hindi",
    "english": "English",
    "spanish": "Spanish",
}
UTILITY_FOLDERS = {"ringtones", "recordings", "unknown"}

DEFAULT_ANDROID_MUSIC = "/storage/emulated/0/Music"
DEFAULT_ANDROID_SOURCES = [
    "/storage/emulated/0/Music",
    "/storage/emulated/0/Download",
    "/storage/emulated/0/Downloads",
    "/storage/emulated/0/Recordings",
    "/storage/emulated/0/Sounds",
]

ARABIC_RE = re.compile(r"[\u0600-\u06FF]")
DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
SPANISH_CHAR_RE = re.compile(r"[ñáéíóúü¿¡]", re.IGNORECASE)

HINDI_KEYWORDS = {
    "hindi", "bollywood", "desi", "punjabi", "urdu", "filmi", "sufi", "ghazal",
    "arijit", "atif", "pritam", "shreya", "sonu", "kk", "jubin", "badshah",
    "neha kakkar", "armaan malik", "ar rahman", "lata", "kishore", "rafi",
    "diljit", "ap dhillon", "sidhu", "yo yo", "vishal", "shekhar", "mithoon",
    "tum", "dil", "pyar", "pyaar", "ishq", "tera", "mera", "tere", "mere",
    "jaan", "mohabbat", "aashiqui", "sanam", "rabba", "zindagi", "khuda",
    "bekhayali", "channa", "jeena", "satranga", "kesariya", "khamoshiyan",
}
ARABIC_KEYWORDS = {
    "arabic", "khaleeji", "dabke", "amr diab", "nancy ajram", "elissa",
    "tamer hosny", "fairouz", "umm kulthum", "saad lamjarred", "hussain al jassmi",
    "kadim al sahir", "sherine", "assala", "rached", "wegz", "marwan pablo",
    "habibi", "qalbi", "bhebak", "omri", "rohi", "ghali", "leila", "ya salam",
    "nasheed",
}
SPANISH_KEYWORDS = {
    "spanish", "espanol", "latin", "reggaeton", "salsa", "bachata", "corrido",
    "bad bunny", "daddy yankee", "j balvin", "maluma", "ozuna", "karol g",
    "shakira", "enrique", "rosalia", "luis fonsi", "anuel", "nicky jam",
    "rauw alejandro", "feid", "peso pluma", "despacito", "bailando", "corazon",
    "mi gente", "quiero", "noche", "contigo",
}
ENGLISH_KEYWORDS = {
    "english", "pop", "rock", "hip-hop", "hip hop", "rap", "r&b", "rnb",
    "edm", "electronic", "indie", "country", "metal", "jazz",
}
RECORDING_STEM_RE = re.compile(
    r"^(rec[_\-\s]?\d|aud[_\-\s]?\d|ptt[_\-\s]?\d|recording|voice[\s_-]?\d|call[\s_-]|memo[\s_-]?\d)",
    re.IGNORECASE,
)


def safe_name(text: str) -> str:
    cleaned = text.strip()
    for ch in r'\/:*?"<>|':
        cleaned = cleaned.replace(ch, "_")
    return cleaned.strip(" .")


def primary_artist(artist_raw: str) -> str:
    """Normalize featured artists so a single clean Artist folder is created."""
    s = artist_raw.strip()
    if not s:
        return ""
    for sep in (" feat.", " ft.", " featuring ", " & ", ", ", " x ", " vs ", "/"):
        idx = s.lower().find(sep)
        if idx > 0:
            s = s[:idx].strip()
            break
    return safe_name(s)


def read_tags(filepath: Path) -> dict:
    from mutagen import File as MutagenFile
    from mutagen.easyid3 import EasyID3
    from mutagen.mp4 import MP4

    info = {"title": "", "artist": "", "album": "", "genre": "", "lyrics": ""}
    ext = filepath.suffix.lower()

    if ext == ".mp3":
        try:
            easy = EasyID3(str(filepath))
            info["title"] = (easy.get("title", [""])[0] or "").strip()
            info["artist"] = (easy.get("artist", [""])[0] or "").strip()
            info["album"] = (easy.get("album", [""])[0] or "").strip()
            info["genre"] = (easy.get("genre", [""])[0] or "").strip()
        except Exception:
            pass
    elif ext in {".m4a", ".aac"}:
        try:
            mp4 = MP4(str(filepath))
            t = mp4.tags or {}
            info["title"] = str(t.get("\xa9nam", [""])[0] or "").strip()
            info["artist"] = str(t.get("\xa9ART", [""])[0] or "").strip()
            info["album"] = str(t.get("\xa9alb", [""])[0] or "").strip()
            info["genre"] = str(t.get("\xa9gen", [""])[0] or "").strip()
        except Exception:
            pass
    else:
        try:
            mf = MutagenFile(str(filepath), easy=True)
            if mf and mf.tags:
                info["title"] = str(mf.tags.get("title", [""])[0] or "").strip()
                info["artist"] = str(mf.tags.get("artist", [""])[0] or "").strip()
                info["album"] = str(mf.tags.get("album", [""])[0] or "").strip()
                info["genre"] = str(mf.tags.get("genre", [""])[0] or "").strip()
        except Exception:
            pass

    return info


def detect_language(tags: dict, filepath: Path, existing_lang: str | None) -> str:
    combined = " ".join(
        [
            tags.get("title", ""),
            tags.get("artist", ""),
            tags.get("album", ""),
            tags.get("genre", ""),
            filepath.stem,
        ]
    )
    lowered = combined.lower()

    if ARABIC_RE.search(combined):
        return "Arabic"
    if DEVANAGARI_RE.search(combined):
        return "Hindi"

    # Match explicit keywords / known artists
    tokens = set(re.findall(r"[a-z0-9']+", lowered))
    for phrase in ARABIC_KEYWORDS:
        if (" " in phrase and phrase in lowered) or (phrase in tokens):
            return "Arabic"
    for phrase in HINDI_KEYWORDS:
        if (" " in phrase and phrase in lowered) or (phrase in tokens):
            return "Hindi"
    for phrase in SPANISH_KEYWORDS:
        if (" " in phrase and phrase in lowered) or (phrase in tokens):
            return "Spanish"
    if SPANISH_CHAR_RE.search(combined):
        return "Spanish"

    # Preserve existing language subfolder when the user already placed it there
    if existing_lang and existing_lang.lower() in LANG_PROPER:
        return LANG_PROPER[existing_lang.lower()]

    for phrase in ENGLISH_KEYWORDS:
        if (" " in phrase and phrase in lowered) or (phrase in tokens):
            return "English"

    return "English"


def file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def unique_dest(dest: Path, src: Path) -> tuple[Path | None, str]:
    """Return (target_path, reason). Returns (None, 'duplicate') if identical file exists."""
    if not dest.exists():
        return dest, "move"
    try:
        if dest.resolve() == src.resolve():
            return None, "already_in_place"
    except Exception:
        pass
    if dest.stat().st_size == src.stat().st_size and file_sha256(dest) == file_sha256(src):
        return None, "duplicate"

    stem = dest.stem
    suffix = dest.suffix
    i = 2
    while True:
        candidate = dest.with_name(f"{stem} ({i}){suffix}")
        if not candidate.exists():
            return candidate, "move_renamed"
        i += 1


def resolve_target(filepath: Path, music_root: Path, tags: dict) -> Path:
    rel_parts: tuple[str, ...] = ()
    try:
        rel_parts = filepath.relative_to(music_root).parts
    except ValueError:
        rel_parts = ()

    top_folder = rel_parts[0].lower() if len(rel_parts) >= 2 else ""
    filename_low = filepath.name.lower()
    ext = filepath.suffix.lower()

    # 1. Ringtones
    if (
        top_folder == "ringtones"
        or "ringtone" in filename_low
        or "ringtone" in tags.get("genre", "").lower()
        or "ringtone" in tags.get("album", "").lower()
    ):
        return music_root / "Ringtones" / filepath.name

    # 2. Missing metadata (no artist AND no title) -> Recordings vs Unknown
    has_artist = bool(tags.get("artist"))
    has_title = bool(tags.get("title"))

    if not has_artist and not has_title:
        # Already intentionally stored inside Music/Recordings stays Recordings
        if top_folder == "recordings":
            return music_root / "Recordings" / filepath.name
        # Metadata-less recordings or stray files in other folders go cleanly to Unknown
        return music_root / "Unknown" / filepath.name

    # Files explicitly tagged as voice recordings or recording formats in Recordings source
    in_phone_recordings_src = any(
        p.lower() in {"recordings", "sounds", "call recordings", "voice recorder"}
        for p in filepath.parts[:-1]
    )
    if (
        top_folder == "recordings"
        or in_phone_recordings_src
        or ext in {".amr", ".3gp"}
        or (RECORDING_STEM_RE.match(filepath.stem) and not has_artist)
    ):
        return music_root / "Recordings" / filepath.name

    # 3. Standard Song -> <Music>/<Language>/<Artist>/<filename> (NO Album folder!)
    lang = detect_language(tags, filepath, top_folder if top_folder in LANG_FOLDERS else None)
    artist_folder = primary_artist(tags.get("artist", ""))

    # Fallback: try "Artist - Title" filename pattern if artist tag was blank
    if not artist_folder and " - " in filepath.stem:
        artist_folder = primary_artist(filepath.stem.split(" - ", 1)[0])
    if not artist_folder:
        return music_root / "Unknown" / filepath.name

    return music_root / lang / artist_folder / filepath.name


def ensure_base_structure(music_root: Path, dry_run: bool) -> None:
    if dry_run:
        return
    for name in ["Arabic", "Hindi", "English", "Spanish", "Ringtones", "Recordings", "Unknown"]:
        (music_root / name).mkdir(parents=True, exist_ok=True)


def remove_empty_dirs(music_root: Path, dry_run: bool) -> int:
    removed = 0
    protected = {music_root.resolve()}
    for name in ["Arabic", "Hindi", "English", "Spanish", "Ringtones", "Recordings", "Unknown"]:
        protected.add((music_root / name).resolve())

    for current, dirs, files in os.walk(music_root, topdown=False):
        p = Path(current)
        if p.resolve() in protected:
            continue
        try:
            if not any(p.iterdir()):
                print(f"  {'[DRY RUN] ' if dry_run else ''}Delete empty folder: {p.relative_to(music_root)}")
                if not dry_run:
                    p.rmdir()
                removed += 1
        except OSError:
            pass
    return removed


def load_defaults() -> tuple[Path, list[Path]]:
    music_root = Path(DEFAULT_ANDROID_MUSIC if Path(DEFAULT_ANDROID_MUSIC).exists() else Path.home() / "Music")
    if CONFIG_PATH.exists():
        try:
            cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
            if cfg.get("music_dir"):
                music_root = Path(cfg["music_dir"])
        except Exception:
            pass

    sources = [music_root]
    for candidate in DEFAULT_ANDROID_SOURCES:
        cp = Path(candidate)
        if cp.exists() and cp not in sources:
            sources.append(cp)
    # On desktop fallback, check user Downloads too
    win_dl = Path.home() / "Downloads"
    if win_dl.exists() and win_dl not in sources:
        sources.append(win_dl)
    return music_root, sources


def main() -> None:
    parser = argparse.ArgumentParser(description="Organize phone & local audio into Music/<Language>/<Artist>/<song>")
    parser.add_argument("--music-dir", help="Target Music root folder")
    parser.add_argument("--sources", nargs="*", help="Additional folders to scan for loose songs")
    parser.add_argument("--dry-run", action="store_true", help="Preview moves and empty folder deletions only")
    args = parser.parse_args()

    try:
        import mutagen  # noqa: F401
    except ImportError:
        print("ERROR: mutagen is required. Install with: pip install mutagen")
        return

    default_music, default_sources = load_defaults()
    music_root = Path(args.music_dir) if args.music_dir else default_music
    sources: list[Path] = [music_root]
    for s in (args.sources if args.sources is not None else [str(x) for x in default_sources]):
        sp = Path(s)
        if sp.exists() and sp not in sources:
            sources.append(sp)

    ensure_base_structure(music_root, args.dry_run)

    # Deduplicate files across overlapping scan roots
    seen_real: set[Path] = set()
    audio_files: list[Path] = []
    for src_root in sources:
        if not src_root.exists():
            continue
        for p in sorted(src_root.rglob("*")):
            if not p.is_file() or p.suffix.lower() not in AUDIO_EXTS or p.name.startswith("."):
                continue
            rp = p.resolve()
            if rp in seen_real:
                continue
            seen_real.add(rp)
            audio_files.append(p)

    print(f"Scanning {len(audio_files)} audio file(s) across {len(sources)} folder(s)...")
    moved = 0
    skipped_same = 0
    skipped_dupe = 0

    for src in audio_files:
        tags = read_tags(src)
        desired = resolve_target(src, music_root, tags)
        try:
            if desired.resolve() == src.resolve():
                skipped_same += 1
                continue
        except Exception:
            pass

        final_dest, status = unique_dest(desired, src)
        if status == "already_in_place":
            skipped_same += 1
            continue
        if status == "duplicate" or final_dest is None:
            print(f"  [SKIP DUPLICATE] {src.name} (identical copy already at target)")
            skipped_dupe += 1
            continue

        rel_target = final_dest.relative_to(music_root) if music_root in final_dest.parents else final_dest
        print(f"  {'[DRY RUN] ' if args.dry_run else ''}Move: {src.name} -> {rel_target}")
        if not args.dry_run:
            final_dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(src), str(final_dest))
        moved += 1

    removed_dirs = remove_empty_dirs(music_root, args.dry_run)

    print(
        f"\nDone! Moved: {moved} | Already organized: {skipped_same} | Duplicates skipped: {skipped_dupe} | Empty folders deleted: {removed_dirs}"
    )


if __name__ == "__main__":
    main()
