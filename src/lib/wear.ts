// Stundenzähler für Düsen und Druckplatten
import { tr } from './i18n.ts';
import { druckDaten, werkzeuge } from './calc.ts';
import { verbraucht } from './stock.ts';
import type { Data, Material, Order, Printer, Verschleissteil } from './types';

const n = (v: number | null | undefined) => (typeof v === 'number' && isFinite(v) ? v : 0);


const nutzt = (o: Order, t: Verschleissteil) => (t.art === 'duese' ? (o.duesen ?? []).includes(t.id) : o.platteId === t.id);

/**
 * Laufzeit eines Teils: Startwert + gedruckte Aufträge (ab dem Status, bei dem auch Filament abgebucht wird)
 * + Fehldrucke dieser Aufträge (die zählen immer, weil sie wirklich gedruckt wurden).
 */
export function laufzeit(t: Verschleissteil, data: Data) {
  let auftraege = 0;
  let fehldrucke = 0;
  let anzahl = 0;
  let abrasiv = 0;
  // Sammeldruck: jeder Auftrag trägt seinen Anteil, zusammen ergibt das die Druckzeit der Platte
  const druckH = (o: Order) => druckDaten(o, data).druckH;
  for (const o of data.orders) {
    if (!nutzt(o, t)) continue;
    const ab = o.filamente.some((f) => istAbrasiv(data.materials.find((m) => m.id === f.materialId)));
    if (verbraucht(o.status, data.settings)) {
      auftraege += druckH(o);
      if (ab) abrasiv += druckH(o);
      anzahl++;
    }
    for (const f of o.fehldrucke ?? []) {
      fehldrucke += n(f.minuten) / 60;
      if (f.filamente.some((x) => istAbrasiv(data.materials.find((m) => m.id === x.materialId)))) abrasiv += n(f.minuten) / 60;
    }
  }
  const gesamt = n(t.startStunden) + auftraege + fehldrucke;
  // nach einem Zurücksetzen zählt nur, was seitdem dazugekommen ist
  const reset = letzterReset(t);
  const stunden = Math.max(0, gesamt - n(reset?.stunden));
  const abrasivSeit = Math.max(0, abrasiv - n(reset?.abrasiv));
  const grenze = n(t.grenzeStunden);
  return {
    stunden,
    gesamt,
    auftraege,
    fehldrucke,
    anzahl,
    abrasiv: abrasivSeit,
    reset,
    anteil: grenze > 0 ? stunden / grenze : null,
    faellig: grenze > 0 && stunden >= grenze,
    bald: grenze > 0 && stunden >= grenze * 0.9,
  };
}

export const letzterReset = (t: Verschleissteil) => (t.resets?.length ? t.resets[t.resets.length - 1] : undefined);

/** Zähler auf 0 setzen (Düse getauscht, Platte erneuert); die bisherige Laufzeit bleibt im Verlauf */
export function zuruecksetzen(t: Verschleissteil, data: Data, am: string, notiz = ''): Verschleissteil {
  const l = laufzeit({ ...t, resets: [] }, data);
  // abrasive Stunden ohne Reset, damit der Abzug stimmt
  return { ...t, resets: [...(t.resets ?? []), { am, stunden: l.gesamt, abrasiv: l.abrasiv, notiz }] };
}

/** Abrasives Filament (Kohle-/Glasfaser, Leuchtpigmente, Metall-/Holzfüllung) verschleißt Düsen deutlich schneller */
export function istAbrasiv(m: Material | undefined) {
  if (!m) return false;
  const text = [m.typ ?? '', m.sorte ?? '', m.name].join(' ');
  return /(^|[^A-Z])(CF|GF)([^A-Z]|$)|carbon|glas|glass|glow|leucht|metal|marble|marmor|wood|holz|sparkle|galaxy/i.test(text);
}

/**
 * Richtwerte für die Wechselgrenze in Stunden. Bewusst vorsichtig und nur zur Orientierung:
 * echte Standzeiten hängen stark von Filament, Temperatur und Pflege ab.
 */
export function richtwert(t: Pick<Verschleissteil, 'art' | 'typ'>): number | null {
  if (t.art === 'duese') return ({ Messing: 300, Edelstahl: 500, 'Gehärtet': 1500 } as Record<string, number>)[t.typ] ?? null;
  return (
    ({ 'Textured PEI': 1000, 'Smooth PEI': 600, 'Cool Plate': 400, 'Cool Plate SuperTack': 600, 'Engineering Plate': 1000, 'High Temp Plate': 1000 } as Record<string, number>)[t.typ] ?? null
  );
}

export const teilName = (t: Verschleissteil) =>
  t.name || (t.art === 'duese' ? tr(`${String(t.durchmesser ?? '').replace('.', ',')} mm Düse`, `${t.durchmesser ?? ''} mm nozzle`) : t.typ || tr('Druckplatte', 'Build plate'));

/** Teile, die in den Drucker passen (leere druckerId = alle) */
export const passend = (data: Data, art: Verschleissteil['art'], druckerId: string) =>
  data.teile.filter((t) => t.art === art && t.aktiv && (!t.druckerId || t.druckerId === druckerId));

/** Anzahl Düsen, die ein Drucker gleichzeitig nutzt */
export const duesenPlaetze = (p: Printer | undefined) => (werkzeuge(p) || (p?.doppelDuese ? 2 : 1));

/** Vorschlag für einen neuen Auftrag: zuletzt genutzte Düse(n) und Platte des Druckers */
export function vorschlag(data: Data, druckerId: string): { duesen: string[]; platteId: string } {
  const letzter = [...data.orders].filter((o) => o.druckerId === druckerId).sort((a, b) => b.nr - a.nr)[0];
  const aktivIds = new Set(data.teile.filter((t) => t.aktiv).map((t) => t.id));
  const duesen = (letzter?.duesen ?? []).filter((id) => aktivIds.has(id));
  const platteId = letzter?.platteId && aktivIds.has(letzter.platteId) ? letzter.platteId : '';
  const ersteDuese = passend(data, 'duese', druckerId).find((t) => t.durchmesser === 0.4)?.id;
  const erstePlatte = passend(data, 'platte', druckerId)[0]?.id;
  return { duesen: duesen.length ? duesen : ersteDuese ? [ersteDuese] : [], platteId: platteId || erstePlatte || '' };
}
