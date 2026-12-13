/* LyM Desarrollo Web: coreografía del recorrido.
   Sin GSAP (o si algo falla) cada sección queda como un bloque normal y todo el contenido se lee. */
(function () {
  "use strict";

  var html = document.documentElement;
  html.classList.add("js");
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function mq(q) { return window.matchMedia(q).matches; }
  // Textos que arma el código, en el idioma elegido (sin el módulo de idiomas, queda el español)
  var I18N = window.I18N || null;
  function T(k, es) { return I18N ? I18N.t(k, es) : es; }

  var RM = mq("(prefers-reduced-motion: reduce)");   // versión suave: los pasos avanzan igual, sin empujones
  var FINE = mq("(hover: hover) and (pointer: fine)");
  var DESK = mq("(min-width: 900px)");   // se vuelve a leer cuando cambia el tamaño de la ventana
  var gsap = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
  var FX = !!(gsap && ST);
  // Pantallas muy bajas (celular acostado): las escenas no se fijan, todo queda como bloques que se leen de corrido
  var LOW = "(max-height: 540px)";
  var PIN = FX && !mq(LOW), broken = false;
  var lenis = null, menuOpen = false, hero3d = null, noche = null, capaFig = null;
  var SCRUB = RM ? true : 0.6;

  if (FINE) html.classList.add("fine");
  if (FX) {
    gsap.registerPlugin(ST);
    if (Split) gsap.registerPlugin(Split);
    ST.config({ ignoreMobileResize: true });
    html.classList.toggle("fx", PIN);
  }
  function safe(name, fn) {
    try { fn(); } catch (e) {
      if (window.console) console.error("[LyM] " + name, e);
      // Si una escena falla se vuelve a bloques normales, para no dejar nada oculto
      broken = true; PIN = false;
      html.classList.remove("fx");
      if (ST) ST.getAll().forEach(function (t) { t.kill(true); });
    }
  }

  /* ---------- Scroll suave (sólo con mouse) y anclas ---------- */
  function goTo(el) {
    var y = el.id === "inicio" ? 0 : el.getBoundingClientRect().top + window.pageYOffset + 1;
    if (lenis) lenis.scrollTo(y, { duration: 1.2 });
    else window.scrollTo({ top: y, behavior: RM ? "auto" : "smooth" });
  }
  function initScroll() {
    if (PIN && FINE && !RM && window.Lenis) {
      lenis = new window.Lenis({ lerp: 0.1 });
      lenis.on("scroll", ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    }
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = a.getAttribute("href");
      var el = id.length > 1 ? document.getElementById(id.slice(1)) : null;
      if (!el) return;
      e.preventDefault();
      if (menuOpen) closeMenu(true);
      goTo(el);
      if (el.id !== "inicio") { el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true }); }
    });
  }

  /* ---------- Navegación: sección activa, avance y menú ---------- */
  var menuBtn, menuEl;
  function closeMenu(silent) {
    if (!menuOpen) return;
    menuOpen = false;
    menuEl.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
    $("[data-menu-label]").textContent = T("nav.12", "Menú");
    $("#contenido").inert = false;
    html.classList.remove("menu-open");
    html.style.overflow = "";
    if (lenis) lenis.start();
    if (langLater) relay();   // el idioma cambió con el menú abierto: las escenas se rearman ahora
    if (!silent) menuBtn.focus();
  }
  function initNav() {
    var nav = $("[data-nav]"), links = $$("[data-nav-link]"), secs = $$("[data-sec]"), prog = $("[data-prog]");
    var last = "", tick = false, lastY = window.pageYOffset;
    var heroEl = $(".hero"), theme = $('meta[name="theme-color"]'), dark = true;
    function update() {
      tick = false;
      var y = window.pageYOffset, mid = window.innerHeight * 0.45, cur = secs[0];
      for (var i = 0; i < secs.length; i++) if (secs[i].getBoundingClientRect().top <= mid) cur = secs[i];
      var id = cur ? cur.getAttribute("data-sec") : "";
      if (id !== last) {
        last = id;
        links.forEach(function (a) { if (a.getAttribute("data-nav-link") === id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      }
      // El color de la barra del navegador acompaña: oscuro sobre el inicio, claro en el resto
      var d = !!heroEl && heroEl.getBoundingClientRect().bottom > 60;
      if (theme && d !== dark) { dark = d; theme.setAttribute("content", d ? "#0C1838" : "#ECE6DC"); }
      var max = html.scrollHeight - window.innerHeight;
      if (prog) prog.style.transform = "scaleX(" + (max > 0 ? Math.min(1, y / max) : 0) + ")";
      // En celular la barra se corre al bajar y vuelve apenas subís: más pantalla para el contenido
      if (nav && !DESK && !menuOpen) {
        if (y > lastY + 6 && y > 300) nav.classList.add("is-away");
        else if (y < lastY - 6 || y < 300) nav.classList.remove("is-away");
      }
      lastY = y;
    }
    window.addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", update);
    update();

    menuBtn = $("[data-menu-toggle]"); menuEl = $("#menu");
    if (!menuBtn || !menuEl) return;
    menuBtn.addEventListener("click", function () {
      if (menuOpen) { closeMenu(); return; }
      menuOpen = true;
      menuEl.hidden = false;
      nav.classList.remove("is-away");
      menuBtn.setAttribute("aria-expanded", "true");
      $("[data-menu-label]").textContent = T("js.close", "Cerrar");
      $("#contenido").inert = true;
      html.classList.add("menu-open");
      html.style.overflow = "hidden";
      if (lenis) lenis.stop();
      if (FX) gsap.fromTo($$(".menu__list li", menuEl), { opacity: 0, y: RM ? 0 : 18 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.04, ease: "power3.out", overwrite: true });
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menuOpen) closeMenu(); });
  }

  /* ---------- Diálogos legales ---------- */
  function initDialogs() {
    $$("[data-dialog-open]").forEach(function (b) {
      b.addEventListener("click", function () {
        var d = document.getElementById(b.getAttribute("data-dialog-open"));
        if (d && d.showModal && !d.open) { d.returnTo = b; d.showModal(); if (lenis) lenis.stop(); }
      });
    });
    $$("dialog").forEach(function (d) {
      $$("[data-dialog-close]", d).forEach(function (c) { c.addEventListener("click", function () { d.close(); }); });
      d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
      d.addEventListener("close", function () { if (lenis) lenis.start(); if (d.returnTo && d.returnTo.focus) d.returnTo.focus(); d.returnTo = null; });
    });
  }

  /* ---------- Cursor de precisión y botones magnéticos (sólo mouse) ---------- */
  function initPointer() {
    if (!FINE) return;
    var cur = $("[data-cur]"), lab = $("[data-cur-l]");
    if (cur) {
      window.addEventListener("mousemove", function (e) {
        cur.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)";
        cur.classList.add("is-live");
        var t = e.target.closest && e.target.closest("[data-cursor], a, button");
        cur.classList.toggle("is-on", !!t);
        lab.textContent = (t && t.getAttribute("data-cursor")) || "";
      }, { passive: true });
    }
    if (!FX || RM) return;
    $$("[data-mag]").forEach(function (el) {
      el.addEventListener("mousemove", function (e) {
        var r = el.getBoundingClientRect();
        gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.22, y: (e.clientY - r.top - r.height / 2) * 0.34, duration: 0.35, ease: "power3.out" });
      });
      el.addEventListener("mouseleave", function () { gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.45)" }); });
    });
  }

  /* ---------- Contacto: una hoja acotada para dibujar, con lápiz y goma ----------
     Sólo se dibuja adentro de la hoja y con una herramienta elegida; sin herramienta, la página se desliza normal. */
  function initPad() {
    var pad = $("[data-pad]");
    if (!pad) return;
    var cv = $("[data-pad-cv]", pad), ctx = null;
    try { ctx = cv.getContext("2d"); } catch (e) { ctx = null; }
    if (!ctx) { pad.hidden = true; return; }
    var tools = $$("[data-tool]", pad), clear = $("[data-pad-clear]", pad), hint = $("[data-pad-hint]", pad), note = $("[data-pad-note]", pad);
    var tool = null, strokes = [], cur = null, down = false, dpr = 1, W = 1, H = 1, NOTE = note ? note.textContent : "";
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "#13285A"; ctx.fillStyle = "#13285A"; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
      strokes.forEach(function (s) {
        ctx.beginPath();
        if (s.length === 1) { ctx.arc(s[0][0] * W, s[0][1] * W, 1.6, 0, Math.PI * 2); ctx.fill(); return; }
        for (var i = 0; i < s.length; i++) { if (i) ctx.lineTo(s[i][0] * W, s[i][1] * W); else ctx.moveTo(s[i][0] * W, s[i][1] * W); }
        ctx.stroke();
      });
    }
    function size() {
      var r = cv.getBoundingClientRect();
      if (!r.width) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      draw();
    }
    // Los puntos se guardan en proporción al ancho: el dibujo sobrevive a un cambio de tamaño
    function pos(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / W, (e.clientY - r.top) / W]; }
    function sync() {
      if (clear) clear.disabled = !strokes.length;
      if (hint) hint.classList.toggle("is-off", strokes.length > 0);
    }
    function erase(p) {
      var R = (FINE ? 14 : 22) / W, n = strokes.length;
      strokes = strokes.filter(function (s) {
        for (var i = 0; i < s.length; i++) if (Math.hypot(s[i][0] - p[0], s[i][1] - p[1]) < R) return false;
        return true;
      });
      if (strokes.length !== n) { draw(); sync(); }
    }
    function setTool(t) {
      tool = tool === t ? null : t;   // tocar de nuevo la herramienta activa la suelta
      tools.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-tool") === tool ? "true" : "false"); });
      pad.classList.toggle("is-pen", tool === "pen");
      pad.classList.toggle("is-eraser", tool === "eraser");
      tell();
    }
    function tell() {
      if (!note) return;
      note.textContent = tool === "pen" ? (FINE ? T("js.penFine", "Lápiz listo: mantené apretado y dibujá adentro de la hoja.") : T("js.penTouch", "Lápiz listo. Para seguir bajando, deslizá fuera de la hoja o soltá el lápiz."))
        : tool === "eraser" ? T("js.eraser", "Goma lista: pasala por encima de un trazo para borrarlo.") : NOTE;
    }
    // Al cambiar el idioma la nota ya quedó traducida: se guarda y se repone el aviso de la herramienta en uso
    padLang = function () { if (note) { NOTE = note.textContent; tell(); } };
    tools.forEach(function (b) { b.addEventListener("click", function () { setTool(b.getAttribute("data-tool")); }); });
    if (clear) clear.addEventListener("click", function () { strokes = []; cur = null; draw(); sync(); });
    cv.addEventListener("pointerdown", function (e) {
      if (!tool || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault();
      down = true;
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      var p = pos(e);
      if (tool === "pen") { cur = [p]; strokes.push(cur); draw(); sync(); } else erase(p);
    });
    cv.addEventListener("pointermove", function (e) {
      if (!down) return;
      var p = pos(e);
      if (tool === "pen" && cur) { cur.push(p); draw(); } else if (tool === "eraser") erase(p);
    });
    function end() { down = false; cur = null; }
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    size();
    if ("ResizeObserver" in window) new ResizeObserver(size).observe(cv); else window.addEventListener("resize", size);
  }

  /* ---------- Preguntas ---------- */
  function initFaq() {
    var box = $("[data-faq]");
    if (!box) return;
    var qs = $$(".faq__q", box), big = $("[data-faq-a]", box), n = $("[data-faq-n]", box), m = $("[data-faq-m]", box), list = $(".faq__list", box), cur = -1;
    function show(i, instant) {
      if (i === cur) return;
      cur = i;
      qs.forEach(function (q, k) { q.setAttribute("aria-expanded", k === i ? "true" : "false"); });
      var txt = qs[i].parentNode.querySelector(".faq__a").textContent;
      if (n) n.textContent = pad(i + 1);
      if (!big) return;
      if (FX && !instant) {
        gsap.killTweensOf(big);
        gsap.to(big, { opacity: 0, y: RM ? 0 : -10, duration: 0.16, ease: "power1.in", onComplete: function () {
          big.textContent = txt;
          gsap.fromTo(big, { opacity: 0, y: RM ? 0 : 16 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" });
        } });
      } else big.textContent = txt;
    }
    qs.forEach(function (q, i) {
      q.addEventListener("click", function () { show(i); });
      q.addEventListener("focus", function () { show(i); });
      if (FINE) q.addEventListener("mouseenter", function () { show(i); });
    });
    show(0, true);
    // Al cambiar el idioma la respuesta grande se vuelve a copiar de la pregunta activa
    faqLang = function () { var i = cur < 0 ? 0 : cur; cur = -1; if (big && FX) { gsap.killTweensOf(big); gsap.set(big, { opacity: 1, y: 0 }); } show(i, true); };
    // En celular son tarjetas que se deslizan: el contador sigue a la que está en el centro
    if (list && m) {
      var t = false;
      list.addEventListener("scroll", function () {
        if (t) return; t = true;
        requestAnimationFrame(function () {
          t = false;
          var c = list.scrollLeft + list.clientWidth / 2, best = 0, bd = 1e9;
          $$("li", list).forEach(function (li, i) { var d = Math.abs(li.offsetLeft + li.offsetWidth / 2 - c); if (d < bd) { bd = d; best = i; } });
          m.textContent = pad(best + 1);
        });
      }, { passive: true });
    }
  }

  /* ---------- Reseñas: cada reseña del perfil de Google es una marca en un mapa ilustrativo ----------
     Los datos viven en resenas.js y se copian a mano desde Google. Sin enlace para reseñar, la sección no aparece.
     Los textos de las reseñas se escriben siempre como texto plano, nunca como HTML. */
  var resLang = null, resIn = null;
  function initResenas() {
    var sec = $("[data-res]"), data = window.LYM_RESENAS;
    if (!sec || !data) return;
    function link(u) { u = typeof u === "string" ? u.trim() : ""; return /^https:\/\//i.test(u) ? u : ""; }
    var go = link(data.resenar), all = link(data.perfil);
    if (!go) return;
    // Lugares del mapa (en % del recuadro). Son decorativos: no dicen dónde está nadie.
    var SLOTS = [[33, 37], [66, 27], [53, 66], [19, 64], [81, 57], [45, 17], [71, 80], [13, 29], [59, 45], [31, 81], [87, 33], [42, 52]];
    var items = [];
    (Array.isArray(data.items) ? data.items : []).forEach(function (r) {
      if (!r) return;
      var nombre = typeof r.nombre === "string" ? r.nombre.trim() : "", texto = typeof r.texto === "string" ? r.texto.trim() : "", e = Math.round(Number(r.estrellas));
      // Una reseña sin nombre, sin texto o sin puntaje válido no se muestra: nada se completa por cuenta propia
      if (!nombre || !texto || !(e >= 1 && e <= 5)) return;
      items.push({ nombre: nombre, texto: texto, e: e, fecha: /^\d{4}-(0[1-9]|1[0-2])$/.test(r.fecha || "") ? r.fecha : "" });
    });
    items = items.slice(0, SLOTS.length - 1);   // siempre queda al menos un lugar libre
    var N = items.length, cur = -1;
    var svg = $("[data-res-svg]", sec), map = $(".plano__map", sec), box = $("[data-res-pins]", sec), leadSvg = $(".plano__lead", sec), leadPath = $("[data-res-lead]", sec);
    var voz = $("[data-res-voz]", sec), live = $(".voz__live", sec), q = $("[data-res-q]", sec), by = $("[data-res-by]", sec), when = $("[data-res-when]", sec), pts = $("[data-res-pts]", sec);
    var nEl = $("[data-res-n]", sec), more = $("[data-res-more]", sec), top = $(".voz__top", sec);
    var open = false, anyCut = false, pins = [];

    function loc() { return ({ es: "es-AR", en: "en", pt: "pt-BR" })[I18N ? I18N.lang : "es"] || "es-AR"; }
    function f(n) { return Math.round(n * 10) / 10; }

    /* El dibujo del mapa: se genera acá para que las curvas tengan pulso de mano y no haya ninguna geografía real */
    function ring(cx, cy, r, s) {
      var n = 44, p = [], i, a, k, d = "";
      for (i = 0; i < n; i++) {
        a = i / n * Math.PI * 2;
        k = r * (1 + 0.13 * Math.sin(2 * a + s) + 0.08 * Math.sin(3 * a + s * 2.1) + 0.04 * Math.sin(5 * a + s * 1.7));
        p.push([cx + Math.cos(a) * k * 1.18, cy + Math.sin(a) * k]);
      }
      for (i = 0; i <= n; i++) {
        var u = p[i % n], v = p[(i + 1) % n], mx = f((u[0] + v[0]) / 2), my = f((u[1] + v[1]) / 2);
        d += i ? "Q" + f(u[0]) + " " + f(u[1]) + " " + mx + " " + my : "M" + mx + " " + my;
      }
      return d + "Z";
    }
    function draw() {
      var h = "", i, k;
      [[128, 96, 7, 0.6], [486, 372, 8, 2.3], [548, 58, 4, 4.1]].forEach(function (c) {
        for (i = 0; i < c[2]; i++) h += '<path class="pl-c' + (i % 3 === 1 ? " pl-c--i" : "") + '" pathLength="1" d="' + ring(c[0], c[1], 18 + i * 23, c[3] + i * 0.21) + '"/>';
      });
      // Una ruta y un ramal que cruzan la hoja
      h += '<path class="pl-ru" pathLength="1" d="M-20 318C96 286 176 372 300 338S506 226 640 262"/><path class="pl-ru pl-ru--in" d="M-20 318C96 286 176 372 300 338S506 226 640 262"/>';
      h += '<path class="pl-fc" d="M92 -10C150 118 252 176 300 226S388 380 418 470"/>';
      // Unas pocas manzanas, apenas torcidas
      h += '<g transform="rotate(-9 300 222)">';
      for (i = 0; i < 6; i++) { k = Math.sin(i * 2.3) * 16; h += '<path class="pl-st" pathLength="1" d="M' + f(196 + k) + " " + (150 + i * 29) + "H" + f(404 - k * 0.6) + '"/>'; }
      for (i = 0; i < 7; i++) { k = Math.cos(i * 1.7) * 14; h += '<path class="pl-st" pathLength="1" d="M' + (204 + i * 32) + " " + f(142 + k) + "V" + f(304 - k * 0.7) + '"/>'; }
      h += "</g>";
      h += '<path class="pl-zona" d="' + ring(300, 224, 148, 1.2) + '"/>';
      // Cruces de registro y un norte
      [[60, 60], [540, 60], [60, 390], [300, 60], [300, 390]].forEach(function (c) { h += '<path class="pl-x" d="M' + (c[0] - 5) + " " + c[1] + "h10M" + c[0] + " " + (c[1] - 5) + 'v10"/>'; });
      h += '<g class="pl-n"><circle cx="548" cy="398" r="15"/><path d="M548 376v44M543 404v-12l10 12v-12"/></g>';
      svg.innerHTML = h;
    }

    function stars(e) {
      pts.textContent = "";
      for (var i = 1; i <= 5; i++) { var s = document.createElement("i"); if (i <= e) s.className = "is-on"; pts.appendChild(s); }
      pts.setAttribute("aria-label", T("js.resPts", "{k} de 5").replace("{k}", e));
    }
    function month(fecha) {
      if (!fecha) return T("js.resGoogle", "Reseña en Google");
      var s = fecha;
      try { s = new Date(Date.UTC(+fecha.slice(0, 4), +fecha.slice(5, 7) - 1, 15)).toLocaleDateString(loc(), { month: "long", year: "numeric", timeZone: "UTC" }); } catch (e) {}
      return T("js.resWhen", "Reseña en Google · {fecha}").replace("{fecha}", s);
    }
    function moreLabel() { more.textContent = open ? T("js.resLess", "Mostrar menos") : T("js.resMore", "Leer completa"); more.setAttribute("aria-expanded", open ? "true" : "false"); }
    // Escribe una reseña en el panel. Las largas se achican y, si aun así no entran, se cortan con un "leer completa".
    function fill(i) {
      var r = items[i], len = r.texto.length;
      open = false;
      stars(r.e);
      q.textContent = r.texto;
      if (len > 260) q.setAttribute("data-len", "l"); else if (len > 110) q.setAttribute("data-len", "m"); else q.removeAttribute("data-len");
      by.textContent = "— " + r.nombre;
      when.textContent = month(r.fecha);
      q.classList.remove("is-clamp");
      var full = q.offsetHeight;
      q.classList.add("is-clamp");
      var cut = q.offsetHeight < full - 2;
      if (!cut) q.classList.remove("is-clamp");
      // Si alguna reseña necesita el botón, su lugar queda reservado en todas: el alto no cambia al pasar de una a otra
      more.hidden = !(cut || anyCut);
      more.style.visibility = cut ? "" : "hidden";
      moreLabel();
      return cut;
    }
    // El panel reserva el alto de la reseña más larga: pasar de una a otra no mueve el resto de la página
    function fit() {
      if (!N) return;
      var m = 0, i;
      live.style.minHeight = "";
      anyCut = false;
      for (i = 0; i < N; i++) { if (fill(i)) anyCut = true; m = Math.max(m, live.offsetHeight); }
      fill(cur < 0 ? 0 : cur);
      live.style.minHeight = m + "px";
    }
    // La línea de cota: de la marca activa al borde del mapa que da a la reseña
    function lead(animate) {
      var r = map.getBoundingClientRect(), w = r.width, h = r.height;
      if (!w || !N) return;
      leadSvg.setAttribute("viewBox", "0 0 " + f(w) + " " + f(h));
      var s = SLOTS[cur < 0 ? 0 : cur], px = s[0] / 100 * w, py = s[1] / 100 * h, d;
      if (mq("(min-width: 900px)")) {
        var a = top.getBoundingClientRect(), ty = Math.max(10, Math.min(h - 10, a.top + a.height / 2 - r.top));
        var ex = Math.min(w - 18, px + Math.abs(ty - py) * 0.7 + 16);
        d = "M" + f(px) + " " + f(py) + "L" + f(ex) + " " + f(ty) + "H" + f(w);
      } else {
        d = "M" + f(px) + " " + f(py) + "L" + f(px + (px > w / 2 ? -20 : 20)) + " " + f(Math.min(h - 12, py + 30)) + "V" + f(h);
      }
      leadPath.setAttribute("d", d);
      if (animate && !RM) { leadSvg.classList.remove("is-on"); void leadSvg.getBoundingClientRect(); }
      leadSvg.classList.add("is-on");
    }
    function show(i, instant) {
      if (i === cur) return;
      var was = open;
      cur = i;
      pins.forEach(function (b, k) { b.setAttribute("aria-pressed", k === i ? "true" : "false"); });
      nEl.textContent = pad(i + 1);
      voz.style.setProperty("--t", Math.max(6, Math.min(16, 4.5 + items[i].texto.length * 0.045)) + "s");
      lead(!instant);
      function done() { if (was && FX && !broken) ST.refresh(); }
      if (FX && !instant) {
        gsap.killTweensOf(live);
        gsap.to(live, { opacity: 0, y: RM ? 0 : -10, duration: 0.16, ease: "power1.in", onComplete: function () {
          fill(i); done();
          gsap.fromTo(live, { opacity: 0, y: RM ? 0 : 16 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" });
        } });
      } else { fill(i); done(); }
    }

    /* Pasa sola de una reseña a la otra mientras la sección está a la vista; se detiene apenas alguien elige una */
    var auto = !RM && N > 1, seen = false, hold = false, timer = 0;
    function arm() {
      clearTimeout(timer);
      voz.classList.remove("is-auto");
      if (!auto || !seen || hold || document.hidden) return;
      void voz.offsetWidth;
      voz.classList.add("is-auto");
      timer = setTimeout(function () { show((cur + 1) % N); arm(); }, parseFloat(voz.style.getPropertyValue("--t")) * 1000);
    }
    function pick(i) { auto = false; arm(); show(i); }

    function label() {
      pins.forEach(function (b, i) { b.setAttribute("aria-label", T("js.resPin", "Reseña {i} de {n}: {nombre}").replace("{i}", i + 1).replace("{n}", N).replace("{nombre}", items[i].nombre)); });
      var mine = $(".pin--tuya", box), flag = $(".pin__flag", box);
      if (mine) mine.setAttribute("aria-label", T("js.resGo", "Dejar una reseña en Google (se abre en una pestaña nueva)"));
      if (flag) flag.textContent = T("js.resFlag", "Tu reseña va acá");
      var avg = $("[data-res-avg]", sec);
      if (N && avg) {
        var sum = 0; items.forEach(function (r) { sum += r.e; });
        $("[data-res-avg-n]", sec).textContent = (sum / N).toLocaleString(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        $("[data-res-avg-t]", sec).textContent = N === 1 ? T("js.resAvg1", "sobre 5 · 1 reseña mostrada") : T("js.resAvgN", "sobre 5 · promedio de las {n} reseñas mostradas").replace("{n}", N);
      }
    }
    function build() {
      SLOTS.forEach(function (s, i) {
        var el, d = document.createElement("span"), b = document.createElement("b");
        d.className = "pin__d"; d.appendChild(b);
        if (i < N) {
          el = document.createElement("button"); el.type = "button"; el.className = "pin"; b.textContent = pad(i + 1);
          el.addEventListener("click", function () { pick(i); });
          el.addEventListener("focus", function () { pick(i); });
          if (FINE) el.addEventListener("mouseenter", function () { pick(i); });
          pins.push(el);
        } else if (i === N) {
          el = document.createElement("a"); el.className = "pin pin--libre pin--tuya" + (s[0] > 52 ? " pin--izq" : "");
          el.href = go; el.target = "_blank"; el.rel = "noopener"; b.textContent = "+";
          var flag = document.createElement("span"); flag.className = "pin__flag mono"; flag.setAttribute("aria-hidden", "true");
          el.appendChild(flag);
        } else {
          el = document.createElement("span"); el.className = "pin pin--libre"; el.setAttribute("aria-hidden", "true");
        }
        el.style.setProperty("--x", s[0] + "%"); el.style.setProperty("--y", s[1] + "%");
        el.insertBefore(d, el.firstChild);
        box.appendChild(el);
      });
    }

    $("[data-res-go]", sec).href = go;
    var allEl = $("[data-res-all]", sec);
    if (all && allEl) { allEl.href = all; allEl.hidden = false; }
    sec.hidden = false;
    sec.classList.toggle("is-llena", N > 0);
    $(N ? "[data-res-si]" : "[data-res-no]", sec).hidden = false;
    $(N ? "[data-res-voz]" : "[data-res-vacio]", sec).hidden = false;
    if (N) $("[data-res-avg]", sec).hidden = false;
    $("[data-res-t]", sec).textContent = pad(N);
    if (N < 2) { var nav = $(".voz__nav", sec), bar = $(".voz__time", sec); if (nav) nav.hidden = true; if (bar) bar.hidden = true; }
    draw(); build(); label();
    if (N) {
      fit(); show(0, true);
      $("[data-res-prev]", sec).addEventListener("click", function () { pick((cur - 1 + N) % N); });
      $("[data-res-next]", sec).addEventListener("click", function () { pick((cur + 1) % N); });
      more.addEventListener("click", function () {
        open = !open;
        q.classList.toggle("is-clamp", !open);
        moreLabel();
        auto = false; arm();
        if (FX && !broken) ST.refresh();
      });
      // Al cambiar el ancho se vuelve a medir el alto reservado y se redibuja la línea
      var lw = 0;
      if ("ResizeObserver" in window) new ResizeObserver(function () { var w = map.offsetWidth; if (w === lw) return; lw = w; fit(); lead(false); }).observe(map);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fit(); lead(false); });
      ["mouseenter", "focusin"].forEach(function (ev) { sec.addEventListener(ev, function () { hold = true; arm(); }); });
      ["mouseleave", "focusout"].forEach(function (ev) { sec.addEventListener(ev, function () { hold = false; arm(); }); });
      document.addEventListener("visibilitychange", arm);
      if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; arm(); }, { threshold: 0.3 }).observe(map);
    }
    resLang = function () { label(); if (N) { fit(); lead(false); } };
    // Al entrar: el mapa se dibuja y las marcas caen de a una
    resIn = function () {
      if (RM) return;
      var st = { trigger: map, start: "top 82%", once: true };
      gsap.fromTo($$(".pl-c, .pl-st, .pl-ru:not(.pl-ru--in)", svg), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.4, ease: "power2.inOut", stagger: 0.03, scrollTrigger: st });
      gsap.from($$(".pin", box), { scale: 0, opacity: 0, duration: 0.5, ease: "back.out(2.2)", stagger: 0.05, delay: 0.5, clearProps: "transform,opacity", scrollTrigger: st });
    };
  }

  /* ---------- Preloader ---------- */
  var preDone = false, scenesReady = false, lifted = false;
  function lift() {
    if (lifted || !preDone || !scenesReady) return;
    lifted = true;
    var el = $("#pre");
    if (el) { el.classList.add("is-done"); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 800); }
    heroIntro();
  }
  function preloader() {
    var el = $("#pre");
    if (!el || !FX || RM) { preDone = true; lift(); return; }
    var n = $("[data-pre]", el), bar = $(".pre__rule i", el), o = { v: 0 };
    gsap.to(o, { v: 100, duration: 0.85, ease: "power2.inOut", onUpdate: function () { n.textContent = Math.round(o.v); bar.style.transform = "scaleX(" + o.v / 100 + ")"; }, onComplete: function () { preDone = true; lift(); } });
    setTimeout(function () { preDone = true; scenesReady = true; lift(); }, 1500);
  }

  /* ---------- Inicio ---------- */
  var heroTl = null, heroParts = [];
  function heroSettle() { heroParts.forEach(function (s) { s.revert(); }); heroParts = []; }
  function hero() {
    var lines = $$(".hero__l:first-child, .hero__l em");
    // Terminada la entrada el título vuelve a ser texto común: así se acomoda solo si cambia el ancho
    heroTl = gsap.timeline({ paused: true, onComplete: heroSettle });
    var done = false;
    if (Split && !RM) {
      try {
        lines.forEach(function (l, i) {
          var s = new Split(l, { type: "lines,chars", mask: "lines", linesClass: "ln", charsClass: "ch" });
          heroParts.push(s);
          heroTl.from(s.chars, { yPercent: 115, duration: 0.9, ease: "power4.out", stagger: 0.028 }, 0.05 + i * 0.22);
        });
        done = true;
      } catch (e) { done = false; }
    }
    if (!done) heroTl.from(lines, { opacity: 0, duration: 0.8, stagger: 0.2 }, 0.05);
    heroTl.fromTo(".mk--under path", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" }, 0.75);
    heroTl.from("[data-rv0]", { opacity: 0, y: RM ? 0 : 18, duration: 0.8, ease: "power3.out", stagger: 0.1 }, 0.55);
  }
  function heroPin() {
    ST.create({
      trigger: ".hero", start: "top top", end: PIN ? "+=70%" : "bottom top", pin: PIN ? ".hero__pin" : false, scrub: true,
      onUpdate: function (self) {
        if (hero3d) hero3d.set(self.progress);
      }
    });
  }
  function heroIntro() {
    if (hero3d) hero3d.start();
    if (heroTl) heroTl.play();
  }

  /* ---------- Manifiesto: tres frases, de a una ---------- */
  var maniOpen = false;
  function maniLabel() { var stx = $("[data-mani-st]"); if (stx) stx.textContent = maniOpen ? T("js.webOpen", "Web abierta") : T("mani.2", "Local cerrado"); }
  function mani() {
    var ls = $$(".mani__l"), dot = $(".mani__dot"), cur = -1;
    gsap.set(ls, { opacity: 0, y: RM ? 0 : 34 });
    gsap.set(".mk--mani path", { strokeDashoffset: 1 });
    var tl = gsap.timeline({
      defaults: { ease: "power3.out" },
      scrollTrigger: {
        trigger: ".mani", start: "top top", end: "+=" + (DESK ? 190 : 170) + "%", pin: ".mani__pin", scrub: SCRUB,
        onUpdate: function () {
          var t = tl.time(), i = t < 1 ? 0 : t < 2 ? 1 : 2;
          if (noche) noche.set(t);
          if (i !== cur) {
            cur = i;
            ls.forEach(function (l, k) { l.classList.toggle("is-past", k < i); });
            if (dot) dot.classList.toggle("is-on", i === 2);
            maniOpen = i === 2; maniLabel();
          }
        }
      }
    });
    // La primera frase entra antes de que la escena quede fija: nunca hay una pantalla vacía
    gsap.to(ls[0], { opacity: 1, y: 0, duration: RM ? 0.3 : 0.9, ease: "power3.out", scrollTrigger: { trigger: ".mani", start: "top 62%", once: true } });
    tl.to({}, { duration: 0.6 }, 0.05)
      .to(ls[1], { opacity: 1, y: 0, duration: 0.6 }, 1)
      .to(ls[2], { opacity: 1, y: 0, duration: 0.6 }, 2)
      .to(".mk--mani path", { strokeDashoffset: 0, duration: 0.5, ease: "power2.inOut" }, 2.35)
      .set({}, {}, 3.2);
  }

  /* ---------- Cómo trabajamos ---------- */
  function swap(items, i) { items.forEach(function (li, k) { li.classList.toggle("is-on", k === i); }); }
  function proceso() {
    var steps = $$(".proc__steps li"), week = $("[data-week]"), ruler = $("[data-ruler]"), marks = $$(".ruler__s"), cur = -1;
    var wires = $$(".wire [pathLength]");
    gsap.set(wires, { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.set(ruler, { scaleX: 0 });
    var tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: ".proc", start: "top top", end: "+=" + (DESK ? 300 : 270) + "%", pin: ".proc__pin", scrub: SCRUB,
        onUpdate: function (self) {
          var i = Math.min(3, Math.floor(tl.time() + 0.06));
          if (i !== cur) {
            cur = i; swap(steps, i); week.textContent = i + 1;
            marks.forEach(function (m, k) { m.classList.toggle("is-on", k === i); m.classList.toggle("is-done", k < i); });
          }
          gsap.set(ruler, { scaleX: self.progress });
        }
      }
    });
    // Semana 1: notas de la charla
    $$(".note").forEach(function (n, i) { tl.fromTo(n, { opacity: 0, y: RM ? 0 : 10 }, { opacity: 1, y: 0, duration: 0.14 }, 0.06 + i * 0.15); });
    tl.fromTo(".mk--ring path", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.2 }, 0.7);
    // Semana 2: boceto
    tl.to(".notes", { opacity: 0, duration: 0.16 }, 1.0);
    tl.to(wires, { strokeDashoffset: 0, duration: 0.42, stagger: 0.045 }, 1.08);
    // Semana 3: el diseño pasa por encima del boceto
    tl.fromTo(".design", { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.82 }, 2.04);
    tl.set(".scan", { opacity: 1 }, 2.04).fromTo(".scan", { left: "0%" }, { left: "100%", duration: 0.82 }, 2.04).set(".scan", { opacity: 0 }, 2.87);
    // Semana 4: sitio publicado. Alguien reserva y llega el aviso.
    tl.fromTo("[data-url-a]", { opacity: 1 }, { opacity: 0, duration: 0.08 }, 3.02)
      .fromTo("[data-url-b]", { opacity: 0 }, { opacity: 1, duration: 0.08 }, 3.1)
      .fromTo("[data-chip]", { opacity: 0 }, { opacity: 1, duration: 0.08 }, 3.16)
      .fromTo(".ptr", { opacity: 0, left: "84%", top: "92%" }, { opacity: 1, left: "15%", top: "68%", duration: 0.26, ease: "power1.inOut" }, 3.12)
      .to("[data-dbtn]", { scale: 0.9, duration: 0.04 }, 3.38).to("[data-dbtn]", { scale: 1, duration: 0.04 }, 3.42)
      .fromTo(".noti", { opacity: 0, yPercent: RM ? 0 : -130, rotation: RM ? 0 : -3 }, { opacity: 1, yPercent: 0, rotation: 0, duration: 0.2, ease: "back.out(1.6)" }, 3.46)
      .fromTo(".noti__ok", { strokeDasharray: 12, strokeDashoffset: 12 }, { strokeDashoffset: 0, duration: 0.1 }, 3.64)
      .fromTo(".noti__bar", { scaleX: 0 }, { scaleX: 1, duration: 0.2 }, 3.64)
      .set({}, {}, 4.25);
  }

  /* ---------- Servicios: seis capas con espesor que arman un solo bloque ---------- */
  function capas() {
    var iso = $(".iso__z"), plates = $$(".plate"), list = $(".capas__list"), items = $$(".capas__list > li"), count = $("[data-capa]"), cur = -1;
    // El alto del texto es el de la capa más larga: sin aire de más entre el texto y la pieza
    function fit() { var m = 0; items.forEach(function (li) { m = Math.max(m, li.offsetHeight); }); if (m) list.style.minHeight = m + "px"; }
    list.style.minHeight = ""; fit();
    // Separación entre capas en proporción al tamaño de la pieza
    var iw = $(".iso").offsetWidth || 240, gap = iw * 0.074, tight = iw * 0.046, drop = RM ? 0 : iw * 0.8;
    plates.forEach(function (p, i) { gsap.set(p, { z: i * gap }); });
    gsap.set(iso, { rotation: -42 });
    var tl = gsap.timeline({
      defaults: { ease: "power2.out" },
      scrollTrigger: {
        trigger: ".capas", start: "top top", end: "+=" + (DESK ? 340 : 300) + "%", pin: ".capas__pin", scrub: SCRUB,
        onUpdate: function () {
          var i = Math.min(5, Math.floor(tl.time() + 0.06));
          if (i !== cur) { cur = i; swap(items, i); count.textContent = pad(i + 1); plates.forEach(function (p, k) { p.classList.toggle("is-top", k === i); }); if (capaFig) capaFig.show("capa" + i); }
        }
      }
    });
    plates.forEach(function (p, i) {
      if (i) tl.fromTo(p, { z: i * gap + drop, opacity: 0 }, { z: i * gap, opacity: 1, duration: 0.7 }, i - 0.05);
      // Cada capa nueva hace girar un poco la pieza: se ve cómo va tomando cuerpo
      tl.to(iso, { rotation: -42 + i * 2.4, duration: 0.9, ease: "power1.inOut" }, i);
    });
    // Al final las seis capas se aprietan en un bloque único
    plates.forEach(function (p, i) { tl.to(p, { z: i * tight, duration: 0.5, ease: "power3.inOut" }, 6.05); });
    tl.to(iso, { rotation: -22, duration: 0.6, ease: "power2.inOut" }, 6.05).set({}, {}, 6.9);
  }

  /* ---------- Proyectos: el celular se navega solo mientras bajás ---------- */
  function casos() {
    $$("[data-caso]").forEach(function (art) {
      var pin = $(".caso__pin", art), imgs = $$(".tel__img", art), feats = $$(".feat li", art), n = $("[data-caso-n]", art);
      var tel = $(".tel", art), compu = $(".compu", art), stage = $(".caso__stage", art), N = imgs.length, cur = -1;
      gsap.set(imgs.slice(1), { yPercent: 100 });
      var shift = 0;
      if (DESK && compu) {
        var sw = stage.offsetWidth, tw = tel.offsetWidth, cw = compu.offsetWidth;
        shift = -Math.max(0, Math.min(sw / 2 - tw / 2, (sw - tw) / 2 - Math.max(0, (sw - tw - cw - 24) / 2)));
      }
      var tl = gsap.timeline({
        defaults: { ease: "power2.inOut" },
        scrollTrigger: {
          trigger: art, start: "top top", end: "+=" + Math.round(N * (DESK ? 62 : 56) * (N > 6 ? 0.82 : 1)) + "%", pin: pin, scrub: SCRUB,
          onUpdate: function () {
            var i = Math.max(0, Math.min(N - 1, Math.floor(tl.time() + 0.42)));
            if (i !== cur) { cur = i; swap(feats, i); if (n) n.textContent = pad(i + 1); }
          }
        }
      });
      if (!RM) tl.fromTo(tel, { rotation: -2.5 }, { rotation: 2.5, duration: N, ease: "none" }, 0);
      imgs.forEach(function (im, i) {
        if (!i) return;
        if (RM) tl.fromTo(im, { yPercent: 0, opacity: 0 }, { opacity: 1, duration: 0.4, ease: "none" }, i - 0.5);
        else tl.to(im, { yPercent: 0, duration: 0.62 }, i - 0.62).to(imgs[i - 1], { yPercent: -18, duration: 0.62 }, i - 0.62);
      });
      if (compu && DESK) {
        tl.fromTo(compu, { opacity: 0, x: RM ? 0 : 90 }, { opacity: 1, x: 0, duration: 0.6, ease: "power3.out" }, N - 1.05)
          .to(tel, { x: shift, duration: 0.6, ease: "power3.out" }, N - 1.05);
      }
      tl.set({}, {}, N);
    });
  }

  /* ---------- Rubros: scroll horizontal ---------- */
  function rubros() {
    var track = $("[data-track]");
    function dist() { return Math.max(0, track.scrollWidth - window.innerWidth); }
    var tween = gsap.to(track, {
      x: function () { return -dist(); }, ease: "none",
      scrollTrigger: { trigger: ".rubros", start: "top top", end: function () { return "+=" + dist(); }, pin: ".rubros__pin", scrub: RM ? true : 0.5, invalidateOnRefresh: true }
    });
    $$(".sheet__img img").forEach(function (img) {
      gsap.fromTo(img, { clipPath: "inset(0% 100% 0% 0%)" }, {
        clipPath: "inset(0% 0% 0% 0%)", ease: "none",
        scrollTrigger: { trigger: img.parentNode, containerAnimation: tween, start: "left 96%", end: "left 58%", scrub: true }
      });
    });
  }

  /* ---------- Bloques que se revelan al entrar ---------- */
  var splits = [];
  // Titular partido en líneas que suben al entrar; terminado el movimiento vuelve a ser texto común
  function splitIn(el) {
    var rec = { el: el, s: null, tw: null, done: false };
    try {
      rec.s = new Split(el, { type: "lines", mask: "lines", linesClass: "ln" });
      rec.tw = gsap.from(rec.s.lines, { yPercent: 108, duration: 0.95, ease: "power4.out", stagger: 0.1, onComplete: function () { rec.done = true; rec.s.revert(); }, scrollTrigger: { trigger: el, start: "top 88%", once: true } });
      splits.push(rec);
      return true;
    } catch (e) { return false; }
  }
  function reveals() {
    $$("[data-rv]").forEach(function (el) {
      gsap.from(el, { opacity: 0, y: RM ? 0 : 26, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } });
    });
    $$("[data-split]").forEach(function (el) {
      var ok = false;
      if (Split && !RM) ok = splitIn(el);
      if (!ok) gsap.from(el, { opacity: 0, duration: 0.8, scrollTrigger: { trigger: el, start: "top 88%", once: true } });
    });
    // Cifras reales, contadas al entrar; el ícono de cada una se dibuja
    if (!RM) $$("[data-count]").forEach(function (b) {
      var to = parseInt(b.getAttribute("data-count"), 10), o = { v: 0 };
      gsap.to(o, { v: to, duration: 1.1, ease: "power2.out", onUpdate: function () { b.textContent = Math.round(o.v); }, scrollTrigger: { trigger: b, start: "top 92%", once: true } });
    });
    if (!RM) $$(".dato__ico [pathLength]").forEach(function (p) {
      gsap.fromTo(p, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.1, ease: "power2.inOut", scrollTrigger: { trigger: p, start: "top 90%", once: true } });
    });
    if (resIn) resIn();
    // Más proyectos: la captura se descubre
    $$(".web__img img").forEach(function (img) {
      gsap.fromTo(img, { clipPath: RM ? "inset(0% 0% 0% 0%)" : "inset(0% 0% 100% 0%)", opacity: RM ? 0 : 1 }, { clipPath: "inset(0% 0% 0% 0%)", opacity: 1, duration: 1, ease: "power3.inOut", scrollTrigger: { trigger: img, start: "top 88%", once: true } });
    });
  }

  /* ---------- Arranque ---------- */
  /* Las escenas que dependen del tamaño de pantalla viven en un contexto aparte:
     al girar el celular o cambiar el tamaño de la ventana se desarman y se vuelven a armar, sin recargar. */
  var pins = null;
  function clean() {
    // Cada lista vuelve a su primer paso; la escena, al armarse, marca el que corresponde
    $$(".proc__steps, .capas__list, .feat").forEach(function (l) { $$(":scope > li", l).forEach(function (e, i) { e.classList.toggle("is-on", !i); }); });
    $$(".plate").forEach(function (e) { e.classList.remove("is-top"); });
    $$(".mani__l").forEach(function (e) { e.classList.remove("is-past"); });
    var list = $(".capas__list"); if (list) list.style.minHeight = "";
  }
  function build() {
    DESK = mq("(min-width: 900px)");
    PIN = FX && !broken && !mq(LOW);
    html.classList.toggle("fx", PIN);
    clean();
    pins = gsap.context(function () {
      safe("inicio", heroPin);
      if (PIN) { safe("mani", mani); safe("proceso", proceso); safe("capas", capas); safe("casos", casos); safe("rubros", rubros); }
    });
    if (!PIN) {
      // Sin escenas fijas: el dibujo del manifiesto queda completo y su estado, en "web abierta"
      if (noche) noche.set(3);
      var dot = $(".mani__dot");
      if (dot) dot.classList.add("is-on");
      maniOpen = true; maniLabel();
    }
  }
  // En qué bloque estás y cuánto avanzaste, para volver al mismo lugar después de rearmar
  function mark() {
    var at = null, frac = 0;
    $$("main > section, main > div, [data-caso]").forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top <= 1 && r.height > 0) { at = el; frac = Math.min(1, -r.top / r.height); } });
    return at ? { el: at, frac: frac } : null;
  }
  function back(m) {
    if (!m) return;
    var r = m.el.getBoundingClientRect(), y = Math.max(0, Math.round(r.top + window.pageYOffset + m.frac * r.height));
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
    ST.update();
  }
  function rebuild(m) {
    if (!FX || broken || !pins) return;
    pins.revert();
    build();
    ST.refresh();
    back(m);
  }
  /* ---------- Cambio de idioma: sin recargar y sin perder el lugar ---------- */
  var padLang = null, faqLang = null, heroFit = null, langM = null, langLater = false, again = [];
  // Antes de cambiar los textos: los titulares partidos por las animaciones vuelven a ser texto común
  function langBefore() {
    langM = mark();
    if (heroTl) heroTl.progress(1);
    heroSettle();
    again = [];
    splits.forEach(function (r) {
      if (r.done) return;
      if (r.tw) { if (r.tw.scrollTrigger) r.tw.scrollTrigger.kill(); r.tw.kill(); }
      if (r.s) r.s.revert();
      again.push(r.el);
    });
    splits = [];
  }
  // Las escenas se rearman con los textos nuevos (cambian los altos) y se vuelve al mismo lugar
  function relay() {
    langLater = false;
    rebuild(langM);
    // Las escenas con arrastre suave llegan de un salto a su lugar y vuelven a marcar el paso que corresponde
    if (FX && !broken) ST.getAll().forEach(function (t) {
      if (!t.pin || !t.vars || !t.vars.onUpdate) return;
      var tw = t.getTween && t.getTween();
      if (tw) tw.progress(1);
      t.vars.onUpdate(t);
    });
    maniLabel();
    if (heroFit) heroFit();
  }
  function langAfter() {
    var lab = $("[data-menu-label]");
    if (lab && menuOpen) lab.textContent = T("js.close", "Cerrar");
    maniLabel();
    if (padLang) padLang();
    if (faqLang) faqLang();
    if (resLang) resLang();
    again.forEach(function (el) { splitIn(el); });
    again = [];
    if (menuOpen) langLater = true; else relay();
  }
  function watch() {
    var w = window.innerWidth, low = mq(LOW), t = 0, m = null;
    function check() {
      t = 0;
      var nw = window.innerWidth, nl = mq(LOW), here = m;
      m = null;
      // Un cambio sólo de alto (la barra del navegador en el celular) no rearma nada
      if (nw === w && nl === low) return;
      w = nw; low = nl;
      rebuild(here);
      // ScrollTrigger también reacomoda por su cuenta al cambiar el tamaño: se vuelve a ubicar después
      setTimeout(function () { back(here); }, 320);
    }
    function on(ms) { if (!t) m = mark(); clearTimeout(t); t = setTimeout(check, ms); }
    window.addEventListener("resize", function () { on(220); });
    window.addEventListener("orientationchange", function () { on(320); });
  }
  function scenes() {
    if (FX) {
      safe("hero", hero); build(); safe("reveals", reveals);
      ST.refresh();
      watch();
    }
    scenesReady = true; lift();
  }
  function boot() {
    var L3 = window.Lym3D;
    var cv = $("#lym3d");
    hero3d = L3 && cv ? L3.create(cv, { dark: true }) : null;
    if (!hero3d) html.classList.add("no-lym3d");
    var ncv = $("[data-noche]");
    noche = window.Noche && ncv ? window.Noche.create(ncv) : null;
    if (!noche) html.classList.add("no-noche"); else if (!PIN) noche.set(3);   // sin escenas, la imagen completa
    // Dibujos de las cifras y de las capas de Servicios
    var D = window.Datos, dn = 0;
    $$("[data-dato]").forEach(function (c) { if (D && D.create(c, c.getAttribute("data-dato"))) dn++; });
    if (!dn) html.classList.add("no-datos");
    var ccv = $("[data-capa-cv]");
    capaFig = D && ccv ? D.create(ccv, "capa0") : null;
    if (!capaFig) html.classList.add("no-capafig");
    var pcv = $("[data-pie-3d]");
    if (L3 && pcv) L3.create(pcv, { mode: "pie", dark: true, autostart: true });
    var fit = heroFit = function () { var c = $(".hero__copy"); if (c && cv && hero3d) hero3d.limit(c.offsetTop - cv.offsetTop); };
    fit(); window.addEventListener("resize", fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    initScroll(); initNav(); initDialogs(); initPointer(); initPad(); initFaq();
    // Si las reseñas fallan, la sección se oculta y el resto de la página sigue igual
    try { initResenas(); } catch (e) { if (window.console) console.error("[LyM] resenas", e); var rs = $("[data-res]"); if (rs) rs.hidden = true; resLang = resIn = null; }
    if (I18N) { I18N.before(langBefore); I18N.on(langAfter); }
    // El botón flotante se corre cuando llegan los enlaces del pie (ahí ya está el de WhatsApp)
    var pg = $(".pie__grid");
    if (pg && "IntersectionObserver" in window) new IntersectionObserver(function (es) { html.classList.toggle("fab-off", es[0].isIntersecting); }, { rootMargin: "0px 0px -90px 0px" }).observe(pg);
    preloader();
    var started = false;
    function go() { if (started) return; started = true; scenes(); }
    // Las líneas de texto se parten con la tipografía ya cargada
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(go); setTimeout(go, 1100); } else go();
    window.addEventListener("load", function () { if (FX && !broken) ST.refresh(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
