from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser

class CampusFiles(SimpleHTTPRequestHandler):
    # The origin stays fixed for saved games; unversioned map art must follow the active ZIP.
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


root = Path(__file__).resolve().parent / 'game'
handler = partial(CampusFiles, directory=str(root))
with ThreadingHTTPServer(('127.0.0.1', 17846), handler) as server:
    url = 'http://127.0.0.1:17846/'
    print(f'Ember Campus | __REVISION__\n{url}\nClose this window to stop the game server.', flush=True)
    if sys.platform == 'win32':
        webbrowser.open(url)
    server.serve_forever()
