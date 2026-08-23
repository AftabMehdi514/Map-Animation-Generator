# Offline place data

Delete this whole `data` folder to free disk. Then run:

```
npm run data:download
npm run data:build
```

Nothing in `raw/` or `ready/` is committed to GitHub.

| Subfolder | What it is | Typical size | Safe to delete |
|---|---|---|---|
| `raw/provinces` | Natural Earth Admin 1 (states / provinces) | ~15 MB | yes |
| `raw/districts` | geoBoundaries CGAZ ADM2 | ~150–500 MB | yes |
| `raw/gadm` | GADM 4.1 all admin levels | ~1.4 GB zip / ~2.8 GB unzipped | yes |
| `raw/cities` | GeoNames cities (points) | ~2–10 MB | yes |
| `ready` | Small search index + split files the app loads | tens of MB | yes (rebuild with `data:build`) |

NASA satellite tiles stay online. This folder is only names and borders.
