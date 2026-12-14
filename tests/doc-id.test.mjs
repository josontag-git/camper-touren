import assert from "node:assert/strict";
import { docId } from "../js/doc-id.js";
assert.equal(docId("Essen/Trinken"), "Essen%2FTrinken");
assert.equal(docId("."), "%2E");
assert.equal(docId(".."), "%2E%2E");
assert.equal(docId("p4n:12"), "p4n%3A12");
assert.equal(docId(42), "42");
assert.equal(decodeURIComponent(docId("a/b.c")), "a/b.c");
console.log("doc-id OK");
