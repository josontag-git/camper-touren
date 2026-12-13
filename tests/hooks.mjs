// Node-Loader-Hooks für tests/api.test.mjs: ersetzt das Firestore-SDK vom
// CDN und js/firebase.js durch kleine In-Memory-Fakes.
const here = new URL("./", import.meta.url).href;
export async function resolve(spec, ctx, next) {
  if (spec.includes("gstatic.com/firebasejs") && spec.endsWith("firebase-firestore.js")) {
    return { url: here + "fake-firestore.mjs", shortCircuit: true };
  }
  if (spec === "./firebase.js" && ctx.parentURL?.includes("/js/")) {
    return { url: here + "fake-firebase.mjs", shortCircuit: true };
  }
  return next(spec, ctx);
}
