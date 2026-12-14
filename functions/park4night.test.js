const test = require("node:test");
const assert = require("node:assert/strict");
const { searchPark4night, getPark4nightReviews } = require("./park4night");

const ok = (body) => async () => ({ status: 200, json: async () => body });

test("search reduziert Felder und Fotos", async () => {
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    return ok({ lieux: [{ id: "7", titre: "Am See", latitude: "47.1", secret: "x", photos: [{ link_large: "L", link_thumb: "T", other: 1 }] }] })();
  };
  const r = await searchPark4night("47.1", "9.9", fetchImpl);
  assert.equal(r.length, 1);
  assert.equal(r[0].name, "Am See");
  assert.equal(r[0].secret, undefined);
  assert.deepEqual(r[0].photos, [{ link_large: "L", link_thumb: "T" }]);
  assert.match(urls[0], /lieuxGetFilter\.php\?latitude=47\.1&longitude=9\.9$/);
});

test("search: ungültige Koordinaten / Fehler -> leer", async () => {
  assert.deepEqual(await searchPark4night("", "9", ok({})), []);
  assert.deepEqual(await searchPark4night("abc", "9", ok({})), []);
  assert.deepEqual(await searchPark4night("95", "9", ok({})), []);
  assert.deepEqual(await searchPark4night("1", "2", async () => ({ status: 500 })), []);
  assert.deepEqual(await searchPark4night("1", "2", async () => { throw new Error("net"); }), []);
  assert.deepEqual(await searchPark4night("1", "2", async () => ({ status: 200, json: async () => { throw new Error("bad json"); } })), []);
});

test("reviews: max 20, nur erlaubte Felder, id-Prüfung", async () => {
  const list = Array.from({ length: 25 }, (_, i) => ({ note: i, commentaire: "c", uuid: "u", date_creation: "d", email: "x" }));
  const r = await getPark4nightReviews("123", ok({ commentaires: list }));
  assert.equal(r.length, 20);
  assert.equal(r[0].email, undefined);
  assert.deepEqual(await getPark4nightReviews("1;drop", ok({ commentaires: list })), []);
  assert.deepEqual(await getPark4nightReviews("", ok({})), []);
});
