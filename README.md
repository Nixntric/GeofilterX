# GeofilterX

A Chromium extension that filters posts on X by where the author's account is based.
It puts a spinning globe between two lists:

- **Whitelist** (left wing): if it has anything on it, only posts from these places are shown.
- **Blacklist** (right wing): posts from these places are always hidden. It wins over the whitelist.

Countries you can currently see posts from are filled in blue on the globe. Countries whose posts are hidden are drawn as an outline only.
Click a country on the globe to add it, or its whole region, to either list.
You can also type into the box at the top of either wing.

> Vibe coded. It reads X's own "Account based in" data through X's private web API.
> That's against X's terms and could get your account flagged. Use at your own risk.

## Install

1. Download the latest release zip, or clone this repo.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `extension/` folder. If you downloaded the zip, unzip it first and pick that folder.
4. Reload any open x.com tabs.

## How it decides where an account is

1. **"Account based in"**: the country (or region, for accounts that chose region-level privacy) that X itself shows on the account's About page.
   It's fetched with X's `AboutAccountQuery`, one account at a time with a short gap between requests.
   It backs off when X rate-limits it, and results are cached for 14 days.
2. **Profile location** (optional fallback): the free-text location people write in their bio, such as "London, UK" or 🇧🇷.
   It's read from the timeline data X already loads, so it costs no extra requests.

An account X only places in a region (for example "South Asia") is hidden if that region is blacklisted.
It passes a whitelist that contains that region or any country in it.

Accounts with no usable location are shown, unless you tick **Hide unknown accounts while whitelisting**.
The post you've opened directly (`/user/status/…`) is never hidden.

The toolbar badge counts the posts hidden on the current page.

## Why the old version broke, and what changed in v3

- X rotates its GraphQL query ids, and v2 hard-coded the `AboutAccountQuery` id.
  v3 learns the id from X's loaded webpack modules and scripts.
  It remembers the id, and finds it again automatically when X answers 404.
- The self-reported location fallback was injected as an inline `<script>`, which X's content security policy blocks.
  v3 runs its page code as a `"world": "MAIN"` content script instead.
- v2 only hooked `fetch`, but X's client mostly uses `XMLHttpRequest`, so v2 never saw the auth header or the timeline data.
  v3 hooks both.
- X moved `screen_name` and `location` out of `legacy` in user objects. v3 reads both the old and the new shapes.
- **The on/off toggle never worked:** the slider covered a zero-size checkbox that had no `<label>` around it, so clicks never reached the checkbox.
- On reposts, v2 attributed the post to the person who reposted it rather than its author.
- Location matching used plain substrings: "uk" matched "Ukraine" and "Milwaukee", and "mexico" matched "New Mexico".
  It now matches on word boundaries and prefers the longest keyword.
- The cache was rewritten to storage after every single lookup. It is now debounced and capped.
- Old settings are migrated automatically. A v2 blocklist becomes the blacklist, and a v2 allowlist becomes the whitelist.

### Known limits

X may start requiring its `x-client-transaction-id` header on `AboutAccountQuery`; this extension can't generate one.
If that happens, the popup's status line shows the HTTP error, and filtering falls back to profile locations.

## Development

```
extension/        the unpacked extension
  page.js         runs in x.com's page context: watches API traffic, does lookups
  content.js      settings, cache, hides posts in the timeline
  regions.js      countries, regions, keyword matching, the filter rule (shared with the popup)
  popup.*         the globe + wings UI
  lib/geo.js      d3-geo + topojson-client, bundled (generated)
  data/world.js   Natural Earth 110m countries tagged with ISO codes (generated)
tools/            regenerates lib/geo.js and data/world.js:  cd tools && npm install && npm run build
build.sh          zips extension/ into dist/ for a release
```
