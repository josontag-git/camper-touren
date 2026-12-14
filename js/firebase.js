// Firebase-Initialisierung (App, Firestore mit Offline-Cache, Auth mit Google-Login).
//
// SDK direkt als ES-Modul vom offiziellen Google-CDN – passt zum bisherigen
// Ansatz ohne Build-Tool/npm. Version bewusst fest gepinnt (kein "latest"),
// damit der Service Worker die Dateien dauerhaft cachen kann und ein
// SDK-Update eine bewusste Änderung bleibt.
//
// Firestore läuft mit persistentem Cache (IndexedDB): Lesen klappt offline
// mit dem zuletzt synchronisierten Stand, Schreibvorgänge werden offline
// lokal vorgemerkt und automatisch nachgeschickt, sobald wieder Netz da ist.
// Das ersetzt den bisherigen localStorage-Datencache aus js/api.js.

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import { FIREBASE_CONFIG } from "./firebase-config.js";

export function isFirebaseConfigured() {
  return !Object.values(FIREBASE_CONFIG).some((v) => String(v).includes("REPLACE_ME"));
}

let app = null;
let db = null;
let auth = null;

function ensureInit() {
  if (app) return;
  if (!isFirebaseConfigured()) {
    throw new Error("Firebase ist noch nicht konfiguriert (js/firebase-config.js).");
  }
  app = initializeApp(FIREBASE_CONFIG);
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    // Die App baut Datensätze mit optionalen Feldern (z. B. photoRef,
    // sectionId), die auch mal undefined sind – Firestore würde solche
    // Schreibvorgänge sonst komplett ablehnen.
    ignoreUndefinedProperties: true,
  });
  auth = getAuth(app);
}

export function getDb() {
  ensureInit();
  return db;
}

// Wartet auf den ersten Auth-Status (Firebase stellt eine bestehende
// Anmeldung asynchron aus IndexedDB wieder her – auch offline). Vorher wird
// ein evtl. laufender Redirect-Login abgeschlossen; dessen Fehler (z. B.
// abgebrochen) landen in lastRedirectError und werden in der Maske angezeigt.
let lastRedirectError = null;
export function getRedirectError() {
  return lastRedirectError;
}

export async function waitForUser() {
  ensureInit();
  try {
    await getRedirectResult(auth);
  } catch (err) {
    lastRedirectError = err;
    console.error(err);
  }
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

// Frisches ID-Token für eigene Server-Aufrufe (park4night-Proxy).
export async function getIdToken() {
  return auth?.currentUser ? auth.currentUser.getIdToken() : null;
}

export function getCurrentUser() {
  return auth ? auth.currentUser : null;
}

// Google-Login: zuerst als Popup (funktioniert in normalen Browsern auch
// auf einer fremden Domain wie GitHub Pages). Ist das Popup blockiert oder
// in der Umgebung nicht möglich, Fallback auf Redirect (Seite lädt neu,
// waitForUser() schließt den Login dann ab).
const POPUP_FALLBACK_CODES = [
  "auth/popup-blocked",
  "auth/operation-not-supported-in-this-environment",
  "auth/web-storage-unsupported",
];

export async function signInWithGoogle() {
  ensureInit();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const cred = await signInWithPopup(auth, provider);
    return cred.user;
  } catch (err) {
    if (POPUP_FALLBACK_CODES.includes(err?.code)) {
      await signInWithRedirect(auth, provider);
      return null; // Seite navigiert weg
    }
    throw err;
  }
}

export async function signOut() {
  ensureInit();
  await fbSignOut(auth);
}
