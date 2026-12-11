/* Marco's Barberhouse – oldal szkript
   menü, görgetési animációk (megjelenés, zoom, vízszintes galéria, futó sáv, lépések),
   galéria-szűrő és nagyító, üzenetküldő űrlap */
(function () {
  "use strict";
  var d = document;
  var html = d.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var vh = window.innerHeight;
  var vw = window.innerWidth;

  /* ---------- Mobilmenü ---------- */
  var toggle = d.querySelector(".nav-toggle");
  var nav = d.getElementById("fomenu");
  var setOpen = function (open) {
    if (!toggle) return;
    toggle.setAttribute("aria-expanded", String(open));
    html.classList.toggle("nav-open", open);
  };
  if (toggle && nav) {
    toggle.addEventListener("click", function () { setOpen(toggle.getAttribute("aria-expanded") !== "true"); });
    d.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && html.classList.contains("nav-open")) { setOpen(false); toggle.focus(); }
    });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
  }

  /* ---------- Megjelenés görgetéskor ---------- */
  var reveals = d.querySelectorAll("[data-reveal]");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ---------- Elemek, amiket a görgetés mozgat ---------- */
  var hdr = d.querySelector(".hdr");
  var bar = d.querySelector(".progress__bar");
  var dock = d.querySelector(".dock");
  var badge = d.querySelector("[data-spin]");
  var heroText = d.querySelector(".hero__text");
  var zooms = Array.prototype.slice.call(d.querySelectorAll("[data-zoom]"));
  var zoomVisible = new Set();
  if ("IntersectionObserver" in window && !reduce) {
    var zio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.isIntersecting ? zoomVisible.add(en.target) : zoomVisible.delete(en.target); });
      request();
    });
    zooms.forEach(function (el) { zio.observe(el); });
  }

  /* Vízszintes galéria: a függőleges görgetés oldalra mozgatja a képsort */
  var hs = d.querySelector("[data-hscroll]");
  var hsTrack = hs && hs.querySelector("[data-hscroll-track]");
  var hsBar = hs && hs.querySelector("[data-hscroll-bar]");
  var hsDist = 0;
  var wide = window.matchMedia("(min-width: 900px)");
  var setupHs = function () {
    if (!hs || !hsTrack) return;
    hs.classList.remove("is-pinned");
    hs.style.removeProperty("--hs-h");
    hsTrack.style.removeProperty("--hs-x");
    if (reduce || !wide.matches) { hsDist = 0; return; }
    hs.classList.add("is-pinned");
    var pad = hsTrack.getBoundingClientRect().left;
    hsDist = Math.max(0, hsTrack.scrollWidth - (vw - 2 * pad));
    if (hsDist < 40) { hs.classList.remove("is-pinned"); hsDist = 0; return; }
    hs.style.setProperty("--hs-h", (hsDist + vh) + "px");
  };

  /* Lépések: a vonal görgetésre kitöltődik */
  var line = d.querySelector("[data-line]");
  var steps = line ? line.querySelectorAll(".step") : [];

  /* Film: képkocka-sorozat vásznon, a görgetés lépteti (assets/img/film/d|m/000.webp …) */
  var filmTick = null;
  var film = d.querySelector("[data-film]");
  if (film && !reduce && "IntersectionObserver" in window && window.HTMLCanvasElement) {
    var fCanvas = film.querySelector(".film__canvas");
    var fCtx = fCanvas.getContext("2d");
    var fCount = Number(film.getAttribute("data-count"));
    var fBase = film.getAttribute("data-base");
    var fCaps = film.querySelectorAll(".film__caps li");
    var fMeter = film.querySelector(".film__meter");
    var portrait = window.matchMedia("(max-aspect-ratio: 4/5)");
    var fFrames = [], fSet = null, fShown = -1, fWant = 0, fNear = false, fGen = 0;
    film.classList.add("is-live");

    var pad3 = function (n) { return ("00" + n).slice(-3); };
    var sizeCanvas = function () {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      fCanvas.width = Math.round(fCanvas.clientWidth * dpr);
      fCanvas.height = Math.round(fCanvas.clientHeight * dpr);
      fShown = -1;
    };
    var paint = function (idx) {
      // a legközelebbi már betöltött kockát rajzolja
      var img = null;
      for (var k = 0; k < fCount && !img; k++) img = fFrames[idx - k] || fFrames[idx + k] || null;
      if (!img || img === fShown) return;
      fShown = img;
      var cw = fCanvas.width, ch = fCanvas.height;
      var s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      var w = img.naturalWidth * s, h = img.naturalHeight * s;
      fCtx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
      film.classList.add("is-drawn");
    };
    var loadSet = function () {
      var s = portrait.matches ? "m" : "d";
      if (s === fSet) return;
      fSet = s; fFrames = new Array(fCount); fShown = -1; fGen++;
      var gen = fGen, order = [], seen = {};
      [8, 4, 2, 1].forEach(function (step) {
        for (var i = 0; i < fCount; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); }
      });
      var next = 0, active = 0;
      var pump = function () {
        while (active < 6 && next < order.length) {
          (function (i) {
            active++;
            var im = new Image();
            im.decoding = "async";
            im.onload = function () {
              active--;
              if (gen !== fGen) return;
              fFrames[i] = im;
              if (Math.abs(i - fWant) <= 8) paint(fWant);
              pump();
            };
            im.onerror = function () { active--; pump(); };
            im.src = fBase + s + "/" + pad3(i) + ".webp";
          })(order[next++]);
        }
      };
      pump();
    };
    new IntersectionObserver(function (en) {
      if (en[0].isIntersecting && !fNear) { fNear = true; sizeCanvas(); loadSet(); request(); }
    }, { rootMargin: "150% 0px" }).observe(film);
    window.addEventListener("resize", function () { if (fNear) { sizeCanvas(); loadSet(); paint(fWant); } });

    filmTick = function () {
      var r = film.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) return;
      var p = clamp(-r.top / (r.height - vh), 0, 1);
      fWant = Math.round(p * (fCount - 1));
      if (fNear) paint(fWant);
      if (fMeter) fMeter.style.setProperty("--fp", p.toFixed(4));
      var on = 0;
      for (var c = 0; c < fCaps.length; c++) if (p >= Number(fCaps[c].getAttribute("data-from"))) on = c;
      for (c = 0; c < fCaps.length; c++) fCaps[c].classList.toggle("is-on", c === on);
    };
  }

  var lastY = window.scrollY;
  var ticking = false;
  var velocity = 0;

  var update = function () {
    ticking = false;
    var y = window.scrollY;
    var dy = y - lastY;
    lastY = y;
    velocity = dy;

    var max = d.documentElement.scrollHeight - vh;
    if (bar) bar.style.setProperty("--p", max > 0 ? (y / max).toFixed(4) : "0");

    if (hdr) {
      hdr.classList.toggle("is-scrolled", y > 10);
      if (!html.classList.contains("nav-open")) {
        if (dy > 4 && y > 400) hdr.classList.add("is-hidden");
        else if (dy < -4 || y < 400) hdr.classList.remove("is-hidden");
      }
    }
    if (dock) dock.classList.toggle("is-on", y > vh * 0.6);

    if (reduce) return;

    if (filmTick) filmTick();
    if (badge) badge.style.setProperty("--s", (y * 0.25).toFixed(1));
    if (heroText && y < vh) {
      heroText.style.transform = "translate3d(0," + (y * 0.18).toFixed(1) + "px,0)";
      heroText.style.opacity = String(clamp(1 - y / (vh * 0.85), 0, 1));
    }

    zoomVisible.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var t = clamp((vh - r.top) / (vh + r.height), 0, 1);
      var im = el.querySelector("img");
      if (im) im.style.setProperty("--z", (1.14 - 0.14 * t).toFixed(4));
    });

    if (hsDist && hs) {
      var hr = hs.getBoundingClientRect();
      var hp = clamp(-hr.top / (hr.height - vh), 0, 1);
      hsTrack.style.setProperty("--hs-x", (-hp * hsDist).toFixed(1) + "px");
      if (hsBar) hsBar.style.setProperty("--hs-p", hp.toFixed(4));
    }

    if (line) {
      var lr = line.getBoundingClientRect();
      var mark = vh * 0.62;
      line.style.setProperty("--line", clamp((mark - lr.top) / lr.height, 0, 1).toFixed(4));
      for (var i = 0; i < steps.length; i++) {
        var n = steps[i].querySelector(".step__n").getBoundingClientRect();
        steps[i].classList.toggle("is-on", n.top + n.height / 2 <= mark);
      }
    }
  };
  var request = function () { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } };

  setupHs();
  update();
  window.addEventListener("scroll", request, { passive: true });
  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      // mobilon a címsor eltűnése is resize: csak érdemi változásra számolunk újra
      var nw = window.innerWidth, nh = window.innerHeight;
      if (nw === vw && Math.abs(nh - vh) < 120) return;
      vw = nw; vh = nh;
      if (vw >= 1060) setOpen(false);
      setupHs();
      request();
    }, 150);
  });
  window.addEventListener("load", function () { setupHs(); request(); });

  /* ---------- Futó sáv: alapsebesség + a görgetés lendülete ---------- */
  var mq = d.querySelector("[data-marquee]");
  if (mq && !reduce) {
    var mt = mq.querySelector(".marquee__track");
    var mx = 0, dir = -1, boost = 0, last = performance.now(), running = false, half = 0;
    var measure = function () { half = mt.scrollWidth / 2; };
    measure();
    window.addEventListener("load", measure);
    var loop = function (now) {
      if (!running) return;
      var dt = Math.min(64, now - last);
      last = now;
      if (velocity) { dir = velocity > 0 ? -1 : 1; boost = clamp(boost + Math.abs(velocity) * 0.06, 0, 14); velocity = 0; }
      boost *= 0.94;
      mx += dir * (0.045 * dt + boost);
      if (half) { if (mx <= -half) mx += half; if (mx > 0) mx -= half; }
      mt.style.transform = "translate3d(" + mx.toFixed(2) + "px,0,0)";
      requestAnimationFrame(loop);
    };
    new IntersectionObserver(function (en) {
      running = en[0].isIntersecting;
      if (running) { last = performance.now(); requestAnimationFrame(loop); }
    }).observe(mq);
  }

  /* ---------- Galéria: szűrő és nagyító ---------- */
  var gal = d.querySelector("[data-gallery]");
  if (gal) {
    var items = Array.prototype.slice.call(gal.querySelectorAll(".gal__item"));
    var chips = d.querySelectorAll("[data-filter]");
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var f = chip.getAttribute("data-filter");
        chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
        items.forEach(function (it) {
          var show = f === "all" || it.getAttribute("data-who") === f;
          if (show) {
            it.hidden = false;
            it.classList.add("is-in");
            requestAnimationFrame(function () { it.classList.remove("is-out"); });
          } else if (!it.hidden) {
            it.classList.add("is-out");
            setTimeout(function () { if (it.classList.contains("is-out")) it.hidden = true; }, reduce ? 0 : 320);
          }
        });
      });
    });

    var lb = d.querySelector(".lb");
    if (lb && typeof lb.showModal === "function") {
      var lbImg = lb.querySelector(".lb__img");
      var lbCap = lb.querySelector(".lb__cap");
      var cur = 0;
      var visible = function () { return items.filter(function (it) { return !it.hidden && !it.classList.contains("is-out"); }); };
      var show = function (idx) {
        var list = visible();
        if (!list.length) return;
        cur = (idx + list.length) % list.length;
        var btn = list[cur].querySelector(".gal__btn");
        var thumb = btn.querySelector("img");
        lbImg.src = btn.getAttribute("data-full");
        lbImg.alt = thumb.alt;
        lbCap.textContent = btn.getAttribute("data-caption");
      };
      items.forEach(function (it) {
        it.querySelector(".gal__btn").addEventListener("click", function () {
          show(visible().indexOf(it));
          lb.showModal();
        });
      });
      lb.querySelector(".lb__close").addEventListener("click", function () { lb.close(); });
      lb.querySelector(".lb__prev").addEventListener("click", function () { show(cur - 1); });
      lb.querySelector(".lb__next").addEventListener("click", function () { show(cur + 1); });
      lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lb__in")) lb.close(); });
      lb.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") show(cur - 1);
        if (e.key === "ArrowRight") show(cur + 1);
      });
      var sx = null;
      lb.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
      lb.addEventListener("touchend", function (e) {
        if (sx === null) return;
        var dx = e.changedTouches[0].clientX - sx;
        if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
        sx = null;
      });
    }
  }

  /* ---------- Üzenetküldő űrlap → MM Digital űrlapkezelő ---------- */
  var form = d.querySelector("form[data-endpoint]");
  if (form) {
    var ts = form.querySelector('input[name="_ts"]');
    var statusBox = form.querySelector(".form-status");
    var btn = form.querySelector('button[type="submit"]');
    var stamp = function () { if (ts) ts.value = String(Date.now()); };
    stamp();

    var say = function (type, text) {
      statusBox.hidden = false;
      statusBox.className = "form-status is-" + type;
      statusBox.textContent = text;
    };

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ds = form.dataset;
      if (!form.checkValidity()) { say("error", ds.msgInvalid); form.reportValidity(); return; }

      var endpoint = ds.endpoint || "";
      if (!endpoint || endpoint.indexOf("IDE-JON-A-KULCS") !== -1) { say("info", ds.msgDemo); return; }

      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = typeof v === "string" ? v.trim() : ""; });
      // Az üzenet elejére kerül, kinek szól és a telefonszám, hogy a levélben is látszódjon
      data.message =
        "Kinek szól: " + (data.borbely || "Mindegy") + "\n" +
        "Telefonszám: " + (data.phone || "nincs megadva") + "\n\n" +
        data.message;

      var label = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = ds.msgSending;
      statusBox.hidden = true;

      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(data)
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (json) {
            if (res.ok && json && json.ok) { say("ok", ds.msgOk); form.reset(); stamp(); }
            else if (res.status === 429) say("error", ds.msgTooMany);
            else say("error", ds.msgError);
          });
        })
        .catch(function () { say("error", ds.msgError); })
        .then(function () { btn.disabled = false; btn.innerHTML = label; });
    });
  }
})();
