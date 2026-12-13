// Reine Hilfsfunktionen der Nutzerverwaltung (ohne Firebase, in Node
// testbar, siehe tests/members-logic.test.mjs).

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(email);
}

// Teilt die members-Liste für die Admin-Ansicht auf; Admins selbst werden
// separat angezeigt und hier ausgeblendet. Sortierung: Anfragen nach
// Datum, Freigegebene alphabetisch.
export function splitMembers(members, adminEmails = []) {
  const admins = new Set(adminEmails.map(normalizeEmail));
  const rest = members.filter((m) => !admins.has(normalizeEmail(m.email)));
  const pending = rest
    .filter((m) => m.status === "pending")
    .sort((a, b) => String(a.requestedAt || "").localeCompare(String(b.requestedAt || "")));
  const approved = rest
    .filter((m) => m.status === "approved")
    .sort((a, b) => normalizeEmail(a.email).localeCompare(normalizeEmail(b.email)));
  return { pending, approved };
}
