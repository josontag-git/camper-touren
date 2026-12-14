// park4night: inoffizielle, undokumentierte Community-API für
// Stellplatzdaten (Ergänzung zur Google-Places-Suche). Die Antwort enthält
// wörtlich den Hinweis "This data is not public, STOP your parsing" -- die
// Schnittstelle kann sich jederzeit ändern oder gesperrt werden. Deshalb
// server-seitig (kein CORS-Problem für den Browser) UND defensiv: jeder
// Fehler (Netzwerk, Status, kaputtes JSON) liefert einfach ein leeres
// Ergebnis statt zu werfen, damit die App diese Quelle bei Ausfall still
// ausblenden kann (siehe js/park4night.js).
//
// 1:1 portiert aus dem früheren apps-script/Code.gs (Milestone 11).

const BASE = "https://guest.park4night.com/services/V4.1";

const PARK4NIGHT_SEARCH_FIELDS = [
  "id", "latitude", "longitude", "description_de", "ville", "code_postal",
  "pays", "note_moyenne", "nb_commentaires", "prix_stationnement",
  "prix_services", "nb_places", "hauteur_limite", "code", "distance",
  "point_eau", "eau_noire", "eau_usee", "wc_public", "poubelle", "douche",
  "electricite", "wifi", "piscine", "gaz", "gpl", "animaux", "laverie",
  "boulangerie", "moto", "rando", "escalade", "peche", "baignade",
  "jeux_enfants", "vtt", "windsurf", "point_de_vue", "donnees_mobile",
  "lavage", "caravaneige",
];

function reduceLieu(l) {
  const reduced = {};
  PARK4NIGHT_SEARCH_FIELDS.forEach((key) => { reduced[key] = l[key]; });
  reduced.name = l.name || l.titre || "";
  reduced.photos = Array.isArray(l.photos)
    ? l.photos.map((p) => ({ link_large: p.link_large, link_thumb: p.link_thumb }))
    : [];
  return reduced;
}

function reduceComment(c) {
  return { note: c.note, commentaire: c.commentaire, uuid: c.uuid, date_creation: c.date_creation };
}

function isCoord(v, max) {
  const n = Number(v);
  return v !== undefined && v !== "" && Number.isFinite(n) && Math.abs(n) <= max;
}

async function getJson(url, fetchImpl) {
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(10000) });
  if (res.status !== 200) return null;
  return res.json();
}

async function searchPark4night(lat, lng, fetchImpl = fetch) {
  if (!isCoord(lat, 90) || !isCoord(lng, 180)) return [];
  try {
    const data = await getJson(
      `${BASE}/lieuxGetFilter.php?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}`,
      fetchImpl
    );
    const lieux = Array.isArray(data?.lieux) ? data.lieux : [];
    return lieux.map(reduceLieu);
  } catch {
    return [];
  }
}

async function getPark4nightReviews(lieuId, fetchImpl = fetch) {
  if (!/^\d+$/.test(String(lieuId || ""))) return [];
  try {
    const data = await getJson(`${BASE}/commGet.php?lieu_id=${encodeURIComponent(lieuId)}`, fetchImpl);
    const list = Array.isArray(data?.commentaires) ? data.commentaires : [];
    return list.slice(0, 20).map(reduceComment);
  } catch {
    return [];
  }
}

module.exports = { searchPark4night, getPark4nightReviews, reduceLieu };
