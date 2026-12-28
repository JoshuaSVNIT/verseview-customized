"use strict";

const fs = require("fs");
const path = require("path");

const _CLEAN_RE = /[^a-z ]+/g;
const _SILENT_H_RE = /(?<![sctdbkpg])h/g;
const _REPEAT_RE = /([a-z])\1+/g;
const _C_MAP_RE = /c(?=[aoubcdfghjklmnpqrstvwxyz]|$)/g;
const _WORD_CLEAN_RE = /[^a-zA-Z ]+/g;
const _SLIDE_RE = /<slide>/i;
const _BR_RE = /<BR>/i;
const _SCRIPT_DISPLAY_RE = /[\u0D00-\u0D7F\u0900-\u097F]/;

function normalizeWord(word) {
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
}

function makeKeyWords(text) {
  const cleaned = String(text || "").toLowerCase().replace(_CLEAN_RE, " ");
  const out = [];
  const parts = cleaned.trim().split(/\s+/);
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i]) continue;
    const k = normalizeWord(parts[i]);
    if (k.length >= 2) out.push(k);
  }
  return out;
}

function getAliasesPath() {
  try {
    const electron = require("electron");
    if (electron && electron.app && typeof electron.app.getPath === "function") {
      return path.join(path.dirname(electron.app.getPath("exe")), "songsearch", "aliases.json");
    }
  } catch (e) {
    // Non-Electron context (e.g., CLI parity test)
  }
  return path.join(__dirname, "..", "..", "..", "..", "songsearch", "aliases.json");
}

function loadAliases() {
  const aliasesPath = getAliasesPath();
  if (!fs.existsSync(aliasesPath)) {
    console.warn("[songsoundsearch] aliases.json not found at", aliasesPath);
    return {};
  }
  try {
    const raw = fs.readFileSync(aliasesPath, "utf8");
    const data = JSON.parse(raw);
    if (data && typeof data === "object" && !Array.isArray(data)) {
      const out = {};
      for (const k of Object.keys(data)) {
        out[String(k).toLowerCase().trim()] = String(data[k]).toLowerCase().trim();
      }
      return out;
    }
  } catch (err) {
    console.warn("[songsoundsearch] Failed to load aliases.json:", err.message);
  }
  return {};
}

function splitStanzas(text) {
  const parts = String(text || "").split(_SLIDE_RE).map(s => s.trim());
  while (parts.length > 0 && parts[parts.length - 1] === "") {
    parts.pop();
  }
  return parts;
}

function splitLines(stanza) {
  const raw = String(stanza || "").split(_BR_RE);
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i].trim();
    if (s) out.push(s);
  }
  return out;
}

function firstLineOf(stanza) {
  const lines = String(stanza || "").split(_BR_RE);
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].trim();
    if (s) return s;
  }
  return "";
}

function matches(qw, word, isLast) {
  return isLast ? word.startsWith(qw) : (word === qw);
}

function langGroup(cat) {
  const c = String(cat || "").toLowerCase();
  if (c.indexOf("malayalam") !== -1) return 0;
  if (c.indexOf("hindi") !== -1) return 1;
  return 2;
}

function filterScript(s) {
  return (s && _SCRIPT_DISPLAY_RE.test(s)) ? s : "";
}

async function ensureIndex(db, cache) {
  if (cache && cache.firstlines) {
    return cache.firstlines;
  }
  const rows = await db.all(
    "SELECT id, name, title2, cat, lyrics, lyrics2 FROM sm WHERE lyrics2 IS NOT NULL AND lyrics2 <> ''"
  );
  const entries = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (!row.lyrics2 || !String(row.lyrics2).trim()) continue;
    const romanStanzas = splitStanzas(row.lyrics2);
    if (romanStanzas.length === 0) continue;
    const scriptStanzas = splitStanzas(row.lyrics || "");
    const countsMatch = scriptStanzas.length === romanStanzas.length;

    for (let i = 0; i < romanStanzas.length; i++) {
      const romanLine = firstLineOf(romanStanzas[i]);
      const kws = makeKeyWords(romanLine);
      if (kws.length === 0) continue;
      const scriptLine = countsMatch ? firstLineOf(scriptStanzas[i]) : "";
      entries.push({
        id: row.id,
        stanzaNo: i + 1,
        isSongFirst: i === 0 ? 1 : 0,
        kws,
        scriptLine,
        romanLine,
        name: row.name || "",
        cat: row.cat || ""
      });
    }
  }
  if (cache) {
    cache.firstlines = entries;
  }
  return entries;
}

async function ensureSongLines(db, cache) {
  if (cache && cache.songLines) {
    return cache.songLines;
  }
  const rows = await db.all(
    "SELECT id, lyrics, lyrics2 FROM sm WHERE lyrics2 IS NOT NULL AND lyrics2 <> ''"
  );
  const map = new Map();
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (!row.lyrics2 || !String(row.lyrics2).trim()) continue;
    const rStanzas = splitStanzas(row.lyrics2);
    const sStanzas = splitStanzas(row.lyrics || "");
    const stanzasMatch = sStanzas.length === rStanzas.length;
    const stArr = [];
    for (let sIdx = 0; sIdx < rStanzas.length; sIdx++) {
      const rLines = splitLines(rStanzas[sIdx]);
      const sLines = stanzasMatch ? splitLines(sStanzas[sIdx]) : [];
      const linesMatch = stanzasMatch && (sLines.length === rLines.length);
      const lnArr = [];
      for (let lIdx = 0; lIdx < rLines.length; lIdx++) {
        const rLn = rLines[lIdx];
        const sc = linesMatch ? filterScript(sLines[lIdx]) : "";
        lnArr.push([rLn, sc, makeKeyWords(rLn)]);
      }
      stArr.push(lnArr);
    }
    map.set(row.id, stArr);
  }
  if (cache) {
    cache.songLines = map;
  }
  return map;
}

function attachMatchedLines(results, qKeys, songLines) {
  const m = qKeys.length;
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const stanzas = songLines.get(r.id) || [];
    let bestHits = -1;
    let bestRoman = r.romanLine;
    let bestScript = r.scriptLine;
    let bestStanza = r.stanzaNo;

    for (let sIdx = 0; sIdx < stanzas.length; sIdx++) {
      const lines = stanzas[sIdx];
      for (let lIdx = 0; lIdx < lines.length; lIdx++) {
        const ln = lines[lIdx];
        const kws = ln[2];
        let hits = 0;
        for (let qi = 0; qi < m; qi++) {
          const qw = qKeys[qi];
          const isLast = qi === m - 1;
          for (let j = 0; j < kws.length; j++) {
            if (matches(qw, kws[j], isLast)) {
              hits++;
              break;
            }
          }
        }
        if (hits > bestHits) {
          bestHits = hits;
          bestRoman = ln[0];
          bestScript = ln[1];
          bestStanza = sIdx + 1;
        }
      }
    }

    if (bestHits <= 0) {
      bestHits = 0;
      bestRoman = r.romanLine;
      bestScript = r.scriptLine;
      bestStanza = r.stanzaNo;
    }

    r.matched_roman = bestRoman;
    r.matched_script = filterScript(bestScript);
    r.matched_stanza = bestStanza;
    r.matched_hits = bestHits;
    r.query_word_count = m;
    r.query_keys = qKeys;
  }
  return results;
}

async function soundSearch(db, keyword, cache, limit = 5) {
  const raw = String(keyword == null ? "" : keyword).trim();
  if (!raw || raw.indexOf("*") !== -1) {
    return [];
  }

  const aliases = loadAliases();
  const cleaned = raw.toLowerCase().replace(_WORD_CLEAN_RE, " ");
  const parts = cleaned.trim().split(/\s+/);
  const expanded = [];
  for (let i = 0; i < parts.length; i++) {
    const w = parts[i];
    if (!w) continue;
    expanded.push(Object.prototype.hasOwnProperty.call(aliases, w) ? aliases[w] : w);
  }
  const qKeys = makeKeyWords(expanded.join(" "));
  if (qKeys.length === 0) {
    return [];
  }

  const entries = await ensureIndex(db, cache);
  const m = qKeys.length;
  const bestBySong = new Map();

  for (let idx = 0; idx < entries.length; idx++) {
    const e = entries[idx];
    const kws = e.kws;
    if (kws.length === 0) continue;

    let pos = 0;
    let stanzaHits = 0;
    for (let qi = 0; qi < m; qi++) {
      const qw = qKeys[qi];
      const isLast = qi === m - 1;
      for (let j = pos; j < kws.length; j++) {
        if (matches(qw, kws[j], isLast)) {
          stanzaHits++;
          pos = j + 1;
          break;
        }
      }
    }

    let songFirstHits = 0;
    if (e.isSongFirst === 1) {
      for (let qi = 0; qi < m; qi++) {
        const qw = qKeys[qi];
        const isLast = qi === m - 1;
        for (let j = 0; j < kws.length; j++) {
          if (matches(qw, kws[j], isLast)) {
            songFirstHits++;
            break;
          }
        }
      }
    }

    const score = (stanzaHits * 3) + (songFirstHits * 2);
    if (score <= 0) continue;

    const prev = bestBySong.get(e.id);
    if (!prev || score > prev.score || (score === prev.score && e.stanzaNo < prev.stanzaNo)) {
      bestBySong.set(e.id, {
        id: e.id,
        cat: e.cat,
        stanzaNo: e.stanzaNo,
        scriptLine: e.scriptLine,
        romanLine: e.romanLine,
        score,
        fallback: false
      });
    }
  }

  let ranked;
  if (bestBySong.size > 0) {
    const top20 = Array.from(bestBySong.values())
      .sort((a, b) => (b.score - a.score) || (a.stanzaNo - b.stanzaNo) || (a.id - b.id))
      .slice(0, 20);
    ranked = top20
      .sort((a, b) => (langGroup(a.cat) - langGroup(b.cat)) || (b.score - a.score))
      .slice(0, limit);
  } else {
    const fbBySong = new Map();
    for (let idx = 0; idx < entries.length; idx++) {
      const e = entries[idx];
      const kws = e.kws;
      if (kws.length === 0) continue;
      let score = 0;
      for (let qi = 0; qi < m; qi++) {
        const qw = qKeys[qi];
        const isLast = qi === m - 1;
        for (let j = 0; j < kws.length; j++) {
          if (matches(qw, kws[j], isLast)) {
            score++;
            break;
          }
        }
      }
      if (score <= 0) continue;
      const prev = fbBySong.get(e.id);
      if (!prev || score > prev.score || (score === prev.score && e.stanzaNo < prev.stanzaNo)) {
        fbBySong.set(e.id, {
          id: e.id,
          cat: e.cat,
          stanzaNo: e.stanzaNo,
          scriptLine: e.scriptLine,
          romanLine: e.romanLine,
          score,
          fallback: true
        });
      }
    }
    const top20Fb = Array.from(fbBySong.values())
      .sort((a, b) => (b.score - a.score) || (a.stanzaNo - b.stanzaNo) || (a.id - b.id))
      .slice(0, 20);
    ranked = top20Fb
      .sort((a, b) => (langGroup(a.cat) - langGroup(b.cat)) || (b.score - a.score))
      .slice(0, limit);
  }

  if (ranked.length === 0) {
    return [];
  }

  const songLines = await ensureSongLines(db, cache);
  attachMatchedLines(ranked, qKeys, songLines);

  const ids = ranked.map(r => r.id);
  const placeholders = ids.map(() => "?").join(",");
  const metaRows = await db.all(
    "SELECT id, name, title2, cat FROM sm WHERE id IN (" + placeholders + ")",
    ids
  );
  const metaById = new Map();
  for (let i = 0; i < metaRows.length; i++) {
    metaById.set(metaRows[i].id, metaRows[i]);
  }

  return ranked.map(r => {
    const meta = metaById.get(r.id) || {};
    return {
      id: r.id,
      name: meta.name != null ? meta.name : "",
      title2: meta.title2 != null ? meta.title2 : "",
      cat: meta.cat != null ? meta.cat : "",
      scriptLine: r.scriptLine,
      romanLine: r.romanLine,
      stanzaNo: r.stanzaNo,
      score: r.score,
      fallback: r.fallback,
      matched_roman: r.matched_roman,
      matched_script: r.matched_script,
      matched_stanza: r.matched_stanza,
      matched_hits: r.matched_hits,
      query_word_count: r.query_word_count,
      query_keys: r.query_keys
    };
  });
}

module.exports = { soundSearch, makeKeyWords, langGroup, filterScript, attachMatchedLines };
