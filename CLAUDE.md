# Let's Camp – Projektkontext für Claude Code

Camper-Van-Urlaubsplaner (PWA). Kein Build-Tool, reines HTML/CSS/JS.
Gehostet auf GitHub Pages. Daten seit Milestone 24 in **Firebase Firestore**
(Anmeldung per Firebase Auth mit Google-Login, Regeln mit E-Mail-Allowlist in `firestore.rules`).
Google Apps Script + Sheet laufen nur noch als park4night-Proxy und als
Quelle für die einmalige Datenübernahme (`js/migrate-sheet.js`).

- Repo: https://github.com/josontag-git/camper-touren (public)
- Live: https://josontag-git.github.io/camper-touren/

**Lies zuerst `README.md`** – dort stehen die vollständige Setup-Anleitung
(Sheet einrichten, App verbinden, Konfiguration, Hosting), das Datenmodell
und die komplette Milestone-Historie (jede Funktions-Änderung ist dort mit
Begründung dokumentiert, unter "## Stand: Milestone N", neueste oben in
diesem Abschnitts-Block). Diese Datei hier ergänzt nur die Arbeitsweise und
Fallstricke, die sich über viele Sessions angesammelt haben.

## Eingespielte Arbeitsweise (bitte beibehalten)

- **Vor jedem `git push` explizit nachfragen**, auch nach mehreren
  vorherigen Freigaben – jede Bestätigung gilt nur für den jeweiligen Push.
- **`service-worker.js`s `CACHE_VERSION` bei jeder deploy-relevanten
  Änderung hochzählen** (`app-shell-vNN`), sonst hängen Nutzer:innen auf
  altem Stand fest (Details siehe README, Abschnitt zu "Cache löschen").
- **`README.md` bei jeder Runde um einen neuen `## Stand: Milestone N`-
  Abschnitt ergänzen**, mit kurzer Begründung (nicht nur "was", auch
  "warum"/"welches Problem").
- **Vor "fertig" tatsächlich verifizieren:**
  - Frontend-Logik: `node --check` auf jeder geänderten `.js`-Datei, plus
    bei nicht-trivialer Logik (Datumsberechnung, Gruppierung, Drag-Ziel-
    Erkennung, Diff-Checks) ein eigenständiges Node-Testskript, das die
    Funktion isoliert durchspielt (siehe Git-Historie für viele Beispiele).
  - Backend-/Sheet-Änderungen: echte `curl`-Requests gegen die produktive
    Apps-Script-URL (siehe unten) – es gibt kein Staging-Sheet.
- **Browser-Preview kann in manchen Sandbox-Umgebungen fehlschlagen**
  (der Preview-Dev-Server zeigt dann auf ein falsches, nicht mit diesem
  Projekt verbundenes Verzeichnis). Das ist umgebungsspezifisch, kein
  Code-Problem – in einer neuen Umgebung normal `preview_start`
  versuchen; falls es fehlschlägt, nicht raten, sondern das Problem
  transparent benennen und stattdessen mit `curl`/Node-Skripten
  verifizieren (siehe nächster Abschnitt).

## Backend: Firebase (seit Milestone 24)

- `js/api.js` ist die einzige Stelle, die Firestore anspricht; die Exporte
  haben dieselben Namen wie zur Apps-Script-Zeit. Firebase-Konfiguration in
  `js/firebase-config.js` (keine Secrets), SDK-Version in allen
  `gstatic.com/firebasejs/<version>/`-Imports gleich halten.
- Zugriff: Admin-Adresse fest in `firestore.rules` (isAdmin) UND in
  `ADMIN_EMAILS` (`js/firebase-config.js`) – beide gleich halten. Alle
  anderen Nutzer über die Collection `members` (pending/approved), verwaltet
  in der App unter Einstellungen → "Nutzer & Freigaben" (`js/members.js`).
  Regeln ändern = in der Firebase-Konsole neu veröffentlichen, nicht nur
  committen.
- Tests ohne echtes Firebase: `node --import ./tests/register.mjs
  tests/api.test.mjs`, `node tests/migrate-ops.test.mjs`,
  `node tests/members-logic.test.mjs`, `node tests/tutorial-logic.test.mjs`.
- Die Locking-Hinweise unten gelten nur noch historisch (Sheet). Firestore
  schreibt jedes Dokument atomar.

## Backend (alt): Google Apps Script + Sheet

- `apps-script/Code.gs` ist die Quelle der Wahrheit für den Server-Code,
  wird aber **nicht automatisch deployed** – nach jeder Änderung muss die
  Person mit Zugriff auf das Sheet den Code manuell in den Apps-Script-
  Editor einfügen und über "Bereitstellen" neu ausrollen.
- **Wichtige Falle (ist schon einmal tagelang zu Verwirrung geführt):**
  "Bereitstellungen verwalten → Bereitstellung bearbeiten → Neue Version"
  aktualisiert die BESTEHENDE Bereitstellung, URL bleibt gleich. "Neue
  Bereitstellung" erzeugt dagegen eine komplett separate, neue URL – die
  alte URL bleibt daneben aktiv, aber eingefroren auf dem alten Code-
  Stand. Bei "Gerät/Account X sieht Feature Y nicht"-Meldungen zuerst die
  unter Admin → Apps-Script-URL eingetragene URL mit `js/settings.js`s
  `DEFAULT_SCRIPT_URL` vergleichen, bevor am Code gesucht wird.
- Die aktuelle produktive URL steht in `js/settings.js`
  (`DEFAULT_SCRIPT_URL`). Damit lässt sich der komplette Datenbestand
  jederzeit ohne Browser prüfen:
  - Lesen: `curl -sL "<URL>"` → JSON `{trips, places, categories, sections}`.
  - Schreiben: POST mit Body `{"entity": "...", "action": "upsert"|"delete", "data": {...}}`,
    `Content-Type: text/plain;charset=utf-8` (siehe `js/api.js`s
    `postAction()` für das exakte Format, das die App selbst benutzt).
- Apps Script hat **kein Locking** – gleichzeitige/schnell aufeinander-
  folgende Schreibvorgänge auf dasselbe Sheet können sich verlieren oder
  überschreiben. Deshalb schreiben alle Bulk-Update-Stellen
  (`writeChangedPlaces()` in `js/plan.js`, `onReorderSections()` in
  `js/sections.js`) sequenziell mit Retry + kleiner Pause zwischen
  Requests, und nur tatsächlich geänderte Datensätze statt blind alles neu
  zu schreiben. Das Risiko ist dadurch klein, aber nicht bei 0 – bei
  mysteriösen doppelten/fehlenden `order`-Werten im Sheet: per curl
  nachsehen und reparieren (pro Urlaub nach `order` sortieren, lückenlos
  0..n-1 neu durchnummerieren, nur geänderte Zeilen zurückschreiben; siehe
  Git-Historie um Milestone 17b/19b für das genaue Vorgehen).
- Neue Orte bekommen ihre `order` aus `Date.now()`, nicht aus der lokalen
  Array-Länge – Letzteres kollidierte, wenn zwei Geräte fast gleichzeitig
  einen Ort anlegen (Milestone 21).

## Bekannter offener Punkt

- `js/inspire.js`s `saveSuggestion()` baut den Ort-Datensatz beim
  "interessant → fest geplant"-Upgrade komplett neu auf und verliert dabei
  vermutlich `sectionId`/`photoRef`/`rating` – dieselbe Bug-Klasse, die in
  `js/plan.js`s `onSave()` bereits behoben wurde (Milestone 18), hier aber
  noch nicht. Sollte bei Gelegenheit analog gefixt werden.

## Zugriffe, die eine neue Person/ein neuer Account selbst einrichten muss

- **Gemini-API-Key** (für "Inspire"): liegt nur lokal im Browser
  (localStorage), nicht im Repo. Jedes Gerät/jeder Account braucht einen
  eigenen, kostenlos auf aistudio.google.com, eintragbar unter Admin.
- **Bearbeitungszugriff auf das Google Sheet selbst** – nur nötig, falls
  `apps-script/Code.gs` weiterentwickelt werden soll: muss der/die
  aktuelle Sheet-Besitzer:in über Google Drive mit dem neuen Google-
  Account teilen (Freigabe → Bearbeiter-Rolle). Ohne dieses Sheet ist die
  App nicht lauffähig, da alle Trips/Places/Categories/Sections dort
  liegen. Die App selbst braucht dafür **keinen** Google-Login (Web App
  läuft "Als Ich" ausgeführt, Zugriff "Jeder") – nur das Bearbeiten des
  Server-Codes erfordert Zugriff auf das Sheet-Projekt.
