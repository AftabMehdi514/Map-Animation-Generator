import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { chain } from "stream-chain";
import { parser } from "stream-json";
import { pick } from "stream-json/filters/pick.js";
import { streamArray } from "stream-json/streamers/stream-array.js";

const execFileAsync = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const raw = join(root, "data", "raw");
const ready = join(root, "data", "ready");

function normalizeName(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function addAlias(aliases, alias, entryId) {
  const key = normalizeName(alias);
  if (key.length < 2) return;
  const list = aliases.get(key) ?? [];
  if (!list.includes(entryId)) list.push(entryId);
  aliases.set(key, list);
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function unzip(zipPath, destDir) {
  await mkdir(destDir, { recursive: true });
  await execFileAsync("tar", ["-xf", zipPath, "-C", destDir]);
}

await mkdir(ready, { recursive: true });
await mkdir(join(ready, "districts"), { recursive: true });

const aliases = new Map();
const entries = {};
let nextId = 1;

function record(kind, displayName, extraAliases, payload) {
  const id = String(nextId++);
  entries[id] = { id, kind, name: displayName, ...payload };
  addAlias(aliases, displayName, id);
  for (const alias of extraAliases) addAlias(aliases, alias, id);
  return id;
}

const provincePath = join(raw, "provinces", "ne_10m_admin_1_states_provinces.geojson");
if (await exists(provincePath)) {
  console.log("index provinces");
  const provinces = JSON.parse(await readFile(provincePath, "utf8"));
  const slim = { type: "FeatureCollection", features: [] };
  for (const feature of provinces.features) {
    const p = feature.properties ?? {};
    const name = String(p.name ?? p.name_en ?? p.NAME ?? "Unknown");
    const iso3 = String(p.adm0_a3 ?? p.ADM0_A3 ?? "").toUpperCase();
    const iso3166 = String(p.iso_3166_2 ?? p.ISO_3166_2 ?? "");
    const id = record("province", name, [p.name_en, p.name_alt, p.gns_name, p.abbrev, iso3166].filter(Boolean), {
      file: "provinces.geojson",
      iso3,
    });
    slim.features.push({
      type: "Feature",
      properties: { id, name, iso3, kind: "province" },
      geometry: feature.geometry,
    });
  }
  await writeFile(join(ready, "provinces.geojson"), JSON.stringify(slim));
  console.log(`  ${slim.features.length} provinces`);
} else {
  console.log("skip provinces (raw file missing)");
}

const districtPath = join(raw, "districts", "geoBoundariesCGAZ_ADM2.geojson");
if (await exists(districtPath)) {
  console.log("index districts (streaming, this can take a few minutes)");
  const streams = new Map();
  const appendDistrict = (iso3, feature) => {
    const key = iso3 || "XXX";
    let stream = streams.get(key);
    if (!stream) {
      stream = createWriteStream(join(ready, "districts", `${key}.json`));
      stream.write('{"type":"FeatureCollection","features":[');
      streams.set(key, { stream, first: true });
    }
    const slot = streams.get(key);
    if (!slot.first) slot.stream.write(",");
    slot.first = false;
    slot.stream.write(JSON.stringify(feature));
  };

  const pipeline = chain([
    createReadStream(districtPath),
    parser(),
    pick.asStream({ filter: "features" }),
    streamArray.asStream(),
  ]);

  let count = 0;
  for await (const { value: feature } of pipeline) {
    const p = feature.properties ?? {};
    const name = String(p.shapeName ?? p.shapeISO ?? "Unknown");
    const iso3 = String(p.shapeGroup ?? "").toUpperCase();
    const file = `districts/${iso3 || "XXX"}.json`;
    const id = record("district", name, [p.shapeISO, p.shapeID].filter(Boolean), { file, iso3 });
    appendDistrict(iso3, {
      type: "Feature",
      properties: { id, name, iso3, kind: "district" },
      geometry: feature.geometry,
    });
    count += 1;
    if (count % 5000 === 0) console.log(`  ... ${count} districts`);
  }

  await Promise.all([...streams.values()].map(({ stream }) => new Promise((resolve, reject) => {
    stream.write("]}");
    stream.end();
    stream.on("finish", resolve);
    stream.on("error", reject);
  })));
  console.log(`  ${count} districts in ${streams.size} country files`);
} else {
  console.log("skip districts (raw file missing)");
}

const cityZip = join(raw, "cities", "cities15000.zip");
const cityDir = join(raw, "cities", "unzipped");
if (await exists(cityZip)) {
  console.log("index cities");
  await unzip(cityZip, cityDir);
  const text = await readFile(join(cityDir, "cities15000.txt"), "utf8");
  const cities = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const cols = line.split("\t");
    const name = cols[1];
    const ascii = cols[2];
    const alts = cols[3] ? cols[3].split(",") : [];
    const lat = Number(cols[4]);
    const lng = Number(cols[5]);
    const cc = cols[8] ?? "";
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const id = record("city", name, [ascii, ...alts.slice(0, 8)].filter(Boolean), {
      lng,
      lat,
      cc,
    });
    cities.push({ id, name, lng, lat, cc });
  }
  await writeFile(join(ready, "cities.json"), JSON.stringify(cities));
  console.log(`  ${cities.length} cities`);
} else {
  console.log("skip cities (raw file missing)");
}

const gadmZip = join(raw, "gadm", "gadm_410-gpkg.zip");
if (await exists(gadmZip)) {
  const gadmDir = join(raw, "gadm", "unzipped");
  if (!(await exists(join(gadmDir, "gadm_410.gpkg"))) && !(await exists(join(gadmDir, "gadm_410.gpkg".toLowerCase())))) {
    console.log("unzip GADM archive (kept in data/raw for later, not loaded by the app)");
    await unzip(gadmZip, gadmDir);
  }
}

const aliasObject = {};
for (const [key, ids] of aliases) aliasObject[key] = ids;

await writeFile(join(ready, "index.json"), JSON.stringify({
  generatedAt: new Date().toISOString(),
  counts: {
    province: Object.values(entries).filter((e) => e.kind === "province").length,
    district: Object.values(entries).filter((e) => e.kind === "district").length,
    city: Object.values(entries).filter((e) => e.kind === "city").length,
  },
  aliases: aliasObject,
  entries,
}));

console.log("ready index written to data/ready/index.json");
