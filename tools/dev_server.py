#!/usr/bin/env python3
"""Servidor estático local na porta 5599.

O http.server padrão é de um só fio e a fila de pedidos é 5: o Chrome dispara
dezenas de sprites ao mesmo tempo, as conexões caem e o console enche de
net::ERR_FAILED com retries ?r=1, ?r=2. Aqui a fila é grande, cada pedido vai
numa thread, e JS/HTML/CSS não ficam em cache (edits locais aparecem no F5).
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import sys

HOST, PORT = "127.0.0.1", 5599
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(SimpleHTTPRequestHandler):
    # O mapa padrão também não conhece .webmanifest e responde octet-stream.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".webmanifest": "application/manifest+json",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        path = self.path.split("?", 1)[0]
        if path.endswith((".js", ".html", ".css")):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 256
    allow_reuse_address = True


if __name__ == "__main__":
    os.chdir(ROOT)
    httpd = Server((HOST, PORT), Handler)
    print("Servidor local em http://%s:%s/dev.html?dev" % (HOST, PORT))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print()
