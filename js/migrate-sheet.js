// Einmalige Übernahme der bestehenden Daten aus dem Google Sheet nach
// Firestore. Liest den kompletten Bestand über die (weiterhin bestehende)
// Apps-Script-URL per GET und schreibt alle Datensätze in Batches.
//
// Wird von main.js angeboten, wenn Firestore nach dem Anmelden noch
// komplett leer ist. Idempotent: Dokument-ID = alte "id", ein zweiter Lauf
// überschreibt nur dieselben Dokumente erneut, es entstehen keine Duplikate.

import { doc, writeBatch } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import { getDb } from "./firebase.js";
import { COLLECTIONS } from "./api.js";
import { getScriptUrl } from "./settings.js";
import { buildImportOps, chunk } from "./migrate-ops.js";

const BATCH_LIMIT = 400; // Firestore erlaubt max. 500 Operationen pro Batch

export async function fetchSheetData(url = getScriptUrl()) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Apps-Script-Antwort ${res.status}`);
  return res.json();
}

export async function importFromSheet(onProgress = () => {}) {
  const sheet = await fetchSheetData();
  const ops = buildImportOps(sheet, COLLECTIONS);
  const db = getDb();
  let done = 0;
  for (const part of chunk(ops, BATCH_LIMIT)) {
    const batch = writeBatch(db);
    part.forEach(({ collection, id, data }) => batch.set(doc(db, collection, id), data));
    await batch.commit();
    done += part.length;
    onProgress(done, ops.length);
  }
  return ops.length;
}

const STORAGE_IMPORT_DECLINED = "campingAppSheetImportDeclined";

// Nach dem Anmelden: Ist Firestore noch komplett leer (und wir sind online),
// einmalig anbieten, die Daten aus dem Google Sheet zu übernehmen.
export async function maybeOfferSheetImport(setStatus, isEmpty) {
  if (!navigator.onLine || !getScriptUrl()) return false;
  if (localStorage.getItem(STORAGE_IMPORT_DECLINED)) return false;
  if (!(await isEmpty())) return false;

  const ok = window.confirm(
    "Die Firebase-Datenbank ist noch leer.\n\nAlle Urlaube, Orte, Kategorien und Abschnitte jetzt aus dem bisherigen Google Sheet übernehmen?"
  );
  if (!ok) {
    localStorage.setItem(STORAGE_IMPORT_DECLINED, "1");
    return false;
  }
  setStatus("Übernehme Daten aus dem Google Sheet …");
  const count = await importFromSheet((done, total) =>
    setStatus(`Übernehme Daten aus dem Google Sheet … ${done}/${total}`)
  );
  setStatus(`${count} Datensätze aus dem Google Sheet übernommen.`);
  return true;
}
