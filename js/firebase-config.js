// Firebase-Web-Konfiguration des "Let's Camp"-Projekts.
//
// Werte stammen aus der Firebase-Konsole: Projekteinstellungen → Allgemein →
// "Meine Apps" → Web-App → SDK-Konfiguration ("Config"). Das sind KEINE
// Secrets – sie identifizieren nur das Projekt und dürfen im (öffentlichen)
// Repo stehen. Geschützt werden die Daten ausschließlich über die
// Firestore-Sicherheitsregeln (firestore.rules) + Anmeldung (Firebase Auth).
//
// Solange hier noch "REPLACE_ME" steht, zeigt die App beim Start einen
// Hinweis statt zu laden (siehe js/firebase.js isFirebaseConfigured()).

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBrNn9VdRqFR_-5Odu4dkjm0Q_NfC2MrzQ",
  authDomain: "let-s-camp-c65ba.firebaseapp.com",
  projectId: "let-s-camp-c65ba",
  storageBucket: "let-s-camp-c65ba.firebasestorage.app",
  messagingSenderId: "584191020281",
  appId: "1:584191020281:web:f274e8308093d92a89a628",
};

// Admin-Konten: dürfen immer alles und verwalten unter Einstellungen →
// "Nutzer & Freigaben" die übrigen Nutzer. MUSS mit der Liste in
// firestore.rules (isAdmin()) übereinstimmen – entscheidend sind die Regeln,
// diese Liste steuert nur, ob die App den Admin-Bereich anzeigt.
// park4night-Proxy (Firebase Cloud Function, functions/index.js). Erst
// nutzbar, wenn die Funktion deployed ist (siehe README "park4night-Proxy").
export const PARK4NIGHT_FUNCTION_URL =
  "https://europe-west3-let-s-camp-c65ba.cloudfunctions.net/park4night";

export const ADMIN_EMAILS = ["josontag@gmail.com"];
