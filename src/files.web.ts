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
export const backsUpPictures = true;
const asText = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
/** Every saved picture as text, so it fits in the backup file. */
export async function readPictures(): Promise<Record<string, string>> {
  const names = await stills('readonly', (s) => s.getAllKeys()); const blobs = await stills('readonly', (s) => s.getAll()); const out: Record<string, string> = {};
  for (let i = 0; i < names.length; i++) if (blobs[i]) out[String(names[i])] = await asText(blobs[i] as Blob);
  return out;
}
/** Swaps all pictures for the ones in a backup. It happens in one step, so a failure leaves the old ones in place. */
export async function writePictures(all: Record<string, string>) {
  const blobs = Object.entries(all).map(([name, data]) => { const [head, body] = data.split(','); const raw = atob(body); const bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); return [name, new Blob([bytes], { type: head.slice(5, head.indexOf(';')) })] as const; });
  const d = await open();
  await new Promise<void>((ok, no) => { const tx = d.transaction('stills', 'readwrite'); const s = tx.objectStore('stills'); s.clear(); blobs.forEach(([n, b]) => s.put(b, n)); tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error); });
  urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); blobs.forEach(([n, b]) => urls.set(n, URL.createObjectURL(b)));
}
export const exportBackup = (text: string) => shareFile(new File([text], `rep-and-bowl-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' }));
export const shareText = (name: string, text: string) => shareFile(new File([text], name, { type: 'text/plain' }));
/** False when she closed the share sheet without choosing a place. The phone only allows sharing straight after a tap, so nothing may be awaited first. */
export async function shareFile(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) throw e; return false; } return true; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
export function pickBackup(): Promise<string | null> {
  return new Promise((ok, no) => {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json'; input.style.display = 'none'; document.body.append(input);
    input.addEventListener('change', () => { const f = input.files?.[0]; input.remove(); f ? f.text().then(ok, no) : ok(null); }); input.addEventListener('cancel', () => { input.remove(); ok(null); }); input.click();
  });
}
