// Datenformat-Übernahme und Kunden-Zuordnung (ohne Expo-Abhängigkeiten, damit testbar)
import { vorlageVon } from './drucker-vorlagen.ts';
import { standardTeile } from './seed.ts';
import { spulenAusText } from './stock.ts';
import type { Data, Kunde, Order } from './types.ts';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** Erledigt = kann ins Archiv */
export const erledigt = (o: Order) => o.status === 'Bezahlt' || o.status === 'Abgelehnt' || o.status === 'Eigenbedarf';
/** Jahr eines Auftrags für den Jahresabschluss: Zahldatum, sonst Auftragsdatum */
export const auftragsJahr = (o: Order) => Number((o.bezahltAm ?? o.datum ?? '').slice(0, 4)) || null;

/** Jahresabschluss: erledigte Aufträge bis einschließlich jahr ins Archiv (ohne Datum zählen mit) */
export function abschliessen(orders: Order[], jahr: number): { orders: Order[]; anzahl: number } {
  let anzahl = 0;
  const out = orders.map((o) => {
    const j = auftragsJahr(o);
    if (o.archiv || !erledigt(o) || (j !== null && j > jahr)) return o;
    anzahl++;
    return { ...o, archiv: j ?? jahr };
  });
  return { orders: out, anzahl };
}

const key = (s: string) => s.trim().toLowerCase();

/** Kunde zum Namen finden oder anlegen. Gibt neue Kundenliste und den Auftrag mit kundeId zurück. */
export function mitKunde(kunden: Kunde[], o: Order): { kunden: Kunde[]; order: Order } {
  const name = o.kunde.trim();
  if (!name) return { kunden, order: { ...o, kundeId: '' } };
  const byId = kunden.find((k) => k.id === o.kundeId);
  if (byId && key(byId.name) === key(name)) return { kunden, order: o };
  const byName = kunden.find((k) => key(k.name) === key(name));
  if (byName) return { kunden, order: { ...o, kundeId: byName.id } };
  const neu: Kunde = { id: uid(), name, adresse: '', email: '', telefon: '', notiz: '' };
  return { kunden: [...kunden, neu], order: { ...o, kundeId: neu.id } };
}

/** Ältere Stände (alte App-Version oder alte Sicherung) auf das aktuelle Format bringen */
export function migrateData(raw: any): Data {
  const d = { ...raw };
  if (!d.version || d.version < 2) {
    d.settings = { warnGramm: 200, abbuchenBei: 'Bezahlt', ...d.settings };
    d.materials = (d.materials ?? []).map((m: any) => {
      const { spulen, restGramm, farben, ...rest } = m;
      return {
        link: '',
        mindestGramm: null,
        ...rest,
        spools: m.spools ?? spulenAusText(farben ?? '', spulen ?? null, restGramm ?? null, uid),
      };
    });
    d.orders = (d.orders ?? []).map((o: any) => ({ spool1Id: '', spool2Id: '', abgebucht: null, ...o }));
    d.version = 2;
  }
  if (d.version < 3) {
    d.printers = (d.printers ?? []).map((p: any) => ({ amsAnzahl: p.bambuKennung === 'N6' ? 1 : 0, doppelDuese: p.bambuKennung === 'N6', ...p }));
    d.extraItems = (d.extraItems ?? []).map((e: any) => ({ bestand: null, mindestBestand: null, link: '', ...e }));
    const x2d = d.printers.find((p: any) => p.doppelDuese)?.id;
    d.teile = d.teile ?? (x2d ? standardTeile(x2d) : standardTeile('').filter((t) => t.art === 'platte'));
    let kunden: Kunde[] = d.kunden ?? [];
    d.orders = (d.orders ?? []).map((o: any) => {
      const { mat1Id, gramm1, spool1Id, mat2Id, gramm2, spool2Id, ...rest } = o;
      const filamente = [
        { materialId: mat1Id ?? '', spoolId: spool1Id ?? '', gramm: gramm1 ?? null },
        { materialId: mat2Id ?? '', spoolId: spool2Id ?? '', gramm: gramm2 ?? null },
      ].filter((f, i) => i === 0 || f.materialId || f.gramm);
      const res = mitKunde(kunden, { kundeId: '', duesen: [], platteId: '', extrasAbgebucht: null, fehldrucke: [], archiv: null, filamente, ...rest } as Order);
      kunden = res.kunden;
      return res.order;
    });
    d.kunden = kunden;
    d.version = 3;
  }
  // Werkzeugwechsler (P3C, H3C) aus der Vorlage, solange am Drucker noch nichts eingestellt ist
  d.printers = (d.printers ?? []).map((p: any) => {
    const w = p.werkzeuge === undefined ? vorlageVon(p)?.werkzeuge : undefined;
    return w ? { ...p, werkzeuge: w, doppelDuese: false } : p;
  });
  return d as Data;
}

