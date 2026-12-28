/* LyM Desarrollo Web: páginas de servicio (/sistemas-de-gestion/, /paginas-web/, /apps/, …).
   site.js ya maneja el menú, el idioma, los diálogos, el cursor y el pie; acá sólo va lo propio de estas páginas.
   Sin JS todo se lee igual: las pantallas quedan quietas y las preguntas son desplegables nativos. */
(function () {
  "use strict";

  var html = document.documentElement;
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  var RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- La pantalla grande se achica entera para entrar en su columna ---------- */
  function initFit() {
    var fits = $$("[data-fit]");
    if (!fits.length) return;
    function fit() {
      fits.forEach(function (el) {
        var w = parseFloat(el.getAttribute("data-fit")) || el.scrollWidth, room = el.parentNode.clientWidth;
        if (!w || !room) return;
        el.style.zoom = Math.min(1, room / (w + 12));
      });
    }
    fit();
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe(document.body);
    else window.addEventListener("resize", fit);
  }

  /* ---------- Las pantallas se mueven sólo mientras están a la vista (con movimiento reducido, quietas) ---------- */
  function initLive() {
    var els = $$("[data-svc-live]");
    if (!els.length || RM || !("IntersectionObserver" in window)) return;
    html.classList.add("svc-io");
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle("is-live", e.isIntersecting); });
    }, { threshold: 0.15 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------- "Comentarios" en el menú: la misma regla que la principal (sólo si hay enlace para comentar) ---------- */
  var withCom = false;
  function menuNums() { $$(".menu__list li:not([hidden]) a > .mono").forEach(function (n, i) { n.textContent = pad(i + 1); }); }
  function initComNav() {
    var data = window.LYM_RESENAS;
    withCom = !!(data && typeof data.resenar === "string" && /^https:\/\//i.test(data.resenar.trim()));
    if (!withCom) return;
    $$("[data-com-nav]").forEach(function (el) { el.hidden = false; });
    menuNums();
  }

  function boot() {
    initFit();
    initLive();
    initComNav();
    // Las traducciones del menú traen su número fijo: se vuelven a contar sobre las entradas visibles
    if (window.I18N) window.I18N.on(function () { if (withCom) menuNums(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
