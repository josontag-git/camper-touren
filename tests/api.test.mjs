import assert from "node:assert/strict";
import { store, state } from "./fake-firestore.mjs";
const api = await import("../js/api.js");
assert.deepEqual(await api.getTrips(), []);
await api.createTrip({ id: "t1", name: "Nord", note: undefined });
await api.createPlace({ id: "p1", tripId: "t1" }); await api.createPlace({ id: "p2", tripId: "t2" });
await api.createCategory({ id: "Essen/Trinken", label: "E" });
assert.ok(store.categories.has("Essen%2FTrinken"));
const trips = await api.getTrips();
assert.deepEqual(trips.map(t => t.id), ["t1"]);
assert.deepEqual((await api.getPlaces("t1")).map(p => p.id), ["p1"]);
assert.equal((await api.getPlaces()).length, 2);
assert.deepEqual((await api.getCategoriesData()).map(c => c.id), ["Essen/Trinken"]);
assert.deepEqual(await api.getSectionsData(), []);
await api.updateCategory({ id: "Essen/Trinken", label: "X" });
assert.equal(store.categories.get("Essen%2FTrinken").label, "X");
await api.deleteCategory("Essen/Trinken"); assert.equal(store.categories.size, 0);
await assert.rejects(api.createPlace({ name: "ohne id" }));
// numerische id wird zu String
await api.updatePlace({ id: 42, tripId: "t1" }); assert.equal(store.places.get("42").id, "42");
// offline: hängender Server-Ack blockiert nicht
state.pending = true;
Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
const r = await Promise.race([api.updatePlace({ id: "p1", tripId: "t1", n: 1 }).then(() => "ok"), new Promise(res => setTimeout(() => res("hang"), 200))]);
assert.equal(r, "ok");
// fromCache -> offline-Flag
state.fromCache = true; store.trips.clear(); store.places.clear();
await api.getTrips(); assert.equal(api.wasLastLoadOffline(), true);
console.log("api OK");

// park4night über die Cloud Function: Token-Header + Parameter
{
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, opts });
    return { ok: true, json: async () => (url.includes("action=search") ? { results: [{ id: "1" }] } : { reviews: [{ note: 5 }] }) };
  };
  assert.deepEqual(await api.searchPark4night(47.1, 9.9), [{ id: "1" }]);
  assert.match(calls[0].url, /cloudfunctions\.net\/park4night\?action=search&lat=47\.1&lng=9\.9$/);
  assert.equal(calls[0].opts.headers.Authorization, "Bearer TOKEN");
  assert.deepEqual(await api.getPark4nightReviews("123"), [{ note: 5 }]);
  assert.match(calls[1].url, /action=reviews&lieuId=123$/);
  globalThis.fetch = async () => ({ ok: false, status: 401 });
  await assert.rejects(api.searchPark4night(1, 2), /401/);
}
console.log("api park4night OK");
