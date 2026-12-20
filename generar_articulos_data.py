#!/usr/bin/env python3
"""
generar_articulos_data.py — Escanea /articulos/*.html y genera
articulos-data.json automáticamente, leyendo título, resumen y categoría
directo del bloque <!-- MM-META --> de cada artículo.

Si un artículo NO trae el bloque MM-META, o le falta alguno de los campos
obligatorios (titulo, categoria, blurb), se omite del JSON — no se rellena
adivinando datos desde el HTML (h1, meta description, deks, etc).

La portada ("imagen" en el JSON) es la imagen del hero siempre que la
nota tenga una: esa es la que va a la ficha, aunque el og:image apunte
a otra. Solo si no hay hero se usa, en este orden, el campo
imagen/portada del MM-META, og:image, twitter:image, image_src o una
imagen precargada. Nunca se toma una imagen del cuerpo solo por ser la
primera. Si no hay ninguna, se escribe "imagen": "" y la tarjeta queda
solo con texto.

Se corre solo vía GitHub Actions (mismo workflow que el sitemap), pero
también lo puedes correr manual:
    python3 generar_articulos_data.py
"""
import html as html_lib
import json
import re
import subprocess
import sys
import unicodedata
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

    El campo imagen es opcional y funciona como respaldo: solo se usa
    si la nota no tiene imagen de hero. La ruta se escribe como se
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
    """Busca la imagen del hero de la nota y, de paso, las declaradas
    en el head (og:image, twitter:image, image_src, preload).

    El hero puede venir como img dentro de un contenedor hero/portada,
    img con esa clase, picture/source, fondo CSS en línea, fondo CSS
    en un bloque <style>, póster de un video, atributo data-hero, o
    simplemente un archivo marcado en el nombre (nota-hero.jpg). Cada
    candidato lleva un puntaje: gana el más explícito, no el primero
    que aparezca."""

    _VOID = {"meta", "img", "link", "br", "hr", "input", "source",
             "area", "base", "col", "embed", "track", "wbr"}
    _MARCADORES = {"hero", "portada", "cover", "destacada", "destacado",
                   "featured", "banner", "cabecera", "encabezado"}
    _FRASES = ({"imagen", "principal"}, {"foto", "principal"},
               {"main", "image"}, {"article", "image"},
               {"articulo", "imagen"}, {"post", "image"},
               {"entry", "image"}, {"post", "thumbnail"},
               {"article", "header"}, {"articulo", "header"},
               {"post", "header"}, {"entry", "header"},
               {"nota", "header"}, {"noticia", "header"})

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.og = ""
        self.twitter = ""
        self.image_src = ""
        self.preload = ""
        self.hero = ""
        self._hero_puntaje = -1
        self._pila = []  # (tag, puntaje de contexto hero) de los ancestros
        self._estilos = []

    @staticmethod
    def _tokens(valor: str):
        # heroImage / featuredImage también cuentan como marcador.
        valor = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", str(valor or ""))
        valor = unicodedata.normalize("NFD", valor.lower())
        valor = "".join(c for c in valor if not unicodedata.combining(c))
        return re.findall(r"[a-z0-9]+", valor)

    @classmethod
    def _tiene_marcador(cls, tokens) -> bool:
        tokens = set(tokens)
        # "sin-hero" / "no-portada" marcan justo lo contrario.
        if tokens & {"sin", "no", "without"} and tokens & cls._MARCADORES:
            return False
        if tokens & cls._MARCADORES:
            return True
        return any(frase <= tokens for frase in cls._FRASES)

    @classmethod
    def _es_util(cls, src: str) -> bool:
        if not src:
            return False
        src = src.strip()
        if src.lower().startswith(("data:", "blob:", "javascript:")):
            return False
        tokens = set(cls._tokens(src.split("?", 1)[0].split("#", 1)[0]))
        if tokens & {"logo", "favicon", "sprite", "placeholder",
                     "spacer", "transparent", "pixel"}:
            return False
        if tokens & {"avatar", "badge", "icono", "icon"}:
            return cls._tiene_marcador(tokens)
        return True

    @classmethod
    def _marcador_en_url(cls, src: str) -> bool:
        # En el nombre del archivo, "banner" o "cabecera" son demasiado
        # ambiguos (pueden ser del sitio, no de la nota).
        tokens = set(cls._tokens(src.split("?", 1)[0].split("#", 1)[0]))
        if tokens & {"sin", "no", "without"}:
            return False
        return bool(tokens & {"hero", "portada", "cover", "destacada",
                              "destacado", "featured"})

    @staticmethod
    def _parece_ruta_imagen(valor: str) -> bool:
        v = (valor or "").strip().lower().split("?", 1)[0].split("#", 1)[0]
        if not v or " " in v:
            return False
        return (v.startswith(("http://", "https://", "//", "/", "../", "./"))
                or "/" in v
                or re.search(r"\.(?:jpe?g|png|webp|avif|gif|svg)$", v) is not None)

    @classmethod
    def _mejor_srcset(cls, srcset: str) -> str:
        """Del srcset se elige la variante más chica que alcance para la
        ficha (1000px / 1.5x), no la más grande que haya."""
        candidatos = []
        for url, numero, unidad in re.findall(
                r"([^\s,]+)(?:\s+(\d+(?:\.\d+)?)(w|x))?\s*(?:,|$)",
                srcset or ""):
            if cls._es_util(url):
                candidatos.append((url, float(numero) if numero else 0,
                                   unidad or ""))
        if not candidatos:
            return ""
        for unidad, minimo in (("w", 1000), ("x", 1.5)):
            grupo = [c for c in candidatos if c[2] == unidad]
            if grupo:
                suficientes = [c for c in grupo if c[1] >= minimo]
                elegido = (min(suficientes, key=lambda c: c[1])
                           if suficientes else max(grupo, key=lambda c: c[1]))
                return elegido[0]
        return candidatos[0][0]

    @classmethod
    def _candidato_img(cls, a: dict) -> str:
        for clave in ("srcset", "data-srcset"):
            src = cls._mejor_srcset(a.get(clave) or "")
            if src:
                return src
        for clave in ("data-src", "data-lazy-src", "data-original",
                      "data-image", "src"):
            src = (a.get(clave) or "").strip()
            if cls._es_util(src):
                return src
        return ""

    @staticmethod
    def _urls_css(texto: str):
        urls = []
        for grupos in re.findall(
                r"url\(\s*(?:'([^']*)'|\"([^\"]*)\"|([^)]*))\)",
                texto or "", re.I):
            url = next((g.strip() for g in grupos if g and g.strip()), "")
            if url:
                urls.append(url)
        return urls

    def _guardar_hero(self, src: str, puntaje: float):
        src = (src or "").strip()
        if puntaje > self._hero_puntaje and self._es_util(src):
            self.hero = src
            self._hero_puntaje = puntaje

    def _contexto_propio(self, tag: str, a: dict) -> int:
        # data-hero, data-portada, etc: el nombre del atributo ya marca.
        if any(clave.startswith("data-")
               and self._tiene_marcador(self._tokens(clave[5:]))
               for clave in a):
            return 106
        valores = (a.get("class") or "", a.get("id") or "",
                   a.get("aria-label") or "")
        if not any(self._tiene_marcador(self._tokens(v)) for v in valores):
            return 0
        # Un body/main marcado como hero es una pista más débil que un
        # contenedor hero de verdad: ahí adentro vive todo el artículo.
        if tag in {"body", "html", "main", "article"}:
            return 88
        return 104

    def _en_cabecera_articulo(self) -> bool:
        tags = [tag for tag, _ in self._pila]
        if "header" not in tags:
            return False
        indice = len(tags) - 1 - tags[::-1].index("header")
        return any(t in {"article", "main", "section"}
                   for t in tags[:indice])

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        contexto_ancestros = max((p for _, p in self._pila), default=0)
        contexto_propio = self._contexto_propio(tag, a)
        contexto = max(contexto_ancestros, contexto_propio)

        # Rutas directas en atributos: data-hero="../img/..." y afines.
        for clave, valor in a.items():
            if not valor or not self._parece_ruta_imagen(valor):
                continue
            if clave.startswith("data-") and self._tiene_marcador(
                    self._tokens(clave[5:])):
                self._guardar_hero(valor, 112)
            elif contexto and tag not in {"img", "source"} and clave in {
                    "data-bg", "data-background", "data-background-image",
                    "data-image", "data-src"}:
                self._guardar_hero(valor, contexto + 3)

        if tag == "meta":
            clave = (a.get("property") or a.get("name") or "").lower()
            contenido = (a.get("content") or "").strip()
            if contenido and self._es_util(contenido):
                if clave in {"og:image", "og:image:url",
                             "og:image:secure_url"} and not self.og:
                    self.og = contenido
                elif clave in {"twitter:image", "twitter:image:src"} \
                        and not self.twitter:
                    self.twitter = contenido
        elif tag == "link":
            rel = set(self._tokens(a.get("rel") or ""))
            href = (a.get("href") or "").strip()
            if "image_src" in rel and not self.image_src \
                    and self._es_util(href):
                self.image_src = href
            elif "preload" in rel and (a.get("as") or "").lower() == "image":
                src = self._mejor_srcset(a.get("imagesrcset") or "") or href
                if self._marcador_en_url(src):
                    self._guardar_hero(src, 90)
                elif self._es_util(src) and not self.preload:
                    self.preload = src
        elif tag == "img":
            src = self._candidato_img(a)
            if src:
                clases = set(self._tokens(a.get("class") or ""))
                ancho = a.get("width") or ""
                chica = ancho.isdigit() and int(ancho) < 200
                es_adorno = bool(clases & {"logo", "avatar", "icono",
                                           "icon", "badge", "favicon"}) \
                    and not self._marcador_en_url(src)
                if not chica and not es_adorno:
                    puntaje = 0
                    if contexto_propio:
                        puntaje = max(puntaje, 110)
                    if contexto_ancestros:
                        puntaje = max(puntaje, contexto_ancestros + 2)
                    if self._marcador_en_url(src):
                        puntaje = max(puntaje, 84)
                    if self._tiene_marcador(self._tokens(a.get("alt") or "")):
                        puntaje = max(puntaje, 80)
                    if self._en_cabecera_articulo():
                        puntaje = max(puntaje, 82)
                    if puntaje:
                        self._guardar_hero(src, puntaje)
        elif tag == "source":
            src = self._mejor_srcset(a.get("srcset") or "") \
                or self._mejor_srcset(a.get("data-srcset") or "") \
                or (a.get("data-src") or a.get("src") or "").strip()
            if src:
                puntaje = 0
                if contexto_propio:
                    puntaje = max(puntaje, 108)
                if contexto_ancestros:
                    puntaje = max(puntaje, contexto_ancestros)
                if self._marcador_en_url(src):
                    puntaje = max(puntaje, 84)
                if self._en_cabecera_articulo():
                    puntaje = max(puntaje, 82)
                if puntaje:
                    self._guardar_hero(src, puntaje)
        elif tag == "video":
            poster = (a.get("poster") or "").strip()
            if poster:
                puntaje = 0
                if contexto_propio:
                    puntaje = max(puntaje, 110)
                if contexto_ancestros:
                    puntaje = max(puntaje, contexto_ancestros + 2)
                if self._marcador_en_url(poster):
                    puntaje = max(puntaje, 84)
                if self._en_cabecera_articulo():
                    puntaje = max(puntaje, 82)
                if puntaje:
                    self._guardar_hero(poster, puntaje)
        elif tag == "a":
            href = (a.get("href") or "").strip()
            if self._parece_ruta_imagen(href):
                puntaje = 0
                if contexto:
                    puntaje = max(puntaje, contexto + 1)
                if self._marcador_en_url(href):
                    puntaje = max(puntaje, 84)
                if puntaje:
                    self._guardar_hero(href, puntaje)
        elif tag in {"object", "embed", "input"}:
            src = (a.get("data") or a.get("src") or "").strip()
            if src and (tag != "input"
                        or (a.get("type") or "").lower() == "image"):
                puntaje = 0
                if contexto:
                    puntaje = max(puntaje, contexto + 2)
                if self._marcador_en_url(src):
                    puntaje = max(puntaje, 84)
                if puntaje:
                    self._guardar_hero(src, puntaje)

        # Hero como fondo CSS en línea:
        # <section class="hero" style="background-image:url(...)">
        if contexto and a.get("style"):
            for url in self._urls_css(a["style"]):
                if self._es_util(url):
                    self._guardar_hero(url, contexto + 1)
                    break

        if tag not in self._VOID:
            self._pila.append((tag, contexto))

    def handle_startendtag(self, tag, attrs):
        # <img ... /> y similares: se procesa sin dejarlo en la pila.
        pila = list(self._pila)
        self.handle_starttag(tag, attrs)
        self._pila = pila

    def handle_endtag(self, tag):
        for i in range(len(self._pila) - 1, -1, -1):
            if self._pila[i][0] == tag:
                del self._pila[i:]
                break

    def handle_data(self, data):
        if any(tag == "style" for tag, _ in self._pila):
            self._estilos.append(data)

    def finalizar(self):
        """Hero definido en un bloque <style>: .hero { background: url() },
        .articulo-hero::before, --hero-image: url(), etc."""
        css = re.sub(r"/\*.*?\*/", "", "\n".join(self._estilos),
                     flags=re.DOTALL)
        for nombre, url in re.findall(
                r"--([a-z0-9_-]+)\s*:\s*url\(\s*['\"]?([^'\")]+)",
                css, re.I):
            if self._tiene_marcador(self._tokens(nombre)):
                self._guardar_hero(url, 96)
        for indice, (selector, declaraciones) in enumerate(
                re.findall(r"([^{}]+)\{([^{}]*)\}", css)):
            if not self._tiene_marcador(self._tokens(selector)):
                continue
            urls = [u for u in self._urls_css(declaraciones)
                    if self._es_util(u)]
            if not urls:
                continue
            # En image-set() la última es la de mayor resolución; en un
            # fondo con capas, la primera es la de arriba.
            url = urls[-1] if "image-set" in declaraciones else urls[0]
            # Una regla posterior pisa a una anterior del mismo nivel.
            self._guardar_hero(url, 94 + min(indice, 999) / 10000)


def extraer_portada_con_fuente(html: str, mm_meta: dict, slug: str):
    """
    Portada del artículo y de dónde salió, resuelta como ruta desde la
    raíz del sitio ("img/foo.jpg", "/img/foo.jpg" o URL completa), que
    es como la esperan index.html y articulos.html.

    Si la nota tiene hero, va el hero. El resto es respaldo para notas
    sin hero. Devuelve ("", "") si no hay ninguna imagen declarada.
    """
    buscador = _BuscadorPortada()
    try:
        buscador.feed(html)
        buscador.close()
        buscador.finalizar()
    except Exception:
        pass  # queda lo que se haya alcanzado a recoger

    declarada = mm_meta.get("imagen") or mm_meta.get("portada") or ""
    opciones = (
        (buscador.hero, "hero"),
        (declarada, "MM-META"),
        (buscador.og, "og:image"),
        (buscador.twitter, "twitter:image"),
        (buscador.image_src, "image_src"),
        (buscador.preload, "preload"),
    )
    for src, fuente in opciones:
        if src and _BuscadorPortada._es_util(src):
            return urljoin(f"articulos/{slug}.html", src.strip()), fuente
    return "", ""


def extraer_portada(html: str, mm_meta: dict, slug: str) -> str:
    return extraer_portada_con_fuente(html, mm_meta, slug)[0]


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
    fuentes_portada = {}
    sin_portada = []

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

        portada, fuente = extraer_portada_con_fuente(html, mm_meta, p.stem)
        if portada:
            con_portada += 1
            fuentes_portada[fuente] = fuentes_portada.get(fuente, 0) + 1
        else:
            sin_portada.append(p.name)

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
    orden_fuentes = ("hero", "MM-META", "og:image", "twitter:image",
                     "image_src", "preload")
    detalle = ", ".join(f"{fuentes_portada[f]} desde {f}"
                        for f in orden_fuentes if fuentes_portada.get(f))
    print(f"articulos-data.json generado con {len(articulos)} artículos "
          f"({omitidos} omitidos por falta de MM-META, "
          f"{con_portada} con portada"
          + (f" ({detalle})" if detalle else "")
          + f", {len(sin_portada)} sin portada).")
    for nombre in sin_portada:
        print(f"  sin portada: {nombre}")


if __name__ == "__main__":
    sys.exit(main())
