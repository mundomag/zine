#!/usr/bin/env python3
"""
generar_articulos_data.py — Escanea /articulos/*.html y genera
articulos-data.json automáticamente, leyendo título, resumen y categoría
directo del bloque <!-- MM-META --> de cada artículo.

Si un artículo NO trae el bloque MM-META, o le falta alguno de los campos
obligatorios (titulo, categoria, blurb), se omite del JSON — no se rellena
adivinando datos desde el HTML (h1, meta description, deks, etc).

La portada ("imagen" en el JSON) es opcional y sale solo de fuentes
declaradas, en este orden: campo imagen/portada del MM-META, og:image,
twitter:image, o la imagen del hero. Nunca de la primera imagen que
aparezca en el cuerpo. Si no hay ninguna, se escribe "imagen": "" y la
tarjeta en articulos.html queda solo con texto.

Se corre solo vía GitHub Actions (mismo workflow que el sitemap), pero
también lo puedes correr manual:
    python3 generar_articulos_data.py
"""
import html as html_lib
import json
import re
import subprocess
import sys
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).parent
ARTICULOS_DIR = ROOT / "articulos"
SALIDA = ROOT / "articulos-data.json"

RESUMEN_MAX = 220

# Campos que el bloque MM-META debe traer, sí o sí, para que el artículo
# se incluya en el JSON.
CAMPOS_REQUERIDOS = ("titulo", "categoria", "blurb")


def limpiar(txt: str) -> str:
    txt = html_lib.unescape(txt)
    txt = txt.replace("&nbsp;", " ")
    txt = re.sub(r"<br\s*/?>", " ", txt)
    txt = re.sub(r"<[^>]+>", "", txt)
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


def extraer_mm_meta(html: str) -> dict:
    """
    Cada plantilla de artículo trae un bloque de comentario al inicio del
    archivo con los metadatos "de verdad" (slug, titulo, categoria, blurb,
    fecha, formato), por ejemplo:

        <!-- MM-META
        slug: el-fenomeno-fantasma
        titulo: The Phantom Phenomenon: ...
        categoria: mitologia-moderna
        blurb: Un diagrama casero de 1979 ...
        fecha: 2026-07-22
        formato: hero-documental-v1
        imagen: ../img/el-fenomeno-fantasma.jpg
        -->

    El campo imagen es opcional: solo hace falta si quieres una portada
    distinta a la del og:image / hero. La ruta se escribe como se
    escribiría desde el artículo (../img/..., /img/... o URL completa).

    Esta es la ÚNICA fuente de metadatos: no depende de qué clase CSS use
    la plantilla para la etiqueta visual, y evita el bug anterior (regex
    buscando un link "articulos.html?cat=X" que nunca existió). Se parsea
    línea por línea dentro del comentario.
    """
    datos = {}
    m = re.search(r"<!--\s*MM-META\s*(.*?)-->", html, re.DOTALL)
    if not m:
        return datos
    bloque = m.group(1)
    for linea in bloque.splitlines():
        lm = re.match(r"\s*([a-zA-Z_]+)\s*:\s*(.*?)\s*$", linea)
        if lm:
            clave, valor = lm.group(1), lm.group(2)
            if valor:
                datos[clave] = limpiar(valor)
    return datos


class _BuscadorPortada(HTMLParser):
    """Recoge las imágenes declaradas del artículo: og:image,
    twitter:image, image_src y la del hero (img dentro de un elemento
    con clase hero/portada, img con esa clase, o fondo CSS del hero)."""

    _VOID = {"meta", "img", "link", "br", "hr", "input", "source",
             "area", "base", "col", "embed", "track", "wbr"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.og = ""
        self.twitter = ""
        self.image_src = ""
        self.hero = ""
        self._pila = []  # (tag, clases) de los ancestros abiertos

    @staticmethod
    def _es_util(src: str) -> bool:
        if not src or src.startswith("data:"):
            return False
        return not re.search(r"logo|favicon|avatar|badge|icono", src, re.I)

    @staticmethod
    def _es_hero(clases) -> bool:
        return any("hero" in c or c in ("portada", "cover", "destacada")
                   for c in clases)

    def _guardar_hero(self, src: str):
        if src and not self.hero and self._es_util(src):
            self.hero = src.strip()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        clases = (a.get("class") or "").split()
        clases_ancestros = [c for _, cs in self._pila for c in cs]
        en_hero = self._es_hero(clases + clases_ancestros)

        if tag == "meta":
            clave = (a.get("property") or a.get("name") or "").lower()
            contenido = (a.get("content") or "").strip()
            if contenido and self._es_util(contenido):
                if clave == "og:image" and not self.og:
                    self.og = contenido
                elif clave == "twitter:image" and not self.twitter:
                    self.twitter = contenido
        elif tag == "link":
            if (a.get("rel") or "").lower() == "image_src" and not self.image_src:
                href = (a.get("href") or "").strip()
                if self._es_util(href):
                    self.image_src = href
        elif tag == "img" and en_hero:
            ancho = a.get("width") or ""
            if not (ancho.isdigit() and int(ancho) < 200):
                self._guardar_hero(a.get("src") or a.get("data-src") or "")
        elif tag == "source" and en_hero:
            srcset = (a.get("srcset") or "").strip()
            if srcset:
                self._guardar_hero(srcset.split(",")[0].strip().split(" ")[0])

        # Hero como fondo CSS: <section class="hero" style="background-image:url(...)">
        if en_hero and a.get("style"):
            m = re.search(r"url\(\s*['\"]?([^'\")]+)", a["style"])
            if m:
                self._guardar_hero(m.group(1))

        if tag not in self._VOID:
            self._pila.append((tag, clases))

    def handle_startendtag(self, tag, attrs):
        # <img ... /> y similares: se procesa sin dejarlo en la pila.
        pila = self._pila
        self.handle_starttag(tag, attrs)
        self._pila = pila

    def handle_endtag(self, tag):
        for i in range(len(self._pila) - 1, -1, -1):
            if self._pila[i][0] == tag:
                del self._pila[i:]
                break


def extraer_portada(html: str, mm_meta: dict, slug: str) -> str:
    """
    Portada del artículo, resuelta como ruta desde la raíz del sitio
    ("img/foo.jpg", "/img/foo.jpg" o URL completa), que es como la
    espera articulos.html. Devuelve "" si el artículo no declara ninguna.
    """
    declarada = mm_meta.get("imagen") or mm_meta.get("portada") or ""
    if declarada and _BuscadorPortada._es_util(declarada):
        return urljoin(f"articulos/{slug}.html", declarada.strip())

    buscador = _BuscadorPortada()
    try:
        buscador.feed(html)
        buscador.close()
    except Exception:
        return ""
    src = buscador.og or buscador.twitter or buscador.image_src or buscador.hero
    if not src:
        return ""
    return urljoin(f"articulos/{slug}.html", src.strip())


def truncar(txt: str, maximo: int = RESUMEN_MAX) -> str:
    """Corta en el límite de palabra más cercano y agrega '…' si truncó,
    en vez de cortar a la mitad de una palabra sin avisar."""
    if len(txt) <= maximo:
        return txt
    recorte = txt[:maximo]
    ultimo_espacio = recorte.rfind(" ")
    if ultimo_espacio > 0:
        recorte = recorte[:ultimo_espacio]
    return recorte.rstrip(",.;: ") + "…"


def fecha_git(path: Path) -> str:
    try:
        out = subprocess.run(
            ["git", "log", "-1", "--format=%cd", "--date=short", "--", str(path)],
            cwd=ROOT, capture_output=True, text=True, timeout=5
        )
        f = out.stdout.strip()
        if f:
            return f
    except Exception:
        pass
    return date.today().isoformat()


def main():
    if not ARTICULOS_DIR.exists():
        print("No existe la carpeta /articulos, no hay nada que generar.")
        return

    articulos = []
    omitidos = 0
    con_portada = 0

    for p in sorted(ARTICULOS_DIR.glob("*.html")):
        if p.name.startswith("_"):
            continue  # plantillas, no son artículos reales

        html = p.read_text(encoding="utf-8", errors="ignore")
        mm_meta = extraer_mm_meta(html)

        # Si falta el bloque MM-META, o le falta algún campo obligatorio,
        # el artículo se omite por completo del JSON.
        faltantes = [c for c in CAMPOS_REQUERIDOS if not mm_meta.get(c)]
        if faltantes:
            omitidos += 1
            motivo = ", ".join(faltantes) if mm_meta else "sin bloque MM-META"
            print(f"  omitido {p.name}: falta {motivo}")
            continue

        portada = extraer_portada(html, mm_meta, p.stem)
        if portada:
            con_portada += 1

        articulos.append({
            "slug": p.stem,
            "titulo": mm_meta["titulo"],
            "resumen": truncar(mm_meta["blurb"]),
            "categoria": mm_meta["categoria"],
            "fecha": mm_meta.get("fecha") or fecha_git(p),
            "imagen": portada,
        })

    SALIDA.write_text(
        json.dumps(articulos, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8"
    )
    print(f"articulos-data.json generado con {len(articulos)} artículos "
          f"({omitidos} omitidos por falta de MM-META, "
          f"{con_portada} con portada, {len(articulos) - con_portada} sin portada).")


if __name__ == "__main__":
    sys.exit(main())
