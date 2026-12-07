from jobfeed.feed import normalize_city, dedupe, fresher_feed, is_fresher, search, load
from scripts.build_feed import build, clean_url

def test_aliases_match_any_case():
    assert normalize_city("Gurgaon") == "Gurugram"
    assert normalize_city("Delhi") == "New Delhi"
    assert normalize_city("Navi Mumbai") == "Mumbai"
    assert normalize_city("  hyderabad ") == "Hyderabad"

def test_dedupe_across_alias_spellings():
    a = {"company": "Acme", "title": "Analyst", "city": "Gurgaon"}
    b = {"company": "acme", "title": "analyst", "city": "Gurugram"}
    assert len(dedupe([a, b])) == 1

def test_search_newest_first_and_city_alias():
    jobs = [
        {"title": "Data Analyst", "company": "A", "city": "Gurugram", "experience": "Fresher", "posted_on": "2026-11-01"},
        {"title": "Data Analyst", "company": "B", "city": "gurgaon", "experience": "0-1 years", "posted_on": "2026-11-20"},
        {"title": "Designer", "company": "C", "city": "Pune", "experience": "Fresher", "posted_on": "2026-11-25"},
    ]
    out = search(jobs, city="Gurgaon", role_contains="analyst")
    assert [j["company"] for j in out] == ["B", "A"]

def test_clean_url_drops_tracking():
    assert clean_url("https://x/1?utm_source=feed") == "https://x/1"
    assert clean_url("https://x/1?a=1&utm_medium=m") == "https://x/1?a=1"

def test_built_feed_is_clean():
    feed = build()
    cities = {j["city"] for j in feed}
    assert cities <= {"Bengaluru", "Gurugram", "New Delhi", "Mumbai", "Pune", "Hyderabad", "Remote"}
    assert all(is_fresher(j) for j in feed)
    keys = [(j["company"].lower(), j["title"].lower(), j["city"]) for j in feed]
    assert len(keys) == len(set(keys))
    dates = [j["posted_on"] for j in feed]
    assert dates == sorted(dates, reverse=True)
    assert not any("utm_" in j["url"] for j in feed)
