# Terminal trace — Map Animation

Scratchable caches live on **D:** (not C:). Project and `node_modules` live on **E:**.

Sibling `Math Tutoring Tool` was inspected and **not modified**.
Its `node_modules` is ~59 MB (under the 200 MB share threshold) and has no `maplibre-gl`, so this project installs its own deps.

## Cache paths

- npm cache: `D:\Cache\MapAnimation\npm` (set in project `.npmrc`)
- temp: `D:\Cache\Temp` (machine env)
- Vite cache: `.cache/vite` (E: project, gitignored)
- npm_config_cache in this Cursor sandbox may also point at `D:\Cache\Temp\cursor-sandbox-cache\...\npm`

## Already on the machine (not installed)

- Node v24.16.0
- npm 11.13.0
- No extra global tooling added

## Commands

```
# 2026-08-24 — created D:\Cache\MapAnimation\npm
# 2026-08-24 — NASA GIBS BlueMarble tile URL confirmed HTTP 200
# 2026-08-24 — npm install (vite, typescript, maplibre-gl)
#              41 packages, 0 vulns; node_modules ~98 MB on E:
# 2026-08-24 — downloaded Natural Earth 10m countries GeoJSON (12.67 MB)
#              to public/data/countries.geojson
# 2026-08-24 — npx tsc --noEmit  (pass)
# 2026-08-24 — removed temporary _docx_extract
# 2026-08-24 — node scripts/verify-aliases.mjs
#              PASS India, USA, United States, UK, Singapore, bad name
# 2026-08-24 — npm run dev  →  http://localhost:5174/
# 2026-08-24 — headless Edge CDP verify (profile D:\Cache\MapAnimation\edge-profile)
#              node scripts/verify-browser.mjs
#              PASS India / USA / United States / UK / Singapore / bad name
#              screenshots in .cache/verify (gitignored)
# 2026-08-24 — git init, commit cac66c5, push origin/main
#              https://github.com/AftabMehdi514/Map-Animation-Generator.git
# 2026-08-24 — npm run data:download
#              provinces 39 MB, districts 525 MB, GADM zip 1.37 GB, cities 3 MB
#              all under data/raw (gitignored)
# 2026-08-24 — npm install --save-dev stream-json (district GeoJSON too big for JSON.parse)
# 2026-08-24 — npm run data:build
#              4596 provinces, 49349 districts, 34106 cities + GADM unzip
#              ready files in data/ready (gitignored)
# 2026-08-24 — npm run dev ; node scripts/verify-places-browser.mjs
#              PASS India, California, Punjab, Lahore, London, bad name
```
