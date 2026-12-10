/* LyM · escena del manifiesto: las tres de la mañana, el local cerrado y la web abierta.
   Canvas 2D con perspectiva hecha a mano, en el mismo trazo que el "LyM" del inicio.
   Avanza con las tres frases (set), gira apenas con el mouse o el dedo y se pausa fuera de pantalla. */
(function () {
  "use strict";

  var RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var INK = "#13285A", PAPER = "#ECE6DC", PAPER2 = "#F7F3EC", MARK = "#FF5A12", FILM = "#0C1838", WA = "#1FA855";
  var MONO = "'Geist Mono', ui-monospace, monospace", SANS = "'Geist', system-ui, sans-serif";
  // Textos en el idioma elegido (sin el módulo de idiomas, queda el español)
  function tr(k, es) { var I = window.I18N; return I ? I.t("cv." + k, es) : es; }

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(v) { v = clamp(v); return v * v * (3 - 2 * v); }
  function back(v) { v = clamp(v); var c = 1.7; return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); }
  function mix(a, b, t) { return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * t) + "," + Math.round(a[1] + (b[1] - a[1]) * t) + "," + Math.round(a[2] + (b[2] - a[2]) * t) + ")"; }

  function create(cv) {
    var ctx = null;
    try { ctx = cv && cv.getContext && cv.getContext("2d"); } catch (e) { ctx = null; }
    if (!ctx) return null;

    var w = 1, h = 1, dpr = 1, raf = 0, visible = false, last = 0, clock = 0, seen = 0, typed = 0;
    var st = { p: 0, to: 0, show: 0, fade: 1, px: 0, py: 0, tx: 0, ty: 0 };
    var cosA = 1, sinA = 0, cosB = 1, sinB = 0, ox = 0, oy = 0, S = 100, F = 11, CY = 1.0, CZ = 0.1, GA = 1;

    function resize() {
      var r = cv.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    function P(v) {
      var x = v[0], y = v[1] - CY, z = v[2] - CZ;
      var x1 = x * cosA + z * sinA, z1 = -x * sinA + z * cosA;
      var y1 = y * cosB - z1 * sinB, z2 = y * sinB + z1 * cosB;
      var k = F / (F - z2);
      return [ox + x1 * k * S, oy - y1 * k * S];
    }
    function alpha(a) { ctx.globalAlpha = Math.max(0, Math.min(1, a * GA)); }
    function poly(pts, fill, stroke, lw) {
      ctx.beginPath();
      for (var i = 0; i < pts.length; i++) { var q = P(pts[i]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.25; ctx.stroke(); }
    }
    function line(a, b, stroke, lw) {
      var p = P(a), q = P(b);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
      ctx.strokeStyle = stroke || INK; ctx.lineWidth = lw || 1; ctx.stroke();
    }
    // Un plano en el espacio: origen, eje horizontal y eje vertical
    function pt(pl, a, b) { return [pl.o[0] + pl.u[0] * a + pl.v[0] * b, pl.o[1] + pl.u[1] * a + pl.v[1] * b, pl.o[2] + pl.u[2] * a + pl.v[2] * b]; }
    function rect(pl, a0, b0, a1, b1, fill, stroke, lw) { poly([pt(pl, a0, b0), pt(pl, a1, b0), pt(pl, a1, b1), pt(pl, a0, b1)], fill, stroke, lw); }
    function seg(pl, a0, b0, a1, b1, stroke, lw) { line(pt(pl, a0, b0), pt(pl, a1, b1), stroke, lw); }
    function disc(pl, a, b, r, fill, stroke, lw) {
      var pts = [];
      for (var i = 0; i < 22; i++) { var t = i / 22 * Math.PI * 2; pts.push(pt(pl, a + Math.cos(t) * r, b + Math.sin(t) * r)); }
      poly(pts, fill, stroke, lw);
    }
    // Texto apoyado sobre el plano (sigue su perspectiva). Devuelve el ancho en unidades del plano.
    function text(pl, txt, a, b, size, color, align, weight, font) {
      var o = P(pt(pl, a, b)), x = P(pt(pl, a + 1, b)), y = P(pt(pl, a, b + 1)), k = size / 100;
      ctx.save();
      ctx.setTransform(dpr * (x[0] - o[0]) * k, dpr * (x[1] - o[1]) * k, -dpr * (y[0] - o[0]) * k, -dpr * (y[1] - o[1]) * k, dpr * o[0], dpr * o[1]);
      ctx.font = (weight || 600) + " 100px " + (font || MONO);
      ctx.textAlign = align || "center"; ctx.textBaseline = "middle"; ctx.fillStyle = color;
      ctx.fillText(txt, 0, 0);
      var tw = ctx.measureText(txt).width * k;
      ctx.restore();
      return tw;
    }
    function curve(a, b, lift, n) {
      var pts = [], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + lift, (a[2] + b[2]) / 2];
      for (var i = 0; i <= n; i++) {
        var t = i / n, m = 1 - t;
        pts.push([m * m * a[0] + 2 * m * t * c[0] + t * t * b[0], m * m * a[1] + 2 * m * t * c[1] + t * t * b[1], m * m * a[2] + 2 * m * t * c[2] + t * t * b[2]]);
      }
      return pts;
    }
    function trace(pts, upTo, stroke, lw) {
      var n = Math.max(1, Math.round((pts.length - 1) * clamp(upTo)));
      ctx.beginPath();
      for (var i = 0; i <= n; i++) { var q = P(pts[i]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
      ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke();
    }

    var STARS = [[-2.2, 1.7], [-1.6, 2.3], [-0.9, 1.95], [-0.2, 2.35], [0.5, 2.05], [1.05, 2.38], [2.35, 1.45], [-2.45, 1.15], [2.2, 2.42]];

    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) { last = 0; return; }
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
      clock += dt;
      var t = RM ? 0 : clock;
      seen = Math.min(1, seen + dt * 1.6);
      st.px += (st.tx - st.px) * 0.08; st.py += (st.ty - st.py) * 0.08;

      // Con movimiento reducido cada frase es una imagen quieta y se pasa de una a otra con un fundido
      var p;
      if (RM) {
        var q = st.to < 1 ? 0.95 : st.to < 2 ? 1.9 : 3;
        if (q !== st.show) { st.fade -= dt * 4; if (st.fade <= 0) { st.fade = 0; st.show = q; } }
        else if (st.fade < 1) st.fade = Math.min(1, st.fade + dt * 4);
        p = st.show;
      } else {
        st.p += (st.to - st.p) * 0.14;
        p = st.p;
      }
      GA = (RM ? st.fade : 1) * ease(seen);
      typed = RM ? 1 : Math.min(1, typed + dt / 2.2);

      var A = Math.max(clamp(p / 0.9), typed);          // alguien busca
      var B = clamp((p - 1) / 0.7);                      // el local está cerrado
      var C = clamp((p - 2) / 0.8);                      // la web, no
      var desk = w >= 520;

      var yaw = -0.30 + p * 0.07 + st.px * (RM ? 0.08 : 0.24) + Math.sin(t * 0.45) * 0.035;
      var pitch = 0.2 + st.py * (RM ? 0.03 : 0.09);
      cosA = Math.cos(yaw); sinA = Math.sin(yaw); cosB = Math.cos(pitch); sinB = Math.sin(pitch);
      // Abajo se reserva lugar para la lupa: lo que muestra el celular, en letra que se lee
      var fs = desk ? Math.max(13, Math.min(16, w * 0.02)) : 12, rowH = Math.round(fs * 2.4), lw2 = Math.min(w - 8, Math.round(fs * 18.6)), lh = rowH * 2;
      var hs = h - lh - 14;
      S = Math.min(w / 6.15, hs / 3.25); ox = w * 0.51; oy = hs * 0.6;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineJoin = "round"; ctx.lineCap = "round";

      /* Piso: cuadrícula tenue y cordón de la vereda */
      alpha(0.2); ctx.setLineDash([2, 5]);
      var gx, gz;
      for (gz = -1.5; gz <= 1.91; gz += 0.68) line([-2.9, 0, gz], [2.9, 0, gz]);
      for (gx = -2.7; gx <= 2.71; gx += 0.9) line([gx, 0, -1.5], [gx, 0, 1.9]);
      ctx.setLineDash([]);
      alpha(0.5); line([-2.9, 0, 0.55], [2.9, 0, 0.55], INK, 1.25);

      /* Fondo: la noche, como un telón de zafiro con luna y estrellas */
      var BK = { o: [0, 0, -1.5], u: [1, 0, 0], v: [0, 1, 0] };
      alpha(1); rect(BK, -2.7, 0, 2.7, 2.55, INK, INK, 1.5);
      disc(BK, 1.72, 1.98, 0.25, PAPER);
      disc(BK, 1.84, 2.05, 0.21, INK);
      for (var s = 0; s < STARS.length; s++) {
        var sx = STARS[s][0], sy = STARS[s][1], r = 0.045 + (s % 3) * 0.012;
        alpha(0.45 + 0.4 * Math.sin(t * 1.3 + s * 1.7));
        seg(BK, sx - r, sy, sx + r, sy, PAPER, 1.2); seg(BK, sx, sy - r, sx, sy + r, PAPER, 1.2);
      }
      alpha(0.9); text(BK, "03:00", -2.48, 2.24, 0.2, PAPER, "left", 500);

      /* El local */
      var X0 = -1.25, X1 = 1.25, H = 1.62, Z0 = -0.85;
      var FR = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0] };
      var front = mix([247, 243, 236], [221, 213, 199], ease(B));
      alpha(1);
      if (yaw > 0) poly([[X0, 0, Z0], [X0, 0, 0], [X0, H, 0], [X0, H, Z0]], "#CFC6B6", INK, 1.25);
      else poly([[X1, 0, 0], [X1, 0, Z0], [X1, H, Z0], [X1, H, 0]], "#CFC6B6", INK, 1.25);
      poly([[X0, H, 0], [X1, H, 0], [X1, H, Z0], [X0, H, Z0]], "#E4DCCF", INK, 1.25);
      rect(FR, X0, 0, X1, H, front, INK, 1.5);
      // Vidriera a oscuras y persiana que termina de bajar
      rect(FR, -0.95, 0, 0.95, 1.02, FILM, INK, 1.25);
      var shut = RM ? 1 : 0.5 + 0.5 * ease(p / 0.65), yb = 1.02 * (1 - shut);
      rect(FR, -0.95, yb, 0.95, 1.02, mix([221, 213, 199], [201, 192, 176], ease(B)), INK, 1.25);
      alpha(0.45);
      for (var sl = 1.02 - 0.085; sl > yb + 0.02; sl -= 0.085) seg(FR, -0.95, sl, 0.95, sl, INK, 1);
      alpha(1); seg(FR, -0.95, yb, 0.95, yb, INK, 2.5);
      // Toldo a rayas
      var stripes = 8, sw = 2.24 / stripes;
      for (var i = 0; i < stripes; i++) {
        var xa = -1.12 + i * sw, xb = xa + sw;
        poly([[xa, 1.25, 0], [xb, 1.25, 0], [xb, 1.06, 0.5], [xa, 1.06, 0.5]], i % 2 ? PAPER2 : "#8E9AB8", null);
      }
      poly([[-1.12, 1.25, 0], [1.12, 1.25, 0], [1.12, 1.06, 0.5], [-1.12, 1.06, 0.5]], null, INK, 1.25);
      poly([[-1.12, 1.06, 0.5], [1.12, 1.06, 0.5], [1.12, 0.97, 0.5], [-1.12, 0.97, 0.5]], PAPER2, INK, 1.25);
      // Cartel del negocio
      var SG = { o: [0, 0, 0.03], u: [1, 0, 0], v: [0, 1, 0] };
      rect(SG, -0.8, 1.33, 0.8, 1.55, PAPER2, INK, 1.25);
      text(SG, tr("shop", "TU LOCAL"), 0, 1.44, 0.125, INK, "center", 600);
      // El cartelito de "cerrado" cae y queda colgando
      if (B > 0.01) {
        var th = (1 - back(B)) * -1.15 + (RM ? 0 : Math.sin(t * 1.7) * 0.035 * ease(B));
        var TG = { o: [0, 0.9, 0.56], u: [Math.cos(th), Math.sin(th), 0], v: [-Math.sin(th), Math.cos(th), 0] };
        alpha(ease(B * 1.6));
        seg(TG, 0, 0, -0.3, -0.16, INK, 1.25); seg(TG, 0, 0, 0.3, -0.16, INK, 1.25);
        rect(TG, -0.44, -0.44, 0.44, -0.16, PAPER2, INK, 1.75);
        text(TG, tr("closed", "CERRADO"), 0, -0.3, 0.135, INK, "center", 700);
        disc(TG, 0, 0, 0.03, INK);
      }

      /* El celular: alguien busca */
      var bob = RM ? 0 : Math.sin(t * 1.1) * 0.03;
      var sl2 = Math.sin(0.2), cl2 = Math.cos(0.2);
      var pu = [0.9, 0, 0.43], pn = [-0.43, 0, 0.9], pv = [0.43 * sl2, cl2, -0.9 * sl2];
      var pc = [1.92, 1.02 + bob, 1.3], PWD = 0.62, PHT = 1.24;
      var PH = { o: [pc[0] - pu[0] * PWD / 2 - pv[0] * PHT / 2, pc[1] - pv[1] * PHT / 2, pc[2] - pu[2] * PWD / 2 - pv[2] * PHT / 2], u: pu, v: pv };

      /* Primera búsqueda: va hasta la puerta del local y no encuentra a nadie */
      var c1 = curve(pt(PH, 0.12, PHT), [0.1, 0.78, 0.6], 0.95, 26);
      alpha(ease(A) * 0.9 * (1 - 0.7 * ease(C)));
      ctx.setLineDash([3, 6]); ctx.lineDashOffset = -t * 16;
      trace(c1, 1, PAPER2, 3.5); trace(c1, 1, INK, 1.5);
      ctx.setLineDash([]); ctx.lineDashOffset = 0;

      /* La web: se levanta al lado del local y queda atendiendo */
      var lean = 0.08, WBH = 1.3, g = back(C), hh = WBH * g;
      var WB = { o: [-2.52, 0, 1.0], u: [0.97, 0, -0.24], v: [0, Math.cos(lean), -Math.sin(lean)] };
      var wn = [0.24, 0, 0.97];
      alpha(0.4 * ease(A) * (1 - ease(C)));
      ctx.setLineDash([4, 5]); seg(WB, 0, 0, 1.8, 0, INK, 1.25); ctx.setLineDash([]);
      if (C > 0.01) {
        var WBb = { o: [WB.o[0] - wn[0] * 0.07, 0, WB.o[2] - wn[2] * 0.07], u: WB.u, v: WB.v };
        alpha(1);
        rect(WBb, 0, 0, 1.8, hh, INK, INK, 1.25);
        rect(WB, 0, 0, 1.8, hh, "#FFFFFF", INK, 1.75);
        var ca = clamp((C - 0.3) / 0.5);
        if (ca > 0) {
          alpha(ca);
          rect(WB, 0, hh - 0.17 * g, 1.8, hh, MARK, INK, 1.25);
          disc(WB, 0.1, hh - 0.085 * g, 0.026, PAPER2); disc(WB, 0.19, hh - 0.085 * g, 0.026, PAPER2); disc(WB, 0.28, hh - 0.085 * g, 0.026, PAPER2);
          text(WB, "tunegocio.com.ar", 1.05, hh - 0.085 * g, 0.075, INK, "center", 600);
          rect(WB, 0.14, 0.89 * g, 1.1, 1.04 * g, PAPER2, INK, 1.25);
          disc(WB, 0.23, 0.965 * g, 0.032, WA);
          text(WB, tr("open24", "ABIERTO 24 HS"), 0.31, 0.965 * g, 0.075, INK, "left", 600);
          rect(WB, 0.14, 0.69 * g, 1.06, 0.8 * g, INK);
          alpha(ca * 0.35); rect(WB, 0.14, 0.56 * g, 0.9, 0.64 * g, INK); alpha(ca);
          rect(WB, 0.14, 0.2 * g, 0.84, 0.42 * g, MARK, INK, 1.25);
          text(WB, tr("book", "Reservar"), 0.49, 0.31 * g, 0.095, INK, "center", 600, SANS);
          rect(WB, 1.2, 0.2 * g, 1.66, 0.8 * g, PAPER, INK, 1.25);
          alpha(ca * 0.5); seg(WB, 1.2, 0.2 * g, 1.66, 0.8 * g, INK, 1); seg(WB, 1.66, 0.2 * g, 1.2, 0.8 * g, INK, 1);
          // Luz: la web está encendida
          for (var ry = 0; ry < 5; ry++) {
            var rx = 0.2 + ry * 0.35, len = 0.16 + 0.07 * Math.sin(t * 2.2 + ry * 1.3);
            alpha(ca * (0.65 + 0.35 * Math.sin(t * 2.2 + ry)));
            seg(WB, rx, hh + 0.07, rx + (ry - 2) * 0.05, hh + 0.07 + len, MARK, 2.25);
          }
        }
        /* Segunda búsqueda: llega a la web y la web responde */
        var c2 = curve(pt(PH, 0, PHT * 0.55), pt(WB, 1.8, hh * 0.62), 0.5, 26);
        alpha(clamp((C - 0.45) / 0.3));
        trace(c2, (C - 0.45) / 0.45, MARK, 2.5);
        if (C > 0.95 && !RM) {
          var k2 = (t * 0.5) % 1, d = P(c2[Math.round((1 - k2) * 26)]);
          ctx.beginPath(); ctx.arc(d[0], d[1], 4, 0, Math.PI * 2); ctx.fillStyle = MARK; ctx.fill();
        }
      }

      /* El teléfono, por delante de todo */
      var PHb = { o: [PH.o[0] - pn[0] * 0.08, PH.o[1], PH.o[2] - pn[2] * 0.08], u: pu, v: pv };
      alpha(1);
      rect(PHb, 0, 0, PWD, PHT, INK, INK, 1.25);
      rect(PH, 0, 0, PWD, PHT, FILM, INK, 1.75);
      rect(PH, 0.035, 0.05, PWD - 0.035, PHT - 0.05, PAPER2);
      rect(PH, 0.25, PHT - 0.075, 0.37, PHT - 0.055, FILM);
      // Buscador con lo que escribe
      rect(PH, 0.07, 0.95, 0.55, 1.08, "#FFFFFF", INK, 1.25);
      disc(PH, 0.115, 1.02, 0.021, null, INK, 1.25); seg(PH, 0.13, 1.004, 0.146, 0.988, INK, 1.25);
      var SEARCH = tr("search", "tu local"), shown = SEARCH.slice(0, Math.round(SEARCH.length * clamp(A)));
      var tw = shown ? text(PH, shown, 0.165, 1.014, desk ? 0.047 : 0.05, INK, "left", 500, SANS) : 0;
      if (RM || Math.sin(t * 6) > -0.2) rect(PH, 0.168 + tw, 0.985, 0.176 + tw, 1.045, MARK);
      // Resultados
      var ra = clamp((A - 0.9) / 0.1);
      alpha(ra);
      rect(PH, 0.07, 0.75, 0.55, 0.9, mix([255, 255, 255], [226, 218, 205], ease(B)), INK, 1);
      // Primero: lo que vendés no aparece. Con el local cerrado, la búsqueda no encuentra nada.
      var nb = clamp((B - 0.4) / 0.3);
      if (nb < 1) { alpha(ra * (1 - nb)); text(PH, tr("sell1", "Lo que vendés"), 0.095, 0.855, 0.043, INK, "left", 600, SANS); text(PH, tr("sell2", "no está en internet"), 0.095, 0.796, 0.04, "#47557A", "left", 500, SANS); }
      if (nb > 0) { alpha(ra * nb); text(PH, tr("notfound", "No se encontró"), 0.095, 0.826, 0.046, INK, "left", 600, SANS); seg(PH, 0.49, 0.8, 0.525, 0.85, INK, 1.5); seg(PH, 0.525, 0.8, 0.49, 0.85, INK, 1.5); }
      alpha(ra);
      if (C > 0.3) {
        alpha(ra * clamp((C - 0.3) / 0.3));
        rect(PH, 0.07, 0.56, 0.55, 0.71, MARK, INK, 1.25);
        text(PH, tr("yourweb", "Tu web"), 0.095, 0.662, 0.046, INK, "left", 600, SANS);
        text(PH, tr("opennow", "Abierta ahora"), 0.095, 0.605, 0.04, INK, "left", 500, SANS);
        if (C > 0.75) {
          alpha(ra * clamp((C - 0.75) / 0.2));
          rect(PH, 0.07, 0.38, 0.55, 0.5, INK, INK, 1);
          text(PH, tr("booked", "Turno confirmado"), 0.105, 0.44, 0.04, PAPER2, "left", 600, SANS);
          seg(PH, 0.475, 0.44, 0.493, 0.42, MARK, 2); seg(PH, 0.493, 0.42, 0.527, 0.465, MARK, 2);
        }
      } else {
        alpha(ra * 0.3);
        rect(PH, 0.07, 0.56, 0.55, 0.71, null, INK, 1); rect(PH, 0.095, 0.655, 0.36, 0.675, INK); rect(PH, 0.095, 0.6, 0.27, 0.617, INK);
      }

      /* La lupa: buscador y resultado, planos y grandes, unidos al celular por una línea */
      var lx = Math.round(w - lw2 - 4), ly = Math.round(h - lh - 4), nc = clamp((C - 0.3) / 0.3);
      var foot = P(pt(PH, PWD * 0.5, 0));
      alpha(0.55); ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(foot[0], foot[1]); ctx.lineTo(Math.max(lx + 18, Math.min(lx + lw2 - 18, foot[0])), ly); ctx.strokeStyle = INK; ctx.lineWidth = 1.25; ctx.stroke(); ctx.setLineDash([]);
      alpha(1);
      ctx.fillStyle = "rgba(19,40,90,.14)"; ctx.fillRect(lx + 4, ly + 4, lw2, lh);
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(lx, ly, lw2, rowH);
      ctx.fillStyle = nc > 0 ? mix([226, 218, 205], [255, 90, 18], nc) : mix([247, 243, 236], [226, 218, 205], ease(B)); ctx.fillRect(lx, ly + rowH, lw2, rowH);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(lx, ly, lw2, lh);
      ctx.beginPath(); ctx.moveTo(lx, ly + rowH); ctx.lineTo(lx + lw2, ly + rowH); ctx.stroke();
      var my = ly + rowH / 2, mr = fs * 0.36;
      ctx.beginPath(); ctx.arc(lx + fs * 1.05, my - 1, mr, 0, Math.PI * 2); ctx.moveTo(lx + fs * 1.05 + mr * 0.75, my - 1 + mr * 0.75); ctx.lineTo(lx + fs * 1.05 + mr * 1.7, my - 1 + mr * 1.7); ctx.stroke();
      ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = INK;
      ctx.font = "500 " + fs + "px " + SANS;
      var tx = lx + fs * 2.1;
      ctx.fillText(shown, tx, my);
      if (RM || Math.sin(t * 6) > -0.2) { ctx.fillStyle = MARK; ctx.fillRect(tx + ctx.measureText(shown).width + 2, my - fs * 0.6, 2, fs * 1.2); }
      var ry = ly + rowH * 1.5, rx = lx + fs * 0.9, ex = lx + lw2 - fs * 1.2;
      ctx.fillStyle = INK;
      if (nb < 1) { alpha(ra * (1 - nb)); ctx.fillText(tr("sellFull", "Lo que vendés no está en internet"), rx, ry); }
      if (nb > 0 && nc < 1) {
        alpha(ra * nb * (1 - nc)); ctx.font = "600 " + fs + "px " + SANS; ctx.fillText(tr("notfound", "No se encontró"), rx, ry);
        ctx.beginPath(); ctx.moveTo(ex - fs * 0.35, ry - fs * 0.35); ctx.lineTo(ex + fs * 0.35, ry + fs * 0.35); ctx.moveTo(ex + fs * 0.35, ry - fs * 0.35); ctx.lineTo(ex - fs * 0.35, ry + fs * 0.35); ctx.stroke();
      }
      if (nc > 0) {
        alpha(nc); ctx.font = "600 " + fs + "px " + SANS; ctx.fillText(tr("webOpen", "Tu web: abierta ahora"), rx, ry);
        ctx.beginPath(); ctx.moveTo(ex - fs * 0.45, ry); ctx.lineTo(ex - fs * 0.1, ry + fs * 0.35); ctx.lineTo(ex + fs * 0.5, ry - fs * 0.4); ctx.lineWidth = 2; ctx.stroke();
      }

      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf) raf = requestAnimationFrame(frame); }

    function point(e) {
      if (!visible) return;
      st.tx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2));
      st.ty = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight - 0.5) * 2));
    }

    resize();
    window.addEventListener("resize", function () { resize(); wake(); });
    window.addEventListener("pointermove", point, { passive: true });
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("lym:lang", wake);   // cambió el idioma: se vuelve a dibujar
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { resize(); wake(); } }, { threshold: 0.05 }).observe(cv);
    } else { visible = true; wake(); }

    return {
      set: function (v) { st.to = v; wake(); }   // 0–1 busca · 1–2 local cerrado · 2–3 web abierta
    };
  }

  window.Noche = { create: create };
})();
