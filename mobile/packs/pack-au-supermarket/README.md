# pack-au-supermarket

Offline packaged-food resource pack for 食衡. **Not** bundled into the APK.

## Contents

- `manifest.json` — pack metadata, ODbL attribution, SHA-256 hashes
- `foods.db` — SQLite catalog (same `foods` / `foods_fts` schema as the main catalog)
- `pack-au-supermarket-v1.0.2.foods.db.gz` — gzip of `foods.db` for smaller GitHub Release uploads

## Regenerate

```bash
cd mobile
pnpm fetch:off          # computer-side only; writes data-raw/openfoodfacts-au.jsonl
FOOD_PACK_VERSION=1.0.2 pnpm pack:build  # example for this snapshot
```

Set a new version explicitly for a new release. See [pack workflow](../../../docs/DATA.md) before rebuilding.

Quality filters match `import:off` (AU/GTIN 93, name, barcode ≥8, energy, some macros; Woolworths/Coles preferred). IDs are `au:gtin:<barcode>` (never `off-gen-…`).

## Publish to GitHub Release

Create a release tagged `pack-au-supermarket-v1.0.2` and attach:

| Asset | Expected SHA-256 |
| --- | --- |
| `foods.db` | `97a77e9373ab08f820e5c31910c760889962f0f01a8ffe07bca4051168857b40` |
| `manifest.json` | (commit this file; app also fetches it) |
| `pack-au-supermarket-v1.0.2.foods.db.gz` | `720c914228989af7040a74221efbdbf40ba384ad98a3df5d62ed4d5dfb929208` |

Download URL pattern used by the app:

`https://github.com/MGMTopia/shiheng/releases/download/pack-au-supermarket-v{version}/{asset}`

Example foods.db URL:

`https://github.com/MGMTopia/shiheng/releases/download/pack-au-supermarket-v1.0.2/foods.db`

## Licence

Open Food Facts Australia packaged foods (ODbL 1.0)

Contains information from Open Food Facts (https://openfoodfacts.org/), which is made available under the Open Database License (ODbL 1.0). Product data is community-contributed; always prefer the package label.

Current build: **3829** foods (from 3829 quality matches), version **1.0.2**, created **2026-12-21T09:28:07.284Z**.
