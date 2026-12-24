# Busca las imágenes Roman con deep zoom y genera imagenes.js
# Uso: python actualizar.py
import html, json, re, urllib.parse, urllib.request

BASE = "https://science.nasa.gov"
SEMILLAS = [
    BASE + "/mission/roman-space-telescope/images/",
    BASE + "/mission/roman-space-telescope/first-images/",
    BASE + "/asset/roman/galactic-center/",
    # si falta alguna foto, pega aquí la dirección de su página
]

def bajar(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read().decode("utf-8-sig", "replace")

def meta(pagina, prop):
    m = re.search(r'<meta[^>]+property="%s"[^>]+content="([^"]*)"' % prop, pagina)
    return html.unescape(m.group(1)) if m else ""

cola, vistas, fotos = list(SEMILLAS), set(), {}
while cola and len(vistas) < 80:
    url = cola.pop(0)
    if url in vistas:
        continue
    vistas.add(url)
    try:
        pagina = bajar(url)
    except Exception as e:
        print("No pude abrir", url, e)
        continue
    cola += [BASE + p for p in re.findall(r'href="(?:%s)?(/asset/roman/[^"#?]+)' % BASE, pagina)]
    if "/asset/" not in url:
        continue
    texto = urllib.parse.unquote(html.unescape(pagina))
    for dzi in re.findall(r'https://stsci-opo\.org/[\w\-/]+?/manifest\.dzi', texto):
        if dzi in fotos:
            continue
        try:
            x = bajar(dzi)
            dato = lambda n: re.search(n + r'="(\w+)"', x).group(1)
            fotos[dzi] = {
                "titulo": meta(pagina, "og:title").replace(" - NASA Science", ""),
                "fecha": meta(pagina, "article:published_time")[:10],
                "pagina": url,
                "mini": meta(pagina, "og:image").split("?")[0] + "?w=400&h=400&fit=crop",
                "teselas": dzi.replace("manifest.dzi", "manifest_files/"),
                "formato": dato("Format"), "solape": dato("Overlap"), "tesela": dato("TileSize"),
                "ancho": dato("Width"), "alto": dato("Height"),
            }
            print("OK:", fotos[dzi]["titulo"])
        except Exception as e:
            print("Fallo en", dzi, e)

if fotos:
    # conserva las fotos ya guardadas aunque hoy no aparezcan
    try:
        with open("imagenes.js", encoding="utf-8") as f:
            anteriores = json.loads(f.read().split("=", 1)[1].strip().rstrip(";"))
        claves = {x["teselas"] for x in fotos.values()}
        for x in anteriores:
            if x["teselas"] not in claves:
                fotos[x["teselas"]] = x
    except FileNotFoundError:
        pass
    lista = sorted(fotos.values(), key=lambda f: f["fecha"], reverse=True)
    with open("imagenes.js", "w", encoding="utf-8") as f:
        f.write("window.ROMAN = " + json.dumps(lista, ensure_ascii=False, indent=1) + ";\n")
    print(len(lista), "imágenes guardadas en imagenes.js")
else:
    print("No encontré imágenes; no se cambió imagenes.js")
