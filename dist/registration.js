/* Pre-registration dialog, shared by every page (preview: the entry is stored on this device only).
   Any element with [data-open-registration] opens it; a link keeps its href as a no-script fallback.
   Needs morphology.js loaded first. */
(() => {
  const byId = id => document.getElementById(id);
  const storageKey = "fries-2027-registration-preview";

  document.body.insertAdjacentHTML("beforeend", `
  <dialog class="registration" id="registration" aria-labelledby="registration-title">
    <header class="dialog-header">
      <p class="label">FRIES 2027</p>
      <form method="dialog"><button class="close-button" type="submit" aria-label="Close pre-registration">×</button></form>
    </header>
    <h2 id="registration-title">Pre-registration</h2>
    <p>July 9–11, 2027 · CICG, Geneva</p>
    <p class="registration-note">Preview form. Your entry is saved only on this device.</p>
    <form class="registration-form" id="registration-form" method="dialog">
      <label for="attendee-name">Full name</label>
      <input id="attendee-name" name="name" autocomplete="name" maxlength="140" required>
      <label for="attendee-email">Email address</label>
      <input id="attendee-email" name="email" type="email" autocomplete="email" maxlength="254" required>
      <button class="action-button" type="submit">Save on this device</button>
    </form>
    <div class="assigned" id="assigned" hidden>
      <p class="label">Registration number</p>
      <p class="assigned-number" id="assigned-number"></p>
      <div class="assigned-stage" aria-hidden="true"><svg id="assigned-svg"><path id="assigned-fry"/></svg></div>
      <p class="assigned-code" id="assigned-code"></p>
      <p class="registration-status" id="registration-status" role="status"></p>
    </div>
  </dialog>`);

  const registration = byId("registration");
  const form = byId("registration-form");
  const nameInput = byId("attendee-name");
  const emailInput = byId("attendee-email");
  const assigned = byId("assigned");
  const stage = registration.querySelector(".assigned-stage");
  const svg = byId("assigned-svg");

  /* The badge specimen: centred on its bounding box, fitted at the uniform scale used on the plate
     (largest bounds over seeds 1–99999, plus margin), so 1 viewBox unit = 1 mm. */
  const maxW = 110.5 * 1.06;
  const maxH = 35.4 * 1.15;
  function fit() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    const k = Math.min(width / maxW, height / maxH);
    svg.setAttribute("viewBox", `${(-width / 2 / k).toFixed(2)} ${(-height / 2 / k).toFixed(2)} ${(width / k).toFixed(2)} ${(height / k).toFixed(2)}`);
  }
  new ResizeObserver(fit).observe(stage);

  function draw(seed) {
    const specimen = Morphology.seededSpecimen(seed);
    const { outline } = Morphology.silhouette(specimen);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of outline) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    byId("assigned-fry").setAttribute("d",
      "M" + outline.map(([x, y]) => `${(x - cx).toFixed(2)} ${(y - cy).toFixed(2)}`).join("L") + "Z");
    fit();
    return specimen;
  }

  const load = () => {
    try { return JSON.parse(localStorage.getItem(storageKey)); } catch { return null; }
  };

  function showAssigned(number, message) {
    const seed = Number(number.slice(-5));
    assigned.hidden = false;
    byId("assigned-number").textContent = number;
    const specimen = draw(seed);
    byId("assigned-code").textContent =
      `Seed ${seed} · ${Morphology.codeOf(specimen)} · ${Morphology.classes[specimen.type].name}`;
    byId("registration-status").textContent = message;
  }

  document.addEventListener("click", event => {
    const opener = event.target.closest("[data-open-registration]");
    if (!opener) return;
    event.preventDefault();
    const saved = load();
    assigned.hidden = true;
    if (saved) {
      nameInput.value = saved.name || "";
      emailInput.value = saved.email || "";
    }
    registration.showModal();
    if (saved && saved.number) showAssigned(saved.number, "You are pre-registered on this device.");
  });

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
