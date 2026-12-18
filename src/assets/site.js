// The dialog (book a table, opening hours, enlarged photos), today's hours, the menu tabs and the sliding rails.
// All text comes from the page: today's hours are in #hours-data, built from content/fakta.yml.
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const modal = $("#overlay");
  const behavior = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth");

  // ---------------------------------------------------------------- today's hours
  const data = JSON.parse($("#hours-data").textContent);
  const todayDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: data.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  function update() {
    // Days missing from the list (the nightly rebuild has stopped) are treated as unconfirmed.
    const day = data.days.find((entry) => entry.date === todayDate()) ?? { text: data.call, known: false, regular: false, weekday: null };
    $$(".day").forEach((el) => (el.textContent = day.text));
    $$("#book .today").forEach((el) => (el.textContent = day.text));
    $$("#hours .today").forEach((el) => (el.textContent = day.known ? day.text : data.varies));
    const week = $("#hours .week");
    if (week) week.hidden = !day.regular;
    $$("#hours .week tr").forEach((row) => row.classList.toggle("is-today", row.dataset.day === day.weekday));
  }
  update();
  window.addEventListener("pageshow", update);
  document.addEventListener("visibilitychange", update);
  setInterval(update, 60000);

  // ---------------------------------------------------------------- dialog
  const photos = $$(".photo");
  let current = 0;
  function zoom(n) {
    current = (n + photos.length) % photos.length;
    const photo = photos[current];
    const thumb = $("img", photo);
    const img = $("#gallery img");
    img.src = photo.dataset.full || thumb.currentSrc || thumb.src;
    img.alt = thumb.alt;
    $("#gallery .pager span").textContent = `${current + 1} / ${photos.length}`;
  }
  function openPanel(id) {
    update();
    modal.className = id === "gallery" ? "gallery" : "panel";
    $$(".inside > div", modal).forEach((el) => {
      el.hidden = el.id !== id;
      $("h2", el).removeAttribute("id");
    });
    $(`#${id} h2`).id = "panel-title";
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    $(".close", modal).focus({ preventScroll: true });
  }
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const id = button.dataset.action;
    event.preventDefault(); // "Bestill bord" is a phone link without JavaScript
    if (id === "close") return modal.close();
    if (id === "zoom") {
      zoom(photos.indexOf(button));
      return openPanel("gallery");
    }
    openPanel(id);
  });
  modal.addEventListener("click", (event) => {
    if (event.target === modal || event.target.matches(".gallery .inside")) modal.close();
  });
  modal.addEventListener("keydown", (event) => {
    if (modal.classList.contains("gallery") && ["ArrowLeft", "ArrowRight"].includes(event.key)) zoom(current + (event.key === "ArrowLeft" ? -1 : 1));
  });

  // ---------------------------------------------------------------- menu tabs
  const tabs = $$("[role=tab]");
  const drawings = $$(".drawings > div");
  function select(i) {
    tabs.forEach((tab, k) => {
      tab.setAttribute("aria-selected", String(k === i));
      tab.tabIndex = k === i ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = k !== i;
      if (drawings[k]) drawings[k].hidden = k !== i;
    });
    const tab = tabs[i];
    const strip = tab.parentNode;
    tab.focus({ preventScroll: true });
    strip.scrollTo({ left: tab.offsetLeft + (tab.offsetWidth - strip.clientWidth) / 2, behavior: behavior() });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(i));
    tab.addEventListener("keydown", (event) => {
      const target = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (target !== undefined) {
        event.preventDefault();
        select(target);
      }
    });
  });

  // ---------------------------------------------------------------- rails (the tab row and the photo strip)
  $$(".rail").forEach((rail) => {
    const strip = $(".strip", rail);
    const steps = $$(".step", rail);
    const menu = rail.classList.contains("tabrow");
    if (!menu) {
      // On phones the strip starts at the second photo so it is clear that it scrolls.
      if (matchMedia("(max-width: 650px)").matches && strip.children[1]) strip.scrollLeft = strip.children[1].offsetLeft - 0.12 * innerWidth;
      return;
    }
    function refresh() {
      const max = strip.scrollWidth - strip.clientWidth;
      rail.classList.toggle("fits", max < 2);
      steps[0].disabled = strip.scrollLeft < 2;
      steps[1].disabled = strip.scrollLeft >= max - 2;
    }
    new ResizeObserver(refresh).observe(strip);
    document.fonts.ready.then(refresh);
    strip.addEventListener("scroll", refresh, { passive: true });
    steps.forEach((button) =>
      button.addEventListener("click", () => {
        const dir = Number(button.dataset.turn);
        const children = Array.from(strip.children);
        const edge = strip.scrollLeft + (dir > 0 ? strip.clientWidth : 0);
        const child = dir > 0 ? children.find((el) => el.offsetLeft + el.clientWidth > edge + 1) : children.reverse().find((el) => el.offsetLeft < edge - 1);
        if (!child) return;
        const left = dir > 0 ? child.offsetLeft - 10 : child.offsetLeft + child.clientWidth - strip.clientWidth + 10;
        strip.scrollTo({ left, behavior: behavior() });
      }),
    );
  });

  // ---------------------------------------------------------------- reviews on the front page
  // Starts on a random review and moves on every 9 seconds; stops while hovered or focused,
  // when the tab is hidden, and for reduced motion. The button always moves to the next one.
  $$("[data-rotate]").forEach((box) => {
    const cards = $$(".quote-card", box);
    const next = $(".quote-next", box);
    if (cards.length < 2) return;
    let index = Math.floor(Math.random() * cards.length);
    let hover = false;
    let focus = false;
    const show = (i) => {
      index = (i + cards.length) % cards.length;
      cards.forEach((card, k) => card.classList.toggle("is-current", k === index));
    };
    cards.forEach((card) => (card.hidden = false));
    box.classList.add("rotating");
    show(index);
    next.hidden = false;
    next.addEventListener("click", () => {
      box.setAttribute("aria-live", "polite");
      show(index + 1);
    });
    box.addEventListener("mouseenter", () => (hover = true));
    box.addEventListener("mouseleave", () => (hover = false));
    box.addEventListener("focusin", () => (focus = true));
    box.addEventListener("focusout", (event) => (focus = box.contains(event.relatedTarget)));
    setInterval(() => {
      if (hover || focus || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      show(index + 1);
    }, 9000);
  });
})();
