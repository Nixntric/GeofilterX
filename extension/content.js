/**
 * GeofilterX — content script (isolated world).
 *
 * Owns the settings, the per-account location cache, and the timeline DOM:
 * finds each post's author, asks page.js to look them up, and hides the
 * posts the whitelist/blacklist rule rejects. Relies on regions.js.
 */
(() => {
  "use strict";

  const DEFAULTS = { enabled: true, whitelist: [], blacklist: [], hideUnknown: false, useSelfReported: true };
  const CACHE_KEY = "gfxCache";
  const CACHE_TTL = 14 * 24 * 3600 * 1000;
  const CACHE_MAX = 20000;

  let settings = { ...DEFAULTS };
  let whitelist = new Set(), blacklist = new Set();
  let ready = false;

  /**
   * users[screen] = { b: basedIn|null, l: selfReportedLocation|null,
   *                   t: lookupTime|0, f: failedAt|0, p: requestedAt|0 }
   */
  const users = Object.create(null);
  const PENDING_MS = 3 * 60 * 1000; // page.js may drop old requests; re-ask after this
  const isPending = (u) => u.p && Date.now() - u.p < PENDING_MS;
  const RETRY_MS = 5 * 60 * 1000; // retry failed lookups after this
  const failedRecently = (u) => u.f && Date.now() - u.f < RETRY_MS;
  const hiddenPosts = new Set(); // post ids hidden this page session
  let lookupStatus = null;

  /* ── settings & cache ────────────────────────────────────── */

  function applySettings(s) {
    settings = { ...DEFAULTS, ...s };
    whitelist = new Set(settings.whitelist);
    blacklist = new Set(settings.blacklist);
  }

  const filtering = () => settings.enabled && (whitelist.size > 0 || blacklist.size > 0);

  chrome.storage.sync.get(null, async (all) => {
    if (!("whitelist" in all) && ("blockedCountries" in all || "blockedRegions" in all)) {
      const migrated = { ...migrateLegacySettings(all), enabled: all.filterEnabled !== false };
      await chrome.storage.sync.set(migrated);
      await chrome.storage.sync.remove(["blockedCountries", "blockedRegions", "filterMode", "filterEnabled"]);
      Object.assign(all, migrated);
    }
    applySettings(all);
    const { [CACHE_KEY]: cache = {} } = await chrome.storage.local.get(CACHE_KEY);
    const now = Date.now();
    for (const [screen, u] of Object.entries(cache)) {
      if (!users[screen]) users[screen] = { ...u, t: now - u.t < CACHE_TTL ? u.t : 0 };
    }
    ready = true;
    scheduleScan(true);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    const next = { ...settings };
    for (const k of Object.keys(DEFAULTS)) if (changes[k]) next[k] = changes[k].newValue ?? DEFAULTS[k];
    applySettings(next);
    if (!filtering()) {
      window.dispatchEvent(new CustomEvent("geofilterx:cancel"));
      for (const u of Object.values(users)) u.p = 0;
    }
    scheduleScan(true);
  });

  let saveTimer = null;
  function saveCacheSoon() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      const entries = Object.entries(users)
        .filter(([, u]) => u.t || u.l)
        .sort((a, b) => (b[1].t || 0) - (a[1].t || 0))
        .slice(0, CACHE_MAX)
        .map(([s, u]) => [s, { b: u.b || null, l: u.l || null, t: u.t || 0 }]);
      chrome.storage.local.set({ [CACHE_KEY]: Object.fromEntries(entries) });
    }, 4000);
  }

  /* ── messages from page.js ───────────────────────────────── */

  const parse = (e) => { try { return JSON.parse(e.detail); } catch (_) { return null; } };
  const user = (screen) => (users[screen] ||= { b: null, l: null, t: 0 });

  window.addEventListener("geofilterx:users", (e) => {
    const list = parse(e);
    if (!Array.isArray(list)) return;
    let changed = false;
    for (const { screen, location, basedIn } of list) {
      const u = user(screen.toLowerCase());
      if (location && u.l !== location) { u.l = location; changed = true; }
      if (basedIn && u.b !== basedIn) { u.b = basedIn; u.t = Date.now(); u.p = 0; changed = true; }
    }
    if (changed) { saveCacheSoon(); scheduleScan(); }
  });

  window.addEventListener("geofilterx:lookup", (e) => {
    const r = parse(e);
    if (!r) return;
    const u = user(r.screen.toLowerCase());
    u.p = 0;
    if (r.failed) u.f = Date.now();
    else { u.b = r.basedIn; u.t = Date.now(); u.f = 0; }
    saveCacheSoon();
    scheduleScan();
  });

  window.addEventListener("geofilterx:status", (e) => { lookupStatus = parse(e); });
  window.dispatchEvent(new CustomEvent("geofilterx:hello"));

  /* ── the rule ────────────────────────────────────────────── */

  function verdictFor(screen) {
    const u = users[screen];
    const loc = u ? resolveLocation(u.b, u.l, settings.useSelfReported) : null;
    const v = locationVerdict(loc, whitelist, blacklist);
    if (v !== "unknown") return v;
    // No usable location. Only hide when asked to, the whitelist is in use,
    // and we've finished trying (so posts don't flicker while pending).
    const settled = u && (u.t || failedRecently(u)) && !isPending(u);
    return settings.hideUnknown && whitelist.size > 0 && settled ? "hide" : "show";
  }

  /* ── DOM ─────────────────────────────────────────────────── */

  const HANDLE_RE = /^\/([A-Za-z0-9_]{1,15})$/;

  function authorOf(article) {
    // The first User-Name block is the post's author; the "X reposted" line
    // above it and any quoted post below it are separate.
    const link = article.querySelector('[data-testid="User-Name"] a[href^="/"]');
    const m = link && HANDLE_RE.exec(link.getAttribute("href"));
    if (m) return m[1].toLowerCase();
    for (const a of article.querySelectorAll('a[href^="/"]')) {
      if (a.closest('[data-testid="socialContext"]')) continue;
      const mm = HANDLE_RE.exec(a.getAttribute("href"));
      if (mm) return mm[1].toLowerCase();
    }
    return null;
  }

  function postIdOf(article) {
    const a = article.querySelector('a[href*="/status/"] time')?.closest("a");
    return a?.getAttribute("href")?.match(/\/status\/(\d+)/)?.[1] || null;
  }

  // On /user/status/123 the post you opened is never hidden.
  const focalId = () => location.pathname.match(/\/status\/(\d+)/)?.[1] || null;

  function setHidden(article, hide) {
    const target = article.closest('[data-testid="cellInnerDiv"]') || article;
    if (hide) target.setAttribute("data-gfx-hidden", "");
    else target.removeAttribute("data-gfx-hidden");
  }

  let scanQueued = false, fullScan = false;
  function scheduleScan(full) {
    if (full) fullScan = true;
    if (scanQueued) return;
    scanQueued = true;
    setTimeout(() => { scanQueued = false; scan(); }, 50);
  }

  function scan() {
    if (!ready) return;
    const active = filtering();
    const toLookUp = [];
    const focal = focalId();
    for (const article of document.querySelectorAll('article[data-testid="tweet"]')) {
      const screen = authorOf(article);
      if (!screen) continue;
      const id = postIdOf(article);
      let hide = false;
      if (active && id !== focal) {
        hide = verdictFor(screen) === "hide";
        const u = user(screen);
        if (!u.t && !failedRecently(u) && !isPending(u)) { u.p = Date.now(); toLookUp.push(screen); }
      }
      setHidden(article, hide);
      if (hide && id) hiddenPosts.add(id);
    }
    if (fullScan && !active) hiddenPosts.clear();
    fullScan = false;
    if (toLookUp.length) {
      window.dispatchEvent(new CustomEvent("geofilterx:request", { detail: JSON.stringify(toLookUp) }));
    }
    updateBadge();
  }

  let lastBadge = -1;
  function updateBadge() {
    const n = filtering() ? hiddenPosts.size : -1;
    if (n === lastBadge) return;
    lastBadge = n;
    try { chrome.runtime.sendMessage({ type: "badge", count: n }); } catch (_) {}
  }

  new MutationObserver(() => scheduleScan()).observe(document.documentElement, { childList: true, subtree: true });

  // X is a single-page app; reset per-page counts when the route changes.
  let lastPath = location.pathname;
  setInterval(() => {
    if (location.pathname !== lastPath) { lastPath = location.pathname; hiddenPosts.clear(); scheduleScan(true); }
  }, 1000);

  /* ── popup stats ─────────────────────────────────────────── */

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type !== "stats") return;
    let platform = 0, selfReported = 0, unknown = 0;
    const seen = new Set();
    for (const a of document.querySelectorAll('article[data-testid="tweet"]')) {
      const s = authorOf(a);
      if (s) seen.add(s);
    }
    for (const s of seen) {
      const u = users[s];
      const loc = u && resolveLocation(u.b, u.l, settings.useSelfReported);
      if (!loc) unknown++;
      else if (loc.source === "platform") platform++;
      else selfReported++;
    }
    reply({
      hidden: hiddenPosts.size,
      onScreen: seen.size, platform, selfReported, unknown,
      cached: Object.keys(users).length,
      lookup: lookupStatus,
    });
  });
})();
