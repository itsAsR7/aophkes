
import http.server
import json
import os
import re

PORT = 8080
ROOT = os.path.dirname(os.path.abspath(__file__))

class DevHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def do_GET(self):
        if self.path == '/api/ingest':
            ingest_dir = os.path.join(ROOT, 'ingest')
            exts = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
            files = sorted(f for f in os.listdir(ingest_dir)
                           if os.path.splitext(f)[1].lower() in exts)
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps(files).encode())
        else:
            super().do_GET()

    def do_POST(self):
        if self.path == '/api/save':
            length = int(self.headers.get('Content-Length', 0))
            body = json.loads(self.rfile.read(length))
            css_block = body.get('css', '')
            html_block = body.get('html', '')
            try:
                self._save_css(css_block)
                self._save_html(html_block)
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'ok': True}).encode())
            except Exception as ex:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(ex)}).encode())
        else:
            self.send_response(404)
            self.end_headers()

    def _save_css(self, block):
        path = os.path.join(ROOT, 'style.css')
        css = open(path, 'r', encoding='utf-8').read()
        pattern = r'/\* Gallery image positions.*?\*/\n(?:\.gi--[^\n]*\n)*'
        repl = block.rstrip('\n') + '\n'
        new_css, n = re.subn(pattern, repl, css, count=1)
        if n == 0:
            raise ValueError('Could not find gallery positions block in style.css')
        open(path, 'w', encoding='utf-8').write(new_css)

    def _save_html(self, block):
        path = os.path.join(ROOT, 'index.html')
        html = open(path, 'r', encoding='utf-8').read()
        pattern = (
            r'(<section class="gallery__hero">.*?</section>\s*\n)'
            r'(.*)'
            r'(\s*<div style="height:\d+v[wh]"></div>\s*\n\s*</div>)'
        )
        match = re.search(pattern, html, re.DOTALL)
        if not match:
            raise ValueError('Could not find gallery section in index.html')
        new_html = html[:match.end(1)] + '\n' + block.rstrip('\n') + '\n' + html[match.start(3):]
        open(path, 'w', encoding='utf-8').write(new_html)

if __name__ == '__main__':
    print(f'Dev server at http://127.0.0.1:{PORT}')
    http.server.HTTPServer(('127.0.0.1', PORT), DevHandler).serve_forever()
