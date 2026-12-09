// AMS-Abgleich: welche gemeldeten AMS-Plätze passen zu den Filamenten eines Auftrags (Typ und Farbe)
import { slotSpule, spulenHex, typVon } from './filament.ts';
import { tr } from './i18n.ts';
import type { AmsSlot, Data, FilamentPos, Material, Spool } from './types.ts';

/** A1 … D4, externe Spule = „Extern“ */
export function slotName(s: Pick<AmsSlot, 'ams' | 'slot'>) {
  if (s.ams >= 254) return s.ams === 254 ? tr('Extern', 'External') : tr('Extern 2', 'External 2');
  return `${String.fromCharCode(65 + s.ams)}${s.slot + 1}`;
}

const rgb = (hex: string) => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};

/** Farbabstand 0 … 441 (RGB, euklidisch); unter ~60 wirkt es gleich, über ~120 deutlich anders */
export function farbAbstand(a: string | null | undefined, b: string | null | undefined): number | null {
  if (!a || !b || !/^#?[0-9a-f]{6}/i.test(a) || !/^#?[0-9a-f]{6}/i.test(b)) return null;
  const [x, y] = [rgb(a), rgb(b)];
  return Math.round(Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]));
}
export const FARBE_GLEICH = 60;
export const FARBE_AEHNLICH = 120;

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
/** Passt der AMS-Typ (z. B. „PLA“, „PETG“, „PLA-CF“) zum Material? */
export function typPasst(m: Pick<Material, 'name' | 'klasse' | 'typ'> | undefined, amsTyp: string) {
  if (!m || !amsTyp) return false;
  const a = norm(amsTyp);
  const t = norm(typVon(m));
  return a === t || (a.length > 2 && t.startsWith(a)) || (t.length > 2 && a.startsWith(t));
}

/** Rolle mit der nächsten Farbe (nur eigene mit Rest); keine Farbe oder zu weit weg → keine */
export function spuleNachFarbe(m: Material | undefined, hex: string | null | undefined): Spool | undefined {
  if (!m || !hex) return undefined;
  let best: { s: Spool; d: number } | undefined;
  for (const s of m.spools) {
    if (s.fremd || s.restGramm <= 0) continue;
    const d = farbAbstand(spulenHex(m, s)?.[0], hex);
    if (d !== null && (!best || d < best.d)) best = { s, d };
  }
  return best && best.d <= FARBE_AEHNLICH ? best.s : undefined;
}

export interface AmsTreffer {
  index: number; // Zeile im Auftrag
  slot?: AmsSlot;
  abstand: number | null; // Farbabstand zum Platz
  hex: string | null; // Farbe der Rolle im Auftrag
}

/**
 * Ordnet jeder Filamentzeile den passendsten AMS-Platz zu: gleicher Typ, nächste Farbe; jeder Platz höchstens einmal.
 * Zeilen ohne Material bleiben ohne Platz.
 */
export function amsAbgleich(filamente: FilamentPos[], data: Pick<Data, 'materials'>, slots: AmsSlot[]): { treffer: AmsTreffer[]; frei: AmsSlot[] } {
  const belegt = new Set<AmsSlot>();
  const treffer: AmsTreffer[] = filamente.map((f, index) => {
    const m = data.materials.find((x) => x.id === f.materialId);
    const hex = m ? (spulenHex(m, slotSpule(m, f.spoolId))?.[0] ?? null) : null;
    if (!m) return { index, abstand: null, hex };
    let best: { s: AmsSlot; d: number } | undefined;
    for (const s of slots) {
      if (s.leer || belegt.has(s) || !typPasst(m, s.typ)) continue;
      const d = farbAbstand(hex, s.hex) ?? 999;
      if (!best || d < best.d) best = { s, d };
    }
    if (best) belegt.add(best.s);
    return { index, slot: best?.s, abstand: best && best.d < 999 ? best.d : null, hex };
  });
  return { treffer, frei: slots.filter((s) => !s.leer && !belegt.has(s)) };
}

/** Kurztext für einen Treffer */
export function trefferText(t: AmsTreffer): { text: string; ok: boolean } {
  if (!t.slot) return { text: tr('nicht im AMS geladen', 'not loaded in the AMS'), ok: false };
  const name = slotName(t.slot);
  if (t.abstand === null) return { text: tr(`${name}: Typ passt, Farbe unbekannt`, `${name}: type matches, colour unknown`), ok: true };
  if (t.abstand <= FARBE_GLEICH) return { text: tr(`${name}: passt`, `${name}: matches`), ok: true };
  if (t.abstand <= FARBE_AEHNLICH) return { text: tr(`${name}: Farbe ähnlich, bitte prüfen`, `${name}: similar colour, please check`), ok: false };
  return { text: tr(`${name}: Typ passt, andere Farbe geladen`, `${name}: type matches, different colour loaded`), ok: false };
}
