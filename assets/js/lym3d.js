/* LyM · el "LyM" en 3D: se dibuja en alambre, se rellena con el scroll y gira con el mouse o el dedo.
   Canvas 2D con proyección en perspectiva hecha a mano. Se usa dos veces: en el inicio y en el pie. */
(function () {
  "use strict";

  // Contornos de cada letra (unidades propias, y hacia arriba)
  var L = [[0, 0], [0.62, 0], [0.62, 0.22], [0.22, 0.22], [0.22, 1], [0, 1]];
  var Y = [[0, 0.68], [0.22, 0.68], [0.349, 0.26], [0.5, 0.68], [0.72, 0.68], [0.36, -0.32], [0.14, -0.32], [0.255, 0]];
  var M = [[0, 0], [0, 1], [0.24, 1], [0.49, 0.5], [0.74, 1], [0.98, 1], [0.98, 0], [0.76, 0], [0.76, 0.6], [0.49, 0.1], [0.22, 0.6], [0.22, 0]];
  var LETTERS = [{ p: L, x: 0, accent: false }, { p: Y, x: 0.76, accent: true }, { p: M, x: 1.62, accent: false }];
  var W = 2.6, CX = W / 2, CY = 0.36, D = 0.38, F = 5.2;
  var RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Textos en el idioma elegido (sin el módulo de idiomas, queda el español)
  function tr(k, es) { var I = window.I18N; return I ? I.t("cv." + k, es) : es; }

  function create(cv, opts) {
    opts = opts || {};
    var pie = opts.mode === "pie";
    var ctx = null;
    try { ctx = cv && cv.getContext && cv.getContext("2d"); } catch (e) { ctx = null; }
    if (!ctx) return null;

    var w = 0, h = 0, dpr = 1, raf = 0, visible = true;
    // En el pie el LyM aparece ya terminado (sólido), sin pasar por el alambre
    var st = { draw: RM || pie ? 1 : 0, drawTo: RM || pie ? 1 : 0, fill: pie ? 1 : 0, p: 0, tx: 0, ty: 0, px: 0, py: 0, t0: 0, limit: 0, kick: 0 };
    var col = { ink: "#13285A", mark: "#FF5A12", paper: "#ECE6DC", side: "#2E4E9A", markSide: "#C9410A" };
    if (opts.dark) { col.ink = "#ECE6DC"; col.paper = "#0C1838"; col.side = "#B9C0D6"; }
    var cosA = 1, sinA = 0, cosB = 1, sinB = 0, ox = 0, oy = 0, S = 100;

    function resize() {
      var r = cv.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    function proj(x, y, z) {
      x -= CX; y -= CY;
      var x1 = x * cosA + z * sinA, z1 = -x * sinA + z * cosA;
      var y1 = y * cosB - z1 * sinB, z2 = y * sinB + z1 * cosB;
      var k = F / (F - z2);
      return [ox + x1 * k * S, oy - y1 * k * S, z2];
    }
    function path(pts) {
      ctx.beginPath();
      for (var i = 0; i < pts.length; i++) { if (i) ctx.lineTo(pts[i][0], pts[i][1]); else ctx.moveTo(pts[i][0], pts[i][1]); }
      ctx.closePath();
    }
    function perim(pts) {
      var s = 0;
      for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); }
      return s;
    }
    function label(txt, x, y, rot) {
      ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
      var tw = ctx.measureText(txt).width + 12;
      ctx.fillStyle = col.paper; ctx.fillRect(-tw / 2, -8, tw, 16);
      ctx.fillStyle = col.ink; ctx.fillText(txt, 0, 0.5);
      ctx.restore();
    }
    function seg(a, b) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }

    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      if (!st.t0) st.t0 = now;
      var t = (now - st.t0) / 1000;
      st.draw += (st.drawTo - st.draw) * 0.045; if (st.drawTo - st.draw < 0.002) st.draw = st.drawTo;
      // El mouse manda: sigue rápido y con mucho recorrido
      st.px += (st.tx - st.px) * 0.11; st.py += (st.ty - st.py) * 0.11;
      st.kick *= 0.92;
      var fillTo = pie ? 1 : Math.min(1, Math.max(0, (st.p - 0.08) / 0.62));
      st.fill += (fillTo - st.fill) * (RM ? 1 : pie ? 0.05 : 0.12);
      var desk = w >= 900;
      var sway = RM ? 0 : Math.sin(t * 0.55) * (desk ? 0.07 : 0.06);
      var amp = RM ? 0.35 : 1;
      var yaw, pitch;
      if (pie) {
        yaw = -0.34 + st.px * 1.05 * amp + sway + st.kick;
        pitch = 0.16 + st.py * 0.6 * amp;
      } else {
        yaw = -0.52 + st.p * 0.98 + st.px * 0.95 * amp + sway + st.kick;
        pitch = 0.2 - st.p * 0.08 + st.py * 0.52 * amp + (RM ? 0 : Math.cos(t * 0.4) * 0.025);
        // En celular se muestra casi de frente, para que se lea "LyM" de un vistazo
        if (!desk) {
          yaw = -0.17 + st.p * 0.4 + st.px * 0.3 * amp + sway + st.kick * 0.5;
          pitch = 0.07 + st.py * 0.18 * amp;
        }
      }
      yaw = Math.max(-1.3, Math.min(1.3, yaw)); pitch = Math.max(-0.5, Math.min(0.8, pitch));
      cosA = Math.cos(yaw); sinA = Math.sin(yaw); cosB = Math.cos(pitch); sinB = Math.sin(pitch);

      if (pie) {
        S = Math.min(w / 4.6, h / 2.7);
        ox = w * 0.5; oy = h * 0.44;
      } else {
        S = Math.min(w * (desk ? 0.185 : 0.255), h / (desk ? 2.5 : 1.95));
        ox = w * (desk ? 0.68 : 0.47); oy = h * (desk ? 0.36 : 0.56);
        // En celular el dibujo se acomoda en el aire que deja el titular
        if (!desk && st.limit > 0) { S = Math.min(S, st.limit / 2.35); oy = st.limit * 0.46; }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      var z = D / 2, a = Math.min(1, st.draw * 1.4);

      // Líneas guía: base y altura de las mayúsculas
      ctx.strokeStyle = col.ink; ctx.lineWidth = 1; ctx.globalAlpha = 0.2 * a;
      ctx.setLineDash([2, 6]);
      seg(proj(-3.4, 0, z), proj(W + 3.4, 0, z)); seg(proj(-3.4, 1, z), proj(W + 3.4, 1, z));
      ctx.setLineDash([]);

      // Caras de las tres letras, de atrás hacia adelante
      var faces = [];
      for (var li = 0; li < LETTERS.length; li++) {
        var Lt = LETTERS[li], n = Lt.p.length, fr = [], bk = [], i;
        for (i = 0; i < n; i++) { fr.push(proj(Lt.p[i][0] + Lt.x, Lt.p[i][1], z)); bk.push(proj(Lt.p[i][0] + Lt.x, Lt.p[i][1], -z)); }
        var zf = 0, zb = 0;
        for (i = 0; i < n; i++) { zf += fr[i][2]; zb += bk[i][2]; }
        faces.push({ pts: bk, z: zb / n - 0.001, kind: 0, acc: Lt.accent });
        for (i = 0; i < n; i++) {
          var j = (i + 1) % n;
          faces.push({ pts: [fr[i], fr[j], bk[j], bk[i]], z: (fr[i][2] + fr[j][2] + bk[j][2] + bk[i][2]) / 4, kind: 1, acc: Lt.accent });
        }
        faces.push({ pts: fr, z: zf / n + 0.001, kind: 2, acc: Lt.accent });
      }
      faces.sort(function (p, q) { return p.z - q.z; });
      var edge = [0.34, 0.62, 1];
      // Sobre fondo oscuro el contorno pasa de claro (alambre) a oscuro (pieza llena) sin salto
      var ek = Math.max(0, Math.min(1, (st.fill - 0.42) / 0.2));
      var edgeCol = "rgb(" + Math.round(236 - 224 * ek) + "," + Math.round(230 - 206 * ek) + "," + Math.round(220 - 164 * ek) + ")";
      for (var f = 0; f < faces.length; f++) {
        var fc = faces[f];
        path(fc.pts);
        if (st.fill > 0.004) {
          ctx.globalAlpha = st.fill;
          ctx.fillStyle = fc.acc ? (fc.kind === 2 ? col.mark : col.markSide) : (fc.kind === 2 ? (opts.dark ? "#FBF9F5" : "#13285A") : (opts.dark ? "#B4BCD2" : col.side));
          ctx.fill();
        }
        ctx.globalAlpha = edge[fc.kind] * a;
        ctx.strokeStyle = opts.dark ? edgeCol : col.ink;
        ctx.lineWidth = fc.kind === 2 ? 1.5 : 1;
        if (st.draw < 1) { var pm = perim(fc.pts); ctx.setLineDash([pm * st.draw, pm]); } else ctx.setLineDash([]);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Medidas: lo que promete el estudio
      var ca = Math.max(0, (st.draw - 0.55) / 0.45);
      if (ca > 0) {
        ctx.globalAlpha = ca; ctx.strokeStyle = col.ink; ctx.lineWidth = 1;
        ctx.font = "500 " + (desk ? 11 : 9.5) + "px 'Geist Mono', ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        var b0 = proj(0, -0.62, z), b1 = proj(W, -0.62, z);
        seg(b0, b1); seg(proj(0, -0.54, z), proj(0, -0.7, z)); seg(proj(W, -0.54, z), proj(W, -0.7, z));
        ctx.globalAlpha = ca * 0.35; seg(proj(0, -0.05, z), proj(0, -0.54, z)); seg(proj(W, -0.05, z), proj(W, -0.54, z)); ctx.globalAlpha = ca;
        label(tr("width", "ANCHO · A MEDIDA"), (b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2, Math.atan2(b1[1] - b0[1], b1[0] - b0[0]));
        var r0 = proj(W + 0.26, 0, z), r1 = proj(W + 0.26, 1, z);
        seg(r0, r1); seg(proj(W + 0.18, 0, z), proj(W + 0.34, 0, z)); seg(proj(W + 0.18, 1, z), proj(W + 0.34, 1, z));
        label(tr("24", "24 HS"), (r0[0] + r1[0]) / 2, (r0[1] + r1[1]) / 2, Math.atan2(r1[1] - r0[1], r1[0] - r0[0]));
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf) raf = requestAnimationFrame(frame); }

    var lastX = null;
    function point(e) {
      if (!visible) return;
      // Posición respecto de toda la ventana: se mueve aunque el mouse no esté encima
      st.tx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2));
      var r = cv.getBoundingClientRect();
      st.ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 1.6));
      if (lastX !== null && !RM) st.kick += Math.max(-0.06, Math.min(0.06, (e.clientX - lastX) * 0.0016));
      lastX = e.clientX;
      wake();
    }

    resize();
    window.addEventListener("resize", function () { resize(); wake(); });
    window.addEventListener("pointermove", point, { passive: true });
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("lym:lang", wake);   // cambió el idioma: se vuelve a dibujar
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) { if (opts.autostart) st.drawTo = 1; wake(); }
      }, { threshold: 0.08 }).observe(cv);
    }
    wake();

    return {
      start: function () { st.drawTo = 1; wake(); },   // se dibuja
      set: function (p) { st.p = p; wake(); },         // avance del scroll (rellena y gira)
      limit: function (px) { st.limit = px; wake(); }  // alto libre (px) antes del titular
    };
  }

  window.Lym3D = { create: create };
})();
