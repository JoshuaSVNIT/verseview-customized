"""Phonetic key function and first-line search utilities (stdlib only)."""

import re

_CLEAN_RE = re.compile(r"[^a-z ]+")
_SILENT_H_RE = re.compile(r"(?<![sctdbkpg])h")
_REPEAT_RE = re.compile(r"([a-z])\1+")
_C_MAP_RE = re.compile(r"c(?=[aoubcdfghjklmnpqrstvwxyz]|$)")


def normalize_word(word: str) -> str:
    """Apply phonetic key rules to a single lowercase a-z word."""
    w = _SILENT_H_RE.sub("", word)
    w = (
        w.replace("aa", "a")
        .replace("ee", "i")
        .replace("ii", "i")
        .replace("oo", "u")
        .replace("uu", "u")
        .replace("ai", "ay")
    )
    w = _REPEAT_RE.sub(r"\1", w)
    w = w.replace("v", "w").replace("z", "j")
    w = _C_MAP_RE.sub("k", w)
    return w


def make_key_words(text: str) -> list[str]:
    """Convert Latin text into phonetic key words (length >= 2)."""
    cleaned = _CLEAN_RE.sub(" ", (text or "").lower())
    out = []
    for raw in cleaned.split():
        k = normalize_word(raw)
        if len(k) >= 2:
            out.append(k)
    return out


def make_key_string(text: str) -> str:
    """Return space-joined phonetic key words."""
    return " ".join(make_key_words(text))
