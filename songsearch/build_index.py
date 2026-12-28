"""Build first-line phonetic index from live songs.db (mode=ro) and run self-test."""

import os
import random
import re
import sqlite3
import sys

from search_core import make_key_string, make_key_words

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SNAPSHOT_DB = os.path.normpath(os.path.join(BASE_DIR, "..", "data", "vvdata", "songs", "songs.db"))
INDEX_DB = os.path.join(BASE_DIR, "index", "index.db")

_SLIDE_RE = re.compile(r"<slide>", re.IGNORECASE)
_BR_RE = re.compile(r"<BR>", re.IGNORECASE)


def split_stanzas(text: str) -> list[str]:
    parts = [s.strip() for s in _SLIDE_RE.split(text or "")]
    while parts and parts[-1] == "":
        parts.pop()
    return parts


def first_line_of(stanza: str) -> str:
    for line in _BR_RE.split(stanza or ""):
        s = line.strip()
        if s:
            return s
    return ""


def build_index() -> tuple[int, int]:
    if os.path.exists(INDEX_DB):
        os.remove(INDEX_DB)

    snap_uri = "file:///" + SNAPSHOT_DB.replace("\\", "/") + "?mode=ro"
    snap_con = sqlite3.connect(snap_uri, uri=True)
    snap_cur = snap_con.cursor()
    rows = snap_cur.execute(
        "SELECT id, name, cat, lyrics, lyrics2 FROM sm WHERE lyrics2 IS NOT NULL AND TRIM(lyrics2) != ''"
    ).fetchall()
    snap_con.close()

    idx_con = sqlite3.connect(INDEX_DB)
    idx_cur = idx_con.cursor()
    idx_cur.execute(
        """
        CREATE TABLE firstlines (
            song_id INTEGER,
            stanza_no INTEGER,
            is_song_first INTEGER,
            keys TEXT,
            script_line TEXT,
            roman_line TEXT,
            name TEXT,
            cat TEXT
        )
        """
    )

    songs_indexed = 0
    rows_written = 0
    batch = []

    for song_id, name, cat, lyrics, lyrics2 in rows:
        roman_stanzas = split_stanzas(lyrics2)
        if not roman_stanzas:
            continue
        script_stanzas = split_stanzas(lyrics or "")
        counts_match = len(script_stanzas) == len(roman_stanzas)

        wrote_any = False
        for idx, r_stanza in enumerate(roman_stanzas):
            roman_line = first_line_of(r_stanza)
            keys = make_key_string(roman_line)
            if not keys:
                continue
            script_line = first_line_of(script_stanzas[idx]) if counts_match else ""
            is_song_first = 1 if (idx == 0) else 0
            batch.append(
                (
                    song_id,
                    idx + 1,
                    is_song_first,
                    keys,
                    script_line,
                    roman_line,
                    name or "",
                    cat or "",
                )
            )
            wrote_any = True
            rows_written += 1

        if wrote_any:
            songs_indexed += 1

    idx_cur.execute("BEGIN")
    idx_cur.executemany(
        """
        INSERT INTO firstlines (
            song_id, stanza_no, is_song_first, keys, script_line, roman_line, name, cat
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        batch,
    )
    idx_cur.execute("CREATE INDEX idx_firstlines_song_id ON firstlines(song_id)")
    idx_con.commit()
    idx_con.close()

    return songs_indexed, rows_written


def self_test(sample_size: int = 300, seed: int = 42) -> tuple[int, int, float]:
    idx_uri = "file:///" + INDEX_DB.replace("\\", "/") + "?mode=ro"
    con = sqlite3.connect(idx_uri, uri=True)
    all_rows = con.execute(
        "SELECT song_id, stanza_no, is_song_first, keys FROM firstlines"
    ).fetchall()
    con.close()

    entries = [(sid, sno, isf, keys.split()) for sid, sno, isf, keys in all_rows]
    stanza1_by_song = {}
    for sid, sno, isf, kws in entries:
        if isf == 1 and len(kws) >= 2:
            stanza1_by_song[sid] = kws

    eligible_ids = sorted(stanza1_by_song.keys())
    rng = random.Random(seed)
    sample_ids = rng.sample(eligible_ids, min(sample_size, len(eligible_ids)))

    hits = 0
    for target_sid in sample_ids:
        q = stanza1_by_song[target_sid][:2]
        song_best = {}
        for sid, sno, isf, kws in entries:
            matched = 0
            for qw in q:
                if any(w.startswith(qw) for w in kws):
                    matched += 1
            if matched == 0:
                continue
            score = matched * (3 + (2 if isf == 1 else 0))
            prev = song_best.get(sid, 0)
            if score > prev:
                song_best[sid] = score

        top5 = [
            sid
            for sid, _ in sorted(song_best.items(), key=lambda x: (-x[1], x[0]))[:5]
        ]
        if target_sid in top5:
            hits += 1

    tested = len(sample_ids)
    rate = (hits / tested) if tested else 0.0
    return hits, tested, rate


if __name__ == "__main__":
    songs_indexed, rows_written = build_index()
    print(f"Songs indexed: {songs_indexed}")
    print(f"Rows written: {rows_written}")
    print(f"Index path: {INDEX_DB} ({os.path.getsize(INDEX_DB)} B)")

    hits, tested, rate = self_test(300, 42)
    print(f"Self-test: {hits}/{tested} ({rate:.4f} / {rate*100:.2f}%)")
    if rate < 0.90:
        print("STOP: Hit rate below 0.90!")
        sys.exit(1)
