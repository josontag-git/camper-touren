// Reine Logik für das App-Tutorial (Milestone 26), ohne DOM -- damit sie
// sich mit Node testen lässt (tests/tutorial-logic.test.mjs).

export const TUTORIAL_STORAGE_KEY = "campingAppTutorialDone";

// Nächster/vorheriger Schritt, der angezeigt werden kann. Schritte, deren
// Ziel-Element es gerade nicht gibt (z. B. "Nutzer & Freigaben" für
// Nicht-Admins), werden übersprungen. Gibt -1 zurück, wenn es in der
// Richtung keinen Schritt mehr gibt.
export function findStep(steps, from, dir, isAvailable) {
  for (let i = from + dir; i >= 0 && i < steps.length; i += dir) {
    if (isAvailable(steps[i])) return i;
  }
  return -1;
}

// Position des Spotlight-Rahmens: Ziel-Rechteck plus Innenabstand,
// begrenzt auf den sichtbaren Bereich.
export function spotlightRect(rect, vw, vh, pad = 8) {
  const left = Math.max(4, rect.left - pad);
  const top = Math.max(4, rect.top - pad);
  const right = Math.min(vw - 4, rect.left + rect.width + pad);
  const bottom = Math.min(vh - 4, rect.top + rect.height + pad);
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

// Erklärkarte dahin, wo mehr Platz ist: liegt das Ziel eher oben, kommt die
// Karte nach unten, sonst nach oben. Kein Ziel -> mittig.
export function cardPlacement(rect, vh) {
  if (!rect) return "center";
  const spaceAbove = rect.top;
  const spaceBelow = vh - (rect.top + rect.height);
  return spaceBelow >= spaceAbove ? "below" : "above";
}

export function progressLabel(index, total) {
  return `${index + 1} / ${total}`;
}
