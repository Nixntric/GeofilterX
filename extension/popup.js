/* GeofilterX — popup: whitelist wing, globe, blacklist wing. */
(() => {
  "use strict";
  const G = window.GFXGeo;
  const $ = (sel, root = document) => root.querySelector(sel);
  const DEFAULTS = { enabled: true, whitelist: [], blacklist: [], hideUnknown: false, useSelfReported: true };

  let settings = { ...DEFAULTS };
  const lists = { whitelist: new Set(), blacklist: new Set() };

  /* ── storage ─────────────────────────────────────────────── */

  function save() {
    settings.whitelist = [...lists.whitelist];
    settings.blacklist = [...lists.blacklist];
    chrome.storage.sync.set(settings);
  }

  chrome.storage.sync.get(null, (all) => {
    if (!("whitelist" in all) && ("blockedCountries" in all || "blockedRegions" in all)) {
      Object.assign(all, migrateLegacySettings(all), { enabled: all.filterEnabled !== false });
      chrome.storage.sync.set(all);
      chrome.storage.sync.remove(["blockedCountries", "blockedRegions", "filterMode", "filterEnabled"]);
    }
    settings = { ...DEFAULTS, ...all };
    lists.whitelist = new Set(settings.whitelist);
    lists.blacklist = new Set(settings.blacklist);
    $("#enabled").checked = settings.enabled;
    $("#useSelfReported").checked = settings.useSelfReported;
    $("#hideUnknown").checked = settings.hideUnknown;
    renderAll();
  });

  for (const id of ["enabled", "useSelfReported", "hideUnknown"]) {
    $("#" + id).addEventListener("change", (e) => {
      settings[id] = e.target.checked;
      save();
      renderAll();
    });
  }

  /* ── list editing ────────────────────────────────────────── */

  function add(list, id) {
    const other = list === "whitelist" ? "blacklist" : "whitelist";
    lists[other].delete(id); // a place can't be on both
    // Adding a region absorbs its countries already on this list.
    if (id.startsWith("r:")) for (const c of getCountriesInRegion(id.slice(2))) lists[list].delete("c:" + c);
    lists[list].add(id);
    save();
    renderAll();
    focusOn(id);
  }

  function remove(list, id) {
    lists[list].delete(id);
    save();
    renderAll();
  }

  function renderAll() {
    document.body.classList.toggle("off", !settings.enabled);
    $("#switchLabel").textContent = settings.enabled ? "On" : "Off";
    renderWing("whitelist");
    renderWing("blacklist");
    recolor();
  }

  function entrySub(id) {
    if (id.startsWith("r:")) return "Region · " + getCountriesInRegion(id.slice(2)).length + " countries";
    const c = COUNTRY_BY_CODE[id.slice(2)];
    return c ? REGION_BY_ID[c.region].name : "";
  }

  function renderWing(list) {
    const wing = $(`.wing[data-list="${list}"]`);
    const ul = $(".entries", wing);
    ul.textContent = "";
    // Regions first, then countries, each alphabetical.
    const ids = [...lists[list]].sort((a, b) =>
      a[0] !== b[0] ? (a[0] === "r" ? -1 : 1) : entryName(a).localeCompare(entryName(b)));
    for (const id of ids) {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.className = "name";
      name.textContent = entryName(id);
      li.title = entryName(id) + " (click to show on globe)";
      const sub = document.createElement("small");
      sub.textContent = entrySub(id);
      name.append(sub);
      const x = document.createElement("button");
      x.textContent = "×";
      x.title = "Remove";
      x.addEventListener("click", (e) => { e.stopPropagation(); remove(list, id); });
      li.append(name, x);
      li.addEventListener("click", () => focusOn(id));
      ul.append(li);
    }
    wing.classList.toggle("has", ids.length > 0);
    $(".count", wing).textContent = ids.length ? String(ids.length) : "";
  }

  /* ── add-box with suggestions ────────────────────────────── */

  const CHOICES = [
    ...REGIONS.map((r) => ({ id: "r:" + r.id, name: r.name, sub: "Region", hay: r.name.toLowerCase() })),
    ...COUNTRIES.map((c) => ({
      id: "c:" + c.code, name: c.name, sub: REGION_BY_ID[c.region].name,
      hay: (c.name + " " + c.code).toLowerCase(),
    })).sort((a, b) => a.name.localeCompare(b.name)),
  ];

  for (const wing of document.querySelectorAll(".wing")) {
    const list = wing.dataset.list;
    const input = $(".adder input", wing);
    const box = $(".suggest", wing);
    let items = [], active = 0;

    const show = () => {
      const q = input.value.trim().toLowerCase();
      items = CHOICES.filter((c) => !q || c.hay.includes(q))
        .sort((a, b) => (q ? (b.hay.startsWith(q) - a.hay.startsWith(q)) : 0))
        .slice(0, 40);
      active = 0;
      box.textContent = "";
      items.forEach((c, i) => {
        const li = document.createElement("li");
        li.textContent = c.name;
        const s = document.createElement("small");
        s.textContent = lists[list].has(c.id) ? "added" : c.sub;
        li.append(s);
        if (lists[list].has(c.id)) li.classList.add("in");
        li.addEventListener("mousedown", (e) => { e.preventDefault(); pick(i); });
        box.append(li);
      });
      highlight();
      box.hidden = items.length === 0;
    };
    const highlight = () => [...box.children].forEach((li, i) => {
      li.classList.toggle("on", i === active);
      if (i === active) li.scrollIntoView({ block: "nearest" });
    });
    const pick = (i) => {
      const c = items[i];
      if (!c) return;
      if (!lists[list].has(c.id)) add(list, c.id);
      input.value = "";
      box.hidden = true;
      input.blur();
    };

    input.addEventListener("focus", show);
    input.addEventListener("input", show);
    input.addEventListener("blur", () => { box.hidden = true; });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { active = Math.min(items.length - 1, active + 1); highlight(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { active = Math.max(0, active - 1); highlight(); e.preventDefault(); }
      else if (e.key === "Enter") pick(active);
      else if (e.key === "Escape") { input.value = ""; input.blur(); }
    });
  }

  /* ── wing shapes ─────────────────────────────────────────── */
  // Two panels whose inner edges curve around the globe, like brackets.

  const STAGE = { w: 800, h: 372 };
  const GLOBE = { cx: 400, cy: 186, r: 138 };
  (function drawWings() {
    const svg = $("#wings");
    svg.setAttribute("viewBox", `0 0 ${STAGE.w} ${STAGE.h}`);
    const RM = GLOBE.r + 16;     // clearance between globe and wing
    const gap = 40;              // wing ends this far from the globe's centre line
    const top = 14, bottom = STAGE.h - 14, taper = 16, round = 14;
    const half = Math.sqrt(RM * RM - gap * gap);
    const ns = "http://www.w3.org/2000/svg";
    svg.innerHTML = `
      <defs>
        <linearGradient id="gWhite" x1="0" x2="1"><stop offset="0" stop-color="#1d9bf0" stop-opacity=".16"/><stop offset="1" stop-color="#1d9bf0" stop-opacity=".04"/></linearGradient>
        <linearGradient id="gBlack" x1="1" x2="0"><stop offset="0" stop-color="#f4475b" stop-opacity=".14"/><stop offset="1" stop-color="#f4475b" stop-opacity=".035"/></linearGradient>
      </defs>`;
    const wing = (side) => {
      const s = side === "left" ? -1 : 1;
      const X = (dx) => GLOBE.cx + s * dx;
      const outer = GLOBE.cx - 14;           // distance from centre to outer edge
      const inner = gap;
      const sweep = side === "left" ? 0 : 1;
      return [
        `M ${X(outer)} ${top + taper + round}`,
        `Q ${X(outer)} ${top + taper} ${X(outer - round)} ${top + taper - 1}`,
        `L ${X(inner)} ${top}`,
        `L ${X(inner)} ${GLOBE.cy - half}`,
        `A ${RM} ${RM} 0 0 ${sweep} ${X(inner)} ${GLOBE.cy + half}`,
        `L ${X(inner)} ${bottom}`,
        `L ${X(outer - round)} ${bottom - taper + 1}`,
        `Q ${X(outer)} ${bottom - taper} ${X(outer)} ${bottom - taper - round}`,
        "Z",
      ].join(" ");
    };
    for (const [side, cls] of [["left", "white"], ["right", "black"]]) {
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", wing(side));
      p.setAttribute("class", cls);
      svg.append(p);
    }
  })();

  /* ── globe ───────────────────────────────────────────────── */

  const canvas = $("#globe");
  const SIZE = 300, DPR = window.devicePixelRatio || 1;
  canvas.width = SIZE * DPR;
  canvas.height = SIZE * DPR;
  const ctx = canvas.getContext("2d");
  ctx.scale(DPR, DPR);

  const world = G.feature(GFX_WORLD, GFX_WORLD.objects.countries).features;
  const borders = G.mesh(GFX_WORLD, GFX_WORLD.objects.countries, (a, b) => a !== b);
  const projection = G.geoOrthographic().scale(GLOBE.r).translate([SIZE / 2, SIZE / 2]).clipAngle(90).precision(0.5);
  const path = G.geoPath(projection, ctx);
  const graticule = G.geoGraticule10();
  let rotation = [-10, -20, 0];
  projection.rotate(rotation);

  const visible = new Map(); // feature → bool
  let hovered = null;

  function countryVerdict(cc) {
    if (!settings.enabled) return "show";
    const c = cc && COUNTRY_BY_CODE[cc];
    const loc = c ? { cc, regions: [c.region] } : null;
    const v = locationVerdict(loc, lists.whitelist, lists.blacklist);
    return v === "unknown" ? (lists.whitelist.size ? "hide" : "show") : v;
  }

  function recolor() {
    for (const f of world) visible.set(f, countryVerdict(f.properties.cc) === "show");
    draw();
  }

  function draw() {
    const c = SIZE / 2;
    ctx.clearRect(0, 0, SIZE, SIZE);

    // atmosphere
    const glow = ctx.createRadialGradient(c, c, GLOBE.r * 0.9, c, c, GLOBE.r * 1.08);
    glow.addColorStop(0, "#1d9bf030");
    glow.addColorStop(1, "#1d9bf000");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // ocean
    const sea = ctx.createRadialGradient(c - 40, c - 50, 10, c, c, GLOBE.r);
    sea.addColorStop(0, "#132536");
    sea.addColorStop(1, "#0a131d");
    ctx.beginPath(); path({ type: "Sphere" });
    ctx.fillStyle = sea; ctx.fill();

    ctx.beginPath(); path(graticule);
    ctx.strokeStyle = "#ffffff0d"; ctx.lineWidth = 0.6; ctx.stroke();

    // visible countries: filled blue
    ctx.beginPath();
    for (const f of world) if (visible.get(f)) path(f);
    ctx.fillStyle = "#1d9bf0d0"; ctx.fill();

    // every country: outline (hidden ones are outline only)
    ctx.beginPath(); path(borders);
    for (const f of world) if (!visible.get(f)) path(f);
    ctx.strokeStyle = "#6f8396"; ctx.lineWidth = 0.7; ctx.stroke();

    // land/sea coastline for blue countries, a touch brighter
    ctx.beginPath();
    for (const f of world) if (visible.get(f)) path(f);
    ctx.strokeStyle = "#7cc4f5"; ctx.lineWidth = 0.6; ctx.stroke();

    if (hovered) {
      ctx.beginPath(); path(hovered);
      ctx.fillStyle = "#ffffff22"; ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.2; ctx.stroke();
    }

    ctx.beginPath(); path({ type: "Sphere" });
    ctx.strokeStyle = "#5b7a96"; ctx.lineWidth = 1; ctx.stroke();
  }

  /* spin, drag, hover, click */

  let dragging = null, lastInteraction = 0, animating = null, pointerInside = false;
  const SPIN_DEG_PER_S = 7;
  let lastT = performance.now();

  function tick(t) {
    const dt = Math.min(64, t - lastT);
    lastT = t;
    if (animating) {
      const k = Math.min(1, (t - animating.start) / animating.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const [lon, lat] = animating.interp(e);
      rotation = [-lon, -lat, 0];
      projection.rotate(rotation);
      draw();
      if (k >= 1) { animating = null; lastInteraction = t; }
    } else if (!dragging && !pointerInside && $("#pop").hidden && t - lastInteraction > 2500) {
      rotation[0] += (SPIN_DEG_PER_S * dt) / 1000;
      projection.rotate(rotation);
      draw();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  function featureAt(x, y) {
    const ll = projection.invert([x, y]);
    if (!ll || G.geoDistance(ll, [-rotation[0], -rotation[1]]) > Math.PI / 2) return null;
    return world.find((f) => G.geoContains(f, ll)) || null;
  }

  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  canvas.addEventListener("pointerdown", (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    dragging = { start: local(e), rot: [...rotation], moved: false };
    animating = null;
  });
  canvas.addEventListener("pointermove", (e) => {
    const [x, y] = local(e);
    if (dragging) {
      const dx = x - dragging.start[0], dy = y - dragging.start[1];
      if (Math.abs(dx) + Math.abs(dy) > 3) { dragging.moved = true; canvas.classList.add("dragging"); hideTip(); }
      if (dragging.moved) {
        const k = 90 / GLOBE.r;
        rotation = [dragging.rot[0] + dx * k, Math.max(-80, Math.min(80, dragging.rot[1] - dy * k)), 0];
        projection.rotate(rotation);
        draw();
      }
      return;
    }
    const f = featureAt(x, y);
    if (f !== hovered) { hovered = f; draw(); }
    if (f) showTip(f, x, y); else hideTip();
  });
  canvas.addEventListener("pointerup", (e) => {
    const was = dragging;
    dragging = null;
    canvas.classList.remove("dragging");
    lastInteraction = performance.now();
    if (was && !was.moved) {
      const [x, y] = local(e);
      const f = featureAt(x, y);
      if (f && f.properties.cc && COUNTRY_BY_CODE[f.properties.cc]) openPop(f, x, y);
      else closePop();
    }
  });
  canvas.addEventListener("pointerenter", () => { pointerInside = true; });
  canvas.addEventListener("pointerleave", () => {
    pointerInside = false;
    lastInteraction = performance.now();
    if (hovered) { hovered = null; draw(); }
    hideTip();
  });

  function statusText(cc) {
    if (!settings.enabled) return "Filter off";
    const c = COUNTRY_BY_CODE[cc];
    if (!c) return lists.whitelist.size ? "Hidden" : "Visible";
    if (lists.blacklist.has("c:" + cc) || lists.blacklist.has("r:" + c.region)) return "Blacklisted";
    if (lists.whitelist.has("c:" + cc) || lists.whitelist.has("r:" + c.region)) return "Whitelisted";
    return lists.whitelist.size ? "Hidden · not on whitelist" : "Visible";
  }

  function showTip(f, x, y) {
    const tip = $("#tip");
    const cc = f.properties.cc;
    tip.textContent = COUNTRY_BY_CODE[cc]?.name || f.properties.name;
    const s = document.createElement("small");
    s.textContent = statusText(cc);
    tip.append(s);
    tip.style.left = x + "px";
    tip.style.top = y + "px";
    tip.hidden = !$("#pop").hidden;
  }
  const hideTip = () => { $("#tip").hidden = true; };

  function openPop(f, x, y) {
    const cc = f.properties.cc;
    const c = COUNTRY_BY_CODE[cc];
    const pop = $("#pop");
    pop.textContent = "";
    const h = document.createElement("h3");
    h.textContent = c.name;
    const p = document.createElement("p");
    p.textContent = REGION_BY_ID[c.region].name + " · " + statusText(cc).toLowerCase();
    pop.append(h, p);
    const row = (id, label) => {
      const div = document.createElement("div");
      div.className = "row";
      const lab = document.createElement("span");
      lab.className = "lab";
      lab.textContent = label;
      div.append(lab);
      for (const [list, cls, word] of [["whitelist", "w", "Whitelist"], ["blacklist", "b", "Blacklist"]]) {
        const b = document.createElement("button");
        const on = lists[list].has(id);
        b.className = cls + (on ? " on" : "");
        b.textContent = (on ? "✓ " : "") + word;
        b.title = on ? "Click to remove from the " + list : "Add this " + label.toLowerCase() + " to the " + list;
        b.addEventListener("click", () => {
          if (on) remove(list, id); else add(list, id);
          closePop();
        });
        div.append(b);
      }
      return div;
    };
    pop.append(row("c:" + cc, "Country"), row("r:" + c.region, "Region"));
    pop.style.left = Math.max(125, Math.min(SIZE - 125, x)) + "px";
    pop.style.top = y + "px";
    pop.classList.toggle("above", y > SIZE / 2);
    pop.hidden = false;
    hideTip();
  }
  function closePop() { $("#pop").hidden = true; }
  document.addEventListener("pointerdown", (e) => {
    if (!$("#pop").hidden && !e.target.closest("#pop") && e.target !== canvas) closePop();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePop(); });

  /* rotate to a country or region */

  const centroidCache = new Map();
  function centroidOf(id) {
    if (centroidCache.has(id)) return centroidCache.get(id);
    const codes = id.startsWith("r:") ? getCountriesInRegion(id.slice(2)) : [id.slice(2)];
    const feats = world.filter((f) => codes.includes(f.properties.cc));
    let pt = null;
    if (feats.length) {
      // Mean of unit vectors of each country's centroid, weighted by size.
      let x = 0, y = 0, z = 0;
      for (const f of feats) {
        const [lon, lat] = G.geoCentroid(f).map((d) => (d * Math.PI) / 180);
        const w = Math.sqrt(G.geoPath().area(f) + 1);
        x += w * Math.cos(lat) * Math.cos(lon); y += w * Math.cos(lat) * Math.sin(lon); z += w * Math.sin(lat);
      }
      pt = [(Math.atan2(y, x) * 180) / Math.PI, (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI];
    }
    centroidCache.set(id, pt);
    return pt;
  }

  function focusOn(id) {
    const target = centroidOf(id);
    if (!target) return;
    const from = [-rotation[0], -rotation[1]];
    animating = { start: performance.now(), dur: 900, interp: G.geoInterpolate(from, [target[0], Math.max(-60, Math.min(60, target[1]))]) };
  }

  recolor();

  /* ── stats from the current tab ──────────────────────────── */

  function setStatus(html, dot) {
    const el = $("#pageStatus");
    el.textContent = "";
    const d = document.createElement("span");
    d.className = "dot " + (dot || "");
    el.append(d, html);
  }

  function pollStats() {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      const onX = tab && /^https:\/\/(x|twitter)\.com\//.test(tab.url || "");
      if (!onX) {
        setStatus("Open x.com to start filtering");
        $("#stats").textContent = "Settings are saved and apply on x.com.";
        return;
      }
      chrome.tabs.sendMessage(tab.id, { type: "stats" }, (s) => {
        if (chrome.runtime.lastError || !s) {
          setStatus("Reload the x.com tab to start filtering", "warn");
          return;
        }
        const filtering = settings.enabled && (lists.whitelist.size || lists.blacklist.size);
        const lk = s.lookup;
        if (!settings.enabled) setStatus("Filtering is off");
        else if (!filtering) setStatus("Add places to a list to start filtering");
        else if (lk && lk.lastError) setStatus("Location lookups: " + lk.lastError, "warn");
        else setStatus(`Hiding ${s.hidden} post${s.hidden === 1 ? "" : "s"} on this page`, "ok");

        const st = $("#stats");
        st.textContent = "";
        const b = (n) => Object.assign(document.createElement("b"), { textContent: String(n) });
        st.append(b(s.onScreen), " accounts on screen: ", b(s.platform), " placed by X, ",
          b(s.selfReported), " by profile, ", b(s.unknown), " unknown");
      });
    });
  }
  pollStats();
  setInterval(pollStats, 1500);
})();
