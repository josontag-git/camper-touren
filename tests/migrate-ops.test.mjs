import assert from "node:assert/strict";
import { buildImportOps, chunk, docId } from "../js/migrate-ops.js";
const C = { trip: "trips", place: "places", category: "categories", section: "sections" };
assert.equal(docId("Essen/Trinken"), "Essen%2FTrinken");
assert.equal(docId("."), "%2E"); assert.equal(docId(".."), "%2E%2E");
assert.equal(docId("p4n:12"), "p4n%3A12");
assert.equal(decodeURIComponent(docId("a/b.c")), "a/b.c");
const ops = buildImportOps({
  trips: [{ id: "t1", name: "Nord", order: "0" }, { id: "", name: "leer" }, { id: "t1", name: "dup" }],
  places: [{ id: 17, tripId: "t1", lat: "9.9" }],
  categories: [{ id: "Essen/Trinken", label: "Essen/Trinken" }],
}, C);
assert.equal(ops.length, 3);
assert.deepEqual(ops[0], { collection: "trips", id: "t1", data: { id: "t1", name: "Nord", order: "0" } });
assert.deepEqual(ops[1].data, { id: "17", tripId: "t1", lat: "9.9" });
assert.equal(ops[2].id, "Essen%2FTrinken"); assert.equal(ops[2].data.id, "Essen/Trinken");
assert.deepEqual(buildImportOps(null, C), []);
assert.deepEqual(chunk([1,2,3,4,5], 2), [[1,2],[3,4],[5]]);
assert.deepEqual(chunk([], 400), []);
console.log("migrate-ops OK");
