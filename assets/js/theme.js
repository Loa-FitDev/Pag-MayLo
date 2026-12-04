/* LyM Desarrollo Web · comportamiento del sitio
   Compartido por index.html y proyect/salon-belleza/index.html:
   cada bloque comprueba que sus elementos existan antes de usarlos. */
(function () {
  "use strict";

  var root = document.documentElement;
  var STORAGE_KEY = "color-theme";
  var reducedMotion = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  function prefersReducedMotion() {
    return !!(reducedMotion && reducedMotion.matches);
  }

  /* ---------- Tema (clase .dark en <html>, clave color-theme) ---------- */
  function readStoredTheme() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  function storeTheme(value) {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      /* almacenamiento no disponible: el tema sólo dura esta visita */
    }
  }

  function isDark() {
    return root.classList.contains("dark");
  }

  function syncThemeSwitches() {
    var switches = document.querySelectorAll(".theme-switch");
    for (var i = 0; i < switches.length; i++) {
      switches[i].setAttribute("aria-pressed", isDark() ? "true" : "false");
    }
  }

  function applyTheme(dark) {
    root.classList.toggle("dark", dark);
    syncThemeSwitches();
  }

  function initTheme() {
    var stored = readStoredTheme();
    var systemDark = window.matchMedia
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;

    if (stored === "dark" || stored === "light") {
      applyTheme(stored === "dark");
    } else {
      applyTheme(!!(systemDark && systemDark.matches));
    }

    if (systemDark && typeof systemDark.addEventListener === "function") {
      systemDark.addEventListener("change", function (event) {
        var current = readStoredTheme();
        if (current !== "dark" && current !== "light") {
          applyTheme(event.matches);
        }
      });
    }

    var switches = document.querySelectorAll(".theme-switch");
    for (var i = 0; i < switches.length; i++) {
      switches[i].addEventListener("click", function () {
        var next = !isDark();
        applyTheme(next);
        storeTheme(next ? "dark" : "light");
      });
    }
  }

  /* ---------- Menú móvil ---------- */
  function initMobileMenu() {
    var button = document.getElementById("mobile-menu-btn");
    var menu = document.getElementById("mobile-menu");
    if (!button || !menu) return;

    function setOpen(open) {
      menu.hidden = !open;
      button.setAttribute("aria-expanded", open ? "true" : "false");
      button.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    }

    setOpen(false);

    button.addEventListener("click", function () {
      setOpen(menu.hidden);
    });

    var links = menu.querySelectorAll("a");
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener("click", function () {
        setOpen(false);
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !menu.hidden) {
        setOpen(false);
        button.focus();
      }
    });

    document.addEventListener("click", function (event) {
      if (menu.hidden) return;
      if (!menu.contains(event.target) && !button.contains(event.target)) {
        setOpen(false);
      }
    });
  }

  /* ---------- Modales legales (<dialog>) ---------- */
  function initDialogs() {
    var triggers = document.querySelectorAll("[data-dialog-open]");
    for (var i = 0; i < triggers.length; i++) {
      bindDialogTrigger(triggers[i]);
    }

    var dialogs = document.querySelectorAll("dialog");
    for (var j = 0; j < dialogs.length; j++) {
      bindDialog(dialogs[j]);
    }
  }

  function bindDialogTrigger(trigger) {
    var dialog = document.getElementById(trigger.getAttribute("data-dialog-open"));
    if (!dialog || typeof dialog.showModal !== "function") return;

    trigger.addEventListener("click", function () {
      dialog.returnFocusTo = trigger;
      dialog.showModal();
    });
  }

  function bindDialog(dialog) {
    var closers = dialog.querySelectorAll("[data-dialog-close]");
    for (var i = 0; i < closers.length; i++) {
      closers[i].addEventListener("click", function () {
        dialog.close();
      });
    }

    /* Clic en el fondo (fuera del contenido) cierra */
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });

    /* Escape dispara "cancel" y luego "close"; ambos devuelven el foco */
    dialog.addEventListener("close", function () {
      var trigger = dialog.returnFocusTo;
      if (trigger && typeof trigger.focus === "function") trigger.focus();
      dialog.returnFocusTo = null;
    });
  }

  /* ---------- Preloader: se oculta en window load ---------- */
  function initPreloader() {
    var preloader = document.getElementById("preloader");
    if (!preloader) return;

    var done = false;
    function hide() {
      if (done) return;
      done = true;
      if (prefersReducedMotion()) {
        preloader.hidden = true;
        return;
      }
      preloader.classList.add("is-hidden");
      window.setTimeout(function () {
        preloader.hidden = true;
      }, 350);
    }

    if (document.readyState === "complete") {
      hide();
    } else {
      window.addEventListener("load", hide);
      /* Red de seguridad: nunca más de 3 s de pantalla de carga */
      window.setTimeout(hide, 3000);
    }
  }

  /* Horarios: marca el día de hoy y si estamos atendiendo (hora de Argentina) */
  function initHours() {
    var status = document.getElementById("hours-status");
    var text = document.getElementById("hours-status-text");
    var rows = document.querySelectorAll(".hours__row[data-days]");
    if (!status || !text || !rows.length || !window.Intl) return;

    var SCHEDULE = {
      1: [[480, 1260]], 2: [[480, 1260]], 3: [[480, 1260]], 4: [[480, 1260]], 5: [[480, 1260]],
      6: [[480, 690], [960, 1260]],
      0: []
    };
    var DAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    var formatter;
    try {
      formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Argentina/Buenos_Aires",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      });
    } catch (e) {
      return;
    }

    function update() {
      var day = null;
      var hour = 0;
      var minute = 0;
      var parts = formatter.formatToParts(new Date());
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === "weekday") day = DAYS[parts[i].value];
        if (parts[i].type === "hour") hour = parseInt(parts[i].value, 10) % 24;
        if (parts[i].type === "minute") minute = parseInt(parts[i].value, 10);
      }
      if (day === null || day === undefined || isNaN(hour) || isNaN(minute)) return;

      var now = hour * 60 + minute;
      var ranges = SCHEDULE[day] || [];
      var open = false;
      for (var r = 0; r < ranges.length; r++) {
        if (now >= ranges[r][0] && now < ranges[r][1]) open = true;
      }

      text.textContent = open ? "Abierto ahora" : "Cerrado ahora";
      status.classList.toggle("is-open", open);
      status.hidden = false;

      for (var k = 0; k < rows.length; k++) {
        var isToday = rows[k].getAttribute("data-days").split(",").indexOf(String(day)) !== -1;
        var dt = rows[k].querySelector("dt");
        var tag = rows[k].querySelector(".hours__today");
        rows[k].classList.toggle("is-today", isToday);
        if (isToday && dt && !tag) {
          tag = document.createElement("span");
          tag.className = "hours__today";
          tag.textContent = "Hoy";
          dt.appendChild(tag);
        } else if (!isToday && tag) {
          tag.parentNode.removeChild(tag);
        }
      }
    }

    update();
    window.setInterval(update, 60000);
  }

  /* ---------- Utilidades DOM: createElement y textContent ---------- */
  var SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function svgIcon(className, pathData) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", className);
    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", pathData);
    svg.appendChild(path);
    return svg;
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function normalizeText(value) {
    var text = String(value).toLowerCase();
    if (typeof text.normalize === "function") {
      text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
    return text.replace(/\s+/g, " ");
  }

  /* ---------- Preguntas frecuentes ----------
     El HTML trae las 9 preguntas con sus respuestas visibles (sin JS).
     Acá se convierten en pestañas + panel de detalle (pantallas anchas)
     y en acordeón animado (pantallas angostas), con buscador. */
  function initFaq() {
    var app = document.getElementById("faq-app");
    var list = document.getElementById("faq-list");
    var tablist = document.getElementById("faq-tabs");
    var pill = document.getElementById("faq-pill");
    var panel = document.getElementById("faq-panel");
    var paneBody = document.getElementById("faq-pane-body");
    var pos = document.getElementById("faq-pos");
    var progress = document.getElementById("faq-progress");
    var prevBtn = document.getElementById("faq-prev");
    var nextBtn = document.getElementById("faq-next");
    var searchBox = document.getElementById("faq-search-box");
    var search = document.getElementById("faq-search");
    var searchClear = document.getElementById("faq-search-clear");
    var count = document.getElementById("faq-count");
    var empty = document.getElementById("faq-empty");
    var emptyText = document.getElementById("faq-empty-text");
    var emptyClear = document.getElementById("faq-empty-clear");
    if (!app || !list || !tablist || !pill || !panel || !paneBody || !pos || !progress ||
        !prevBtn || !nextBtn || !searchBox || !search || !searchClear || !count ||
        !empty || !emptyText || !emptyClear) return;

    var nodes = list.querySelectorAll(".faq-item");
    if (!nodes.length) return;

    var items = [];
    for (var n = 0; n < nodes.length; n++) {
      var heading = nodes[n].querySelector(".faq-item__q");
      var region = nodes[n].querySelector(".faq-item__panel");
      var answer = nodes[n].querySelector(".faq-answer");
      /* Si el marcado no es el esperado, la lista estática queda como está */
      if (!heading || !region || !answer) return;
      items.push({
        node: nodes[n],
        heading: heading,
        region: region,
        answer: answer,
        question: heading.textContent.replace(/\s+/g, " ").trim(),
        haystack: normalizeText(nodes[n].textContent)
      });
    }

    var total = items.length;
    var tabs = [];
    var accButtons = [];
    var state = { sel: 0, open: -1, visible: [] };
    for (var v = 0; v < total; v++) state.visible.push(v);

    /* Pestañas (lista maestra) */
    items.forEach(function (item, i) {
      var tab = el("button", "faq-tab");
      tab.type = "button";
      tab.id = "faq-tab-" + i;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", "faq-panel");
      tab.setAttribute("aria-selected", i === 0 ? "true" : "false");
      tab.tabIndex = i === 0 ? 0 : -1;
      var dia = el("span", "faq-dia");
      dia.setAttribute("aria-hidden", "true");
      var num = el("span", "faq-tab__num", pad2(i + 1));
      num.setAttribute("aria-hidden", "true");
      tab.appendChild(dia);
      tab.appendChild(num);
      tab.appendChild(el("span", null, item.question));
      tab.addEventListener("click", function () {
        select(i);
      });
      tablist.appendChild(tab);
      tabs.push(tab);
    });

    /* Acordeón: el título de cada tarjeta pasa a ser un botón */
    items.forEach(function (item, i) {
      var button = el("button", "faq-acc-btn");
      button.type = "button";
      button.id = "faq-q-" + i;
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-controls", "faq-a-" + i);
      var dia = el("span", "faq-dia");
      dia.setAttribute("aria-hidden", "true");
      button.appendChild(dia);
      button.appendChild(el("span", null, item.question));
      button.appendChild(svgIcon("faq-chev", "M6 9l6 6 6-6"));
      clearNode(item.heading);
      item.heading.appendChild(button);

      item.region.id = "faq-a-" + i;
      item.region.setAttribute("role", "region");
      item.region.setAttribute("aria-labelledby", "faq-q-" + i);
      button.addEventListener("click", function () {
        toggleAccordion(i);
      });
      accButtons.push(button);
    });

    function syncTabs() {
      for (var i = 0; i < tabs.length; i++) {
        var on = i === state.sel;
        tabs[i].setAttribute("aria-selected", on ? "true" : "false");
        tabs[i].tabIndex = on ? 0 : -1;
      }
    }

    function toggleAccordion(i) {
      state.open = state.open === i ? -1 : i;
      for (var j = 0; j < items.length; j++) {
        var on = j === state.open;
        items[j].node.classList.toggle("is-open", on);
        accButtons[j].setAttribute("aria-expanded", on ? "true" : "false");
      }
      /* Mantiene la misma pregunta elegida si se pasa a pantalla ancha */
      if (state.open !== -1 && state.open !== state.sel) {
        state.sel = state.open;
        syncTabs();
        placePill();
        renderPane();
      }
    }

    /* Píldora que se desliza hasta la pestaña elegida */
    function placePill() {
      var tab = tabs[state.sel];
      if (!tab || tab.hidden || !state.visible.length || !tab.offsetHeight) {
        pill.classList.add("is-hidden");
        return;
      }
      pill.classList.remove("is-hidden");
      pill.style.transform = "translateY(" + tab.offsetTop + "px)";
      pill.style.height = tab.offsetHeight + "px";
    }

    function updateNav() {
      var index = state.visible.indexOf(state.sel);
      var has = state.visible.length > 0;
      prevBtn.disabled = !has || index <= 0;
      nextBtn.disabled = !has || index === -1 || index >= state.visible.length - 1;
    }

    var paneShowsEmpty = false;

    function renderPane() {
      clearNode(paneBody);
      clearNode(pos);
      paneShowsEmpty = state.visible.length === 0;
      if (paneShowsEmpty) {
        var box = el("div", "faq-pane__empty");
        var big = el("span", "faq-pane__big-dia");
        big.setAttribute("aria-hidden", "true");
        box.appendChild(big);
        box.appendChild(el("p", null, "Probá con otras palabras, como «tiempo» o «reunión»."));
        paneBody.appendChild(box);
        pos.appendChild(el("b", null, "00"));
        pos.appendChild(document.createTextNode(" / " + pad2(total)));
        progress.style.width = "0%";
        panel.removeAttribute("aria-labelledby");
        panel.setAttribute("aria-label", "Sin resultados");
      } else {
        var item = items[state.sel];
        paneBody.appendChild(el("h3", "faq-pane__title", item.question));
        paneBody.appendChild(item.answer.cloneNode(true));
        pos.appendChild(el("b", null, pad2(state.sel + 1)));
        pos.appendChild(document.createTextNode(" / " + pad2(total)));
        progress.style.width = ((state.sel + 1) / total) * 100 + "%";
        panel.setAttribute("aria-labelledby", "faq-tab-" + state.sel);
        panel.removeAttribute("aria-label");
      }
      updateNav();
    }

    /* Transición del panel: sale con desenfoque y entra la nueva respuesta */
    var exiting = null;
    var direction = 1;

    function swapPane() {
      if (prefersReducedMotion() || typeof paneBody.animate !== "function" || !paneBody.offsetHeight) {
        renderPane();
        return;
      }
      if (exiting) return; /* ya hay una salida en curso: al terminar muestra el estado actual */
      var animation = paneBody.animate([
        { opacity: 1, transform: "none", filter: "blur(0px)" },
        { opacity: 0, transform: "translateY(" + -10 * direction + "px)", filter: "blur(6px)" }
      ], { duration: 140, easing: "ease-in", fill: "forwards" });
      exiting = animation;
      var done = false;

      function finish() {
        if (done) return;
        done = true;
        exiting = null;
        renderPane();
        animation.cancel();
        paneBody.animate([
          { opacity: 0, transform: "translateY(" + 14 * direction + "px)", filter: "blur(8px)" },
          { opacity: 1, transform: "none", filter: "blur(0px)" }
        ], { duration: 360, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
      }

      animation.onfinish = finish;
      /* Red de seguridad si el navegador frena la animación */
      window.setTimeout(finish, 220);
    }

    function select(i, options) {
      options = options || {};
      var previous = state.sel;
      direction = i >= previous ? 1 : -1;
      state.sel = i;
      syncTabs();
      if (options.focus) tabs[i].focus();
      placePill();
      if (previous !== i || options.force) swapPane();
    }

    /* Teclado: flechas, Inicio y Fin sobre las pestañas visibles */
    tablist.addEventListener("keydown", function (event) {
      var visible = state.visible;
      if (!visible.length) return;
      var index = visible.indexOf(state.sel);
      var target = null;
      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        target = visible[(index + 1) % visible.length];
      } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        target = visible[(index - 1 + visible.length) % visible.length];
      } else if (event.key === "Home") {
        target = visible[0];
      } else if (event.key === "End") {
        target = visible[visible.length - 1];
      }
      if (target === null || target === undefined) return;
      event.preventDefault();
      select(target, { focus: true });
    });

    prevBtn.addEventListener("click", function () {
      var index = state.visible.indexOf(state.sel);
      if (index > 0) select(state.visible[index - 1]);
    });

    nextBtn.addEventListener("click", function () {
      var index = state.visible.indexOf(state.sel);
      if (index !== -1 && index < state.visible.length - 1) select(state.visible[index + 1]);
    });

    /* Buscador */
    function setCount(query, shown) {
      if (!query) count.textContent = total + " preguntas";
      else if (shown === 0) count.textContent = "Sin resultados";
      else count.textContent = shown + " de " + total + " preguntas";
    }

    function applyFilter() {
      var raw = search.value;
      var query = normalizeText(raw.trim());
      state.visible = [];
      for (var i = 0; i < items.length; i++) {
        var match = !query || items[i].haystack.indexOf(query) !== -1;
        tabs[i].hidden = !match;
        items[i].node.hidden = !match;
        if (match) state.visible.push(i);
      }
      var shown = state.visible.length;
      searchClear.hidden = raw.length === 0;
      setCount(query, shown);
      empty.hidden = shown !== 0;
      emptyText.textContent = shown === 0 ? "No hay preguntas que coincidan con «" + raw.trim() + "»" : "";

      if (shown && state.visible.indexOf(state.sel) === -1) {
        select(state.visible[0], { force: true });
        return;
      }
      placePill();
      if ((shown === 0) !== paneShowsEmpty) swapPane();
      else updateNav();
    }

    function clearSearch() {
      search.value = "";
      applyFilter();
      search.focus();
    }

    search.addEventListener("input", applyFilter);
    search.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && search.value) {
        event.preventDefault();
        clearSearch();
      }
    });
    searchClear.addEventListener("click", clearSearch);
    emptyClear.addEventListener("click", clearSearch);

    /* Mostrar la versión interactiva */
    app.classList.add("is-enhanced");
    searchBox.hidden = false;
    count.hidden = false;
    tablist.hidden = false;
    panel.hidden = false;
    setCount("", total);
    renderPane();
    placePill();

    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          tablist.classList.add("is-ready");
        });
      });
    } else {
      tablist.classList.add("is-ready");
    }
    if (typeof window.ResizeObserver === "function") {
      new window.ResizeObserver(placePill).observe(tablist);
    }
    window.addEventListener("resize", placePill);
  }

  /* ---------- Vidrio de Contacto: la luz sigue al puntero ---------- */
  function initGlass() {
    var panels = document.querySelectorAll(".glass");
    if (!panels.length || !window.requestAnimationFrame) return;

    for (var i = 0; i < panels.length; i++) {
      bindGlass(panels[i]);
    }
  }

  function bindGlass(panel) {
    var frame = 0;
    var x = 0;
    var y = 0;

    function paint() {
      frame = 0;
      panel.style.setProperty("--mx", x + "px");
      panel.style.setProperty("--my", y + "px");
    }

    panel.addEventListener("pointermove", function (event) {
      if (event.pointerType === "touch" || prefersReducedMotion()) return;
      var rect = panel.getBoundingClientRect();
      x = Math.round(event.clientX - rect.left);
      y = Math.round(event.clientY - rect.top);
      if (!frame) {
        frame = window.requestAnimationFrame(paint);
      }
    });
  }

  function init() {
    initTheme();
    initMobileMenu();
    initDialogs();
    initPreloader();
    initHours();
    initFaq();
    initGlass();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
