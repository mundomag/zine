/* RUNNER · tarjeta compacta para mundomag.fyi (estilo de la tarjeta móvil de la app)
 * Muestra: ubicación automática, reloj, fecha, clima actual, temperaturas mín/máx y calendario de eventos celestes del mes.
 * Uso: <script src="runner-widget.js" defer></script> antes de </body>.
 * Se coloca solo en <div id="runnerWidget"></div>; si no existe, se pone encima de "Secciones fijas".
 * Todo es autónomo: inyecta su CSS y usa solo Open-Meteo (sin clave) y BigDataCloud (nombre del lugar). */
(function () {
  'use strict';
 
  /* ── Ajustes ── */
  var CFG = {
    nombre: 'San Salvador',                 // lugar por defecto (si el visitante no da permiso de ubicación)
    lat: 13.6929, lon: -89.2182,
    pedirGPS: true,                         // false = no pide permiso, usa siempre el lugar por defecto
    url: 'https://mundomag.fyi/artifacts/runner.html',   // app completa (destino del botón)
    fuenteMax: 15                           // tamaño máximo de letra base (px) de la tarjeta
  };

  var mount = document.getElementById('runnerWidget');
  if (!mount) {
    var ref = document.getElementById('secciones-fijas');
    if (!ref || !ref.parentNode) return;
    mount = document.createElement('div');
    mount.id = 'runnerWidget';
    ref.parentNode.insertBefore(mount, ref);
  }
  if (mount.getAttribute('data-rw')) return;
  mount.setAttribute('data-rw', '1');

  /* ── Fuentes: dígitos en Audiowide, texto en Unica One (como la app) ── */
  function addFont(match, href) {
    if (document.querySelector('link[href*="' + match + '"]')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l);
  }
  addFont('Audiowide', 'https://fonts.googleapis.com/css2?family=Audiowide&display=swap');
  addFont('Unica+One', 'https://fonts.googleapis.com/css2?family=Unica+One&display=swap');

  /* ── CSS ── */
  var css =
    '.rw{position:relative;overflow:hidden;box-sizing:border-box;margin:0;padding:6px;max-width:420px;background:#05080f;border:1px solid var(--border,rgba(201,168,76,.2));--w:340px;--h:480px}' +
    '.rw-bg{position:absolute;inset:0;overflow:hidden;pointer-events:none;background:#05080f}' +
    '.rw-bg>*{position:absolute;pointer-events:none}' +
    '.rw-glow{inset:0;background:radial-gradient(75% 42% at var(--gx,50%) 70%,rgba(var(--gc,255,140,70),var(--ga,0)),transparent 72%)}' +
    '.rw-night{inset:0;opacity:0;transition:opacity 3s}' +
    '.rw-stars,.rw-stars2{position:absolute;left:0;top:0;width:1px;height:1px;border-radius:50%}' +
    '.rw-stars2{animation:rw-tw 4.5s ease-in-out infinite}' +
    '.rw-sun{width:84px;height:84px;margin:-42px 0 0 -42px;opacity:0;transition:opacity 2s}' +
    '.rw-moon{width:38px;height:38px;margin:-19px 0 0 -19px;opacity:0;transition:opacity 2s}' +
    '.rw-clouds{inset:0}' +
    '.rw-cld{position:absolute;left:0;color:rgb(var(--cloud,255,255,255));opacity:0;transition:opacity 3s,color 3s;animation:rw-drift linear infinite;will-change:transform}' +
    '.rw-cld.on{opacity:.9}.rw-cld:not(.on){animation-play-state:paused}' +
    '.rw-over{inset:0;background:rgb(var(--cloud,200,200,205));opacity:0;transition:opacity 3s}' +
    '@keyframes rw-tw{0%,100%{opacity:1}50%{opacity:.3}}' +
    '@keyframes rw-drift{from{transform:translateX(calc(var(--w)*-.7))}to{transform:translateX(calc(var(--w)*1.05))}}' +
    '@keyframes rw-pulse{0%,100%{opacity:1}50%{opacity:.3}}' +

    '.rw-card{position:relative;z-index:1;box-sizing:border-box;padding:.75em .95em .65em;font-size:17px;color:#fff;' +
      'font-family:"Unica One","Helvetica Neue",Arial,system-ui,sans-serif;font-synthesis:none;font-weight:300;line-height:1.25;' +
      'text-shadow:0 1px 8px rgba(0,0,0,.55);background:rgba(8,12,20,.42);border:1px solid rgba(255,255,255,.16);border-radius:4px;' +
      'user-select:none;-webkit-user-select:none}' +
    '.rw-d{font-family:"Audiowide","Unica One",system-ui,sans-serif}' +
    '.rw-wi{width:1em;height:1em;display:block;color:#fff}' +
    '.rw-dh{font-weight:700;letter-spacing:.14em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.rw-stm{font-size:2.7em;letter-spacing:-.02em;line-height:.95;white-space:nowrap;cursor:pointer;touch-action:manipulation}' +
    '.rw-stm small{font-size:.36em;opacity:.7;margin-left:.3em;letter-spacing:0}' +
    '.rw-sdt{font-size:.92em;margin-top:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.rw-sdt::first-letter{text-transform:uppercase}' +
    '.rw-dc{display:grid;grid-template-columns:auto auto 1fr;grid-template-areas:"ic tp ds" "ic tp r";align-items:center;column-gap:.5em;margin-top:.15em}' +
    '.rw-dic{grid-area:ic}.rw-dtp{grid-area:tp}.rw-dr{grid-area:r}.rw-dds{grid-area:ds}' +
    '.rw-dic .rw-wi{width:2.1em;height:2.1em;stroke-width:1.7}' +
    '.rw-dtp{font-size:1.7em;font-weight:200;line-height:1}' +
    '.rw-dr{font-size:.8em;opacity:.85;white-space:nowrap}.rw-dr i{font-style:normal;opacity:.7}' +
    '.rw-dds{font-size:.85em;letter-spacing:.05em;white-space:normal;line-height:1.05}' +

    '.rw-ce{font-size:calc(1em - 2pt);margin-top:.35em;padding-top:.3em;border-top:1px solid rgba(255,255,255,.25)}' +
    '.rw-ceh{display:flex;justify-content:space-between;font-size:.62em;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin-bottom:.45em}' +
    '.rw-cev{height:var(--ch,5em);overflow:hidden;-webkit-mask-image:linear-gradient(180deg,transparent,#000 6%,#000 94%,transparent);mask-image:linear-gradient(180deg,transparent,#000 6%,#000 94%,transparent)}' +
    '.rw-cet{will-change:transform}' +
    '.rw-cc{height:var(--ch,auto);margin-bottom:.3em;box-sizing:border-box;padding:.3em .5em .3em .35em;border-left:2px solid var(--c,rgba(255,255,255,.4));background:rgba(255,255,255,.06);border-radius:0 3px 3px 0;display:flex;align-items:center;gap:.6em;overflow:hidden}' +
    '.rw-cc.past{opacity:.45}' +
    '.rw-cl{flex:none;min-width:3.2em;box-sizing:border-box;padding-right:.55em;border-right:1px solid rgba(255,255,255,.16);text-align:center;line-height:1.1}' +
    '.rw-cl b{display:block;font-size:1.4em;font-weight:400;line-height:1}' +
    '.rw-cl i{display:block;font-style:normal;font-size:.6em;text-transform:uppercase;letter-spacing:.06em;opacity:.7;margin-top:.2em}' +
    '.rw-cl em{display:block;font-style:normal;font-size:.62em;opacity:.9;white-space:nowrap;letter-spacing:.03em;margin-top:.25em}' +
    '.rw-cr{flex:1;min-width:0}' +
    '.rw-cth{display:flex;align-items:flex-start;gap:.4em;min-width:0}' +
    '.rw-cc .rw-cic{flex:none;width:1.2em;height:1.2em;margin:0;color:var(--c)}' +
    '.rw-ccn{flex:1;min-width:0;font-size:.82em;font-weight:600;line-height:1.1;white-space:normal;overflow-wrap:anywhere}' +
    '.rw-ccs{font-size:.62em;line-height:1.25;opacity:.75;white-space:normal;overflow-wrap:anywhere;margin-top:.25em}' +
    '.rw-t-meteor{--c:#9cc9ff}.rw-t-estacion{--c:#e3bd95}.rw-t-eclipse{--c:#ff9d6b}.rw-t-conj{--c:#c9a6ff}.rw-t-planeta{--c:#f2b84b}' +
    '.rw-cet.meas .rw-cc{height:auto}' +
    '.rw-cta{display:flex;align-items:center;justify-content:center;gap:.5rem;box-sizing:border-box;max-width:420px;margin:-1px 0 1.25rem;padding:.6rem 1rem;background:var(--gold,#c9a84c);border:1px solid var(--gold,#c9a84c);color:var(--ink,#0d0d0f);text-decoration:none;font:700 .6rem/1 "JetBrains Mono",monospace;letter-spacing:.16em;text-transform:uppercase;transition:background .2s,border-color .2s}' +
    '.rw-cta::after{content:"→";transition:transform .2s}' +
    '.rw-cta:hover{background:var(--gold-light,#e8c97a);border-color:var(--gold-light,#e8c97a)}.rw-cta:hover::after{transform:translateX(4px)}' +

    /* ── Versión compacta ── */
    '.rw{padding:4px}' +
    '.rw-card{padding:.5em .75em .45em;line-height:1.15}' +
    '.rw-stm{font-size:2.1em}' +
    '.rw-sdt{font-size:.85em}' +
    '.rw-dc{margin-top:.1em}' +
    '.rw-dic .rw-wi{width:1.8em;height:1.8em}' +
    '.rw-dtp{font-size:1.5em}' +
    '.rw-dds{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}' +
    '.rw-ce{margin-top:.25em;padding-top:.25em}' +
    '.rw-ceh{margin-bottom:.3em}' +
    '.rw-cc{padding:.2em .4em .2em .3em;margin-bottom:.2em}' +
    '.rw-cl b{font-size:1.25em}' +
    '.rw-ccn,.rw-ccs{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.rw-cta{padding:.5rem 1rem;margin-bottom:1rem}' +

    '@media (prefers-reduced-motion:reduce){.rw-cld,.rw-stars2{animation:none}}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* ── HTML ── */
  mount.innerHTML =
    '<section class="rw" aria-label="Hora, clima y calendario celeste">' +
      '<div class="rw-bg" aria-hidden="true">' +
        '<svg width="0" height="0" style="position:absolute"><symbol id="rwCld" viewBox="0 0 120 56"><g fill="currentColor"><circle cx="34" cy="36" r="16"/><circle cx="56" cy="26" r="20"/><circle cx="84" cy="33" r="17"/><rect x="26" y="34" width="72" height="20" rx="10"/></g></symbol></svg>' +
        '<div class="rw-glow"></div>' +
        '<div class="rw-night"><div class="rw-stars"></div><div class="rw-stars2"></div></div>' +
        '<svg class="rw-sun" viewBox="0 0 100 100"><defs><radialGradient id="rwSg"><stop offset="0" stop-color="#fff"/><stop offset=".2" stop-color="currentColor"/><stop offset=".5" stop-color="currentColor" stop-opacity=".35"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#rwSg)"/></svg>' +
        '<svg class="rw-moon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11.5" fill="rgba(255,255,255,.06)"/><circle cx="12" cy="12" r="9" fill="rgba(255,255,255,.12)"/><path class="rw-mp" fill="#f5f1de"/></svg>' +
        '<div class="rw-clouds"></div>' +
        '<div class="rw-over"></div>' +
      '</div>' +
      '<div class="rw-card">' +
        '<div class="rw-dh"></div>' +
        '<div class="rw-stm" title="Cambiar 12 / 24 h"></div>' +
        '<div class="rw-sdt"></div>' +
        '<div class="rw-dc"><div class="rw-dic"></div><div class="rw-dtp rw-d">--</div><div class="rw-dr"></div><div class="rw-dds"></div></div>' +
        '<div class="rw-ce"><div class="rw-ceh"><span class="rw-ceht"></span><span class="rw-cecn"></span></div><div class="rw-cev"><div class="rw-cet"></div></div></div>' +
      '</div>' +
    '</section>' +
    '<a class="rw-cta" href="' + CFG.url + '">Mira la app completa</a>';

  var $ = function (s) { return mount.querySelector(s); };
  var root = $('.rw'), card = $('.rw-card'), bg = $('.rw-bg');
  var elDh = $('.rw-dh'), elStm = $('.rw-stm'), elSdt = $('.rw-sdt'), elIc = $('.rw-dic'), elTp = $('.rw-dtp'), elDr = $('.rw-dr'), elDs = $('.rw-dds');
  var elCe = $('.rw-ce'), elCet = $('.rw-cet');

  var D2R = Math.PI / 180;
  var z2 = function (n) { return n < 10 ? '0' + n : '' + n; };
  var cl01 = function (x) { return Math.max(0, Math.min(1, x)); };
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var dg = function (t) { return esc(t).replace(/[0-9°:%\/+]+/g, '<span class="rw-d">$&</span>'); };   // dígitos en Audiowide
  var cache = {};
  var setH = function (el, key, h) { if (cache[key] !== h) { cache[key] = h; el.innerHTML = h; } };

  /* ── Estado ── */
  var loc = { lat: CFG.lat, lon: CFG.lon }, place = CFG.nombre, manual = false;
  var WX = null, seq = 0, lastH = -1;
  var WT = { cover: 45, rain: 0 };
  var h24 = false;
  try { h24 = localStorage.getItem('h24') === '1'; } catch (e) {}
  try {   // ubicación manual elegida en la app RUNNER (mismo dominio) o última ubicación guardada
    var m = JSON.parse(localStorage.getItem('wxloc') || 'null');
    if (m && isFinite(m.lat) && isFinite(m.lon)) { loc.lat = +m.lat; loc.lon = +m.lon; place = (m.name || '').split(',')[0] || place; manual = true; }
    else {
      var c = JSON.parse(localStorage.getItem('rwloc') || 'null');
      if (c && isFinite(c.lat) && isFinite(c.lon)) { loc.lat = +c.lat; loc.lon = +c.lon; place = c.name || place; }
    }
  } catch (e) {}
  function setPlace() { elDh.textContent = place || 'Ubicación actual'; }
  setPlace();

  /* ── Iconos del clima (los mismos de la app) ── */
  var SV = function (b) { return '<svg class="rw-wi" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + b + '</svg>'; };
  var C0 = '<path d="M15 36h18a8 8 0 0 0 1.2-15.9A10.5 10.5 0 0 0 14 22.5A6.8 6.8 0 0 0 15 36z"/>',
    C1 = '<path d="M15 30h18a8 8 0 0 0 1.2-15.9A10.5 10.5 0 0 0 14 16.5A6.8 6.8 0 0 0 15 30z"/>',
    CP = '<path d="M18 42h16a7 7 0 0 0 1-13.9A9.5 9.5 0 0 0 17.2 30A6 6 0 0 0 18 42z"/>',
    SUN = '<circle cx="24" cy="24" r="8"/><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5"/>',
    IC = {
      sun: SV(SUN),
      moon: SV('<path d="M31 9.5A15 15 0 1 0 38.5 31A12 12 0 0 1 31 9.5z"/>'),
      part: SV('<circle cx="14" cy="14" r="5"/><path d="M14 3v3M3 14h3M6.2 6.2l2.1 2.1M21.8 6.2l-2.1 2.1M6.2 21.8l2.1-2.1"/>' + CP),
      partn: SV('<path d="M19 4A8 8 0 1 0 24 17.5A6.5 6.5 0 0 1 19 4z"/>' + CP),
      cloud: SV(C0), fog: SV('<path d="M8 16h32M12 24h28M8 32h26M14 40h22"/>'),
      drizzle: SV(C1 + '<path d="M17 36v2M24 38v2M31 36v2M20 42v1M27 43v1"/>'),
      rain: SV(C1 + '<path d="M17 35l-2 6M24 35l-2 6M31 35l-2 6"/>'),
      shower: SV(C1 + '<path d="M17 35l-2 5M24 38l-2 5M31 35l-2 5"/>'),
      snow: SV(C1 + '<path d="M17 36v4M15.3 37l3.4 2M15.3 39l3.4-2M24 36v4M22.3 37l3.4 2M22.3 39l3.4-2M31 36v4M29.3 37l3.4 2M29.3 39l3.4-2"/>'),
      storm: SV(C1 + '<path d="M25 31l-5 8h7l-4 7"/>')
    };
  function wxInfo(c, n) {
    if (c === 0) return [n ? IC.moon : IC.sun, 'Despejado'];
    if (c <= 2) return [n ? IC.partn : IC.part, 'Parcialmente nublado'];
    if (c === 3) return [IC.cloud, 'Nublado'];
    if (c <= 48) return [IC.fog, 'Niebla'];
    if (c <= 57) return [IC.drizzle, 'Llovizna'];
    if (c <= 67) return [IC.rain, 'Lluvia'];
    if (c <= 77) return [IC.snow, 'Nieve'];
    if (c <= 82) return [IC.shower, 'Chubascos'];
    if (c <= 86) return [IC.snow, 'Nevada'];
    return [IC.storm, 'Tormenta'];
  }

  /* ── Astronomía (sol/luna sobre tu ubicación) ── */
  function eq(l, b) { var e = 23.4393 * D2R; return { ra: Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)), dec: Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) }; }
  function horiz(ra, dec, jd) {
    var T = jd - 2451545, g = ((18.697374558 + 24.06570982441908 * T) % 24) * 15 * D2R, H = g + loc.lon * D2R - ra, la = loc.lat * D2R;
    return { alt: Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)), az: Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(la) - Math.cos(dec) * Math.cos(H) * Math.sin(la)) };
  }
  function astro(ms) {
    var jd = ms / 864e5 + 2440587.5, n = jd - 2451545, T = n / 36525;
    var L = 280.46 + .9856474 * n, g = (357.528 + .9856003 * n) * D2R, sl = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * D2R;
    var S = eq(sl, 0), sun = horiz(S.ra, S.dec, jd);
    var Lp = 218.3164477 + 481267.88123421 * T, Dm = (297.8501921 + 445267.1114034 * T) * D2R, M = (357.5291092 + 35999.0502909 * T) * D2R, Mp = (134.9633964 + 477198.8675055 * T) * D2R, F = (93.272095 + 483202.0175233 * T) * D2R;
    var ml = (Lp + 6.289 * Math.sin(Mp) + 1.274 * Math.sin(2 * Dm - Mp) + .658 * Math.sin(2 * Dm) + .214 * Math.sin(2 * Mp) - .186 * Math.sin(M) - .114 * Math.sin(2 * F)) * D2R;
    var mb = (5.128 * Math.sin(F) + .281 * Math.sin(Mp + F) + .278 * Math.sin(Mp - F) + .173 * Math.sin(2 * Dm - F)) * D2R;
    var Q = eq(ml, mb), moon = horiz(Q.ra, Q.dec, jd); moon.alt -= .0166 * Math.cos(moon.alt);
    var ph = ((ml - sl) / D2R) % 360; if (ph < 0) ph += 360;
    return { sun: sun, moon: moon, ph: ph, ill: (1 - Math.cos(ph * D2R)) / 2 };
  }
  function mPath(f) { var c = Math.cos(2 * Math.PI * f), w = f < .5; return 'M12 3A9 9 0 0 ' + (w ? 1 : 0) + ' 12 21A' + Math.abs(9 * c).toFixed(2) + ' 9 0 0 ' + (w ? (c > 0 ? 0 : 1) : (c > 0 ? 1 : 0)) + ' 12 3z'; }

  /* ── Cielo de fondo (el mismo del móvil: degradado, sol, luna, estrellas, nubes) ── */
  var ST = [[-.30, [3, 6, 14], [8, 14, 32]],
    [-.12, { e: [18, 20, 56], m: [22, 28, 66] }, { e: [70, 40, 80], m: [96, 62, 100] }],
    [-.02, { e: [44, 52, 110], m: [58, 72, 130] }, { e: [225, 110, 70], m: [250, 160, 130] }],
    [.12, { e: [70, 100, 170], m: [84, 120, 185] }, { e: [250, 170, 110], m: [255, 205, 160] }],
    [.35, [58, 120, 195], [165, 200, 235]], [.8, [38, 106, 200], [128, 188, 240]]];
  var pick = function (v, mo) { return Array.isArray(v) ? v : (mo ? v.m : v.e); };
  var CL = [[9, 56, 170, -20, 8], [21, 42, 130, -80, 20], [33, 64, 200, -120, 35], [5, 38, 150, -45, 50], [43, 52, 180, -150, 62], [15, 72, 220, -100, 75], [52, 60, 160, -10, 88]];
  function stars(n, seed, sz) {
    var x = seed, o = [], r = function () { x = (x * 16807) % 2147483647; return x / 2147483647; };
    for (var i = 0; i < n; i++) o.push('calc(var(--w)*' + r().toFixed(3) + ') calc(var(--h)*' + (r() * .62).toFixed(3) + ') 0 ' + sz + 'px rgba(255,255,255,' + (.5 + r() * .5).toFixed(2) + ')');
    return o.join(',');
  }
  $('.rw-stars').style.boxShadow = stars(55, 7, 0);
  $('.rw-stars2').style.boxShadow = stars(24, 13, .5);
  var cEls = CL.map(function (c) {
    var d = document.createElement('div');
    d.className = 'rw-cld';
    d.style.cssText = 'top:' + c[0] + '%;width:calc(var(--w)*' + (c[1] / 100) + ');animation-duration:' + c[2] + 's;animation-delay:' + c[3] + 's';
    d.innerHTML = '<svg viewBox="0 0 120 56" width="100%" style="display:block"><use href="#rwCld"/></svg>';
    $('.rw-clouds').appendChild(d);
    return d;
  });
  var sunEl = $('.rw-sun'), moonEl = $('.rw-moon'), mpEl = $('.rw-mp'), nightEl = $('.rw-night'), overEl = $('.rw-over'), skK = '';
  function sky() {
    var A = astro(Date.now()), S = A.sun, a = S.alt, mo = Math.sin(S.az) > 0;
    var cov = cl01(Math.max(WT.cover / 100, WT.rain > 0 ? .7 : 0)), rain = Math.min(WT.rain / 8, 1);
    var i = 0; while (i < ST.length - 2 && a > ST[i + 1][0]) i++;
    var p = ST[i], q = ST[i + 1], k = cl01((a - p[0]) / (q[0] - p[0])), L = function (u, v) { return u.map(function (x, j) { return x + (v[j] - x) * k; }); };
    var ov = cl01(cov * .85 + rain * .3), dk = 1 - .25 * cl01(cov * .8 + rain * .5), gr = function (c) { var g = (c[0] + c[1] + c[2]) / 3; return c.map(function (x) { return x + (g * .9 + 8 - x) * ov * .75; }); };
    var top = gr(L(pick(p[1], mo), pick(q[1], mo))).map(function (x) { return Math.round(x * dk); }), bot = gr(L(pick(p[2], mo), pick(q[2], mo))).map(function (x) { return Math.round(x * dk); });
    var day = Math.max(.15, Math.min(1, (a + .15) / .4)), cc = bot.map(function (x) { return Math.round(x * .55 + 255 * .45 * day * (1 - .18 * ov)); });
    var night = cl01((-a - .02) / .2) * (1 - .9 * cov);
    var sx = .5 - Math.sin(S.az) * .45, sy = .68 - Math.min(Math.max(a, -.12), 1.3) / 1.3 * .58, sop = cl01((a + .12) / .1) * (1 - .8 * cov) * (1 - .3 * rain);
    var sc = [255, Math.round(150 + 96 * cl01(a / .4)), Math.round(70 + 144 * cl01(a / .4))];
    var ga = Math.max(0, 1 - Math.abs(a - .03) / .3) * .8 * (1 - .7 * cov), M = A.moon, mx = .5 - Math.sin(M.az) * .45, my = .68 - Math.min(Math.max(M.alt, -.12), 1.3) / 1.3 * .58;
    var mop = cl01((M.alt + .05) / .1) * (.35 + .6 * (1 - day)) * (1 - .85 * cov), ph = Math.round(A.ph / 360 * 100) / 100, n = CL.filter(function (c) { return cov * 100 >= c[4]; }).length;
    var key = [top, bot, cc, sx.toFixed(3), sy.toFixed(3), sop.toFixed(2), mx.toFixed(3), my.toFixed(3), mop.toFixed(2), night.toFixed(2), ga.toFixed(2), mo, ph, n, (cov * 10) | 0].join('|');
    if (key === skK) return; skK = key;
    bg.style.background = 'linear-gradient(180deg,rgb(' + top + '),rgb(' + bot + '))';
    bg.style.setProperty('--cloud', cc.join(','));
    bg.style.setProperty('--gx', (sx * 100).toFixed(1) + '%'); bg.style.setProperty('--ga', ga.toFixed(2)); bg.style.setProperty('--gc', mo ? '255,170,130' : '255,115,60');
    sunEl.style.cssText = 'left:' + (sx * 100).toFixed(1) + '%;top:' + (sy * 100).toFixed(1) + '%;opacity:' + sop.toFixed(2) + ';color:rgb(' + sc + ')';
    moonEl.style.cssText = 'left:' + (mx * 100).toFixed(1) + '%;top:' + (my * 100).toFixed(1) + '%;opacity:' + mop.toFixed(2);
    mpEl.setAttribute('d', mPath(ph >= 1 ? 0 : ph));
    nightEl.style.opacity = night.toFixed(2); overEl.style.opacity = (Math.max(0, (cov - .5) / .5) * .5).toFixed(2);
    cEls.forEach(function (e, j) { e.classList.toggle('on', cov * 100 >= CL[j][4]); });
  }

  /* ── Clima: Open-Meteo (sin clave) ── */
  var CCAL = [[0, .22], [.02, .26], [.05, .284], [.1, .309], [.2, .345], [.3, .377], [.5, .439], [.7, .501], [.8, .535], [.9, .58], [1, .68]];
  function covForFrac(f) { for (var i = 1; i < CCAL.length; i++) if (f <= CCAL[i][0]) { var a = CCAL[i - 1], b = CCAL[i]; return a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]); } return CCAL[CCAL.length - 1][1]; }
  function feedSky() {
    var c = WX.code, rain = Math.max(WX.pre || 0, 0), cover = WX.cloud == null ? 30 : WX.cloud;
    if (c >= 51 && c <= 57) rain = Math.max(rain, .8);
    else if (c >= 61 && c <= 67) rain = Math.max(rain, c >= 65 ? 5 : 2);
    else if (c >= 80 && c <= 82) rain = Math.max(rain, c === 82 ? 7 : c === 81 ? 4 : 2);
    else if (c >= 95) rain = Math.max(rain, 8);
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) rain = 0;
    if (c >= 45 && c <= 48) cover = Math.max(cover, 90);
    var f = Math.min(Math.max(cover, 0), 100) / 100;
    if (c === 0) f = Math.min(Math.max(f, .01), .03);
    else if (c === 1) f = Math.min(Math.max(f, .05), .15);
    else if (c === 2) f = Math.min(Math.max(f, .3), .65);
    else if (c === 3) f = Math.max(f, .88);
    WT.cover = (covForFrac(f) - .05) / .55 * 100; WT.rain = Math.min(rain, 10);
  }
  function renderWx() {
    if (!WX) return;
    var night = astro(Date.now()).sun.alt < -.05, w = wxInfo(WX.code, night);
    setH(elIc, 'ic', w[0]);
    setH(elTp, 'tp', dg(WX.temp + '°'));
    elDs.textContent = '// ' + w[1].toLowerCase();
    setH(elDr, 'dr', '<i>mín</i> ' + dg(WX.mn + '°') + '&ensp;<i>máx</i> ' + dg(WX.mx + '°'));
  }
  function loadWx() {
    var my = ++seq;
    var u = 'https://api.open-meteo.com/v1/forecast?latitude=' + loc.lat + '&longitude=' + loc.lon +
      '&current=temperature_2m,weather_code,cloud_cover,precipitation&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto';
    fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      if (my !== seq) return;
      var C = j.current, D = j.daily;
      WX = { code: C.weather_code, cloud: C.cloud_cover, pre: C.precipitation, temp: Math.round(C.temperature_2m), mn: Math.round(D.temperature_2m_min[0]), mx: Math.round(D.temperature_2m_max[0]), tz: j.timezone };
      feedSky(); renderWx(); sky(); tick(); calRender(true);
    }).catch(function () { if (my === seq && !WX) elDs.textContent = '// sin conexión con el clima'; });
  }

  /* ── Ubicación automática ── */
  function saveLoc() { try { localStorage.setItem('rwloc', JSON.stringify({ lat: loc.lat, lon: loc.lon, name: place })); } catch (e) {} }
  function revName(la, lo) {
    fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + la + '&longitude=' + lo + '&localityLanguage=es')
      .then(function (r) { return r.json(); }).then(function (j) {
        var n = j.city || j.locality || j.principalSubdivision || '';
        if (!n || manual) return;
        place = n; setPlace(); saveLoc();
      }).catch(function () {});
  }
  function geo() {
    if (manual || !CFG.pedirGPS || !navigator.geolocation) return;
    try {
      navigator.geolocation.getCurrentPosition(function (p) {
        loc.lat = p.coords.latitude; loc.lon = p.coords.longitude; place = ''; setPlace(); saveLoc();
        skK = ''; loadWx(); revName(loc.lat, loc.lon);
      }, function () {}, { timeout: 10000, maximumAge: 3600000 });
    } catch (e) {}
  }

  /* ── Reloj y fecha (hora del lugar) ── */
  var dtf = null, dtfTz = '';
  function tick() {
    var ms = Date.now(), tz = (WX && WX.tz) || '';
    if (!dtf || tz !== dtfTz) {
      dtfTz = tz;
      var o = { hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' };
      try { dtf = new Intl.DateTimeFormat('en-GB', tz ? Object.assign({ timeZone: tz }, o) : o); } catch (e) { dtf = new Intl.DateTimeFormat('en-GB', o); }
    }
    var p = {}; dtf.formatToParts(ms).forEach(function (q) { p[q.type] = +q.value; });
    var h = p.hour % 24, dh = h24 ? h : (h % 12 || 12);
    setH(elStm, 'stm', dg(z2(dh) + ':' + z2(p.minute)) + '<small>' + dg(z2(p.second)) + (h24 ? '' : ' ' + (h < 12 ? 'AM' : 'PM')) + '</small>');
    var ds = '';
    try { ds = new Date(ms).toLocaleDateString('es', tz ? { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz } : { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) {}
    setH(elSdt, 'sdt', dg(ds));
    if (lastH >= 0 && h < lastH && WX) loadWx();   // cambio de día: recarga el clima
    lastH = h;
  }
  elStm.addEventListener('click', function () {
    h24 = !h24; try { localStorage.setItem('h24', h24 ? '1' : '0'); } catch (e) {}
    delete cache.stm; tick(); fit();
  });

  /* ── Calendario de eventos celestes del mes ── */
  var CELT = {
    meteor: '<circle cx="18" cy="6" r="2.2"/><path d="M16 8L4 20M13 6L5 14M18 11L10 19"/>',
    estacion: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    eclipse: '<circle cx="10" cy="12" r="7"/><circle cx="15" cy="12" r="7" fill="currentColor" fill-opacity=".35"/>',
    conj: '<circle cx="8" cy="12" r="4"/><circle cx="17" cy="12" r="2.5" fill="currentColor"/>',
    planeta: '<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10" ry="3.2" transform="rotate(-20 12 12)"/>'
  };
  var celIc = function (t) { return '<svg class="rw-cic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + CELT[t] + '</svg>'; };
  // elementos orbitales medios JPL (Standish, 1800–2050)
  var CEL_EL = {
    Mercurio: [.38709927, .00000037, .20563593, .00001906, 7.00497902, -.00594749, 252.2503235, 149472.67411175, 77.45779628, .16047689, 48.33076593, -.12534081],
    Venus: [.72333566, .0000039, .00677672, -.00004107, 3.39467605, -.0007889, 181.9790995, 58517.81538729, 131.60246718, .00268329, 76.67984255, -.27769418],
    Tierra: [1.00000261, .00000562, .01671123, -.00004392, -.00001531, -.01294668, 100.46457166, 35999.37244981, 102.93768193, .32327364, 0, 0],
    Marte: [1.52371034, .00001847, .0933941, .00007882, 1.84969142, -.00813131, -4.55343205, 19140.30268499, -23.94362959, .44441088, 49.55953891, -.29257343],
    'Júpiter': [5.202887, -.00011607, .04838624, -.00013253, 1.30439695, -.00183714, 34.39644051, 3034.74612775, 14.72847983, .21252668, 100.47390909, .20469106],
    Saturno: [9.53667594, -.0012506, .05386179, -.00050991, 2.48599187, .00193609, 49.95424423, 1222.49362201, 92.59887831, -.41897216, 113.66242448, -.28867794]
  };
  function celHelio(el, T) {
    var R = Math.PI / 180, a = el[0] + el[1] * T, e = el[2] + el[3] * T, I = (el[4] + el[5] * T) * R, L = el[6] + el[7] * T, wb = el[8] + el[9] * T, O = (el[10] + el[11] * T) * R, w = wb * R - O;
    var M = ((L - wb) % 360) * R, E = M; for (var i = 0; i < 7; i++) E = M + e * Math.sin(E);
    var xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E), cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
    return [(cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp, (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp, sw * sI * xp + cw * sI * yp];
  }
  function celMoon(T) {
    var R = Math.PI / 180, Lp = 218.3164477 + 481267.88123421 * T, Dm = (297.8501921 + 445267.1114034 * T) * R, M = (357.5291092 + 35999.0502909 * T) * R, Mp = (134.9633964 + 477198.8675055 * T) * R, F = (93.272095 + 483202.0175233 * T) * R;
    return [(Lp + 6.289 * Math.sin(Mp) + 1.274 * Math.sin(2 * Dm - Mp) + .658 * Math.sin(2 * Dm) + .214 * Math.sin(2 * Mp) - .186 * Math.sin(M) - .114 * Math.sin(2 * F)) % 360, 5.128 * Math.sin(F) + .281 * Math.sin(Mp + F) + .278 * Math.sin(Mp - F) + .173 * Math.sin(2 * Dm - F)];
  }
  var celSep = function (a, b) { var R = Math.PI / 180, c = Math.sin(a[1] * R) * Math.sin(b[1] * R) + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.cos((a[0] - b[0]) * R); return Math.acos(Math.min(1, Math.max(-1, c))) / R; };
  var celM360 = function (x) { return ((x % 360) + 360) % 360; };
  var CEL_ECL = [
    ['2027-02-06', 'Eclipse solar anular', 'Chile y Argentina · parcial en Sudamérica'],
    ['2027-02-20', 'Eclipse lunar penumbral', 'Américas, Europa, África y Asia · muy sutil'],
    ['2027-07-18', 'Eclipse lunar penumbral', 'Muy sutil, casi imperceptible'],
    ['2027-08-02', 'Eclipse solar total', 'España, norte de África y Arabia · uno de los más largos del siglo'],
    ['2027-08-17', 'Eclipse lunar penumbral', 'Américas y Pacífico · muy sutil'],
    ['2028-01-12', 'Eclipse lunar parcial', 'Américas, Europa y África'],
    ['2028-01-26', 'Eclipse solar anular', 'Galápagos, Ecuador, Perú, Brasil, Portugal y España'],
    ['2028-07-06', 'Eclipse lunar parcial', 'Europa, África, Asia y Australia'],
    ['2028-07-22', 'Eclipse solar total', 'Australia y Nueva Zelanda'],
    ['2028-12-31', 'Eclipse lunar total', 'Europa, África, Asia, Australia y Pacífico']];
  var CEL_MET = [[1, 4, 'Cuadrántidas', 80], [4, 22, 'Líridas', 18], [5, 6, 'Eta Acuáridas', 50], [7, 30, 'Delta Acuáridas', 25], [8, 12, 'Perseidas', 100], [10, 8, 'Dracónidas', 10], [10, 21, 'Oriónidas', 20], [11, 5, 'Táuridas del sur', 5], [11, 12, 'Táuridas del norte', 5], [11, 17, 'Leónidas', 15], [12, 14, 'Gemínidas', 150], [12, 22, 'Úrsidas', 10]];
  function celCompute(y, mo) {
    var R = Math.PI / 180, P = ['Mercurio', 'Venus', 'Marte', 'Júpiter', 'Saturno'], t0 = Date.UTC(y, mo - 1, 1) - 864e5, N = Math.round((Date.UTC(y, mo, 1) + 864e5 - t0) / 36e5), ev = [];
    var pd = [], sl = [], ph = [];
    for (var i = 0; i <= N; i++) {
      var ms = t0 + i * 36e5, T = (ms / 864e5 + 2440587.5 - 2451545) / 36525, E = celHelio(CEL_EL.Tierra, T), pre = 1.39697 * T, b = {};
      var sun = celM360(Math.atan2(-E[1], -E[0]) / R + pre);
      P.forEach(function (p) { var H = celHelio(CEL_EL[p], T), x = H[0] - E[0], yy = H[1] - E[1], z = H[2] - E[2]; b[p] = [celM360(Math.atan2(yy, x) / R + pre), Math.atan2(z, Math.hypot(x, yy)) / R]; });
      var m = celMoon(T); b.Luna = [m[0], m[1]]; pd.push(b); sl.push(sun); ph.push(celM360(m[0] - sun));
    }
    var el = function (p, i) { return ((pd[i][p][0] - sl[i] + 540) % 360) - 180; };
    var add = function (i, t, n, d) { ev.push({ ms: t0 + i * 36e5, t: t, n: n, d: d }); };
    var cr = function (a, i) { var v0 = a[i - 1], v1 = a[i], k0 = Math.floor(v0 / 90), k1 = Math.floor(v1 / 90); if (k0 === k1) return null; var tg = (k1 * 90) % 360, den = celM360(v1 - v0); return { q: k1 % 4, f: den ? celM360(tg - v0) / den : 0 }; };
    for (var i2 = 1; i2 <= N; i2++) {
      var c = cr(sl, i2);
      if (c) {
        var nm = ['Equinoccio de primavera (norte)', 'Solsticio de verano (norte)', 'Equinoccio de otoño (norte)', 'Solsticio de invierno (norte)'][c.q],
          dt = ['Día y noche casi iguales', 'Día más largo en el hemisferio norte', 'Día y noche casi iguales', 'Noche más larga en el hemisferio norte'][c.q];
        ev.push({ ms: t0 + (i2 - 1 + c.f) * 36e5, t: 'estacion', n: nm, d: dt + ' · en el sur, estación opuesta' });
      }
    }
    for (var i3 = 1; i3 < N; i3++) {
      ['Marte', 'Júpiter', 'Saturno'].forEach(function (p) {
        var x0 = celM360(pd[i3 - 1][p][0] - sl[i3 - 1]), x1 = celM360(pd[i3][p][0] - sl[i3]);
        if (x0 > 90 && x0 < 270 && x1 > 90 && x1 < 270 && (x0 - 180) * (x1 - 180) <= 0 && x0 !== x1) add(i3, 'planeta', 'Oposición de ' + p, 'Brillo máximo del año · visible toda la noche');
      });
      ['Mercurio', 'Venus'].forEach(function (p) {
        var a0 = Math.abs(el(p, i3 - 1)), a1 = Math.abs(el(p, i3)), a2 = Math.abs(el(p, i3 + 1));
        if (a0 < a1 && a1 >= a2 && a1 > 15) { var e = el(p, i3); add(i3, 'planeta', p + ' en máxima elongación ' + (e > 0 ? 'este' : 'oeste'), Math.round(a1) + '° del Sol · mejor momento para verlo ' + (e > 0 ? 'al atardecer' : 'antes del amanecer')); }
      });
      for (var a = 0; a < P.length; a++) for (var b2 = a + 1; b2 < P.length; b2++) {
        var pa = P[a], pb = P[b2], s0 = celSep(pd[i3 - 1][pa], pd[i3 - 1][pb]), s1 = celSep(pd[i3][pa], pd[i3][pb]), s2 = celSep(pd[i3 + 1][pa], pd[i3 + 1][pb]);
        if (s0 > s1 && s1 <= s2 && s1 < 3 && Math.abs(el(pa, i3)) > 15 && Math.abs(el(pb, i3)) > 15) { var e2 = el(pa, i3); add(i3, 'conj', 'Conjunción ' + pa + ' · ' + pb, 'Separación ' + s1.toFixed(1) + '° · ' + (e2 > 0 ? 'al atardecer' : 'antes del amanecer')); }
      }
      ['Venus', 'Marte', 'Júpiter', 'Saturno'].forEach(function (p) {
        var s0 = celSep(pd[i3 - 1].Luna, pd[i3 - 1][p]), s1 = celSep(pd[i3].Luna, pd[i3][p]), s2 = celSep(pd[i3 + 1].Luna, pd[i3 + 1][p]);
        if (s0 > s1 && s1 <= s2 && s1 < 2 && Math.abs(el(p, i3)) > 20) { var e = el(p, i3); add(i3, 'conj', 'Luna cerca de ' + p, 'Separación ' + s1.toFixed(1) + '° · ' + (e > 0 ? 'al atardecer' : 'antes del amanecer')); }
      });
    }
    CEL_MET.forEach(function (m) {
      var ms = Date.UTC(y, m[0] - 1, m[1], 6), A = astro(ms), pc = Math.round(A.ill * 100);
      ev.push({ ms: ms, fix: 1, t: 'meteor', n: m[2], d: 'Pico ~' + m[3] + ' meteoros/h · Luna ' + pc + '%: ' + (A.ill < .25 ? 'cielo oscuro, ideal' : A.ill < .6 ? 'luna moderada' : 'luna brillante, verás menos') });
    });
    CEL_ECL.forEach(function (e) { ev.push({ ms: Date.parse(e[0] + 'T12:00:00Z'), fix: 1, t: 'eclipse', n: e[1], d: e[2] }); });
    ev.sort(function (a, b) { return a.ms - b.ms; });
    return ev;
  }
  function celKey(ms, fix, tz) {
    if (fix) return new Date(ms).toISOString().slice(0, 10);
    try { return new Intl.DateTimeFormat('en-CA', tz ? { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' } : { year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms); } catch (e) { return new Date(ms).toISOString().slice(0, 10); }
  }
  var celSig = '', ceI = 0, ceN = 0, ceHold = false, ceS = 0;
  function ceCnt() { $('.rw-cecn').textContent = ceN ? ((ceI % ceN) + 1) + '/' + ceN : ''; }
  function cePos() { elCet.style.transform = ceS && ceI ? 'translateY(-' + (ceI * ceS) + 'px)' : 'none'; }
  function ceFit() {   // altura común de las fichas (la más alta) para que el slide quede parejo
    var cs = elCet.children; if (!cs.length || !elCe.offsetParent) return;
    elCet.classList.add('meas'); var h = 0; for (var i = 0; i < cs.length; i++) h = Math.max(h, cs[i].offsetHeight); elCet.classList.remove('meas');
    if (!h) return;
    elCe.style.setProperty('--ch', h + 'px'); ceS = h + (parseFloat(getComputedStyle(cs[0]).marginBottom) || 0);
    elCet.style.transition = 'none'; cePos();
  }
  function calRender(force) {
    var tz = (WX && WX.tz) || '', tk = celKey(Date.now(), 0, tz), sig = tk + '|' + tz;
    if (!force && sig === celSig) return; celSig = sig;
    var y = +tk.slice(0, 4), mo = +tk.slice(5, 7), ym = tk.slice(0, 7), tUTC = Date.parse(tk + 'T00:00:00Z');
    var ev = []; try { ev = celCompute(y, mo); } catch (e) {}
    var tm = null; try { tm = new Intl.DateTimeFormat('en-GB', tz ? { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); } catch (e) {}
    var list = ev.map(function (e) { return Object.assign({}, e, { key: celKey(e.ms, e.fix, tz) }); }).filter(function (e) { return e.key.slice(0, 7) === ym; });
    $('.rw-ceht').textContent = 'Eventos · ' + new Date(Date.UTC(y, mo - 1, 15)).toLocaleDateString('es', { month: 'long', timeZone: 'UTC' });
    var card = function (e) {
      var d = new Date(e.key + 'T12:00:00Z'), dd = Math.round((Date.parse(e.key + 'T00:00:00Z') - tUTC) / 864e5),
        cn = dd === 0 ? 'hoy' : dd === 1 ? 'mañana' : dd > 1 ? 'en ' + dd + ' d' : 'hace ' + (-dd) + ' d', tt = !e.fix && tm && e.t !== 'planeta' ? tm.format(e.ms) : '';
      return '<div class="rw-cc rw-t-' + e.t + (dd < 0 ? ' past' : '') + '"><div class="rw-cl"><b class="rw-d">' + d.getUTCDate() + '</b><i>' + esc(d.toLocaleDateString('es', { weekday: 'short', timeZone: 'UTC' }).replace('.', '')) + '</i><em>' + dg(cn) + '</em></div>' +
        '<div class="rw-cr"><div class="rw-cth">' + celIc(e.t) + '<span class="rw-ccn">' + dg(e.n) + '</span></div><div class="rw-ccs">' + dg([tt, e.d].filter(Boolean).join(' · ')) + '</div></div></div>';
    };
    ceN = list.length;
    if (!ceN) { elCet.innerHTML = '<div class="rw-cc"><div class="rw-ccs">Sin eventos celestes este mes</div></div>'; ceI = 0; ceFit(); elCet.style.transition = 'none'; cePos(); ceCnt(); return; }
    var fu = list.findIndex(function (e) { return Date.parse(e.key + 'T00:00:00Z') >= tUTC; }); if (fu < 0) fu = ceN - 1;
    elCet.innerHTML = list.map(card).join('') + (ceN > 1 ? card(list[0]) : '');   // copia de la primera al final para el bucle continuo
    ceI = fu; ceFit(); elCet.style.transition = 'none'; cePos(); ceCnt();
  }
  function ceStep() {
    if (ceN < 2 || ceHold || document.hidden || !elCe.offsetParent) return;
    if (!ceS) { ceFit(); if (!ceS) return; }
    ceI++;
    elCet.style.transition = matchMedia('(prefers-reduced-motion:reduce)').matches ? 'none' : 'transform .8s cubic-bezier(.65,0,.35,1)';
    cePos(); ceCnt();
    if (ceI >= ceN) setTimeout(function () { elCet.style.transition = 'none'; ceI = 0; cePos(); ceCnt(); }, 900);
  }
  elCe.addEventListener('mouseenter', function () { ceHold = true; });
  elCe.addEventListener('mouseleave', function () { ceHold = false; });

  /* ── Tamaño: la letra se ajusta al ancho de la tarjeta, como en el móvil ── */
  function fit() {
    var w = card.offsetWidth; if (!w) return;
    var f = Math.max(9, Math.min(CFG.fuenteMax, w / 22));
    card.style.fontSize = f + 'px';
    for (var i = 0; i < 16 && elStm.scrollWidth > elStm.clientWidth + 1 && f > 9; i++) { f -= .75; card.style.fontSize = f + 'px'; }
    root.style.setProperty('--w', root.offsetWidth + 'px'); root.style.setProperty('--h', root.offsetHeight + 'px');
    ceFit();
  }
  var fT = 0, sched = function () { clearTimeout(fT); fT = setTimeout(fit, 120); };
  addEventListener('resize', sched);
  if (window.ResizeObserver) new ResizeObserver(sched).observe(root);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sched);

  /* ── Arranque ── */
  tick(); fit(); sky(); calRender(true); loadWx(); geo();
  setInterval(tick, 1000);
  setInterval(function () { if (!document.hidden) { sky(); renderWx(); calRender(); } }, 30000);
  setInterval(function () { if (!document.hidden) loadWx(); }, 15 * 60 * 1000);
  setInterval(ceStep, 5500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { tick(); sky(); } });
})();
