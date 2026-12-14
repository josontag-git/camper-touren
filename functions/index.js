// Firebase Cloud Function "park4night": Proxy für die park4night-API
// (ersetzt den früheren Apps-Script-Proxy, seit Milestone 27 gibt es kein
// Google Sheet/Apps Script mehr).
//
// Aufruf aus der App (js/api.js):
//   GET <PARK4NIGHT_FUNCTION_URL>?action=search&lat=..&lng=..
//   GET <PARK4NIGHT_FUNCTION_URL>?action=reviews&lieuId=..
//   Header: Authorization: Bearer <Firebase-ID-Token>
//
// Nur angemeldete UND freigegebene Nutzer (gleiche Logik wie
// firestore.rules: Admin-Liste oder members/{email}.status == "approved")
// dürfen den Proxy benutzen, damit er nicht von Fremden missbraucht wird.
//
// Deploy (einmalig bzw. nach Änderungen), im Projektordner:
//   npx firebase-tools login
//   npx firebase-tools deploy --only functions --project let-s-camp-c65ba

const { onRequest } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { searchPark4night, getPark4nightReviews } = require("./park4night");

// Gleich halten mit firestore.rules (isAdmin) und js/firebase-config.js.
const ADMIN_EMAILS = ["josontag@gmail.com"];

initializeApp();

async function isAllowed(req) {
  const header = req.get("Authorization") || "";
  const match = header.match(/^Bearer (.+)$/);
  if (!match) return false;
  try {
    const token = await getAuth().verifyIdToken(match[1]);
    const email = String(token.email || "").toLowerCase();
    if (!email || token.email_verified !== true) return false;
    if (ADMIN_EMAILS.includes(email)) return true;
    const snap = await getFirestore().collection("members").doc(email).get();
    return snap.exists && snap.get("status") === "approved";
  } catch {
    return false;
  }
}

exports.park4night = onRequest(
  {
    region: "europe-west3",
    cors: [
      "https://josontag-git.github.io",
      /^http:\/\/localhost(:\d+)?$/,
      /^http:\/\/127\.0\.0\.1(:\d+)?$/,
    ],
    maxInstances: 2,
    memory: "256MiB",
    timeoutSeconds: 30,
  },
  async (req, res) => {
    if (req.method !== "GET") {
      res.status(405).json({ error: "method not allowed" });
      return;
    }
    if (!(await isAllowed(req))) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    const { action } = req.query;
    if (action === "search") {
      res.json({ results: await searchPark4night(req.query.lat, req.query.lng) });
    } else if (action === "reviews") {
      res.json({ reviews: await getPark4nightReviews(req.query.lieuId) });
    } else {
      res.status(400).json({ error: "unknown action" });
    }
  }
);
