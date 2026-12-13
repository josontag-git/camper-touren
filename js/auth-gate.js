// Anmeldemaske: Google-Login (Firebase Auth), wird vor jeder Nutzung der App
// abgefragt. Danach entscheidet die Freigabe (firestore.rules + Collection
// "members", siehe js/members.js): Noch nicht freigegebene Konten können in
// der Maske Zugang anfragen und sehen danach "wartet auf Freigabe", bis der
// Admin sie unter Einstellungen → "Nutzer & Freigaben" freischaltet.
//
// Die Maske wird komplett per JS gebaut und inline gestylt, damit sie
// unabhängig von index.html/css/style.css ist. Farben kommen aus den
// bestehenden CSS-Variablen, mit neutralen Fallbacks.

import {
  collection, getDocs, limit, query,
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import {
  waitForUser, signInWithGoogle, signOut, getCurrentUser, getDb, getRedirectError,
} from "./firebase.js";
import { getOwnMembership, requestAccess } from "./members.js";

function authErrorText(err) {
  const code = err?.code || "";
  if (code.includes("popup-closed-by-user") || code.includes("cancelled-popup-request")) return "";
  if (code.includes("unauthorized-domain")) {
    return "Diese Adresse ist in Firebase nicht als Anmelde-Domain freigegeben (Authentication → Einstellungen → Autorisierte Domains).";
  }
  if (code.includes("network-request-failed")) return "Keine Internetverbindung.";
  if (code.includes("too-many-requests")) return "Zu viele Versuche – bitte kurz warten.";
  return "Anmeldung fehlgeschlagen.";
}

// Prüft mit einem Mini-Lesezugriff, ob das angemeldete Konto in den
// Firestore-Regeln freigegeben ist. Offline (Cache) gilt als ok.
async function hasAccess() {
  try {
    await getDocs(query(collection(getDb(), "trips"), limit(1)));
    return true;
  } catch (err) {
    if (err?.code === "permission-denied") return false;
    return true; // andere Fehler (z. B. offline) nicht als "gesperrt" werten
  }
}

const GOOGLE_ICON = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

const CARD_STYLE = `width:100%;max-width:360px;display:flex;flex-direction:column;gap:12px;
  background:var(--color-surface, #fff);color:var(--color-text, #17181a);border-radius:var(--radius-lg, 24px);padding:24px;
  box-shadow:var(--shadow-card, 0 4px 18px rgba(20,20,20,.07));box-sizing:border-box;font:inherit;`;
const BTN_STYLE = `min-height:48px;display:flex;align-items:center;justify-content:center;gap:10px;
  font:inherit;font-weight:600;border-radius:var(--radius-pill, 999px);cursor:pointer;width:100%;`;
const GOOGLE_BTN_STYLE = BTN_STYLE + "background:#fff;color:#1f1f1f;border:1px solid #dadce0;";
const LINK_BTN_STYLE = "background:none;border:none;font:inherit;color:inherit;opacity:.7;text-decoration:underline;cursor:pointer;padding:8px;";

function buildOverlay() {
  const overlay = document.createElement("div");
  overlay.id = "auth-gate";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "auth-gate-title");
  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "10000",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    paddingTop: "max(24px, env(safe-area-inset-top))",
    paddingBottom: "max(24px, env(safe-area-inset-bottom))",
    background: "var(--color-bg, #f3f1ec)",
    boxSizing: "border-box",
  });
  overlay.innerHTML = `
    <div style="${CARD_STYLE}">
      <h2 id="auth-gate-title" style="margin:0 0 4px;font-size:1.3rem;">Let’s Camp</h2>
      <p id="auth-hint" style="margin:0 0 8px;opacity:.75;font-size:.95rem;"></p>
      <div id="auth-actions" style="display:flex;flex-direction:column;gap:8px;"></div>
      <p id="auth-error" role="alert" style="margin:0;min-height:1.2em;color:#b3261e;font-size:.9rem;"></p>
    </div>`;
  return overlay;
}

function makeButton(html, style, onClick, className = "") {
  const b = document.createElement("button");
  b.type = "button";
  if (className) b.className = className;
  b.style.cssText = style;
  b.innerHTML = html;
  b.addEventListener("click", onClick);
  return b;
}

// Löst mit dem angemeldeten UND freigegebenen Nutzer auf – sofort, wenn
// schon eine gültige Sitzung besteht, sonst nach Anmeldung/Freigabe.
export async function requireLogin() {
  const existing = await waitForUser();
  if (existing && (await hasAccess())) return existing;

  const overlay = buildOverlay();
  document.body.appendChild(overlay);
  const hint = overlay.querySelector("#auth-hint");
  const actions = overlay.querySelector("#auth-actions");
  const error = overlay.querySelector("#auth-error");

  return new Promise((resolve) => {
    // Jeder Klick sperrt alle Buttons, bis die Aktion fertig ist.
    const guarded = (fn) => async () => {
      error.textContent = "";
      actions.querySelectorAll("button").forEach((b) => { b.disabled = true; });
      try {
        await fn();
      } catch (err) {
        console.error(err);
        error.textContent = authErrorText(err);
      } finally {
        actions.querySelectorAll("button").forEach((b) => { b.disabled = false; });
      }
    };

    const switchAccount = makeButton("Anderes Google-Konto verwenden", LINK_BTN_STYLE, guarded(async () => {
      await signOut();
      showSignIn();
    }));

    function finish(user) {
      overlay.remove();
      resolve(user);
    }

    function showSignIn() {
      hint.textContent = "Bitte mit deinem Google-Konto anmelden.";
      actions.replaceChildren(makeButton(`${GOOGLE_ICON}<span>Mit Google anmelden</span>`, GOOGLE_BTN_STYLE, guarded(async () => {
        const user = await signInWithGoogle();
        if (user) await afterSignIn(user); // null = Redirect läuft
      })));
    }

    async function afterSignIn(user) {
      if (await hasAccess()) return finish(user);
      const membership = await getOwnMembership(user);
      if (membership?.status === "pending") return showPending(user);
      showRequest(user);
    }

    function showRequest(user) {
      hint.textContent = `Angemeldet als ${user.email}. Dieses Konto ist für Let’s Camp noch nicht freigegeben.`;
      actions.replaceChildren(
        makeButton("Zugang anfragen", BTN_STYLE, guarded(async () => {
          await requestAccess(user);
          showPending(user);
        }), "btn btn-primary"),
        switchAccount
      );
    }

    function showPending(user) {
      hint.textContent = `Deine Anfrage für ${user.email} wartet auf Freigabe durch den Admin. Sobald sie freigegeben ist, kannst du loslegen.`;
      actions.replaceChildren(
        makeButton("Erneut prüfen", BTN_STYLE, guarded(async () => {
          if (await hasAccess()) finish(user);
          else error.textContent = "Noch nicht freigegeben.";
        }), "btn btn-primary"),
        switchAccount
      );
    }

    if (existing) {
      guarded(() => afterSignIn(existing))();
    } else {
      showSignIn();
      if (getRedirectError()) error.textContent = authErrorText(getRedirectError());
    }
  });
}

// "Angemeldet als … · Abmelden" unter den allgemeinen Einstellungen
// (per JS eingefügt, keine Änderung an index.html nötig).
export function renderAccountInfo(container) {
  if (!container) return;
  let box = document.getElementById("auth-account-info");
  if (!box) {
    box = document.createElement("p");
    box.id = "auth-account-info";
    box.className = "muted";
    container.appendChild(box);
  }
  const user = getCurrentUser();
  box.textContent = user ? `Angemeldet als ${user.email} · ` : "";
  if (!user) return;
  const link = document.createElement("button");
  link.type = "button";
  link.className = "btn-subtle";
  link.textContent = "Abmelden";
  link.addEventListener("click", async () => {
    await signOut();
    location.reload();
  });
  box.appendChild(link);
}
