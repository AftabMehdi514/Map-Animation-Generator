import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

const GIBS_BLUE_MARBLE =
  "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg";

const GIBS_ATTRIBUTION =
  'Imagery from <a href="https://earthdata.nasa.gov/gibs" target="_blank" rel="noreferrer">NASA GIBS / ESDIS</a>';

export const COUNTRY_SOURCE = "selected-country";
export const COUNTRY_FILL = "selected-country-fill";
export const COUNTRY_LINE = "selected-country-line";
export const CITY_SOURCE = "selected-city";
export const CITY_DOT = "selected-city-dot";
export const CITY_HALO = "selected-city-halo";

export function createMap(container: HTMLElement): maplibregl.Map {
  return new maplibregl.Map({
    container,
    style: {
      version: 8,
      sources: {
        satellite: {
          type: "raster",
          tiles: [GIBS_BLUE_MARBLE],
          tileSize: 256,
          maxzoom: 8,
          attribution: GIBS_ATTRIBUTION,
        },
        [COUNTRY_SOURCE]: {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        },
        [CITY_SOURCE]: {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        },
      },
      layers: [
        {
          id: "satellite",
          type: "raster",
          source: "satellite",
          paint: {
            "raster-saturation": -1,
            "raster-brightness-min": 0,
            "raster-brightness-max": 0.52,
            "raster-contrast": 0.18,
          },
        },
        {
          id: COUNTRY_FILL,
          type: "fill",
          source: COUNTRY_SOURCE,
          paint: {
            "fill-color": "#c4a35a",
            "fill-opacity": 0.42,
          },
        },
        {
          id: COUNTRY_LINE,
          type: "line",
          source: COUNTRY_SOURCE,
          paint: {
            "line-color": "#ead7a2",
            "line-width": 1.4,
          },
        },
        {
          id: CITY_HALO,
          type: "circle",
          source: CITY_SOURCE,
          paint: {
            "circle-radius": 11,
            "circle-color": "#ead7a2",
            "circle-opacity": 0.28,
          },
        },
        {
          id: CITY_DOT,
          type: "circle",
          source: CITY_SOURCE,
          paint: {
            "circle-radius": 5,
            "circle-color": "#e4c57a",
            "circle-stroke-width": 1.5,
            "circle-stroke-color": "#f6f3ea",
          },
        },
      ],
    },
    center: [20, 18],
    zoom: 1.4,
    minZoom: 1,
    maxZoom: 8,
    maxPitch: 0,
    attributionControl: { compact: true },
  });
}
