#!/usr/bin/env python3
"""Build the dsh.ad plugin index.

Sources (fetched fresh each run):
  1. awesome-dsh-plugin catalog index (CC0-1.0)   -> the plugin list itself
  2. dsh-plugin-radar snapshot (MIT)              -> compatibility verdicts (old snapshot)

Outputs (repo root, served by GitHub Pages):
  - index.json   format-1 DSH plugin market index (consumable via Plugins -> Discover)
  - data.json    compact dataset for the website
"""
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.abspath(__file__))

AWESOME_INDEX = "https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json"
RADAR_ALL = "https://raw.githubusercontent.com/AdamPlatin123/dsh-plugin-radar/main/data/plugins-all.json"
RADAR_LATEST = "https://raw.githubusercontent.com/AdamPlatin123/dsh-plugin-radar/main/data/latest.json"
UA = {"User-Agent": "dsh-ad-index-builder/0.1 (+https://dsh.ad)"}
SITE_URL = "https://dsh.ad/"


def fetch_json(url, timeout=120):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def repo_key(url):
    """Normalize a repo reference to 'owner/repo' (accepts a GitHub URL or 'owner/repo')."""
    if not url:
        return ""
    m = re.search(r"github\.com/([^/]+/[^/?#]+)", url)
    if m:
        return m.group(1).strip().lower().removesuffix(".git")
    return url.strip().lower().removesuffix(".git")


def latest_version(p):
    vs = p.get("versions") or []
    if not vs:
        return "", 0
    best = max(vs, key=lambda v: v.get("publishTimestamp") or 0)
    return best.get("version") or "", best.get("publishTimestamp") or 0


def text_of(v):
    if isinstance(v, str):
        return v
    if isinstance(v, dict):
        return v.get("zh") or v.get("en") or ""
    return ""


def main():
    aw = fetch_json(AWESOME_INDEX)
    try:
        rd = fetch_json(RADAR_ALL, timeout=180)
        radar = {repo_key(x.get("repo", "")): x.get("verdict") for x in rd.get("plugins", [])}
    except Exception as e:  # radar is optional enrichment
        print("WARN radar fetch failed:", e, file=sys.stderr)
        radar = {}
    try:
        rl = fetch_json(RADAR_LATEST, timeout=60)
        radar_snapshot = rl.get("snapshot_run_id", "")
    except Exception:
        radar_snapshot = ""

    src_meta = aw.get("metadata") or {}
    categories = src_meta.get("categories") or {}
    sort_keys = src_meta.get("sortKeys") or {}

    labels = {
        "tested_ok": {"title": {"en": "Tested OK", "zh": "实测可用"}},
        "tested_incompatible": {"title": {"en": "Tested incompatible", "zh": "实测不兼容"}},
        "tested_pending": {"title": {"en": "Verdict pending", "zh": "兼容待定"}},
        "untested": {"title": {"en": "Not tested", "zh": "未测"}},
    }
    verdict_label = {"ok": "tested_ok", "incompatible": "tested_incompatible", "pending": "tested_pending"}

    out_plugins = []
    stats = {"total": 0, "tested_ok": 0, "tested_incompatible": 0, "tested_pending": 0, "untested": 0}
    data_plugins = []

    for p in aw.get("plugins", []):
        name = p.get("name")
        if not name:
            continue
        md = p.get("metadata") or {}
        rk = repo_key((p.get("repository") or {}).get("url", ""))
        verdict = radar.get(rk)
        label = verdict_label.get(verdict, "untested")
        stats["total"] += 1
        stats[label] += 1

        ver, ts = latest_version(p)
        sk = md.get("sortKeys") or {}
        stars = sk.get("github_stars")
        dl = sk.get("downloads_30d")
        cat = md.get("category") or ""

        # ---- index.json entry (format 1, strict shape) ----
        out_plugins.append({
            "name": name,
            "title": p.get("title") or name,
            "description": p.get("description") or {"en": ""},
            "homepage": p.get("homepage") or (SITE_URL + "?q=" + name.replace("@", "%40").replace("/", "%2F")),
            "repository": p.get("repository") or {},
            "metadata": {
                "category": cat,
                "labels": [label],
                "sortKeys": {"github_stars": stars, "downloads_30d": dl},
            },
            "versions": p.get("versions") or [],
        })

        # ---- data.json entry (compact, for the site) ----
        owner = rk.split("/")[0] if "/" in rk else ""
        data_plugins.append({
            "n": name,
            "d": text_of(p.get("description")),
            "c": cat,
            "s": stars if isinstance(stars, int) else 0,
            "dl": dl if isinstance(dl, int) else 0,
            "v": ver,
            "t": ts,
            "r": rk,
            "au": owner,
            "cp": label,
        })

    # ---- write index.json ----
    index = {
        "format": 1,
        "title": {"en": "DSH.ad Plugin Index", "zh": "DSH.ad 插件索引"},
        "description": {
            "en": "Community-maintained DSH plugin index with compatibility labels. Not affiliated with DeepSeek.",
            "zh": "社区维护的 DSH 插件索引，带兼容性实测标记。非 DeepSeek 官方。",
        },
        "metadata": {"categories": categories, "labels": labels, "sortKeys": sort_keys},
        "plugins": out_plugins,
    }
    with open(os.path.join(ROOT, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")

    # ---- write data.json ----
    cat_data = [
        {"id": cid, "title": text_of(v.get("title") if isinstance(v, dict) else v)}
        for cid, v in categories.items()
    ]
    data = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "radar_snapshot": radar_snapshot,
        "stats": stats,
        "categories": cat_data,
        "plugins": data_plugins,
    }
    with open(os.path.join(ROOT, "data.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")

    print("index.json:", os.path.getsize(os.path.join(ROOT, "index.json")), "bytes;",
          "data.json:", os.path.getsize(os.path.join(ROOT, "data.json")), "bytes")
    print("stats:", json.dumps(stats, ensure_ascii=False), "radar_snapshot:", radar_snapshot)


if __name__ == "__main__":
    main()
