import type { Marker } from "maplibre-gl";
import { loadPlaceIndex, type PlaceRecord } from "./data/resolvePlace";
import { createMap } from "./map/createMap";
import { highlightPlace } from "./map/highlightCountry";
import "./style.css";

const mapRoot = required("#map", HTMLDivElement);
const form = required("#search-form", HTMLFormElement);
const input = required("#country-input", HTMLInputElement);
const submit = required("#ok-button", HTMLButtonElement);
const errorEl = required("#error", HTMLParagraphElement);

function required<T extends Element>(
  selector: string,
  ctor: new () => T,
): T {
  const node = document.querySelector(selector);
  if (!(node instanceof ctor)) throw new Error(`Missing ${selector}`);
  return node;
}

const map = createMap(mapRoot);
let marker: Marker | null = null;
let resolvePlace: ((query: string) => Promise<PlaceRecord | null>) | null = null;

function showError(message: string | null): void {
  if (!message) {
    errorEl.hidden = true;
    errorEl.textContent = "";
    return;
  }
  errorEl.hidden = false;
  errorEl.textContent = message;
}

submit.disabled = true;

const ready = Promise.all([
  map.once("load"),
  loadPlaceIndex(),
]).then(([, index]) => {
  resolvePlace = index.resolve;
  submit.disabled = false;
  input.focus();
}).catch((err: unknown) => {
  showError(err instanceof Error ? err.message : "Failed to start map");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await ready;
  if (!resolvePlace) return;

  const query = input.value.trim();
  if (!query) {
    showError("Enter a country, province, district, or city");
    return;
  }

  submit.disabled = true;
  try {
    const place = await resolvePlace(query);
    if (!place) {
      showError("Place not found");
      return;
    }
    showError(null);
    marker = highlightPlace(map, marker, place);
  } finally {
    submit.disabled = false;
  }
});
