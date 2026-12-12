/* Mundo Maravilloso · PWA: registro del service worker + botón "Instalar app" (solo móvil, desaparece al instalar). */
(function () {
  'use strict';

  /* 1) Service worker */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/mm-sw.js', { scope: '/' }).catch(function (e) { console.warn('SW', e); });
    });
  }

  /* 2) Color de la barra del sistema */
  if (!document.querySelector('meta[name="theme-color"]')) {
    var tm = document.createElement('meta');
    tm.name = 'theme-color'; tm.content = '#0d0d0f';
    document.head.appendChild(tm);
  }

  /* 3) Solo móvil. ?movil=1 lo fuerza y ?movil=0 lo desactiva (para probar en el computador). */
  function isMobile() {
    try {
      var q = new URLSearchParams(location.search).get('movil');
      if (q === '1') return true;
      if (q === '0') return false;
    } catch (e) {}
    var ua = navigator.userAgent || '';
    var uaM = /Android|iPhone|iPod|Mobile|Windows Phone|webOS|BlackBerry/i.test(ua) ||
              (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var coarse = false;
    try { coarse = matchMedia('(pointer:coarse)').matches && !matchMedia('(hover:hover)').matches; } catch (e) {}
    return uaM || (coarse && Math.min(screen.width, screen.height) <= 900);
  }
  if (!isMobile()) return;

  var KEY = 'mmInstalled', deferred = null, refreshFn = function () {};
  /* beforeinstallprompt puede dispararse antes de que exista el DOM: se captura ya y se muestra cuando la UI esté lista. */
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; refreshFn(); });
  var ICON_DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M6 11l6 6 6-6M5 21h14"/></svg>';
  var ICON_SH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';

  function lsGet() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function lsSet() { try { localStorage.setItem(KEY, '1'); } catch (e) {} }
  function standalone() {
    try {
      if (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches ||
          matchMedia('(display-mode: minimal-ui)').matches) return true;
    } catch (e) {}
    return navigator.standalone === true;
  }
  var ua = navigator.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

  function build() {
    var css = document.createElement('style');
    css.textContent =
      '.mm-inst-btn{display:none;align-items:center;gap:.4rem;flex-shrink:0;height:22px;padding:0 .75rem 0 .6rem;font-family:"JetBrains Mono",monospace;font-size:.58rem;font-weight:600;letter-spacing:.14em;text-transform:uppercase;white-space:nowrap;color:var(--ink,#0d0d0f);background:var(--gold,#c9a84c);border:0;border-radius:999px;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '.mm-inst-btn.show{display:inline-flex}' +
      '.mm-inst-btn svg{width:11px;height:11px;display:block}' +
      '.mm-inst-btn:active{transform:scale(.97)}' +
      '.mm-inst-btn.mm-inst-float{position:fixed;z-index:150;left:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));height:34px;padding:0 1rem 0 .8rem;box-shadow:0 4px 16px rgba(0,0,0,.5)}' +
      '#mmInstSheet{position:fixed;z-index:10000;inset:0;display:none;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.6)}' +
      '#mmInstSheet.open{display:flex}' +
      '#mmInstBox{box-sizing:border-box;width:100%;max-width:480px;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));color:var(--paper,#f5f0e8);font:15px/1.55 "Source Serif 4",Georgia,serif;background:var(--ink-mid,#161619);border:1px solid var(--border,rgba(201,168,76,.2));border-bottom:0;border-radius:14px 14px 0 0}' +
      '#mmInstBox h3{margin:0 0 6px;font:700 .85rem "Space Grotesk",system-ui,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--gold,#c9a84c)}' +
      '#mmInstBox ol{margin:10px 0 16px;padding-left:20px;color:rgba(245,240,232,.85)}' +
      '#mmInstBox li{margin:7px 0}' +
      '#mmInstBox li svg{width:15px;height:15px;vertical-align:-3px;color:var(--cyan,#4ecdc4)}' +
      '#mmInstBox .row{display:flex;gap:8px}' +
      '#mmInstBox button{flex:1;padding:11px 8px;font:600 .62rem "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--paper,#f5f0e8);background:transparent;border:1px solid var(--border,rgba(201,168,76,.3));border-radius:6px;cursor:pointer}' +
      '#mmInstBox button.primary{background:var(--gold,#c9a84c);border-color:var(--gold,#c9a84c);color:var(--ink,#0d0d0f)}';
    document.head.appendChild(css);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mm-inst-btn';
    btn.innerHTML = ICON_DL + '<span>Instalar como app</span>';
    var host = document.querySelector('.site-nav-inner');
    if (host) { host.insertBefore(btn, host.firstChild); }
    else { btn.classList.add('mm-inst-float'); document.body.appendChild(btn); }

    var sheet = document.createElement('div');
    sheet.id = 'mmInstSheet';
    sheet.innerHTML =
      '<div id="mmInstBox" role="dialog" aria-modal="true" aria-labelledby="mmInstT"><h3 id="mmInstT">Instalar Mundo Maravilloso</h3>' +
      '<ol><li>Toca el botón Compartir ' + ICON_SH + ' de Safari.</li><li>Elige «Añadir a pantalla de inicio».</li><li>Toca «Añadir».</li></ol>' +
      '<div class="row"><button type="button" id="mmInstDone">Ya la instalé</button><button type="button" class="primary" id="mmInstOk">Entendido</button></div></div>';
    document.body.appendChild(sheet);

    function refresh() {
      var installed = standalone() || lsGet();
      btn.classList.toggle('show', !installed && (isIOS || !!deferred));
    }
    function closeSheet() { sheet.classList.remove('open'); }

    btn.addEventListener('click', function () {
      if (deferred) {
        var p = deferred; deferred = null;
        p.prompt();
        p.userChoice.then(function (r) { if (r && r.outcome === 'accepted') lsSet(); refresh(); }).catch(refresh);
        refresh();
      } else if (isIOS) { sheet.classList.add('open'); }
    });
    sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
    document.getElementById('mmInstOk').addEventListener('click', closeSheet);
    document.getElementById('mmInstDone').addEventListener('click', function () { lsSet(); closeSheet(); refresh(); });

    window.addEventListener('appinstalled', function () { deferred = null; lsSet(); refresh(); });
    try { matchMedia('(display-mode: standalone)').addEventListener('change', refresh); } catch (e) {}
    refreshFn = refresh;
    refresh();
  }

  function start() { build(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
