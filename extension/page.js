/**
 * GeofilterX — page-world script (manifest "world": "MAIN", document_start).
 *
 * Runs inside x.com's own JS context so it can:
 *   1. Watch X's API traffic (X's client uses XHR, plus fetch for some calls)
 *      to learn the auth header, GraphQL query ids, and any user objects
 *      (screen name, self-reported location, and "account based in" if present).
 *   2. Ask X's AboutAccountQuery for an account's "Account based in" country.
 *
 * Talks to the content script only through window CustomEvents whose
 * detail is a JSON string (objects don't cross the world boundary reliably).
 */
(() => {
  "use strict";
  if (window.__geofilterx) return;
  window.__geofilterx = true;

  const OP = "AboutAccountQuery";
  const LS_KEY = "geofilterx:queryIds";
  // X's public web-client bearer token; replaced by the real one as soon as
  // we see X send a request.
  const DEFAULT_BEARER =
    "Bearer AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";

  const emit = (type, data) =>
    window.dispatchEvent(new CustomEvent("geofilterx:" + type, { detail: JSON.stringify(data) }));

  /* ── state ───────────────────────────────────────────────── */

  let authorization = null;
  let queryIds = {};
  try { queryIds = JSON.parse(localStorage.getItem(LS_KEY) || "{}"); } catch (_) {}
  const status = { queryId: queryIds[OP] || null, ok: 0, failed: 0, lastError: null, pausedUntil: 0 };

  function learnQueryId(op, id) {
    if (!op || !id || queryIds[op] === id) return;
    queryIds[op] = id;
    try { localStorage.setItem(LS_KEY, JSON.stringify(queryIds)); } catch (_) {}
    if (op === OP) { status.queryId = id; pushStatus(); }
  }

  function pushStatus() { emit("status", status); }

  /* ── traffic observation ─────────────────────────────────── */

  const GRAPHQL_RE = /\/i\/api\/graphql\/([\w-]+)\/(\w+)/;

  function observeRequest(url, headers) {
    const m = GRAPHQL_RE.exec(url);
    if (m) learnQueryId(m[2], m[1]);
    const auth = headers && (headers.authorization || headers.Authorization);
    if (auth && /^Bearer /.test(auth)) authorization = auth;
  }

  function observeResponse(url, json) {
    if (!json || !/\/i\/api\//.test(url)) return;
    const found = [];
    harvest(json, found, 0);
    if (found.length) emit("users", found);
  }

  // Walk a GraphQL payload collecting user objects. Handles both the old
  // shape (legacy.screen_name / legacy.location) and the 2025+ shape
  // (core.screen_name / location.location).
  function harvest(obj, out, depth) {
    if (!obj || typeof obj !== "object" || depth > 60) return;
    if (Array.isArray(obj)) { for (const v of obj) harvest(v, out, depth + 1); return; }
    if (obj.__typename === "User" || obj.legacy?.screen_name || obj.core?.screen_name) {
      const screen = obj.core?.screen_name || obj.legacy?.screen_name;
      if (screen) {
        const loc = obj.location?.location ?? obj.legacy?.location ?? null;
        const basedIn = obj.about_profile?.account_based_in ?? null;
        if (loc || basedIn) out.push({ screen, location: loc || null, basedIn });
      }
    }
    for (const k in obj) {
      const v = obj[k];
      if (v && typeof v === "object") harvest(v, out, depth + 1);
    }
  }

  // XMLHttpRequest — X's main HTTP client.
  const XHR = XMLHttpRequest.prototype;
  const xOpen = XHR.open, xSetHeader = XHR.setRequestHeader, xSend = XHR.send;
  XHR.open = function (method, url) {
    this.__gfxUrl = String(url);
    this.__gfxHeaders = {};
    return xOpen.apply(this, arguments);
  };
  XHR.setRequestHeader = function (name, value) {
    if (this.__gfxHeaders) this.__gfxHeaders[String(name).toLowerCase()] = value;
    return xSetHeader.apply(this, arguments);
  };
  XHR.send = function () {
    const url = this.__gfxUrl || "";
    if (url.includes("/i/api/")) {
      observeRequest(url, this.__gfxHeaders);
      this.addEventListener("load", () => {
        try {
          let json = null;
          if (this.responseType === "json") json = this.response;
          else if (this.responseType === "" || this.responseType === "text") {
            const t = this.responseText;
            if (t && (t[0] === "{" || t[0] === "[")) json = JSON.parse(t);
          }
          observeResponse(url, json);
        } catch (_) {}
      });
    }
    return xSend.apply(this, arguments);
  };

  // fetch — used for some calls.
  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    let url = "";
    try {
      url = typeof input === "string" ? input : input?.url || String(input);
      if (url.includes("/i/api/")) {
        const h = init?.headers || (input instanceof Request ? input.headers : null);
        const headers = h instanceof Headers ? Object.fromEntries(h.entries()) : h || {};
        observeRequest(url, Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])));
      }
    } catch (_) {}
    const p = origFetch.apply(this, arguments);
    if (url.includes("/i/api/")) {
      p.then((r) => {
        if ((r.headers.get("content-type") || "").includes("json"))
          r.clone().json().then((j) => observeResponse(url, j)).catch(() => {});
      }).catch(() => {});
    }
    return p;
  };

  /* ── query-id discovery ──────────────────────────────────── */

  // X ships every GraphQL operation as {queryId:"…",operationName:"…"} in its
  // webpack bundles and rotates the ids on deploys. Look in the modules
  // webpack has already loaded, then in the client-web scripts themselves.
  const OP_RES = [
    new RegExp(`queryId\\s*:\\s*["']([\\w-]+)["']\\s*,\\s*operationName\\s*:\\s*["']${OP}["']`),
    new RegExp(`operationName\\s*:\\s*["']${OP}["'][^}]{0,300}?queryId\\s*:\\s*["']([\\w-]+)["']`),
  ];
  const findId = (text) => {
    for (const re of OP_RES) { const m = re.exec(text); if (m) return m[1]; }
    return null;
  };
  let discovering = null;

  function discoverQueryId() {
    if (discovering) return discovering;
    discovering = (async () => {
      try {
        for (const key of Object.keys(window)) {
          if (!key.startsWith("webpackChunk")) continue;
          for (const chunk of window[key] || []) {
            const mods = chunk && chunk[1];
            if (!mods) continue;
            for (const id in mods) {
              const src = Function.prototype.toString.call(mods[id]);
              if (src.includes(OP)) {
                const found = findId(src);
                if (found) { learnQueryId(OP, found); return found; }
              }
            }
          }
        }
        const urls = new Set();
        for (const s of document.scripts) if (s.src) urls.add(s.src);
        for (const e of performance.getEntriesByType("resource")) urls.add(e.name);
        for (const u of urls) {
          if (!/\/responsive-web\/client-web[^/]*\/.*\.js(\?|$)/.test(u)) continue;
          try {
            const text = await (await origFetch.call(window, u)).text();
            const found = findId(text);
            if (found) { learnQueryId(OP, found); return found; }
          } catch (_) {}
        }
      } finally {
        setTimeout(() => { discovering = null; }, 60_000);
      }
      return null;
    })();
    return discovering;
  }

  /* ── lookups ─────────────────────────────────────────────── */

  const queue = new Map(); // screen → true, newest last
  let running = false;
  const GAP_MS = 700;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function csrf() {
    const m = document.cookie.match(/(?:^|;\s*)ct0=([^;]+)/);
    return m ? m[1] : null;
  }

  async function lookup(screen) {
    let id = queryIds[OP] || (await discoverQueryId());
    if (!id) return { error: "Couldn't find X's AboutAccountQuery id yet" };
    const token = csrf();
    if (!token) return { error: "Not logged in (no ct0 cookie)" };

    const url = `/i/api/graphql/${id}/${OP}?` +
      new URLSearchParams({ variables: JSON.stringify({ screenName: screen }) });
    const resp = await origFetch.call(window, url, {
      credentials: "include",
      headers: {
        authorization: authorization || DEFAULT_BEARER,
        "x-csrf-token": token,
        "x-twitter-active-user": "yes",
        "x-twitter-auth-type": "OAuth2Session",
        "content-type": "application/json",
      },
    });

    if (resp.status === 429) {
      const reset = Number(resp.headers.get("x-rate-limit-reset")) * 1000;
      return { rateLimitedUntil: reset > Date.now() ? reset : Date.now() + 60_000 };
    }
    if (resp.status === 404 || resp.status === 400) {
      // Stale query id: forget it and rediscover once.
      if (queryIds[OP] === id) { delete queryIds[OP]; status.queryId = null; }
      return { error: `HTTP ${resp.status} (query id may have rotated)`, retry: true };
    }
    if (!resp.ok) return { error: `HTTP ${resp.status}` };

    const json = await resp.json();
    const result = json?.data?.user_result_by_screen_name?.result;
    const found = [];
    harvest(json, found, 0);
    const basedIn = result?.about_profile?.account_based_in
      ?? found.find((u) => u.screen.toLowerCase() === screen.toLowerCase())?.basedIn ?? null;
    return { basedIn };
  }

  async function pump() {
    if (running) return;
    running = true;
    try {
      while (queue.size) {
        if (Date.now() < status.pausedUntil) { await sleep(status.pausedUntil - Date.now()); continue; }
        // Newest request first: that's what's on screen right now.
        const screen = [...queue.keys()].pop();
        queue.delete(screen);
        let res;
        try { res = await lookup(screen); } catch (e) { res = { error: String(e?.message || e) }; }
        if (res.retry && !res.again) {
          const again = await lookup(screen).catch((e) => ({ error: String(e?.message || e) }));
          res = { ...again, again: true };
        }
        if (res.rateLimitedUntil) {
          status.pausedUntil = res.rateLimitedUntil;
          status.lastError = "Rate limited by X; resuming " + new Date(res.rateLimitedUntil).toLocaleTimeString();
          queue.set(screen, true);
        } else if (res.error) {
          status.failed++;
          status.lastError = res.error;
          emit("lookup", { screen, failed: true });
        } else {
          status.ok++;
          status.lastError = null;
          emit("lookup", { screen, basedIn: res.basedIn || null });
        }
        pushStatus();
        await sleep(GAP_MS);
      }
    } finally {
      running = false;
    }
  }

  window.addEventListener("geofilterx:request", (e) => {
    let screens;
    try { screens = JSON.parse(e.detail); } catch (_) { return; }
    for (const s of screens) { queue.delete(s); queue.set(s, true); }
    // Don't let the backlog grow without bound while scrolling fast.
    while (queue.size > 200) queue.delete(queue.keys().next().value);
    pump();
  });

  window.addEventListener("geofilterx:cancel", () => queue.clear());
  window.addEventListener("geofilterx:hello", pushStatus);
  pushStatus();
})();
