// "Was ist neu"-Banner: Text wird manuell bei jedem nennenswerten Release
// aktualisiert (wie die README-Abschnitte). Banner erscheint wieder, sobald
// sich die id ändert, auch wenn ein früherer Stand schon weggeklickt wurde.

const STORAGE_DISMISSED = "campingAppChangelogDismissed";

export const LATEST_CHANGE = {
  id: "2026-12-13-milestone-25",
  text: "Neu: Komplett überarbeitetes, dunkles Design. Helles Schema weiter unter Admin → Farbschema („Mono“).",
};

export function isChangelogDismissed() {
  return localStorage.getItem(STORAGE_DISMISSED) === LATEST_CHANGE.id;
}

export function dismissChangelog() {
  localStorage.setItem(STORAGE_DISMISSED, LATEST_CHANGE.id);
}
