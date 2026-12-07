// Firebase Storage stand-in for tests: records deletions, never touches real storage
window.__deletedImages = window.__deletedImages || [];
export const getStorage = () => ({});
export const ref = (st, path) => ({ path });
export async function deleteObject(r) { window.__deletedImages.push(r.path); }
export async function uploadString(r) { return {}; }
export async function getDownloadURL(r) { return 'https://firebasestorage.googleapis.com/test/' + encodeURIComponent(r.path); }
