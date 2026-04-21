"""Serveur HTTP local avec MIME types corrects pour les modules ES."""
import http.server
import sys

class MJSHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.mjs': 'application/javascript',
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.wasm': 'application/wasm',
    }

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    server = http.server.HTTPServer(('127.0.0.1', port), MJSHandler)
    print(f'Serveur local sur http://127.0.0.1:{port}')
    server.serve_forever()
