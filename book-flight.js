/* Book a Flight page behaviour.
   Visual booking interface only. Nothing here searches flights, creates bookings,
   takes payments or sends the enquiry. Controls explain that they are not connected yet. */
(() => {
  "use strict";

  document.documentElement.classList.add("js");

  const WHATSAPP_URL = "https://wa.me/2349126756454";
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // ----- notices -----
  function notify(el, parts) {
    el.textContent = "";
    parts.forEach((p) => {
      if (typeof p === "string") el.append(p);
      else {
        const a = document.createElement("a");
        a.href = p.href;
        a.textContent = p.text;
        if (p.external) { a.target = "_blank"; a.rel = "noopener"; }
        el.append(a);
      }
    });
    el.hidden = false;
  }

  // ----- tabs -----
  const tabs = $$("[data-tab]");
  const panes = $$("[data-pane]");

  function showTab(name) {
    tabs.forEach((t) => {
      const active = t.dataset.tab === name;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", String(active));
      t.tabIndex = active ? 0 : -1;
    });
    panes.forEach((p) => (p.hidden = p.dataset.pane !== name));
  }

  tabs.forEach((t, i) => {
    t.addEventListener("click", () => showTab(t.dataset.tab));
    t.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      showTab(next.dataset.tab);
    });
  });

  // Hash links to status or charter open the matching tab
  function openFromHash() {
    const h = location.hash.replace("#", "");
    if (h === "flight-status") showTab("status");
    else if (h === "charter") showTab("charter");
  }
  window.addEventListener("hashchange", openFromHash);
  openFromHash();

  // ----- flight search -----
  const form = $("#flight-search");
  const notice = $("#search-notice");
  const tripRadios = $$('input[name="tripType"]');

  tripRadios.forEach((r) =>
    r.addEventListener("change", () => {
      form.classList.toggle("is-oneway", r.value === "oneway" && r.checked);
      if (r.value === "multi" && r.checked) {
        notify(notice, ["Multi-city itineraries are arranged with our team. Add your legs in the quote form below."]);
      } else if (!notice.hidden && notice.dataset.kind === "trip") {
        notice.hidden = true;
      }
      notice.dataset.kind = r.value === "multi" ? "trip" : "";
    }));

  $("#swap").addEventListener("click", () => {
    const from = $("#from"), to = $("#to");
    [from.value, to.value] = [to.value, from.value];
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    notice.dataset.kind = "search";
    notify(notice, [
      "Live flight search isn't connected yet, so no fares or schedules are shown here. ",
      "Share your details in the quote form below, or ",
      { href: WHATSAPP_URL, text: "message our team on WhatsApp", external: true },
      " for help comparing options.",
    ]);
  });

  // ----- shortcuts -----
  $$(".bf-shortcut").forEach((a) =>
    a.addEventListener("click", (e) => {
      const target = a.getAttribute("href");
      if (target === "#flight-status") { e.preventDefault(); showTab("status"); $("#search").scrollIntoView({ behavior: "smooth", block: "start" }); }
      else if (target === "#charter") { e.preventDefault(); showTab("charter"); $("#search").scrollIntoView({ behavior: "smooth", block: "start" }); }
      else if (target === "#my-bookings") {
        e.preventDefault();
        showTab("flights");
        notice.dataset.kind = "bookings";
        notify(notice, [
          "Online booking management isn't connected yet. For changes to an existing booking, ",
          { href: WHATSAPP_URL, text: "message our team on WhatsApp", external: true },
          ".",
        ]);
        $("#search").scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }));

  // ----- enquiry form -----
  const quoteForm = $("#quote-form");
  const quoteNotice = $("#quote-notice");
  quoteForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!quoteForm.consent.checked) {
      notify(quoteNotice, ["Please tick the consent box so we can respond to your enquiry."]);
      quoteForm.consent.focus();
      return;
    }
    // The enquiry form is not connected to a backend yet, so nothing is sent.
    notify(quoteNotice, [
      "Enquiries aren't connected to our system yet, so this form hasn't been sent. Please ",
      { href: WHATSAPP_URL, text: "message our team on WhatsApp", external: true },
      " and we'll help you from there.",
    ]);
  });

  // ----- scroll reveal -----
  const revealEls = $$("[data-reveal]");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("is-in"));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach((el) => io.observe(el));
  }
})();
