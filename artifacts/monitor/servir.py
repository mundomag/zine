#!/usr/bin/env python3
"""Sirve el simulador en http://localhost:8765 y hace de puente para los datos de vuelos
(el navegador bloquea pedirlos directamente desde un archivo abierto con doble clic).
Uso: deja este archivo junto a runner.html y ejecútalo:  python3 servir.py
Detener: Ctrl+C"""
import http.server, urllib.request, webbrowser, os, threading
PAGE = "runner.html"
PORT = 8765
HERE = os.path.dirname(os.path.abspath(__file__))
FUENTES = [  # se prueban en orden hasta que una responda
    "https://opendata.adsb.fi/api/v2/lat/{a}/lon/{o}/dist/{r}",
    "https://api.adsb.one/v2/point/{a}/{o}/{r}",
    "https://api.airplanes.live/v2/point/{a}/{o}/{r}",
    "https://api.adsb.lol/v2/point/{a}/{o}/{r}",
]
def pedir(url):
    rq = urllib.request.Request(url, headers={"User-Agent": "simulador-clima/1.0"})
    with urllib.request.urlopen(rq, timeout=8) as r:
        return r.read()
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=HERE, **k)
    def responder(self, cuerpo, tipo="application/json"):
        self.send_response(200); self.send_header("Content-Type", tipo)
        self.send_header("Cache-Control", "no-store"); self.end_headers(); self.wfile.write(cuerpo)
    def do_GET(self):
        p = self.path.split("?")[0]
        try:
            if p == "/": self.send_response(302); self.send_header("Location", "/" + PAGE); self.end_headers(); return
            if p.startswith("/adsb/"):
                a, o, r = p[6:].split("/")[:3]; err = None
                for f in FUENTES:
                    try: return self.responder(pedir(f.format(a=a, o=o, r=r)))
                    except Exception as e: err = e
                raise err
            if p.startswith("/ruta/"):
                return self.responder(pedir("https://api.adsbdb.com/v0/callsign/" + p[6:]))
        except Exception as e:
            self.send_response(502); self.end_headers(); self.wfile.write(str(e).encode()); return
        super().do_GET()
    def log_message(self, *a): pass
if __name__ == "__main__":
    s = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), H)
    url = "http://localhost:%d/" % PORT
    print("Simulador en", url, "(Ctrl+C para detener)")
    threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try: s.serve_forever()
    except KeyboardInterrupt: pass
