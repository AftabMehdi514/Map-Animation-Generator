import maplibregl, { type GeoJSONSource } from "maplibre-gl";
import type { Feature, Point } from "geojson";
import type { PlaceRecord } from "../data/resolvePlace";
import { cameraBounds, labelPoint } from "../data/geometry";
import { CITY_SOURCE, COUNTRY_SOURCE } from "./createMap";

const KIND_LABEL: Record<PlaceRecord["kind"], string> = {
  country: "",
  province: "PROVINCE",
  district: "DISTRICT",
  city: "CITY",
};

function emptyCollection() {
  return { type: "FeatureCollection" as const, features: [] };
}

function isPoint(feature: Feature): feature is Feature<Point> {
  return feature.geometry?.type === "Point";
}

export function highlightPlace(
  map: maplibregl.Map,
  marker: maplibregl.Marker | null,
  place: PlaceRecord | null,
): maplibregl.Marker | null {
  const area = map.getSource(COUNTRY_SOURCE) as GeoJSONSource | undefined;
  const city = map.getSource(CITY_SOURCE) as GeoJSONSource | undefined;

  if (marker) {
    marker.remove();
    marker = null;
  }

  if (!place) {
    area?.setData(emptyCollection());
    city?.setData(emptyCollection());
    return null;
  }

  const pointFeature = isPoint(place.feature) ? place.feature : null;
  area?.setData(pointFeature ? emptyCollection() : place.feature);
  city?.setData(pointFeature ?? emptyCollection());

  const lngLat = pointFeature
    ? (pointFeature.geometry.coordinates as [number, number])
    : labelPoint(place.feature);

  const el = document.createElement("div");
  el.className = "country-callout";
  const title = document.createElement("div");
  title.textContent = place.displayName.toUpperCase();
  el.append(title);
  const kind = KIND_LABEL[place.kind];
  if (kind) {
    const sub = document.createElement("div");
    sub.className = "country-callout-kind";
    sub.textContent = kind;
    el.append(sub);
  }

  marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
    .setLngLat(lngLat)
    .addTo(map);

  if (pointFeature) {
    map.easeTo({
      center: lngLat,
      zoom: 6.2,
      duration: 1100,
    });
  } else {
    map.fitBounds(cameraBounds(place.feature), {
      padding: { top: 96, bottom: 56, left: 48, right: 48 },
      maxZoom: 6.5,
      duration: 1100,
    });
  }

  return marker;
}
