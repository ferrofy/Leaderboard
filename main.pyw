import sys
import os
import json
import threading
import http.server
import socketserver
import urllib.parse

# ═══════════════════════════════════════════════════════════
# PATHS & CONFIGURATION
# ═══════════════════════════════════════════════════════════
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CONFIG_FILE = os.path.join(BASE_DIR, "game_config.json")
DATA_FILE = os.path.join(BASE_DIR, "leaderboard_data.json")
WEB_DIR = os.path.join(BASE_DIR, "web")

DEFAULT_CONFIG = {
    "Free Fire": {
        "kill_points": 1,
        "position_points": [12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0]
    },
    "BGMI": {
        "kill_points": 1,
        "position_points": [15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0]
    }
}


def load_config():
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            pass
    with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
        json.dump(DEFAULT_CONFIG, f, indent=4)
    return DEFAULT_CONFIG.copy()


def load_data():
    if os.path.exists(DATA_FILE):
        try:
            with open(DATA_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            pass
    return {"Free Fire": {}, "BGMI": {}}


def save_data(data):
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=4, ensure_ascii=False)


def save_config(cfg):
    with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
        json.dump(cfg, f, indent=4, ensure_ascii=False)


# ═══════════════════════════════════════════════════════════
# HTTP & REST API SERVER
# ═══════════════════════════════════════════════════════════
class LeaderboardHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)

    def log_message(self, format, *args):
        # Silence standard HTTP logs in production
        pass

    def _send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == '/api/all':
            self._send_json({
                'config': load_config(),
                'data': load_data()
            })
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        content_length = int(self.headers.get('Content-Length', 0))
        post_body = self.rfile.read(content_length).decode('utf-8')
        payload = json.loads(post_body) if post_body else {}

        if parsed.path == '/api/tournament/create':
            game = payload.get('game')
            name = payload.get('name')
            teams = payload.get('teams', [])
            num_matches = payload.get('num_matches', 1)

            data = load_data()
            if game not in data:
                data[game] = {}

            matches = {}
            for m in range(1, num_matches + 1):
                matches[str(m)] = {t: {"position": 0, "kills": 0} for t in teams}

            data[game][name] = {
                'teams': teams,
                'num_matches': num_matches,
                'matches': matches
            }
            save_data(data)
            self._send_json({'status': 'ok', 'name': name})
            return

        elif parsed.path == '/api/tournament/save':
            game = payload.get('game')
            name = payload.get('name')
            tdata = payload.get('data')

            data = load_data()
            if game not in data:
                data[game] = {}
            data[game][name] = tdata
            save_data(data)
            self._send_json({'status': 'ok'})
            return

        elif parsed.path == '/api/tournament/delete':
            game = payload.get('game')
            name = payload.get('name')

            data = load_data()
            if game in data and name in data[game]:
                del data[game][name]
                save_data(data)
            self._send_json({'status': 'ok'})
            return

        elif parsed.path == '/api/config/save':
            cfg = payload.get('config')
            save_config(cfg)
            self._send_json({'status': 'ok'})
            return

        self._send_json({'error': 'Not found'}, status=404)


class ThreadedTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    daemon_threads = True
    allow_reuse_address = True


def start_server():
    server = ThreadedTCPServer(('127.0.0.1', 0), LeaderboardHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


# ═══════════════════════════════════════════════════════════
# APPLICATION LAUNCHER
# ═══════════════════════════════════════════════════════════
def main():
    # Make sure default files exist
    load_config()
    load_data()

    server, port = start_server()
    url = f"http://127.0.0.1:{port}"

    try:
        import webview
        # Launch modern PyWebView window with hardware acceleration
        window = webview.create_window(
            title="🏆 Esports Leaderboard Manager — Broadcast Edition",
            url=url,
            width=1420,
            height=920,
            min_size=(1050, 700),
            background_color='#05070e'
        )
        webview.start()
    except Exception as e:
        # Fallback: if webview is unavailable, open in default browser
        import webbrowser
        webbrowser.open(url)


if __name__ == '__main__':
    main()
