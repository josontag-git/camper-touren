// Firestore-Dokument-IDs dürfen kein "/" enthalten und nicht "." / ".."
// sein. Kategorie-IDs sind aber frei eingegebene Namen (z. B.
// "Essen/Trinken") -> für den Dokumentpfad kodieren. Das Feld "id" im
// Dokument behält immer den Originalwert; gelesen wird nur dieses Feld.
// (Ohne Firebase-Import, damit in Node testbar: tests/doc-id.test.mjs.)
export function docId(id) {
  return encodeURIComponent(String(id)).replace(/\./g, "%2E");
}
