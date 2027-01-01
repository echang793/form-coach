import { Node } from './figure';
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** The same figure as on screen, as SVG text that a picture can be made from. */
export function nodesToSvg(nodes: Node[], box: readonly number[], width: number, height: number): string {
  const body = nodes.map((n, i) => {
    const t = n.t ? ` transform="${esc(n.t)}"` : '';
    if (n.k === 'ellipse') return `<ellipse cx="${n.x}" cy="${n.y}" rx="${n.rx}" ry="${n.ry}" fill="${n.fill}" opacity="${n.op ?? 1}"${t}/>`;
    if (n.k === 'rect') return `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${n.r}" fill="${n.fill}"${t}/>`;
    const p = (extra: string) => `<path d="${esc(n.d)}" fill="${n.fill ?? 'none'}"${n.stroke ? ` stroke="${n.stroke}" stroke-width="${n.sw ?? 1}" stroke-linecap="round"` : ''} opacity="${n.op ?? 1}"${extra}/>`;
    return n.clip ? `<g${t}><clipPath id="c${i}"><path d="${esc(n.clip)}"/></clipPath>${p(` clip-path="url(#c${i})"`)}</g>` : p(t);
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box.join(' ')}">${body}</svg>`;
}
