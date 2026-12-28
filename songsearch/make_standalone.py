"""Build standalone offline search.html with matched-line & language-order parity (stdlib only)."""

import json
import os
import re
import shutil
import sqlite3
import sys

from search_core import make_key_words

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
INDEX_DB = os.path.join(BASE_DIR, "index", "index.db")
SNAPSHOT_DB = os.path.normpath(os.path.join(BASE_DIR, "..", "data", "vvdata", "songs", "songs.db"))
ALIASES_PATH = os.path.join(BASE_DIR, "aliases.json")
OUT_HTML = os.path.join(BASE_DIR, "search.html")
CKPT_HTML = os.path.join(BASE_DIR, "..", "_checkpoints", "pre-e2", "search.html")
MAX_BYTES = 25 * 1024 * 1024

_SLIDE_RE = re.compile(r"<slide>", re.IGNORECASE)
_BR_RE = re.compile(r"<BR>", re.IGNORECASE)
_SCRIPT_DISPLAY_RE = re.compile(r"[\u0D00-\u0D7F\u0900-\u097F]")

PARITY_KEY_INPUTS = [
    "vishuddharude samsargam",
    "swarga raajya",
    "yeshu",
    "swargha",
    "swarga",
    "vishudharude",
    "vishuddharude",
]


def safe_json(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", r"<\/")


def load_aliases() -> dict[str, str]:
    if not os.path.exists(ALIASES_PATH):
        return {}
    with open(ALIASES_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, dict):
        return {str(k).lower().strip(): str(v).lower().strip() for k, v in data.items()}
    return {}


def split_stanzas(text: str) -> list[str]:
    parts = [s.strip() for s in _SLIDE_RE.split(text or "")]
    while parts and parts[-1] == "":
        parts.pop()
    return parts


def split_lines(stanza: str) -> list[str]:
    return [ln.strip() for ln in _BR_RE.split(stanza or "") if ln.strip()]


def load_index_rows() -> list[list]:
    uri = "file:///" + INDEX_DB.replace("\\", "/") + "?mode=ro"
    con = sqlite3.connect(uri, uri=True)
    rows = con.execute(
        """
        SELECT song_id, stanza_no, is_song_first, keys, script_line, roman_line, name, cat
        FROM firstlines
        """
    ).fetchall()
    con.close()
    return [
        [sid, sno, isf, keys or "", sline or "", rline or "", name or "", cat or ""]
        for sid, sno, isf, keys, sline, rline, name, cat in rows
    ]


def load_song_lines(song_ids: set[int]) -> dict[str, list[list[list[str]]]]:
    """Return { str(song_id): [ [ [roman, script_filtered, keys_str], ... ], ... ] }."""
    uri = "file:///" + SNAPSHOT_DB.replace("\\", "/") + "?mode=ro"
    con = sqlite3.connect(uri, uri=True)
    rows = con.execute(
        "SELECT id, lyrics, lyrics2 FROM sm WHERE lyrics2 IS NOT NULL AND TRIM(lyrics2) != ''"
    ).fetchall()
    con.close()

    out = {}
    for sid, lyr, lyr2 in rows:
        if sid not in song_ids:
            continue
        r_stanzas = split_stanzas(lyr2)
        s_stanzas = split_stanzas(lyr or "")
        stanzas_match = len(s_stanzas) == len(r_stanzas)
        st_arr = []
        for s_idx, r_st in enumerate(r_stanzas):
            r_lines = split_lines(r_st)
            s_lines = split_lines(s_stanzas[s_idx]) if stanzas_match else []
            lines_match = stanzas_match and (len(s_lines) == len(r_lines))
            ln_arr = []
            for l_idx, r_ln in enumerate(r_lines):
                kws = " ".join(make_key_words(r_ln))
                sc = s_lines[l_idx] if lines_match else ""
                if sc and not _SCRIPT_DISPLAY_RE.search(sc):
                    sc = ""
                ln_arr.append([r_ln, sc, kws])
            st_arr.append(ln_arr)
        out[str(sid)] = st_arr
    return out


def build_html(
    rows: list[list],
    song_lines: dict,
    aliases: dict[str, str],
    parity_keys: list[dict],
) -> str:
    rows_json = safe_json(rows)
    lines_json = safe_json(song_lines)
    aliases_json = safe_json(aliases)
    parity_json = safe_json(parity_keys)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Song Search (Offline)</title>
  <style>
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      padding: 16px;
      background: #0f1115;
      color: #f1f5f9;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      font-size: 18px;
      line-height: 1.4;
    }}
    .wrap {{ max-width: 760px; margin: 0 auto; }}
    h1 {{ margin: 0 0 12px 0; font-size: 1.5rem; font-weight: 700; color: #e2e8f0; }}
    #q {{
      width: 100%;
      padding: 14px 16px;
      font-size: 1.25rem;
      border-radius: 12px;
      border: 2px solid #334155;
      background: #1e293b;
      color: #ffffff;
      outline: none;
    }}
    #q:focus {{ border-color: #38bdf8; }}
    #meta {{ margin: 10px 4px 14px 4px; font-size: 0.95rem; color: #94a3b8; min-height: 1.3em; }}
    .badge {{
      display: inline-block;
      margin-left: 8px;
      padding: 2px 8px;
      border-radius: 6px;
      background: #92400e;
      color: #fef3c7;
      font-size: 0.85rem;
      font-weight: 600;
    }}
    .card {{
      background: #181c24;
      border: 1px solid #2b3444;
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 12px;
    }}
    .top {{ display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }}
    .name {{ font-size: 1.25rem; font-weight: 700; color: #f8fafc; }}
    .sub {{ margin-top: 4px; font-size: 0.95rem; color: #94a3b8; }}
    .label {{ font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; margin-top: 10px; }}
    .matched {{ margin-top: 2px; font-size: 1.1rem; color: #e2e8f0; }}
    .matched mark {{ background: #1d4ed8; color: #ffffff; padding: 0 3px; border-radius: 4px; }}
    .script {{ margin-top: 4px; font-size: 1.2rem; color: #fde68a; }}
    .starts {{ margin-top: 8px; font-size: 0.9rem; color: #94a3b8; }}
    button.copy {{
      flex-shrink: 0;
      padding: 10px 14px;
      font-size: 0.95rem;
      font-weight: 600;
      border: none;
      border-radius: 8px;
      background: #2563eb;
      color: #ffffff;
      cursor: pointer;
    }}
    button.copy:active {{ background: #1d4ed8; }}
    .empty {{ color: #64748b; padding: 18px 4px; }}
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Song Search (Offline)</h1>
    <input id="q" type="search" placeholder="Type phonetic lyrics (e.g. vishuddharude samsargam)" autocomplete="off" autofocus />
    <div id="meta"></div>
    <div id="results"></div>
  </div>
  <script>
    const VV_ROWS = {rows_json};
    const VV_LINES = {lines_json};
    const VV_ALIASES = {aliases_json};
    const VV_PARITY = {parity_json};

    const _CLEAN_RE = /[^a-z ]+/g;
    const _SILENT_H_RE = /(?<![sctdbkpg])h/g;
    const _REPEAT_RE = /([a-z])\\1+/g;
    const _C_MAP_RE = /c(?=[aoubcdfghjklmnpqrstvwxyz]|$)/g;
    const _WORD_CLEAN_RE = /[^a-zA-Z ]+/g;
    const _SCRIPT_DISPLAY_RE = /[\\u0D00-\\u0D7F\\u0900-\\u097F]/;

    function normalizeWord(word) {{
      let w = word.replace(_SILENT_H_RE, "");
      w = w
        .replace(/aa/g, "a")
        .replace(/ee/g, "i")
        .replace(/ii/g, "i")
        .replace(/oo/g, "u")
        .replace(/uu/g, "u")
        .replace(/ai/g, "ay");
      w = w.replace(_REPEAT_RE, "$1");
      w = w.replace(/v/g, "w").replace(/z/g, "j");
      w = w.replace(_C_MAP_RE, "k");
      return w;
    }}

    function makeKeyWords(text) {{
      const cleaned = String(text || "").toLowerCase().replace(_CLEAN_RE, " ");
      const out = [];
      const parts = cleaned.trim().split(/\\s+/);
      for (let i = 0; i < parts.length; i++) {{
        if (!parts[i]) continue;
        const k = normalizeWord(parts[i]);
        if (k.length >= 2) out.push(k);
      }}
      return out;
    }}

    function queryToKeys(query) {{
      const cleaned = String(query || "").toLowerCase().replace(_WORD_CLEAN_RE, " ");
      const raw = cleaned.trim().split(/\\s+/);
      const expanded = [];
      for (let i = 0; i < raw.length; i++) {{
        const w = raw[i];
        if (!w) continue;
        expanded.push(Object.prototype.hasOwnProperty.call(VV_ALIASES, w) ? VV_ALIASES[w] : w);
      }}
      return makeKeyWords(expanded.join(" "));
    }}

    function wordMatch(qw, word, isLast) {{
      return isLast ? word.startsWith(qw) : (word === qw);
    }}

    function langGroup(cat) {{
      const c = String(cat || "").toLowerCase();
      if (c.indexOf("malayalam") !== -1) return 0;
      if (c.indexOf("hindi") !== -1) return 1;
      return 2;
    }}

    function filterScript(s) {{
      return (s && _SCRIPT_DISPLAY_RE.test(s)) ? s : "";
    }}

    function attachMatchedLines(results, qKeys) {{
      const m = qKeys.length;
      for (let i = 0; i < results.length; i++) {{
        const r = results[i];
        const stanzas = VV_LINES[String(r.song_id)] || [];
        let bestHits = -1;
        let bestRoman = r.roman_line;
        let bestScript = r.script_line;
        let bestStanza = r.stanza_no;

        for (let sIdx = 0; sIdx < stanzas.length; sIdx++) {{
          const lines = stanzas[sIdx];
          for (let lIdx = 0; lIdx < lines.length; lIdx++) {{
            const ln = lines[lIdx];
            const kws = ln[2] ? ln[2].split(" ") : [];
            let hits = 0;
            for (let qi = 0; qi < m; qi++) {{
              const qw = qKeys[qi];
              const isLast = (qi === m - 1);
              for (let j = 0; j < kws.length; j++) {{
                if (wordMatch(qw, kws[j], isLast)) {{
                  hits++;
                  break;
                }}
              }}
            }}
            if (hits > bestHits) {{
              bestHits = hits;
              bestRoman = ln[0];
              bestScript = ln[1];
              bestStanza = sIdx + 1;
            }}
          }}
        }}

        if (bestHits <= 0) {{
          bestHits = 0;
          bestRoman = r.roman_line;
          bestScript = r.script_line;
          bestStanza = r.stanza_no;
        }}
        r.matched_roman = bestRoman;
        r.matched_script = filterScript(bestScript);
        r.matched_stanza = bestStanza;
        r.matched_hits = bestHits;
        r.query_word_count = m;
      }}
      return results;
    }}

    const VV_ENTRIES = VV_ROWS.map(r => [
      r[0], r[1], r[2], r[3] ? r[3].split(" ") : [], r[4], r[5], r[6], r[7]
    ]);

    function searchSongs(query, limit = 5) {{
      const t0 = performance.now();
      const qKeys = queryToKeys(query);
      if (qKeys.length === 0) {{
        return {{ query, keys: [], fallback: false, results: [], elapsed_ms: 0 }};
      }}
      const m = qKeys.length;
      const bestBySong = new Map();

      for (let idx = 0; idx < VV_ENTRIES.length; idx++) {{
        const e = VV_ENTRIES[idx];
        const kws = e[3];
        if (kws.length === 0) continue;

        let pos = 0;
        let stanzaHits = 0;
        for (let qi = 0; qi < m; qi++) {{
          const qw = qKeys[qi];
          const isLast = (qi === m - 1);
          for (let j = pos; j < kws.length; j++) {{
            if (wordMatch(qw, kws[j], isLast)) {{
              stanzaHits++;
              pos = j + 1;
              break;
            }}
          }}
        }}

        let songFirstHits = 0;
        if (e[2] === 1) {{
          for (let qi = 0; qi < m; qi++) {{
            const qw = qKeys[qi];
            const isLast = (qi === m - 1);
            for (let j = 0; j < kws.length; j++) {{
              if (wordMatch(qw, kws[j], isLast)) {{
                songFirstHits++;
                break;
              }}
            }}
          }}
        }}

        const score = (stanzaHits * 3) + (songFirstHits * 2);
        if (score <= 0) continue;

        const sid = e[0];
        const sno = e[1];
        const prev = bestBySong.get(sid);
        if (!prev || score > prev.score || (score === prev.score && sno < prev.stanza_no)) {{
          bestBySong.set(sid, {{
            song_id: sid,
            stanza_no: sno,
            script_line: e[4],
            roman_line: e[5],
            name: e[6],
            cat: e[7],
            score,
            fallback: false
          }});
        }}
      }}

      if (bestBySong.size > 0) {{
        const top20 = Array.from(bestBySong.values())
          .sort((a, b) => (b.score - a.score) || (a.stanza_no - b.stanza_no) || (a.song_id - b.song_id))
          .slice(0, 20);
        const ordered = top20
          .sort((a, b) => (langGroup(a.cat) - langGroup(b.cat)) || (b.score - a.score))
          .slice(0, limit);
        attachMatchedLines(ordered, qKeys);
        return {{
          query,
          keys: qKeys,
          fallback: false,
          results: ordered,
          elapsed_ms: Math.round((performance.now() - t0) * 100) / 100
        }};
      }}

      const fbBySong = new Map();
      for (let idx = 0; idx < VV_ENTRIES.length; idx++) {{
        const e = VV_ENTRIES[idx];
        const kws = e[3];
        if (kws.length === 0) continue;
        let score = 0;
        for (let qi = 0; qi < m; qi++) {{
          const qw = qKeys[qi];
          const isLast = (qi === m - 1);
          for (let j = 0; j < kws.length; j++) {{
            if (wordMatch(qw, kws[j], isLast)) {{
              score++;
              break;
            }}
          }}
        }}
        if (score <= 0) continue;
        const sid = e[0];
        const sno = e[1];
        const prev = fbBySong.get(sid);
        if (!prev || score > prev.score || (score === prev.score && sno < prev.stanza_no)) {{
          fbBySong.set(sid, {{
            song_id: sid,
            stanza_no: sno,
            script_line: e[4],
            roman_line: e[5],
            name: e[6],
            cat: e[7],
            score,
            fallback: true
          }});
        }}
      }}

      const top20Fb = Array.from(fbBySong.values())
        .sort((a, b) => (b.score - a.score) || (a.stanza_no - b.stanza_no) || (a.song_id - b.song_id))
        .slice(0, 20);
      const orderedFb = top20Fb
        .sort((a, b) => (langGroup(a.cat) - langGroup(b.cat)) || (b.score - a.score))
        .slice(0, limit);
      attachMatchedLines(orderedFb, qKeys);
      return {{
        query,
        keys: qKeys,
        fallback: orderedFb.length > 0,
        results: orderedFb,
        elapsed_ms: Math.round((performance.now() - t0) * 100) / 100
      }};
    }}

    window.vvRunParityTest = function () {{
      return VV_PARITY.map(t => {{
        const actual = makeKeyWords(t.input);
        return {{ input: t.input, expected: t.expected, actual, match: JSON.stringify(actual) === JSON.stringify(t.expected) }};
      }});
    }};

    const input = document.getElementById("q");
    const meta = document.getElementById("meta");
    const results = document.getElementById("results");
    let timer = null;

    function esc(s) {{
      return String(s || "").replace(/[&<>"']/g, c => (
        {{ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\\"": "&quot;", "'": "&#39;" }}[c]
      ));
    }}

    function highlightLine(line, qKeys) {{
      const text = String(line || "");
      if (!qKeys || qKeys.length === 0) return esc(text);
      return text.split(/(\\s+)/).map(tok => {{
        if (/^\\s+$/.test(tok)) return tok;
        const k = makeKeyWords(tok)[0] || "";
        if (!k) return esc(tok);
        const hit = qKeys.some((qw, qi) => (qi === qKeys.length - 1) ? k.startsWith(qw) : (k === qw));
        return hit ? `<mark>${{esc(tok)}}</mark>` : esc(tok);
      }}).join("");
    }}

    function copyTextFallback(title, btn) {{
      window.prompt("Copy song title:", title);
      btn.textContent = "Prompted";
      setTimeout(() => {{ btn.textContent = "Copy title"; }}, 1200);
    }}

    function runSearch(query) {{
      const trimmed = query.trim();
      if (!trimmed) {{
        meta.textContent = "";
        results.innerHTML = "";
        return;
      }}
      const data = searchSongs(trimmed, 5);
      const list = data.results || [];
      const qKeys = data.keys || [];
      let metaHtml = `${{list.length}} result${{list.length === 1 ? "" : "s"}} (${{data.elapsed_ms}} ms)`;
      if (data.fallback) metaHtml += `<span class="badge">fallback</span>`;
      meta.innerHTML = metaHtml;

      if (list.length === 0) {{
        results.innerHTML = `<div class="empty">No matching songs.</div>`;
        return;
      }}

      results.innerHTML = list.map(r => {{
        const mRoman = r.matched_roman || r.roman_line || "";
        const mScript = r.matched_script || "";
        const stanzaNo = r.matched_stanza || r.stanza_no;
        const showStarts = r.roman_line && r.roman_line.trim() !== mRoman.trim();
        return `
          <div class="card">
            <div class="top">
              <div>
                <div class="name">${{esc(r.name)}}${{r.fallback ? `<span class="badge">fallback</span>` : ""}}</div>
                <div class="sub">${{esc(r.cat)}} &middot; Stanza ${{esc(stanzaNo)}} &middot; Score ${{esc(r.score)}}</div>
              </div>
              <button class="copy" data-title="${{esc(r.name)}}">Copy title</button>
            </div>
            <div class="label">Matched line</div>
            <div class="matched">${{highlightLine(mRoman, qKeys)}}</div>
            ${{mScript ? `<div class="script">${{esc(mScript)}}</div>` : ""}}
            ${{showStarts ? `<div class="starts">Stanza starts with: ${{esc(r.roman_line)}}</div>` : ""}}
          </div>
        `;
      }}).join("");

      results.querySelectorAll("button.copy").forEach(btn => {{
        btn.addEventListener("click", async () => {{
          const title = btn.getAttribute("data-title") || "";
          if (navigator.clipboard && navigator.clipboard.writeText) {{
            try {{
              await navigator.clipboard.writeText(title);
              btn.textContent = "Copied!";
              setTimeout(() => {{ btn.textContent = "Copy title"; }}, 1200);
              return;
            }} catch {{}}
          }}
          copyTextFallback(title, btn);
        }});
      }});
    }}

    input.addEventListener("input", () => {{
      clearTimeout(timer);
      timer = setTimeout(() => runSearch(input.value), 150);
    }});
  </script>
</body>
</html>
"""


def main() -> None:
    rows = load_index_rows()
    song_ids = {r[0] for r in rows}
    song_lines = load_song_lines(song_ids)
    aliases = load_aliases()
    parity_keys = [{"input": s, "expected": make_key_words(s)} for s in PARITY_KEY_INPUTS]
    html = build_html(rows, song_lines, aliases, parity_keys)

    with open(OUT_HTML, "w", encoding="utf-8") as f:
        f.write(html)

    sz = os.path.getsize(OUT_HTML)
    print(f"Wrote {OUT_HTML} ({sz} B, {sz / (1024*1024):.2f} MB) with {len(rows)} index rows and {len(song_lines)} song line sets")
    if sz > MAX_BYTES:
        print(f"STOP: search.html ({sz} B) exceeds 25 MB limit! Restoring checkpoint copy.")
        if os.path.exists(CKPT_HTML):
            shutil.copy2(CKPT_HTML, OUT_HTML)
        sys.exit(1)


if __name__ == "__main__":
    main()
