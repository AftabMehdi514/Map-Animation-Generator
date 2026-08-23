import type { Feature, FeatureCollection } from "geojson";

export type CountryRecord = {
  iso3: string;
  displayName: string;
  feature: Feature;
};

const NAME_FIELDS = [
  "NAME",
  "NAME_EN",
  "NAME_LONG",
  "ADMIN",
  "GEOUNIT",
  "BRK_NAME",
  "FORMAL_EN",
  "NAME_SORT",
  "NAME_ALT",
  "NAME_CIAWF",
  "ABBREV",
  "POSTAL",
  "ISO_A2",
  "ISO_A2_EH",
  "ISO_A3",
  "ISO_A3_EH",
  "ADM0_A3",
] as const;

export function normalizeName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function isValidCode(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z]{3}$/.test(value);
}

function countryCode(props: Record<string, unknown>): string | null {
  if (isValidCode(props.ISO_A3)) return props.ISO_A3.toUpperCase();
  if (isValidCode(props.ISO_A3_EH)) return props.ISO_A3_EH.toUpperCase();
  if (isValidCode(props.ADM0_A3)) return props.ADM0_A3.toUpperCase();
  return null;
}

function displayName(props: Record<string, unknown>): string {
  const name = props.NAME_EN ?? props.NAME ?? props.ADMIN ?? props.NAME_LONG;
  return typeof name === "string" && name.trim() ? name.trim() : "Unknown";
}

function addAlias(index: Map<string, string>, alias: string, iso3: string): void {
  const key = normalizeName(alias);
  if (key.length < 2) return;
  if (!index.has(key)) index.set(key, iso3);
}

export async function loadCountryIndex(): Promise<{
  resolve: (query: string) => CountryRecord | null;
}> {
  const [geoRes, aliasRes] = await Promise.all([
    fetch("/data/countries.geojson"),
    fetch("/data/country-aliases.json"),
  ]);
  if (!geoRes.ok) throw new Error("Could not load country boundaries");
  if (!aliasRes.ok) throw new Error("Could not load country aliases");

  const collection = (await geoRes.json()) as FeatureCollection;
  const extras = (await aliasRes.json()) as Record<string, string>;

  const byIso = new Map<string, CountryRecord>();
  const aliases = new Map<string, string>();

  for (const feature of collection.features) {
    const props = (feature.properties ?? {}) as Record<string, unknown>;
    const iso3 = countryCode(props);
    if (!iso3 || byIso.has(iso3)) continue;

    const record: CountryRecord = {
      iso3,
      displayName: displayName(props),
      feature: { ...feature, properties: { ...props, iso3 } },
    };
    byIso.set(iso3, record);
    addAlias(aliases, iso3, iso3);

    for (const field of NAME_FIELDS) {
      const value = props[field];
      if (typeof value === "string") addAlias(aliases, value, iso3);
    }
  }

  for (const [alias, iso3] of Object.entries(extras)) {
    const record = byIso.get(iso3.toUpperCase());
    if (record) addAlias(aliases, alias, record.iso3);
  }

  return {
    resolve(query: string): CountryRecord | null {
      const key = normalizeName(query);
      if (!key) return null;
      const iso3 = aliases.get(key);
      if (iso3) return byIso.get(iso3) ?? null;

      // Gentle fallback: unique prefix / contains match on alias keys.
      const prefix = [...aliases.entries()].filter(([name]) => {
        if (name.length < 4 || key.length < 4) return false;
        return name.startsWith(key) || key.startsWith(name);
      });
      const uniquePrefix = new Set(prefix.map(([, code]) => code));
      if (uniquePrefix.size === 1) {
        const only = uniquePrefix.values().next().value;
        return only ? byIso.get(only) ?? null : null;
      }
      return null;
    },
  };
}
