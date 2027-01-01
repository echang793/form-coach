import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Only the web version has to load anything first. */
export async function initFiles() {}
export const stillUri = (name: string) => new File(Paths.document, 'stills', name).uri;

/** Failure here only leaves a temporary file behind, so it must not break the flow. */
export function removeFile(uri: string) {
  try { const f = new File(uri); if (f.exists) f.delete(); } catch (e) { console.warn('Could not remove file', e); }
}
export function removeAllStills() {
  const d = new Directory(Paths.document, 'stills');
  if (d.exists) d.delete();
}
/** The native build's backups leave pictures out for now. */
export const backsUpPictures = false;
export async function readPictures(): Promise<Record<string, string>> { return {}; }
export async function writePictures(_: Record<string, string>) {}
/** False when she closed the share sheet without choosing a place. */
export async function exportBackup(text: string): Promise<boolean> {
  const f = new File(Paths.cache, `rep-and-bowl-backup-${new Date().toISOString().slice(0, 10)}.json`);
  if (f.exists) f.delete();
  f.create();
  await f.write(text);
  await Sharing.shareAsync(f.uri, { mimeType: 'application/json', UTI: 'public.json' });
  return true;
}
export async function pickBackup(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  return r.canceled ? null : new File(r.assets[0].uri).text();
}
export async function shareFile(_: unknown): Promise<boolean> { return false; }
export async function shareText(name: string, text: string): Promise<boolean> {
  const f = new File(Paths.cache, name); if (f.exists) f.delete(); f.create(); await f.write(text); await Sharing.shareAsync(f.uri, { mimeType: 'text/plain', UTI: 'public.plain-text' }); return true;
}
