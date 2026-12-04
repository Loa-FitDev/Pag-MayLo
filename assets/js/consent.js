/* LyM Desarrollo Web · consentimiento de cookies
   Google Tag Manager y Microsoft Clarity sólo se cargan después de
   "Aceptar". La elección se guarda en localStorage ("lym-consent"):
   "granted" carga ambos, "denied" no carga nada. Sin elección, se
   muestra el aviso (#cookie-banner). Si falta algún elemento, el
   script no hace nada con él y no lanza errores. */
(function () {
  "use strict";

  var STORAGE_KEY = "lym-consent";
  var GRANTED = "granted";
  var DENIED = "denied";
  var GTM_ID = "GTM-WWSJHZX4";
  var CLARITY_ID = "v6ou9jb6uu";

  var loaded = { gtm: false, clarity: false };
  var returnFocusTo = null;

  /* ---------- Almacenamiento ---------- */
  function readChoice() {
    try {
      var value = localStorage.getItem(STORAGE_KEY);
      return value === GRANTED || value === DENIED ? value : null;
    } catch (e) {
      return null;
    }
  }

  function storeChoice(value) {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      /* almacenamiento no disponible: la elección sólo dura esta visita */
    }
  }

  /* ---------- Carga de terceros (cada uno como máximo una vez) ---------- */
  function appendScript(src) {
    var script = document.createElement("script");
    script.async = true;
    script.src = src;
    var parent = document.head || document.documentElement;
    parent.appendChild(script);
  }

  function loadGtm() {
    if (loaded.gtm) return;
    loaded.gtm = true;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
    appendScript("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(GTM_ID));
  }

  function loadClarity() {
    if (loaded.clarity) return;
    loaded.clarity = true;
    window.clarity =
      window.clarity ||
      function () {
        (window.clarity.q = window.clarity.q || []).push(arguments);
      };
    appendScript("https://www.clarity.ms/tag/" + encodeURIComponent(CLARITY_ID));
  }

  function loadTrackers() {
    loadGtm();
    loadClarity();
  }

  /* Al revocar: borra las cookies propias de Google Analytics y Clarity
     (mejor esfuerzo; las del dominio del proveedor quedan en su sitio). */
  function clearTrackerCookies() {
    var pattern = /^(_ga(_.*)?|_gid|_gat(_.*)?|_gcl_.*|_clck|_clsk)$/;
    var host = window.location.hostname;
    var domains = ["", host, "." + host];
    var parts = host.split(".");
    if (parts.length > 2) domains.push("." + parts.slice(-3).join("."), "." + parts.slice(-2).join("."));

    var cookies;
    try {
      cookies = document.cookie ? document.cookie.split(";") : [];
    } catch (e) {
      return;
    }

    for (var i = 0; i < cookies.length; i++) {
      var name = cookies[i].split("=")[0].trim();
      if (!pattern.test(name)) continue;
      for (var j = 0; j < domains.length; j++) {
        var domain = domains[j] ? "; domain=" + domains[j] : "";
        document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + domain;
      }
    }
  }

  /* ---------- Aviso ---------- */
  function getBanner() {
    return document.getElementById("cookie-banner");
  }

  function showBanner(focus) {
    var banner = getBanner();
    if (!banner) return;
    banner.hidden = false;
    if (focus && typeof banner.focus === "function") banner.focus();
  }

  function hideBanner() {
    var banner = getBanner();
    if (!banner) return;
    var hadFocus = banner.contains(document.activeElement);
    banner.hidden = true;
    if (hadFocus && returnFocusTo && typeof returnFocusTo.focus === "function") {
      returnFocusTo.focus();
    }
    returnFocusTo = null;
  }

  function choose(value) {
    var previous = readChoice();
    storeChoice(value);
    hideBanner();

    if (value === GRANTED) {
      loadTrackers();
      return;
    }

    /* Pasar de aceptado a rechazado: recargar para que los rastreadores
       ya cargados dejen de funcionar. */
    if (previous === GRANTED || loaded.gtm || loaded.clarity) {
      clearTrackerCookies();
      window.location.reload();
    }
  }

  function init() {
    var banner = getBanner();
    if (banner) {
      var buttons = banner.querySelectorAll("[data-consent-choice]");
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].addEventListener("click", function (event) {
          var value = event.currentTarget.getAttribute("data-consent-choice");
          if (value === GRANTED || value === DENIED) choose(value);
        });
      }
    }

    var openers = document.querySelectorAll("[data-cookie-preferences]");
    for (var j = 0; j < openers.length; j++) {
      openers[j].addEventListener("click", function (event) {
        returnFocusTo = event.currentTarget;
        showBanner(true);
      });
    }

    var choice = readChoice();
    if (choice === GRANTED) {
      loadTrackers();
    } else if (choice === null) {
      showBanner(false);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
