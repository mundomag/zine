/* Transición «duna»: tres velos de arena cruzan la pantalla entre páginas.
   arena(fn) cubre y llama a fn; arena(null) descubre al llegar. */
(function () {
  var ocupado = false, T = 1300;
  var suave = function (t) { t = Math.min(1, Math.max(0, t)); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  window.arena = function (cambiar) {
    var html = document.documentElement, llega = !cambiar;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { html.classList.remove("llega"); return cambiar && cambiar(); }
    if (ocupado) return;
    ocupado = true;
    var c = document.createElement("canvas"), x = c.getContext("2d"), W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1);
    c.width = W * d; c.height = H * d; x.scale(d, d);
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:999";
    document.body.appendChild(c);

    var amp = Math.min(90, W * 0.09), sesgo = W * 0.18;
    var velos = [
      { r: 0,    a: "#6b4c28", b: "#3a2a17", f: 0 },
      { r: 0.05, a: "#3f2e1a", b: "#1d150d", f: 2.1 },
      { r: 0.1,  a: "#17120c", b: "#0a0908", f: 4.2 }
    ];
    var granos = [];
    for (var i = 0; i < (W < 700 ? 350 : 900); i++)
      granos.push({ y: Math.random() * H, dx: (Math.random() - 0.5) * 220, l: 3 + Math.random() * 16, h: 0.5 + Math.random() * 1.1, a: 0.25 + Math.random() * 0.65, f: Math.random() * 6.3 });

    // borde de un velo: diagonal con ondulación de duna
    var borde = function (y, base, v, p) {
      return base + sesgo * (1 - y / H) + Math.sin(y / H * 5 + v.f + p * 4) * amp * 0.6 + Math.sin(y / H * 13 - v.f + p * 7) * amp * 0.18;
    };
    var margen = sesgo + amp * 2, recorrido = W + margen * 2;

    function dibujar(p) {
      x.clearRect(0, 0, W, H);
      var frentes = [];
      velos.forEach(function (v, k) {
        var entra = -margen + recorrido * suave((p - v.r) / 0.38);
        var sale = -margen + recorrido * suave((p - 0.52 - (0.1 - v.r)) / 0.38);
        if (entra <= sale) return;
        var y, g = x.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, v.a); g.addColorStop(1, v.b);
        x.beginPath();
        for (y = -10; y <= H + 10; y += 10) x.lineTo(borde(y, entra, v, p), y);
        for (y = H + 10; y >= -10; y -= 10) x.lineTo(borde(y, sale, v, p), y);
        x.closePath(); x.fillStyle = g; x.fill();
        x.strokeStyle = "rgba(232,201,106,.55)"; x.lineWidth = 1.2; x.stroke();
        frentes[k] = p < 0.5 ? entra : sale;
      });
      // polvo dorado que acompaña el borde
      x.fillStyle = "#e8c96a";
      var fuerza = Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
      granos.forEach(function (g, i) {
        var k = i % 3;
        if (frentes[k] === undefined) return;
        x.globalAlpha = g.a * fuerza;
        x.fillRect(borde(g.y, frentes[k], velos[k], p) + g.dx * 0.6 + Math.sin(g.f + p * 9) * 18, g.y + Math.sin(g.f + p * 6) * 10, g.l, g.h);
      });
      // pirámides al centro mientras la pantalla está cubierta
      var ver = Math.max(0, 1 - Math.abs(p - 0.5) / 0.16);
      if (ver) {
        x.globalAlpha = suave(ver);
        x.save(); x.translate(W / 2, H / 2);
        x.strokeStyle = "#c9a84c"; x.lineWidth = 1.5; x.lineJoin = "round";
        x.beginPath();
        x.moveTo(-54, 14); x.lineTo(-16, -30); x.lineTo(22, 14);
        x.moveTo(8, -2); x.lineTo(24, -18); x.lineTo(54, 14);
        x.moveTo(-70, 14); x.lineTo(70, 14);
        x.stroke();
        x.fillStyle = "#c9a84c"; x.font = "16px Audiowide, sans-serif"; x.textAlign = "center";
        x.fillText("G U I Z A", 0, 46);
        x.restore();
      }
      x.globalAlpha = 1;
    }

    var desde = llega ? 0.5 : 0, inicio = null;
    if (llega) dibujar(0.5);
    html.classList.remove("llega");
    requestAnimationFrame(function cuadro(ts) {
      if (inicio === null) inicio = ts;
      var p = desde + (ts - inicio) / T;
      if (!llega && p >= 0.5) { dibujar(0.5); return cambiar(); }
      dibujar(p);
      if (p < 1) return requestAnimationFrame(cuadro);
      c.remove(); ocupado = false;
    });
  };
})();
