/* LyM · dibujos animados de la página: las cuatro cifras (local siempre abierto, respuesta en menos de una hora,
   cuatro semanas que arman una web, una señal que sale de San Justo) y las seis capas de Servicios.
   Canvas 2D con perspectiva hecha a mano, en la misma línea que el "LyM" del inicio.
   Cada dibujo se repite mientras está en pantalla, se acelera con el mouse y vuelve a empezar con un toque. */
(function () {
  "use strict";

  var RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var INK = "#13285A", PAPER = "#ECE6DC", PAPER2 = "#F7F3EC", MARK = "#FF5A12", SOFT = "#AEB7CF";
  var MONO = "'Geist Mono', ui-monospace, monospace", SERIF = "'Instrument Serif', 'Times New Roman', serif";
  var NAVY = [19, 40, 90], DAY = [214, 223, 240], P2 = [247, 243, 236];

  // Textos en el idioma elegido (sin el módulo de idiomas, queda el español)
  function tr(k, es) { var I = window.I18N; return I ? I.t("cv." + k, es) : es; }

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(v) { v = clamp(v); return v * v * (3 - 2 * v); }
  function back(v) { v = clamp(v); var c = 1.7; return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); }
  function mix(a, b, t) { t = clamp(t); return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * t) + "," + Math.round(a[1] + (b[1] - a[1]) * t) + "," + Math.round(a[2] + (b[2] - a[2]) * t) + ")"; }

  function create(cv, kind) {
    var ctx = null;
    try { ctx = cv && cv.getContext && cv.getContext("2d"); } catch (e) { ctx = null; }
    if (!ctx || !SCENES[kind]) return null;

    var w = 1, h = 1, dpr = 1, S = 1, ox = 0, oy = 0, cy = 1, sy = 0, cp = 1, sp = 0, GA = 1;
    var T = 0, last = 0, raf = 0, visible = false, hover = false, boost = 0, px = 0, tpx = 0, swap = false;

    function resize() {
      var r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      dpr = Math.min(window.devicePixelRatio || 1, 2); w = r.width; h = r.height;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      return true;
    }
    // Punto del espacio a la pantalla: giro leve y vista apenas desde arriba
    function P(p) { var xr = p[0] * cy - p[2] * sy, zr = p[0] * sy + p[2] * cy; return [ox + xr * S, oy - (p[1] * cp - zr * sp) * S]; }
    function alpha(a) { ctx.globalAlpha = GA * clamp(a); }
    function poly(pts, fill, stroke, lw) {
      ctx.beginPath();
      for (var i = 0; i < pts.length; i++) { var q = P(pts[i]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.4; ctx.stroke(); }
    }
    function line(a, b, stroke, lw, dash) {
      var p = P(a), q = P(b);
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
      ctx.strokeStyle = stroke || INK; ctx.lineWidth = lw || 1.2; ctx.stroke();
      if (dash) ctx.setLineDash([]);
    }
    // Caja con espesor: costado, frente y tapa
    function box(x0, y0, z0, x1, y1, z1, front, side, top, stroke, lw) {
      poly([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], side, stroke, lw);
      poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top, stroke, lw);
      poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], front, stroke, lw);
    }
    // Rectángulo y círculo apoyados en un frente (plano z)
    function fr(z, x0, y0, x1, y1, fill, stroke, lw) { poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], fill, stroke, lw); }
    function ring(z, x, y, r, fill, stroke, lw, a0, a1, pie) {
      var pts = [], n = 40, s = a0 == null ? 0 : a0, e = a1 == null ? Math.PI * 2 : a1;
      if (pie) pts.push([x, y, z]);
      for (var i = 0; i <= n; i++) { var a = s + (e - s) * i / n; pts.push([x + Math.sin(a) * r, y + Math.cos(a) * r, z]); }
      if (a0 == null || pie) { poly(pts, fill, stroke, lw); return; }
      ctx.beginPath();
      pts.forEach(function (p, k) { var q = P(p); if (k) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.4; ctx.stroke();
    }
    // Texto apoyado en un frente: sigue su perspectiva
    function text(z, txt, x, y, size, color, align, weight, font) {
      var o = P([x, y, z]), a = P([x + 1, y, z]), b = P([x, y + 1, z]), k = size / 100;
      ctx.save();
      ctx.setTransform(dpr * (a[0] - o[0]) * k, dpr * (a[1] - o[1]) * k, -dpr * (b[0] - o[0]) * k, -dpr * (b[1] - o[1]) * k, dpr * o[0], dpr * o[1]);
      ctx.font = (weight || 600) + " 100px " + (font || MONO);
      ctx.textAlign = align || "center"; ctx.textBaseline = "middle"; ctx.fillStyle = color;
      ctx.fillText(txt, 0, 0);
      ctx.restore();
    }
    function view(wu, hu, yaw, pitch, fx, fy) {
      var a = yaw + px * 0.16;
      cy = Math.cos(a); sy = Math.sin(a); cp = Math.cos(pitch); sp = Math.sin(pitch);
      S = Math.min(w / wu, h / hu); ox = w * fx; oy = h * fy;
    }
    // Todo lo que dibuje fn queda recortado a un rectángulo del frente
    function clip(z, x0, y0, x1, y1, fn) {
      if (x1 <= x0) return;
      ctx.save(); ctx.beginPath();
      [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]].forEach(function (p, i) { var q = P(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      ctx.closePath(); ctx.clip(); fn(); ctx.restore();
    }
    var g = { P: P, alpha: alpha, poly: poly, line: line, box: box, fr: fr, ring: ring, text: text, view: view, clip: clip, ctx: ctx };

    function paint(t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      g.w = w; g.h = h; g.px = px;
      GA = t < 0 || !swap ? 1 : clamp(t / 0.3);   // al cambiar de dibujo, el nuevo entra con un fundido
      SCENES[kind](g, t);
      ctx.globalAlpha = 1;
    }
    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      boost += ((hover ? 1 : 0) - boost) * Math.min(1, dt * 5);
      px += (tpx - px) * Math.min(1, dt * 5);
      T += dt * (1 + boost * 1.5);
      paint(T);
      raf = requestAnimationFrame(frame);
    }
    function wake() { if (RM) { if (resize()) paint(-1); return; } if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

    resize();
    window.addEventListener("resize", function () { if (resize()) { if (RM) paint(-1); else wake(); } });
    // Cambió el idioma: se vuelve a dibujar con los textos nuevos
    window.addEventListener("lym:lang", function () { if (RM) { resize(); paint(-1); } else wake(); });
    if (!RM) {
      var card = cv.closest ? (cv.closest("li") || cv) : cv;
      card.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hover = true; });
      card.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse") return; var r = card.getBoundingClientRect(); tpx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2)); });
      card.addEventListener("pointerleave", function () { hover = false; tpx = 0; });
      // Con un toque (o un clic) el dibujo vuelve a empezar
      card.addEventListener("click", function () { T = 0; wake(); });
      document.addEventListener("visibilitychange", wake);
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { resize(); wake(); } }, { threshold: 0.05 }).observe(cv);
    } else { visible = true; wake(); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (RM) wake(); });
    return {
      // Cambia de dibujo (las capas de Servicios) y lo arranca de nuevo
      show: function (k) { if (k === kind || !SCENES[k]) return; kind = k; swap = true; T = 0; wake(); }
    };
  }

  // Una página con espesor y su barra de arriba
  function page(g, x0, y0, x1, y1) {
    g.box(x0, y0, -0.1, x1, y1, 0, "#FFFFFF", "#CFC7B8", PAPER, INK, 1.5);
    g.fr(0, x0, y1 - 0.3, x1, y1, INK);
    for (var i = 0; i < 3; i++) g.ring(0, x0 + 0.18 + i * 0.16, y1 - 0.15, 0.04, i ? PAPER2 : MARK, null);
  }
  // Disco apoyado en el piso
  function disc(g, p, r, fill) {
    var pts = [];
    for (var i = 0; i < 24; i++) { var a = i / 24 * Math.PI * 2; pts.push([p[0] + Math.cos(a) * r, 0.01, p[2] + Math.sin(a) * r]); }
    g.poly(pts, fill, INK, 1.5);
  }

  var SCENES = {
    /* 24 hs: el cielo pasa del día a la noche; el cartel de "abierto" no se apaga nunca */
    abierto: function (g, t) {
      var L = 9, ph = t < 0 ? 0.76 : (t / L + 0.12) % 1;         // primera mitad día, segunda noche
      var d = clamp(0.5 + Math.sin(ph * Math.PI * 2) * 2.6), n = 1 - d;
      g.view(5.1, 3.25, 0.5, 0.2, 0.5, 0.86);
      g.alpha(1);
      // Cielo
      g.fr(-0.75, -2.25, 0.02, 2.25, 2.55, mix(NAVY, DAY, d), INK, 1.4);
      var u = ph < 0.5 ? ph / 0.5 : (ph - 0.5) / 0.5, bx = -1.85 + 3.7 * u, by = 1.25 + Math.sin(Math.PI * u) * 0.95;
      var edge = clamp(Math.min(u, 1 - u) / 0.12);
      if (ph < 0.5) {
        g.alpha(edge); g.ring(-0.75, bx, by, 0.27, MARK, INK, 1.4);
        for (var i = 0; i < 8; i++) { var a = i / 8 * Math.PI * 2 + (t < 0 ? 0 : t * 0.3); g.line([bx + Math.sin(a) * 0.36, by + Math.cos(a) * 0.36, -0.75], [bx + Math.sin(a) * 0.48, by + Math.cos(a) * 0.48, -0.75], MARK, 1.6); }
      } else {
        g.alpha(edge); g.ring(-0.75, bx, by, 0.26, PAPER, null);
        g.ring(-0.75, bx + 0.13, by + 0.07, 0.22, mix(NAVY, DAY, d), null);
      }
      [[-1.8, 2.2], [-1.2, 1.5], [-0.4, 2.3], [0.5, 1.9], [1.3, 2.25], [1.9, 1.6], [-1.95, 1.0], [1.0, 1.35]].forEach(function (s, k) {
        g.alpha(n * (0.55 + 0.45 * Math.sin((t < 0 ? 1 : t) * 2 + k * 1.7)));
        g.line([s[0] - 0.05, s[1], -0.75], [s[0] + 0.05, s[1], -0.75], PAPER, 1.2); g.line([s[0], s[1] - 0.05, -0.75], [s[0], s[1] + 0.05, -0.75], PAPER, 1.2);
      });
      g.alpha(1);
      // Vereda
      g.poly([[-2.5, 0, -0.75], [2.5, 0, -0.75], [2.5, 0, 1.25], [-2.5, 0, 1.25]], mix([226, 218, 205], P2, d), INK, 1.2);
      // Local
      var wall = mix([203, 207, 221], P2, d);
      g.box(-1.15, 0, -0.45, 1.15, 1.22, 0.45, wall, mix([170, 177, 199], [226, 218, 205], d), mix([186, 192, 211], [236, 230, 220], d), INK, 1.5);
      // Vidriera encendida de noche y puerta
      g.fr(0.45, -0.95, 0.2, 0.1, 0.78, mix([255, 205, 160], [255, 255, 255], d), INK, 1.3);
      g.line([-0.95, 0.5, 0.45], [0.1, 0.5, 0.45], INK, 1); g.line([-0.42, 0.2, 0.45], [-0.42, 0.78, 0.45], INK, 1);
      g.fr(0.45, 0.35, 0, 0.92, 0.8, mix([255, 180, 120], [236, 230, 220], d), INK, 1.3);
      g.ring(0.45, 0.82, 0.4, 0.03, INK, null);
      // Toldo a rayas
      for (var k = 0; k < 6; k++) {
        var x0 = -1.15 + k * (2.3 / 6), x1 = x0 + 2.3 / 6;
        g.poly([[x0, 1.05, 0.45], [x1, 1.05, 0.45], [x1, 0.84, 0.84], [x0, 0.84, 0.84]], k % 2 ? PAPER2 : INK, INK, 1.2);
      }
      // Cartel: siempre encendido
      g.box(-0.82, 1.22, 0.22, 0.82, 1.66, 0.4, MARK, "#C9440B", "#FF8A52", INK, 1.5);
      g.text(0.4, tr("open", "ABIERTO"), 0, 1.43, 0.25, INK, "center", 700);
      if (n > 0.02) {
        var pulse = 0.75 + 0.25 * Math.sin((t < 0 ? 0 : t) * 4);
        [[-0.98, 1.8, -1.2, 1.95], [-0.5, 1.8, -0.58, 2.02], [0, 1.82, 0, 2.06], [0.5, 1.8, 0.58, 2.02], [0.98, 1.8, 1.2, 1.95]].forEach(function (r) { g.alpha(n * pulse); g.line([r[0], r[1], 0.4], [r[2], r[3], 0.4], MARK, 2); });
      }
      g.alpha(1);
    },

    /* 30–60 min: llega tu mensaje, el reloj recorre menos de una hora y sale la respuesta */
    respuesta: function (g, t) {
      var L = 6.4, c = t < 0 ? 5.6 : t % L;
      g.view(5.3, 3.2, 0.34, 0.16, 0.5, 0.9);
      var out = t < 0 ? 1 : 1 - clamp((c - (L - 0.5)) / 0.5);       // todo se va antes de volver a empezar
      // Tu mensaje
      var a1 = ease(c / 0.6), sx = (1 - a1) * -0.9;
      g.alpha(a1 * out);
      g.box(-2.35 + sx, 1.72, 0, -0.1 + sx, 2.62, 0.22, PAPER2, "#CFC7B8", "#FFFFFF", INK, 1.5);
      g.poly([[-2.1 + sx, 1.72, 0.22], [-1.7 + sx, 1.72, 0.22], [-2.2 + sx, 1.42, 0.22]], PAPER2, INK, 1.5);
      for (var i = 0; i < 3; i++) {
        var bob = t < 0 || c > 3.9 ? 0 : Math.max(0, Math.sin(c * 6 - i * 0.9)) * 0.1;
        g.ring(0.22, -1.62 + i * 0.4 + sx, 2.17 + bob, 0.09, c > 3.9 || t < 0 ? INK : MARK, null);
      }
      // Reloj: el arco naranja es lo que tardamos
      var k = ease((c - 0.9) / 2.8), end = k * Math.PI * 2 * (42 / 60), cx = 1.45, cyy = 1.62, R = 0.98;
      g.alpha(ease((c - 0.5) / 0.5) * out);
      g.ring(0.0, cx + 0.07, cyy - 0.02, R, INK, INK, 1.5);
      g.ring(0.2, cx, cyy, R, PAPER2, INK, 1.6);
      if (end > 0.01) { g.alpha(0.9 * out); g.ring(0.2, cx, cyy, R * 0.86, "#FFB48F", null, 0, 0, end, true); g.ring(0.2, cx, cyy, R * 0.86, null, MARK, 3, 0, end); }
      g.alpha(ease((c - 0.5) / 0.5) * out);
      for (var m = 0; m < 12; m++) { var am = m / 12 * Math.PI * 2, r0 = m % 3 ? 0.9 : 0.8; g.line([cx + Math.sin(am) * R * r0, cyy + Math.cos(am) * R * r0, 0.2], [cx + Math.sin(am) * R * 0.97, cyy + Math.cos(am) * R * 0.97, 0.2], INK, m % 3 ? 1 : 1.8); }
      g.line([cx, cyy, 0.2], [cx + Math.sin(end) * R * 0.78, cyy + Math.cos(end) * R * 0.78, 0.2], INK, 2.4);
      g.line([cx, cyy, 0.2], [cx, cyy + R * 0.5, 0.2], INK, 2.4);
      g.ring(0.2, cx, cyy, 0.07, MARK, INK, 1.2);
      // Nuestra respuesta
      var a2 = back((c - 3.9) / 0.5), on = clamp((c - 3.9) / 0.25);
      if (on > 0) {
        var dy = (1 - a2) * -0.5;
        g.alpha(on * out);
        g.box(-1.75, 0.28 + dy, 0.3, 0.55, 1.2 + dy, 0.52, INK, "#0C1838", "#2E4E9A", INK, 1.5);
        g.poly([[0.3, 0.28 + dy, 0.52], [-0.1, 0.28 + dy, 0.52], [0.42, 0, 0.52]], INK, INK, 1.5);
        g.fr(0.52, -1.5, 0.82 + dy, -0.2, 0.9 + dy, PAPER2);
        g.fr(0.52, -1.5, 0.58 + dy, -0.6, 0.66 + dy, SOFT);
        g.line([-0.02, 0.7 + dy, 0.52], [0.1, 0.58 + dy, 0.52], MARK, 2.4); g.line([0.1, 0.58 + dy, 0.52], [0.36, 0.92 + dy, 0.52], MARK, 2.4);
      }
      g.alpha(1);
    },

    /* ~4 semanas: cuatro bloques, uno por semana, que arman la web terminada */
    semanas: function (g, t) {
      var L = 7.6, c = t < 0 ? 6.4 : t % L;
      g.view(5.4, 3.3, 0.46, 0.22, 0.47, 0.86);
      var out = t < 0 ? 1 : 1 - clamp((c - (L - 0.5)) / 0.5);
      var done = ease((c - 4.3) / 0.6), z = 0.3;
      g.alpha(out);
      g.poly([[-2.35, 0, -0.75], [2.3, 0, -0.75], [2.3, 0, 0.9], [-2.35, 0, 0.9]], null, SOFT, 1);
      for (var i = 0; i < 4; i++) {
        var a = ease((c - 0.3 - i * 0.95) / 0.7);
        if (a <= 0) continue;
        var x0 = -1.98 + i * 0.99, x1 = x0 + 0.95 + done * 0.04, y = (1 - a) * 1.5, fresh = a < 1 && t >= 0;
        g.alpha(a * out);
        g.box(x0, y, -z, x1, 1.9 + y, z, mix(P2, [255, 255, 255], done), "#CFC7B8", fresh ? MARK : PAPER, INK, 1.5);
        // Su parte de la web
        g.fr(z, x0, 1.62 + y, x1, 1.9 + y, INK, INK, 1.2);
        if (i === 0) { g.ring(z, x0 + 0.16, 1.76 + y, 0.045, MARK, null); g.fr(z, x0 + 0.14, 1.2 + y, x1 - 0.06, 1.34 + y, INK); g.fr(z, x0 + 0.14, 0.98 + y, x1 - 0.3, 1.12 + y, INK); g.fr(z, x0 + 0.14, 0.52 + y, x1 - 0.22, 0.78 + y, MARK, INK, 1.2); }
        if (i === 1) { g.fr(z, x0 + 0.04, 1.2 + y, x1 - 0.35, 1.34 + y, INK); g.fr(z, x0 + 0.12, 0.9 + y, x1 - 0.14, 0.96 + y, SOFT); g.fr(z, x0 + 0.12, 0.76 + y, x1 - 0.14, 0.82 + y, SOFT); g.fr(z, x0 + 0.12, 0.62 + y, x1 - 0.4, 0.68 + y, SOFT); }
        if (i === 2) { g.fr(z, x0 + 0.12, 0.55 + y, x1 - 0.1, 1.38 + y, PAPER, INK, 1.2); g.line([x0 + 0.12, 0.55 + y, z], [x1 - 0.1, 1.38 + y, z], INK, 1); g.line([x0 + 0.12, 1.38 + y, z], [x1 - 0.1, 0.55 + y, z], INK, 1); }
        if (i === 3) { for (var r = 0; r < 3; r++) { g.fr(z, x0 + 0.1, 1.14 - r * 0.3 + y, x1 - 0.12, 1.36 - r * 0.3 + y, r === 0 ? PAPER : null, INK, 1.1); g.fr(z, x0 + 0.18, 1.22 - r * 0.3 + y, x1 - 0.4, 1.28 - r * 0.3 + y, SOFT); } }
        g.text(z, tr("wk", "S") + (i + 1), (x0 + x1) / 2, 0.22 + y, 0.2, fresh ? MARK : INK, "center", 700);
      }
      // Lista: se enciende el aviso
      if (done > 0) {
        var b = back((c - 4.5) / 0.5);
        g.alpha(clamp((c - 4.5) / 0.2) * out);
        g.box(0.72, 2.12 + (1 - b) * 0.4, 0.1, 2.0, 2.52 + (1 - b) * 0.4, 0.3, MARK, "#C9440B", "#FF8A52", INK, 1.5);
        g.text(0.3, tr("live", "PUBLICADA"), 1.36, 2.32 + (1 - b) * 0.4, 0.19, INK, "center", 700);
        g.line([1.36, 1.9, 0.2], [1.36, 2.12 + (1 - b) * 0.4, 0.2], INK, 1.3);
      }
      g.alpha(1);
    },

    /* 100% online: un globo en líneas y la señal que sale de San Justo hacia todos lados */
    online: function (g, t) {
      var ctx = g.ctx, w = g.w, h = g.h, tt = t < 0 ? 0 : t;
      var R = Math.min(w * 0.3, h * 0.44), cx = w * 0.5, cyy = h * 0.52;
      var l0 = (-52 + Math.sin(tt * 0.45) * 16 + g.px * 22) * Math.PI / 180, tilt = -0.3;
      var ct = Math.cos(tilt), st = Math.sin(tilt);
      function v3(lat, lon) { var f = lat * Math.PI / 180, l = lon * Math.PI / 180 - l0; return [Math.cos(f) * Math.sin(l), Math.sin(f), Math.cos(f) * Math.cos(l)]; }
      function scr(v, k) { var y = v[1] * ct - v[2] * st, z = v[1] * st + v[2] * ct, m = (k || 1) * R; return [cx + v[0] * m, cyy - y * m, z]; }
      function path(pts, stroke, lw, front) {
        ctx.beginPath();
        var pen = false;
        pts.forEach(function (p) { if ((p[2] > 0) !== front) { pen = false; return; } if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); pen = true; });
        ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke();
      }
      g.alpha(1);
      ctx.beginPath(); ctx.arc(cx + 5, cyy + 5, R, 0, Math.PI * 2); ctx.fillStyle = "rgba(19,40,90,.14)"; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cyy, R, 0, Math.PI * 2); ctx.fillStyle = PAPER2; ctx.fill();
      var lines = [], i, j, pts;
      for (i = -150; i <= 180; i += 30) { pts = []; for (j = -90; j <= 90; j += 6) pts.push(scr(v3(j, i))); lines.push(pts); }
      for (i = -60; i <= 60; i += 30) { pts = []; for (j = -180; j <= 180; j += 6) pts.push(scr(v3(i, j))); lines.push(pts); }
      g.alpha(0.16); ctx.setLineDash([2, 4]); lines.forEach(function (p) { path(p, INK, 1, false); }); ctx.setLineDash([]);
      g.alpha(0.5); lines.forEach(function (p) { path(p, INK, 1, true); });
      g.alpha(1);
      ctx.beginPath(); ctx.arc(cx, cyy, R, 0, Math.PI * 2); ctx.strokeStyle = INK; ctx.lineWidth = 1.7; ctx.stroke();
      // La señal: de San Justo a todo el país y afuera
      var home = v3(-30.8, -60.6), hs = scr(home);
      var to = [[-54.8, -68.3], [-24.8, -65.4], [-34.6, -58.4], [-33.4, -70.6], [-23.5, -46.6], [19.4, -99.1], [40.4, -3.7], [-12, -77]];
      to.forEach(function (d, n) {
        var b = v3(d[0], d[1]), dot = home[0] * b[0] + home[1] * b[1] + home[2] * b[2], om = Math.acos(Math.max(-1, Math.min(1, dot))), so = Math.sin(om) || 1;
        var k = t < 0 ? 1 : clamp(((tt + n * 0.7) % 5.6) / 2.2), fade = t < 0 ? 1 : 1 - clamp((((tt + n * 0.7) % 5.6) - 4.6) / 1);
        var arc = [], tip = null;
        for (var s = 0; s <= 24; s++) {
          var q = s / 24; if (q > k) break;
          var a = Math.sin((1 - q) * om) / so, c = Math.sin(q * om) / so, lift = 1 + Math.sin(Math.PI * q) * Math.min(0.32, om * 0.3);
          tip = scr([home[0] * a + b[0] * c, home[1] * a + b[1] * c, home[2] * a + b[2] * c], lift); arc.push(tip);
        }
        if (arc.length < 2) return;
        g.alpha(fade * 0.95); ctx.beginPath();
        arc.forEach(function (p, m) { if (m) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
        ctx.strokeStyle = MARK; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.beginPath(); ctx.arc(tip[0], tip[1], k >= 1 ? 3.2 : 2.6, 0, Math.PI * 2); ctx.fillStyle = k >= 1 ? INK : MARK; ctx.fill();
        if (k >= 1) { ctx.beginPath(); ctx.arc(tip[0], tip[1], 5.5, 0, Math.PI * 2); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke(); }
      });
      // San Justo
      if (t >= 0) { var pr = (tt * 0.7) % 1; g.alpha((1 - pr) * 0.9); ctx.beginPath(); ctx.arc(hs[0], hs[1], 5 + pr * 16, 0, Math.PI * 2); ctx.strokeStyle = MARK; ctx.lineWidth = 1.6; ctx.stroke(); }
      g.alpha(1);
      ctx.beginPath(); ctx.arc(hs[0], hs[1], 5, 0, Math.PI * 2); ctx.fillStyle = MARK; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      var lx = hs[0] - 14, ly = hs[1] + 4;
      ctx.font = "700 " + Math.max(9.5, Math.min(11.5, R * 0.115)) + "px " + MONO; ctx.textAlign = "right"; ctx.textBaseline = "middle";
      var tw = ctx.measureText("SAN JUSTO").width;
      ctx.fillStyle = PAPER2; ctx.fillRect(lx - tw - 5, ly - 8, tw + 10, 16); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.strokeRect(lx - tw - 5, ly - 8, tw + 10, 16);
      ctx.fillStyle = INK; ctx.fillText("SAN JUSTO", lx, ly + 0.5);
    },

    /* ---------- Las seis capas de "Servicios": cada dibujo se arma cuando su capa queda activa ---------- */

    /* Desarrollo a medida: piezas hechas para tu negocio que encajan justo en la página */
    capa0: function (g, t) {
      var c = t < 0 ? 9 : t;
      g.view(5.9, 3.95, 0.36, 0.16, 0.45, 0.94);
      g.alpha(1);
      page(g, -2.1, 0.1, 2.1, 3.25);
      var slots = [[-1.85, 0.35, -0.15, 2.65, "TURNOS", MARK, "#C9440B", "#FF8A52"], [0.1, 1.65, 1.85, 2.65, "CARRITO", INK, "#0C1838", "#2E4E9A"], [0.1, 0.35, 1.85, 1.4, "FORMULARIO", PAPER2, "#CFC7B8", "#FFFFFF"]];
      g.ctx.setLineDash([4, 4]);
      slots.forEach(function (s) { g.fr(0, s[0], s[1], s[2], s[3], null, SOFT, 1.3); });
      g.ctx.setLineDash([]);
      slots.forEach(function (s, i) {
        var a = ease((c - 0.35 - i * 0.8) / 0.75);
        if (a <= 0) return;
        var z = (1 - a) * 1.9, dx = (1 - a) * (i ? 0.9 : -0.7), dy = (1 - a) * 0.35, x0 = s[0] + dx, y0 = s[1] + dy, x1 = s[2] + dx, y1 = s[3] + dy, f = z + 0.16, r, k;
        g.alpha(a * 3);
        g.box(x0, y0, z, x1, y1, f, s[5], s[6], s[7], INK, 1.5);
        if (i === 0) {
          g.text(f, tr(s[4], s[4]), x0 + 0.14, y1 - 0.24, 0.2, INK, "left", 700);
          for (r = 0; r < 3; r++) for (k = 0; k < 3; k++) {
            var cx0 = x0 + 0.14 + k * 0.48, cy0 = y0 + 0.16 + r * 0.52, pick = r === 1 && k === 1;
            g.fr(f, cx0, cy0, cx0 + 0.4, cy0 + 0.42, pick ? INK : PAPER2, INK, 1.1);
            if (pick) { g.line([cx0 + 0.1, cy0 + 0.2, f], [cx0 + 0.18, cy0 + 0.12, f], PAPER2, 2); g.line([cx0 + 0.18, cy0 + 0.12, f], [cx0 + 0.31, cy0 + 0.31, f], PAPER2, 2); }
          }
        } else if (i === 1) {
          g.text(f, tr(s[4], s[4]), x0 + 0.14, y1 - 0.22, 0.2, PAPER2, "left", 700);
          g.fr(f, x0 + 0.14, y0 + 0.36, x0 + 0.95, y0 + 0.44, PAPER2); g.fr(f, x0 + 0.14, y0 + 0.18, x0 + 0.7, y0 + 0.26, SOFT);
          g.fr(f, x1 - 0.62, y0 + 0.14, x1 - 0.12, y0 + 0.46, MARK, PAPER2, 1.1); g.text(f, "$", x1 - 0.37, y0 + 0.3, 0.22, INK, "center", 700);
        } else {
          g.text(f, tr(s[4], s[4]), x0 + 0.14, y1 - 0.2, 0.18, INK, "left", 700);
          g.fr(f, x0 + 0.14, y0 + 0.44, x1 - 0.14, y0 + 0.66, "#FFFFFF", INK, 1.1);
          g.fr(f, x0 + 0.14, y0 + 0.12, x0 + 0.84, y0 + 0.34, MARK, INK, 1.1);
        }
      });
      g.alpha(1);
    },

    /* Diseño adaptable: la misma página, acomodada al celular, la tablet y la compu */
    capa1: function (g, t) {
      var c = t < 0 ? 9 : t;
      g.view(5.9, 3.95, 0.3, 0.14, 0.5, 0.94);
      function site(z, x0, y0, x1, y1, kind) {
        var W = x1 - x0, H = y1 - y0;
        g.fr(z, x0, y0, x1, y1, "#FFFFFF");
        g.fr(z, x0, y1 - H * 0.12, x1, y1, INK);
        if (kind === 2) {
          g.fr(z, x0 + W * 0.05, y0 + H * 0.4, x0 + W * 0.48, y1 - H * 0.2, MARK, INK, 1.1);
          g.fr(z, x0 + W * 0.55, y1 - H * 0.34, x1 - W * 0.08, y1 - H * 0.27, INK); g.fr(z, x0 + W * 0.55, y1 - H * 0.47, x1 - W * 0.2, y1 - H * 0.42, SOFT); g.fr(z, x0 + W * 0.55, y1 - H * 0.57, x1 - W * 0.14, y1 - H * 0.52, SOFT);
          for (var k = 0; k < 3; k++) g.fr(z, x0 + W * (0.05 + k * 0.31), y0 + H * 0.08, x0 + W * (0.32 + k * 0.31), y0 + H * 0.3, PAPER, INK, 1);
        } else if (kind === 1) {
          g.fr(z, x0 + W * 0.08, y1 - H * 0.5, x1 - W * 0.08, y1 - H * 0.18, MARK, INK, 1.1);
          g.fr(z, x0 + W * 0.08, y1 - H * 0.6, x1 - W * 0.2, y1 - H * 0.56, INK); g.fr(z, x0 + W * 0.08, y1 - H * 0.68, x1 - W * 0.35, y1 - H * 0.65, SOFT);
          g.fr(z, x0 + W * 0.08, y0 + H * 0.07, x0 + W * 0.47, y0 + H * 0.26, PAPER, INK, 1); g.fr(z, x0 + W * 0.53, y0 + H * 0.07, x1 - W * 0.08, y0 + H * 0.26, PAPER, INK, 1);
        } else {
          g.fr(z, x0 + W * 0.1, y1 - H * 0.46, x1 - W * 0.1, y1 - H * 0.18, MARK, INK, 1.1);
          g.fr(z, x0 + W * 0.1, y1 - H * 0.56, x1 - W * 0.14, y1 - H * 0.52, INK); g.fr(z, x0 + W * 0.1, y1 - H * 0.65, x1 - W * 0.3, y1 - H * 0.62, SOFT);
          g.fr(z, x0 + W * 0.1, y0 + H * 0.24, x1 - W * 0.1, y0 + H * 0.36, PAPER, INK, 1); g.fr(z, x0 + W * 0.1, y0 + H * 0.07, x1 - W * 0.1, y0 + H * 0.19, PAPER, INK, 1);
        }
      }
      // Compu
      var a = back((c - 1.5) / 0.6), on = clamp((c - 1.5) / 0.25), dy = (1 - a) * -0.5;
      if (on > 0) {
        g.alpha(on);
        g.fr(-0.35, -1.5, 0.5 + dy, -0.6, 0.6 + dy, PAPER, INK, 1.4); g.fr(-0.35, -1.2, 0.6 + dy, -0.9, 1.15 + dy, PAPER, INK, 1.4);
        g.box(-2.5, 1.15 + dy, -0.45, 0.4, 3.3 + dy, -0.33, INK, "#0C1838", "#2E4E9A", INK, 1.5);
        site(-0.33, -2.38, 1.27 + dy, 0.28, 3.18 + dy, 2);
        g.text(-0.33, tr("compu", "COMPU"), -1.05, 0.26, 0.19, INK, "center", 700);
      }
      // Tablet
      a = back((c - 0.85) / 0.6); on = clamp((c - 0.85) / 0.25); dy = (1 - a) * -0.5;
      if (on > 0) {
        g.alpha(on);
        g.box(0.62, 0.5 + dy, 0.25, 1.72, 2.15 + dy, 0.35, INK, "#0C1838", "#2E4E9A", INK, 1.5);
        site(0.35, 0.72, 0.6 + dy, 1.62, 2.05 + dy, 1);
        g.text(0.35, tr("tablet", "TABLET"), 1.17, 0.26, 0.19, INK, "center", 700);
      }
      // Celular: se empieza por acá
      a = back((c - 0.2) / 0.6); on = clamp((c - 0.2) / 0.25); dy = (1 - a) * -0.5;
      g.alpha(on);
      g.box(1.95, 0.5 + dy, 0.75, 2.62, 1.82 + dy, 0.84, INK, "#0C1838", "#2E4E9A", INK, 1.5);
      site(0.84, 2.02, 0.58 + dy, 2.55, 1.74 + dy, 0);
      g.text(0.84, tr("celu", "CELU"), 2.28, 0.26, 0.19, MARK, "center", 700);
      g.alpha(1);
    },

    /* Diseño creativo: la misma página pasa de un borrador gris a los colores, las letras y la foto de tu marca */
    capa2: function (g, t) {
      var c = t < 0 ? 9 : t;
      g.view(5.9, 3.95, 0.34, 0.15, 0.47, 0.94);
      var x0 = -2.3, x1 = 1.45, y0 = 0.12, y1 = 3.25, xw = x0 + (x1 - x0) * ease((c - 0.35) / 2.1);
      g.alpha(1);
      g.box(x0, y0, -0.1, x1, y1, 0, "#FFFFFF", "#CFC7B8", PAPER, INK, 1.5);
      // Borrador
      g.fr(0, x0, y1 - 0.32, x1, y1, SOFT);
      g.fr(0, x0 + 0.25, 2.3, x0 + 1.75, 2.5, SOFT); g.fr(0, x0 + 0.25, 2.0, x0 + 1.3, 2.12, "#D5DAE6"); g.fr(0, x0 + 0.25, 1.78, x0 + 1.5, 1.9, "#D5DAE6");
      g.ctx.setLineDash([4, 4]);
      g.fr(0, x0 + 2.05, 1.05, x1 - 0.25, 2.6, null, SOFT, 1.3); g.line([x0 + 2.05, 1.05, 0], [x1 - 0.25, 2.6, 0], SOFT, 1); g.line([x0 + 2.05, 2.6, 0], [x1 - 0.25, 1.05, 0], SOFT, 1);
      g.fr(0, x0 + 0.25, 1.1, x0 + 1.25, 1.45, null, SOFT, 1.3);
      g.ctx.setLineDash([]);
      for (var k = 0; k < 3; k++) g.fr(0, x0 + 0.25 + k * 1.12, 0.32, x0 + 1.2 + k * 1.12, 0.82, null, "#D5DAE6", 1.2);
      // Con tu marca
      g.clip(0, x0, y0, xw, y1, function () {
        g.fr(0, x0, y0, x1, y1, PAPER2);
        g.fr(0, x0, y1 - 0.32, x1, y1, INK); g.ring(0, x0 + 0.22, y1 - 0.16, 0.07, MARK, null);
        g.text(0, tr("brand", "Tu marca"), x0 + 0.25, 2.38, 0.46, INK, "left", 400, SERIF);
        g.fr(0, x0 + 0.25, 2.0, x0 + 1.3, 2.07, "#47557A"); g.fr(0, x0 + 0.25, 1.82, x0 + 1.5, 1.89, "#47557A");
        g.fr(0, x0 + 2.05, 1.05, x1 - 0.25, 2.6, "rgb(214,223,240)", INK, 1.4);
        g.ring(0, x1 - 0.62, 2.22, 0.17, MARK, INK, 1.2);
        g.poly([[x0 + 2.05, 1.05, 0], [x0 + 2.55, 1.85, 0], [x0 + 2.85, 1.45, 0], [x0 + 3.15, 2.0, 0], [x1 - 0.25, 1.3, 0], [x1 - 0.25, 1.05, 0]], INK, INK, 1.2);
        g.fr(0, x0 + 0.25, 1.1, x0 + 1.25, 1.45, MARK, INK, 1.4); g.text(0, tr("book2", "Reservar"), x0 + 0.75, 1.275, 0.16, INK, "center", 700);
        for (var k = 0; k < 3; k++) { g.fr(0, x0 + 0.25 + k * 1.12, 0.32, x0 + 1.2 + k * 1.12, 0.82, "#FFFFFF", INK, 1.2); g.fr(0, x0 + 0.33 + k * 1.12, 0.4, x0 + 0.6 + k * 1.12, 0.74, k === 1 ? MARK : PAPER, INK, 1); g.fr(0, x0 + 0.68 + k * 1.12, 0.6, x0 + 1.1 + k * 1.12, 0.66, INK); }
      });
      // El rodillo que va pintando
      if (xw < x1 - 0.01) { g.line([xw, y0 - 0.06, 0.02], [xw, y1 + 0.12, 0.02], MARK, 3.5); g.ring(0.02, xw, y1 + 0.2, 0.1, MARK, INK, 1.3); }
      // Los colores de la marca
      [[INK, 2.55], [MARK, 1.7], [PAPER, 0.85]].forEach(function (s, i) {
        var a = back((c - 1.0 - i * 0.3) / 0.5), on = clamp((c - 1.0 - i * 0.3) / 0.2);
        if (on <= 0) return;
        g.alpha(on); g.box(1.85, s[1] - 0.3 * a, 0.3, 1.85 + 0.6 * a, s[1] + 0.3 * a, 0.42, s[0], "#0C1838", "#FFFFFF", INK, 1.5);
      });
      g.alpha(1);
    },

    /* Optimización y velocidad: tu web termina de cargar mientras otra todavía está esperando */
    capa3: function (g, t) {
      var c = t < 0 ? 9 : t;
      g.view(5.9, 3.95, 0.34, 0.15, 0.47, 0.94);
      g.alpha(1);
      // Velocímetro
      g.box(-2.45, 0.45, -0.1, -0.2, 3.1, 0, "#FFFFFF", "#CFC7B8", PAPER, INK, 1.5);
      var cx = -1.32, cyy = 1.3, R = 0.86, k = t < 0 ? 1 : back((c - 0.35) / 1.1), a0 = -Math.PI * 0.42, an = a0 + (Math.PI * 0.8) * k + (t < 0 ? 0 : Math.sin(c * 9) * 0.012 * clamp(c - 1.4));
      g.ring(0, cx, cyy, R, null, INK, 5, -Math.PI / 2, Math.PI / 2);
      g.ring(0, cx, cyy, R, null, MARK, 5, a0, Math.max(a0, Math.min(Math.PI / 2, an)));
      for (var m = 0; m <= 6; m++) { var am = -Math.PI / 2 + m / 6 * Math.PI; g.line([cx + Math.sin(am) * R * 0.74, cyy + Math.cos(am) * R * 0.74, 0], [cx + Math.sin(am) * R * 0.86, cyy + Math.cos(am) * R * 0.86, 0], INK, 1.3); }
      g.line([cx, cyy, 0.01], [cx + Math.sin(an) * R * 0.72, cyy + Math.cos(an) * R * 0.72, 0.01], INK, 3);
      g.ring(0.01, cx, cyy, 0.09, MARK, INK, 1.3);
      g.text(0, tr("fast", "RÁPIDA"), cx, 0.8, 0.22, INK, "center", 700);
      // Rayo
      var b = back((c - 1.3) / 0.45), on = clamp((c - 1.3) / 0.2);
      if (on > 0) { g.alpha(on); var by = 2.62, s = 0.9 + 0.1 * b; g.poly([[cx + 0.1 * s, by + 0.36 * s, 0.02], [cx - 0.24 * s, by - 0.04 * s, 0.02], [cx - 0.02 * s, by - 0.04 * s, 0.02], [cx - 0.12 * s, by - 0.38 * s, 0.02], [cx + 0.26 * s, by + 0.06 * s, 0.02], [cx + 0.03 * s, by + 0.06 * s, 0.02]], MARK, INK, 1.4); }
      g.alpha(1);
      // Dos cargas, una al lado de la otra
      var slow = t < 0 ? 0.34 : 0.06 + 0.3 * clamp(c / 7), fast = ease((c - 0.6) / 0.75), x0 = 0.2, x1 = 2.55;
      g.text(0, tr("other", "OTRA WEB"), x0, 2.78, 0.19, "#47557A", "left", 600);
      g.fr(0, x0, 2.22, x1, 2.55, "#FFFFFF", INK, 1.4); g.fr(0, x0, 2.22, x0 + (x1 - x0) * slow, 2.55, SOFT, INK, 1.2);
      for (var d = 0; d < 3; d++) { g.alpha(t < 0 ? 0.6 : 0.3 + 0.7 * Math.max(0, Math.sin(c * 4 - d * 0.9))); g.ring(0, x1 - 0.5 + d * 0.16, 2.78, 0.045, "#47557A", null); }
      g.alpha(1);
      g.text(0, tr("yours", "TU WEB"), x0, 1.56, 0.19, INK, "left", 700);
      g.fr(0, x0, 1.0, x1, 1.33, "#FFFFFF", INK, 1.4); g.fr(0, x0, 1.0, x0 + (x1 - x0) * fast, 1.33, MARK, INK, 1.2);
      var ok = clamp((c - 1.35) / 0.25);
      if (ok > 0) {
        g.alpha(ok); g.text(0, tr("ready", "LISTA"), x1 - 0.32, 1.56, 0.19, INK, "right", 700);
        g.line([x1 - 0.24, 1.57, 0], [x1 - 0.15, 1.48, 0], MARK, 2.6); g.line([x1 - 0.15, 1.48, 0], [x1, 1.68, 0], MARK, 2.6);
        g.text(0, tr("under1", "menos de 1 segundo"), x0, 0.66, 0.16, "#47557A", "left", 500);
      }
      g.alpha(1);
    },

    /* Mantenimiento: cambia un precio y la web queda al día, cuidada y segura */
    capa4: function (g, t) {
      var c = t < 0 ? 9 : t;
      g.view(5.9, 3.95, 0.34, 0.15, 0.47, 0.94);
      g.alpha(1);
      var x0 = -2.4, x1 = 0.95;
      page(g, x0, 0.12, x1, 3.25);
      // Precio que se actualiza
      g.text(0, tr("cut", "CORTE"), x0 + 0.25, 2.5, 0.2, INK, "left", 700);
      var strike = ease((c - 0.4) / 0.5), typed = "$9.500".slice(0, Math.round(6 * clamp((c - 1.0) / 0.8)));
      g.alpha(1 - 0.55 * strike); g.text(0, "$8.000", x1 - 1.85, 2.5, 0.2, "#47557A", "left", 600);
      g.alpha(1);
      if (strike > 0) g.line([x1 - 1.9, 2.5, 0.01], [x1 - 1.9 + 0.85 * strike, 2.5, 0.01], MARK, 2.4);
      g.fr(0, x1 - 0.92, 2.28, x1 - 0.1, 2.72, "#FFFFFF", MARK, 2);
      g.ctx.save(); g.text(0, typed, x1 - 0.51, 2.5, 0.18, MARK, "center", 700); g.ctx.restore();
      g.line([x0 + 0.25, 2.1, 0], [x1 - 0.1, 2.1, 0], SOFT, 1);
      // Horario y fotos, revisados
      [["HORARIO", "9 a 20", 1.75, 1.9], ["FOTOS", "nuevas", 1.05, 2.3]].forEach(function (r) {
        g.alpha(1);
        g.text(0, tr(r[0], r[0]), x0 + 0.25, r[2], 0.2, INK, "left", 700);
        g.text(0, tr(r[1], r[1]), x1 - 1.55, r[2], 0.19, "#47557A", "left", 500);
        var on = clamp((c - r[3]) / 0.25);
        if (on > 0) { g.alpha(on); g.ring(0, x1 - 0.32, r[2], 0.17, INK, null); g.line([x1 - 0.41, r[2], 0.01], [x1 - 0.34, r[2] - 0.08, 0.01], PAPER2, 2.2); g.line([x1 - 0.34, r[2] - 0.08, 0.01], [x1 - 0.22, r[2] + 0.08, 0.01], PAPER2, 2.2); }
        g.alpha(1);
        g.line([x0 + 0.25, r[2] - 0.38, 0], [x1 - 0.1, r[2] - 0.38, 0], SOFT, 1);
      });
      // Escudo: cuidada y al día
      var sx = 1.85, a = back((c - 2.5) / 0.5), on = clamp((c - 2.5) / 0.2), z = 0.35;
      g.alpha(clamp((c - 0.2) / 0.3));
      var rot = t < 0 ? 0.6 : c * 1.3;
      g.ring(z, sx, 1.95, 0.92, null, INK, 1.6, rot, rot + 2.5); g.ring(z, sx, 1.95, 0.92, null, INK, 1.6, rot + Math.PI, rot + Math.PI + 2.5);
      [rot + 2.5, rot + Math.PI + 2.5].forEach(function (e) { var hx = sx + Math.sin(e) * 0.92, hy = 1.95 + Math.cos(e) * 0.92; g.poly([[hx + Math.sin(e + 1.2) * 0.02, hy + Math.cos(e + 1.2) * 0.02, z], [hx + Math.sin(e - 2.2) * 0.2, hy + Math.cos(e - 2.2) * 0.2, z], [hx + Math.sin(e - 1.0) * 0.2, hy + Math.cos(e - 1.0) * 0.2, z]], INK, INK, 1.2); });
      g.poly([[sx - 0.52, 2.42, z], [sx, 2.62, z], [sx + 0.52, 2.42, z], [sx + 0.5, 1.8, z], [sx, 1.25, z], [sx - 0.5, 1.8, z]], PAPER2, INK, 1.7);
      if (on > 0) { g.alpha(on); var s = 0.7 + 0.3 * a; g.line([sx - 0.24 * s, 1.95, z], [sx - 0.06 * s, 1.95 - 0.2 * s, z], MARK, 3.4); g.line([sx - 0.06 * s, 1.95 - 0.2 * s, z], [sx + 0.28 * s, 1.95 + 0.24 * s, z], MARK, 3.4); }
      g.alpha(clamp((c - 2.7) / 0.3)); g.text(z, tr("uptodate", "AL DÍA"), sx, 0.62, 0.22, INK, "center", 700);
      g.alpha(1);
    },

    /* Consultoría digital: un camino con el primer paso marcado y alguien que te va guiando */
    capa5: function (g, t) {
      var c = t < 0 ? 9 : t;
      g.view(7.3, 4.3, 0.42, 0.56, 0.5, 0.62);
      g.alpha(1);
      g.poly([[-2.6, 0, -1.7], [2.6, 0, -1.7], [2.6, 0, 1.7], [-2.6, 0, 1.7]], PAPER2, INK, 1.5);
      for (var i = -2; i <= 2; i++) { g.alpha(0.5); g.line([i, 0, -1.7], [i, 0, 1.7], SOFT, 1); g.line([-2.6, 0, i * 0.75], [2.6, 0, i * 0.75], SOFT, 1); }
      g.alpha(1);
      function at(s) { return [-2.15 + 4.3 * s, 0, 1.15 - 2.2 * s + Math.sin(s * Math.PI * 2.1) * 0.62]; }
      var stops = [0.34, 0.68, 1], go = t < 0 ? 1 : ease((c - 0.4) / 1.8), sNow = stops[0] * go, n, p, q;
      g.ctx.setLineDash([5, 6]);
      for (n = 0; n < 40; n++) g.line(at(n / 40), at((n + 0.55) / 40), SOFT, 2);
      g.ctx.setLineDash([]);
      for (n = 0; n < 30; n++) { var s0 = sNow * n / 30, s1 = sNow * (n + 1) / 30; g.line(at(s0), at(s1), MARK, 3.4); }
      // Punto de partida
      p = at(0); disc(g, p, 0.16, INK); g.text(p[2], tr("today", "HOY"), p[0], 0.42, 0.19, INK, "center", 700);
      // Los pasos: el primero queda marcado
      stops.forEach(function (s, k) {
        p = at(s);
        var first = k === 0, up = first ? back((c - 2.1) / 0.5) : 1, on = first ? clamp((c - 2.1) / 0.2) : 1;
        g.alpha(1); disc(g, p, 0.2, first && on > 0 ? MARK : "#FFFFFF");
        if (first && on <= 0) return;
        var hgt = (first ? 1.25 : 0.85) * up, fw = first ? 1.5 : 0.5;
        g.alpha(first ? on : 0.75);
        g.line(p, [p[0], hgt, p[2]], INK, 1.8);
        g.fr(p[2], p[0], hgt - (first ? 0.46 : 0.36), p[0] + fw, hgt, first ? MARK : "#FFFFFF", INK, 1.5);
        g.text(p[2], first ? tr("step1", "1.er PASO") : String(k + 1), p[0] + fw / 2, hgt - (first ? 0.23 : 0.18), first ? 0.2 : 0.19, INK, "center", 700);
      });
      // Quien te guía
      g.alpha(1);
      p = at(sNow); q = at(sNow + 0.02);
      var ang = Math.atan2(q[0] - p[0], q[2] - p[2]), hop = t < 0 ? 0.3 : 0.3 + Math.abs(Math.sin(c * 3)) * 0.07 * (go >= 1 ? 1 : 0.4);
      function rp(dx, dz) { return [p[0] + dx * Math.cos(ang) + dz * Math.sin(ang), hop, p[2] - dx * Math.sin(ang) + dz * Math.cos(ang)]; }
      g.alpha(0.18); g.poly([[p[0] - 0.2, 0.01, p[2] - 0.2], [p[0] + 0.2, 0.01, p[2] - 0.2], [p[0] + 0.2, 0.01, p[2] + 0.2], [p[0] - 0.2, 0.01, p[2] + 0.2]], INK);
      g.alpha(1); g.poly([rp(0, 0.34), rp(0.24, -0.26), rp(0, -0.12), rp(-0.24, -0.26)], INK, INK, 1.5);
      g.alpha(1);
    }
  };

  window.Datos = { create: create };
})();
