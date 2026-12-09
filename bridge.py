#!/usr/bin/env python3
"""
bridge.py - a tiny local bridge between the browser and a network receipt printer.

The browser cannot open a raw connection to a printer (port 9100), so this script
listens on http://localhost:9101 and forwards whatever the page sends straight to the printer.

Run on the Mac (Terminal):
    python3 bridge.py 192.168.1.100        <- the printer's IP from its self-test page

Then open projection.html in Chrome and click "חבר מדפסת (רשת)".
Uses only the Python standard library. Stop with Ctrl+C.
"""
import socket
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PRINTER_PORT = 9100
LISTEN_PORT = 9101

if len(sys.argv) < 2:
    print("Usage: python3 bridge.py <printer-ip>")
    sys.exit(1)
PRINTER_IP = sys.argv[1]


def send_to_printer(data: bytes) -> None:
    with socket.create_connection((PRINTER_IP, PRINTER_PORT), timeout=5) as s:
        s.sendall(data)


class Handler(BaseHTTPRequestHandler):
    def cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        # Lets an https page (GitHub Pages) reach this local server in Chrome.
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def reply(self, code, text):
        body = text.encode("utf-8")
        self.send_response(code)
        self.cors()
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.end_headers()

    def do_GET(self):
        if self.path == "/status":
            try:
                socket.create_connection((PRINTER_IP, PRINTER_PORT), timeout=3).close()
                self.reply(200, f"ok {PRINTER_IP}")
            except OSError as e:
                self.reply(502, f"printer unreachable: {e}")
        else:
            self.reply(404, "not found")

    def do_POST(self):
        if self.path != "/print":
            return self.reply(404, "not found")
        length = int(self.headers.get("Content-Length", 0))
        data = self.rfile.read(length)
        try:
            send_to_printer(data)
            self.reply(200, f"printed {len(data)} bytes")
        except OSError as e:
            self.reply(502, f"printer unreachable: {e}")

    def log_message(self, fmt, *args):
        print("  " + fmt % args)


if __name__ == "__main__":
    print(f"Bridge running: http://localhost:{LISTEN_PORT}  ->  printer {PRINTER_IP}:{PRINTER_PORT}")
    try:
        socket.create_connection((PRINTER_IP, PRINTER_PORT), timeout=3).close()
        print("Printer reachable.")
    except OSError as e:
        print(f"WARNING: cannot reach the printer yet ({e}). Check the cable and the IP.")
    ThreadingHTTPServer(("127.0.0.1", LISTEN_PORT), Handler).serve_forever()
