// Datenschicht der App: Firestore (Firebase) statt Google-Apps-Script/Sheet.
//
// Die exportierten Funktionen sind bewusst exakt dieselben wie zur
// Apps-Script-Zeit (getTrips/createPlace/…), damit trips.js, plan.js,
// route.js, inspire.js, categories.js und sections.js unverändert bleiben.
//
// Datenmodell: vier Collections "trips", "places", "categories",
// "sections"; Dokument-ID = das bisherige "id"-Feld des Datensatzes, die
// Felder sind 1:1 die alten Sheet-Spalten (siehe README "Datenmodell").
// Ein Upsert ersetzt das Dokument komplett – wie früher die Sheet-Zeile.
//
// Gegenüber Apps Script fällt das alte Locking-Problem weg (Firestore
// schreibt jedes Dokument atomar, parallele Schreibvorgänge verlieren sich
// nicht mehr). Die sequenziellen Retry-Schleifen in plan.js/sections.js
// schaden nicht und bleiben deshalb vorerst unverändert.
//
// park4night läuft weiterhin über den Apps-Script-Proxy (Firebase selbst
// kann ohne Cloud Functions/Blaze-Tarif keine fremden Server abfragen).

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import { getDb, getCurrentUser } from "./firebase.js";
import { getScriptUrl } from "./settings.js";
import { docId } from "./migrate-ops.js";

export const COLLECTIONS = {
  trip: "trips",
  place: "places",
  category: "categories",
  section: "sections",
};

let cache = null;
let lastLoadWasOffline = false;

export function wasLastLoadOffline() {
  return lastLoadWasOffline;
}

async function readCollection(name) {
  const snap = await getDocs(collection(getDb(), name));
  return {
    fromCache: snap.metadata.fromCache,
    items: snap.docs.map((d) => ({ ...d.data(), id: d.data().id ?? decodeURIComponent(d.id) })),
  };
}

async function fetchAll() {
  if (!getCurrentUser()) throw new Error("Nicht angemeldet.");
  // getDocs() liefert bei fehlendem Netz automatisch den zuletzt
  // synchronisierten Stand aus dem lokalen Firestore-Cache (fromCache).
  const [trips, places, categories, sections] = await Promise.all(
    Object.values(COLLECTIONS).map(readCollection)
  );
  lastLoadWasOffline = [trips, places, categories, sections].some((r) => r.fromCache);
  cache = {
    trips: trips.items,
    places: places.items,
    categories: categories.items,
    sections: sections.items,
  };
  return cache;
}

// Offline löst ein Firestore-Schreibvorgang sein Promise erst aus, wenn der
// Server ihn bestätigt hat – das kann Stunden dauern. Die App soll dann aber
// (wie bisher mit dem optimistischen State) sofort weiterlaufen: der Write
// liegt bereits im lokalen Cache und wird automatisch nachgeschickt.
// Online wird dagegen gewartet, damit echte Fehler (z. B. fehlende
// Berechtigung) beim Aufrufer ankommen.
function settle(writePromise) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    writePromise.catch((err) => console.error("Offline-Schreibvorgang fehlgeschlagen:", err));
    return Promise.resolve();
  }
  return writePromise;
}

function upsert(entity, record) {
  if (!record || record.id === undefined || record.id === null || record.id === "") {
    return Promise.reject(new Error(`${entity} ohne id kann nicht gespeichert werden.`));
  }
  const id = String(record.id);
  const ref = doc(getDb(), COLLECTIONS[entity], docId(id));
  return settle(setDoc(ref, { ...record, id }));
}

function remove(entity, id) {
  const ref = doc(getDb(), COLLECTIONS[entity], docId(id));
  return settle(deleteDoc(ref));
}

// Für das einmalige Import-Angebot (js/migrate-sheet.js): nur "leer", wenn
// der Stand frisch vom Server kommt – ein leerer Offline-Cache zählt nicht.
export async function isDatabaseEmpty() {
  const data = await fetchAll();
  if (lastLoadWasOffline) return false;
  return Object.values(data).every((list) => list.length === 0);
}

export async function getTrips() {
  const data = await fetchAll();
  return data.trips;
}

export async function getPlaces(tripId) {
  const data = cache || (await fetchAll());
  return tripId ? data.places.filter((p) => p.tripId === tripId) : data.places;
}

// Früher null = "Apps-Script-Bereitstellung kennt Kategorien noch nicht";
// mit Firestore gibt es die Collection immer -> stets ein Array.
export async function getCategoriesData() {
  const data = cache || (await fetchAll());
  return data.categories;
}

export async function getSectionsData() {
  const data = cache || (await fetchAll());
  return data.sections;
}

export const createTrip = (trip) => upsert("trip", trip);
export const updateTrip = (trip) => upsert("trip", trip);
export const deleteTrip = (id) => remove("trip", id);

export const createPlace = (place) => upsert("place", place);
export const updatePlace = (place) => upsert("place", place);
export const deletePlace = (id) => remove("place", id);

export const createCategory = (category) => upsert("category", category);
export const updateCategory = (category) => upsert("category", category);
export const deleteCategory = (id) => remove("category", id);

export const createSection = (section) => upsert("section", section);
export const updateSection = (section) => upsert("section", section);
export const deleteSection = (id) => remove("section", id);

// park4night-Proxy (siehe apps-script/Code.gs) – unverändert über Apps Script.
export async function searchPark4night(lat, lng) {
  const url = `${getScriptUrl()}?action=park4nightSearch&lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`park4night-Proxy-Fehler ${res.status}`);
  const data = await res.json();
  return Array.isArray(data.results) ? data.results : [];
}

export async function getPark4nightReviews(lieuId) {
  const url = `${getScriptUrl()}?action=park4nightReviews&lieuId=${encodeURIComponent(lieuId)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`park4night-Proxy-Fehler ${res.status}`);
  const data = await res.json();
  return Array.isArray(data.reviews) ? data.reviews : [];
}
