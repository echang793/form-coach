/** Pictures and backups in the browser. Pictures are kept in IndexedDB, on the phone. */
const urls = new Map<string, string>();
let db: Promise<IDBDatabase> | null = null;
const open = () => (db ??= new Promise((ok, no) => { const r = indexedDB.open('form-coach', 1); r.onupgradeneeded = () => { r.result.createObjectStore('stills'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
async function stills<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await open();
  return new Promise((ok, no) => { const tx = d.transaction('stills', mode); const r = f(tx.objectStore('stills')); tx.oncomplete = () => ok(r.result); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error); });
}
/** Runs before the first screen, so pictures can be shown straight away. */
export async function initFiles() {
  try {
    const [names, blobs] = [await stills('readonly', (s) => s.getAllKeys()), await stills('readonly', (s) => s.getAll())];
    names.forEach((n, i) => urls.set(String(n), URL.createObjectURL(blobs[i] as Blob)));
    // Asks the browser not to clear her data when the phone runs low on space.
    await navigator.storage?.persist?.();
  } catch (e) { console.warn('Pictures are not available', e); }
}
export async function saveStill(name: string, blob: Blob) { await stills('readwrite', (s) => s.put(blob, name)); urls.set(name, URL.createObjectURL(blob)); }
export const stillUri = (name: string) => urls.get(name) ?? '';
export function removeFile(uri: string) {
  if (!uri) return;
  const name = [...urls].find(([, u]) => u === uri)?.[0];
  if (name) { urls.delete(name); stills('readwrite', (s) => s.delete(name)).catch((e) => console.warn('Could not remove picture', e)); }
  URL.revokeObjectURL(uri);
}
export function removeAllStills() { urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); stills('readwrite', (s) => s.clear()).catch((e) => console.warn('Could not remove pictures', e)); }
export async function exportBackup(text: string) {
  const file = new File([text], `form-coach-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) throw e; } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export function pickBackup(): Promise<string | null> {
  return new Promise((ok, no) => {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json'; input.style.display = 'none'; document.body.append(input);
    input.addEventListener('change', () => { const f = input.files?.[0]; input.remove(); f ? f.text().then(ok, no) : ok(null); }); input.addEventListener('cancel', () => { input.remove(); ok(null); }); input.click();
  });
}
