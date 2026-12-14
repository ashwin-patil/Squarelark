from __future__ import annotations

import socket
import unittest
from contextlib import ExitStack
from http.server import SimpleHTTPRequestHandler

from scripts.serve import PreviewServer


class PreviewServerTests(unittest.TestCase):
    def test_asset_burst_can_queue_before_the_accept_loop_resumes(self) -> None:
        with PreviewServer(("127.0.0.1", 0), SimpleHTTPRequestHandler) as server:
            with ExitStack() as sockets:
                # Model a page plus cache-download burst while accept is busy.
                for _ in range(24):
                    sockets.enter_context(
                        socket.create_connection(server.server_address, timeout=1)
                    )


if __name__ == "__main__":
    unittest.main()
