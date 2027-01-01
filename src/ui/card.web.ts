import { getLang, tr } from '../i18n';
import type { CardSpec } from './card';
import { drawMove, moveBox, moveKey } from './moves';
import { nodesToSvg } from './svg';
import { FigureKind, look, Skin } from './theme';
export type { CardSpec } from './card';

export const canCard = true;
const [W, H] = [1080, 1350];
const INK = '#1B2140'; const SOFT = '#555E80';
/** Always in light colors, so it looks the same to whoever gets it. */
export async function drawCard(spec: CardSpec, who: { skin: string; figure: string }): Promise<File | null> {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const g = canvas.getContext('2d'); if (!g) return null;
  const [BLACK, BOLD, BODY] = ['Roboto_900Black', 'Roboto_700Bold', 'Roboto_400Regular'];
  const type = (size: number, family: string, color: string) => { g.font = `${getLang() === 'zh' && family !== BODY ? '700 ' : ''}${size}px ${family}, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", sans-serif`; g.fillStyle = color; };
  const disc = (x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  const panel = (x: number, y: number, w: number, h: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
  /** Shrinks one line until it fits. */
  const fit = (text: string, x: number, y: number, max: number, size: number, family: string, color: string) => { let s = size; type(s, family, color); while (g.measureText(text).width > max && s > 20) type(s -= 2, family, color); g.fillText(text, x, y); };

  g.fillStyle = '#FFE0D2'; g.fillRect(0, 0, W, H); disc(790, 430, 330, '#FFB99C');
  g.fillStyle = '#FFCDB8'; g.beginPath(); g.moveTo(0, 790); g.quadraticCurveTo(W / 2, 740, W, 785); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  const box = moveBox(spec.figure); const k = Math.min(620 / box[2], 640 / box[3]); const [fw, fh] = [box[2] * k, box[3] * k];
  const svg = nodesToSvg(drawMove(spec.figure, moveKey(spec.figure), look(who.skin as Skin, 'light', who.figure as FigureKind)).nodes, box, Math.round(fw), Math.round(fh));
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try { const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error("The picture couldn't be made.")); img.src = url; }); g.drawImage(img, Math.min(W - fw - 30, 790 - fw / 2), 805 - fh, fw, fh); } finally { URL.revokeObjectURL(url); }
  g.textBaseline = 'alphabetic'; fit(tr('Good Habits'), 70, 118, 500, 40, BOLD, SOFT);
  // The title may take two lines beside the figure.
  const title = tr(spec.title); type(92, BLACK, INK); const words = /\s/.test(title) ? title.split(' ') : [...title]; const gap = /\s/.test(title) ? ' ' : ''; const rows: string[] = []; for (const w of words) { const last = rows[rows.length - 1]; if (last !== undefined && g.measureText(last + gap + w).width < 440) rows[rows.length - 1] = last + gap + w; else rows.push(w); }
  rows.slice(0, 3).forEach((t, i) => fit(t, 70, 235 + i * 98, 470, 92, BLACK, INK));
  const n = spec.stats.length; const lines = spec.lines.slice(0, n ? 3 : 5); const tall = 92 + (n ? 150 : 0) + (lines.length ? (spec.heading ? 64 : 0) + lines.length * 58 : 0);
  panel(50, 830, W - 100, tall, 56, '#FFFFFF'); const each = (W - 180) / Math.max(1, n);
  spec.stats.forEach((s, i) => { fit(tr(s.big), 90 + i * each, 940, each - 24, 80, BLACK, '#2B50B8'); fit(tr(s.small), 90 + i * each, 988, each - 24, 32, BODY, SOFT); });
  let y = n ? 1072 : 920; if (spec.heading && lines.length) { fit(tr(spec.heading), 90, y, W - 180, 42, BOLD, INK); y += 62; }
  lines.forEach((t) => { fit(tr(t), 90, y, W - 180, 42, BODY, INK); y += 58; });
  // So whoever gets it can find the app.
  const where = new URL('.', document.baseURI); fit((where.host + where.pathname).replace(/\/$/, ''), 70, H - 32, W - 140, 30, BOLD, SOFT);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png')); return blob && new File([blob], 'good-habits.png', { type: 'image/png' });
}
