"""In-memory phonetic first-line search engine over index/index.db (stdlib only)."""

import json
import os
import re
import sqlite3

from search_core import make_key_words

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
INDEX_DB = os.path.join(BASE_DIR, "index", "index.db")
SNAPSHOT_DB = os.path.normpath(os.path.join(BASE_DIR, "..", "data", "vvdata", "songs", "songs.db"))
ALIASES_PATH = os.path.join(BASE_DIR, "aliases.json")

_WORD_CLEAN_RE = re.compile(r"[^a-zA-Z ]+")
_SLIDE_RE = re.compile(r"<slide>", re.IGNORECASE)
_BR_RE = re.compile(r"<BR>", re.IGNORECASE)
_SCRIPT_DISPLAY_RE = re.compile(r"[\u0D00-\u0D7F\u0900-\u097F]")


def _load_aliases() -> dict[str, str]:
    if not os.path.exists(ALIASES_PATH):
        return {}
    try:
        with open(ALIASES_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            return {str(k).lower().strip(): str(v).lower().strip() for k, v in data.items()}
    except Exception:
        pass
    return {}


def _lang_group(cat: str) -> int:
    c = (cat or "").lower()
    if "malayalam" in c:
        return 0
    if "hindi" in c:
        return 1
    return 2


def _split_stanzas(text: str) -> list[str]:
    parts = [s.strip() for s in _SLIDE_RE.split(text or "")]
    while parts and parts[-1] == "":
        parts.pop()
    return parts


def _split_lines(stanza: str) -> list[str]:
    return [ln.strip() for ln in _BR_RE.split(stanza or "") if ln.strip()]


def _filter_script(text: str) -> str:
    if text and _SCRIPT_DISPLAY_RE.search(text):
        return text
    return ""


class SearchEngine:
    def __init__(self, index_db: str = INDEX_DB, snapshot_db: str = SNAPSHOT_DB):
        self.index_db = index_db
        self.snapshot_db = snapshot_db
        self.aliases = _load_aliases()
        self.entries = []
        self._load_index()

    def _load_index(self) -> None:
        uri = "file:///" + self.index_db.replace("\\", "/") + "?mode=ro"
        con = sqlite3.connect(uri, uri=True)
        rows = con.execute(
            """
            SELECT song_id, stanza_no, is_song_first, keys, script_line, roman_line, name, cat
            FROM firstlines
            """
        ).fetchall()
        con.close()

        self.entries = [
            (
                song_id,
                stanza_no,
                is_song_first,
                (keys or "").split(),
                script_line or "",
                roman_line or "",
                name or "",
                cat or "",
            )
            for song_id, stanza_no, is_song_first, keys, script_line, roman_line, name, cat in rows
        ]

    def _query_to_keys(self, query: str) -> list[str]:
        cleaned = _WORD_CLEAN_RE.sub(" ", (query or "").lower())
        expanded_words = []
        for w in cleaned.split():
            expanded_words.append(self.aliases.get(w, w))
        return make_key_words(" ".join(expanded_words))

    @staticmethod
    def _matches(qw: str, word: str, is_last: bool) -> bool:
        return word.startswith(qw) if is_last else (word == qw)

    def _attach_matched_lines(self, results: list[dict], q_keys: list[str]) -> list[dict]:
        if not results:
            return results

        song_ids = [r["song_id"] for r in results]
        placeholders = ",".join("?" for _ in song_ids)
        snap_uri = "file:///" + self.snapshot_db.replace("\\", "/") + "?mode=ro"
        con = sqlite3.connect(snap_uri, uri=True)
        rows = con.execute(
            f"SELECT id, lyrics, lyrics2 FROM sm WHERE id IN ({placeholders})",
            song_ids,
        ).fetchall()
        con.close()
        lyrics_map = {sid: (lyr or "", lyr2 or "") for sid, lyr, lyr2 in rows}
        m = len(q_keys)

        for r in results:
            lyr, lyr2 = lyrics_map.get(r["song_id"], ("", ""))
            r_stanzas = _split_stanzas(lyr2)
            s_stanzas = _split_stanzas(lyr)
            stanzas_match = len(s_stanzas) == len(r_stanzas)

            best_hits = -1
            best_roman = r["roman_line"]
            best_script = r["script_line"]
            best_stanza = r["stanza_no"]

            for s_idx, r_st in enumerate(r_stanzas):
                r_lines = _split_lines(r_st)
                s_lines = _split_lines(s_stanzas[s_idx]) if stanzas_match else []
                lines_match = stanzas_match and (len(s_lines) == len(r_lines))
                for l_idx, r_ln in enumerate(r_lines):
                    kws = make_key_words(r_ln)
                    hits = 0
                    for qi, qw in enumerate(q_keys):
                        is_last = qi == (m - 1)
                        if any(self._matches(qw, w, is_last) for w in kws):
                            hits += 1
                    if hits > best_hits:
                        best_hits = hits
                        best_roman = r_ln
                        best_script = s_lines[l_idx] if lines_match else ""
                        best_stanza = s_idx + 1

            if best_hits <= 0:
                best_hits = 0
                best_roman = r["roman_line"]
                best_script = r["script_line"]
                best_stanza = r["stanza_no"]

            r["matched_roman"] = best_roman
            r["matched_script"] = _filter_script(best_script)
            r["matched_stanza"] = best_stanza
            r["matched_hits"] = best_hits
            r["query_word_count"] = m

        return results

    def search(self, query: str, limit: int = 5) -> dict:
        q_keys = self._query_to_keys(query)
        if not q_keys:
            return {"query": query, "keys": [], "fallback": False, "results": []}

        m = len(q_keys)
        best_by_song: dict[int, tuple] = {}

        for song_id, stanza_no, is_song_first, kws, script_line, roman_line, name, cat in self.entries:
            if not kws:
                continue
            pos = 0
            stanza_hits = 0
            for qi, qw in enumerate(q_keys):
                is_last = qi == (m - 1)
                for j in range(pos, len(kws)):
                    if self._matches(qw, kws[j], is_last):
                        stanza_hits += 1
                        pos = j + 1
                        break

            song_first_hits = 0
            if is_song_first == 1:
                for qi, qw in enumerate(q_keys):
                    is_last = qi == (m - 1)
                    if any(self._matches(qw, w, is_last) for w in kws):
                        song_first_hits += 1

            score = (stanza_hits * 3) + (song_first_hits * 2)
            if score <= 0:
                continue

            prev = best_by_song.get(song_id)
            if prev is None or score > prev[0] or (score == prev[0] and stanza_no < prev[1]):
                best_by_song[song_id] = (
                    score,
                    stanza_no,
                    {
                        "song_id": song_id,
                        "name": name,
                        "cat": cat,
                        "script_line": script_line,
                        "roman_line": roman_line,
                        "stanza_no": stanza_no,
                        "score": score,
                        "fallback": False,
                    },
                )

        if best_by_song:
            top20 = sorted(best_by_song.values(), key=lambda x: (-x[0], x[1], x[2]["song_id"]))[:20]
            ordered = sorted(top20, key=lambda x: (_lang_group(x[2]["cat"]), -x[0]))[:limit]
            results = self._attach_matched_lines([item[2] for item in ordered], q_keys)
            return {
                "query": query,
                "keys": q_keys,
                "fallback": False,
                "results": results,
            }

        # Fallback: unordered word match across all stored first lines (+1 per word)
        fb_by_song: dict[int, tuple] = {}
        for song_id, stanza_no, _isf, kws, script_line, roman_line, name, cat in self.entries:
            if not kws:
                continue
            score = 0
            for qi, qw in enumerate(q_keys):
                is_last = qi == (m - 1)
                if any(self._matches(qw, w, is_last) for w in kws):
                    score += 1
            if score <= 0:
                continue
            prev = fb_by_song.get(song_id)
            if prev is None or score > prev[0] or (score == prev[0] and stanza_no < prev[1]):
                fb_by_song[song_id] = (
                    score,
                    stanza_no,
                    {
                        "song_id": song_id,
                        "name": name,
                        "cat": cat,
                        "script_line": script_line,
                        "roman_line": roman_line,
                        "stanza_no": stanza_no,
                        "score": score,
                        "fallback": True,
                    },
                )

        top20_fb = sorted(fb_by_song.values(), key=lambda x: (-x[0], x[1], x[2]["song_id"]))[:20]
        ordered_fb = sorted(top20_fb, key=lambda x: (_lang_group(x[2]["cat"]), -x[0]))[:limit]
        results_fb = self._attach_matched_lines([item[2] for item in ordered_fb], q_keys)
        return {
            "query": query,
            "keys": q_keys,
            "fallback": len(results_fb) > 0,
            "results": results_fb,
        }
