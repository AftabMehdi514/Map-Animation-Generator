import { readFile } from "node:fs/promises";

const NAME_FIELDS = [
  "NAME", "NAME_EN", "NAME_LONG", "ADMIN", "GEOUNIT", "BRK_NAME",
  "FORMAL_EN", "NAME_SORT", "NAME_ALT", "NAME_CIAWF", "ABBREV",
  "POSTAL", "ISO_A2", "ISO_A2_EH", "ISO_A3", "ISO_A3_EH", "ADM0_A3",
];

function normalizeName(value) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function isValidCode(value) {
  return typeof value === "string" && /^[A-Za-z]{3}$/.test(value);
}

function countryCode(props) {
  if (isValidCode(props.ISO_A3)) return props.ISO_A3.toUpperCase();
  if (isValidCode(props.ISO_A3_EH)) return props.ISO_A3_EH.toUpperCase();
  if (isValidCode(props.ADM0_A3)) return props.ADM0_A3.toUpperCase();
  return null;
}

const collection = JSON.parse(await readFile(new URL("../public/data/countries.geojson", import.meta.url), "utf8"));
const extras = JSON.parse(await readFile(new URL("../public/data/country-aliases.json", import.meta.url), "utf8"));
const byIso = new Map();
const aliases = new Map();

for (const feature of collection.features) {
  const props = feature.properties ?? {};
  const iso3 = countryCode(props);
  if (!iso3 || byIso.has(iso3)) continue;
  byIso.set(iso3, props.NAME_EN ?? props.NAME);
  for (const field of NAME_FIELDS) {
    if (typeof props[field] === "string") {
      const key = normalizeName(props[field]);
      if (key.length >= 2 && !aliases.has(key)) aliases.set(key, iso3);
    }
  }
  if (!aliases.has(normalizeName(iso3))) aliases.set(normalizeName(iso3), iso3);
}

for (const [alias, iso3] of Object.entries(extras)) {
  if (byIso.has(iso3.toUpperCase())) {
    const key = normalizeName(alias);
    if (!aliases.has(key)) aliases.set(key, iso3.toUpperCase());
  }
}

const cases = [
  ["India", "IND"],
  ["usa", "USA"],
  ["United States", "USA"],
  ["UK", "GBR"],
  ["Singapore", "SGP"],
  ["zzzz-not-a-country", null],
  ["", null],
];

for (const [query, expected] of cases) {
  const key = normalizeName(query);
  const iso3 = key ? aliases.get(key) ?? null : null;
  const ok = iso3 === expected;
  console.log(`${ok ? "PASS" : "FAIL"} "${query}" -> ${iso3} (expected ${expected})`);
  if (!ok) process.exitCode = 1;
}
