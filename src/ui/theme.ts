/** Two color sets with the same names. Every screen uses these names, never a raw color. */
const light = {
  bg: '#F7F9FF', card: '#FFFFFF', ink: '#1D2440', soft: '#4C5675', line: '#DFE5F5', wash: '#EBF0FC',
  primary: '#2A50B8', onPrimary: '#FFFFFF', good: '#1A6441', onGood: '#FFFFFF', fix: '#A83210', fixWash: '#FFD9CE', violet: '#5A43A6', coral: '#FF7D5C',
  sky: '#D9E6FF', sky2: '#BCD2FF', sky3: '#C3D6FB', peach: '#FFE3D6', peach2: '#FFB89C', peach3: '#FFCDB8',
  mint: '#CDEFDC', mint2: '#AEE2C6', mint3: '#9FD8BA', butter: '#FFEDB8', butter2: '#FFD978', butter3: '#FFE08F', lilac: '#E6DEFC', lilac2: '#D5C9F8', lilac3: '#C2B2F2',
  leaf: '#7CC3A0', leaf2: '#549F7E', mat: '#8FB2F5', mat2: '#6F95E3',
};
export type Palette = typeof light;
/** Dark mode keeps each moment's color but moves it to a deep version, so nothing glows in a dim room. */
const dark: Palette = {
  bg: '#101424', card: '#1B2138', ink: '#EEF1FF', soft: '#B4BDDB', line: '#2C3452', wash: '#262D49',
  primary: '#9DB8FF', onPrimary: '#10204F', good: '#7FD9AC', onGood: '#0C2B1D', fix: '#FFAE97', fixWash: '#55291D', violet: '#C0B1F8', coral: '#FF8E70',
  sky: '#1F2D57', sky2: '#33488A', sky3: '#283A6E', peach: '#3B2136', peach2: '#8A3F55', peach3: '#5C2F49',
  mint: '#12322F', mint2: '#1F6558', mint3: '#1A4B45', butter: '#2B2A3C', butter2: '#C08A2B', butter3: '#46425A', lilac: '#2E2752', lilac2: '#4F4389', lilac3: '#3D346C',
  leaf: '#4E9A78', leaf2: '#357458', mat: '#5B7ACB', mat2: '#435FA8',
};
export type Mode = 'light' | 'dark';
export const PALETTES: Record<Mode, Palette> = { light, dark };
let mode: Mode = 'light';
/** Set once at the top of each render. Everything below reads the new colors as it draws. */
export const setMode = (m: Mode) => { mode = m; };
export const getMode = () => mode;
export const C = new Proxy(light, { get: (_, k) => PALETTES[mode][k as keyof Palette] }) as Palette;

export type Skin = 'pale' | 'tan' | 'brown' | 'deep';
const SKINS: Record<Skin, [string, string, string]> = { pale: ['#FADFB8', '#EBC593', '#DFB680'], tan: ['#E2AE7C', '#CB9160', '#BC8353'], brown: ['#C07C55', '#A5633F', '#99593A'], deep: ['#8A5438', '#6F4029', '#643923'] };
export const SKIN_NAMES: Record<Skin, string> = { pale: 'Pale', tan: 'Tan', brown: 'Brown', deep: 'Deep' };
/** Both figures share every joint and movement. Only the build, hair and clothes differ. */
export type FigureKind = 'woman' | 'man';
export const FIGURE_NAMES: Record<FigureKind, string> = { woman: 'Woman', man: 'Man' };
export type Look = { man: boolean; skin: string; skin2: string; far: string; hair: string; hair2: string; top: string; top2: string; leg: string; leg2: string; legFar: string; shoe: string; shoeFar: string; sole: string; soleFar: string; eye: string; metal: string; metal2: string; metal3: string };
export function look(skin: Skin, m: Mode = mode, figure: FigureKind = 'woman'): Look {
  const [a, b, c] = SKINS[skin];
  const man = figure === 'man'; const shirt = !man ? {} : m === 'light' ? { top: '#12876F', top2: '#0D6E5A' } : { top: '#3CC7A6', top2: '#2BA488' };
  const base = { man, skin: a, skin2: b, far: c, top: '#FF7D5C', top2: '#E8613F', shoe: '#FFFFFF', shoeFar: '#DFE4F2', sole: '#FFB39C', soleFar: '#E89C86', eye: '#1D2440', ...shirt };
  // On dark grounds her hair, leggings and weights are lighter, or they would disappear.
  return m === 'light'
    ? { ...base, hair: '#3B2723', hair2: '#5A3F38', leg: '#2F4B95', leg2: '#243A78', legFar: '#1F3268', metal: '#1D2440', metal2: '#3B4670', metal3: '#8F9BBD' }
    : { ...base, hair: '#74503F', hair2: '#94705D', leg: '#7093EC', leg2: '#5375CF', legFar: '#4460B0', metal: '#A9B5DC', metal2: '#7F8CBB', metal3: '#DDE4FA' };
}
