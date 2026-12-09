const typeColors = {
  normal: "#7f7a88", fire: "#cf5d38", water: "#3f7ec2", electric: "#b8911e", grass: "#4f8d41",
  ice: "#4fa2ab", fighting: "#a8443e", poison: "#834ba3", ground: "#a37444", flying: "#6483ba",
  psychic: "#b84e82", bug: "#748b2d", rock: "#8e7850", ghost: "#5c4d8f", dragon: "#5441b8",
  dark: "#4f4659", steel: "#647687", fairy: "#b96696"
};
const statLabels = { hp: "HP", attack: "Attack", defence: "Defense", special_attack: "Sp. Atk", special_defence: "Sp. Def", speed: "Speed" };
const state = { data: null, query: "", type: "all", kind: "all" };

const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
const typeBadge = (type) => `<span class="type-badge" style="--type-color:${typeColors[type] ?? "#666"}">${escapeHtml(type)}</span>`;
const formatDex = (dex) => dex ? `#${String(dex).padStart(4, "0")}` : "Form";
const primaryColor = (creature) => typeColors[creature.types[0]] ?? "#6aa6e8";
const statTier = (value) => value < 60 ? "low" : value < 90 ? "mid" : value < 115 ? "good" : "high";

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

  grid.innerHTML = filtered.map((creature) => {
    const imgSrc = creature.pose || creature.idle || "";
    const idleSrc = creature.idle || imgSrc;
    return `<button class="creature-card" type="button" data-creature="${escapeHtml(creature.id)}" style="--type-color:${primaryColor(creature)}">
      <div class="card-meta">
        <span class="dex-num">${formatDex(creature.dex)}</span>
        <span class="kind-tag">${escapeHtml(creature.kind)}</span>
      </div>
      <div class="card-stage">
        <img src="${escapeHtml(imgSrc)}" data-pose="${escapeHtml(imgSrc)}" data-idle="${escapeHtml(idleSrc)}" alt="${escapeHtml(creature.name)} 3D model">
      </div>
      <h3>${escapeHtml(creature.name)}</h3>
      <div class="card-bottom">
        <div class="type-row">${creature.types.map(typeBadge).join("")}</div>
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
  kindBox.innerHTML = kinds.map((kind) => `<button class="filter-chip ${kind === "all" ? "active" : ""}" type="button" data-kind="${kind}">${kind}</button>`).join("");
  kindBox.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
    state.kind = button.dataset.kind;
    kindBox.querySelectorAll("button").forEach((item) => item.classList.toggle("active", item === button));
    renderCreatures();
  }));

  const types = [...new Set(state.data.creatures.flatMap((creature) => creature.types))].sort();
  const container = document.querySelector("#type-filters");
  container.innerHTML = ["all", ...types].map((type) => `<button class="filter-chip ${type === "all" ? "active" : ""}" type="button" data-type="${type}">${type}</button>`).join("");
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
      <td><span class="stat-track"><i class="stat-fill ${statTier(value)}" style="width:${Math.min(100, (value / 160) * 100)}%"></i></span></td>
    </tr>`).join("");

  const levelMoves = creature.moves.filter((move) => /^\d+$/.test(move.method));
  const otherMoves = creature.moves.filter((move) => !/^\d+$/.test(move.method));
  const evolution = creature.evolution
    ? `From <b>${escapeHtml(creature.evolution.from)}</b> via ${escapeHtml(creature.evolution.method)}${creature.evolution.requirements.length ? ` (${creature.evolution.requirements.map(escapeHtml).join(", ")})` : ""}`
    : null;

  document.querySelector("#dialog-title").textContent = `${creature.name} (${formatDex(creature.dex)})`;
  document.querySelector("#dialog-content").innerHTML = `
    <div class="wiki-entry" style="--type-color:${primaryColor(creature)}">
      <aside class="infobox">
        <div class="infobox-head">
          <h2>${escapeHtml(creature.name)}</h2>
          <span class="dex-num">${formatDex(creature.dex)}</span>
        </div>
        <div class="infobox-stage">
          <img id="modal-model-img" src="${escapeHtml(idleSrc)}" alt="${escapeHtml(creature.name)} animated idle">
        </div>
        <div class="mode-toggle">
          <button class="mode-btn active" type="button" data-mode="idle">Idle Animation</button>
          <button class="mode-btn" type="button" data-mode="pose">Static Pose</button>
        </div>
        <table class="info-table">
          <tr><th>Type</th><td><div class="type-row">${creature.types.map(typeBadge).join("")}</div></td></tr>
          <tr><th>Category</th><td>${escapeHtml(creature.kind)}</td></tr>
          <tr><th>Abilities</th><td>${creature.abilities.map((ability) => `<span class="ability-pill">${escapeHtml(ability.name)}${ability.hidden ? "<small>(Hidden)</small>" : ""}</span>`).join("") || "Inherits base species"}</td></tr>
          ${creature.height || creature.weight ? `<tr><th>Size</th><td>${creature.height ? `${(creature.height / 10).toFixed(1)} m` : "-"} / ${creature.weight ? `${(creature.weight / 10).toFixed(1)} kg` : "-"}</td></tr>` : ""}
          ${creature.catchRate ? `<tr><th>Catch Rate</th><td>${creature.catchRate}</td></tr>` : ""}
          ${evolution ? `<tr><th>Evolution</th><td>${evolution}</td></tr>` : ""}
        </table>
      </aside>
      <div class="entry-main">
        <section class="wiki-box">
          <h3>Pokedex Entry</h3>
          ${creature.lore.length ? creature.lore.map((line) => `<p>${escapeHtml(line)}</p>`).join("") : "<p>No dex entry written yet.</p>"}
        </section>
        <section class="wiki-box">
          <h3>Base Stats</h3>
          ${hasStats ? `<table class="stats-table">${statRows}<tr><th>Total</th><td class="stat-val">${creature.total}</td><td></td></tr></table>` : "<p>Inherits base species stats.</p>"}
        </section>
        ${creature.drops.length ? `
          <section class="wiki-box">
            <h3>Drops</h3>
            <table class="move-table">
              <thead><tr><th>Item</th><th>Chance / Quantity</th></tr></thead>
              <tbody>${creature.drops.map((drop) => `<tr><td>${escapeHtml(drop.name)}</td><td>${drop.chance ? `${drop.chance}%` : escapeHtml(drop.quantity || "1")}</td></tr>`).join("")}</tbody>
            </table>
          </section>` : ""}
        ${(levelMoves.length || otherMoves.length) ? `
          <section class="wiki-box">
            <h3>Learnset</h3>
            <div class="learnset-wrap">
              <div>
                <table class="move-table">
                  <thead><tr><th>Lv.</th><th>Move</th></tr></thead>
                  <tbody>${levelMoves.map((move) => `<tr><td class="move-col">${escapeHtml(move.method)}</td><td>${escapeHtml(move.name)}</td></tr>`).join("") || `<tr><td colspan="2">None</td></tr>`}</tbody>
                </table>
              </div>
              <div>
                <table class="move-table">
                  <thead><tr><th>Method</th><th>Move</th></tr></thead>
                  <tbody>${otherMoves.map((move) => `<tr><td class="move-col">${escapeHtml(move.method.toUpperCase())}</td><td>${escapeHtml(move.name)}</td></tr>`).join("") || `<tr><td colspan="2">None</td></tr>`}</tbody>
                </table>
              </div>
            </div>
          </section>` : ""}
      </div>
    </div>`;

  const modalImg = document.querySelector("#modal-model-img");
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.mode;
      modalImg.src = mode === "pose" ? poseSrc : idleSrc;
      document.querySelectorAll(".mode-btn").forEach((other) => other.classList.toggle("active", other === btn));
    });
  });

  const dialog = document.querySelector("#creature-dialog");
  dialog.showModal();
  history.replaceState(null, "", `#creature=${encodeURIComponent(id)}`);
}

function renderEvents() {
  document.querySelector("#event-grid").innerHTML = state.data.events.map((event) => `
    <article class="event-card ${event.tone}">
      <div class="event-head">
        <img src="${escapeHtml(event.image)}" alt="${escapeHtml(event.name)}">
        <h3>${escapeHtml(event.name)}</h3>
      </div>
      <p class="event-summary">${escapeHtml(event.summary)}</p>
      <p class="event-detail">${escapeHtml(event.detail || "")}</p>
    </article>`).join("");
}

function renderArtifacts() {
  document.querySelector("#artifact-grid").innerHTML = state.data.items.map((item) => `
    <article class="item-card">
      <div class="item-icon">${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}">` : ""}</div>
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
  renderFilters();
  renderCreatures();
  renderEvents();
  renderArtifacts();
  const hashId = location.hash.startsWith("#creature=") ? decodeURIComponent(location.hash.split("=")[1]) : null;
  if (hashId) openCreature(hashId);
}

document.querySelector("#search-input").addEventListener("input", (event) => {
  state.query = event.target.value;
  renderCreatures();
});
document.querySelector(".menu-button").addEventListener("click", (event) => {
  const nav = document.querySelector("#site-nav");
  nav.classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", nav.classList.contains("open"));
});
document.querySelectorAll("#site-nav a").forEach((link) => link.addEventListener("click", () => document.querySelector("#site-nav").classList.remove("open")));
document.querySelector(".dialog-close").addEventListener("click", () => document.querySelector("#creature-dialog").close());
document.querySelector("#creature-dialog").addEventListener("close", () => {
  if (location.hash.startsWith("#creature=")) history.replaceState(null, "", "#pokedex");
});
document.querySelector("#creature-dialog").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});
init().catch((error) => {
  document.querySelector("#creature-grid").innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`;
});
