// Lokal gespeicherte Einstellungen (localStorage) – nichts davon wird committed.

const STORAGE_GEMINI_KEY = "campingAppGeminiKey";
const STORAGE_PARK4NIGHT_AMENITIES = "campingAppPark4nightAmenities";
const STORAGE_PARK4NIGHT_TYPES = "campingAppPark4nightTypes";

// Default für die Plan-Kartensuche: Campingplatz + Auf dem Bauernhof/Winzer
// (park4night-Codes "C"/"F", siehe js/park4night.js ADMIN_PLACE_TYPE_OPTIONS).
const DEFAULT_PARK4NIGHT_TYPES = ["C", "F"];

export function getGeminiKey() {
  return localStorage.getItem(STORAGE_GEMINI_KEY) || "";
}

export function setGeminiKey(key) {
  const trimmed = key.trim();
  if (trimmed) localStorage.setItem(STORAGE_GEMINI_KEY, trimmed);
  else localStorage.removeItem(STORAGE_GEMINI_KEY);
}

// Pflicht-Ausstattungsmerkmale für park4night-Suchen (Plan + Inspire, siehe
// js/park4night.js). Leere Liste = kein Filter, alle Treffer sichtbar.
export function getPark4nightRequiredAmenities() {
  try {
    const raw = localStorage.getItem(STORAGE_PARK4NIGHT_AMENITIES);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setPark4nightRequiredAmenities(keys) {
  localStorage.setItem(STORAGE_PARK4NIGHT_AMENITIES, JSON.stringify(keys));
}

// Ortstypen für die park4night-Kartensuche in Plan (js/plan.js
// runPark4nightSearch()). Default: Campingplatz + Auf dem Bauernhof/Winzer.
export function getPark4nightPlaceTypes() {
  try {
    const raw = localStorage.getItem(STORAGE_PARK4NIGHT_TYPES);
    if (!raw) return [...DEFAULT_PARK4NIGHT_TYPES];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_PARK4NIGHT_TYPES];
  } catch {
    return [...DEFAULT_PARK4NIGHT_TYPES];
  }
}

export function setPark4nightPlaceTypes(codes) {
  localStorage.setItem(STORAGE_PARK4NIGHT_TYPES, JSON.stringify(codes));
}
