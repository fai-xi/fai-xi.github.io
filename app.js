const typeColors = {
  normal: "#9a93a4", fire: "#e7774d", water: "#5b9cd6", electric: "#e4bd47", grass: "#72aa61",
  ice: "#79c8cf", fighting: "#c55a55", poison: "#9a63b8", ground: "#bf8b5e", flying: "#8da9d9",
  psychic: "#d36d9e", bug: "#8fa64b", rock: "#aa936e", ghost: "#7867a8", dragon: "#705bd3",
  dark: "#5f566b", steel: "#8798a7", fairy: "#d78db9"
};
const statLabels = { hp: "HP", attack: "Attack", defence: "Defense", special_attack: "Sp. Atk", special_defence: "Sp. Def", speed: "Speed" };
const state = { data: null, query: "", type: "all" };

const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
const typeBadge = (type) => `<span class="type-badge" style="--type-color:${typeColors[type] ?? "#777"}">${escapeHtml(type)}</span>`;
const formatDex = (dex) => dex ? `No. ${String(dex).padStart(4, "0")}` : "Archive form";
const primaryColor = (creature) => typeColors[creature.types[0]] ?? "#8c6bb1";

function renderCreatures() {
  const grid = document.querySelector("#creature-grid");
  const query = state.query.trim().toLowerCase();
  const filtered = state.data.creatures.filter((creature) => {
    const searchText = [creature.name, ...creature.types, ...creature.abilities.map((ability) => ability.name), ...creature.labels].join(" ").toLowerCase();
    return (!query || searchText.includes(query)) && (state.type === "all" || creature.types.includes(state.type));
  });
  grid.innerHTML = filtered.map((creature) => {
    const values = Object.values(creature.stats);
    return `<button class="creature-card" type="button" data-creature="${escapeHtml(creature.id)}" style="--type-color:${primaryColor(creature)}">
      <div class="card-top"><span class="dex-number">${formatDex(creature.dex)}</span><span class="kind-label">${escapeHtml(creature.kind)}</span></div>
      <h3>${escapeHtml(creature.name)}</h3>
      <div class="type-row">${creature.types.map(typeBadge).join("")}</div>
      <p class="card-lore">${escapeHtml(creature.lore[0] || "Field notes pending.")}</p>
      <div class="card-footer"><span>Base total ${creature.total || "—"}</span><span class="stat-spark">${values.map((value) => `<i style="height:${Math.max(4, value / 7)}px"></i>`).join("")}</span></div>
    </button>`;
  }).join("");
  document.querySelector("#empty-state").hidden = filtered.length > 0;
  grid.querySelectorAll("[data-creature]").forEach((button) => button.addEventListener("click", () => openCreature(button.dataset.creature)));
}

function renderFilters() {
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
  const levelMoves = creature.moves.filter((move) => /^\d+$/.test(move.method)).slice(0, 18);
  const otherMoves = creature.moves.filter((move) => !/^\d+$/.test(move.method)).slice(0, 20);
  const statRows = Object.entries(creature.stats).map(([key, value]) => `<div class="stat-row"><span>${statLabels[key] ?? key}</span><b>${value}</b><span class="stat-track"><i style="width:${Math.min(100, value / 1.5)}%"></i></span></div>`).join("");
  const evolution = creature.evolution ? `<div class="evolution-note">Evolves from <b>${escapeHtml(creature.evolution.from)}</b> via ${escapeHtml(creature.evolution.method.toLowerCase())}${creature.evolution.requirements.length ? ` &bull; ${creature.evolution.requirements.map(escapeHtml).join(" &bull; ")}` : ""}.</div>` : "";
  document.querySelector("#dialog-content").innerHTML = `
    <div class="record-head">
      <div><p class="eyebrow">${escapeHtml(creature.kind)} &bull; ${formatDex(creature.dex)}</p><h2>${escapeHtml(creature.name)}</h2><div class="type-row">${creature.types.map(typeBadge).join("")}</div>${creature.lore.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}</div>
      <div class="record-texture">${creature.texture ? `<img src="${escapeHtml(creature.texture)}" alt="${escapeHtml(creature.name)} source texture">` : `<span>Visual record pending</span>`}</div>
    </div>
    <div class="record-grid">
      <div>
        <section class="record-section"><h3>Base statistics &bull; ${creature.total || "-"}</h3><div class="stat-list">${statRows}</div></section>
        <section class="record-section"><h3>Known abilities</h3><div class="pill-list">${creature.abilities.map((ability) => `<span class="record-pill">${escapeHtml(ability.name)}</span>`).join("") || "Unknown"}</div></section>
        ${evolution ? `<section class="record-section"><h3>Evolution record</h3>${evolution}</section>` : ""}
      </div>
      <div>
        <section class="record-section"><h3>Level techniques</h3><div class="move-list">${levelMoves.map((move) => `<span class="move-pill"><small>Lv. ${move.method}</small>${escapeHtml(move.name)}</span>`).join("") || "No level data recorded."}</div></section>
        <section class="record-section"><h3>Other techniques</h3><div class="move-list">${otherMoves.map((move) => `<span class="move-pill"><small>${escapeHtml(move.method.toUpperCase())}</small>${escapeHtml(move.name)}</span>`).join("") || "No additional data recorded."}</div></section>
        ${creature.drops.length ? `<section class="record-section"><h3>Field drops</h3><ul class="drop-list">${creature.drops.map((drop) => `<li><span>${escapeHtml(drop.name)}</span><b>${drop.chance ? `${drop.chance}%` : drop.quantity || "Recorded"}</b></li>`).join("")}</ul></section>` : ""}
      </div>
    </div>`;
  const dialog = document.querySelector("#creature-dialog");
  dialog.showModal();
  history.replaceState(null, "", `#creature=${encodeURIComponent(id)}`);
}

function renderEvents() {
  document.querySelector("#event-grid").innerHTML = state.data.events.map((event) => `<article class="event-card ${event.tone}"><img src="${event.image}" alt="${escapeHtml(event.name)}"><p class="eyebrow">Lunar condition</p><h3>${escapeHtml(event.name)}</h3><p class="event-summary">${escapeHtml(event.summary)}</p><p>${escapeHtml(event.detail || "World effects documented in the active mod build.")}</p></article>`).join("");
}

function renderArtifacts() {
  document.querySelector("#artifact-grid").innerHTML = state.data.items.map((item) => `<article class="artifact-card"><div class="artifact-icon">${item.image ? `<img src="${item.image}" alt="">` : "✦"}</div><div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.description || item.lore || "Archive note pending.")}</p></div></article>`).join("");
}

async function init() {
  const response = await fetch("data/fmm.json");
  if (!response.ok) throw new Error("Archive data could not be loaded.");
  state.data = await response.json();
  document.querySelector("#brand-icon").src = state.data.logo;
  document.querySelector("#footer-icon").src = state.data.logo;
  document.querySelector("#hero-moon").src = state.data.events.find((event) => event.id === "blue")?.image || "";
  document.querySelector("#creature-count").textContent = state.data.creatures.length;
  document.querySelector("#artifact-count").textContent = state.data.items.length;
  renderFilters(); renderCreatures(); renderEvents(); renderArtifacts();
  const hashId = location.hash.startsWith("#creature=") ? decodeURIComponent(location.hash.split("=")[1]) : null;
  if (hashId) openCreature(hashId);
}

document.querySelector("#search-input").addEventListener("input", (event) => { state.query = event.target.value; renderCreatures(); });
document.querySelector(".search-jump").addEventListener("click", () => { document.querySelector("#bestiary").scrollIntoView(); setTimeout(() => document.querySelector("#search-input").focus(), 400); });
document.querySelector(".menu-button").addEventListener("click", (event) => { const nav = document.querySelector("#site-nav"); nav.classList.toggle("open"); event.currentTarget.setAttribute("aria-expanded", nav.classList.contains("open")); });
document.querySelectorAll("#site-nav a").forEach((link) => link.addEventListener("click", () => document.querySelector("#site-nav").classList.remove("open")));
document.querySelector(".dialog-close").addEventListener("click", () => document.querySelector("#creature-dialog").close());
document.querySelector("#creature-dialog").addEventListener("close", () => { if (location.hash.startsWith("#creature=")) history.replaceState(null, "", "#bestiary"); });
document.querySelector("#creature-dialog").addEventListener("click", (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });
init().catch((error) => { document.querySelector("#creature-grid").innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`; });
