(() => {
  const byId = id => document.getElementById(id);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

  /* ── Specimens ───────────────────────────────────────
     50 fixed seeds, the same on every visit. Each silhouette is centred on its bounding box
     and every specimen is drawn at one shared mm → px scale, so size differences are real. */
  const COUNT = 50;
  const FRAME_MS = 130;

  function hash(n) {
    n = Math.imul(n ^ 0x9E3779B9, 0x85EBCA6B);
    n ^= n >>> 13;
    n = Math.imul(n, 0xC2B2AE35);
    return (n ^ (n >>> 16)) >>> 0;
  }

  function prepare(seed) {
    const specimen = Morphology.seededSpecimen(seed);
    const { outline } = Morphology.silhouette(specimen);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of outline) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const d = "M" + outline.map(([x, y]) => `${(x - cx).toFixed(2)} ${(y - cy).toFixed(2)}`).join("L") + "Z";
    return { seed, specimen, d, w: x1 - x0, h: y1 - y0, code: Morphology.codeOf(specimen) };
  }

  const specimens = Array.from({ length: COUNT }, (_, i) => prepare(1 + hash(2027 + i * 31) % 99999));
  // Uniform scale is fitted to the largest specimen any page will show (max length 100 mm, max bend).
  const maxW = Math.max(...specimens.map(s => s.w)) * 1.06;
  const maxH = Math.max(...specimens.map(s => s.h)) * 1.15;

  /* Set an SVG's viewBox in millimetres so 1 unit = 1 mm at a scale that fits the largest specimen. */
  function fit(svg, stage, upright = false) {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return 0;
    const k = upright ? Math.min(width / maxH, height / maxW) : Math.min(width / maxW, height / maxH);
    svg.setAttribute("viewBox", `${(-width / 2 / k).toFixed(2)} ${(-height / 2 / k).toFixed(2)} ${(width / k).toFixed(2)} ${(height / k).toFixed(2)}`);
    return k;
  }

  const classLine = s => {
    const c = Morphology.classes[s.specimen.type];
    return `Class ${c.code} — ${c.name}`;
  };
  const signed = v => (v < 0 ? "−" : "") + Math.abs(v).toFixed(1);

  /* ── Landing plate ───────────────────────────────── */
  const plate = byId("top");
  const stage = byId("plate-stage");
  const svg = byId("plate-svg");
  const fry = byId("plate-fry");
  const out = {
    id: byId("plate-id"), code: byId("plate-code"), data: byId("plate-data"),
    cls: byId("plate-class"), count: byId("plate-count"), bar: byId("scale-bar"),
  };

  let index = 0;
  function show(i) {
    const s = specimens[i];
    const p = s.specimen;
    fry.setAttribute("d", s.d);
    out.id.textContent = `FRIES-27-${String(s.seed).padStart(5, "0")}`;
    out.code.textContent = s.code;
    out.data.textContent = `Seed ${s.seed} · L ${p.len.toFixed(1)} mm · W ${p.wid.toFixed(1)} mm · κ ${signed(p.bend)}°`;
    out.cls.textContent = classLine(s);
    out.count.textContent = `Specimen ${String(i + 1).padStart(2, "0")} of ${COUNT} · FRIES SFMI v0.2`;
  }

  /* On a tall stage (portrait phones) the specimen stands upright: same uniform scale, more of the screen. */
  function layoutPlate() {
    const { width, height } = stage.getBoundingClientRect();
    const upright = height > width * 1.15;
    fry.setAttribute("transform", upright ? "rotate(-90)" : "");
    const k = fit(svg, stage, upright);
    if (k) out.bar.style.width = `${(10 * k).toFixed(1)}px`;
  }

  let visible = true;
  let last = 0;
  function tick(now) {
    if (visible && !reduceMotion.matches && !document.hidden) {
      if (!last) last = now;
      if (now - last >= FRAME_MS) {
        last = now - ((now - last) % FRAME_MS);
        index = (index + 1) % COUNT;
        show(index);
      }
    } else {
      last = 0;
    }
    requestAnimationFrame(tick);
  }

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(plate);
  new ResizeObserver(layoutPlate).observe(stage);
  show(index);
  layoutPlate();
  requestAnimationFrame(tick);

  /* ── Top bar: hidden over the plate, shown once the reader scrolls ── */
  const topbar = byId("topbar");
  function updateBar() {
    topbar.dataset.shown = String(window.scrollY > Math.min(window.innerHeight * .4, 320));
  }
  window.addEventListener("scroll", updateBar, { passive: true });
  window.addEventListener("resize", updateBar);
  window.addEventListener("pageshow", updateBar);
  updateBar();

  /* ── Draw one seeded specimen into a stage ── */
  function drawInto(svgId, pathId, stageEl, seed) {
    const s = prepare(seed);
    byId(pathId).setAttribute("d", s.d);
    const target = byId(svgId);
    fit(target, stageEl);
    new ResizeObserver(() => fit(target, stageEl)).observe(stageEl);
    return s;
  }

  /* ── Pre-registration dialog (preview: stored on this device only) ── */
  const registration = byId("registration");
  const form = byId("registration-form");
  const nameInput = byId("attendee-name");
  const emailInput = byId("attendee-email");
  const assigned = byId("assigned");
  const storageKey = "fries-2027-registration-preview";

  const load = () => {
    try { return JSON.parse(localStorage.getItem(storageKey)); } catch { return null; }
  };

  function showAssigned(number, message) {
    const seed = Number(number.slice(-5));
    assigned.hidden = false;
    byId("assigned-number").textContent = number;
    const s = drawInto("assigned-svg", "assigned-fry", document.querySelector(".assigned-stage"), seed);
    byId("assigned-code").textContent = `Seed ${seed} · ${s.code} · ${Morphology.classes[s.specimen.type].name}`;
    byId("registration-status").textContent = message;
  }

  for (const button of document.querySelectorAll("[data-open-registration]")) {
    button.addEventListener("click", () => {
      const saved = load();
      assigned.hidden = true;
      if (saved) {
        nameInput.value = saved.name || "";
        emailInput.value = saved.email || "";
      }
      registration.showModal();
      if (saved && saved.number) showAssigned(saved.number, "You are pre-registered on this device.");
    });
  }

  nameInput.addEventListener("input", () => nameInput.setCustomValidity(""));

  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    if (!name) {
      nameInput.setCustomValidity("Enter your full name.");
      nameInput.reportValidity();
      return;
    }
    const saved = load();
    // A number is issued once and kept, even if the name or email is corrected later.
    const number = saved && saved.number
      ? saved.number
      : `FRIES27-${String(1 + Math.floor(Math.random() * 99999)).padStart(5, "0")}`;
    let message = "Entry saved on this device. This specimen will be printed on your badge.";
    try {
      localStorage.setItem(storageKey, JSON.stringify({ name, email, number }));
    } catch {
      message = "This browser could not save the entry on this device.";
    }
    showAssigned(number, message);
  });
})();
