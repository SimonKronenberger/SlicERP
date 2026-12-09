import { geld, locale, ohneCent, usDatum } from './i18n.ts';

/** Betrag in der eingestellten Währung (Name bleibt eur, auch bei £ oder $) */
export const eur = (v: number | null | undefined, digits = 2) => {
  if (typeof v !== 'number' || !isFinite(v)) return '–';
  const d = digits === 2 && ohneCent() ? 0 : digits; // Yen, Won, Forint ohne Nachkommastellen; feinere Angaben (z. B. je Gramm) bleiben
  return geld(v.toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }));
};

export const num = (v: number | null | undefined, max = 2) =>
  typeof v === 'number' && isFinite(v) ? v.toLocaleString(locale(), { maximumFractionDigits: max }) : '';

export const pct = (v: number | null | undefined, max = 1) =>
  typeof v === 'number' && isFinite(v) ? (v * 100).toLocaleString(locale(), { maximumFractionDigits: max }) + ' %' : '–';

export const hours = (h: number) => {
  const total = Math.round(h * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return mm ? `${hh} h ${mm} min` : `${hh} h`;
};

const englisch = () => locale() !== 'de-DE';

/** ISO yyyy-mm-dd → dd.mm.yyyy (englisch dd/mm/yyyy, USA mm/dd/yyyy) */
export const date = (iso: string | null | undefined) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (usDatum()) return `${m}/${d}/${y}`;
  return englisch() ? `${d}/${m}/${y}` : `${d}.${m}.${y}`;
};

/** dd.mm.yyyy, dd/mm/yyyy (USA mm/dd/yyyy) oder d.m.yy → ISO, sonst null */
export const parseDate = (text: string): string | null => {
  const m = text.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/);
  if (!m) return null;
  const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
  const [tag, monat] = usDatum() ? [+m[2], +m[1]] : [+m[1], +m[2]];
  const dt = new Date(y, monat - 1, tag);
  if (dt.getMonth() !== monat - 1 || dt.getDate() !== tag) return null;
  return `${y}-${String(monat).padStart(2, '0')}-${String(tag).padStart(2, '0')}`;
};

export const addDays = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

/**
 * "1,5" oder "1.5" → 1.5, leer → null. Tausendertrenner werden erkannt:
 * "1.234,5" / "1,234.5" (beide Zeichen: das letzte ist das Komma), "1.000" (deutsch) bzw. "1,000" (englisch) → 1000.
 */
export const parseNum = (text: string): number | null => {
  let t = text.trim().replace(/[\s']/g, '');
  const komma = t.lastIndexOf(',');
  const punkt = t.lastIndexOf('.');
  if (komma >= 0 && punkt >= 0) t = komma > punkt ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (/^-?[1-9]\d{0,2}([.,]\d{3})+$/.test(t) && (englisch() ? komma >= 0 : punkt >= 0)) t = t.replace(/[.,]/g, '');
  else t = t.replace(',', '.');
  if (t === '' || t === '-') return null;
  const v = Number(t);
  return isFinite(v) ? v : null;
};

/** Zahl für Eingabefelder: deutsch mit Komma, englisch mit Punkt */
export const numText = (v: number | null | undefined) =>
  typeof v === 'number' && isFinite(v) ? (englisch() ? String(v) : String(v).replace('.', ',')) : '';

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
