// Sprache und Währung. Texte stehen direkt im Code in beiden Sprachen: tr('Deutsch', 'English').
// Die Sprache kommt aus den Einstellungen; beim Wechsel baut _layout.tsx die Oberfläche neu auf.
// Ohne Expo-Abhängigkeiten, damit Rechenweg und Tests (npm run verify) es nutzen können.

export type Sprache = 'de' | 'en';
export const SPRACHEN: { value: Sprache; label: string }[] = [
  { value: 'de', label: 'Deutsch' },
  { value: 'en', label: 'English' },
];

/**
 * Die gängigsten Währungen. Es wird nichts umgerechnet, die Währung bestimmt nur Zeichen und Schreibweise.
 * vorne: Zeichen steht im Englischen vor dem Betrag (im Deutschen immer dahinter), ohneCent: keine Nachkommastellen üblich.
 */
const WAEHRUNG_INFO: { code: string; symbol: string; de: string; en: string; vorne?: boolean; ohneCent?: boolean }[] = [
  { code: 'EUR', symbol: '€', de: 'Euro', en: 'Euro', vorne: true },
  { code: 'USD', symbol: '$', de: 'US-Dollar', en: 'US dollar', vorne: true },
  { code: 'GBP', symbol: '£', de: 'Britisches Pfund', en: 'British pound', vorne: true },
  { code: 'CHF', symbol: 'CHF', de: 'Schweizer Franken', en: 'Swiss franc' },
  { code: 'CAD', symbol: 'CA$', de: 'Kanadischer Dollar', en: 'Canadian dollar', vorne: true },
  { code: 'AUD', symbol: 'A$', de: 'Australischer Dollar', en: 'Australian dollar', vorne: true },
  { code: 'NZD', symbol: 'NZ$', de: 'Neuseeland-Dollar', en: 'New Zealand dollar', vorne: true },
  { code: 'PLN', symbol: 'zł', de: 'Polnischer Złoty', en: 'Polish złoty' },
  { code: 'CZK', symbol: 'Kč', de: 'Tschechische Krone', en: 'Czech koruna' },
  { code: 'HUF', symbol: 'Ft', de: 'Ungarischer Forint', en: 'Hungarian forint', ohneCent: true },
  { code: 'RON', symbol: 'lei', de: 'Rumänischer Leu', en: 'Romanian leu' },
  { code: 'SEK', symbol: 'kr', de: 'Schwedische Krone', en: 'Swedish krona' },
  { code: 'DKK', symbol: 'kr', de: 'Dänische Krone', en: 'Danish krone' },
  { code: 'NOK', symbol: 'kr', de: 'Norwegische Krone', en: 'Norwegian krone' },
  { code: 'TRY', symbol: '₺', de: 'Türkische Lira', en: 'Turkish lira', vorne: true },
  { code: 'JPY', symbol: '¥', de: 'Japanischer Yen', en: 'Japanese yen', vorne: true, ohneCent: true },
  { code: 'CNY', symbol: 'CN¥', de: 'Chinesischer Yuan', en: 'Chinese yuan', vorne: true },
  { code: 'KRW', symbol: '₩', de: 'Südkoreanischer Won', en: 'South Korean won', vorne: true, ohneCent: true },
  { code: 'INR', symbol: '₹', de: 'Indische Rupie', en: 'Indian rupee', vorne: true },
  { code: 'SGD', symbol: 'S$', de: 'Singapur-Dollar', en: 'Singapore dollar', vorne: true },
  { code: 'HKD', symbol: 'HK$', de: 'Hongkong-Dollar', en: 'Hong Kong dollar', vorne: true },
  { code: 'BRL', symbol: 'R$', de: 'Brasilianischer Real', en: 'Brazilian real', vorne: true },
  { code: 'MXN', symbol: 'MX$', de: 'Mexikanischer Peso', en: 'Mexican peso', vorne: true },
  { code: 'ZAR', symbol: 'R', de: 'Südafrikanischer Rand', en: 'South African rand', vorne: true },
];
export const WAEHRUNGEN = WAEHRUNG_INFO.map((w) => w.code);
const SYMBOL: Record<string, string> = Object.fromEntries(WAEHRUNG_INFO.map((w) => [w.code, w.symbol]));
const VORNE = new Set(WAEHRUNG_INFO.filter((w) => w.vorne).map((w) => w.code));
const OHNE_CENT = new Set(WAEHRUNG_INFO.filter((w) => w.ohneCent).map((w) => w.code));
/** Auswahlliste für Einstellungen und Einführung: "Euro (€)" */
export const waehrungOptionen = () =>
  WAEHRUNG_INFO.map((w) => ({ value: w.code, label: `${sprache === 'en' ? w.en : w.de} (${w.symbol === w.code ? w.code : `${w.symbol}, ${w.code}`})` }));
/** Yen, Won, Forint: Beträge ohne Nachkommastellen */
export const ohneCent = () => OHNE_CENT.has(waehrung);

let sprache: Sprache = 'de';
let waehrung = 'EUR';

export function setSprache(s: Sprache | undefined, w?: string) {
  sprache = s === 'en' ? 'en' : 'de';
  waehrung = w && SYMBOL[w] ? w : 'EUR';
}
export const getSprache = () => sprache;
export const englisch = () => sprache === 'en';

/** Text in der eingestellten Sprache */
export const tr = (de: string, en: string) => (sprache === 'en' ? en : de);

/** Zahlen- und Datumsformat */
/** Region des Systems, z. B. "US" – entscheidet im Englischen über das Datumsformat */
const REGION = (() => {
  try {
    const l = String((globalThis as any).navigator?.language ?? Intl.DateTimeFormat().resolvedOptions().locale ?? '');
    return l.split('-')[1]?.toUpperCase() ?? '';
  } catch {
    return '';
  }
})();

/** Englisch mit US-Region: Datum als Monat/Tag/Jahr */
export const usDatum = () => sprache === 'en' && REGION === 'US';

export const locale = () => (sprache === 'en' ? (REGION === 'US' ? 'en-US' : 'en-GB') : 'de-DE');

/** Währungssymbol für Feld-Einheiten, z. B. "€" oder "£" */
export const cur = () => SYMBOL[waehrung] ?? '€';
/** Währungszeichen steht vor der Zahl (Englisch, z. B. €12.50) */
export const symbolVorne = () => sprache === 'en' && VORNE.has(waehrung);
/** Betrag mit Währung: "12,50 €" bzw. "€12.50" */
export const geld = (zahl: string) => {
  const s = cur();
  if (sprache === 'en' && VORNE.has(waehrung)) return `${s}${zahl}`.replace(`${s}-`, `-${s}`);
  return `${zahl} ${s}`;
};

/** Sprache des Systems (für den ersten Start der Weitergabe-Fassung) */
export function systemSprache(): Sprache {
  try {
    const l = (globalThis as any).navigator?.language ?? Intl.DateTimeFormat().resolvedOptions().locale ?? 'de';
    return String(l).toLowerCase().startsWith('de') ? 'de' : 'en';
  } catch {
    return 'de';
  }
}

/** Währung passend zur Region des Systems (Vorschlag für den ersten Start) */
export function systemWaehrung(): string {
  try {
    const l = String((globalThis as any).navigator?.language ?? Intl.DateTimeFormat().resolvedOptions().locale ?? 'de-DE');
    const region = l.split('-')[1]?.toUpperCase() ?? '';
    const map: Record<string, string> = {
      CH: 'CHF', LI: 'CHF', GB: 'GBP', US: 'USD', CA: 'CAD', AU: 'AUD', NZ: 'NZD', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', SE: 'SEK', DK: 'DKK', NO: 'NOK',
      TR: 'TRY', JP: 'JPY', CN: 'CNY', KR: 'KRW', IN: 'INR', SG: 'SGD', HK: 'HKD', BR: 'BRL', MX: 'MXN', ZA: 'ZAR',
    };
    return map[region] ?? 'EUR';
  } catch {
    return 'EUR';
  }
}

/** Status und Auswahlwerte sind intern deutsch gespeichert – nur die Anzeige wird übersetzt */
const ANZEIGE: Record<string, string> = {
  Angebot: 'Quote',
  Auftrag: 'Order',
  Bezahlt: 'Paid',
  Abgelehnt: 'Declined',
  Eigenbedarf: 'Own use',
  'ohne Zahldatum': 'no payment date',
  Gesamt: 'All time',
  Edelstahl: 'Stainless steel',
  Gehärtet: 'Hardened',
  'Gehärteter Stahl': 'Hardened steel',
  Messing: 'Brass',
  Wolframkarbid: 'Tungsten carbide',
};
export const anzeige = (wert: string) => (sprache === 'en' ? (ANZEIGE[wert] ?? wert) : wert);
