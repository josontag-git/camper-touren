// Klickbares App-Tutorial (Milestone 26): führt Schritt für Schritt durch
// alle Bereiche, dunkelt den Rest ab und hebt den jeweiligen Bereich mit
// einem "Spotlight" hervor. Startet einmal automatisch nach dem ersten
// Login (startTutorialIfNew) und jederzeit über Admin → ganz unten
// "How to use this app" (initTutorialButton).
//
// Bewusst eigenständig: wechselt Ansichten nur, indem es den passenden
// Navigations-Button klickt, liest keine Daten und schreibt nur den
// "gesehen"-Merker in localStorage.

import { TUTORIAL_STORAGE_KEY, findStep, spotlightRect, cardPlacement, progressLabel } from "./tutorial-logic.js";

// view: welche Ansicht vorher geöffnet wird. target: CSS-Selektoren, der
// erste sichtbare gewinnt (Fallback, wenn z. B. die Karte noch leer ist).
// optional: Schritt fällt weg, wenn kein Ziel sichtbar ist.
const STEPS = [
  {
    title: "Willkommen bei Let’s Camp",
    text: "In einer kurzen Tour zeigen wir dir alle Bereiche der App. Tippe auf „Weiter“ – du kannst die Tour jederzeit überspringen und später unter Admin → „How to use this app“ wieder starten.",
  },
  {
    view: "inspire-view",
    target: [".app-header-text"],
    title: "Dein aktueller Urlaub",
    text: "Oben siehst du, welcher Urlaub gerade geöffnet ist, dazu den Reisezeitraum. Alles in Plan und Route bezieht sich auf diesen Urlaub.",
  },
  {
    view: "inspire-view",
    target: [".header-trip-actions"],
    title: "Urlaube wechseln & anlegen",
    text: "✎ bearbeitet Name und Datum, der Pfeil wechselt zwischen deinen Urlauben, ＋ legt einen neuen Urlaub an.",
  },
  {
    view: "inspire-view",
    target: [".bottom-nav"],
    title: "Die Navigation",
    text: "Unten wechselst du zwischen den vier Bereichen: Inspire, Plan, Route und Admin. Wir schauen sie uns der Reihe nach an.",
  },
  {
    view: "inspire-view",
    target: [".inspire-search"],
    title: "Inspire – frag nach Ideen",
    text: "Beschreib, was ihr sucht („Stellplatz am See“, „Was tun bei Regen?“). Die KI schlägt passende Orte vor, die du mit einem Tipp in deinen Plan übernimmst.",
  },
  {
    view: "plan-view",
    target: ["#add-place-btn"],
    title: "Plan – Orte sammeln",
    text: "Hier fügst du Orte hinzu: per Google-Suche oder park4night-Karte. Jeder Ort bekommt Kategorie, Datum und optional einen Abschnitt.",
  },
  {
    view: "plan-view",
    target: ["#plan-view-mode-switch"],
    title: "Plan sortieren",
    text: "Wähle, wie deine Orte gruppiert werden: nach Kategorie, Datum, Entfernung oder Abschnitt. Darunter kannst du nach Kategorien filtern.",
  },
  {
    view: "plan-view",
    target: ["#places-list > li", "#plan-empty", "#places-list"],
    title: "Deine Orte",
    text: "Tippe auf einen Ort für Details, Fotos und Navigation. In der Datum-Ansicht kannst du Orte per Ziehen auf einen anderen Tag verschieben.",
  },
  {
    view: "route-view",
    target: ["#route-map", "#route-view-mode-switch"],
    title: "Route – alles auf der Karte",
    text: "Die Route zeigt deine Orte in Reihenfolge auf der Karte. Über die Pillen wechselst du zwischen Reihenfolge, Datum und Abschnitt.",
  },
  {
    view: "route-view",
    target: ["#open-full-route-btn"],
    optional: true,
    title: "Ab ins Navi",
    text: "Mit einem Tipp öffnest du die gesamte Route in Google Maps – ideal für unterwegs.",
  },
  {
    view: "settings-view",
    target: ['.settings-view[data-collapsible-id="general"] .settings-view-toggle'],
    title: "Admin – Einstellungen",
    text: "Unter „Allgemein“ hinterlegst du den Gemini-Key für Inspire, wählst Farbschema und Header-Bild und kannst bei Problemen den Cache leeren.",
  },
  {
    view: "settings-view",
    target: ["#settings-members-card"],
    optional: true,
    title: "Nutzer & Freigaben",
    text: "Wer sich neu mit Google anmeldet, erscheint hier als Anfrage. Du gibst Zugänge frei oder entziehst sie wieder.",
  },
  {
    view: "settings-view",
    target: ['.settings-view[data-collapsible-id="trips"] .settings-view-toggle', '.settings-view[data-collapsible-id="categories"] .settings-view-toggle'],
    title: "Urlaube & Kategorien verwalten",
    text: "Urlaube löschen, Kategorien umbenennen, einfärben oder neu anlegen – und darunter die park4night-Filter.",
  },
  {
    view: "settings-view",
    target: ["#tutorial-start-btn"],
    title: "Tour wiederholen",
    text: "Ganz unten im Admin-Bereich findest du diese Tour jederzeit wieder. Viel Spaß beim Planen!",
  },
];

let active = null;

function isVisible(el) {
  if (!el) return false;
  // Elemente in ausgeblendeten Ansichten (display: none) haben Größe 0.
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function switchToView(viewId) {
  if (!viewId) return;
  const btn = document.querySelector(`.nav-item[data-view="${viewId}"]`);
  if (btn && !btn.classList.contains("is-active")) btn.click();
}

function currentViewId() {
  return document.querySelector(".nav-item.is-active")?.dataset.view;
}

function findTarget(step) {
  if (!step.target) return null;
  for (const sel of step.target) {
    const el = document.querySelector(sel);
    if (isVisible(el)) return el;
  }
  return null;
}

// Für die Prüfung muss die Ansicht des Schritts sichtbar sein (sonst haben
// alle Elemente Größe 0) -- daher kurz umschalten und wieder zurück.
function isAvailable(step) {
  if (!step.optional) return true;
  const before = currentViewId();
  switchToView(step.view);
  const ok = !!findTarget(step);
  switchToView(before);
  return ok;
}

function buildUI() {
  const root = document.createElement("div");
  root.className = "tutorial";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "tutorial-title");
  root.innerHTML = `
    <div class="tutorial-blocker"></div>
    <div class="tutorial-spotlight"></div>
    <div class="tutorial-card">
      <p class="tutorial-progress"></p>
      <h2 id="tutorial-title" class="tutorial-title"></h2>
      <p class="tutorial-text"></p>
      <div class="tutorial-actions">
        <button type="button" class="tutorial-skip">Überspringen</button>
        <span class="tutorial-actions-right">
          <button type="button" class="btn btn-ghost-dark tutorial-prev">Zurück</button>
          <button type="button" class="btn btn-primary tutorial-next">Weiter</button>
        </span>
      </div>
    </div>`;
  document.body.appendChild(root);
  return root;
}

function position() {
  if (!active) return;
  const { root, index } = active;
  const step = STEPS[index];
  const spot = root.querySelector(".tutorial-spotlight");
  const card = root.querySelector(".tutorial-card");
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const el = findTarget(step);

  let placement = "center";
  if (el) {
    const s = spotlightRect(el.getBoundingClientRect(), vw, vh);
    Object.assign(spot.style, { left: `${s.left}px`, top: `${s.top}px`, width: `${s.width}px`, height: `${s.height}px` });
    spot.classList.remove("is-empty");
    placement = cardPlacement(s, vh);
    card.style.top = placement === "below" ? `${Math.min(s.top + s.height + 14, vh - card.offsetHeight - 12)}px` : "";
    card.style.bottom = placement === "above" ? `${Math.min(vh - s.top + 14, vh - card.offsetHeight - 12)}px` : "";
  } else {
    // Kein Ziel: Spotlight auf einen Punkt in der Mitte zusammenziehen,
    // der Schatten dunkelt dann den ganzen Bildschirm ab.
    Object.assign(spot.style, { left: `${vw / 2}px`, top: `${vh / 2}px`, width: "0px", height: "0px" });
    spot.classList.add("is-empty");
    card.style.top = "";
    card.style.bottom = "";
  }
  card.dataset.placement = placement;
}

function render() {
  const { root, index, order } = active;
  const step = STEPS[index];
  switchToView(step.view);

  const el = findTarget(step);
  if (el) {
    // Ziel mittig in den sichtbaren Bereich holen (sticky Header und
    // schwebende Navigation verdecken sonst den Rand).
    el.scrollIntoView({ block: "center", behavior: "instant" });
  } else if (step.view) {
    window.scrollTo(0, 0);
  }

  const pos = order.indexOf(index);
  root.querySelector(".tutorial-progress").textContent = progressLabel(pos, order.length);
  root.querySelector(".tutorial-title").textContent = step.title;
  root.querySelector(".tutorial-text").textContent = step.text;
  root.querySelector(".tutorial-prev").hidden = pos === 0;
  const isLast = pos === order.length - 1;
  root.querySelector(".tutorial-next").textContent = isLast ? "Fertig" : "Weiter";
  root.querySelector(".tutorial-skip").hidden = isLast;

  // Zwei Frames warten, bis Scroll und Ansichtswechsel gelayoutet sind.
  requestAnimationFrame(() => requestAnimationFrame(position));
  root.querySelector(".tutorial-next").focus({ preventScroll: true });
}

function go(dir) {
  const next = findStep(STEPS, active.index, dir, isAvailable);
  if (next === -1) {
    if (dir > 0) endTutorial();
    return;
  }
  active.index = next;
  render();
}

function onKey(e) {
  if (e.key === "Escape") endTutorial();
  else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); go(1); }
  else if (e.key === "ArrowLeft") go(-1);
}

export function startTutorial() {
  if (active) return;
  const root = buildUI();
  active = { root, index: 0, order: [] };
  // Reihenfolge der tatsächlich gezeigten Schritte vorab bestimmen, damit
  // die Fortschrittsanzeige ("3 / 12") nicht springt.
  active.order = STEPS.map((_, i) => i).filter((i) => isAvailable(STEPS[i]));

  root.querySelector(".tutorial-next").addEventListener("click", () => go(1));
  root.querySelector(".tutorial-prev").addEventListener("click", () => go(-1));
  root.querySelector(".tutorial-skip").addEventListener("click", endTutorial);
  // Tipp auf den abgedunkelten Bereich: nichts tun (nichts versehentlich
  // auslösen), aber auch nicht schließen.
  root.querySelector(".tutorial-blocker").addEventListener("click", (e) => e.stopPropagation());
  window.addEventListener("resize", position);
  window.addEventListener("scroll", position, { passive: true });
  document.addEventListener("keydown", onKey);
  document.documentElement.classList.add("tutorial-open");

  requestAnimationFrame(() => root.classList.add("is-visible"));
  render();
}

export function endTutorial() {
  if (!active) return;
  const { root } = active;
  active = null;
  localStorage.setItem(TUTORIAL_STORAGE_KEY, "1");
  window.removeEventListener("resize", position);
  window.removeEventListener("scroll", position);
  document.removeEventListener("keydown", onKey);
  document.documentElement.classList.remove("tutorial-open");
  switchToView("inspire-view");
  window.scrollTo(0, 0);
  root.classList.remove("is-visible");
  setTimeout(() => root.remove(), 250);
}

// Einmal automatisch, nach dem ersten erfolgreichen Login.
export function startTutorialIfNew() {
  if (localStorage.getItem(TUTORIAL_STORAGE_KEY) === "1") return;
  setTimeout(startTutorial, 700);
}

// Button "How to use this app" ganz unten im Admin-Bereich.
export function initTutorialButton() {
  document.getElementById("tutorial-start-btn")?.addEventListener("click", startTutorial);
}
