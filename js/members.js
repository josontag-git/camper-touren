// Nutzerverwaltung (Firestore-Collection "members", Dokument-ID = E-Mail).
//
// status "pending"  = hat sich mit Google angemeldet und Zugang angefragt
// status "approved" = vom Admin freigegeben (oder direkt angelegt)
// Ablehnen/Entfernen löscht den Eintrag (die Person kann neu anfragen).
// Was wirklich erlaubt ist, entscheiden die Regeln in firestore.rules.

import {
  collection, deleteDoc, doc, getDoc, getDocs, setDoc,
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import { getDb, getCurrentUser } from "./firebase.js";
import { ADMIN_EMAILS } from "./firebase-config.js";
import { normalizeEmail, isValidEmail, splitMembers } from "./members-logic.js";

const COLLECTION = "members";

export function isAdmin(user = getCurrentUser()) {
  return !!user?.email && ADMIN_EMAILS.map(normalizeEmail).includes(normalizeEmail(user.email));
}

export async function getOwnMembership(user = getCurrentUser()) {
  if (!user?.email) return null;
  const snap = await getDoc(doc(getDb(), COLLECTION, normalizeEmail(user.email)));
  return snap.exists() ? snap.data() : null;
}

export async function requestAccess(user = getCurrentUser()) {
  const email = normalizeEmail(user.email);
  await setDoc(doc(getDb(), COLLECTION, email), {
    email,
    name: user.displayName || "",
    status: "pending",
    requestedAt: new Date().toISOString(),
  });
}

export async function listMembers() {
  const snap = await getDocs(collection(getDb(), COLLECTION));
  return snap.docs.map((d) => ({ email: d.id, ...d.data() }));
}

export async function approveMember(email, extra = {}) {
  const id = normalizeEmail(email);
  await setDoc(
    doc(getDb(), COLLECTION, id),
    { email: id, ...extra, status: "approved", approvedAt: new Date().toISOString() },
    { merge: true }
  );
}

export async function removeMember(email) {
  await deleteDoc(doc(getDb(), COLLECTION, normalizeEmail(email)));
}

// ---------- Admin-Bereich unter Einstellungen ----------

const CARD_ID = "settings-members-card";

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  children.forEach((c) => node.append(c));
  return node;
}

function memberRow(member, actions) {
  const info = el("div", { className: "trip-info" }, [
    el("div", { className: "trip-title", textContent: member.name || member.email }),
    el("div", { className: "trip-meta", textContent: member.name ? member.email : "" }),
  ]);
  const li = el("li", { className: "trip-item" }, [info]);
  const btns = el("div");
  btns.style.cssText = "display:flex;gap:8px;flex-shrink:0;";
  actions.forEach((a) => btns.append(a));
  li.append(btns);
  return li;
}

function smallBtn(label, className, onClick) {
  const b = el("button", { type: "button", className, textContent: label });
  b.style.cssText = "width:auto;padding:8px 14px;min-height:40px;";
  b.addEventListener("click", onClick);
  return b;
}

// Baut die Karte "Nutzer & Freigaben" in die Einstellungen ein (nur für
// Admins). Komplett per JS, damit index.html unverändert bleibt; Optik über
// die vorhandenen .settings-view/.trip-item-Klassen.
export function initMembersAdmin() {
  if (!isAdmin() || document.getElementById(CARD_ID)) return;
  const settings = document.getElementById("settings-view");
  if (!settings) return;

  const card = el("div", { className: "settings-view", id: CARD_ID });
  card.dataset.collapsibleId = "members";
  const toggle = el("button", { type: "button", className: "settings-view-toggle" }, [
    el("h2", { textContent: "Nutzer & Freigaben" }),
  ]);
  toggle.insertAdjacentHTML(
    "beforeend",
    '<svg class="settings-view-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>'
  );
  const body = el("div", { className: "settings-view-body" });
  card.append(toggle, body);

  const anchor = settings.querySelector(".settings-view");
  if (anchor) anchor.after(card); else settings.append(card);

  const key = "campingAppAdminCollapsed_members";
  card.classList.toggle("is-collapsed", localStorage.getItem(key) === "1");
  toggle.addEventListener("click", () => {
    const collapsed = !card.classList.contains("is-collapsed");
    card.classList.toggle("is-collapsed", collapsed);
    localStorage.setItem(key, collapsed ? "1" : "0");
  });

  const status = el("p", { className: "muted" });
  const pendingHead = el("h3", { textContent: "Offene Anfragen" });
  const pendingList = el("ul", { className: "trips-list" });
  const approvedHead = el("h3", { textContent: "Freigegebene Nutzer" });
  const approvedList = el("ul", { className: "trips-list" });
  [pendingHead, approvedHead].forEach((h) => { h.style.cssText = "margin:12px 0 4px;font-size:1rem;"; });

  const emailInput = el("input", { type: "email", placeholder: "name@gmail.com", id: "member-email-input" });
  emailInput.autocomplete = "off";
  const addLabel = el("label", { htmlFor: "member-email-input", textContent: "Nutzer direkt freigeben (Google-Adresse)" });
  const addBtn = el("button", { type: "button", className: "btn btn-primary", textContent: "Freigeben" });

  body.append(
    el("p", {
      className: "muted",
      textContent: "Wer sich mit Google anmeldet und noch nicht freigegeben ist, kann Zugang anfragen. Anfragen erscheinen hier.",
    }),
    pendingHead, pendingList, approvedHead, approvedList, addLabel, emailInput, addBtn, status
  );

  async function run(action, doneText) {
    status.textContent = "";
    try {
      await action();
      if (doneText) status.textContent = doneText;
      await refresh();
    } catch (err) {
      console.error(err);
      status.textContent = err?.code === "permission-denied"
        ? "Keine Berechtigung – stimmen die Firestore-Regeln?"
        : "Das hat nicht geklappt.";
    }
  }

  async function refresh() {
    const { pending, approved } = splitMembers(await listMembers(), ADMIN_EMAILS);
    pendingList.replaceChildren(
      ...(pending.length
        ? pending.map((m) => memberRow(m, [
            smallBtn("Freigeben", "btn btn-primary", () => run(() => approveMember(m.email), `${m.email} freigegeben.`)),
            smallBtn("Ablehnen", "btn btn-ghost-dark", () => {
              if (window.confirm(`Anfrage von ${m.email} ablehnen?`)) run(() => removeMember(m.email), "Anfrage abgelehnt.");
            }),
          ]))
        : [el("li", { className: "muted", textContent: "Keine offenen Anfragen." })])
    );
    approvedList.replaceChildren(
      ...ADMIN_EMAILS.map((email) => memberRow({ email, name: "Admin" }, [])),
      ...approved.map((m) => memberRow(m, [
        smallBtn("Entfernen", "btn btn-ghost-dark", () => {
          if (window.confirm(`${m.email} den Zugriff entziehen?`)) run(() => removeMember(m.email), "Zugriff entzogen.");
        }),
      ]))
    );
  }

  addBtn.addEventListener("click", () => {
    const email = normalizeEmail(emailInput.value);
    if (!isValidEmail(email)) {
      status.textContent = "Bitte eine gültige E-Mail-Adresse eingeben.";
      return;
    }
    run(async () => {
      await approveMember(email);
      emailInput.value = "";
    }, `${email} freigegeben. Die Person kann sich jetzt mit Google anmelden.`);
  });

  refresh().catch((err) => {
    console.error(err);
    status.textContent = "Nutzerliste konnte nicht geladen werden.";
  });
}
