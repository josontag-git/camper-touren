import assert from "node:assert/strict";
import { findStep, spotlightRect, cardPlacement, progressLabel } from "../js/tutorial-logic.js";

const steps = [{ id: "a" }, { id: "b", missing: true }, { id: "c" }, { id: "d", missing: true }];
const ok = (s) => !s.missing;
assert.equal(findStep(steps, -1, 1, ok), 0);
assert.equal(findStep(steps, 0, 1, ok), 2, "überspringt fehlendes Ziel");
assert.equal(findStep(steps, 2, 1, ok), -1, "kein weiterer Schritt");
assert.equal(findStep(steps, 2, -1, ok), 0, "zurück überspringt ebenfalls");
assert.equal(findStep(steps, 0, -1, ok), -1);

assert.deepEqual(spotlightRect({ left: 20, top: 100, width: 100, height: 40 }, 390, 800), { left: 12, top: 92, width: 116, height: 56 });
// Am Rand abgeschnitten
assert.deepEqual(spotlightRect({ left: 0, top: 0, width: 390, height: 30 }, 390, 800), { left: 4, top: 4, width: 382, height: 34 });

assert.equal(cardPlacement(null, 800), "center");
assert.equal(cardPlacement({ top: 80, height: 60 }, 800), "below");
assert.equal(cardPlacement({ top: 700, height: 70 }, 800), "above");

assert.equal(progressLabel(0, 12), "1 / 12");
console.log("tutorial-logic: alle Tests ok");
