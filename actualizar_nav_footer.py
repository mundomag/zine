#!/usr/bin/env python3
"""
actualizar_nav_footer.py — Aplica el nav y footer compartidos usando las
plantillas de /_partials/.

- Artículos (/articulos/*.html): nav, bloque social del footer y línea final.
- Secciones fijas (/seguimientos/*.html) y páginas de la raíz: solo el nav.
- index.html: además, muestra la etiqueta NUEVO en los enlaces del nav
  que tengan el atributo data-nuevo.

Se corre solo vía GitHub Actions, o manual:
    python3 actualizar_nav_footer.py
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).parent
ARTICULOS_DIR = ROOT / "articulos"
PARTIALS_DIR = ROOT / "_partials"

COPY_LINE = "Mundo Maravilloso · Hecho en El Salvador · 2026"

# Estilo de la etiqueta NUEVO (solo se agrega a index.html)
BADGE_CSS = """<style id="nav-nuevo-css">
.site-nav a[data-nuevo]::after {
  content: "NUEVO";
  display: inline-block;
  margin-left: 6px;
  padding: 2px 6px;
  border-radius: 999px;
  background: #e63946;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 1.2;
  vertical-align: middle;
}
</style>"""

NAV_RE = re.compile(r'<nav class="site-nav">.*?</nav>', re.DOTALL)
FOOTER_BRAND_CLOSE_RE = re.compile(
    r'(<div class="footer-brand">.*?</div>\s*)(<div class="footer-nav-grid">)',
    re.DOTALL
)
SOCIAL_CSS_RE = re.compile(r'<style id="footer-social-css">.*?</style>', re.DOTALL)
FOOTER_COPY_RE = re.compile(r'(<p class="footer-copy">)[^<]*(</p>)')


def cargar_partial(nombre: str) -> str:
    p = PARTIALS_DIR / nombre
    if not p.exists():
        print(f"❌ Falta la plantilla {nombre} en /_partials — abortando.")
        sys.exit(1)
    return p.read_text(encoding="utf-8").strip()


def buscar_bloque_social(html: str):
    """Devuelve (inicio, fin) del <div class="footer-social">...</div>, o None."""
    m = re.search(r'<div class="footer-social[" ]', html)
    if not m:
        return None
    nivel = 0
    for t in re.finditer(r'<div\b|</div>', html[m.start():]):
        nivel += -1 if t.group() == "</div>" else 1
        if nivel == 0:
            return m.start(), m.start() + t.end()
    return None


def quitar_social_viejo(html: str) -> str:
    """Borra las columnas footer-nav-col que repiten las redes sociales."""
    for m in reversed(list(re.finditer(r'<div class="footer-nav-col">', html))):
        nivel = 0
        for t in re.finditer(r'<div\b|</div>', html[m.start():]):
            nivel += -1 if t.group() == "</div>" else 1
            if nivel == 0:
                fin = m.start() + t.end()
                if "footer-social-links" in html[m.start():fin]:
                    html = html[:m.start()].rstrip(" \t") + html[fin:].lstrip("\n")
                break
    return html


def actualizar_articulos(nav_nuevo: str):
    if not ARTICULOS_DIR.exists():
        print("No existe /articulos — se omite.")
        return

    social_html = cargar_partial("footer-social.html")
    social_css = cargar_partial("footer-social.css")
    rango = buscar_bloque_social(social_html)
    if not rango:
        print('❌ footer-social.html necesita un <div class="footer-social"> completo.')
        sys.exit(1)
    social_bloque = social_html[rango[0]:rango[1]]
    tocados = 0

    for p in sorted(ARTICULOS_DIR.glob("*.html")):
        if p.name.startswith("_"):
            continue

        html = p.read_text(encoding="utf-8")
        original = html

        # 1. NAV — reemplazo total
        if NAV_RE.search(html):
            html = NAV_RE.sub(lambda m: nav_nuevo, html, count=1)
        else:
            print(f"  ⚠️  {p.name}: no encontré <nav class=\"site-nav\"> — nav no tocado.")

        # 2. FOOTER — bloque social: reemplazar si existe, insertar si no
        viejo = buscar_bloque_social(html)
        if viejo:
            html = html[:viejo[0]] + social_bloque + html[viejo[1]:]
        else:
            html, n = FOOTER_BRAND_CLOSE_RE.subn(
                lambda m: m.group(1) + social_bloque + "\n      " + m.group(2),
                html, count=1
            )
            if n == 0:
                print(f"  ⚠️  {p.name}: no encontré dónde insertar el bloque social.")

        # 2a. FOOTER — borrar el "Síguenos" repetido de las columnas
        html = quitar_social_viejo(html)

        # 2b. CSS del bloque social: reemplazar si existe, insertar si no
        html, n = SOCIAL_CSS_RE.subn(lambda m: social_css, html, count=1)
        if n == 0:
            html = html.replace("</head>", social_css + "\n</head>", 1)

        # 3. FOOTER — línea final
        html = FOOTER_COPY_RE.sub(r'\g<1>' + COPY_LINE + r'\g<2>', html, count=1)

        if html != original:
            p.write_text(html, encoding="utf-8")
            tocados += 1
            print(f"  ✓ articulos/{p.name}: actualizado.")

    print(f"\n{tocados} artículo(s) actualizados.")


def actualizar_raiz(nav_nuevo: str):
    # En la raíz los enlaces no necesitan "../"
    # (el logo apunta a "../", que en la raíz pasa a ser "./")
    nav_raiz = (nav_nuevo.replace('href="../"', 'href="./"')
                .replace('href="../', 'href="').replace('src="../', 'src="'))

    for p in sorted(ROOT.glob("*.html")):
        if p.name.startswith("_"):
            continue

        html = p.read_text(encoding="utf-8")
        original = html

        html = NAV_RE.sub(lambda m: nav_raiz, html, count=1)

        if p.name == "index.html" and 'id="nav-nuevo-css"' not in html:
            html = html.replace("</head>", BADGE_CSS + "\n</head>", 1)

        if html != original:
            p.write_text(html, encoding="utf-8")
            print(f"  ✓ {p.name}: actualizado.")


def actualizar_seguimientos(nav_nuevo: str):
    # Misma profundidad que los artículos: el nav va tal cual (solo el nav)
    for p in sorted((ROOT / "seguimientos").glob("*.html")):
        if p.name.startswith("_"):
            continue

        html = p.read_text(encoding="utf-8")
        if not NAV_RE.search(html):
            print(f"  ⚠️  seguimientos/{p.name}: no encontré el nav.")
            continue

        nuevo = NAV_RE.sub(lambda m: nav_nuevo, html, count=1)
        if nuevo != html:
            p.write_text(nuevo, encoding="utf-8")
            print(f"  ✓ seguimientos/{p.name}: nav actualizado.")


def main():
    nav_nuevo = cargar_partial("nav.html")
    actualizar_articulos(nav_nuevo)
    actualizar_seguimientos(nav_nuevo)
    actualizar_raiz(nav_nuevo)


if __name__ == "__main__":
    sys.exit(main())
