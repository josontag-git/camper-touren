# Let's Camp – Projektkontext für Claude Code

Camper-Van-Urlaubsplaner (PWA). Kein Build-Tool, reines HTML/CSS/JS.
Gehostet auf GitHub Pages. Daten in **Firebase Firestore** (seit Milestone
24), Anmeldung per Google-Login + Freigaben, park4night-Proxy als Firebase
Cloud Function in `functions/` (seit Milestone 27). Google Sheet und Apps
Script werden nicht mehr verwendet.

- Repo: https://github.com/josontag-git/camper-touren (public)
- Live: https://josontag-git.github.io/camper-touren/

**Lies zuerst `README.md`** – dort stehen die vollständige Setup-Anleitung
(Firebase einrichten, park4night-Proxy, Konfiguration, Hosting), das Datenmodell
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
  - Backend-Änderungen (Regeln, Cloud Function): es gibt kein Staging-
    Projekt – Logik isoliert in Node testen, Regeln/Functions erst nach
    Rückfrage live schalten (Jo veröffentlicht/deployt).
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
- Admin-Adresse zusätzlich in `functions/index.js` (ADMIN_EMAILS) – alle
  drei Stellen gleich halten.
- Cloud Function deployen: `npx firebase-tools deploy --only functions
  --project let-s-camp-c65ba` (braucht Jos Firebase-Login auf dem Mac, siehe
  README "park4night-Proxy").
- Tests ohne echtes Firebase: `node --import ./tests/register.mjs
  tests/api.test.mjs`, `node tests/doc-id.test.mjs`,
  `node tests/members-logic.test.mjs`, `node tests/tutorial-logic.test.mjs`,
  `cd functions && node --test`.
- Firestore schreibt jedes Dokument atomar (kein Locking-Problem mehr).

## Backend (alt): Google Apps Script + Sheet

Bis Milestone 26 im Einsatz, mit Milestone 27 entfernt (Code in der
Git-Historie unter `apps-script/Code.gs`). Die sequenziellen Schreib-
schleifen mit Retry in `js/plan.js`/`js/sections.js`/`js/trips.js`
stammen aus dieser Zeit (kein Locking im Sheet) und sind mit Firestore
nicht mehr nötig, aber unschädlich.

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
- **Firebase-Projekt `let-s-camp-c65ba`**: Konsolen-Zugriff (Regeln
  veröffentlichen, Functions deployen) hat Jos Google-Konto; weitere
  Personen über Firebase-Konsole → Projekteinstellungen → Nutzer und
  Berechtigungen hinzufügen.
