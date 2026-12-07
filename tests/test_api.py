import json, threading, urllib.error, urllib.request

import pytest

from jobfeed.api import ApiError, handle_jobs, make_server
from jobfeed.feed import clean, is_fresher, load

JOBS = clean(load())


def test_filters_by_city_alias_and_query_newest_first():
    status, body = handle_jobs(JOBS, "city=gurgaon&q=ANALYST")
    assert status == 200 and body
    assert all(j["city"] == "Gurugram" and "analyst" in j["title"].lower() and is_fresher(j) for j in body)
    dates = [j["posted_on"] for j in body]
    assert dates == sorted(dates, reverse=True)


def test_no_params_returns_whole_fresher_feed():
    _, body = handle_jobs(JOBS, "")
    assert len(body) == 164


def test_fresher_only_false_includes_experienced_posts():
    _, body = handle_jobs(JOBS, "fresher_only=false")
    assert len(body) == len(JOBS) and any(not is_fresher(j) for j in body)


@pytest.mark.parametrize("qs", ["fresher_only=maybe", "city=Pune&city=Mumbai", "sort=x", "q=" + "a" * 101])
def test_bad_input_is_400(qs):
    with pytest.raises(ApiError) as e:
        handle_jobs(JOBS, qs)
    assert e.value.status == 400


@pytest.fixture(scope="module")
def base_url():
    server = make_server(port=0)  # random free port
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{server.server_address[1]}"
    server.shutdown()
    server.server_close()


def _get(url, method="GET"):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, method=method)) as r:
            return r.status, r.headers, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, e.headers, json.loads(e.read())


def test_http_get_jobs(base_url):
    status, headers, body = _get(f"{base_url}/jobs?city=Pune&q=analyst")
    assert status == 200
    assert headers["Content-Type"].startswith("application/json")
    assert isinstance(body, list) and all(j["city"] == "Pune" for j in body)


def test_http_errors_are_json(base_url):
    assert _get(f"{base_url}/nope")[0::2] == (404, {"error": "not found; try GET /jobs"})
    assert _get(f"{base_url}/jobs?fresher_only=maybe")[0] == 400
    assert _get(f"{base_url}/jobs", method="POST")[0] == 405
