/* Category filter. The hash names the category (#apparel …); #all or no hash shows everything. */
(() => {
  const links = [...document.querySelectorAll(".cats a")];
  const items = [...document.querySelectorAll(".products li")];
  const categories = new Set(links.map(link => link.hash.slice(1)));

  function apply() {
    const hash = location.hash.slice(1);
    const category = categories.has(hash) ? hash : "all";

    for (const link of links) {
      if (link.hash === "#" + category) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    for (const item of items) item.hidden = category !== "all" && item.dataset.cat !== category;
  }

  window.addEventListener("hashchange", apply);
  apply();
})();
