"""Write the fresher feed to site/feed.json for the static page.

Run from the repo root:  python scripts/build_feed.py
"""
import json, os, sys
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from jobfeed.feed import load, fresher_feed, search

FIELDS = ("id", "title", "company", "city", "experience", "posted_on", "url")

def clean_url(url):
    """Drop utm_* tracking params so the Apply link is canonical."""
    parts = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(parts.query) if not k.lower().startswith("utm_")]
    return urlunsplit(parts._replace(query=urlencode(query)))

def build(src="data/jobs.json"):
    jobs = search(fresher_feed(load(src)))  # fresher-only, newest first
    return [dict({k: j[k] for k in FIELDS}, url=clean_url(j["url"])) for j in jobs]

def main(src="data/jobs.json", out="site/feed.json"):
    feed = build(src)
    with open(out, "w", encoding="utf-8") as f:
        json.dump(feed, f, ensure_ascii=False, indent=1)
    print(f"wrote {len(feed)} jobs to {out}")

if __name__ == "__main__":
    main()
