import { createWriteStream } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const raw = join(root, "data", "raw");

const files = [
  {
    id: "provinces",
    dest: join(raw, "provinces", "ne_10m_admin_1_states_provinces.geojson"),
    urls: [
      "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson",
    ],
  },
  {
    id: "districts",
    dest: join(raw, "districts", "geoBoundariesCGAZ_ADM2.geojson"),
    urls: [
      "https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/CGAZ/geoBoundariesCGAZ_ADM2.geojson",
      "https://github.com/wmgeolab/geoBoundaries/raw/main/releaseData/CGAZ/geoBoundariesCGAZ_ADM2.geojson",
    ],
  },
  {
    id: "gadm",
    dest: join(raw, "gadm", "gadm_410-gpkg.zip"),
    urls: [
      "https://geodata.ucdavis.edu/gadm/gadm4.1/gadm_410-gpkg.zip",
    ],
  },
  {
    id: "cities",
    dest: join(raw, "cities", "cities15000.zip"),
    urls: [
      "https://download.geonames.org/export/dump/cities15000.zip",
    ],
  },
];

async function fileSize(path) {
  try {
    return (await stat(path)).size;
  } catch {
    return 0;
  }
}

function curlTo(url, dest) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "curl.exe",
      ["-L", "--fail", "--retry", "3", "-C", "-", "--output", dest, url],
      { stdio: "inherit" },
    );
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`curl failed (${code}) for ${url}`));
    });
  });
}

for (const file of files) {
  await mkdir(dirname(file.dest), { recursive: true });
  const existing = await fileSize(file.dest);
  if (existing > 1024) {
    console.log(`skip ${file.id} (already ${existing} bytes)`);
    continue;
  }
  let lastError;
  for (const url of file.urls) {
    try {
      console.log(`download ${file.id}\n  ${url}`);
      await curlTo(url, file.dest);
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError) throw lastError;
  console.log(`saved ${file.id} (${await fileSize(file.dest)} bytes)`);
}

console.log("downloads complete");
