# job-feed-starter (practice repo for a hiring task)

A small Python job feed. `jobfeed/feed.py` cleans `data/jobs.json` (325 fictional posts) into a fresher-only feed.
Run the tests: `pip install pytest && pytest -q`. Three tests fail today. See `ISSUE.md`.

## Fresher feed page (`site/`)
Static, mobile-first page with a city filter and search. The cleaned data comes from `jobfeed/feed.py`:
`python scripts/build_feed.py` writes `site/feed.json`. Rerun it whenever `data/jobs.json` changes.
Preview: `python -m http.server -d site 8000`. JS tests: `node --test tests/`. Deploy the `site/` folder as-is.

## API: `GET /jobs`
`python -m jobfeed.api --port 8000` (standard library only). Query params: `city`, `q` (matched against the title), `fresher_only` (default `true`).
Returns a JSON list sorted newest first. Bad input returns `400 {"error": ...}`.
