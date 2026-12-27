/* Murman Engineering site behaviour. One file for every page. init() runs on load, and again by the
   preview router after it swaps a page in. Each block runs only if its elements exist. */
(function () {
  "use strict";
  const SITE = {
    phone: "+91 88283 81670", whatsapp: "918828381670", email: "info@murmanengineering.com",
    /* Web3Forms access key. Until it is set, forms prepare a WhatsApp message instead of sending. */
    web3formsKey: "YOUR_WEB3FORMS_ACCESS_KEY"
  };
  const $ = (id) => document.getElementById(id);
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
  const track = (name, params) => { try { if (typeof gtag === "function") gtag("event", name, params || {}); } catch (e) {} };

  /* ---- once per document ---- */
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[href]");
    if (a) {
      if (a.href.includes("wa.me/")) track("whatsapp_click", { link_text: a.textContent.trim() });
      else if (a.href.startsWith("tel:")) track("phone_click");
      else if (a.href.includes("linkedin.com")) track("linkedin_click");
    }
    const mega = document.querySelector(".has-mega");
    if (mega && !e.target.closest(".has-mega")) closeMega(mega);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { const m = document.querySelector(".has-mega.open"); if (m) { closeMega(m); m.querySelector("button").focus(); } } });
  function closeMega(li) { li.classList.remove("open"); li.querySelector("button").setAttribute("aria-expanded", "false"); }
  document.querySelectorAll(".has-mega > button").forEach((b) => b.addEventListener("click", () => {
    const li = b.parentElement, open = li.classList.toggle("open");
    b.setAttribute("aria-expanded", String(open));
  }));
  document.querySelectorAll(".menu-btn").forEach((btn) => {
    const nav = $(btn.getAttribute("aria-controls"));
    btn.addEventListener("click", () => { const open = nav.classList.toggle("open"); btn.setAttribute("aria-expanded", String(open)); });
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) { nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); const m = nav.querySelector(".has-mega"); if (m) closeMega(m); } });
  });

  function copyText(text, btn) {
    const label = btn.textContent;
    const done = () => { btn.textContent = "Copied"; setTimeout(() => (btn.textContent = label), 1600); };
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.append(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { btn.textContent = "Select to copy"; }
      ta.remove();
    };
    try { navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
  }

  let triggers = [];
  function init() {
    const ST = window.ScrollTrigger, G = window.gsap;
    if (G && ST) { G.registerPlugin(ST); triggers.forEach((t) => t.kill()); }
    triggers = [];
    document.documentElement.classList.add("ready");

    document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => copyText(b.dataset.copy, b)));

    /* The building walkthrough: the drawing changes with the offer in view, or the tab pressed. */
    const fig = document.querySelector(".walk-fig");
    if (fig) {
      const svg = fig.querySelector(".bld"), steps = [...document.querySelectorAll(".walk-step")], tabs = [...fig.querySelectorAll(".walk-tabs button")];
      const cap = fig.querySelector("[data-cap]");
      const set = (n) => {
        svg.dataset.state = String(n);
        steps.forEach((s) => s.classList.toggle("on", Number(s.dataset.state) === n));
        tabs.forEach((t) => t.setAttribute("aria-pressed", String(Number(t.dataset.state) === n)));
        if (cap) cap.textContent = cap.dataset["s" + n] || "";
        document.dispatchEvent(new CustomEvent("murman:state", { detail: n }));
      };
      tabs.forEach((t) => t.addEventListener("click", () => {
        const n = Number(t.dataset.state), target = steps.find((s) => Number(s.dataset.state) === n);
        set(n);
        if (target && window.innerWidth > 900) target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      }));
      set(0);
      if (G && ST) {
        steps.forEach((s) => triggers.push(ST.create({
          trigger: s, start: "top 58%", end: "bottom 58%",
          onToggle: (self) => { if (self.isActive) set(Number(s.dataset.state)); }
        })));
        triggers.push(ST.create({ trigger: ".walk", start: "top 80%", onLeaveBack: () => set(0) }));
      } else if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) set(Number(en.target.dataset.state)); }), { rootMargin: "-45% 0px -45% 0px" });
        steps.forEach((s) => io.observe(s));
      }
    }

    /* Figures count up once when they come into view. */
    const counts = [...document.querySelectorAll("[data-count]")];
    counts.forEach((el) => {
      const end = parseFloat(el.dataset.count), suffix = el.dataset.suffix || "";
      const show = (v) => { el.textContent = inr.format(Math.round(v)) + suffix; };
      if (reduce || !(window.gsap && window.ScrollTrigger)) { show(end); return; }
      const o = { v: 0 };
      show(0);
      triggers.push(window.ScrollTrigger.create({ trigger: el, start: "top 92%", once: true,
        onEnter: () => window.gsap.to(o, { v: end, duration: 1.4, ease: "power2.out", onUpdate: () => show(o.v) }) }));
    });

    /* Quick green FSI estimate (home page) */
    if ($("f-plot")) {
      const SQFT = 10.7639;
      const calc = () => {
        const plot = Math.max(0, parseFloat($("f-plot").value) || 0), fsi = Math.max(0, parseFloat($("f-fsi").value) || 0);
        const pct = parseFloat((document.querySelector('input[name="f-rate"]:checked') || {}).value) || 0;
        const base = plot * fsi, extra = base * pct / 100;
        $("f-extra").textContent = inr.format(extra) + " sq m";
        $("f-extra-ft").textContent = inr.format(extra * SQFT) + " sq ft of extra floor area, on a base of " + inr.format(base) + " sq m";
        $("f-bar").style.width = Math.min(100, pct * 6) + "%";
      };
      ["f-plot", "f-fsi"].forEach((id) => $(id).addEventListener("input", calc));
      document.querySelectorAll('input[name="f-rate"]').forEach((r) => r.addEventListener("change", calc));
      calc();
    }

    /* Area statement (tool page) */
    if ($("st-plot")) {
      const SQFT = 10.7639;
      const flash = (el) => { if (!el) return; el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); };
      const money = (v) => (v >= 1e7 ? "₹" + (v / 1e7).toFixed(2) + " cr" : "₹" + (v / 1e5).toFixed(1) + " lakh");
      const calc = (e) => {
        const plot = Math.max(0, parseFloat($("st-plot").value) || 0), fsi = Math.max(0, parseFloat($("st-fsi").value) || 0);
        const pct = parseFloat($("st-rating").value) || 0, rate = Math.max(0, parseFloat($("st-rate").value) || 0);
        const bua = plot * fsi, extra = bua * pct / 100, value = extra * SQFT * rate;
        $("st-bua").textContent = inr.format(bua); $("st-pct").textContent = pct;
        $("st-extra").textContent = inr.format(extra); $("st-extra-sqft").textContent = inr.format(extra * SQFT) + " sq ft";
        $("st-value").textContent = money(value);
        if (e) { flash($("row-gain")); flash($("row-total")); }
      };
      ["st-plot", "st-fsi", "st-rating", "st-rate"].forEach((id) => $(id).addEventListener("input", calc));
      calc();
    }

    /* Enquiry forms: the short one in the band (quick) and the full one on the contact page (req). */
    const wire = (cfg) => {
      const form = $(cfg.form);
      if (!form) return;
      const val = (id) => ($(id) ? $(id).value.trim() : "");
      let last = "";
      const show = (sent) => {
        track(sent ? "generate_lead" : "meeting_request_prepared", { method: sent ? "form" : "whatsapp_fallback", form: cfg.form });
        $(cfg.p + "sent-title").textContent = sent ? "Thank you. Your request has reached us." : "Your request is ready to send";
        $(cfg.p + "sent-sub").textContent = sent
          ? "We reply within one working day. For anything urgent, message us on WhatsApp at " + SITE.phone + "."
          : "Send it to us on WhatsApp, or copy it into an email to " + SITE.email + ". We reply within one working day.";
        $(cfg.p + "sent-text").textContent = last;
        $(cfg.p + "sent-wa").href = "https://wa.me/" + SITE.whatsapp + "?text=" + encodeURIComponent(last);
        form.hidden = true; $(cfg.p + "sent").hidden = false; $(cfg.p + "sent").focus();
      };
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const bad = cfg.required.filter((ids) => !ids.some((id) => val(id)));
        cfg.required.flat().forEach((id) => $(id) && $(id).setAttribute("aria-invalid", "false"));
        bad.forEach((ids) => $(ids[0]).setAttribute("aria-invalid", "true"));
        if (bad.length) { $(cfg.p + "err").hidden = false; $(bad[0][0]).focus(); return; }
        $(cfg.p + "err").hidden = true;
        last = cfg.message(val, form);
        if (!SITE.web3formsKey || SITE.web3formsKey.startsWith("YOUR_")) { show(false); return; }
        const btn = $(cfg.p + "submit"); btn.disabled = true; btn.textContent = "Sending";
        try {
          const data = Object.fromEntries(new FormData(form));
          data.interest = [...form.querySelectorAll('input[name="interest"]:checked')].map((i) => i.value).join(", ");
          data.access_key = SITE.web3formsKey; data.subject = "Meeting request from murmanengineering.com"; data.from_name = "murmanengineering.com";
          const r = await fetch("https://api.web3forms.com/submit", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(data) });
          const j = await r.json(); show(Boolean(j && j.success));
        } catch (x) { show(false); } finally { btn.disabled = false; btn.textContent = "Request a meeting"; }
      });
      $(cfg.p + "sent-copy").addEventListener("click", (e) => copyText(last, e.currentTarget));
      $(cfg.p + "sent-edit").addEventListener("click", () => { $(cfg.p + "sent").hidden = true; form.hidden = false; $(cfg.required[0][0]).focus(); form.reset && 0; });
    };
    wire({ form: "quick", p: "q-", required: [["q-name"], ["q-contact"]],
      message: (val) => ["Meeting request for Murman Engineering", "", "Name: " + val("q-name"), "Contact: " + val("q-contact"), "Role: " + val("q-role"),
        val("q-msg") && "Building: " + val("q-msg")].filter((l, i) => l || i === 1).join("\n") });
    wire({ form: "req", p: "req-", required: [["r-name"], ["r-org"], ["r-phone", "r-email"]],
      message: (val, form) => {
        const picks = [...form.querySelectorAll('input[name="interest"]:checked')].map((i) => i.value);
        return ["Meeting request for Murman Engineering", "", "Name: " + val("r-name"), "Organisation: " + val("r-org"),
          val("r-phone") && "Phone: " + val("r-phone"), val("r-email") && "Email: " + val("r-email"), "Role: " + val("r-role"),
          val("r-type") && "Building type: " + val("r-type"), val("r-loc") && "Location: " + val("r-loc"), val("r-size") && "Size: " + val("r-size"),
          "Stage: " + val("r-stage"), picks.length && "Interested in: " + picks.join(", "), val("r-msg") && "Notes: " + val("r-msg")]
          .filter((l, i) => l || i === 1).join("\n");
      } });

    /* Client logo strip */
    const lp = $("logo-pause");
    if (lp) lp.addEventListener("click", () => {
      const paused = lp.closest(".logos").classList.toggle("paused");
      lp.setAttribute("aria-pressed", String(paused)); lp.textContent = paused ? "Play logos" : "Pause logos";
    });

    if (G && ST) ST.refresh();
    document.dispatchEvent(new CustomEvent("murman:init"));
  }

  window.MurmanInit = init;
  if (!window.MURMAN_ROUTES) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  }
})();
