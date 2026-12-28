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
  var lenis = null, menuOpen = false, hero3d = null, noche = null;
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
  // Arranca y frena despacio; los saltos largos duran más para no dar un tirón
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function glideTime(dist) { return Math.min(1.8, 0.7 + Math.abs(dist) / 5000); }
  var glide = null;
  function stopGlide() { if (glide) { cancelAnimationFrame(glide); glide = null; } }
  function glideTo(y, done, secs) {
    stopGlide();
    var from = window.pageYOffset, dist = y - from, ms = (secs || glideTime(dist)) * 1000, t0 = performance.now();
    function step(now) {
      var p = Math.min(1, (now - t0) / ms);
      window.scrollTo(0, from + dist * easeInOut(p));
      glide = p < 1 ? requestAnimationFrame(step) : null;
      if (!glide && done) done();
    }
    glide = requestAnimationFrame(step);
  }
  // Teclas que mueven la página (para el freno del manifiesto)
  var KEYS = { " ": 1, Spacebar: 1, PageDown: 1, PageUp: 1, ArrowDown: 1, ArrowUp: 1, Home: 1, End: 1 };
  // Si la persona toca o mueve la rueda a mitad de camino, manda ella (salvo mientras la página está frenada)
  ["wheel", "touchstart", "touchmove", "keydown"].forEach(function (t) {
    window.addEventListener(t, function (e) {
      if (e.type !== "keydown" || KEYS[e.key]) lastInput = performance.now();
      if (!holding) stopGlide();
    }, { passive: true });
  });
  function goTo(el) {
    var y = el.id === "inicio" ? 0 : el.getBoundingClientRect().top + window.pageYOffset + 1;
    // Un salto desde el menú o un enlace pasa de largo por el manifiesto, sin frenar
    holdEnd();
    jumpUntil = performance.now() + (RM ? 0 : glideTime(y - window.pageYOffset) * 1000) + 400;
    if (RM) window.scrollTo(0, y);
    else if (lenis) lenis.scrollTo(y, { duration: glideTime(y - window.pageYOffset), easing: easeInOut });
    else glideTo(y);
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

  /* ---------- Freno en el manifiesto ----------
     La primera vez que se baja hasta el manifiesto, la página se acomoda en la sección y se queda quieta mientras corre la animación.
     Se suelta sola al terminar, con "Seguir ↓", si la persona insiste con el scroll o, como mucho, a los 9 s. Una sola vez por visita. */
  var holdUsed = false, holding = false, holdArmed = false, holdTimer = 0, jumpUntil = 0, lastInput = 0, holdBtn = null;
  var push = { start: 0, last: 0, n: 0 };
  var HOLD_EVENTS = ["wheel", "touchmove", "keydown"];
  // Insistir: tres intentos separados o uno que sigue más de 1 s (la inercia que trae la persona al llegar no cuenta)
  function insist() {
    var now = performance.now();
    if (now - push.last > 220) { push.start = now; if (holdArmed) push.n++; }
    push.last = now;
    if (holdArmed && (push.n >= 3 || (push.n && now - push.start > 1000))) holdEnd();
  }
  function holdBlock(e) {
    if (e.type === "keydown" && (!KEYS[e.key] || e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest("input, textarea, select, button, [contenteditable]")))) return;
    if (e.cancelable) e.preventDefault();
    insist();
  }
  function canHold(sec) {
    var now = performance.now();
    return !holdUsed && !holding && !RM && !menuOpen && now > jumpUntil && now - lastInput < 1000 && sec.getBoundingClientRect().top > 0;
  }
  function holdStart(sec) {
    holdUsed = holding = true; holdArmed = false; push.n = 0; push.last = 0;
    HOLD_EVENTS.forEach(function (t) { window.addEventListener(t, holdBlock, { passive: false }); });
    if (holdBtn) {
      var cb = document.getElementById("cookie-banner");
      holdBtn.style.setProperty("--lift", cb && !cb.hidden && cb.offsetHeight ? Math.max(0, window.innerHeight - cb.getBoundingClientRect().top + 12) + "px" : "0px");
      holdBtn.hidden = false;
    }
    var y = Math.round(sec.getBoundingClientRect().top + window.pageYOffset);
    function arm() { if (!holding) return; if (lenis) lenis.stop(); holdArmed = true; }
    if (lenis) lenis.scrollTo(y, { duration: 0.8, easing: easeInOut, lock: true, force: true, onComplete: arm });
    else glideTo(y, arm, 0.8);
    holdTimer = setTimeout(holdEnd, 9000);
  }
  function holdEnd() {
    if (!holding) return;
    holding = holdArmed = false;
    clearTimeout(holdTimer);
    HOLD_EVENTS.forEach(function (t) { window.removeEventListener(t, holdBlock, { passive: false }); });
    if (holdBtn) holdBtn.hidden = true;
    if (lenis && !menuOpen && !document.querySelector("dialog[open]")) lenis.start();
  }
  function initHold() {
    holdBtn = $("[data-mani-go]");
    if (!holdBtn) return;
    // "Seguir" suelta la página y la lleva a la sección siguiente
    holdBtn.addEventListener("click", function () {
      var next = $(".mani") && $(".mani").nextElementSibling;
      holdEnd();
      if (!next) return;
      goTo(next);
      next.setAttribute("tabindex", "-1"); next.focus({ preventScroll: true });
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
    var last = "", tick = false;
    var heroEl = $(".hero"), theme = $('meta[name="theme-color"]'), dark = true;
    function update() {
      tick = false;
      var y = window.pageYOffset, mid = window.innerHeight * 0.45, cur = secs[0];
      for (var i = 0; i < secs.length; i++) if (!secs[i].hidden && secs[i].getBoundingClientRect().top <= mid) cur = secs[i];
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
    }
    window.addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", update);
    update();

    menuBtn = $("[data-menu-toggle]"); menuEl = $("#menu");
    if (!menuBtn || !menuEl) return;
    menuBtn.addEventListener("click", function () {
      if (menuOpen) { closeMenu(); return; }
      holdEnd();
      menuOpen = true;
      menuEl.hidden = false;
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

  /* ---------- Contacto: pedido de presupuesto en una mesa de cartas ----------
     Una carta por pregunta; cada respuesta se escribe en vivo en la vista previa de WhatsApp.
     Las respuestas arman el mensaje en el navegador: no se guardan ni se envían a ningún otro lado.
     El mensaje va siempre en español, que es como lo leemos nosotros; la interfaz sigue el idioma elegido. */
  var WA_NUM = "5493498449229";
  var WHEN = [
    ["pq.w0", "Lo antes posible (menos de 2 semanas)"], ["pq.w1", "1 mes"], ["pq.w2", "2 meses"],
    ["pq.w3", "3 meses o más"], ["pq.w4", "Sin apuro"]
  ];
  // Qué renglones del mensaje responde cada carta (se subrayan mientras se contesta)
  var HOT = [["need"], ["hola", "email", "phone"], ["site"], ["when"], ["budget"], ["idea"]];
  function money(v) { return "$" + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function clock() { var d = new Date(); return d.getHours() + ":" + pad(d.getMinutes()); }
  function initPresupuesto() {
    var root = $("[data-mesa]");
    if (!root) return;
    var form = $("[data-carta]", root), mazo = $("[data-mazo]", root);
    var steps = $$("[data-step]", form), N = steps.length, i = 0;
    var slots = $$("[data-jump]", root), num = $("[data-carta-n]", form);
    var nb = $("[data-next]", form), bb = $("[data-back]", form), gb = $("[data-send]", form);
    var done = $("[data-done]", form), link = $("[data-link]", form);
    var needs = $$("[name=need]", form), has = $$("[name=has]", form);
    var name = $("#pq-name"), email = $("#pq-email"), phone = $("#pq-phone"), site = $("#pq-url"), siteBox = $("[data-url]", form);
    var when = $("#pq-when"), budget = $("#pq-budget"), idea = $("#pq-idea");
    var skip = { when: $("#pq-when-skip"), budget: $("#pq-budget-skip") };
    var out = { when: $("[data-out=when]", form), budget: $("[data-out=budget]", form) };
    var MIN = +budget.min, MAX = +budget.max;
    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, PHONE = /^[\d\s+\-]+$/, WEB = /^(https?:\/\/)?[^\s\/.]+(\.[^\s\/.]+)+(\/\S*)?$/i;
    var seen = { when: false, budget: false }, shown = {}, live = $("[data-live]", root), swapT = 0, last = null;
    var DELAY = RM ? 0 : 330;

    function say(s) { if (live) { live.textContent = ""; live.textContent = s; } }
    // Muestra (o borra, sin mensaje) el error de un campo y lo marca para los lectores de pantalla
    function err(id, msg, els) {
      var p = $("#" + id);
      if (msg) shown[id] = msg; else delete shown[id];
      p.textContent = msg ? T(msg[0], msg[1]) : "";
      p.hidden = !msg;
      els.forEach(function (el) { if (msg) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid"); });
      return msg ? els[0] : null;
    }
    function checked(list) { for (var k = 0; k < list.length; k++) if (list[k].checked) return list[k].value; return ""; }
    function picked() { return needs.filter(function (c) { return c.checked; }); }
    function digits(s) { return s.replace(/\D/g, "").length; }
    // Cada carta devuelve el primer campo con problemas (o nada si está todo bien)
    var CHECK = [
      function () { return err("pq-e-need", !picked().length && ["pq.eNeed", "Elegí al menos una opción."], needs); },
      function () {
        var n = name.value.trim(), m = email.value.trim(), w = phone.value.trim();
        var bad = [
          err("pq-e-name", !n && ["pq.eName", "Escribí tu nombre."], [name]),
          err("pq-e-email", m && !EMAIL.test(m) && ["pq.eEmail2", "Revisá el correo: tiene que ser como nombre@gmail.com."], [email]),
          err("pq-e-phone", !w ? ["pq.ePhone", "Escribí tu número de WhatsApp."] : (!PHONE.test(w) || digits(w) < 8) && ["pq.ePhone2", "Revisá el número: sólo números, espacios, + o -, y al menos 8 dígitos."], [phone])
        ];
        return bad[0] || bad[1] || bad[2];
      },
      function () {
        var v = checked(has), s = site.value.trim();
        var a = err("pq-e-has", !v && ["pq.eHas", "Elegí Sí o No."], has);
        var b = err("pq-e-url", v === "si" && s && !WEB.test(s) && ["pq.eUrl", "Revisá el link: tiene que ser como tusitio.com.ar."], [site]);
        return a || b;
      },
      function () { return null; }, function () { return null; }, function () { return null; }
    ];
    // Revisa una carta sin mostrar errores
    function quiet(k) {
      if (k === 0) return picked().length > 0;
      if (k === 1) return !!name.value.trim() && (!email.value.trim() || EMAIL.test(email.value.trim())) && PHONE.test(phone.value.trim()) && digits(phone.value) >= 8;
      if (k === 2) { var v = checked(has), s = site.value.trim(); return !!v && !(v === "si" && s && !WEB.test(s)); }
      if (k === 3) return seen.when;
      if (k === 4) return seen.budget;
      return true;
    }
    function complete() { return quiet(0) && quiet(1) && quiet(2) && quiet(3) && quiet(4); }
    function firstError(k) { var p = $(".campo__err:not([hidden])", steps[k == null ? i : k]); return p ? p.textContent : ""; }

    // Textos de cada respuesta: "es" para el mensaje (siempre en español), sin "es" para la pantalla
    function whenText(es) {
      if (skip.when.checked) return es ? "prefiero no decirlo" : T("pq.48", "Prefiero no decirlo");
      var w = WHEN[+when.value];
      return es ? w[1] : T(w[0], w[1]);
    }
    function budgetText(es) {
      if (skip.budget.checked) return es ? "prefiero no decirlo" : T("pq.48", "Prefiero no decirlo");
      var v = Math.max(MIN, +budget.value);
      if (v < MAX) return money(v);
      return es ? money(MAX) + " o más" : T("pq.max", "{v} o más").replace("{v}", money(MAX));
    }
    function siteText(es) {
      var v = checked(has), s = site.value.trim();
      if (!v) return "";
      var yes = es ? "Sí" : T("pq.35", "Sí");
      return v === "si" ? (s ? yes + ", " + s : yes) : (es ? "No" : T("pq.37", "No"));
    }
    // Renglones del mensaje: v = null mientras la pregunta no tiene respuesta
    function lines() {
      var n = name.value.trim(), d = idea.value.trim();
      return [
        { k: "hola", pre: "Hola, soy ", v: n || null, post: ". Quiero pedir un presupuesto.", w: 70 },
        { k: "need", pre: "• Necesito: ", v: picked().map(function (c) { return c.value; }).join(", ") || null, w: 110 },
        { k: "email", pre: "• Correo: ", v: email.value.trim() || null, w: 130 },
        { k: "phone", pre: "• WhatsApp: ", v: phone.value.trim() || null, w: 100 },
        { k: "site", pre: "• Sitio web actual: ", v: siteText(true) || null, w: 40 },
        { k: "when", pre: "• Plazo: ", v: seen.when ? whenText(true) : null, w: 70 },
        { k: "budget", pre: "• Presupuesto aproximado: ", v: seen.budget ? budgetText(true) : null, w: 70 },
        { k: "idea", pre: "• Idea: ", v: d || null, w: 120 }
      ];
    }
    function message() {
      var d = idea.value.trim();
      var m = [
        "Hola, soy " + name.value.trim() + ". Quiero pedir un presupuesto.",
        "• Necesito: " + picked().map(function (c) { return c.value; }).join(", "),
        "• WhatsApp: " + phone.value.trim(),
        "• Sitio web actual: " + siteText(true),
        "• Plazo: " + whenText(true),
        "• Presupuesto aproximado: " + budgetText(true)
      ];
      // El correo es opcional: si no lo escribió, el renglón no va
      if (email.value.trim()) m.splice(2, 0, "• Correo: " + email.value.trim());
      if (d) m.push("• Idea: " + d);
      return m.join("\n");
    }

    // Barras: la etiqueta grande y la que leen los lectores de pantalla dicen lo mismo
    function sliders() {
      [[when, "when", whenText()], [budget, "budget", budgetText()]].forEach(function (r) {
        var el = r[0], off = skip[r[1]].checked;
        el.disabled = off;
        el.setAttribute("aria-valuetext", r[2]);
        el.style.setProperty("--p", ((el.value - el.min) / (el.max - el.min) * 100) + "%");
        out[r[1]].textContent = r[2];
        out[r[1]].classList.toggle("is-off", off);
        $$("[data-ticks=" + r[1] + "] button", form).forEach(function (b) {
          b.disabled = off;
          b.setAttribute("aria-pressed", String(!off && +b.getAttribute("data-v") === +el.value));
        });
      });
    }
    // La caja de texto crece con lo que se escribe hasta su alto máximo; recién ahí aparece la barra
    function grow() {
      var edge = idea.offsetHeight - idea.clientHeight, max = parseFloat(getComputedStyle(idea).maxHeight) || 300;
      idea.style.height = "auto";
      var h = idea.scrollHeight + edge;
      idea.style.height = Math.min(h, max) + "px";
      idea.style.overflowY = h > max ? "auto" : "hidden";
    }

    /* Vista previa de WhatsApp: un renglón por respuesta, en vivo */
    var wa = $("[data-wa]", root), box = $("[data-wa-lns]", wa), bd = $("[data-wa-bd]", wa);
    var tickWait = $("[data-tick=wait]", wa), tickOk = $("[data-tick=ok]", wa);
    var lv = $("[data-live-msg]", root), lt = 0, els = {}, prev = {}, timers = {};
    $$("[data-wa-time], [data-clock]", root).forEach(function (t) { t.textContent = clock(); });
    // Las elecciones (no lo que se tipea) se anuncian una vez, ya asentadas
    function tell(s) { clearTimeout(lt); lt = setTimeout(function () { lv.textContent = T("pq.tell", "En el mensaje: {s}").replace("{s}", s); }, 800); }
    function row(L) {
      if (els[L.k]) return els[L.k];
      var p = document.createElement("p");
      p.className = "wa__ln";
      ["wa__pre", "wa__v", "wa__post"].forEach(function (c) { var s = document.createElement("span"); s.className = c; p.appendChild(s); });
      box.appendChild(p);
      return (els[L.k] = p);
    }
    function typeIn(k, span, s) {
      clearInterval(timers[k]);
      var n = 0, by = Math.max(1, Math.ceil(s.length / 14));
      span.textContent = "";
      timers[k] = setInterval(function () {
        n = Math.min(s.length, n + by);
        span.textContent = s.slice(0, n);
        if (n >= s.length) clearInterval(timers[k]);
      }, 26);
    }
    function render(st) {
      var grew = false;
      st.lines.forEach(function (L) {
        var p = row(L), was = prev[L.k], v = $(".wa__v", p);
        $(".wa__pre", p).textContent = L.pre; $(".wa__post", p).textContent = L.post || "";
        p.classList.toggle("is-hot", HOT[i].indexOf(L.k) > -1 && L.v !== null);
        if (L.v === was && was !== undefined) return;
        prev[L.k] = L.v;
        if (L.v === null) {
          clearInterval(timers[L.k]);
          p.classList.add("is-ph"); p.classList.remove("is-typing");
          v.textContent = ""; v.style.setProperty("--w", L.w + "px");
          p.setAttribute("aria-hidden", "true");
          return;
        }
        p.removeAttribute("aria-hidden");
        p.classList.remove("is-ph");
        if (was == null) { grew = true; p.classList.remove("is-in"); void p.offsetWidth; p.classList.add("is-in"); }
        if (st.src === "pick" && was !== undefined) tell((L.pre + L.v + (L.post || "")).replace("• ", ""));
        if (st.src === "pick" && !RM && was !== undefined) typeIn(L.k, v, L.v);
        else { clearInterval(timers[L.k]); v.textContent = L.v; }
        if (st.src === "type" && L.k === st.key && !RM) {
          p.classList.add("is-typing");
          clearTimeout(timers["c" + L.k]);
          timers["c" + L.k] = setTimeout(function () { p.classList.remove("is-typing"); }, 1100);
        }
      });
      if (st.complete) { tickWait.setAttribute("hidden", ""); tickOk.removeAttribute("hidden"); }
      else { tickOk.setAttribute("hidden", ""); tickWait.removeAttribute("hidden"); }
      if (grew || st.src === "type") bd.scrollTo({ top: bd.scrollHeight, behavior: RM ? "auto" : "smooth" });
    }
    // Resalta en la burbuja los renglones de una pregunta (al pasar por su fila del mapa)
    function peek(keys) { Object.keys(els).forEach(function (k) { els[k].classList.toggle("is-peek", !!keys && keys.indexOf(k) > -1); }); }

    /* Mapa y burbuja (celular): qué se respondió y cómo va el mensaje */
    var dock = $("[data-dock]", root), mini = $("[data-mini]", root), miniN = $("[data-mini-n]", root), miniL = $("[data-mini-l]", root), miniGo = $("[data-mini-go]", root), closeB = $("[data-close]", root);
    function answers() {
      var n = name.value.trim(), t = picked().map(function (c) { return $(".ficha__t", c.parentNode).textContent; }).join(", ");
      return [t, n, siteText(), seen.when ? whenText() : "", seen.budget ? budgetText() : "", idea.value.trim()];
    }
    function update(src, key) {
      var st = { lines: lines(), src: src, key: key, complete: complete() };
      render(st);
      var ans = answers();
      slots.forEach(function (b, k) {
        $("[data-a]", b).textContent = ans[k] || (k === 5 ? T("pq.opt", "Opcional") : T("pq.none", "Sin responder"));
        b.classList.toggle("is-done", k < 3 ? quiet(k) : !!ans[k]);
      });
      var filled = st.lines.filter(function (L) { return L.v !== null && L.k !== "idea"; }).length;
      miniN.textContent = T("pq.mini", "Tu mensaje a LyM · {n} de 7").replace("{n}", filled);
      var L = st.lines.filter(function (x) { return x.k === key; })[0];
      if (L && L.v) {
        last = key;
        miniL.textContent = (L.pre + L.v + (L.post || "")).replace("• ", "");
        if (src === "pick" && !RM) { mini.classList.remove("is-pop"); void mini.offsetWidth; mini.classList.add("is-pop"); }
      } else if (!last) miniL.textContent = T("pq.miniStart", "Empezá eligiendo qué necesitás");
    }

    /* Mazo: la carta jugada sale hacia su fila y se reparte la siguiente */
    function paint(n) {
      steps.forEach(function (s, k) { s.hidden = k !== n; });
      bb.hidden = n === 0; nb.hidden = n === N - 1; gb.hidden = n !== N - 1;
      num.textContent = T("pq.card", "Carta {n} de {t}").replace("{n}", pad(n + 1)).replace("{t}", pad(N));
      mazo.setAttribute("data-left", String(N - 1 - n));
      slots.forEach(function (b, k) { if (k === n) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      if (n === N - 1) grow();
    }
    function show(n, from) {
      clearTimeout(swapT);
      if (RM || n === from) return paint(n);
      form.classList.remove("is-deal", "is-back", "is-out"); void form.offsetWidth;
      if (n > from) {
        form.classList.add("is-out");
        var s = slots[from]; s.classList.remove("is-drop"); void s.offsetWidth; s.classList.add("is-drop");
      }
      swapT = setTimeout(function () {
        paint(n);
        form.classList.remove("is-out"); void form.offsetWidth;
        form.classList.add(n > from ? "is-deal" : "is-back");
      }, n > from ? 290 : 0);
    }
    // Si la carta nueva queda por arriba de la pantalla (celular), se vuelve a su borde superior
    function inView() {
      var r = form.getBoundingClientRect(), top = parseFloat(getComputedStyle(html).scrollPaddingTop) || 84;
      if (r.top >= top - 40) return;
      if (lenis) lenis.scrollTo(form, { offset: -(top + 40), immediate: RM });
      else window.scrollTo({ top: window.pageYOffset + r.top - top - 40, behavior: RM ? "auto" : "smooth" });
    }
    function go(n, focus) {
      var from = i; i = n;
      // Plazo y presupuesto cuentan como respondidos sólo si se vio esa carta, nunca al saltarla
      if (n === 3) seen.when = true;
      if (n === 4) seen.budget = true;
      show(n, from);
      if (n !== from) inView();
      say(T("pq.say", "Carta {n} de {t}. {q}").replace("{n}", n + 1).replace("{t}", N).replace("{q}", $("legend", steps[n]).textContent));
      update("pick", HOT[n][0]);
      if (focus) setTimeout(function () {
        var t = $$("input, textarea", steps[n]).filter(function (el) { return !el.disabled && el.offsetParent; })[0];
        if (t) t.focus({ preventScroll: true });
      }, DELAY);
    }
    function next() {
      var bad = CHECK[i]();
      if (bad) { bad.focus(); say(firstError()); return; }
      if (i < N - 1) go(i + 1, true);
    }
    // Saltar a una carta: hacia atrás siempre; hacia adelante sólo si lo de antes está completo
    function jump(n) {
      if (n === i) return;
      for (var k = 0; k < n; k++) if (!quiet(k)) {
        if (k !== i) go(k, false);
        CHECK[k]();
        var b = $("[aria-invalid=true]", steps[k]);
        setTimeout(function () { if (b) b.focus(); }, k !== i ? DELAY : 0);
        say(firstError(k));
        return;
      }
      go(n, true);
    }
    function send() {
      for (var k = 0; k < N; k++) {
        var bad = CHECK[k]();
        if (bad) { if (k !== i) go(k, false); setTimeout(function () { bad.focus(); }, DELAY); say(firstError(k)); return; }
      }
      var url = "https://wa.me/" + WA_NUM + "?text=" + encodeURIComponent(message());
      link.href = url;
      done.hidden = false;
      say(T("pq.58", "Listo: abrimos WhatsApp con tu mensaje, ahí lo enviás vos."));
      window.open(url, "_blank", "noopener");
    }

    function srcOf(t) { return t.tagName === "TEXTAREA" || /^(text|email|tel|url)$/.test(t.type) ? "type" : "pick"; }
    function keyOf(t) {
      return { "pq-name": "hola", "pq-email": "email", "pq-phone": "phone", "pq-url": "site", "pq-when": "when", "pq-when-skip": "when", "pq-budget": "budget", "pq-budget-skip": "budget", "pq-idea": "idea" }[t.id] || (t.name === "need" ? "need" : t.name === "has" ? "site" : "");
    }
    // Con un error a la vista, se vuelve a revisar mientras se corrige
    function recheck() { if ($(".campo__err:not([hidden])", steps[i])) CHECK[i](); }
    form.addEventListener("input", function (e) { recheck(); if (e.target.type !== "radio" && e.target.type !== "checkbox") update(srcOf(e.target), keyOf(e.target)); });
    form.addEventListener("change", function (e) { recheck(); if (e.target.type === "radio" || e.target.type === "checkbox") update("pick", keyOf(e.target)); });
    // Enter en un campo juega la carta (en la caja de texto sigue siendo un salto de línea)
    form.addEventListener("keydown", function (e) {
      var t = e.target;
      if (e["key"] !== "Enter" || t.tagName !== "INPUT" || e.isComposing) return;
      e.preventDefault();
      if (i < N - 1) next(); else send();
    });
    form.addEventListener("submit", function (e) { e.preventDefault(); if (i < N - 1) next(); else send(); });
    nb.addEventListener("click", next);
    bb.addEventListener("click", function () { if (i > 0) go(i - 1, true); });
    slots.forEach(function (b, k) {
      b.addEventListener("click", function () { jump(k); });
      b.addEventListener("mouseenter", function () { peek(HOT[k]); });
      b.addEventListener("mouseleave", function () { peek(null); });
      b.addEventListener("focus", function () { peek(HOT[k]); });
      b.addEventListener("blur", function () { peek(null); });
    });
    has.forEach(function (r) {
      r.addEventListener("change", function () {
        siteBox.hidden = checked(has) !== "si";
        if (siteBox.hidden) err("pq-e-url", null, [site]);
      });
    });
    when.addEventListener("input", sliders); budget.addEventListener("input", sliders);
    skip.when.addEventListener("change", sliders); skip.budget.addEventListener("change", sliders);
    $$("[data-ticks] button", form).forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.parentNode.getAttribute("data-ticks"), el = k === "when" ? when : budget;
        if (el.disabled) return;
        el.value = b.getAttribute("data-v");
        sliders(); update("pick", k);
      });
    });
    idea.addEventListener("input", grow);
    window.addEventListener("resize", function () { if (idea.offsetParent) grow(); });

    /* Celular: la burbuja aparece sólo con el contacto a la vista y se abre como hoja */
    function open(on) {
      dock.classList.toggle("is-open", on);
      html.classList.toggle("pq-open", on);
      mini.setAttribute("aria-expanded", String(on));
      miniGo.textContent = on ? T("pq.hide", "Ocultar") : T("pq.see", "Ver");
      if (on) { bd.scrollTop = bd.scrollHeight; closeB.focus(); }
    }
    function shut() { if (dock.classList.contains("is-open")) { open(false); mini.focus(); } }
    mini.addEventListener("click", function () { if (dock.classList.contains("is-open")) shut(); else open(true); });
    closeB.addEventListener("click", shut);
    dock.addEventListener("click", function (e) { if (e.target === dock) shut(); });
    document.addEventListener("keydown", function (e) {
      if (!dock.classList.contains("is-open")) return;
      if (e.key === "Escape") { e.preventDefault(); shut(); }
      // Con la hoja abierta el foco queda entre "Cerrar" y la burbuja
      else if (e.key === "Tab") { e.preventDefault(); (document.activeElement === closeB ? mini : closeB).focus(); }
    });
    var sec = $("#contacto");
    if (sec && "IntersectionObserver" in window) new IntersectionObserver(function (es) {
      dock.classList.toggle("is-near", es[0].isIntersecting);
      if (!es[0].isIntersecting) shut();
    }, { rootMargin: "0px 0px -25% 0px" }).observe(sec);
    else dock.classList.add("is-near");
    // Al pasar a escritorio, la hoja se cierra
    window.addEventListener("resize", function () { if (mq("(min-width: 900px)") && dock.classList.contains("is-open")) { open(false); } });

    // Al cambiar el idioma: carta, barras, mapa, burbuja y errores a la vista en el idioma nuevo
    presLang = function () {
      paint(i); sliders(); update("lang", "");
      miniGo.textContent = dock.classList.contains("is-open") ? T("pq.hide", "Ocultar") : T("pq.see", "Ver");
      for (var id in shown) $("#" + id).textContent = T(shown[id][0], shown[id][1]);
    };
    sliders(); paint(0); update("init", "");
    miniGo.textContent = T("pq.see", "Ver");
  }

  /* ---------- Servicios: cinco pantallas de ejemplo ----------
     El navegador y la compu se achican enteros para entrar siempre en el ancho de su columna, también en celular.
     Cada pantalla se mueve sólo mientras está a la vista (con movimiento reducido, quieta en su estado final). */
  function initServicios() {
    var sec = $(".srv");
    if (!sec) return;
    var fits = $$(".srv-fit", sec), objs = $$(".srv-obj", sec);
    function fit() {
      fits.forEach(function (el) {
        var art = el.firstElementChild, w = parseFloat(el.getAttribute("data-w")) || 0, room = el.parentNode.clientWidth;
        if (!art || !w || !room) return;
        art.style.zoom = Math.min(1, (room - 12) / w);
      });
    }
    fit();
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe($(".srv__mesa", sec) || sec);
    else window.addEventListener("resize", fit);
    // Ejemplos que rotan: cada 5 s mientras se ven; se pausan con el mouse o el foco; un clic elige y frena la rotación
    $$("[data-srv-rot]", sec).forEach(function (item) {
      var views = $$(".srv-stack > .srv-view", item), tabs = $$(".srv-tabs button", item), bar = $(".srv-tabs", item);
      if (!bar || !tabs.length || views.length !== tabs.length) return;
      var cur = 0, seen = false, held = false;
      function show(n) {
        cur = n;
        views.forEach(function (v, k) { v.classList.toggle("is-on", k === n); });
        tabs.forEach(function (t, k) { t.setAttribute("aria-pressed", k === n ? "true" : "false"); t.classList.remove("is-tick"); });
        void tabs[n].offsetWidth;   // reinicia la barrita de tiempo
        tabs[n].classList.add("is-tick");
      }
      function sync() { item.classList.toggle("rot-paused", !seen || held); }
      tabs.forEach(function (t, k) { t.addEventListener("click", function () { item.classList.remove("rot-auto"); show(k); }); });
      if (RM) return;
      item.classList.add("rot-auto");
      bar.addEventListener("animationend", function (e) {
        if (e.animationName === "srv-tick" && item.classList.contains("rot-auto")) show((cur + 1) % views.length);
      });
      if (FINE) {
        item.addEventListener("mouseenter", function () { held = true; sync(); });
        item.addEventListener("mouseleave", function () { held = false; sync(); });
      }
      item.addEventListener("focusin", function () { held = true; sync(); });
      item.addEventListener("focusout", function () { held = false; sync(); });
      if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; sync(); }, { threshold: 0.35 }).observe(item);
      else seen = true;
      sync();
      show(0);
    });
    if (RM) return;
    if (!("IntersectionObserver" in window)) { objs.forEach(function (o) { o.classList.add("is-live"); }); return; }
    // Las flechas se dibujan una vez, cuando su servicio entra en pantalla
    sec.classList.add("srv-draw");
    var ao = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-seen"); ao.unobserve(e.target); } });
    }, { threshold: 0.3 });
    $$(".srv-item", sec).forEach(function (el) { ao.observe(el); });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle("is-live", e.isIntersecting); });
    }, { threshold: 0.15 });
    objs.forEach(function (o) { io.observe(o); });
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

  /* ---------- Comentarios: cada comentario del perfil de Google, textual, en una hoja con su puntaje y la web que hicimos ----------
     Los datos viven en resenas.js y se copian a mano desde Google. Sin enlace para comentar, la sección y su entrada del menú no aparecen.
     Los textos de los comentarios se escriben siempre como texto plano, nunca como HTML. */
  var comLang = null;
  // Los números del menú se cuentan sobre las entradas visibles
  function menuNums() { $$(".menu__list li:not([hidden]) a > .mono").forEach(function (n, i) { n.textContent = pad(i + 1); }); }
  function initComentarios() {
    var sec = $("[data-com]"), data = window.LYM_RESENAS;
    if (!sec || !data) return;
    function str(s) { return typeof s === "string" ? s.trim() : ""; }
    function link(u) { u = str(u); return /^https:\/\//i.test(u) ? u : ""; }
    // La captura es una imagen del sitio (assets/...) o un enlace https
    function pic(u) { u = str(u); return /^https:\/\//i.test(u) || (/^[\w-][\w\-./]*$/.test(u) && u.indexOf("..") < 0) ? u : ""; }
    var go = link(data.resenar), all = link(data.perfil);
    if (!go) return;
    var items = [];
    (Array.isArray(data.items) ? data.items : []).forEach(function (r) {
      if (!r) return;
      var nombre = str(r.nombre), texto = str(r.texto), e = Math.round(Number(r.estrellas));
      // Un comentario sin nombre, sin texto o sin puntaje válido no se muestra: nada se completa por cuenta propia
      if (!nombre || !texto || !(e >= 1 && e <= 5)) return;
      items.push({
        nombre: nombre, texto: texto, e: e, fecha: /^\d{4}-(0[1-9]|1[0-2])$/.test(r.fecha || "") ? r.fecha : "",
        proyecto: str(r.proyecto), web: link(r.web), captura: pic(r.captura),
        marcas: (Array.isArray(r.subrayados) ? r.subrayados : []).map(str).filter(Boolean)
      });
    });
    items = items.slice(0, 12);
    var N = items.length, cur = 0, busy = 0, seen = !("IntersectionObserver" in window), rows = [];
    var hoja = $(".hoja", sec), sw = $("[data-com-swap]", sec), q = $("[data-com-q]", sec), tit = $("[data-com-tit]", sec), nEl = $("[data-com-n]", sec);
    var st = $("[data-com-stars]", sec), line = $("[data-com-line]", sec), who = $("[data-com-who]", sec), ver = $("[data-com-ver]", sec);
    var metaEl = $("[data-com-meta]", sec), web = $("[data-com-web]", sec), url = $("[data-com-url]", sec), img = $("[data-com-img]", sec);
    var idx = $("[data-com-idx]", sec), libre = $(".idx__libre", idx), cnt = $("[data-com-cnt]", sec), pn = $("[data-com-pn]", sec);

    function loc() { return ({ es: "es-AR", en: "en", pt: "pt-BR" })[I18N ? I18N.lang : "es"] || "es-AR"; }
    function month(fecha) {
      if (!fecha) return "";
      try { return new Date(Date.UTC(+fecha.slice(0, 4), +fecha.slice(5, 7) - 1, 15)).toLocaleDateString(loc(), { month: "long", year: "numeric", timeZone: "UTC" }); } catch (e) { return fecha; }
    }
    function stars(el, e) {
      el.textContent = "";
      for (var i = 1; i <= 5; i++) { var s = document.createElement("i"); if (i > e) s.className = "is-off"; el.appendChild(s); }
      el.setAttribute("aria-label", T("js.comStars", "{n} de 5 estrellas").replace("{n}", e));
    }
    function sub(r) { return [r.proyecto, month(r.fecha)].filter(Boolean).join(" · "); }
    function title(i) { tit.textContent = T("js.comTit", "Comentario {n}").replace("{n}", pad(i + 1)); }
    // Un párrafo, como texto plano; el marcador sólo envuelve frases copiadas exactas del original (las que no están se saltean)
    function para(t, marcas) {
      var p = document.createElement("p"), hits = [], at = 0;
      marcas.forEach(function (m) {
        var k = t.indexOf(m);
        if (k < 0 || hits.some(function (h) { return k < h[1] && k + m.length > h[0]; })) return;
        hits.push([k, k + m.length]);
      });
      hits.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (h) {
        p.appendChild(document.createTextNode(t.slice(at, h[0])));
        var s = document.createElement("span"); s.className = "sb"; s.textContent = t.slice(h[0], h[1]);
        p.appendChild(s);
        at = h[1];
      });
      p.appendChild(document.createTextNode(t.slice(at)));
      return p;
    }
    function fill(i) {
      var r = items[i], ps = r.texto.split(/\n\s*\n/);
      title(i);
      nEl.textContent = pad(i + 1) + " / " + pad(N);
      q.textContent = "";
      ps.forEach(function (t, k) {
        t = t.trim();
        var p = para(t, r.marcas);
        // Si el comentario termina con el nombre de quien lo escribió, va como firma
        if (k && k === ps.length - 1 && t === r.nombre) p.className = "hoja__firma";
        q.appendChild(p);
      });
      if (r.texto.length > 600) q.setAttribute("data-len", "l"); else q.removeAttribute("data-len");
      stars(st, r.e);
      line.textContent = "";
      var b = document.createElement("b"); b.textContent = r.e + " / 5"; line.appendChild(b);
      var f = month(r.fecha);
      line.appendChild(document.createTextNode(" · Google" + (f ? " · " + f : "")));
      who.textContent = r.nombre;
      if (r.proyecto) { var o = document.createElement("span"); o.textContent = " · " + r.proyecto; who.appendChild(o); }
      // La web que recibió: captura y botón para verla. Sin web o sin captura, el marco no se muestra.
      ver.hidden = !r.web;
      if (r.web) ver.href = r.web;
      var shot = !!(r.web && r.captura);
      web.hidden = !shot;
      metaEl.classList.toggle("is-solo", !shot);
      if (shot) {
        url.textContent = r.web.replace(/^https:\/\//i, "").replace(/\/$/, "");
        if (img.getAttribute("src") !== r.captura) img.setAttribute("src", r.captura);
        img.alt = T("js.comAlt", "Página de {proyecto}").replace("{proyecto}", r.proyecto || r.nombre);
      }
    }
    // El marcador se pasa por las frases cuando la hoja está a la vista
    function trazo() {
      hoja.classList.remove("is-on");
      if (!seen) return;
      if (RM) hoja.classList.add("is-on"); else requestAnimationFrame(function () { requestAnimationFrame(function () { hoja.classList.add("is-on"); }); });
    }
    function current(i) { rows.forEach(function (b, k) { if (k === i) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); }); }
    function show(i) {
      i = (i + N) % N;
      if (i === cur) return i;
      cur = i;
      current(i);
      clearTimeout(busy);
      if (RM) { fill(i); trazo(); return i; }
      sw.classList.add("is-out");
      busy = setTimeout(function () { fill(i); sw.classList.remove("is-out"); trazo(); }, 220);
      return i;
    }
    // La hoja reserva el alto del comentario más largo: cambiar de comentario no mueve la página
    function fit() {
      if (!N) return;
      sw.setAttribute("aria-live", "off");
      sw.style.minHeight = "";
      var m = 0;
      for (var i = 0; i < N; i++) { fill(i); m = Math.max(m, sw.offsetHeight); }
      fill(cur);
      if (N > 1 && m) sw.style.minHeight = m + "px";
      sw.setAttribute("aria-live", "polite");
    }
    function label() {
      cnt.textContent = N === 1 ? T("js.comN1", "1 comentario") : T("js.comN", "{n} comentarios").replace("{n}", N);
      rows.forEach(function (b, i) { stars($(".stars", b), items[i].e); $(".idx__meta", b).textContent = sub(items[i]); });
      if (!N) title(0);
    }
    // Índice: un botón por comentario, con su puntaje
    function row(r, i) {
      var li = document.createElement("li"), b = document.createElement("button");
      b.type = "button"; b.className = "idx__b"; b.setAttribute("aria-controls", "com-hoja");
      var n = document.createElement("span"); n.className = "idx__n mono"; n.textContent = pad(i + 1);
      var w = document.createElement("span"); w.className = "idx__who"; w.textContent = r.nombre;
      var s = document.createElement("span"); s.className = "stars"; s.setAttribute("role", "img");
      var m = document.createElement("span"); m.className = "idx__meta mono";
      b.appendChild(n); b.appendChild(w); b.appendChild(s); b.appendChild(m);
      b.addEventListener("click", function () { show(i); });
      li.appendChild(b); idx.insertBefore(li, libre);
      rows.push(b);
    }
    // Flechas, Inicio y Fin recorren los comentarios desde el índice o desde las flechas de la hoja
    function key(e) {
      var k = e.key, to = k === "ArrowRight" || k === "ArrowDown" ? cur + 1 : k === "ArrowLeft" || k === "ArrowUp" ? cur - 1 : k === "Home" ? 0 : k === "End" ? N - 1 : null;
      if (to === null) return -1;
      e.preventDefault();
      return show(to);
    }

    $("[data-com-go]", sec).href = go;
    var allEl = $("[data-com-all]", sec);
    if (all && allEl && N) { allEl.href = all; allEl.hidden = false; }
    sec.hidden = false;
    $$("[data-com-nav]").forEach(function (el) { el.hidden = false; });
    menuNums();
    $(N ? "[data-com-si]" : "[data-com-no]", sec).hidden = false;
    $(N ? "[data-com-full]" : "[data-com-vacio]", sec).hidden = false;
    if (N) {
      items.forEach(row);
      current(0);
      pn.hidden = N < 2;
      $("[data-com-prev]", sec).addEventListener("click", function () { show(cur - 1); });
      $("[data-com-next]", sec).addEventListener("click", function () { show(cur + 1); });
      pn.addEventListener("keydown", key);
      idx.addEventListener("keydown", function (e) {
        if (!e.target.closest || !e.target.closest(".idx__b")) return;
        var to = key(e);
        if (to > -1) rows[to].focus();
      });
    }
    label();
    fit();
    if (N && !seen) new IntersectionObserver(function (es, io) {
      if (!es[0].isIntersecting) return;
      seen = true; io.disconnect(); trazo();
    }, { threshold: 0.3 }).observe(hoja);
    else if (N) trazo();
    // Al cambiar el ancho o llegar la tipografía se vuelve a medir el alto reservado
    var lw = 0;
    if ("ResizeObserver" in window) new ResizeObserver(function () { var w = hoja.offsetWidth; if (w === lw) return; lw = w; fit(); }).observe(hoja);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    comLang = function () { menuNums(); label(); fit(); };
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

  /* ---------- Manifiesto: tres frases, de a una ----------
     Se reproduce sola al entrar en pantalla (sin fijar la página), termina en "Tu web, no." y se repite al volver. */
  var maniOpen = false, maniDone = false, maniLeft = false, maniTl = null;
  function maniLabel() { var stx = $("[data-mani-st]"); if (stx) stx.textContent = maniOpen ? T("js.webOpen", "Web abierta") : T("mani.2", "Local cerrado"); }
  function mani() {
    var sec = $(".mani"), ls = $$(".mani__l"), dot = $(".mani__dot"), cur = -1;
    // Si la escena se rearma con la página frenada (cambio de idioma o de tamaño), se suelta
    holdEnd();
    // Al rearmar la escena arranca otra vez en "local cerrado" (salvo que ya se haya visto entera: ver abajo)
    maniOpen = false; maniLabel();
    if (dot) dot.classList.remove("is-on");
    gsap.set(ls, { opacity: 0, y: RM ? 0 : 34 });
    gsap.set(".mk--mani path", { strokeDashoffset: 1 });
    var tl = gsap.timeline({
      paused: true, defaults: { ease: "power3.out" },
      onComplete: function () { maniDone = true; if (maniTl === tl) holdEnd(); },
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
    });
    maniTl = tl;
    // 3,2 pasos en unos 7 segundos (lo que dura el freno); con movimiento reducido, directo al final
    tl.timeScale(0.45);
    // Se repite sólo si la persona salió de la sección y volvió; un rearmado sin salir la deja en el final
    function play() { if (maniDone && !maniLeft) return false; maniLeft = false; if (RM) tl.progress(1); else tl.restart(); return true; }
    // Bajando hasta acá por primera vez, la página frena mientras corre la animación
    function enter() { var hold = canHold(sec); if (play() && hold) holdStart(sec); }
    function left() { maniLeft = true; }
    // La primera frase entra antes de que la escena quede fija: nunca hay una pantalla vacía
    gsap.to(ls[0], { opacity: 1, y: 0, duration: RM ? 0.3 : 0.9, ease: "power3.out", scrollTrigger: { trigger: ".mani", start: "top 62%", once: true } });
    tl.to({}, { duration: 0.6 }, 0.05)
      .to(ls[1], { opacity: 1, y: 0, duration: 0.6 }, 1)
      .to(ls[2], { opacity: 1, y: 0, duration: 0.6 }, 2)
      .to(".mk--mani path", { strokeDashoffset: 0, duration: 0.5, ease: "power2.inOut" }, 2.35)
      .set({}, {}, 3.2);
    ST.create({ trigger: ".mani", start: "top 55%", end: "bottom 45%", onEnter: enter, onEnterBack: play });
    // "Salió" sólo cuando la sección deja la pantalla entera: un reacomodo de unos píxeles al rearmar no cuenta
    ST.create({ trigger: ".mani", start: "top bottom", end: "bottom top", onLeave: left, onLeaveBack: left });
    // Si ya se vio entera y la escena se rearma (cambio de idioma o de tamaño), vuelve directo al final
    if (maniDone) { gsap.set(ls[0], { opacity: 1, y: 0 }); tl.progress(1); }
  }

  /* ---------- Proyectos: el celular se navega solo mientras bajás ---------- */
  function swap(items, i) { items.forEach(function (li, k) { li.classList.toggle("is-on", k === i); }); }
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
    $$(".feat").forEach(function (l) { $$(":scope > li", l).forEach(function (e, i) { e.classList.toggle("is-on", !i); }); });
    $$(".mani__l").forEach(function (e) { e.classList.remove("is-past"); });
  }
  function build() {
    DESK = mq("(min-width: 900px)");
    PIN = FX && !broken && !mq(LOW);
    html.classList.toggle("fx", PIN);
    clean();
    pins = gsap.context(function () {
      safe("inicio", heroPin);
      if (PIN) { safe("mani", mani); safe("casos", casos); safe("rubros", rubros); }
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
  var presLang = null, faqLang = null, heroFit = null, langM = null, langLater = false, again = [];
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
    if (presLang) presLang();
    if (faqLang) faqLang();
    if (comLang) comLang();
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
    var pcv = $("[data-pie-3d]");
    if (L3 && pcv) L3.create(pcv, { mode: "pie", dark: true, autostart: true });
    var fit = heroFit = function () { var c = $(".hero__copy"); if (c && cv && hero3d) hero3d.limit(c.offsetTop - cv.offsetTop); };
    fit(); window.addEventListener("resize", fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    initScroll(); initHold(); initNav(); initDialogs(); initPointer(); initPresupuesto(); initFaq(); initServicios();
    // Si los comentarios fallan, la sección se oculta y el resto de la página sigue igual
    try { initComentarios(); } catch (e) { if (window.console) console.error("[LyM] comentarios", e); var cs = $("[data-com]"); if (cs) cs.hidden = true; $$("[data-com-nav]").forEach(function (el) { el.hidden = true; }); menuNums(); comLang = null; }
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
