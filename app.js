const typeColors = {
  normal: "#9c94a8", fire: "#e8784e", water: "#5c9ce0", electric: "#e0bd48", grass: "#72ad5e",
  ice: "#75c8cf", fighting: "#c95b55", poison: "#a86bc4", ground: "#c48d5a", flying: "#8aa8dc",
  psychic: "#d96ea0", bug: "#92ab48", rock: "#ad966e", ghost: "#8c72c7", dragon: "#7461de",
  dark: "#756a85", steel: "#8b9cad", fairy: "#d98cbd"
};
const statLabels = { hp: "HP", attack: "Attack", defence: "Defense", special_attack: "Sp. Atk", special_defence: "Sp. Def", speed: "Speed" };
const state = {
  data: null,
  moon: "blue",
  dex: { query: "", category: "all", type: "all", sort: "family", view: "grid" },
  mechTab: "abilities",
  mechQuery: ""
};

const esc = (v = "") => String(v).replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[c]);
const typePill = (t) => `<span class="type-pill" style="--tcol:${typeColors[t] ?? "#8c72c7"}">${esc(t)}</span>`;
const statTierClass = (v) => (v >= 150 ? "stat-tier-5" : v >= 120 ? "stat-tier-4" : v >= 90 ? "stat-tier-3" : v >= 60 ? "stat-tier-2" : "stat-tier-1");
const statBounds = (k, base) => {
  if (k === "hp") return [base * 2 + 110, base * 2 + 204];
  return [Math.floor((base * 2 + 5) * 0.9), Math.floor((base * 2 + 99) * 1.1)];
};

let linkRegex = null;
const linkTargetMap = new Map();
function buildLinkIndex() {
  linkTargetMap.clear();
  const addTerm = (label, href) => {
    if (!label) return;
    linkTargetMap.set(label.toLowerCase(), href);
  };
  for (const c of state.data.creatures) addTerm(c.name, `#pokemon/${c.id}`);
  for (const m of state.data.moves) addTerm(m.name, `#move/${m.id}`);
  for (const it of state.data.items) {
    addTerm(it.name, `#item/${it.id}`);
    addTerm(`${it.name}s`, `#item/${it.id}`);
  }
  addTerm("Stardais altar", "#item/stardais_aurelia");
  addTerm("Stardais", "#item/stardais_aurelia");
  addTerm("Oathblade", "#item/oathblade");
  addTerm("Bloodstone", "#item/bloodstone");
  addTerm("Bloodstones", "#item/bloodstone");
  addTerm("Firmanent Shards", "#item/firmanent_shard");
  addTerm("Harpy Feathers", "#item/harpy_feather");
  addTerm("Blood Gemstones", "#item/blood_gemstone");
  addTerm("Harvest Gemstones", "#item/harvest_gemstone");
  addTerm("Blue Gemstones", "#item/blue_gemstone");
  addTerm("Blood Moons", "#moon/blood");
  addTerm("Blood Moon", "#moon/blood");
  addTerm("Harvest Moons", "#moon/harvest");
  addTerm("Harvest Moon", "#moon/harvest");
  addTerm("Blue Moons", "#moon/blue");
  addTerm("Blue Moon", "#moon/blue");
  addTerm("Moon Temple", "#structures");
  const sorted = [...linkTargetMap.keys()].sort((a, b) => b.length - a.length);
  const pattern = sorted.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  linkRegex = pattern ? new RegExp(`\\b(${pattern})\\b`, "gi") : null;
}

function moveLink(m) {
  const custom = state.data.moves.find((x) => x.id === m.id);
  if (custom) {
    return `<a class="wiki-link" href="#move/${esc(custom.id)}"><b>${esc(custom.name)}</b></a>`;
  }
  const url = `https://bulbapedia.bulbagarden.net/w/index.php?search=${encodeURIComponent(`${m.name} (move)`)}&title=Special%3ASearch&go=Go`;
  return `<a class="wiki-link ext-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="View on Bulbapedia">${esc(m.name)} <span class="ext-arrow">&#8599;</span></a>`;
}

function linkify(text = "", excludeHref = "") {
  const safe = esc(text);
  if (!linkRegex) return safe;
  return safe.replace(linkRegex, (match) => {
    const href = linkTargetMap.get(match.toLowerCase());
    if (!href || href === excludeHref) return match;
    return `<a class="wiki-link" href="${esc(href)}">${match}</a>`;
  });
}

function cardBackground(c) {
  if (c.id === "hemonawa" || c.id.includes("bloodmoon") || c.id === "bloodsplitter" || c.id === "faylure") {
    return "#261c1f";
  }
  if (c.id === "apolluna" || c.id.includes("blossom") || c.id === "protocaste" || c.id === "guardicaste") {
    return "#252119";
  }
  if (c.id === "sacrivlade" || c.id === "cubboo" || c.id === "sughoulette" || c.id === "harpivoir") {
    return "#1f2228";
  }
  return "#202226";
}

function imgTag(src, fallback, alt, attrs = "") {
  const bust = (s) => (s && s.includes("sacrivlade") && !s.includes("?") ? `${s}?v=20261215i` : s);
  const safeSrc = esc(bust(src || fallback || ""));
  const safeFb = esc(bust(fallback || ""));
  return `<img src="${safeSrc}" data-fallback="${safeFb}" alt="${esc(alt)}" ${attrs} onerror="if(this.dataset.fallback && this.src!==this.dataset.fallback){this.src=this.dataset.fallback;}">`;
}

function formatRatio(maleRatio) {
  if (maleRatio === null || maleRatio === undefined) return "Unknown";
  if (maleRatio < 0) return "Genderless";
  if (maleRatio === 0) return "100% Female";
  if (maleRatio === 1) return "100% Male";
  return `${Math.round(maleRatio * 100)}% M / ${Math.round((1 - maleRatio) * 100)}% F`;
}

function applyTheme(mode) {
  const light = mode === "light";
  document.body.classList.toggle("light", light);
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.textContent = light ? "Dark" : "Light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", light ? "#f3efe6" : "#181a1e");
  localStorage.setItem("fmm_theme_v2", light ? "light" : "dark");
}

function getRoute() {
  const raw = decodeURIComponent(location.hash.replace(/^#/, "")).trim();
  if (!raw || raw === "top" || raw === "home") return { page: "home" };
  if (raw === "creatures" || raw === "pokedex") return { page: "pokedex" };
  if (raw.startsWith("creature=")) return { page: "pokemon", id: raw.slice("creature=".length) };
  if (raw.startsWith("pokemon/")) return { page: "pokemon", id: raw.slice("pokemon/".length) };
  if (raw === "moons") return { page: "moons" };
  if (raw.startsWith("moon/")) return { page: "moon", id: raw.slice("moon/".length) };
  if (raw === "mechanics") return { page: "mechanics" };
  if (raw.startsWith("move/")) return { page: "move", id: raw.slice("move/".length) };
  if (raw === "items") return { page: "items" };
  if (raw.startsWith("item/")) return { page: "item", id: raw.slice("item/".length) };
  if (["guides", "structures", "datapacks", "commands", "changelog"].includes(raw)) return { page: raw };
  return { page: "home" };
}

function updateActiveNav(page) {
  const activeKey = page === "pokemon" ? "pokedex" : page === "moon" ? "moons" : page === "move" ? "mechanics" : page === "item" ? "items" : page;
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.classList.toggle("active", el.dataset.nav === activeKey);
  });
}

function renderHome(root) {
  const featured = state.data.creatures.find((c) => c.id === "sacrivlade") || state.data.creatures[0];
  const latest = state.data.changelog[0];
  const creatureMap = Object.fromEntries(state.data.creatures.map((c) => [c.id, c]));
  const moonTags = {
    blood: "Normal +25% dmg • Dark heal",
    harvest: "Grass +25% dmg • Bug heal",
    blue: "Ice +25% dmg • Water heal"
  };

  root.innerHTML = `
    <section class="wiki-banner">
      <div class="wiki-banner-head">
        <div class="wiki-banner-title">
          <img src="${esc(state.data.logo)}" alt="Mod icon">
          <div>
            <h1>Fai's Mythical Monstrosities</h1>
            <p>Everything in the mod in one spot! &lt;3</p>
          </div>
        </div>
        <form class="wiki-search-form" id="home-search">
          <input type="search" id="home-search-input" placeholder="Search Pokemon, biome, type...">
          <button class="button primary" type="submit">Search</button>
        </form>
      </div>
      <div class="wiki-quick-links">
        <a href="#pokedex">Pokedex (${state.data.creatures.length})</a>
        <a href="#moons">Lunar Moons (${state.data.events.length})</a>
        <a href="#mechanics">Moves &amp; Abilities (${state.data.abilities.length + state.data.moves.length})</a>
        <a href="#items">Items &amp; Recipes (${state.data.items.length})</a>
        <a href="#guides">Guides</a>
      </div>
    </section>

    <div class="wiki-front-grid">
      <div class="wiki-col">
        <section class="manuscript-box">
          <div class="section-head-row">
            <h2>Pokedex (${state.data.creatures.length})</h2>
            <a href="#pokedex">Filter &amp; Sort All</a>
          </div>
          <div class="species-strip">
            ${state.data.creatures.map((c) => `
              <a class="species-tile" href="#pokemon/${esc(c.id)}">
                ${imgTag(c.pose, c.idle, c.name)}
                <span>${esc(c.name)}</span>
              </a>`).join("")}
          </div>
        </section>

        <section class="manuscript-box">
          <h2>Lunar Moons</h2>
          <div class="moon-list">
            ${state.data.events.map((ev) => {
              const g = creatureMap[ev.legendary?.id];
              return `
                <div class="moon-row ${esc(ev.id)}">
                  <img src="${esc(ev.image)}" alt="${esc(ev.name)}">
                  <div class="moon-row-meta">
                    <h3><a class="wiki-link" href="#moon/${esc(ev.id)}">${esc(ev.name)}</a></h3>
                    <p>${linkify(ev.summary, `#moon/${ev.id}`)}</p>
                    ${moonTags[ev.id] ? `<span class="moon-bonus-tag">${esc(moonTags[ev.id])}</span>` : ""}
                  </div>
                  ${g ? `<a class="moon-row-guardian" href="#pokemon/${esc(g.id)}">${imgTag(g.pose, g.pose, g.name)}<span>${esc(g.name)}</span></a>` : ""}
                </div>`;
            }).join("")}
          </div>
        </section>

        <section class="manuscript-box">
          <h2>Featured Entry: <a class="wiki-link" href="#pokemon/${esc(featured.id)}">${esc(featured.name)}</a></h2>
          <div class="featured-card">
            <div class="featured-stage" style="background:${cardBackground(featured)}">
              <a href="#pokemon/${esc(featured.id)}">${imgTag(featured.idle || featured.pose, featured.pose, featured.name)}</a>
            </div>
            <div>
              <div class="type-row" style="margin-bottom:8px">${featured.types.map(typePill).join("")}</div>
              <p class="muted" style="margin-top:0">${linkify(featured.lore[0] || "", `#pokemon/${featured.id}`)}</p>
              <p style="font-size:0.88rem">${linkify("Use an Oathblade on Gallade to unlock Sacrivlade.", `#pokemon/${featured.id}`)}</p>
              <a class="button" href="#pokemon/${esc(featured.id)}">View Entry</a>
            </div>
          </div>
        </section>
      </div>

      <aside class="wiki-col">
        <section class="manuscript-box">
          <h2>Latest Update (${esc(latest.version)})</h2>
          <p class="eyebrow">${esc(latest.date)}</p>
          <ul class="update-list">
            ${latest.highlights.map((h) => `<li>${linkify(h)}</li>`).join("")}
          </ul>
          <div style="margin-top:14px"><a class="button" href="#changelog">Full Changelog</a></div>
        </section>

        <section class="manuscript-box">
          <h2>More Pages</h2>
          <ul class="quick-list">
            <li><a href="#structures">Structures</a><span>Moon Temple location and 3x legendary boost radius</span></li>
            <li><a href="#datapacks">Datapack Guide</a><span>Custom lunar spawn tables and JSON fields</span></li>
            <li><a href="#commands">Commands</a><span>/lunar, /bloodmoon, /selyn, and /lootoad</span></li>
            <li><a href="#guides">Guides</a><span>Stardais ritual, regional forms, and wild quirks</span></li>
          </ul>
        </section>
      </aside>
    </div>`;

  root.querySelector("#home-search")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = root.querySelector("#home-search-input")?.value || "";
    state.dex.query = val.trim();
    location.hash = "#pokedex";
  });
}

function renderPokedex(root) {
  const categories = ["all", "Original Species", "Regional Form", "Legendary"];
  const allTypes = [...new Set(state.data.creatures.flatMap((c) => c.types))].sort();

  root.innerHTML = `
    <div class="celestial-divider"><h2>Pokedex</h2></div>
    <div class="manuscript-box">
      <div class="toolbar">
        <input id="dex-search" class="search-input" type="search" placeholder="Search name, type, ability, biome..." value="${esc(state.dex.query)}">
        <select id="dex-sort" class="select-sort" aria-label="Sort Pokemon">
          <option value="family" ${state.dex.sort === "family" ? "selected" : ""}>Sort: Evolution Family</option>
          <option value="name" ${state.dex.sort === "name" ? "selected" : ""}>Sort: Name (A to Z)</option>
          <option value="bst" ${state.dex.sort === "bst" ? "selected" : ""}>Sort: Base Stat Total</option>
          <option value="dex" ${state.dex.sort === "dex" ? "selected" : ""}>Sort: Dex Number</option>
        </select>
      </div>
      <div class="toolbar" style="margin-bottom:8px">
        <div class="segment-row" id="cat-row">
          ${categories.map((cat) => `<button class="chip-btn ${state.dex.category === cat ? "active" : ""}" type="button" data-cat="${esc(cat)}">${cat === "all" ? "All Categories" : esc(cat)}</button>`).join("")}
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <div class="segment-row" id="view-row">
            <button class="chip-btn ${state.dex.view === "grid" ? "active" : ""}" type="button" data-view="grid">Grid View</button>
            <button class="chip-btn ${state.dex.view === "table" ? "active" : ""}" type="button" data-view="table">Stats Table</button>
          </div>
          <span id="dex-count" class="muted"></span>
        </div>
      </div>
      <div class="type-filter-row" id="type-row">
        <button class="chip-btn ${state.dex.type === "all" ? "active" : ""}" type="button" data-type="all">All Types</button>
        ${allTypes.map((t) => `<button class="chip-btn ${state.dex.type === t ? "active" : ""}" type="button" data-type="${esc(t)}">${esc(t.toUpperCase())}</button>`).join("")}
      </div>
    </div>
    <div id="dex-grid" class="${state.dex.view === "table" ? "dex-table-wrap" : "pokedex-grid"}"></div>`;

  const paintCards = () => {
    const q = state.dex.query.trim().toLowerCase();
    const list = state.data.creatures.filter((c) => {
      const hay = [
        c.name, c.category, c.family, ...c.types,
        ...c.abilities.map((a) => a.name),
        c.spawnNote, ...c.spawns.flatMap((s) => s.biomes)
      ].join(" ").toLowerCase();
      return (!q || hay.includes(q))
        && (state.dex.category === "all" || c.category === state.dex.category)
        && (state.dex.type === "all" || c.types.includes(state.dex.type));
    });

    list.sort((a, b) => {
      if (state.dex.sort === "name") return a.name.localeCompare(b.name);
      if (state.dex.sort === "bst") return b.total - a.total || a.name.localeCompare(b.name);
      if (state.dex.sort === "dex") return (a.dex ?? 99999) - (b.dex ?? 99999) || a.name.localeCompare(b.name);
      return a.family.localeCompare(b.family) || a.total - b.total || a.name.localeCompare(b.name);
    });

    root.querySelector("#dex-count").textContent = `${list.length} of ${state.data.creatures.length} entries`;
    const grid = root.querySelector("#dex-grid");
    grid.className = state.dex.view === "table" ? "dex-table-wrap" : "pokedex-grid";
    if (!list.length) {
      grid.innerHTML = `<p class="muted">No matching Pokemon found.</p>`;
      return;
    }

    if (state.dex.view === "table") {
      grid.innerHTML = `
        <table class="data-table dex-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Type</th>
              <th>Total</th>
              <th>HP</th>
              <th>Attack</th>
              <th>Defense</th>
              <th>Sp. Atk</th>
              <th>Sp. Def</th>
              <th>Speed</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((c) => `
              <tr>
                <td class="muted">${c.dex ? String(c.dex).padStart(4, "0") : "—"}</td>
                <td><a class="wiki-link dex-mini" href="#pokemon/${esc(c.id)}">${imgTag(c.pose || c.idle, c.pose, c.name)}<b>${esc(c.name)}</b></a></td>
                <td><div class="type-row">${c.types.map(typePill).join("")}</div></td>
                <td><b>${c.total || "—"}</b></td>
                <td>${c.stats?.hp ?? "—"}</td>
                <td>${c.stats?.attack ?? "—"}</td>
                <td>${c.stats?.defence ?? "—"}</td>
                <td>${c.stats?.special_attack ?? "—"}</td>
                <td>${c.stats?.special_defence ?? "—"}</td>
                <td>${c.stats?.speed ?? "—"}</td>
              </tr>`).join("")}
          </tbody>
        </table>`;
      return;
    }

    grid.innerHTML = list.map((c) => {
      const pose = c.pose || c.idle || "";
      const idle = c.idle || pose;
      const hint = c.category === "Legendary"
        ? (c.spawns[0]?.time || "Lunar Event")
        : c.evolution
          ? `From ${c.evolution.from}`
          : (c.spawns[0]?.bucket || c.family);
      return `
        <a class="dex-card" href="#pokemon/${esc(c.id)}" data-card="${esc(c.id)}">
          <div class="dex-card-stage" style="background:${cardBackground(c)}">
            <span class="dex-badge ${c.category === "Legendary" ? "legendary" : ""}">${esc(c.category)}</span>
            ${c.dex ? `<span class="dex-num-subtle">#${String(c.dex).padStart(4, "0")}</span>` : ""}
            ${imgTag(pose, pose, c.name, `data-pose="${esc(pose)}" data-idle="${esc(idle)}"`)}
          </div>
          <div class="dex-card-body">
            <h3>${esc(c.name)}</h3>
            <div class="type-row">${c.types.map(typePill).join("")}</div>
            <div class="dex-meta-line">BST ${c.total || "Base"} &bull; ${esc(hint)}</div>
          </div>
        </a>`;
    }).join("");

    grid.querySelectorAll("[data-card]").forEach((card) => {
      const im = card.querySelector("img");
      card.addEventListener("mouseenter", () => { if (im?.dataset.idle) im.src = im.dataset.idle; });
      card.addEventListener("mouseleave", () => { if (im?.dataset.pose) im.src = im.dataset.pose; });
    });
  };

  root.querySelector("#dex-search").addEventListener("input", (e) => { state.dex.query = e.target.value; paintCards(); });
  root.querySelector("#dex-sort").addEventListener("change", (e) => { state.dex.sort = e.target.value; paintCards(); });
  root.querySelectorAll("[data-cat]").forEach((b) => b.addEventListener("click", () => {
    state.dex.category = b.dataset.cat;
    root.querySelectorAll("[data-cat]").forEach((x) => x.classList.toggle("active", x === b));
    paintCards();
  }));
  root.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => {
    state.dex.view = b.dataset.view;
    root.querySelectorAll("[data-view]").forEach((x) => x.classList.toggle("active", x === b));
    paintCards();
  }));
  root.querySelectorAll("[data-type]").forEach((b) => b.addEventListener("click", () => {
    state.dex.type = b.dataset.type;
    root.querySelectorAll("[data-type]").forEach((x) => x.classList.toggle("active", x === b));
    paintCards();
  }));
  paintCards();
}

function renderPokemonDetail(root, id) {
  const idx = state.data.creatures.findIndex((x) => x.id === id);
  const c = idx >= 0 ? state.data.creatures[idx] : null;
  if (!c) {
    root.innerHTML = `<div class="manuscript-box"><h2>Entry not found</h2><p class="muted">No Pokemon matched "${esc(id)}".</p><a class="button" href="#pokedex">Back to Pokedex</a></div>`;
    return;
  }

  const totalCreatures = state.data.creatures.length;
  const prevCreature = state.data.creatures[(idx - 1 + totalCreatures) % totalCreatures];
  const nextCreature = state.data.creatures[(idx + 1) % totalCreatures];
  const relatedFamily = state.data.creatures.filter((x) => x.family === c.family && x.id !== c.id);
  const customAbilities = c.abilities.filter((a) => a.isCustom || a.desc);
  const customMoveIds = new Set(c.moves.filter((m) => m.isCustom).map((m) => m.id));
  const customMoveDetails = state.data.moves.filter((m) => customMoveIds.has(m.id));
  const levelMoves = c.moves.filter((m) => /^\d+$/.test(m.method));
  const otherMoves = c.moves.filter((m) => !/^\d+$/.test(m.method));
  const statRows = Object.entries(c.stats).map(([k, val]) => {
    const [minVal, maxVal] = statBounds(k, val);
    return `
      <tr>
        <th>${statLabels[k] ?? esc(k)}</th>
        <td class="stat-val">${val}</td>
        <td class="stat-bar-cell"><span class="stat-track"><i class="stat-fill ${statTierClass(val)}" style="width:${Math.min(100, (val / 180) * 100)}%"></i></span></td>
        <td class="stat-bound">${minVal}</td>
        <td class="stat-bound">${maxVal}</td>
      </tr>`;
  }).join("");

  const has3d = Boolean(c.model3d);
  const clipBtns = has3d
    ? c.model3d.clips.map((cl) => `<button class="chip-btn ${cl.id === c.model3d.defaultClip ? "active" : ""}" type="button" data-clip="${esc(cl.id)}">${esc(cl.label)}</button>`).join("")
    : "";
  const abilityLines = c.abilities.map((a, i) => {
    const label = a.hidden
      ? `<small class="muted">${esc(a.name)} (hidden ability)</small>`
      : `${i + 1}. <b>${esc(a.name)}</b>`;
    return `<div>${label}</div>`;
  }).join("") || '<span class="muted">Base species</span>';

  root.innerHTML = `
    <div class="dex-nav-bar">
      <a href="#pokemon/${esc(prevCreature.id)}">&larr; ${esc(prevCreature.name)}</a>
      <a href="#pokedex">All Pokemon</a>
      <a href="#pokemon/${esc(nextCreature.id)}">${esc(nextCreature.name)} &rarr;</a>
    </div>

    <div class="crumb-bar">
      <div class="crumb-links">
        <a href="#home">Home</a> <span>/</span> <a href="#pokedex">Pokedex</a> <span>/</span> <b>${esc(c.name)}</b>
      </div>
      <span class="muted">${esc(c.category)} &bull; ${esc(c.family)}</span>
    </div>

    <div class="manuscript-box">
      <div class="detail-hero">
        <div class="viewer-card">
          <div class="viewer-stage" id="model-stage" style="background:${cardBackground(c)}">
            ${imgTag(c.pose || c.idle, c.pose, c.name, 'id="detail-preview"')}
            ${has3d ? '<span class="viewer-hint">Drag to rotate 360&deg; &bull; Scroll to zoom</span>' : ""}
          </div>
          ${has3d ? `
            <div class="viewer-controls">
              ${c.model3d.shiny ? `<button class="chip-btn active" type="button" data-shiny="0">Normal</button><button class="chip-btn" type="button" data-shiny="1">Shiny</button>` : ""}
              ${clipBtns}
              <button class="chip-btn" type="button" id="zoom-in">Zoom +</button>
              <button class="chip-btn" type="button" id="zoom-out">Zoom -</button>
              <button class="chip-btn" type="button" id="reset-cam">Reset Camera</button>
            </div>` : ""}
        </div>

        <div>
          <p class="eyebrow">${c.dex ? `No. ${String(c.dex).padStart(4, "0")}` : "Regional / Variant Form"} &bull; ${esc(c.category)}</p>
          <h1 class="title-gold" style="font-size:2.2rem">${esc(c.name)}</h1>
          ${c.lore.map((p) => `<p>${linkify(p, `#pokemon/${c.id}`)}</p>`).join("") || `<p class="muted">No Pokedex text recorded yet.</p>`}
          <div class="vitals-grid">
            <div class="vitals-block">
              <h4>Pokedex data</h4>
              <table class="vitals-table">
                <tbody>
                  <tr><th>National No.</th><td><b>${c.dex ? String(c.dex).padStart(4, "0") : "Form"}</b></td></tr>
                  <tr><th>Type</th><td><div class="type-row">${c.types.map(typePill).join("")}</div></td></tr>
                  <tr><th>Category</th><td>${esc(c.category)}</td></tr>
                  <tr><th>Height</th><td>${c.height ? `${(c.height / 10).toFixed(1)} m` : "N/A"}</td></tr>
                  <tr><th>Weight</th><td>${c.weight ? `${(c.weight / 10).toFixed(1)} kg` : "N/A"}</td></tr>
                  <tr><th>Abilities</th><td>${abilityLines}</td></tr>
                </tbody>
              </table>
            </div>
            <div class="vitals-block">
              <h4>Training &amp; Breeding</h4>
              <table class="vitals-table">
                <tbody>
                  <tr><th>Catch rate</th><td>${c.catchRate ?? "N/A"}</td></tr>
                  <tr><th>Gender</th><td>${esc(formatRatio(c.maleRatio))}</td></tr>
                  <tr><th>Egg Groups</th><td>${esc(c.eggGroups.join(", ") || "None")}</td></tr>
                  <tr><th>Movement</th><td>${esc(c.movement || "Grounded")}</td></tr>
                  <tr><th>Rideable</th><td>${c.rideable ? "Yes" : "No"}</td></tr>
                  <tr><th>Family</th><td>${esc(c.family)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div class="tab-bar">
        <button class="chip-btn active" type="button" data-jump="sec-stats">Overview</button>
        <button class="chip-btn" type="button" data-jump="sec-spawns">Encounters</button>
        <button class="chip-btn" type="button" data-jump="sec-evo">Evolution &amp; Forms</button>
        <button class="chip-btn" type="button" data-jump="sec-moves">Moves &amp; Learnset</button>
      </div>

      <div class="detail-sections">
        <section id="sec-stats" class="two-col">
          <div>
            <h3>Base Stats</h3>
            ${statRows ? `
              <table class="stats-table">
                <thead><tr><th>Stat</th><th class="stat-val">Base</th><th></th><th class="stat-bound">Min</th><th class="stat-bound">Max</th></tr></thead>
                <tbody>${statRows}</tbody>
                <tfoot><tr><th>Total</th><td class="stat-val">${c.total}</td><td></td><th class="stat-bound">Min</th><th class="stat-bound">Max</th></tr></tfoot>
              </table>
              <p class="stats-note">Minimum values are based on a hindering nature, 0 EVs, 0 IVs; maximum values are based on a beneficial nature, 252 EVs, 31 IVs.</p>` : `<p class="muted">Inherits base stats.</p>`}
          </div>
          <div>
            <h3>Signature Abilities &amp; Drops</h3>
            ${customAbilities.map((a) => `
              <div class="ability-card">
                <b>${esc(a.name)}</b> ${a.hidden ? '<span class="muted">(Hidden)</span>' : ""}
                <p class="muted" style="margin:4px 0 0;font-size:0.86rem">${esc(a.desc || "Standard Cobblemon ability.")}</p>
              </div>`).join("") || `<p class="muted">Uses standard abilities.</p>`}
            ${c.drops.length ? `
              <h4 style="margin-top:14px">Drops</h4>
              <table class="data-table"><tbody>${c.drops.map((d) => `<tr><td>${esc(d.name)}</td><td>${d.chance ? `${d.chance}%` : esc(d.quantity || "1")}</td></tr>`).join("")}</tbody></table>` : ""}
          </div>
        </section>

        <section id="sec-spawns">
          <h3>Where to Find</h3>
          ${c.spawnNote ? `<p class="muted">${linkify(c.spawnNote, `#pokemon/${c.id}`)}</p>` : ""}
          ${c.spawns.length ? `
            <div style="overflow-x:auto">
              <table class="data-table">
                <thead><tr><th>Bucket</th><th>Levels</th><th>Biomes / Structures</th><th>Time &amp; Notes</th></tr></thead>
                <tbody>${c.spawns.map((s) => `
                  <tr>
                    <td><b>${esc(s.bucket)}</b></td>
                    <td>Lv. ${esc(s.level)}</td>
                    <td>${esc([...s.biomes, ...s.structures].join(", ") || "Overworld")}</td>
                    <td>${esc([s.time, s.note].filter(Boolean).join(" | "))}</td>
                  </tr>`).join("")}
                </tbody>
              </table>
            </div>` : `<p class="muted">${c.evolution ? `Obtained by transforming or evolving ${esc(c.evolution.from)} (${esc(c.evolution.method)}${c.evolution.requirements.length ? `: ${esc(c.evolution.requirements.join(", "))}` : ""}).` : "Check Blood Moon / Harvest Moon spawn tables or evolution method."}</p>`}
        </section>

        <section id="sec-evo">
          <h3>Evolution, Transformation &amp; Related Entries</h3>
          <div class="evo-chain" style="margin-top:10px">
            ${c.evolution ? `
              <div class="evo-node"><b>${esc(c.evolution.from)}</b> <span class="muted">&rarr; ${esc(c.evolution.method)}${c.evolution.requirements.length ? ` (${esc(c.evolution.requirements.join(", "))})` : ""} &rarr;</span> <b>${esc(c.name)}</b></div>` : ""}
            ${relatedFamily.map((rel) => `
              <a class="evo-node" href="#pokemon/${esc(rel.id)}">
                ${imgTag(rel.pose || rel.idle, rel.pose, rel.name)}
                <span><b>${esc(rel.name)}</b><br><small class="muted">${esc(rel.category)}</small></span>
              </a>`).join("")}
          </div>
        </section>

        <section id="sec-moves">
          <h3>Signature Custom Moves</h3>
          ${customMoveDetails.length ? `
            <div style="overflow-x:auto;margin-bottom:16px">
              <table class="data-table">
                <thead><tr><th>Move</th><th>Type</th><th>Cat.</th><th>Power</th><th>Acc</th><th>Effect</th></tr></thead>
                <tbody>${customMoveDetails.map((m) => `
                  <tr>
                    <td>${moveLink(m)}</td>
                    <td>${typePill(m.type)}</td>
                    <td>${esc(m.category)}</td>
                    <td>${m.basePower || "—"}</td>
                    <td>${esc(m.accuracy)}</td>
                    <td>${esc(m.desc || "")}</td>
                  </tr>`).join("")}
                </tbody>
              </table>
            </div>` : `<p class="muted">Learns standard Cobblemon moves.</p>`}

          <div class="two-col">
            <div>
              <h4>Level Up Learnset</h4>
              <table class="data-table">
                <thead><tr><th>Lv.</th><th>Move</th></tr></thead>
                <tbody>${levelMoves.map((m) => `<tr><td>${esc(m.method)}</td><td>${moveLink(m)}</td></tr>`).join("") || `<tr><td colspan="2" class="muted">None</td></tr>`}</tbody>
              </table>
            </div>
            <div>
              <h4>TM, Egg &amp; Tutor Moves</h4>
              <table class="data-table">
                <thead><tr><th>Source</th><th>Move</th></tr></thead>
                <tbody>${otherMoves.map((m) => `<tr><td>${esc(m.method.toUpperCase())}</td><td>${moveLink(m)}</td></tr>`).join("") || `<tr><td colspan="2" class="muted">None</td></tr>`}</tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>`;

  const stage = root.querySelector("#model-stage");
  if (has3d && stage) {
    const token = ++viewerLoadToken;
    import("./viewer3d.js?v=20261216h")
      .then(({ mountBedrockViewer }) => mountBedrockViewer(stage, c.model3d))
      .then((viewer) => {
        if (token !== viewerLoadToken) {
          viewer.dispose();
          return;
        }
        activeViewer = viewer;
        const hint = document.createElement("span");
        hint.className = "viewer-hint";
        hint.innerHTML = "Drag to rotate 360&deg; &bull; Scroll to zoom";
        stage.appendChild(hint);
        root.querySelectorAll("[data-clip]").forEach((btn) => {
          btn.addEventListener("click", () => {
            viewer.setClip(btn.dataset.clip);
            root.querySelectorAll("[data-clip]").forEach((x) => x.classList.toggle("active", x === btn));
          });
        });
        root.querySelectorAll("[data-shiny]").forEach((btn) => {
          btn.addEventListener("click", () => {
            viewer.setShiny(btn.dataset.shiny === "1");
            root.querySelectorAll("[data-shiny]").forEach((x) => x.classList.toggle("active", x === btn));
          });
        });
        root.querySelector("#zoom-in")?.addEventListener("click", () => viewer.zoomBy(0.22));
        root.querySelector("#zoom-out")?.addEventListener("click", () => viewer.zoomBy(-0.22));
        root.querySelector("#reset-cam")?.addEventListener("click", () => viewer.resetCamera());
      })
      .catch(() => {});
  }
  root.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.jump)?.scrollIntoView({ behavior: "smooth" });
      root.querySelectorAll("[data-jump]").forEach((x) => x.classList.toggle("active", x === btn));
    });
  });
}

function renderMoonsIndex(root) {
  root.innerHTML = `
    <div class="celestial-divider"><h2>Lunar Moons &amp; Night Events</h2></div>
    <section class="moon-trio">
      ${state.data.events.map((ev) => {
        const leg = state.data.creatures.find((c) => c.id === ev.legendary?.id);
        return `
          <article class="moon-panel ${esc(ev.id)}">
            <div class="moon-panel-head">
              <img src="${esc(ev.image)}" alt="${esc(ev.name)}">
              <div><p class="eyebrow">Lunar Condition</p><h3>${esc(ev.name)}</h3></div>
            </div>
            <p>${linkify(ev.summary, `#moon/${ev.id}`)}</p>
            <p class="muted" style="font-size:0.86rem">${linkify(ev.detail, `#moon/${ev.id}`)}</p>
            ${leg ? `<div class="evo-node" style="margin-top:auto"><a href="#pokemon/${esc(leg.id)}" style="display:flex;align-items:center;gap:10px">${imgTag(leg.pose, leg.pose, leg.name)}<span><b>${esc(leg.name)}</b><br><small class="muted">${esc(ev.legendary.levels)}</small></span></a></div>` : ""}
            <a class="button primary" href="#moon/${esc(ev.id)}">Open ${esc(ev.name)} Page</a>
          </article>`;
      }).join("")}
    </section>

    <div class="celestial-divider"><h3>Minibosses &amp; Shooting Stars</h3></div>
    <div class="two-col">
      <article class="manuscript-box">
        <h3>Blood Moon Minibosses</h3>
        <p class="muted">${linkify("Minibosses spawn during intense Blood Moons at 2x scale with glowing red eyes and boss bars. They fight with 2x battle HP, Resistance, Strength, Speed, and a 5% shiny chance, dropping Bloodstone or Blood Gemstones when beaten.")}</p>
      </article>
      <article class="manuscript-box">
        <h3>Shooting Stars</h3>
        <p class="muted">${linkify("Rare shooting stars cross the Overworld night sky and leave Firmanent Shards where they land.")} Admins can also trigger one with <code>/shootingstar</code>.</p>
      </article>
    </div>`;
}

function renderMoonDetail(root, id) {
  const ev = state.data.events.find((e) => e.id === id) || state.data.events[0];
  const leg = state.data.creatures.find((c) => c.id === ev.legendary?.id);
  const excl = ev.exclusives.map((cid) => state.data.creatures.find((c) => c.id === cid)).filter(Boolean);
  const relItems = ev.relatedItems.map((iid) => state.data.items.find((i) => i.id === iid)).filter(Boolean);

  root.innerHTML = `
    <div class="crumb-bar">
      <div class="crumb-links"><a href="#home">Home</a> <span>/</span> <a href="#moons">Lunar Moons</a> <span>/</span> <b>${esc(ev.name)}</b></div>
    </div>
    <article class="moon-panel ${esc(ev.id)}" style="padding:24px">
      <div class="moon-panel-head">
        <img src="${esc(ev.image)}" alt="${esc(ev.name)}" style="width:72px;height:72px">
        <div>
          <p class="eyebrow">Lunar Weather Guide</p>
          <h1 class="title-gold">${esc(ev.name)}</h1>
          <p class="muted" style="margin:4px 0 0">${esc(ev.summary)}</p>
        </div>
      </div>

      <div class="two-col" style="margin-top:18px">
        <div class="manuscript-box">
          <h3>How It Occurs &amp; Summoning</h3>
          <p class="muted">${linkify(ev.howItHappens, `#moon/${ev.id}`)}</p>
          <h3 style="margin-top:16px">Overworld Effects</h3>
          <ul class="update-list">${ev.overworldEffects.map((x) => `<li>${linkify(x, `#moon/${ev.id}`)}</li>`).join("")}</ul>
        </div>
        <div class="manuscript-box">
          <h3>Exact Battle Mechanics</h3>
          <ul class="update-list">${ev.battleRules.map((x) => `<li>${linkify(x, `#moon/${ev.id}`)}</li>`).join("")}</ul>
        </div>
      </div>

      ${leg ? `
        <div class="manuscript-box" style="margin-top:16px">
          <h3>Legendary Encounter: ${esc(leg.name)} (${esc(ev.legendary.levels)})</h3>
          <div class="evo-chain" style="margin-top:10px">
            <a class="evo-node" href="#pokemon/${esc(leg.id)}">${imgTag(leg.idle || leg.pose, leg.pose, leg.name)}<span><b>${esc(leg.name)}</b><br><small class="muted">${esc(ev.legendary.note)}</small></span></a>
          </div>
        </div>` : ""}

      <div class="two-col" style="margin-top:16px">
        <div class="manuscript-box">
          <h3>Associated Pokemon</h3>
          <div class="evo-chain" style="margin-top:10px">
            ${excl.map((c) => `<a class="evo-node" href="#pokemon/${esc(c.id)}">${imgTag(c.pose, c.pose, c.name)}<span><b>${esc(c.name)}</b></span></a>`).join("")}
          </div>
        </div>
        <div class="manuscript-box">
          <h3>Associated Items</h3>
          <div class="evo-chain" style="margin-top:10px">
            ${relItems.map((it) => `<a class="evo-node" href="#item/${esc(it.id)}"><img src="${esc(it.image)}" alt="${esc(it.name)}"><span><b>${esc(it.name)}</b></span></a>`).join("")}
          </div>
        </div>
      </div>
    </article>`;
}

function renderMechanics(root) {
  root.innerHTML = `
    <div class="celestial-divider"><h2>Custom Abilities &amp; Signature Moves</h2></div>
    <div class="manuscript-box">
      <div class="toolbar">
        <div class="segment-row">
          <button class="chip-btn ${state.mechTab === "abilities" ? "active" : ""}" type="button" data-mtab="abilities">Abilities (${state.data.abilities.length})</button>
          <button class="chip-btn ${state.mechTab === "moves" ? "active" : ""}" type="button" data-mtab="moves">Moves (${state.data.moves.length})</button>
        </div>
        <input id="mech-search" class="search-input" type="search" placeholder="Filter abilities or moves..." value="${esc(state.mechQuery)}">
      </div>
      <div id="mech-list" style="overflow-x:auto"></div>
    </div>`;

  const paint = () => {
    const q = state.mechQuery.trim().toLowerCase();
    const box = root.querySelector("#mech-list");
    if (state.mechTab === "abilities") {
      const list = state.data.abilities.filter((a) => !q || `${a.name} ${a.desc}`.toLowerCase().includes(q));
      box.innerHTML = `<table class="data-table"><thead><tr><th>Ability</th><th>Effect</th><th>Used By</th></tr></thead><tbody>${
        list.map((a) => `<tr><td><b>${esc(a.name)}</b></td><td>${esc(a.desc || a.shortDesc)}</td><td>${a.users.map((u) => `<a href="#pokemon/${esc(u.id)}" class="chip-btn">${esc(u.name)}</a>`).join(" ") || "Special / Form"}</td></tr>`).join("")
      }</tbody></table>`;
    } else {
      const list = state.data.moves.filter((m) => !q || `${m.name} ${m.type} ${m.desc}`.toLowerCase().includes(q));
      box.innerHTML = `<table class="data-table"><thead><tr><th>Move</th><th>Type</th><th>Cat.</th><th>Power</th><th>Acc</th><th>Effect</th><th>Users</th></tr></thead><tbody>${
        list.map((m) => `<tr><td>${moveLink(m)}</td><td>${typePill(m.type)}</td><td>${esc(m.category)}</td><td>${m.basePower || "—"}</td><td>${esc(m.accuracy)}</td><td>${esc(m.desc)}</td><td>${m.users.map((u) => `<a href="#pokemon/${esc(u.id)}" class="chip-btn">${esc(u.name)}</a>`).join(" ") || "—"}</td></tr>`).join("")
      }</tbody></table>`;
    }
  };
  root.querySelectorAll("[data-mtab]").forEach((b) => b.addEventListener("click", () => {
    state.mechTab = b.dataset.mtab;
    root.querySelectorAll("[data-mtab]").forEach((x) => x.classList.toggle("active", x === b));
    paint();
  }));
  root.querySelector("#mech-search").addEventListener("input", (e) => { state.mechQuery = e.target.value; paint(); });
  paint();
}

function renderMoveDetail(root, id) {
  const idx = state.data.moves.findIndex((m) => m.id === id);
  const m = idx >= 0 ? state.data.moves[idx] : null;
  if (!m) {
    root.innerHTML = `<div class="manuscript-box"><h2>Move not found</h2><p class="muted">No custom move matched "${esc(id)}".</p><a class="button" href="#mechanics">Back to Moves &amp; Abilities</a></div>`;
    return;
  }
  const totalMoves = state.data.moves.length;
  const prevMove = state.data.moves[(idx - 1 + totalMoves) % totalMoves];
  const nextMove = state.data.moves[(idx + 1) % totalMoves];

  const learners = [];
  const seen = new Set();
  for (const c of state.data.creatures) {
    const match = c.moves.find((cm) => cm.id === m.id);
    if (match) {
      seen.add(c.id);
      const how = /^\d+$/.test(match.method) ? `Lv. ${match.method}` : match.method.toUpperCase();
      learners.push({ c, how });
    }
  }
  for (const u of m.users || []) {
    if (!seen.has(u.id)) {
      const c = state.data.creatures.find((x) => x.id === u.id);
      if (c) learners.push({ c, how: "Signature" });
    }
  }

  root.innerHTML = `
    <div class="dex-nav-bar">
      <a href="#move/${esc(prevMove.id)}">&larr; ${esc(prevMove.name)}</a>
      <a href="#mechanics">All Custom Moves</a>
      <a href="#move/${esc(nextMove.id)}">${esc(nextMove.name)} &rarr;</a>
    </div>

    <div class="crumb-bar">
      <div class="crumb-links">
        <a href="#home">Home</a> <span>/</span> <a href="#mechanics">Moves &amp; Abilities</a> <span>/</span> <b>${esc(m.name)}</b>
      </div>
      <span class="muted">FMM Signature Move</span>
    </div>

    <div class="manuscript-box">
      <div class="move-hero">
        <div>
          <p class="eyebrow">Signature Move</p>
          <h1 class="title-gold" style="font-size:2.1rem">${esc(m.name)}</h1>
          <div style="display:flex;align-items:center;gap:8px;margin:10px 0 14px">
            ${typePill(m.type)}
            <span class="cat-badge">${esc(m.category)}</span>
          </div>
          <h3>Effect</h3>
          <p style="margin-top:6px">${linkify(m.desc || "No description recorded.", `#move/${m.id}`)}</p>
          ${m.users?.length ? `<p class="muted" style="font-size:0.86rem">Signature move of ${m.users.map((u) => `<a class="wiki-link" href="#pokemon/${esc(u.id)}">${esc(u.name)}</a>`).join(", ")}.</p>` : ""}
        </div>

        <div class="vitals-block">
          <h4>Move data</h4>
          <table class="vitals-table">
            <tbody>
              <tr><th>Type</th><td>${typePill(m.type)}</td></tr>
              <tr><th>Category</th><td>${esc(m.category)}</td></tr>
              <tr><th>Power</th><td><b>${m.basePower || "—"}</b></td></tr>
              <tr><th>Accuracy</th><td>${m.accuracy === "—" || m.accuracy === true ? "—" : `${esc(m.accuracy)}%`}</td></tr>
              <tr><th>PP</th><td>${m.pp ?? "—"}</td></tr>
              <tr><th>Priority</th><td>${m.priority ?? 0}</td></tr>
              <tr><th>Move ID</th><td><code>${esc(m.id)}</code></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="celestial-divider"><h3>Pokemon that learn ${esc(m.name)}</h3></div>
      ${learners.length ? `
        <div style="overflow-x:auto">
          <table class="data-table">
            <thead><tr><th>Pokemon</th><th>Type</th><th>Learn Method</th></tr></thead>
            <tbody>
              ${learners.map(({ c, how }) => `
                <tr>
                  <td><a class="wiki-link dex-mini" href="#pokemon/${esc(c.id)}">${imgTag(c.pose || c.idle, c.pose, c.name)}<b>${esc(c.name)}</b></a></td>
                  <td><div class="type-row">${c.types.map(typePill).join("")}</div></td>
                  <td>${esc(how)}</td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>` : `<p class="muted">No learnset entries found for this move.</p>`}
    </div>`;
}

function renderItems(root) {
  const featured = state.data.items.find((i) => i.featured) || state.data.items[0];
  const groups = ["Legendary Relics", "Lunar Gemstones", "Evolution & Form Items", "Poke Balls", "Utility Items"];

  root.innerHTML = `
    <div class="celestial-divider"><h2>Items &amp; Relics</h2></div>
    <div class="manuscript-box featured-relic">
      <img src="${esc(featured.image)}" alt="${esc(featured.name)}">
      <div>
        <p class="eyebrow">${esc(featured.category)}</p>
        <h2 class="title-gold">${esc(featured.name)}</h2>
        <p class="muted">${linkify(featured.description || featured.usage, `#item/${featured.id}`)}</p>
        <p style="font-size:0.86rem;margin:6px 0 0">${linkify(featured.acquisition, `#item/${featured.id}`)}</p>
      </div>
      <a class="button primary" href="#item/${esc(featured.id)}">Inspect Relic &amp; Recipe</a>
    </div>
    ${groups.map((grp) => {
      const list = state.data.items.filter((i) => i.category === grp);
      if (!list.length) return "";
      return `
        <h3 style="margin:20px 0 10px;color:var(--gold-bright)">${esc(grp)}</h3>
        <div class="item-grid">
          ${list.map((it) => `
            <a class="item-card" href="#item/${esc(it.id)}">
              <div class="item-tile"><img src="${esc(it.image)}" alt="${esc(it.name)}"></div>
              <div>
                <h3>${esc(it.name)}</h3>
                <p class="muted" style="margin:4px 0 0;font-size:0.86rem">${esc(it.description || it.usage)}</p>
              </div>
            </a>`).join("")}
        </div>`;
    }).join("")}`;
}

function renderItemDetail(root, id) {
  const it = state.data.items.find((i) => i.id === id);
  if (!it) {
    root.innerHTML = `<div class="manuscript-box"><h2>Item not found</h2><a class="button" href="#items">Back to Items</a></div>`;
    return;
  }

  const renderSlot = (entry) => {
    if (!entry) return `<div class="recipe-slot empty">.</div>`;
    const iconHtml = entry.icon ? `<img src="${esc(entry.icon)}" alt="${esc(entry.label)}">` : "";
    const inner = `${iconHtml}<span>${esc(entry.label)}</span>`;
    if (entry.linkId) {
      return `<a class="recipe-slot clickable" href="#item/${esc(entry.linkId)}" title="${esc(entry.label)}">${inner}</a>`;
    }
    return `<div class="recipe-slot" title="${esc(entry.label)}">${inner}</div>`;
  };

  let recipeHtml = `<p class="muted">Obtained via drops, world finds, or NPC/Pokemon interactions.</p>`;
  if (it.recipe?.type === "Shaped Crafting") {
    const rows = it.recipe.pattern.slice(0, 3);
    while (rows.length < 3) rows.push("   ");
    const slots = rows.flatMap((row) => [0, 1, 2].map((col) => {
      const ch = row[col] ?? " ";
      return renderSlot(ch === " " ? null : it.recipe.key[ch]);
    }));
    recipeHtml = `<div class="recipe-grid">${slots.join("")}</div>`;
  } else if (it.recipe?.type === "Shapeless Crafting") {
    recipeHtml = `<div class="evo-chain">${it.recipe.ingredients.map(renderSlot).join("")}</div>`;
  }

  root.innerHTML = `
    <div class="crumb-bar"><div class="crumb-links"><a href="#home">Home</a> <span>/</span> <a href="#items">Items</a> <span>/</span> <b>${esc(it.name)}</b></div></div>
    <div class="manuscript-box">
      <div class="featured-card" style="grid-template-columns:150px 1fr">
        <div class="featured-stage" style="height:150px"><img src="${esc(it.image)}" alt="${esc(it.name)}" style="width:110px;height:110px"></div>
        <div>
          <p class="eyebrow">${esc(it.category)}</p>
          <h1 class="title-gold">${esc(it.name)}</h1>
          <p style="margin:6px 0"><code>${esc(it.itemId)}</code></p>
          <p>${linkify(it.description || "", `#item/${it.id}`)}</p>
          ${it.lore ? `<p class="muted">${linkify(it.lore, `#item/${it.id}`)}</p>` : ""}
        </div>
      </div>

      <div class="two-col" style="margin-top:20px">
        <div>
          <h3>Acquisition &amp; Usage</h3>
          <p><b>How to get it:</b> <span class="muted">${linkify(it.acquisition, `#item/${it.id}`)}</span></p>
          <p><b>What it does:</b> <span class="muted">${linkify(it.usage, `#item/${it.id}`)}</span></p>
          ${it.related.length ? `<h4>Related Pokemon</h4><div class="evo-chain">${it.related.map((r) => `<a class="evo-node" href="#pokemon/${esc(r.id)}"><b>${esc(r.name)}</b></a>`).join("")}</div>` : ""}
        </div>
        <div>
          <h3>Crafting Recipe</h3>
          <div style="margin-top:10px">${recipeHtml}</div>
        </div>
      </div>
    </div>`;
}

function renderGuides(root) {
  root.innerHTML = `
    <div class="celestial-divider"><h2>Gameplay Guides</h2></div>
    <div class="detail-sections">
      ${state.data.guides.map((g) => `<article class="manuscript-box"><h3>${esc(g.title)}</h3><p class="muted">${linkify(g.body)}</p></article>`).join("")}
    </div>`;
}

function renderStructures(root) {
  root.innerHTML = `
    <div class="celestial-divider"><h2>World Structures</h2></div>
    <div class="detail-sections">
      ${state.data.structures.map((s) => `
        <article class="manuscript-box">
          <p class="eyebrow">${esc(s.biomes)}</p>
          <h3>${esc(s.name)}</h3>
          <p class="muted">${linkify(s.summary, "#structures")}</p>
        </article>`).join("")}
    </div>`;
}

function renderDatapacks(root) {
  const exampleJson = JSON.stringify([
    {
      species: "cobblemon:bloodsplitter",
      weight: 0.24,
      minLevel: 48,
      maxLevel: 56,
      ability: "facecollector",
      scale: 1.0,
      minIntensity: 0.0,
      condition: null,
      requiredLunarEvent: "blood_moon",
      requiredBiomeTags: ["#minecraft:is_forest", "#minecraft:is_overworld"],
      minY: 60,
      maxY: 120,
      requiresOpenSky: true
    },
    {
      species: "cobblemon:ursaluna aspect=bloodmoon",
      weight: 0.015,
      minLevel: 84,
      maxLevel: 88,
      scale: 1.65,
      minIntensity: 0.72,
      condition: "miniboss",
      minibossTitle: "Ursaluna",
      requiredBiomeTags: ["#minecraft:is_forest", "#minecraft:is_taiga"],
      minY: 62,
      maxY: 130,
      requiresOpenSky: true
    }
  ], null, 2);

  root.innerHTML = `
    <div class="celestial-divider"><h2>Datapack Guide: Custom Lunar Spawns</h2></div>
    <article class="manuscript-box">
      <p class="muted">You can customize Blood Moon, Harvest Moon, and Blue Moon spawns through datapack JSON files placed at:</p>
      <p><code>data/faismythicalmonstrosities/blood_moon_spawn_tables/&lt;name&gt;.json</code></p>
      <p class="muted">Each entry supports fields like <code>species</code>, <code>weight</code>, <code>minLevel</code>, <code>maxLevel</code>, <code>requiredLunarEvent</code> (<code>blood_moon</code>, <code>harvest_moon</code>, or <code>blue_moon</code>), <code>condition</code> (set to <code>"miniboss"</code> for 2x minibosses), <code>requiredBiomeTags</code>, <code>minY</code>, <code>maxY</code>, and <code>requiresOpenSky</code>.</p>
      <p class="muted">Use <code>/bloodmoon reload_spawns</code> or <code>/bloodmoon validate_config</code> in game to test edits right away.</p>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:18px 0 8px">
        <h3 style="margin:0">Example Spawn Table</h3>
        <button class="chip-btn" type="button" id="copy-dp-example">Copy Example</button>
      </div>
      <pre class="code-block"><code>${esc(exampleJson)}</code></pre>
    </article>`;

  root.querySelector("#copy-dp-example")?.addEventListener("click", (e) => {
    const btn = e.currentTarget;
    navigator.clipboard?.writeText(exampleJson);
    btn.textContent = "Copied!";
    setTimeout(() => { btn.textContent = "Copy Example"; }, 1600);
  });
}

function renderCommands(root) {
  const rows = [
    ["/lunar start blood_moon | blue_moon | harvest_moon", "Starts that lunar moon right away"],
    ["/lunar stop / /lunar info", "Stops the current moon or shows what is active"],
    ["/shootingstar", "Drops a Firmanent Shard shooting star in the Overworld sky"],
    ["/bloodmoon spawn | mark | unmark | set_title | guard | list | clear_bars", "Spawns or manages Blood Moon minibosses and clears boss bars"],
    ["/bloodmoon config | reload_config | reload_spawns | validate_config", "Views, reloads, or checks Blood Moon config and spawn tables"],
    ["/selyn lunar / /selyn reset_lunar_timer", "Has your Selyn call a Blue Moon with a Blue Gemstone, or resets her cooldown"],
    ["/lootoad satchel", "Opens your own Lootoad's satchel"]
  ];
  root.innerHTML = `
    <div class="celestial-divider"><h2>Admin &amp; Player Commands</h2></div>
    <div class="manuscript-box" style="overflow-x:auto">
      <table class="data-table">
        <thead><tr><th>Command</th><th>What it does</th></tr></thead>
        <tbody>${rows.map(([cmd, desc]) => `<tr><td><code>${esc(cmd)}</code></td><td>${esc(desc)}</td></tr>`).join("")}</tbody>
      </table>
    </div>`;
}

function renderChangelog(root) {
  root.innerHTML = `
    <div class="celestial-divider"><h2>Changelog</h2></div>
    ${state.data.changelog.map((rel) => `
      <article class="manuscript-box" style="margin-bottom:16px">
        <p class="eyebrow">${esc(rel.date)}</p>
        <h3>${esc(rel.version)}</h3>
        <ul class="update-list">${rel.highlights.map((h) => `<li>${linkify(h)}</li>`).join("")}</ul>
      </article>`).join("")}`;
}

let activeViewer = null;
let viewerLoadToken = 0;

function renderRoute() {
  if (!state.data) return;
  viewerLoadToken++;
  if (activeViewer) {
    activeViewer.dispose();
    activeViewer = null;
  }
  const root = document.getElementById("app-root");
  const r = getRoute();
  updateActiveNav(r.page);
  document.getElementById("docs-menu")?.classList.remove("open");
  document.getElementById("site-nav")?.classList.remove("open");

  if (r.page === "home") renderHome(root);
  else if (r.page === "pokedex") renderPokedex(root);
  else if (r.page === "pokemon") renderPokemonDetail(root, r.id);
  else if (r.page === "moons") renderMoonsIndex(root);
  else if (r.page === "moon") renderMoonDetail(root, r.id);
  else if (r.page === "mechanics") renderMechanics(root);
  else if (r.page === "move") renderMoveDetail(root, r.id);
  else if (r.page === "items") renderItems(root);
  else if (r.page === "item") renderItemDetail(root, r.id);
  else if (r.page === "guides") renderGuides(root);
  else if (r.page === "structures") renderStructures(root);
  else if (r.page === "datapacks") renderDatapacks(root);
  else if (r.page === "commands") renderCommands(root);
  else if (r.page === "changelog") renderChangelog(root);
  else renderHome(root);

  window.scrollTo({ top: 0, behavior: "instant" });
}

async function init() {
  applyTheme(localStorage.getItem("fmm_theme_v2") || "dark");
  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    applyTheme(document.body.classList.contains("light") ? "dark" : "light");
  });
  const response = await fetch("data/fmm.json?v=20261216b");
  if (!response.ok) throw new Error("Failed to load wiki archive.");
  state.data = await response.json();
  buildLinkIndex();
  document.getElementById("brand-icon").src = state.data.logo;
  document.getElementById("footer-icon").src = state.data.logo;
  document.getElementById("footer-version").textContent = `Cobblemon Mod Wiki (${state.data.version})`;
  renderRoute();
}

window.addEventListener("hashchange", renderRoute);
document.querySelector(".menu-button")?.addEventListener("click", (e) => {
  const nav = document.getElementById("site-nav");
  const open = nav.classList.toggle("open");
  e.currentTarget.setAttribute("aria-expanded", String(open));
});
document.querySelector(".docs-toggle")?.addEventListener("click", (e) => {
  e.stopPropagation();
  const menu = document.getElementById("docs-menu");
  const open = menu.classList.toggle("open");
  e.currentTarget.setAttribute("aria-expanded", String(open));
});
document.addEventListener("click", () => {
  document.getElementById("docs-menu")?.classList.remove("open");
});

init().catch((err) => {
  document.getElementById("app-root").innerHTML = `<div class="manuscript-box"><p>${esc(err.message)}</p></div>`;
});
