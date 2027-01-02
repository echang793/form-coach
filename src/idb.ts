/**
 * One small table in the browser's larger storage. iPhones sometimes drop the connection while the app is in the background, or never answer
 * the first request, so each job has a time limit and one more try on a new connection.
 */
export function table(name: string, store: string, limit = 5000) {
  let db: Promise<IDBDatabase> | null = null;
  const open = () => (db ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(name, 1); r.onupgradeneeded = () => { r.result.createObjectStore(store); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('The storage is busy.'));
    r.onsuccess = () => { const d = r.result; d.onclose = () => { db = null; }; d.onversionchange = () => { d.close(); db = null; }; ok(d); };
  }));
  const drop = () => { const old = db; db = null; old?.then((d) => d.close(), () => {}); };
  const once = <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void) => new Promise<T>((ok, no) => {
    const id = setTimeout(() => no(new Error('The storage did not answer.')), limit); const end = (g: () => void) => { clearTimeout(id); g(); };
    open().then((d) => { const tx = d.transaction(store, mode); const r = f(tx.objectStore(store)); tx.oncomplete = () => end(() => ok((r ? r.result : undefined) as T)); tx.onerror = () => end(() => no(tx.error)); tx.onabort = () => end(() => no(tx.error ?? new Error('Saving was stopped.'))); }).catch((e) => end(() => no(e)));
  });
  /** Finishes only when everything in `f` is on disk. */
  return async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> => { try { return await once(mode, f); } catch { drop(); return once(mode, f); } };
}
