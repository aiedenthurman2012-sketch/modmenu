// Mod menu for a 2D canvas game. The game shares its objects through window.modGame.
(() => {
  "use strict";

  const base = document.currentScript.src;
  const state = { speed: false, fly: false, teleport: false, tracers: false };
  const keys = new Set();
  let cfg, overlay, ctx, panel;
  let boosted = null; // { player, original }
  let flyPos = null;  // { player, x, y }

  const game = () => window.modGame;
  const player = () => game()?.player;
  const canvas = () => game()?.canvas || document.querySelector(cfg.canvas);
  const camera = () => game()?.camera || { x: 0, y: 0 };

  fetch(new URL("mods.json", base))
    .then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(start)
    .catch((e) => console.error("[modmenu] could not load mods.json:", e));

  function start(config) {
    cfg = config;
    buildMenu();

    overlay = document.createElement("canvas");
    overlay.style.cssText = "position:fixed;pointer-events:none;z-index:99998";
    document.body.appendChild(overlay);
    ctx = overlay.getContext("2d");

    addEventListener("keydown", onKeyDown);
    addEventListener("keyup", (e) => keys.delete(e.code));
    addEventListener("blur", () => keys.clear());
    addEventListener("pointerdown", onClick, true);
    requestAnimationFrame(tick);
  }

  function buildMenu() {
    panel = document.createElement("div");
    panel.style.cssText =
      "position:fixed;top:12px;right:12px;z-index:99999;padding:12px;min-width:190px;" +
      "background:#111c;color:#fff;font:14px sans-serif;border:1px solid #0f8;border-radius:8px";

    const title = document.createElement("b");
    title.textContent = `${cfg.title} [${cfg.menuKey}]`;
    panel.appendChild(title);

    const status = document.createElement("div");
    status.id = "modmenu-status";
    status.style.cssText = "color:#fa0;font-size:12px";
    panel.appendChild(status);

    for (const [id, mod] of Object.entries(cfg.mods)) {
      if (!(id in state)) continue;
      state[id] = !!mod.enabled;
      const row = document.createElement("label");
      row.style.cssText = "display:block;margin-top:8px;cursor:pointer";
      const box = document.createElement("input");
      box.type = "checkbox";
      box.id = "modmenu-" + id;
      box.checked = state[id];
      box.addEventListener("change", () => {
        state[id] = box.checked;
        box.blur(); // so Space does not flip the box while flying
      });
      row.append(box, ` ${mod.label} (${mod.key})`);
      panel.appendChild(row);
    }
    document.body.appendChild(panel);
  }

  function toggle(id) {
    state[id] = !state[id];
    const box = document.getElementById("modmenu-" + id);
    if (box) box.checked = state[id];
  }

  function onKeyDown(e) {
    if (e.target.matches?.("input[type=text], textarea, [contenteditable]")) return;
    keys.add(e.code);
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    if (key === cfg.menuKey.toLowerCase()) {
      panel.style.display = panel.style.display === "none" ? "" : "none";
    }
    for (const [id, mod] of Object.entries(cfg.mods)) {
      if (id in state && key === mod.key.toLowerCase()) toggle(id);
    }
  }

  // Teleport: click anywhere on the game canvas.
  function onClick(e) {
    const c = canvas(), p = player();
    if (!state.teleport || !c || !p || e.target !== c) return;
    const r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) * (c.width / r.width) + camera().x;
    const y = (e.clientY - r.top) * (c.height / r.height) + camera().y;
    p.x = x - (p.width || 0) / 2;
    p.y = y - (p.height || 0) / 2;
    p.vx = 0;
    p.vy = 0;
    if (flyPos) Object.assign(flyPos, { x: p.x, y: p.y });
    e.stopPropagation();
    e.preventDefault();
  }

  function applySpeed(p) {
    const prop = cfg.mods.speed.property;
    // Restore when turned off, or when the game swaps in a new player object.
    if (boosted && (!state.speed || boosted.player !== p)) {
      boosted.player[prop] = boosted.original;
      boosted = null;
    }
    if (state.speed && !boosted && typeof p[prop] === "number") {
      boosted = { player: p, original: p[prop] };
      p[prop] *= cfg.mods.speed.multiplier;
    }
  }

  function applyFly(p) {
    if (!state.fly) { flyPos = null; return; }
    if (!flyPos || flyPos.player !== p) flyPos = { player: p, x: p.x, y: p.y };
    const down = (...codes) => codes.some((c) => keys.has(c));
    const s = cfg.mods.fly.speed;
    flyPos.x += (down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft")) * s;
    flyPos.y += (down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp", "Space")) * s;
    // Overwrite whatever gravity and movement did this frame.
    p.x = flyPos.x;
    p.y = flyPos.y;
    p.vx = 0;
    p.vy = 0;
  }

  function drawTracers(c, p) {
    const r = c.getBoundingClientRect();
    Object.assign(overlay.style, {
      left: r.left + "px", top: r.top + "px",
      width: r.width + "px", height: r.height + "px",
    });
    overlay.width = c.width; // resizing also clears the overlay
    overlay.height = c.height;
    if (!state.tracers || !p) return;

    const cam = camera();
    const centre = (o) => [
      o.x + (o.width || 0) / 2 - cam.x,
      o.y + (o.height || 0) / 2 - cam.y,
    ];
    ctx.strokeStyle = cfg.mods.tracers.color;
    ctx.lineWidth = 2;
    for (const target of game().targets || []) {
      if (target === p) continue;
      ctx.beginPath();
      ctx.moveTo(...centre(p));
      ctx.lineTo(...centre(target));
      ctx.stroke();
    }
  }

  function tick() {
    const p = player(), c = canvas();
    document.getElementById("modmenu-status").textContent =
      !p ? "No player found (see README)" : !c ? "No canvas found" : "";
    if (p) {
      applySpeed(p);
      applyFly(p);
    }
    if (c) drawTracers(c, p);
    requestAnimationFrame(tick);
  }
})();
