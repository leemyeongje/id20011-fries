/* Category filter. The hash names the category (#apparel …); #all or no hash shows everything. */
(() => {
  const links = [...document.querySelectorAll(".cats a")];
  const items = [...document.querySelectorAll(".products li")];
  const looks = document.querySelector(".looks");
  const stillLife = looks.querySelector(".look-still-life");
  const categories = new Set(links.map(link => link.hash.slice(1)));

  function apply() {
    const hash = location.hash.slice(1);
    const category = categories.has(hash) ? hash : "all";

    for (const link of links) {
      if (link.hash === "#" + category) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    for (const item of items) item.hidden = category !== "all" && item.dataset.cat !== category;
    looks.hidden = category !== "all" && category !== "apparel";
    stillLife.hidden = category !== "all";
  }

  window.addEventListener("hashchange", apply);
  apply();
})();
