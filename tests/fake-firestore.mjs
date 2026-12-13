export const store = { trips: new Map(), places: new Map(), categories: new Map(), sections: new Map() };
export const state = { fromCache: false, pending: false };
export const collection = (db, name) => ({ name });
export const doc = (db, name, id) => ({ name, id });
export async function getDocs(c) { return { metadata: { fromCache: state.fromCache }, docs: [...store[c.name]].map(([id, d]) => ({ id, data: () => d })) }; }
export function setDoc(ref, data) { store[ref.name].set(ref.id, data); return state.pending ? new Promise(() => {}) : Promise.resolve(); }
export function deleteDoc(ref) { store[ref.name].delete(ref.id); return Promise.resolve(); }
