import maplibregl, { type GeoJSONSource } from "maplibre-gl";
import type { CountryRecord } from "../data/resolveCountry";
import { cameraBounds, labelPoint } from "../data/geometry";
import { COUNTRY_SOURCE } from "./createMap";

export function highlightCountry(
  map: maplibregl.Map,
  marker: maplibregl.Marker | null,
  country: CountryRecord | null,
): maplibregl.Marker | null {
  const source = map.getSource(COUNTRY_SOURCE) as GeoJSONSource | undefined;
  if (source) {
    source.setData(
      country
        ? country.feature
        : { type: "FeatureCollection", features: [] },
    );
  }

  if (marker) {
    marker.remove();
    marker = null;
  }

  if (!country) return null;

  const point = labelPoint(country.feature);
  const el = document.createElement("div");
  el.className = "country-callout";
  el.textContent = country.displayName.toUpperCase();

  marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
    .setLngLat(point)
    .addTo(map);

  map.fitBounds(cameraBounds(country.feature), {
    padding: { top: 96, bottom: 56, left: 48, right: 48 },
    maxZoom: 6.5,
    duration: 1100,
  });

  return marker;
}
