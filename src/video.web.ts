/** Opens the phone's own picker or camera. The file stays on the phone; the page only gets a link to it. */
export function pickVideo(from: 'camera' | 'library', _seconds: number): Promise<string | null> {
  return new Promise((ok) => {
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'video/*'; if (from === 'camera') input.setAttribute('capture', 'environment');
    input.style.display = 'none'; document.body.append(input);
    const done = (uri: string | null) => { input.remove(); ok(uri); };
    input.addEventListener('change', () => { const f = input.files?.[0]; done(f ? URL.createObjectURL(f) : null); });
    input.addEventListener('cancel', () => done(null));
    input.click();
  });
}
