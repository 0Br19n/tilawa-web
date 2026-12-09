# Serves the APK's own web files the way MainActivity's shouldInterceptRequest does: the assets, and the full
# model from the app's files dir (where the app's download code put it), with the same headers; 404 otherwise.
import http.server, sys, os
WWW, FILES, PORT = sys.argv[1], sys.argv[2], int(sys.argv[3])
FULL_PATH = "/v2/models/tilawa-v2-full-c16-l128-int8/"
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?")[0]
        if path in ("", "/"): path = "/index.html"
        if ".." in path: return self.nf()
        f = os.path.join(FILES, "full-model", path[len(FULL_PATH):]) if path.startswith(FULL_PATH) else os.path.join(WWW, path.lstrip("/"))
        if not os.path.isfile(f): return self.nf()
        data = open(f, "rb").read()
        self.send_response(200)
        self.send_header("Content-Type", self.mime(path)); self.send_header("Access-Control-Allow-Origin", "*"); self.send_header("Cache-Control", "no-cache")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin"); self.send_header("Cross-Origin-Embedder-Policy", "require-corp"); self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)
    def nf(self):
        self.send_response(404); self.send_header("Content-Type", "text/plain"); self.end_headers()
    def mime(self, p):
        for e, m in ((".html", "text/html"), (".js", "text/javascript"), (".mjs", "text/javascript"), (".css", "text/css"), (".json", "application/json"), (".wasm", "application/wasm"), (".ttf", "font/ttf"), (".png", "image/png"), (".svg", "image/svg+xml"), (".woff2", "font/woff2")):
            if p.endswith(e): return m
        return "application/octet-stream"
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
