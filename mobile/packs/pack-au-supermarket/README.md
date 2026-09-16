# pack-au-supermarket

Offline packaged-food resource pack for 食衡. **Not** bundled into the APK.

## Contents

- `manifest.json` — pack metadata, ODbL attribution, SHA-256 hashes
- `foods.db` — SQLite catalog (same `foods` / `foods_fts` schema as the main catalog)
- `pack-au-supermarket-v1.0.1.foods.db.gz` — gzip of `foods.db` for smaller GitHub Release uploads

## Regenerate

```bash
cd mobile
pnpm fetch:off          # computer-side only; writes data-raw/openfoodfacts-au.jsonl
pnpm pack:build         # writes packs/pack-au-supermarket/
```

Optional: `FOOD_PACK_VERSION=1.0.1 pnpm pack:build`

Quality filters match `import:off` (AU/GTIN 93, name, barcode ≥8, energy, some macros; Woolworths/Coles preferred). IDs are `au:gtin:<barcode>` (never `off-gen-…`).

## Publish to GitHub Release

Create a release tagged `pack-au-supermarket-v1.0.1` and attach:

| Asset | Expected SHA-256 |
| --- | --- |
| `foods.db` | `994984a0284bdb52eab3cd1d94d58e4e4b3104a80ed08c50744f48199a6cd5b4` |
| `manifest.json` | (commit this file; app also fetches it) |
| `pack-au-supermarket-v1.0.1.foods.db.gz` | `515ca22cdc63c6a2463a0c6a7405d314b5a0194a170232de6004e5cf1cb327ba` |

Download URL pattern used by the app:

`https://github.com/MGMTopia/shiheng/releases/download/pack-au-supermarket-v{version}/{asset}`

Example foods.db URL:

`https://github.com/MGMTopia/shiheng/releases/download/pack-au-supermarket-v1.0.1/foods.db`

## Licence

Open Food Facts Australia packaged foods (ODbL 1.0)

Contains information from Open Food Facts (https://openfoodfacts.org/), which is made available under the Open Database License (ODbL 1.0). Product data is community-contributed; always prefer the package label.

Current build: **3987** foods (from 3987 quality matches), version **1.0.1**, created **2026-09-16T02:57:48.857Z**.
