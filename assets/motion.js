/* Murman motion. Section entrances, the seam between sections, smooth scroll, reading progress,
   the journey rail and the page-change helpers. The motion language is written at the top of motion.css.
   Runs once on load and again on every "murman:init" (the preview fires it after each page swap).
   Fails open: nothing is hidden unless this file is running, ScrollTrigger is present and motion is allowed. */
(function () {
  "use strict";
  var win = window, doc = document, root = doc.documentElement;
  var me = doc.currentScript;
  var BASE = me && me.src ? me.src.replace(/[^\/]*$/, "") : "assets/";
  var PREVIEW = !!win.MURMAN_ROUTES;
  var mqReduce = win.matchMedia ? win.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var mqFine = win.matchMedia ? win.matchMedia("(hover: hover) and (pointer: fine)") : { matches: false };
  var reduce = mqReduce.matches;

  var G, ST, lenis = null, lenisAsked = false;
  var runs = 0;                 /* how many times setup has run in this document */
  var triggers = [], tweens = [], timers = [], undo = [], waiting = [], queue = [], flushing = 0;
  var bar = null, barFill = null, barTick = null, barW = 0;

  function libs() { G = win.gsap; ST = win.ScrollTrigger; if (G && ST) { G.registerPlugin(ST); return true; } return false; }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
  function vh() { return win.innerHeight || root.clientHeight; }

  /* ------------------------------------------------------------------ scrolling */

  function headOffset(el) {
    var head = doc.querySelector(".site-head"), h = head ? head.getBoundingClientRect().height : 0;
    var jump = doc.querySelector(".jump");
    if (jump && el && (jump.compareDocumentPosition(el) & 4) && !jump.contains(el)) h += jump.getBoundingClientRect().height;
    return Math.round(h);
  }
  function topOf(el) {
    var y = el.getBoundingClientRect().top + win.pageYOffset - headOffset(el);
    if (!el.matches("section,main")) y -= 16;
    return Math.max(0, Math.round(y));
  }
  /* target: an element or a number of pixels. immediate: no travel (used after a page change). */
  function go(target, immediate) {
    var y = typeof target === "number" ? target : topOf(target);
    if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: !!immediate, force: true }); }
    else win.scrollTo({ top: y, behavior: immediate || reduce ? "instant" : "smooth" });
  }

  function smooth() {
    if (lenisAsked || reduce || !mqFine.matches) return;
    lenisAsked = true;
    var s = doc.createElement("script");
    s.src = BASE + "vendor/lenis.min.js"; s.async = true;
    s.onload = function () {
      if (!win.Lenis || reduce) return;
      try {
        if (libs()) {
          lenis = new win.Lenis({ autoRaf: false, allowNestedScroll: true });
          lenis.on("scroll", ST.update);
          G.ticker.add(function (t) { if (lenis) lenis.raf(t * 1000); });
          G.ticker.lagSmoothing(0);
        } else {
          lenis = new win.Lenis({ autoRaf: true, allowNestedScroll: true });
        }
      } catch (e) { lenis = null; }
    };
    doc.head.appendChild(s);
  }

  /* Same-page links ("#id") travel with the header offset. Preview routes are left to the router. */
  function onClick(e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.hasAttribute("data-anchor")) return;
    var href = a.getAttribute("href");
    if (!href || href.charAt(0) !== "#" || href.length < 2) return;
    var id; try { id = decodeURIComponent(href.slice(1)); } catch (x) { return; }
    if (PREVIEW && win.MURMAN_ROUTES[id] && !a.closest(".mo-rail,.jump")) return;
    var el = doc.getElementById(id);
    if (!el) return;
    e.preventDefault();
    go(el, id === "main");
    if (!PREVIEW) { try { history.pushState(null, "", "#" + id); } catch (x) {} }
    if (!el.hasAttribute("tabindex")) { el.setAttribute("tabindex", "-1"); el.setAttribute("data-mo-target", ""); }
    try { el.focus({ preventScroll: true }); } catch (x) {}
  }

  /* ------------------------------------------------------------------ reading progress */

  function progressBar() {
    var head = doc.querySelector(".site-head");
    if (!head || bar) return;
    bar = doc.createElement("div"); bar.className = "mo-progress"; bar.setAttribute("aria-hidden", "true");
    barFill = doc.createElement("i"); barTick = doc.createElement("b");
    bar.appendChild(barFill); bar.appendChild(barTick); head.appendChild(bar);
  }
  function setProgress(p) {
    if (!barFill) return;
    p = Math.max(0, Math.min(1, p || 0));
    barFill.style.transform = "scaleX(" + p.toFixed(4) + ")";
    barTick.style.transform = "translateX(" + (p * barW - 2).toFixed(1) + "px)";
  }
  function nativeProgress() {
    var max = root.scrollHeight - vh();
    barW = bar ? bar.clientWidth : 0;
    setProgress(max > 0 ? win.pageYOffset / max : 0);
  }

  /* ------------------------------------------------------------------ entrances */

  var SPAN = { letter: 110, rise: 70, row: 60, stmt: 90, step: 220, sheet: 90, unroll: 90, draw: 140, rule: 40 };
  var LIFE = { letter: 900, rise: 900, row: 1050, stmt: 1500, step: 950, sheet: 900, unroll: 900, draw: 1900, rule: 900 };

  /* True when nothing on screen has been painted yet and no page transition is carrying the reader in,
     so blocks already in view may be drawn in without a flash. */
  function freshArrival() {
    if (runs > 0) return false;
    if (PREVIEW) return true;
    try {
      var PO = win.PerformanceObserver;
      if (!PO || !PO.supportedEntryTypes || PO.supportedEntryTypes.indexOf("paint") < 0) return false;
      if (performance.getEntriesByType("paint").length) return false;
      var act = win.navigation && win.navigation.activation;
      var crossDoc = "CSSViewTransitionRule" in win;
      if (crossDoc && act && act.from && act.navigationType !== "reload") return false;
      if (crossDoc && !act && doc.referrer && doc.referrer.indexOf(location.origin) === 0) return false;
      return true;
    } catch (e) { return false; }
  }

  function edge(el, side) {
    var cs = getComputedStyle(el), w = parseFloat(side === "t" ? cs.borderTopWidth : cs.borderBottomWidth) || 0;
    if (w < 0.5 || (side === "t" ? cs.borderTopStyle : cs.borderBottomStyle) === "none") return null;
    return { side: side, w: w, c: side === "t" ? cs.borderTopColor : cs.borderBottomColor };
  }

  /* Tag the shapes of a line drawing: strokes that can be drawn, and everything else that fades in after. */
  function prepDrawing(fig) {
    var marks = [];
    $$("svg", fig).forEach(function (svg) {
      if (svg.closest(".walk-fig")) return;
      var shapes = $$("path,line,polyline,polygon,rect,circle,ellipse,text", svg).filter(function (s) {
        if (s.closest("defs,marker,pattern,clipPath,mask,symbol")) return false;
        for (var p = s; p && p !== svg; p = p.parentNode) {
          var cs = getComputedStyle(p);
          if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return false;
        }
        return true;
      });
      if (!shapes.length || shapes.length > 160) return;
      var strokes = [], fades = [];
      shapes.forEach(function (s) {
        var cs = getComputedStyle(s);
        var ok = s.tagName.toLowerCase() !== "text" && "pathLength" in s && cs.stroke && cs.stroke !== "none" && parseFloat(cs.strokeWidth) > 0 &&
          (cs.strokeDasharray === "none" || !cs.strokeDasharray) && (cs.markerEnd === "none" || !cs.markerEnd) &&
          (cs.markerStart === "none" || !cs.markerStart) && !s.hasAttribute("pathLength");
        (ok ? strokes : fades).push(s);
      });
      var step = strokes.length > 1 ? Math.min(45, 420 / (strokes.length - 1)) : 0;
      strokes.forEach(function (s, i) {
        s.setAttribute("pathLength", "1"); s.setAttribute("data-mo-s", "");
        s.style.setProperty("--mo-sd", Math.round(i * step) + "ms");
        marks.push(s);
      });
      var fstep = fades.length > 1 ? Math.min(40, 320 / (fades.length - 1)) : 0;
      fades.forEach(function (s, i) {
        s.setAttribute("data-mo-f", "");
        s.style.setProperty("--mo-sd", Math.round(380 + i * fstep) + "ms");
        marks.push(s);
      });
    });
    return marks;
  }
  function clearDrawing(marks) {
    (marks || []).forEach(function (s) {
      if (s.hasAttribute("data-mo-s")) s.removeAttribute("pathLength");
      s.removeAttribute("data-mo-s"); s.removeAttribute("data-mo-f");
      s.style.removeProperty("--mo-sd");
      if (!s.getAttribute("style")) s.removeAttribute("style");
    });
  }

  function clean(item) {
    var el = item.el;
    el.classList.remove("mo-pre", "mo-run");
    el.removeAttribute("data-mo"); el.removeAttribute("data-mo-edge");
    el.style.removeProperty("--mo-d"); el.style.removeProperty("--mo-rule"); el.style.removeProperty("--mo-rule-w");
    if (!el.getAttribute("style")) el.removeAttribute("style");
    if (!el.getAttribute("class")) el.removeAttribute("class");
    if (item.marks) { clearDrawing(item.marks); item.marks = null; }
  }

  function entrances(main) {
    var allowInView = freshArrival(), H = vh(), order = 0;
    if (typeof WeakSet !== "function") return;
    var claimed = new WeakSet();      /* blocks that already have an entrance */
    var covered = new WeakSet();      /* blocks whose whole inside is hidden by their own entrance */
    var has = function (el) { return claimed.has(el); };
    var skip = function (el) {
      return !el || has(el) || el.hidden || el.closest(".walk,.hero,.jump,.logos,.artefact *,[hidden],.sent,.mo-rail,.mo-seam") ||
        (el.closest(".page-hero") && !el.matches(".page-hero figure"));
    };
    var inside = function (el) { for (var p = el.parentNode; p && p !== main; p = p.parentNode) if (covered.has(p)) return true; return false; };
    var holds = function (el) { var all = el.querySelectorAll("*"); for (var i = 0; i < all.length; i++) if (has(all[i])) return true; return false; };

    /* One unit is a trigger element and the items that enter with it. */
    function unit(trigger, items) {
      items = items.filter(function (it) { return it && it.el; });
      if (!items.length) return;
      items.forEach(function (it) { claimed.add(it.el); if (it.kind !== "rule") covered.add(it.el); });
      var r = trigger.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;             /* not rendered */
      if (r.bottom <= 0) return;                               /* already read past */
      if (r.top < H && !allowInView) return;                   /* already on screen and painted */
      items.forEach(function (it) {
        var el = it.el, sides = it.edge ? [edge(el, it.edge)] : [];
        if (it.kind === "draw") it.marks = prepDrawing(el);
        if (sides[0]) {
          el.setAttribute("data-mo-edge", sides[0].side);
          el.style.setProperty("--mo-rule", sides[0].c); el.style.setProperty("--mo-rule-w", sides[0].w + "px");
        }
        el.setAttribute("data-mo", it.kind);
        el.classList.add("mo-pre");
      });
      var u = { trigger: trigger, items: items, order: order++, span: SPAN[items[0].kind] || 70, done: false };
      waiting.push(u);
      triggers.push(ST.create({ trigger: trigger, start: "top 88%", once: true, onEnter: function () { enqueue(u); } }));
    }
    function each(sel, fn) { $$(sel, main).forEach(function (el) { if (!skip(el) && !inside(el)) fn(el); }); }

    /* line drawings */
    each("figure.draw, .page-hero figure, .ba figure", function (el) { if (el.querySelector("svg")) unit(el, [{ el: el, kind: "draw" }]); else unit(el, [{ el: el, kind: "rise" }]); });
    /* sheets of paper */
    $$(".artefact", main).forEach(function (el) { if (!has(el) && !el.closest(".walk,.hero,[hidden]")) unit(el, [{ el: el, kind: "sheet" }]); });
    /* the statement of returns: top rule, then each dimensioned row */
    each(".stmt", function (el) { if (edge(el, "t")) unit(el, [{ el: el, kind: "rule", edge: "t" }]); });
    each(".stmt-row", function (el) { unit(el, [{ el: el, kind: el.querySelector(".fig > .mo-fig") ? "stmt" : "row", edge: "b" }]); });
    /* schedules */
    each(".sched", function (el) { if (edge(el, "t")) unit(el, [{ el: el, kind: "rule", edge: "t" }]); });
    each(".sched > li, .sched > div", function (el) { unit(el, [{ el: el, kind: "row", edge: "b" }]); });
    each(".gets-row, .gets-duo", function (el) { unit(el, [{ el: el, kind: "row", edge: "t" }]); });
    each(".checks.big", function (el) { if (edge(el, "t")) unit(el, [{ el: el, kind: "rule", edge: "t" }]); });
    each(".checks.big > li", function (el) { unit(el, [{ el: el, kind: "rise" }]); });
    /* steps, tiles, the three moments, proof figures */
    each(".steps > li", function (el) { unit(el, [{ el: el, kind: "step" }]); });
    each(".tiles > .tile, .moments > *, .proof li", function (el) { unit(el, [{ el: el, kind: "rise" }]); });
    /* tables and statements */
    each(".table-wrap", function (el) { unit(el, [{ el: el, kind: "unroll" }]); });
    each(".statement", function (el) { unit(el, [{ el: el, kind: "rise" }]); });   /* it carries a shadow, which a clip would cut */
    /* questions */
    each(".faq", function (el) { if (edge(el, "t")) unit(el, [{ el: el, kind: "rule", edge: "t" }]); });
    each(".faq details", function (el) { unit(el, [{ el: el, kind: "rise" }]); });
    /* cards and boxes */
    each(".plain, .person, .calc-card, .form-card", function (el) { unit(el, [{ el: el, kind: "rise" }]); });
    /* section openings: the heading is lettered, what follows it settles in order */
    each(".sec-head", function (el) {
      var items = [], d = 0;
      Array.prototype.forEach.call(el.children, function (c) {
        if (has(c) || holds(c)) return;
        items.push({ el: c, kind: c.tagName === "H2" ? "letter" : "rise", d: d }); d = Math.min(d + 90, 360);
      });
      claimed.add(el);
      unit(el, items);
    });
    each("h2", function (h) {
      var items = [{ el: h, kind: "letter", d: 0 }], d = 90;
      for (var s = h.nextElementSibling; s; s = s.nextElementSibling) {
        if (s.tagName === "H2") break;
        if (skip(s) || holds(s)) continue;
        items.push({ el: s, kind: "rise", d: d }); d = Math.min(d + 70, 360);
      }
      unit(h, items);
    });
    /* anything else that stands as its own block in a section */
    each(".sec > .wrap > *, .cta-band > .wrap > *", function (el) {
      if (holds(el) || el.querySelector(".walk-fig") || el.matches(".split,.calc,.cost,.faq-grid,.walk")) return;
      unit(el, [{ el: el, kind: "rise" }]);
    });
    each(".sec > .wrap.split > *, .sec > .wrap.calc > *, .sec > .wrap.cost > *, .sec > .wrap.faq-grid > *, .sec > .wrap > .split > *, .sec > .wrap > .cost > *", function (el) {
      if (holds(el) || el.querySelector(".walk-fig")) return;
      unit(el, [{ el: el, kind: "rise" }]);
    });
  }

  function enqueue(u) {
    if (u.done || queue.indexOf(u) > -1) return;
    queue.push(u);
    if (!flushing) flushing = win.requestAnimationFrame(flush);
  }
  function flush() {
    flushing = 0;
    var batch = queue.sort(function (a, b) { return a.order - b.order; });
    queue = [];
    if (!batch.length) return;
    void root.offsetWidth;                                     /* make sure the waiting state is computed before it changes */
    var delay = 0;
    batch.forEach(function (u) {
      u.done = true;
      var i = waiting.indexOf(u); if (i > -1) waiting.splice(i, 1);
      var passed = u.trigger.getBoundingClientRect().bottom < -40;   /* skipped over: no show, just be there */
      u.items.forEach(function (it) {
        if (passed) { clean(it); return; }
        var d = delay + (it.d || 0);
        it.el.style.setProperty("--mo-d", d + "ms");
        it.el.classList.remove("mo-pre"); it.el.classList.add("mo-run");
        later(function () { clean(it); }, d + (LIFE[it.kind] || 900) + 200);
      });
      if (!passed) delay = Math.min(delay + u.span, 720);
    });
  }
  /* Safety net: anything still waiting that is on screen or above it gets shown. */
  function sweep() {
    var H = vh();
    waiting.slice().forEach(function (u) { if (u.trigger.getBoundingClientRect().top < H * 0.97) enqueue(u); });
  }
  function revealAll() {
    waiting.slice().forEach(function (u) { u.done = true; u.items.forEach(clean); });
    waiting = []; queue = [];
    $$(".mo-pre,.mo-run,[data-mo]").forEach(function (el) { clean({ el: el }); });
    $$("[data-mo-s],[data-mo-f]").forEach(function (s) { clearDrawing([s]); });
  }

  /* ------------------------------------------------------------------ the dimensioned statement */

  function dimension(main) {
    $$(".stmt-row .fig", main).forEach(function (fig) {
      if (fig.querySelector(".mo-fig")) return;
      var nodes = [];
      for (var n = fig.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 1 && (n.tagName === "SMALL" || n.classList.contains("src"))) break;
        nodes.push(n);
      }
      if (!nodes.some(function (x) { return x.textContent.trim(); })) return;
      var h0 = fig.offsetHeight;
      var outer = doc.createElement("span"), inner = doc.createElement("span");
      outer.className = "mo-fig"; inner.className = "mo-fig-t";
      fig.insertBefore(outer, nodes[0]); outer.appendChild(inner);
      nodes.forEach(function (x) { inner.appendChild(x); });
      if (Math.abs(fig.offsetHeight - h0) > 1) {               /* never move the layout for a flourish */
        nodes.forEach(function (x) { fig.insertBefore(x, outer); });
        outer.remove();
      }
    });
  }

  /* ------------------------------------------------------------------ seams between sections */

  function rgb(str) { var m = /rgba?\(([^)]+)\)/.exec(str || ""); if (!m) return null; var p = m[1].split(/[,\s\/]+/).map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
  function ground(el) { var c = rgb(getComputedStyle(el).backgroundColor); return !c || c.a < 0.05 ? "rgb(255, 255, 255)" : "rgb(" + c.r + ", " + c.g + ", " + c.b + ")"; }
  function seams(main) {
    var secs = Array.prototype.filter.call(main.children, function (el) { return el.tagName === "SECTION"; });
    secs.forEach(function (a) {
      var b = a.nextElementSibling;
      if (!b || b.tagName !== "SECTION") return;
      var ca = ground(a), cb = ground(b);
      if (ca === cb) return;
      var pad = parseFloat(getComputedStyle(a).paddingBottom) || 0;
      if (pad < 32) return;
      var h = Math.round(Math.min(72, pad * 0.6, win.innerWidth * 0.045 + 12));
      var s = doc.createElement("div"), c = rgb(cb);
      s.className = "mo-seam" + (c && (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) < 60 ? " is-ink" : "");
      s.setAttribute("aria-hidden", "true");
      s.style.height = h + "px"; s.style.setProperty("--mo-seam-c", cb);
      a.classList.add("mo-has-seam"); a.appendChild(s);
      var tw = G.fromTo(s, { scaleY: 1 }, { scaleY: 0, ease: "none", scrollTrigger: { trigger: b, start: "top bottom", end: "top 42%", scrub: true } });
      tweens.push(tw); if (tw.scrollTrigger) triggers.push(tw.scrollTrigger);
      undo.push(function () { s.remove(); a.classList.remove("mo-has-seam"); });
    });
  }

  /* ------------------------------------------------------------------ journey rail and jump bar */

  function label(sec) {
    var t = sec.getAttribute("data-rail");
    if (!t) { var h = sec.querySelector("h2"); t = h ? h.textContent : ""; }
    t = (t || "").replace(/\s+/g, " ").trim();
    if (t.length > 44) { t = t.slice(0, 43); var cut = t.lastIndexOf(" "); t = (cut > 24 ? t.slice(0, cut) : t).replace(/[\s,.:;]+$/, "") + "\u2026"; }
    return t;
  }
  function rail(main) {
    if (!main.querySelector(":scope > .hero")) return;
    var secs = $$(":scope > section[id]", main).filter(function (s) { return label(s) && s.getBoundingClientRect().height > 0; });
    if (secs.length < 3) return;
    var nav = doc.createElement("nav"), ol = doc.createElement("ol"), links = [];
    nav.className = "mo-rail"; nav.setAttribute("aria-label", "Sections of this page");
    secs.forEach(function (s) {
      var li = doc.createElement("li"), a = doc.createElement("a"), sp = doc.createElement("span");
      a.href = "#" + s.id; sp.className = "mo-rail-label"; sp.textContent = label(s);
      a.appendChild(sp); li.appendChild(a); ol.appendChild(li); links.push(a);
    });
    nav.appendChild(ol); main.parentNode.insertBefore(nav, main);
    undo.push(function () { nav.remove(); });
    var now = -1;
    var mark = function (i) { now = i; links.forEach(function (a, j) { if (j === i) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); }); };
    if (!ST) { nav.classList.add("is-on"); return; }
    secs.forEach(function (s, i) {
      triggers.push(ST.create({ trigger: s, start: "top 50%", end: "bottom 50%", onToggle: function (self) { if (self.isActive) mark(i); else if (now === i) mark(-1); } }));
    });
    var foot = doc.querySelector(".site-foot");
    triggers.push(ST.create({ trigger: secs[0], start: "top 62%", endTrigger: foot || secs[secs.length - 1], end: foot ? "top 86%" : "bottom 50%",
      onToggle: function (self) { nav.classList.toggle("is-on", self.isActive); } }));
  }
  function jumpBar(main) {
    var links = $$(".jump a[href^='#']", main);
    if (!links.length || !ST) return;
    links.forEach(function (a) {
      var t = doc.getElementById(a.getAttribute("href").slice(1));
      if (!t) return;
      triggers.push(ST.create({ trigger: t, start: function () { return "top " + (headOffset(t) + 24) + "px"; }, end: function () { return "bottom " + (headOffset(t) + 24) + "px"; },
        onToggle: function (self) { if (self.isActive) links.forEach(function (l) { if (l === a) l.setAttribute("aria-current", "true"); else l.removeAttribute("aria-current"); }); } }));
    });
    undo.push(function () { links.forEach(function (l) { l.removeAttribute("aria-current"); }); });
  }

  /* ------------------------------------------------------------------ set up and tear down */

  function teardown() {
    triggers.forEach(function (t) { try { t.kill(); } catch (e) {} });
    tweens.forEach(function (t) { try { t.kill(); } catch (e) {} });
    timers.forEach(clearTimeout);
    undo.forEach(function (f) { try { f(); } catch (e) {} });
    triggers = []; tweens = []; timers = []; undo = [];
    if (flushing) { win.cancelAnimationFrame(flushing); flushing = 0; }
    revealAll();
  }

  function setup() {
    var main = doc.getElementById("main");
    if (!main) return;
    try {
      teardown();
      var ok = libs();
      progressBar();
      dimension(main);
      if (ok && !reduce) {
        root.classList.add("mo");
        entrances(main);
        seams(main);
        later(sweep, 1200);
      } else {
        root.classList.remove("mo");
      }
      rail(main);
      jumpBar(main);
      barW = bar ? bar.clientWidth : 0;
      if (ok) triggers.push(ST.create({ start: 0, end: "max", onUpdate: function (self) { setProgress(self.progress); },
        onRefresh: function (self) { barW = bar ? bar.clientWidth : 0; setProgress(self.progress); } }));
      else nativeProgress();
      if (lenis) lenis.resize();
      smooth();
    } catch (e) {
      root.classList.remove("mo");
      try { revealAll(); } catch (x) {}
    }
    runs++;
  }

  /* ------------------------------------------------------------------ once per document */

  doc.addEventListener("click", onClick);
  doc.addEventListener("murman:init", setup);
  win.addEventListener("beforeprint", revealAll);
  /* Focus never lands on something that is still waiting to be drawn. */
  doc.addEventListener("focusin", function (e) {
    var t = e.target;
    if (!waiting.length || !t || !t.closest || !t.closest(".mo-pre")) return;
    waiting.slice().forEach(function (u) { if (u.items.some(function (it) { return it.el.contains(t); })) enqueue(u); });
  });
  win.addEventListener("load", function () { later(sweep, 300); });
  /* Opening a question moves everything below it: measure again. */
  doc.addEventListener("toggle", function (e) {
    if (e.target && e.target.tagName === "DETAILS" && ST) { clearTimeout(setup.t); setup.t = setTimeout(function () { ST.refresh(); }, 120); }
  }, true);
  if (libs()) ST.addEventListener("scrollEnd", sweep);
  else win.addEventListener("scroll", function () { nativeProgress(); }, { passive: true });
  if (mqReduce.addEventListener) mqReduce.addEventListener("change", function () {
    reduce = mqReduce.matches;
    if (reduce && lenis) { try { lenis.destroy(); } catch (e) {} lenis = null; lenisAsked = false; }
    setup();
  });

  /* Moving between documents: note when the reader is going back, so the sheet slides the other way. */
  win.addEventListener("pagereveal", function (e) {
    if (!e.viewTransition) return;
    var back = false;
    try { var a = win.navigation.activation; back = a.navigationType === "traverse" && a.from && a.entry && a.entry.index < a.from.index; } catch (x) {}
    if (!back) return;
    root.classList.add("mo-back");
    var off = function () { root.classList.remove("mo-back"); };
    e.viewTransition.finished.then(off, off);
  });
  /* Browsers that can transition inside a page but not between pages: fade the sheet in, if nothing is painted yet. */
  (function () {
    if (PREVIEW || reduce || "CSSViewTransitionRule" in win) return;
    if (!(win.CSS && CSS.supports && CSS.supports("view-transition-name", "none"))) return;   /* motion.css covers the rest */
    var main = doc.getElementById("main");
    try {
      if (main && main.animate && win.PerformanceObserver && PerformanceObserver.supportedEntryTypes.indexOf("paint") > -1 && !performance.getEntriesByType("paint").length)
        main.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: "ease-out" });
    } catch (x) {}
  })();

  win.MurmanMotion = {
    scrollTo: function (target) { go(target || 0, false); },
    jump: function (target) { go(target || 0, true); },
    refresh: function () { if (lenis) lenis.resize(); if (ST) ST.refresh(); }
  };

  if (!PREVIEW) {
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", function () { if (!runs) setup(); });
    else setup();
  } else {
    progressBar(); smooth();
  }
})();
