// Aufruf: node --import ./tests/register.mjs tests/api.test.mjs
import { register } from "node:module";
register("./hooks.mjs", import.meta.url);
globalThis.localStorage = {
  m: {},
  getItem(k) { return this.m[k] ?? null; },
  setItem(k, v) { this.m[k] = String(v); },
  removeItem(k) { delete this.m[k]; },
};
