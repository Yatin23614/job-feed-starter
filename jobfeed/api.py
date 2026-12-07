"""Tiny HTTP API over the job feed (standard library only, no dependencies).

    python -m jobfeed.api --port 8000
    GET /jobs?city=Pune&q=analyst          -> JSON list, newest first
    GET /jobs?fresher_only=false           -> include non-fresher posts
"""
import argparse, json, logging, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs

from jobfeed.feed import load, clean, search

log = logging.getLogger("jobfeed.api")

MAX_PARAM_LEN = 100
ALLOWED_PARAMS = {"city", "q", "fresher_only"}
TRUE, FALSE = {"1", "true", "yes"}, {"0", "false", "no"}


class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status, self.message = status, message


def _one(params, name):
    """Single string value of a query param, or None. Rejects repeats and oversize values."""
    values = params.get(name)
    if not values:
        return None
    if len(values) > 1:
        raise ApiError(400, f"'{name}' given more than once")
    value = values[0].strip()
    if len(value) > MAX_PARAM_LEN:
        raise ApiError(400, f"'{name}' is longer than {MAX_PARAM_LEN} characters")
    return value or None


def _bool(value, name):
    if value is None:
        return True
    v = value.lower()
    if v in TRUE:
        return True
    if v in FALSE:
        return False
    raise ApiError(400, f"'{name}' must be true or false")


def handle_jobs(jobs, query_string):
    """Pure request logic: query string in, (status, body) out. Raises ApiError on bad input."""
    params = parse_qs(query_string, keep_blank_values=True)
    unknown = set(params) - ALLOWED_PARAMS
    if unknown:
        raise ApiError(400, f"unknown parameter(s): {', '.join(sorted(unknown))}")
    return 200, search(
        jobs,
        city=_one(params, "city"),
        role_contains=_one(params, "q"),
        fresher_only=_bool(_one(params, "fresher_only"), "fresher_only"),
    )


def make_handler(jobs):
    class Handler(BaseHTTPRequestHandler):
        server_version = "jobfeed/1.0"

        def _send(self, status, body):
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Access-Control-Allow-Origin", "*")  # read-only public data
            self.send_header("X-Content-Type-Options", "nosniff")
            if status == 405:
                self.send_header("Allow", "GET, OPTIONS")
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            started = time.perf_counter()
            url = urlsplit(self.path)
            try:
                if url.path.rstrip("/") != "/jobs":
                    raise ApiError(404, "not found; try GET /jobs")
                status, body = handle_jobs(jobs, url.query)
            except ApiError as e:
                status, body = e.status, {"error": e.message}
            except Exception:
                log.exception("unhandled error for %s", self.path)
                status, body = 500, {"error": "internal server error"}
            self._send(status, body)
            log.info(json.dumps({"method": "GET", "path": url.path, "query": url.query, "status": status,
                                 "results": len(body) if isinstance(body, list) else None,
                                 "ms": round((time.perf_counter() - started) * 1000, 1)}))

        def do_OPTIONS(self):
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
            self.end_headers()

        def _not_allowed(self):
            self._send(405, {"error": "method not allowed"})

        do_POST = do_PUT = do_PATCH = do_DELETE = _not_allowed

        def log_message(self, *args):  # replaced by the structured line in do_GET
            pass

    return Handler


def make_server(host="127.0.0.1", port=8000, path="data/jobs.json"):
    jobs = clean(load(path))  # load once at startup; the data is static
    return ThreadingHTTPServer((host, port), make_handler(jobs))


def main():
    ap = argparse.ArgumentParser(description="Serve GET /jobs")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--data", default="data/jobs.json")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    server = make_server(args.host, args.port, args.data)
    log.info("serving on http://%s:%s/jobs", *server.server_address[:2])
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
