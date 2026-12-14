export let user = { email: "a@b.c" };
export const getDb = () => ({});
export const getCurrentUser = () => user;
export const getIdToken = async () => (user ? "TOKEN" : null);
