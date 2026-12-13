import assert from "node:assert/strict";
import { normalizeEmail, isValidEmail, splitMembers } from "../js/members-logic.js";
assert.equal(normalizeEmail("  Jo@GMail.com "), "jo@gmail.com");
assert.equal(normalizeEmail(undefined), "");
assert.ok(isValidEmail("a.b@gmail.com"));
assert.ok(!isValidEmail("a@b")); assert.ok(!isValidEmail("a/b@c.de")); assert.ok(!isValidEmail(""));
const { pending, approved } = splitMembers([
  { email: "z@x.de", status: "approved" },
  { email: "JOSONTAG@gmail.com", status: "approved" },
  { email: "b@x.de", status: "pending", requestedAt: "2026-12-14" },
  { email: "a@x.de", status: "pending", requestedAt: "2026-12-13" },
  { email: "c@x.de", status: "approved" },
  { email: "d@x.de", status: "weird" },
], ["josontag@gmail.com"]);
assert.deepEqual(pending.map((m) => m.email), ["a@x.de", "b@x.de"]);
assert.deepEqual(approved.map((m) => m.email), ["c@x.de", "z@x.de"]);
console.log("members-logic OK");
