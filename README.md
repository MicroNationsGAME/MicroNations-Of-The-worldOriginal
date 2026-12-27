# Micronations of a World

GPL-3.0, multiplayer micronation strategy game. The browser client is static and keyless; the Cloudflare Worker owns authentication and game rules, and D1 persists game state. There are no ads, bots, guest accounts, or seeded sample nations/provinces.

## Architecture

- GitHub Pages serves `index.html`, `style.css`, `app.js`, and `config.js`.
- MapLibre GL JS renders a no-label OpenFreeMap vector style with an Esri imagery detail layer. Neither map source requires an API key. Attribution is visible in the map.
- Cloudflare Worker API lives in `worker/src/index.js`; D1 schema and initial `#MW-001` server are in `worker/schema.sql`.
- Gemini is called only from the Worker with `GEMINI_API_KEY`; missing/unavailable judging blocks a war instead of bypassing review.
- The D1 province table starts empty intentionally. A real licensed district/neighborhood GeoJSON dataset must be imported; the repository does not invent boundaries or claim water is land.

## Deploy the Worker and D1

1. Install Wrangler locally or run it with `npx wrangler`. Create the database: `npx wrangler d1 create micronations`.
2. Put the returned database ID into `database_id` in `worker/wrangler.toml`, replacing the placeholder.
3. Apply the schema to the remote database: `npx wrangler d1 execute micronations --remote --file=worker/schema.sql`.
4. Set server-only secrets: `npx wrangler secret put GEMINI_API_KEY --config worker/wrangler.toml` and `npx wrangler secret put ADMIN_TOKEN --config worker/wrangler.toml`. Use a free-tier Gemini API key; never put it in `config.js`.
5. Deploy with `npx wrangler deploy --config worker/wrangler.toml`. Set the resulting `https://micronations-api.<your-account>.workers.dev` URL as `apiBase` in `config.js`.
6. Enable GitHub Pages for the `main` branch via GitHub Actions. The included Pages workflow publishes the repository root. The Worker accepts HTTPS GitHub Pages origins and `https://github.io`; set `ALLOWED_ORIGIN` as a Worker variable if using another exact HTTPS origin.

The local `config.js` contains a deployment placeholder by design. Authentication remains disabled until it is replaced with the deployed Worker URL. D1 credentials, `ADMIN_TOKEN`, session tokens, and the Gemini key do not belong in that file.

## Install real province boundaries

Obtain a land-district GeoJSON dataset whose license permits redistribution and derived use. Convert each polygon feature to include:

```json
{
  "type": "Feature",
  "properties": { "code": "stable-source-id", "name": "district name", "is_land": true },
  "geometry": { "type": "Polygon", "coordinates": [] }
}
```

Mark water features with `is_land: false`; they are skipped. The Worker derives spherical area from polygon coordinates rather than trusting client-supplied area. Adjacent polygons under 8 km² are folded into their largest neighboring province where their boundaries meet. The included importer chunks a GeoJSON file into bounded requests:

```sh
node worker/scripts/import-provinces.mjs districts.geojson \
  https://micronations-api.<your-account>.workers.dev \
  '<player-session-token>' '<ADMIN_TOKEN>' '#MW-001'
```

Only the importer operator supplies `ADMIN_TOKEN`. Importing a new geometry for a province after it has been claimed is rejected so historical nation area cannot be silently changed. The source dataset and required attribution should also be documented when it is added.

## Gameplay and API notes

- Accounts use PBKDF2-HMAC-SHA-256 (210,000 iterations) with per-account salts. Sessions are random bearer tokens stored hashed in D1 and expire after 30 days.
- Permanent server memberships consume capacity and are not released on logout. When the open server reaches capacity, it is marked `FULL`; the next join creates/selects the next open code.
- The initial territory cap is 2,000,000 km². A D1 trigger checks area changes during claims/captures. Researching `Infinite Landmass` removes that cap.
- Daily rewards are idempotent by user and UTC date. Factories increase income; laboratories generate research points; barracks unlock recruitment; fortifications reduce battle damage.
- Nation permissions, elections, no-confidence votes, direct-democracy resolutions, coup thresholds, province claims, recruitment, and war turns are enforced by the Worker, not by client controls.
- Wars require a Gemini-reviewed casus belli, reject military power ratios above 3:1, and use compare-and-swap turn numbers in D1. The next actor cannot submit a second move while waiting for the opponent.

## Local checks

```sh
node --check app.js
node --check worker/src/index.js
python3 -c 'import sqlite3,pathlib; db=sqlite3.connect(":memory:"); db.executescript(pathlib.Path("worker/schema.sql").read_text()); print(db.execute("select code from servers").fetchall())'
```
