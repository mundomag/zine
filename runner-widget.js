/* RUNNER · mini widget para mundomag.fyi
 * Cielo en vivo (hora, sol/luna, nubes, temperatura) + aviones reales sobre la zona.
 * Uso: basta con <script src="runner-widget.js" defer></script> antes de </body>: se coloca solo encima de "Secciones fijas".
 * (Opcional: poner <div id="runnerWidget"></div> donde se quiera para elegir otra posición.)
 * Se pinta solo: inyecta su propio CSS (usa las variables de color del sitio) y no depende de nada más. */
(function () {
  'use strict';

  /* ── Ajustes (lo único que normalmente hay que tocar) ── */
  var CFG = {
    nombre: 'San Salvador',
    lat: 13.6929, lon: -89.2182, tz: 'America/El_Salvador',
    url: 'https://mundomag.fyi/artifacts/runner.html',   // la app completa
    api: 'https://vuelo-api.vercel.app',                  // puente de vuelos (Vercel)
    radio: 150,                                           // millas náuticas
    maxAviones: 7
  };

  // Si el index no trae <div id="runnerWidget">, el widget se pone solo justo encima de "Secciones fijas".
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

  var W = 340, H = 168, NS = 'http://www.w3.org/2000/svg', RAD = Math.PI / 180;
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);

  /* ── CSS ── */
  var css =
    '.rw{display:block;position:relative;margin-bottom:2rem;border:1px solid var(--border,rgba(201,168,76,.2));background:var(--ink-mid,#161619);color:var(--paper,#f5f0e8);text-decoration:none;overflow:hidden;transition:background .2s,border-color .2s}' +
    '.rw:hover{background:var(--ink-soft,#1e1e23);border-color:var(--gold,#c9a84c)}' +
    '.rw-top{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem 1.25rem .8rem}' +
    '.rw-live{display:inline-flex;align-items:center;gap:.45rem;font:500 .5rem/1 "JetBrains Mono",monospace;letter-spacing:.18em;text-transform:uppercase;color:var(--cyan,#4ecdc4)}' +
    '.rw-dot{width:5px;height:5px;border-radius:50%;background:var(--cyan,#4ecdc4);flex-shrink:0;animation:rw-pulse 1.8s ease-in-out infinite}' +
    '.rw-where{font:400 .48rem/1 "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#6b6b7a);text-align:right;white-space:nowrap}' +
    '.rw-sky{position:relative;display:block;width:100%;aspect-ratio:340/168;background:#0b1530;overflow:hidden}' +
    '.rw-sky svg{position:absolute;inset:0;width:100%;height:100%;display:block}' +
    '.rw-ov{position:absolute;left:.95rem;top:.7rem;z-index:2;text-shadow:0 1px 8px rgba(0,0,0,.65);pointer-events:none}' +
    '.rw-temp{font:400 1.9rem/1 "Audiowide",system-ui,sans-serif;color:#fff}' +
    '.rw-cond{margin-top:.3rem;font:400 .55rem/1.3 "JetBrains Mono",monospace;letter-spacing:.06em;text-transform:uppercase;color:rgba(255,255,255,.85)}' +
    '.rw-body{padding:1.1rem 1.25rem 1.25rem}' +
    '.rw-title{margin:0 0 .5rem;font:400 1.3rem/1 "Audiowide",system-ui,sans-serif;letter-spacing:-.01em;color:var(--paper,#f5f0e8)}' +
    '.rw-title span{color:var(--cyan,#4ecdc4)}' +
    '.rw-blurb{margin:0 0 .9rem;font:400 .85rem/1.55 "Source Serif 4",Georgia,serif;color:rgba(245,240,232,.55)}' +
    '.rw-stat{padding:.8rem 0 1rem;border-top:1px solid var(--border,rgba(201,168,76,.2));font:400 .55rem/1.6 "JetBrains Mono",monospace;letter-spacing:.05em;color:var(--muted,#6b6b7a)}' +
    '.rw-stat strong{color:var(--gold-light,#e8c97a);font-weight:700}' +
    '.rw-btn{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.8rem 1rem;background:var(--gold,#c9a84c);color:var(--ink,#0d0d0f);font:700 .6rem/1 "JetBrains Mono",monospace;letter-spacing:.16em;text-transform:uppercase;transition:background .2s}' +
    '.rw-btn::after{content:"→";transition:transform .2s}' +
    '.rw:hover .rw-btn{background:var(--gold-light,#e8c97a)}.rw:hover .rw-btn::after{transform:translateX(4px)}' +
    '.rw-cl{animation:rw-drift 32s ease-in-out infinite alternate}' +
    '.rw-rn{animation:rw-fall 1.1s linear infinite}' +
    '@keyframes rw-pulse{0%,100%{opacity:1}50%{opacity:.3}}' +
    '@keyframes rw-drift{from{transform:translateX(-10px)}to{transform:translateX(14px)}}' +
    '@keyframes rw-fall{from{transform:translateY(-6px)}to{transform:translateY(8px)}}' +
    '@media (prefers-reduced-motion:reduce){.rw-cl,.rw-rn,.rw-dot{animation:none}}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* ── HTML ── */
  mount.innerHTML =
    '<a class="rw" href="' + CFG.url + '" aria-label="Abrir RUNNER, el monitor del cielo en vivo">' +
      '<div class="rw-top"><span class="rw-live"><span class="rw-dot"></span>En vivo</span><span class="rw-where" id="rwWhere"></span></div>' +
      '<div class="rw-sky">' +
        '<div class="rw-ov"><div class="rw-temp" id="rwTemp">--°</div><div class="rw-cond" id="rwCond">Cargando cielo…</div></div>' +
        '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Cielo actual de ' + CFG.nombre + '">' +
          '<defs>' +
            '<linearGradient id="rwSkyG" x1="0" y1="0" x2="0" y2="1"><stop id="rwS0" offset="0" stop-color="#0b1530"/><stop id="rwS1" offset="1" stop-color="#1a2a55"/></linearGradient>' +
            '<radialGradient id="rwSunG"><stop offset="0" stop-color="#fff7d6"/><stop offset=".35" stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>' +
          '</defs>' +
          '<rect width="' + W + '" height="' + H + '" fill="url(#rwSkyG)"/>' +
          '<g id="rwStars"></g>' +
          '<g id="rwSun"><circle r="34" fill="url(#rwSunG)"/><circle r="7" fill="#fff6cf"/></g>' +
          '<g id="rwMoon"><circle r="17" fill="#cfd8ea" opacity=".10"/><circle r="8" fill="#1b2438"/><path id="rwMoonLit" fill="#eef2fb"/></g>' +
          '<g id="rwClouds"></g><g id="rwRain"></g><g id="rwPlanes"></g>' +
          '<path d="M0 168V150C40 140 70 146 110 150S200 140 250 148 310 142 340 148V168Z" fill="#070b13" opacity=".92"/>' +
        '</svg>' +
      '</div>' +
      '<div class="rw-body">' +
        '<h3 class="rw-title">RUN<span>NER</span></h3>' +
        '<p class="rw-blurb">El cielo sobre ti, en tiempo real: clima, sismos, eventos celestes y los aviones que cruzan tu horizonte.</p>' +
        '<div class="rw-stat" id="rwStat">✈ Vuelos en vivo en la app completa</div>' +
        '<span class="rw-btn">Abrir la app completa</span>' +
      '</div>' +
    '</a>';

  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  /* ── Utilidades ── */
  function hoursNow() {   // hora local de la ciudad, en horas decimales
    try {
      var p = new Intl.DateTimeFormat('en-GB', { timeZone: CFG.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), h = 0, m = 0;
      p.forEach(function (x) { if (x.type === 'hour') h = +x.value; if (x.type === 'minute') m = +x.value; });
      return { h: h + m / 60, txt: ('0' + h).slice(-2) + ':' + ('0' + m).slice(-2) };
    } catch (e) { var d = new Date(); return { h: d.getHours() + d.getMinutes() / 60, txt: ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) }; }
  }
  function hhmm(s) { var m = /T(\d\d):(\d\d)/.exec(s || ''); return m ? +m[1] + m[2] / 60 : null; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; }

  var NIGHT = [[4, 7, 15], [12, 26, 56]], TWI = [[56, 44, 96], [236, 134, 84]], DAY = [[45, 108, 179], [142, 197, 240]];
  function palette(e) {   // e: -1 (medianoche) … 0 (horizonte) … 1 (mediodía)
    var A, B, t;
    if (e <= -0.25) return NIGHT;
    if (e < 0) { A = NIGHT; B = TWI; t = (e + 0.25) / 0.25; }
    else if (e < 0.3) { A = TWI; B = DAY; t = e / 0.3; }
    else return DAY;
    return [mix(A[0], B[0], t), mix(A[1], B[1], t)];
  }

  function moonPhase() {   // 0 nueva · 0.5 llena
    var d = (Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853;
    return d - Math.floor(d);
  }
  function moonPath(r, p) {
    var w = p < 0.5, k = Math.cos(2 * Math.PI * p);
    return 'M0,' + (-r) + ' A' + r + ',' + r + ' 0 0 ' + (w ? 1 : 0) + ' 0,' + r +
      ' A' + (Math.abs(k) * r).toFixed(2) + ',' + r + ' 0 0 ' + (((k > 0) === w) ? 0 : 1) + ' 0,' + (-r) + ' Z';
  }

  var COND = function (c) {
    if (c === 0) return 'Despejado'; if (c === 1) return 'Mayormente despejado'; if (c === 2) return 'Parcialmente nublado'; if (c === 3) return 'Nublado';
    if (c === 45 || c === 48) return 'Niebla'; if (c >= 51 && c <= 57) return 'Llovizna'; if (c >= 61 && c <= 67) return 'Lluvia';
    if (c >= 71 && c <= 77) return 'Nieve'; if (c >= 80 && c <= 82) return 'Chubascos'; if (c >= 95) return 'Tormenta';
    return 'Cielo variable';
  };
  var isRain = function (c) { return (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95; };

  /* ── Estado ── */
  var S = { wx: null, fl: null };

  /* ── Estrellas (fijas) ── */
  var starsG = $('rwStars'), seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  for (var i = 0; i < 26; i++) el('circle', { cx: (rnd() * W).toFixed(1), cy: (rnd() * 105).toFixed(1), r: (0.5 + rnd() * 0.8).toFixed(2), fill: '#fff', opacity: (0.4 + rnd() * 0.6).toFixed(2) }, starsG);

  /* ── Nubes ── */
  var CL = [[70, 44, 1.1], [190, 30, .9], [270, 62, 1.2], [120, 80, .8], [40, 96, .9], [235, 98, 1]];
  var cloudsG = $('rwClouds'), cloudEls = CL.map(function (c, i) {
    var g = el('g', { transform: 'translate(' + c[0] + ',' + c[1] + ') scale(' + c[2] + ')' }, cloudsG);
    var inner = el('g', { 'class': 'rw-cl', style: 'animation-delay:-' + (i * 5) + 's;animation-duration:' + (26 + i * 4) + 's' }, g);
    el('ellipse', { cx: 0, cy: 0, rx: 26, ry: 8, fill: '#fff' }, inner);
    el('ellipse', { cx: -12, cy: -5, rx: 14, ry: 8, fill: '#fff' }, inner);
    el('ellipse', { cx: 10, cy: -7, rx: 16, ry: 9, fill: '#fff' }, inner);
    return g;
  });
  var rainG = $('rwRain');
  for (var r = 0; r < 16; r++) {
    var rx = 10 + r * 21 + (r % 3) * 4, ry = 70 + (r % 4) * 14;
    var l = el('line', { x1: rx, y1: ry, x2: rx - 3, y2: ry + 9, stroke: '#cfe6ff', 'stroke-width': 1, opacity: .55, 'class': 'rw-rn', style: 'animation-delay:-' + ((r % 5) * .22) + 's' }, rainG);
  }
  rainG.style.display = 'none';

  /* ── Cielo ── */
  function renderSky() {
    var t = hoursNow(), wx = S.wx || {};
    var sr = wx.sr != null ? wx.sr : 6, ss = wx.ss != null ? wx.ss : 18, h = t.h;
    var day = h >= sr && h <= ss, f = 0, g = 0, e;
    if (day) { f = (h - sr) / (ss - sr); e = Math.sin(Math.PI * f); }
    else { var nl = 24 - (ss - sr); g = (h > ss ? (h - ss) : (h + 24 - ss)) / nl; e = -Math.sin(Math.PI * g); }
    var cover = wx.cover != null ? wx.cover : 25, p = palette(e);
    var grey = mix([90, 100, 115], [40, 46, 60], e < 0 ? 1 : 0), k = (cover / 100) * (e > 0 ? 0.5 : 0.3);
    $('rwS0').setAttribute('stop-color', rgb(mix(p[0], grey, k)));
    $('rwS1').setAttribute('stop-color', rgb(mix(p[1], grey, k)));

    var nightF = Math.max(0, Math.min(1, -e * 3));   // estrellas
    $('rwStars').style.opacity = (nightF * (1 - cover / 140)).toFixed(2);

    var sun = $('rwSun'), moon = $('rwMoon');
    if (day) {
      sun.style.display = ''; moon.style.display = 'none';
      sun.setAttribute('transform', 'translate(' + (26 + (W - 52) * f).toFixed(1) + ',' + (130 - Math.sin(Math.PI * f) * 92).toFixed(1) + ')');
      sun.style.opacity = (1 - cover / 130).toFixed(2);
    } else {
      sun.style.display = 'none'; moon.style.display = '';
      moon.setAttribute('transform', 'translate(' + (26 + (W - 52) * g).toFixed(1) + ',' + (130 - Math.sin(Math.PI * g) * 92).toFixed(1) + ')');
      moon.style.opacity = (1 - cover / 120).toFixed(2);
      $('rwMoonLit').setAttribute('d', moonPath(8, moonPhase()));
    }

    var n = Math.max(1, Math.round(cover / 100 * CL.length)), cc = e > 0.1 ? [255, 255, 255] : e > -0.2 ? [255, 214, 190] : [140, 155, 185];
    cloudEls.forEach(function (c, i) {
      c.style.display = i < n ? '' : 'none';
      c.setAttribute('fill', rgb(cc));
      c.style.opacity = (0.35 + cover / 160).toFixed(2);
      Array.prototype.forEach.call(c.getElementsByTagName('ellipse'), function (x) { x.setAttribute('fill', rgb(cc)); });
    });
    rainG.style.display = (wx.code != null && isRain(wx.code)) ? '' : 'none';

    $('rwWhere').textContent = CFG.nombre + ' · ' + t.txt;
    if (wx.temp != null) {
      $('rwTemp').textContent = Math.round(wx.temp) + '°';
      $('rwCond').textContent = COND(wx.code) + (wx.wind != null ? ' · viento ' + Math.round(wx.wind) + ' km/h' : '');
    } else {
      $('rwTemp').textContent = ''; $('rwCond').textContent = day ? 'Día' : 'Noche';
    }
  }

  /* ── Aviones ── */
  var PL = 'M0-10C1-10 1.6-8 1.6-6L1.6-2L9 2.5L9 4L1.6 2L1.6 6.5L4 8.2L4 9.5L0 8.6L-4 9.5L-4 8.2L-1.6 6.5L-1.6 2L-9 4L-9 2.5L-1.6-2L-1.6-6C-1.6-8-1-10 0-10Z';
  var planesG = $('rwPlanes'), P = {};
  function place(o) { o.g.setAttribute('transform', 'translate(' + o.x.toFixed(1) + ',' + o.y.toFixed(1) + ') rotate(' + o.th + ') scale(.5)'); }
  function updatePlanes(list) {
    var seen = {};
    list.forEach(function (a) {
      seen[a.hex] = 1;
      var alt = a.alt_baro, rate = a.baro_rate != null ? a.baro_rate : (a.geom_rate || 0),
          dx = (a.lon - CFG.lon) * Math.cos(CFG.lat * RAD), x = (dx / 2.5 * 0.5 + 0.5) * W,
          y = (H - 30) - Math.min(alt * 0.3048, 12500) / 12500 * (H - 70),
          east = Math.sin((a.track || 0) * RAD) >= 0 ? 1 : -1, tilt = rate > 300 ? 20 : rate < -300 ? -20 : 0,
          col = rate < -300 ? '#9fe8ff' : rate > 300 ? '#ffd48a' : '#ffffff',
          v = reduce ? 0 : Math.max(0.6, (a.gs || 200) * 0.5144 / 1000 / 1.64 * 6) * east;   // exagerado a propósito: es decoración
      var o = P[a.hex];
      if (!o) {
        var gg = el('g', {}, planesG); el('path', { d: PL, fill: col, 'stroke': 'rgba(0,0,0,.35)', 'stroke-width': 1 }, gg);
        o = P[a.hex] = { g: gg, x: Math.max(8, Math.min(W - 8, x)) };
      }
      o.y = Math.max(14, Math.min(H - 24, y)); o.v = v; o.th = east * (90 - tilt);
      o.g.firstChild.setAttribute('fill', col); o.g.setAttribute('opacity', rate < -300 || rate > 300 ? '1' : '.7');
      place(o);
    });
    for (var k in P) if (!seen[k]) { planesG.removeChild(P[k].g); delete P[k]; }
  }
  if (!reduce) setInterval(function () {
    if (document.hidden) return;
    for (var k in P) { var o = P[k]; o.x += o.v * 0.12; if (o.x > W + 14) o.x = -14; if (o.x < -14) o.x = W + 14; place(o); }
  }, 120);

  /* ── Datos ── */
  function getJSON(url, ms) {
    var c = window.AbortController ? new AbortController() : null, tm = c && setTimeout(function () { c.abort(); }, ms || 9000);
    return fetch(url, c ? { signal: c.signal } : {}).then(function (r) { if (tm) clearTimeout(tm); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function loadWx() {
    var u = 'https://api.open-meteo.com/v1/forecast?latitude=' + CFG.lat + '&longitude=' + CFG.lon +
      '&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m&daily=sunrise,sunset&timezone=' + encodeURIComponent(CFG.tz) + '&forecast_days=1';
    getJSON(u).then(function (j) {
      var c = j.current || {}, d = j.daily || {};
      S.wx = { temp: c.temperature_2m, code: c.weather_code, cover: c.cloud_cover, wind: c.wind_speed_10m, sr: hhmm(d.sunrise && d.sunrise[0]), ss: hhmm(d.sunset && d.sunset[0]) };
      renderSky();
    }).catch(function () { /* sin clima: se queda el cielo según la hora */ });
  }
  function loadFl() {
    if (document.hidden) return;
    var qa = (Math.round(CFG.lat * 4) / 4).toFixed(2), qo = (Math.round(CFG.lon * 4) / 4).toFixed(2);   // misma cuadrícula que la app: comparten caché
    getJSON(CFG.api + '/adsb/' + qa + '/' + qo + '/' + CFG.radio).then(function (j) {
      var all = (j.ac || j.aircraft || []).filter(function (a) { return a && typeof a.lat === 'number' && typeof a.lon === 'number'; }),
          air = all.filter(function (a) { return typeof a.alt_baro === 'number'; }), dn = 0, up = 0;
      air.forEach(function (a) {
        var r = a.baro_rate != null ? a.baro_rate : (a.geom_rate || 0);
        if (a.alt_baro < 25000) { if (r < -300) dn++; else if (r > 300) up++; }
      });
      air.sort(function (a, b) {
        function d(x) { return Math.hypot(x.lat - CFG.lat, (x.lon - CFG.lon) * Math.cos(CFG.lat * RAD)); }
        return d(a) - d(b);
      });
      updatePlanes(air.slice(0, CFG.maxAviones));
      $('rwStat').innerHTML = '✈ <strong>' + all.length + '</strong> ' + (all.length === 1 ? 'vuelo' : 'vuelos') + ' en el radio' +
        (dn ? ' · ↓ <strong>' + dn + '</strong> bajando' : '') + (up ? ' · ↑ <strong>' + up + '</strong> subiendo' : '');
    }).catch(function () { /* sin vuelos: se mantiene el texto por defecto */ });
  }

  renderSky(); loadWx(); loadFl();
  setInterval(renderSky, 30000);
  setInterval(loadWx, 600000);
  setInterval(loadFl, 20000);
})();
