/* LyM Desarrollo Web: comportamiento de la portada (preloader, tipeo, manifiesto, horario, diálogos) */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Preloader: cuenta corta y se desvanece ---------- */
  function initPreloader() {
    var preloader = document.getElementById("preloader");
    if (!preloader) return;
    var count = preloader.querySelector("[data-count]");
    var done = false;

    function finish() {
      if (done) return;
      done = true;
      if (count) count.textContent = "100";
      preloader.classList.add("is-done");
      setTimeout(function () { preloader.hidden = true; }, 700);
    }

    if (reduceMotion || !count) { finish(); return; }
    var start = performance.now();
    var duration = 700;
    (function tick(now) {
      var p = Math.min(1, (now - start) / duration);
      count.textContent = String(Math.round(p * 100));
      if (p < 1) requestAnimationFrame(tick);
      else finish();
    })(start);
    setTimeout(finish, 2500); // por si requestAnimationFrame queda en pausa (pestaña oculta)
  }

  /* ---------- Hero: frases que se tipean ---------- */
  var PHRASES = [
    { a: "Tu negocio,", em: "abierto", b: "las 24 horas." },
    { a: "Una web que", em: "responde", b: "por vos." },
    { a: "Toda gran web", em: "empieza", b: "con una charla." }
  ];
  var STEP = 0.06; // segundos por letra

  function initTypewriter() {
    var box = document.querySelector("[data-typewriter]");
    if (!box) return;
    var l1 = box.querySelector(".type__l1");
    var l2 = box.querySelector(".type__l2");
    var index = 0;

    function render(p) {
      var n1 = (p.a + " " + p.em).length;
      var n2 = p.b.length;
      l1.textContent = p.a + " ";
      var em = document.createElement("em");
      em.textContent = p.em;
      l1.appendChild(em);
      l2.textContent = p.b;
      l1.style.width = (n1 + 0.4) + "ch"; // margen para la cursiva
      l2.style.width = n2 + "ch";
      box.style.setProperty("--n1", n1);
      box.style.setProperty("--n2", n2);
      box.style.setProperty("--d1", (n1 * STEP).toFixed(2) + "s");
      box.style.setProperty("--d2", (n2 * STEP).toFixed(2) + "s");
      // Reinicia la animación de tipeo
      box.classList.remove("is-typing");
      void box.offsetWidth;
      box.classList.add("is-typing");
    }

    render(PHRASES[0]);
    if (reduceMotion) return;
    setInterval(function () {
      if (document.hidden) return;
      index = (index + 1) % PHRASES.length;
      render(PHRASES[index]);
    }, 5200);
  }

  /* ---------- Manifiesto: cada palabra se ilumina al hacer scroll ---------- */
  function initManifesto() {
    var el = document.querySelector("[data-words]");
    if (!el) return;
    var words = el.textContent.trim().split(/\s+/);
    var label = el.textContent.trim();
    el.textContent = "";
    el.setAttribute("aria-label", label);
    var n = words.length;
    words.forEach(function (word, i) {
      var span = document.createElement("span");
      span.className = "w";
      span.setAttribute("aria-hidden", "true");
      var a = 12 + (i / n) * 36;
      span.style.setProperty("--a", a.toFixed(1) + "%");
      span.style.setProperty("--b", (a + 8).toFixed(1) + "%");
      span.textContent = word;
      el.appendChild(span);
      if (i < n - 1) el.appendChild(document.createTextNode(" "));
    });
  }

  /* ---------- Horario de atención (hora de Argentina) ---------- */
  function initStatus() {
    var text = document.querySelector("[data-status]");
    var dot = document.querySelector("[data-status-dot]");
    if (!text || !dot) return;

    function argentinaNow() {
      try {
        var parts = new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Argentina/Buenos_Aires",
          weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
        }).formatToParts(new Date());
        var get = function (type) {
          for (var i = 0; i < parts.length; i++) if (parts[i].type === type) return parts[i].value;
          return "";
        };
        var days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
        return { day: days[get("weekday")], minutes: parseInt(get("hour"), 10) * 60 + parseInt(get("minute"), 10) };
      } catch (e) {
        // Argentina usa UTC-3 todo el año
        var d = new Date(Date.now() - 3 * 3600 * 1000);
        return { day: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
      }
    }

    function isOpen(now) {
      var m = now.minutes;
      if (now.day >= 1 && now.day <= 5) return m >= 480 && m < 1260;
      if (now.day === 6) return (m >= 480 && m < 690) || (m >= 960 && m < 1260);
      return false;
    }

    function update() {
      var open = isOpen(argentinaNow());
      text.textContent = open ? "Abierto ahora · respondemos en 30–60 min" : "Cerrado ahora · te respondemos apenas abramos";
      dot.classList.toggle("is-open", open);
      dot.classList.toggle("is-closed", !open);
    }

    update();
    setInterval(update, 60000);
  }

  /* ---------- Diálogos legales ---------- */
  function initDialogs() {
    var triggers = document.querySelectorAll("[data-dialog-open]");
    Array.prototype.forEach.call(triggers, function (trigger) {
      trigger.addEventListener("click", function () {
        var dialog = document.getElementById(trigger.getAttribute("data-dialog-open"));
        if (!dialog || typeof dialog.showModal !== "function") return;
        dialog.returnFocusTo = trigger;
        if (!dialog.open) dialog.showModal();
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll("dialog"), function (dialog) {
      Array.prototype.forEach.call(dialog.querySelectorAll("[data-dialog-close]"), function (closer) {
        closer.addEventListener("click", function () { dialog.close(); });
      });
      dialog.addEventListener("click", function (event) {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener("close", function () {
        var trigger = dialog.returnFocusTo;
        dialog.returnFocusTo = null;
        if (trigger && typeof trigger.focus === "function") trigger.focus();
      });
    });
  }

  function init() {
    initPreloader();
    initTypewriter();
    initManifesto();
    initStatus();
    initDialogs();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
