// Filament-Bibliothek: Hersteller, Materialtypen, Sorten und Farbpaletten.
// Daten aus Bambu Studio und SpoolmanDB, erzeugt mit `node scripts/filament-katalog.mjs`.
import katalog from './filament-katalog.json';
import parameterKatalog from './filament-parameter.json';
import type { DruckParameter, Klasse, Material, Spool } from './types';

type Eintrag = [name: string, hex: string, code?: string];
const K = katalog as unknown as {
  stand: string;
  typen: string[];
  hersteller: string[];
  sorten: Record<string, Record<string, string[]>>;
  profile: Record<string, Record<string, string>>;
  farben: Record<string, Record<string, Eintrag[]>>;
};

export const KATALOG_STAND = K.stand;
export const HERSTELLER = K.hersteller;
export const TYPEN = K.typen;

export interface Farbe {
  name: string;
  hex: string[]; // '#RRGGBB' (oder '#RRGGBBAA'), mehrere bei Verlauf/Mehrfarbe
  code?: string; // Farbcode des Herstellers (Bambu Lab, z. B. 10101)
}
export interface Palette {
  titel: string;
  farben: Farbe[];
}

const toFarbe = ([name, hex, code]: Eintrag): Farbe => ({ name, hex: hex.split(',').map((h) => `#${h}`), ...(code ? { code } : {}) });

/** Grundfarben für Hersteller ohne eigene Palette (Hex-Codes von Bambu PLA Basic) */
export const STANDARD_FARBEN: Farbe[] = (
  [
    ['Weiß', 'FFFFFF'],
    ['Beige', 'F7E6DE'],
    ['Gelb', 'F4EE2A'],
    ['Orange', 'FF6A13'],
    ['Rot', 'C12E1F'],
    ['Pink', 'F55A74'],
    ['Magenta', 'EC008C'],
    ['Lila', '5E43B7'],
    ['Blau', '0A2989'],
    ['Hellblau', '0086D6'],
    ['Türkis', '00B1B7'],
    ['Hellgrün', 'BECF00'],
    ['Grün', '00AE42'],
    ['Dunkelgrün', '164B35'],
    ['Olivgrün', '5A6D3D'],
    ['Braun', '9D432C'],
    ['Holz', 'C2B29A'],
    ['Gold', 'E4BD68'],
    ['Silber', 'A6A9AA'],
    ['Hellgrau', 'D1D3D5'],
    ['Grau', '8E9089'],
    ['Dunkelgrau', '545454'],
    ['Schwarz', '000000'],
    ['Transparent', 'FFFFFF40'],
  ] as Eintrag[]
).map(toFarbe);

/** Gleiche Bezeichnung ohne Groß-/Kleinschreibung, Leer- und Sonderzeichen */
const k = (s: string) => s.toLowerCase().replace(/\+/g, 'plus').replace(/[^a-z0-9äöüß]/g, '');
const wort = (typ: string) => new RegExp(`(^|[^A-Z0-9])${typ.replace(/[+]/g, '\\+')}($|[^A-Z0-9])`, 'i');

/** Typ → Klasse für die Kalkulation (Strom, Ausschuss) */
export function klasseVonTyp(typ: string): Klasse | '' {
  const t = typ.toUpperCase();
  if (!t) return '';
  if (/^(PLA|PVA|BVOH|PHA)/.test(t)) return 'PLA';
  if (/^(PETG|PCTG|PET|PE|PP(-|$))/.test(t)) return 'PETG';
  if (/^(TPU|TPE|EVA)/.test(t)) return 'TPU';
  if (/^(ABS|ASA|PC|PA|PPA|PPS|HIPS)/.test(t)) return 'ASA/ABS';
  return '';
}

export const herstellerName = (h: string) => (h === 'Generic' ? 'Generic (ohne Marke)' : h);

/** Sorten (Produktlinien) eines Herstellers für einen Typ */
export const sortenVon = (hersteller: string, typ: string): string[] => K.sorten[hersteller]?.[typ] ?? [];

/** Typen, die ein Hersteller laut Katalog führt (für die Sortierung der Auswahl) */
export const typenVon = (hersteller: string): string[] => Object.keys(K.sorten[hersteller] ?? {});

/** Vorschlag für den Materialnamen, wie das Profil in Bambu Studio heißt */
export function namensVorschlag(hersteller: string, typ: string, sorte: string): string {
  if (sorte && K.profile[hersteller]?.[sorte]) return K.profile[hersteller][sorte];
  const teil = sorte || typ;
  if (!hersteller) return teil;
  const kurz = hersteller === 'Bambu Lab' ? 'Bambu' : hersteller;
  return teil.toLowerCase().startsWith(kurz.toLowerCase()) ? teil : `${kurz} ${teil}`.trim();
}

/** Typ aus Material: gespeichert, sonst aus dem Namen oder der Klasse geraten */
export function typVon(m: Pick<Material, 'name' | 'klasse' | 'typ'>): string {
  if (m.typ) return m.typ;
  const treffer = [...TYPEN].sort((a, b) => b.length - a.length).find((t) => wort(t).test(m.name));
  if (treffer) return treffer;
  return m.klasse === 'ASA/ABS' ? 'ASA' : m.klasse || '';
}

/** Sorte aus Material: gespeichert, sonst über den Namen (z. B. „Bambu PLA Basic“ → „PLA Basic“) */
export function sorteVon(m: Pick<Material, 'name' | 'klasse' | 'typ' | 'sorte' | 'hersteller'>): string {
  if (m.sorte !== undefined) return m.sorte;
  const typ = typVon(m);
  const h = katalogHersteller(m.hersteller);
  const name = k(m.name);
  return sortenVon(h, typ).find((s) => k(namensVorschlag(h, typ, s)) === name || k(s) === name) ?? '';
}

/** Hersteller im Katalog mit gleicher Schreibweise finden („sunlu“ → „SUNLU“) */
export const katalogHersteller = (h: string) => HERSTELLER.find((x) => k(x) === k(h)) ?? h;

/**
 * Farbpaletten zum Material: zuerst die gewählte Sorte, dann die übrigen Sorten desselben Typs,
 * dann die anderen Sorten des Herstellers. `alle` = auch andere Typen.
 */
export function palettenVon(m: Pick<Material, 'name' | 'klasse' | 'typ' | 'sorte' | 'hersteller'>): { haupt: Palette[]; weitere: Palette[] } {
  const h = katalogHersteller(m.hersteller);
  const f = K.farben[h] ?? {};
  const typ = typVon(m);
  const sorte = sorteVon(m);
  const zuTyp = new Set(sortenVon(h, typ));
  const p = (titel: string): Palette => ({ titel, farben: f[titel].map(toFarbe) });
  const namen = Object.keys(f);
  const eigene = namen.filter((s) => k(s) === k(sorte));
  const gleicherTyp = namen.filter((s) => zuTyp.has(s) && !eigene.includes(s));
  const rest = namen.filter((s) => !eigene.includes(s) && !gleicherTyp.includes(s));
  // ohne Sorte: alle Linien des Typs vorn; mit Sorte: nur die eigene vorn
  const haupt = eigene.length ? eigene : gleicherTyp;
  const weitere = eigene.length ? [...gleicherTyp, ...rest] : rest;
  return { haupt: haupt.map(p), weitere: weitere.map(p) };
}

/** Farbe für die Anzeige: gespeicherte Hex-Codes, sonst über den Farbnamen aus Palette oder Grundfarben */
export function spulenHex(m: Pick<Material, 'name' | 'klasse' | 'typ' | 'sorte' | 'hersteller'> | undefined, s: Pick<Spool, 'farbe' | 'hex'> | undefined): string[] | null {
  if (!s) return null;
  if (s.hex?.length) return s.hex;
  const name = k(s.farbe.replace(/\(.*\)/, ''));
  if (!name) return null;
  if (m) {
    const { haupt, weitere } = palettenVon(m);
    for (const p of [...haupt, ...weitere]) {
      const hit = p.farben.find((f) => k(f.name) === name);
      if (hit) return hit.hex;
    }
  }
  const std = STANDARD_FARBEN.find((f) => k(f.name) === name) ?? SYNONYME.find(([n]) => k(n) === name)?.[1];
  return std ? std.hex : null;
}

const std = (n: string) => STANDARD_FARBEN.find((f) => f.name === n)!;
const SYNONYME: [string, Farbe][] = [
  ['Weiss', std('Weiß')],
  ['White', std('Weiß')],
  ['Black', std('Schwarz')],
  ['Grey', std('Grau')],
  ['Gray', std('Grau')],
  ['Red', std('Rot')],
  ['Blue', std('Blau')],
  ['Green', std('Grün')],
  ['Yellow', std('Gelb')],
  ['Violett', std('Lila')],
  ['Purple', std('Lila')],
  ['Rosa', std('Pink')],
  ['Brown', std('Braun')],
  ['Eiche', std('Holz')],
  ['Oliv', std('Olivgrün')],
  ['Gelbgrün', std('Hellgrün')],
  ['Natur', std('Transparent')],
  ['Klar', std('Transparent')],
];

/** Spule eines Auftrags-Slots: die gewählte, sonst die automatische wie beim Abbuchen (angebrochene mit kleinstem Rest zuerst) */
export function slotSpule(m: Material | undefined, spoolId: string): Spool | undefined {
  if (!m) return undefined;
  return m.spools.find((s) => s.id === spoolId) ?? [...m.spools].filter((s) => s.restGramm > 0 && !s.fremd).sort((a, b) => a.restGramm - b.restGramm)[0];
}

/** '#abc', 'abc123', '#ABC123FF' → '#ABC123' (oder mit Alpha), sonst null */
export function hexNorm(s: string): string | null {
  let x = s.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{3}$/.test(x)) x = x.replace(/./g, (c) => c + c);
  if (/^[0-9A-F]{8}$/.test(x) && x.endsWith('FF')) x = x.slice(0, 6);
  return /^[0-9A-F]{6}([0-9A-F]{2})?$/.test(x) ? `#${x}` : null;
}

/* ---------- Druckparameter: Herstellerangaben aus Bambu Studio, eigene Kalibrierung überschreibt ---------- */

const PARAM = (parameterKatalog as unknown as { stand: string; profile: Record<string, DruckParameter> }).profile;
export const PARAMETER_STAND = (parameterKatalog as unknown as { stand: string }).stand;
const paramKeys = new Map(Object.keys(PARAM).map((name) => [k(name), name]));

/** Herstellerangaben zum Material: passendes Bambu-Studio-Profil, sonst das allgemeine Profil des Typs („Generic PLA“) */
export function herstellerParameter(m: Pick<Material, 'name' | 'klasse' | 'typ' | 'sorte' | 'hersteller'>): { werte: DruckParameter; profil: string; allgemein: boolean } | null {
  const typ = typVon(m);
  const kandidaten = [m.name, namensVorschlag(katalogHersteller(m.hersteller), typ, sorteVon(m))];
  for (const c of kandidaten) {
    const name = paramKeys.get(k(c));
    if (name) return { werte: PARAM[name], profil: name, allgemein: false };
  }
  const allg = paramKeys.get(k(`Generic ${typ}`));
  return allg ? { werte: PARAM[allg], profil: allg, allgemein: true } : null;
}

/** Wert, der gilt: eigene Kalibrierung vor Herstellerangabe */
export function parameterWert(m: Material, key: keyof DruckParameter): { wert: number | null; eigen: boolean } {
  const eigen = m.parameter?.[key];
  if (typeof eigen === 'number') return { wert: eigen, eigen: true };
  const h = herstellerParameter(m)?.werte[key];
  return { wert: typeof h === 'number' ? h : null, eigen: false };
}

/* ---------- UVP (ab 1.4.2): Herstellerpreis je kg aus dem Bambu-Studio-Profil (filament_cost) ---------- */

const UVP = (parameterKatalog as unknown as { uvp?: Record<string, number> }).uvp ?? {};
export const UVP_STAND = (parameterKatalog as unknown as { uvpStand?: string }).uvpStand ?? '';
const uvpKeys = new Map(Object.keys(UVP).map((name) => [k(name), name]));

/** UVP je kg für das Material (genaues Profil des Herstellers, kein allgemeines), sonst null */
export function uvpVon(m: Pick<Material, 'name' | 'klasse' | 'typ' | 'sorte' | 'hersteller'>): { kg: number; profil: string } | null {
  for (const c of [m.name, namensVorschlag(katalogHersteller(m.hersteller), typVon(m), sorteVon(m))]) {
    const name = uvpKeys.get(k(c));
    if (name) return { kg: UVP[name], profil: name };
  }
  return null;
}

/** Material mit aktueller UVP (wird beim Laden und Sichern gesetzt, damit die Rechnung ohne Katalog auskommt) */
export const mitUvpWert = <T extends Material>(m: T): T => {
  const kg = uvpVon(m)?.kg ?? null;
  return (m.uvpKg ?? null) === kg ? m : { ...m, uvpKg: kg };
};
