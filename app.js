const typeColors = {
  normal: "#9199a1", fire: "#e35d3b", water: "#3f8ae0", electric: "#d4a72c", grass: "#4fa845",
  ice: "#57b7c2", fighting: "#c23b4a", poison: "#9549b3", ground: "#bd743c", flying: "#7494d4",
  psychic: "#d9577c", bug: "#82a329", rock: "#a69464", ghost: "#62539e", dragon: "#5458cc",
  dark: "#564f5e", steel: "#558194", fairy: "#d46eb8"
};
const statLabels = { hp: "HP", attack: "Attack", defence: "Defense", special_attack: "Sp. Atk", special_defence: "Sp. Def", speed: "Speed" };
const state = { data: null, query: "", type: "all", kind: "all" };

const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
const typeBadge = (type) => `<span class="type-badge" style="--type-color:${typeColors[type] ?? "#687285"}">${escapeHtml(type)}</span>`;
const formatDex = (dex) => dex ? `No. ${String(dex).padStart(4, "0")}` : "Form";
const primaryColor = (creature) => typeColors[creature.types[0]] ?? "#3169c4";
const statTier = (value) => value < 60 ? "low" : value < 90 ? "mid" : value < 115 ? "good" : "high";

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  const btn = document.querySelector("#theme-toggle");
  if (btn) btn.textContent = isDark ? "Light Mode" : "Dark Mode";
  try { localStorage.setItem("fmm-wiki-theme", isDark ? "dark" : "light"); } catch {}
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
  container.innerHTML = ["all", ...types].map((type) => type === "all"
    ? `<button class="filter-chip active" type="button" data-type="all">All Types</button>`
    : `<button class="filter-chip type-chip" type="button" data-type="${type}" style="--type-color:${typeColors[type] ?? "#687285"}">${type}</button>`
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
      <td class="stat-bar-cell"><span class="stat-track"><i class="stat-fill ${statTier(value)}" style="width:${Math.min(100, (value / 160) * 100)}%"></i></span></td>
    </tr>`).join("");

  const levelMoves = creature.moves.filter((move) => /^\d+$/.test(move.method));
  const otherMoves = creature.moves.filter((move) => !/^\d+$/.test(move.method));
  const evolution = creature.evolution
    ? `<div class="evo-strip"><b>${escapeHtml(creature.evolution.from)}</b><span>&rarr;</span><span class="evo-method">${escapeHtml(creature.evolution.method)}${creature.evolution.requirements.length ? `: ${creature.evolution.requirements.map(escapeHtml).join(", ")}` : ""}</span><span>&rarr;</span><b>${escapeHtml(creature.name)}</b></div>`
    : null;

  document.querySelector("#dialog-title").textContent = `${creature.name} (${formatDex(creature.dex)})`;
  document.querySelector("#dialog-content").innerHTML = `
    <div class="wiki-entry" style="--type-color:${primaryColor(creature)}">
      <div class="entry-main">
        <section class="wiki-box">
          <h3>Pokedex Entry</h3>
          ${creature.lore.length ? creature.lore.map((line) => `<p class="dex-quote">${escapeHtml(line)}</p>`).join("") : "<p class=\"dex-quote\">No dex entry written yet.</p>"}
        </section>
        ${evolution ? `<section class="wiki-box"><h3>Evolution</h3>${evolution}</section>` : ""}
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
                  <thead><tr><th>Lv.</th><th>By Leveling Up</th></tr></thead>
                  <tbody>${levelMoves.map((move) => `<tr><td class="move-col">${escapeHtml(move.method)}</td><td>${escapeHtml(move.name)}</td></tr>`).join("") || `<tr><td colspan="2">None</td></tr>`}</tbody>
                </table>
              </div>
              <div>
                <table class="move-table">
                  <thead><tr><th>Method</th><th>Other Moves</th></tr></thead>
                  <tbody>${otherMoves.map((move) => `<tr><td class="move-col">${escapeHtml(move.method.toUpperCase())}</td><td>${escapeHtml(move.name)}</td></tr>`).join("") || `<tr><td colspan="2">None</td></tr>`}</tbody>
                </table>
              </div>
            </div>
          </section>` : ""}
      </div>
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
        <div class="info-rows">
          <div class="info-row"><span class="info-row-label">Type</span><div class="type-row">${creature.types.map(typeBadge).join("")}</div></div>
          <div class="info-row"><span class="info-row-label">Category</span>${escapeHtml(creature.kind)}</div>
          <div class="info-row"><span class="info-row-label">Abilities</span>${creature.abilities.map((ability) => `<span class="ability-pill">${escapeHtml(ability.name)}${ability.hidden ? "<small>(Hidden)</small>" : ""}</span>`).join("") || "Inherits base species"}</div>
          ${creature.height || creature.weight ? `<div class="info-row"><span class="info-row-label">Height / Weight</span>${creature.height ? `${(creature.height / 10).toFixed(1)} m` : "-"} / ${creature.weight ? `${(creature.weight / 10).toFixed(1)} kg` : "-"}</div>` : ""}
          ${creature.catchRate ? `<div class="info-row"><span class="info-row-label">Catch Rate</span>${creature.catchRate}</div>` : ""}
        </div>
      </aside>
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
      <div class="event-body">
        <p class="event-summary">${escapeHtml(event.summary)}</p>
        <p class="event-detail">${escapeHtml(event.detail || "")}</p>
      </div>
    </article>`).join("");
}

function renderArtifacts() {
  document.querySelector("#artifact-grid").innerHTML = state.data.items.map((item) => `
    <tr>
      <td class="bag-sprite-cell"><div class="bag-slot">${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}">` : ""}</div></td>
      <td class="bag-name">${escapeHtml(item.name)}</td>
      <td>
        <div>${escapeHtml(item.description || "")}</div>
        ${item.lore ? `<div class="bag-lore">${escapeHtml(item.lore)}</div>` : ""}
      </td>
    </tr>`).join("");
}

async function init() {
  let savedTheme = "light";
  try { savedTheme = localStorage.getItem("fmm-wiki-theme") || "light"; } catch {}
  applyTheme(savedTheme);

  const response = await fetch("data/fmm.json");
  if (!response.ok) throw new Error("Failed to load wiki data.");
  state.data = await response.json();
  document.querySelector("#brand-icon").src = state.data.logo;
  document.querySelector("#footer-icon").src = state.data.logo;
  const mythBall = state.data.items.find((item) => item.id === "myth_ball");
  if (mythBall?.image) document.querySelector("#intro-ball").src = mythBall.image;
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

document.querySelector("#theme-toggle").addEventListener("click", () => {
  const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  applyTheme(cur === "dark" ? "light" : "dark");
});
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
