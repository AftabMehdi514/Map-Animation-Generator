import type { Marker } from "maplibre-gl";
import { loadCountryIndex, type CountryRecord } from "./data/resolveCountry";
import { createMap } from "./map/createMap";
import { highlightCountry } from "./map/highlightCountry";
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
let resolveCountry: ((query: string) => CountryRecord | null) | null = null;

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
  loadCountryIndex(),
]).then(([, index]) => {
  resolveCountry = index.resolve;
  submit.disabled = false;
  input.focus();
}).catch((err: unknown) => {
  showError(err instanceof Error ? err.message : "Failed to start map");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await ready;
  if (!resolveCountry) return;

  const query = input.value;
  if (!normalizeEmpty(query)) {
    showError("Enter a country name");
    return;
  }

  const country = resolveCountry(query);
  if (!country) {
    showError("Country not found");
    return;
  }

  showError(null);
  marker = highlightCountry(map, marker, country);
});

function normalizeEmpty(value: string): string {
  return value.trim();
}
