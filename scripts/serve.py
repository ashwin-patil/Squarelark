"""Loopback-only static production preview, including concurrent PWA downloads."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer, test


class PreviewServer(ThreadingHTTPServer):
    # Page chunks and service-worker precaching can connect in the same burst.
    request_queue_size = 128


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("port", type=int, nargs="?", default=3140)
    parser.add_argument("--directory", default="out")
    args = parser.parse_args()
    test(
        HandlerClass=partial(SimpleHTTPRequestHandler, directory=args.directory),
        ServerClass=PreviewServer,
        port=args.port,
        bind="127.0.0.1",
    )


if __name__ == "__main__":
    main()
