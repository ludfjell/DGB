// Tabbed menu on the front page: the categories slide sideways.
// Without JavaScript every category is shown below each other and the tab row stays hidden.
(() => {
  const root = document.querySelector(".menu");
  if (!root) return;
  const tablist = root.querySelector('[role="tablist"]');
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];
  const viewport = root.querySelector(".menu-viewport");
  const track = root.querySelector(".menu-track");
  const photos = [...root.querySelectorAll(".menu-photo")];
  if (!tabs.length || tabs.length !== panels.length) return;

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;

  root.classList.add("is-tabbed");
  tablist.hidden = false;

  const fitHeight = () => {
    viewport.style.height = `${panels[current].offsetHeight}px`;
  };

  const select = (index, { focus = false } = {}) => {
    index = (index + tabs.length) % tabs.length;
    current = index;
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    panels.forEach((panel, i) => {
      panel.inert = i !== index;
      panel.setAttribute("aria-hidden", String(i !== index));
    });
    track.style.transform = `translateX(${-100 * index}%)`;
    fitHeight();
    const id = panels[index].id.replace(/^panel-/, "");
    let shown = false;
    photos.forEach((photo) => {
      const on = photo.dataset.for === id;
      photo.classList.toggle("is-active", on);
      shown ||= on;
    });
    // Sections without their own photo keep the last one.
    if (!shown && photos.length) photos[0].classList.add("is-active");
    const tab = tabs[index];
    tablist.scrollTo({ left: tab.offsetLeft - (tablist.clientWidth - tab.offsetWidth) / 2, behavior: still.matches ? "auto" : "smooth" });
    if (focus) tab.focus({ preventScroll: true });
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(i));
    tab.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (step) select(current + step, { focus: true });
      else if (event.key === "Home") select(0, { focus: true });
      else if (event.key === "End") select(tabs.length - 1, { focus: true });
      else return;
      event.preventDefault();
    });
  });

  // Swipe sideways on the dishes to change category.
  let start = null;
  viewport.addEventListener("touchstart", (event) => {
    const touch = event.touches[0];
    start = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  viewport.addEventListener("touchend", (event) => {
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    start = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) select(current + (dx < 0 ? 1 : -1));
  }, { passive: true });

  window.addEventListener("resize", fitHeight);
  if ("ResizeObserver" in window) new ResizeObserver(fitHeight).observe(panels[0].parentElement);
  document.fonts?.ready.then(fitHeight);
  select(0);
})();
