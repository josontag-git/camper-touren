// Reine Hilfsfunktionen für die Sheet→Firestore-Übernahme (ohne Firebase-
// Import, damit sie sich in Node isoliert testen lassen, siehe
// tests/migrate-ops.test.mjs).

// Firestore-Dokument-IDs dürfen kein "/" enthalten und nicht "." / ".."
// sein. Kategorie-IDs sind aber frei eingegebene Namen (z. B.
// "Essen/Trinken") -> für den Dokumentpfad kodieren. Das Feld "id" im
// Dokument behält immer den Originalwert; gelesen wird nur dieses Feld.
export function docId(id) {
  return encodeURIComponent(String(id)).replace(/\./g, "%2E");
}

const ENTITY_KEYS = { trip: "trips", place: "places", category: "categories", section: "sections" };

// Sheet-Zeilen -> [{ collection, id, data }]. Zeilen ohne id werden
// übersprungen; leere Zellen ("") bleiben wie bisher als "" erhalten, damit
// sich die App exakt so verhält wie mit dem Sheet.
export function buildImportOps(sheet, collections) {
  const ops = [];
  for (const [entity, key] of Object.entries(ENTITY_KEYS)) {
    const rows = Array.isArray(sheet?.[key]) ? sheet[key] : [];
    const seen = new Set();
    for (const row of rows) {
      if (!row || row.id === undefined || row.id === null || String(row.id).trim() === "") continue;
      const id = String(row.id).trim();
      if (seen.has(id)) continue; // doppelte Zeilen im Sheet: erste gewinnt
      seen.add(id);
      ops.push({ collection: collections[entity], id: docId(id), data: { ...row, id } });
    }
  }
  return ops;
}

export function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
