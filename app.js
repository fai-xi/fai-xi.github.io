const typeColors = {
  normal: "#9c94a8", fire: "#e8784e", water: "#5c9ce0", electric: "#e0bd48", grass: "#72ad5e",
  ice: "#75c8cf", fighting: "#c95b55", poison: "#a86bc4", ground: "#c48d5a", flying: "#8aa8dc",
  psychic: "#d96ea0", bug: "#92ab48", rock: "#ad966e", ghost: "#8c72c7", dragon: "#7461de",
  dark: "#756a85", steel: "#8b9cad", fairy: "#d98cbd"
};
const statLabels = { hp: "HP", attack: "Attack", defence: "Defense", special_attack: "Sp. Atk", special_defence: "Sp. Def", speed: "Speed" };
const state = { data: null, query: "", type: "all", kind: "all", moon: "blue" };

const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
const typePill = (type) => `<span class="type-pill"><i class="type-dot" style="--dot-color:${typeColors[type] ?? "#9b8fb5"}"></i>${escapeHtml(type)}</span>`;
const formatDex = (dex) => dex ? `No. ${String(dex).padStart(4, "0")}` : "Form";

function setHeroMoon(moonId) {
  if (!state.data?.events?.length) return;
  const event = state.data.events.find((entry) => entry.id === moonId) || state.data.events.find((entry) => entry.id === "blue") || state.data.events[0];
  if (!event) return;
  state.moon = event.id;
  const orbit = document.querySelector("#hero-orbit");
  const img = document.querySelector("#hero-moon");
  const caption = document.querySelector("#hero-moon-caption");
  if (orbit) orbit.dataset.tone = event.tone || "azure";
  if (img) {
    img.src = event.image || "";
    img.alt = event.name || "Moon";
  }
  if (caption) caption.textContent = event.summary || "";
  document.querySelectorAll(".orbit-label[data-moon]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.moon === event.id);
  });
}

function renderCreatures() {
  const grid = document.querySelector("#creature-grid");
  const query = state.query.trim().toLowerCase();
  const filtered = state.data.creatures.filter((creature) => {
    const searchText = [creature.name, creature.kind, ...creature.types, ...creature.abilities.map((ability) => ability.name), ...creature.labels].join(" ").toLowerCase();
    const matchesQuery = !query || searchText.includes(query);
    const matchesType = state.type === "all" || creature.types.includes(state.type);
    const matchesKind = state.kind === "all" || creature.kind === state.kind;
    return matchesQuery && matchesType && matchesKind;
  });

  const meta = document.querySelector("#results-meta");
  if (filtered.length === state.data.creatures.length) {
    meta.textContent = "Hover a card to preview its idle animation, or click to view its stats and moves.";
  } else {
    meta.textContent = `Showing ${filtered.length} of ${state.data.creatures.length} creatures.`;
  }

  grid.innerHTML = filtered.map((creature) => {
    const imgSrc = creature.pose || creature.idle || "";
    const idleSrc = creature.idle || imgSrc;
    return `<button class="creature-card" type="button" data-creature="${escapeHtml(creature.id)}">
      <div class="card-top">
        <span class="dex-num">${formatDex(creature.dex)}</span>
        <span class="kind-tag">${escapeHtml(creature.kind)}</span>
      </div>
      <div class="card-stage">
        <img src="${escapeHtml(imgSrc)}" data-pose="${escapeHtml(imgSrc)}" data-idle="${escapeHtml(idleSrc)}" alt="${escapeHtml(creature.name)} 3D model">
      </div>
      <h3>${escapeHtml(creature.name)}</h3>
      <div class="card-bottom">
        <div class="type-row">${creature.types.map(typePill).join("")}</div>
        ${creature.total ? `<span class="bst-tag">BST ${creature.total}</span>` : ""}
      </div>
    </button>`;
  }).join("");

  document.querySelector("#empty-state").hidden = filtered.length > 0;

  grid.querySelectorAll("[data-creature]").forEach((card) => {
    const img = card.querySelector("img");
    card.addEventListener("click", () => openCreature(card.dataset.creature));
    card.addEventListener("mouseenter", () => { if (img?.dataset.idle) img.src = img.dataset.idle; });
    card.addEventListener("mouseleave", () => { if (img?.dataset.pose) img.src = img.dataset.pose; });
    card.addEventListener("focus", () => { if (img?.dataset.idle) img.src = img.dataset.idle; });
    card.addEventListener("blur", () => { if (img?.dataset.pose) img.src = img.dataset.pose; });
  });
}

function renderFilters() {
  const kinds = ["all", "Fakemon", "Form"];
  const kindBox = document.querySelector("#kind-filters");
  kindBox.innerHTML = kinds.map((kind) => `<button class="segment-btn ${kind === "all" ? "active" : ""}" type="button" data-kind="${kind}">${kind === "all" ? "All" : kind}</button>`).join("");
  kindBox.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
    state.kind = button.dataset.kind;
    kindBox.querySelectorAll("button").forEach((item) => item.classList.toggle("active", item === button));
    renderCreatures();
  }));

  const types = [...new Set(state.data.creatures.flatMap((creature) => creature.types))].sort();
  const container = document.querySelector("#type-filters");
  container.innerHTML = ["all", ...types].map((type) => type === "all"
    ? `<button class="filter-chip active" type="button" data-type="all">All Types</button>`
    : `<button class="filter-chip" type="button" data-type="${type}"><i class="type-dot" style="--dot-color:${typeColors[type] ?? "#9b8fb5"}"></i>${type}</button>`
  ).join("");
  container.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
    state.type = button.dataset.type;
    container.querySelectorAll("button").forEach((item) => item.classList.toggle("active", item === button));
    renderCreatures();
  }));
}

function openCreature(id) {
  const creature = state.data.creatures.find((entry) => entry.id === id);
  if (!creature) return;

  const idleSrc = creature.idle || creature.pose || "";
  const poseSrc = creature.pose || creature.idle || "";
  const hasStats = Object.keys(creature.stats).length > 0;
  const statRows = Object.entries(creature.stats).map(([key, value]) => `
    <tr>
      <th>${statLabels[key] ?? escapeHtml(key)}</th>
      <td class="stat-val">${value}</td>
      <td><span class="stat-track"><i class="stat-fill ${value >= 100 ? "high" : ""}" style="width:${Math.min(100, (value / 160) * 100)}%"></i></span></td>
    </tr>`).join("");

  const levelMoves = creature.moves.filter((move) => /^\d+$/.test(move.method));
  const otherMoves = creature.moves.filter((move) => !/^\d+$/.test(move.method));
  const evolution = creature.evolution
    ? `<div class="detail-evo"><b>${escapeHtml(creature.evolution.from)}</b><span class="muted">&rarr; ${escapeHtml(creature.evolution.method)}${creature.evolution.requirements.length ? ` (${creature.evolution.requirements.map(escapeHtml).join(", ")})` : ""} &rarr;</span><b>${escapeHtml(creature.name)}</b></div>`
    : "";

  const container = document.querySelector("#dialog-content");
  container.innerHTML = `
    <div class="record-head">
      <div>
        <div class="detail-meta">
          <span class="dex-num">${formatDex(creature.dex)}</span>
          <span class="kind-tag">${escapeHtml(creature.kind)}</span>
        </div>
        <h2>${escapeHtml(creature.name)}</h2>
        <div class="type-row">${creature.types.map(typePill).join("")}</div>
        <div class="detail-lore">
          ${creature.lore.length ? creature.lore.map((line) => `<p>${escapeHtml(line)}</p>`).join("") : "<p>No dex entry written yet.</p>"}
        </div>
        ${evolution}
      </div>
      <div class="record-showcase">
        <div class="record-stage">
          <img id="detail-model-img" src="${escapeHtml(idleSrc)}" alt="${escapeHtml(creature.name)} animated idle">
        </div>
        <div class="mode-toggle">
          <button class="mode-btn active" type="button" data-mode="idle">Idle Animation</button>
          <button class="mode-btn" type="button" data-mode="pose">Static Pose</button>
        </div>
      </div>
    </div>

    <div class="detail-strip">
      <div class="strip-cell">
        <span class="label">Abilities</span>
        <div class="ability-list">${creature.abilities.map((ability) => `<span class="ability-tag">${escapeHtml(ability.name)}${ability.hidden ? "<small>(Hidden)</small>" : ""}</span>`).join("") || "Inherits base species"}</div>
      </div>
      <div class="strip-cell">
        <span class="label">Height / Weight</span>
        <b>${creature.height ? `${(creature.height / 10).toFixed(1)} m` : "-"} / ${creature.weight ? `${(creature.weight / 10).toFixed(1)} kg` : "-"}</b>
      </div>
      <div class="strip-cell">
        <span class="label">Catch Rate</span>
        <b>${creature.catchRate ?? "-"}</b>
      </div>
      <div class="strip-cell">
        <span class="label">Base Stat Total</span>
        <b>${creature.total || "Base species"}</b>
      </div>
    </div>

    <div class="detail-grid">
      <section class="panel-box">
        <h3>Base Stats</h3>
        ${hasStats ? `<table class="stats-table">${statRows}<tr><th>Total</th><td class="stat-val">${creature.total}</td><td></td></tr></table>` : `<p class="empty-state">Inherits base species stats.</p>`}
      </section>
      ${creature.drops.length ? `
        <section class="panel-box">
          <h3>Drops</h3>
          <table class="data-table">
            <thead><tr><th>Item</th><th>Chance / Quantity</th></tr></thead>
            <tbody>${creature.drops.map((drop) => `<tr><td>${escapeHtml(drop.name)}</td><td>${drop.chance ? `${drop.chance}%` : escapeHtml(drop.quantity || "1")}</td></tr>`).join("")}</tbody>
          </table>
        </section>` : ""}
      ${(levelMoves.length || otherMoves.length) ? `
        <section class="panel-box">
          <h3>Learnset</h3>
          <div class="learnset-wrap">
            <div>
              <table class="data-table">
                <thead><tr><th>Lv.</th><th>Level Up Moves</th></tr></thead>
                <tbody>${levelMoves.map((move) => `<tr><td class="col-code">${escapeHtml(move.method)}</td><td>${escapeHtml(move.name)}</td></tr>`).join("") || `<tr><td colspan="2">None</td></tr>`}</tbody>
              </table>
            </div>
            <div>
              <table class="data-table">
                <thead><tr><th>Method</th><th>Other Moves</th></tr></thead>
                <tbody>${otherMoves.map((move) => `<tr><td class="col-code">${escapeHtml(move.method.toUpperCase())}</td><td>${escapeHtml(move.name)}</td></tr>`).join("") || `<tr><td colspan="2">None</td></tr>`}</tbody>
              </table>
            </div>
          </div>
        </section>` : ""}
    </div>`;

  const detailImg = container.querySelector("#detail-model-img");
  container.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.mode;
      detailImg.src = mode === "pose" ? poseSrc : idleSrc;
      container.querySelectorAll(".mode-btn").forEach((other) => other.classList.toggle("active", other === btn));
    });
  });

  const dialog = document.querySelector("#creature-dialog");
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  history.replaceState(null, "", `#creature=${encodeURIComponent(id)}`);
}

function renderEvents() {
  document.querySelector("#event-grid").innerHTML = state.data.events.map((event) => `
    <article class="event-card ${escapeHtml(event.tone || "azure")}">
      <img src="${escapeHtml(event.image)}" alt="${escapeHtml(event.name)}">
      <p class="eyebrow">Lunar Condition</p>
      <h3>${escapeHtml(event.name)}</h3>
      <p class="event-summary">${escapeHtml(event.summary)}</p>
      <p>${escapeHtml(event.detail || "")}</p>
    </article>`).join("");
}

function renderArtifacts() {
  document.querySelector("#artifact-grid").innerHTML = state.data.items.map((item) => `
    <article class="item-card">
      <div class="item-tile">${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}">` : ""}</div>
      <div>
        <h3>${escapeHtml(item.name)}</h3>
        <p>${escapeHtml(item.description || "")}</p>
        ${item.lore ? `<p class="item-lore">${escapeHtml(item.lore)}</p>` : ""}
      </div>
    </article>`).join("");
}

async function init() {
  const response = await fetch("data/fmm.json");
  if (!response.ok) throw new Error("Failed to load wiki data.");
  state.data = await response.json();
  document.querySelector("#brand-icon").src = state.data.logo;
  document.querySelector("#footer-icon").src = state.data.logo;
  document.querySelector("#creature-count").textContent = state.data.creatures.length;
  document.querySelector("#event-count").textContent = state.data.events.length;
  document.querySelector("#item-count").textContent = state.data.items.length;
  setHeroMoon("blue");
  renderFilters();
  renderCreatures();
  renderEvents();
  renderArtifacts();

  if (location.hash.startsWith("#creature=")) {
    openCreature(decodeURIComponent(location.hash.split("=")[1]));
  }
}

document.querySelectorAll(".orbit-label[data-moon]").forEach((button) => {
  button.addEventListener("click", () => setHeroMoon(button.dataset.moon));
});
document.querySelector("#search-input").addEventListener("input", (event) => {
  state.query = event.target.value;
  renderCreatures();
});
document.querySelector(".search-jump").addEventListener("click", () => {
  document.querySelector("#creatures").scrollIntoView();
  document.querySelector("#site-nav").classList.remove("open");
  document.querySelector(".menu-button").setAttribute("aria-expanded", "false");
  setTimeout(() => document.querySelector("#search-input").focus(), 350);
});
document.querySelector(".menu-button").addEventListener("click", (event) => {
  const nav = document.querySelector("#site-nav");
  const open = nav.classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", String(open));
});
document.querySelectorAll("#site-nav a").forEach((link) => {
  link.addEventListener("click", () => {
    document.querySelector("#site-nav").classList.remove("open");
    document.querySelector(".menu-button").setAttribute("aria-expanded", "false");
  });
});
document.querySelector(".dialog-close").addEventListener("click", () => {
  document.querySelector("#creature-dialog").close();
});
document.querySelector("#creature-dialog").addEventListener("close", () => {
  if (location.hash.startsWith("#creature=")) {
    history.replaceState(null, "", "#creatures");
  }
});
document.querySelector("#creature-dialog").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});

init().catch((error) => {
  document.querySelector("#creature-grid").innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`;
});