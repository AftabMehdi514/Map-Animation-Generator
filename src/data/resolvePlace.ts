import type { Feature } from "geojson";
import { loadCountryIndex, normalizeName } from "./resolveCountry";

export type PlaceKind = "country" | "province" | "district" | "city";

export type PlaceRecord = {
  kind: PlaceKind;
  displayName: string;
  feature: Feature;
};

type IndexEntry = {
  id: string;
  kind: Exclude<PlaceKind, "country">;
  name: string;
  file?: string;
  iso3?: string;
  lng?: number;
  lat?: number;
  cc?: string;
};

type PlaceIndexFile = {
  aliases: Record<string, string[]>;
  entries: Record<string, IndexEntry>;
};

const KIND_RANK: Record<PlaceKind, number> = {
  country: 0,
  province: 1,
  district: 2,
  city: 3,
};

function cityFeature(entry: IndexEntry): Feature {
  return {
    type: "Feature",
    properties: { id: entry.id, name: entry.name, kind: "city" },
    geometry: { type: "Point", coordinates: [entry.lng ?? 0, entry.lat ?? 0] },
  };
}

export async function loadPlaceIndex(): Promise<{
  resolve: (query: string) => Promise<PlaceRecord | null>;
}> {
  const countries = await loadCountryIndex();
  let catalog: PlaceIndexFile | null = null;
  const indexRes = await fetch("/offline-data/index.json");
  if (indexRes.ok) catalog = (await indexRes.json()) as PlaceIndexFile;

  const featureCache = new Map<string, Feature>();
  const collectionCache = new Map<string, Feature[]>();

  async function featureFromEntry(entry: IndexEntry): Promise<Feature | null> {
    if (entry.kind === "city") return cityFeature(entry);
    if (featureCache.has(entry.id)) return featureCache.get(entry.id) ?? null;
    if (!entry.file) return null;

    let features = collectionCache.get(entry.file);
    if (!features) {
      const res = await fetch(`/offline-data/${entry.file}`);
      if (!res.ok) return null;
      const collection = (await res.json()) as { features: Feature[] };
      features = collection.features;
      collectionCache.set(entry.file, features);
    }
    const match = features.find((feature) => feature.properties?.id === entry.id) ?? null;
    if (match) featureCache.set(entry.id, match);
    return match;
  }

  return {
    async resolve(query: string): Promise<PlaceRecord | null> {
      const country = countries.resolve(query);
      if (country) {
        return {
          kind: "country",
          displayName: country.displayName,
          feature: country.feature,
        };
      }

      if (!catalog) return null;
      const key = normalizeName(query);
      if (!key) return null;
      const ids = catalog.aliases[key];
      if (!ids?.length) return null;

      const ranked = ids
        .map((id) => catalog.entries[id])
        .filter((entry): entry is IndexEntry => Boolean(entry))
        .sort((a, b) => {
          const aExact = normalizeName(a.name) === key ? 0 : 1;
          const bExact = normalizeName(b.name) === key ? 0 : 1;
          if (aExact !== bExact) return aExact - bExact;
          return KIND_RANK[a.kind] - KIND_RANK[b.kind];
        });
      const entry = ranked[0];
      if (!entry) return null;

      const feature = await featureFromEntry(entry);
      if (!feature) return null;
      return { kind: entry.kind, displayName: entry.name, feature };
    },
  };
}
