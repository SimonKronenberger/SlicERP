// Bestand von Filament und Extras: abbuchen, zurückbuchen, Warnungen
import { locale, tr } from './i18n.ts';
import type { Abbuchung, Data, ExtraAbbuchung, ExtraItem, FilamentPos, Material, Order, Settings, Spool, Status } from './types';

/** Was beim Abbuchen gefehlt hat */
export type Fehlend = { id: string; art: 'material' | 'extra'; name: string; menge: number; einheit: 'g' | 'Stk' }[];
export const fehlendText = (f: Fehlend) =>
  f.map((x) => `${x.name}: ${x.menge.toLocaleString(locale(), { maximumFractionDigits: 1 })} ${x.einheit === 'Stk' ? tr('Stk', 'pcs') : x.einheit}`).join('\n');

const n = (v: number | null | undefined) => (typeof v === 'number' && isFinite(v) ? v : 0);
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Eigener Bestand (fremde Rollen, z. B. vom Kunden, zählen nicht für Mindestbestand und Reservierung) */
export const bestand = (m: Material) => r2(m.spools.filter((s) => !s.fremd).reduce((a, s) => a + Math.max(0, n(s.restGramm)), 0));
export const bestandFremd = (m: Material) => r2(m.spools.filter((s) => s.fremd).reduce((a, s) => a + Math.max(0, n(s.restGramm)), 0));
export const mindest = (m: Material, s: Settings) => (typeof m.mindestGramm === 'number' ? m.mindestGramm : n(s.warnGramm));

/** Status, bei denen das Filament als verbraucht gilt */
export const verbraucht = (status: Status, s: Settings) =>
  status === 'Bezahlt' || status === 'Eigenbedarf' || (s.abbuchenBei === 'Auftrag' && status === 'Auftrag');

/** Bedarf je Material (inkl. gewählter Spule) */
export const bedarfListe = (list: FilamentPos[]) =>
  list.filter((f) => f.materialId && n(f.gramm) > 0).map((f) => ({ materialId: f.materialId, spoolId: f.spoolId, gramm: n(f.gramm) }));
export const bedarf = (o: Order) => bedarfListe(o.filamente);

/** Kommt die Zeile von einer fremden Rolle (oder der Rolle, mit der der Auftrag bezahlt wird)? Die belastet deinen Bestand nicht. */
const ausFremd = (materials: Material[], o: Pick<Order, 'rolle'>, b: { materialId: string; spoolId: string }) =>
  !!b.spoolId && (o.rolle?.spoolId === b.spoolId || !!materials.find((m) => m.id === b.materialId)?.spools.find((x) => x.id === b.spoolId)?.fremd);

/** Gramm, die offene (noch nicht abgebuchte) Aufträge von einem Material brauchen werden */
export function reserviert(data: Data, materialId: string, ohneOrderId?: string) {
  return r2(
    data.orders
      .filter((o) => o.id !== ohneOrderId && !o.abgebucht && o.status === 'Auftrag')
      .flatMap((o) => bedarf(o).filter((b) => !ausFremd(data.materials, o, b)))
      .filter((b) => b.materialId === materialId)
      .reduce((a, b) => a + b.gramm, 0),
  );
}

export interface MaterialStatus {
  material: Material;
  bestand: number;
  reserviert: number;
  frei: number;
  knapp: boolean; // frei unter Mindestbestand
  fehlt: boolean; // offene Aufträge brauchen mehr als da ist
}

export function materialStatus(data: Data, m: Material, ohneOrderId?: string): MaterialStatus {
  const b = bestand(m);
  const res = reserviert(data, m.id, ohneOrderId);
  const frei = r2(b - res);
  return { material: m, bestand: b, reserviert: res, frei, knapp: frei < mindest(m, data.settings), fehlt: frei < 0 };
}

/** Bucht Filament ab. Gibt neue Materialien, die Buchungen und Fehlmengen zurück. */
export function abbuchen(materials: Material[], list: FilamentPos[]): { materials: Material[]; buchungen: Abbuchung[]; fehlend: Fehlend } {
  const buchungen: Abbuchung[] = [];
  const fehlend: Fehlend = [];
  let mats = materials;
  for (const b of bedarfListe(list)) {
    const m = mats.find((x) => x.id === b.materialId);
    if (!m) continue;
    let rest = b.gramm;
    // gewählte Spule zuerst, danach angebrochene Spulen (kleinster Rest zuerst); fremde Rollen nur, wenn ausdrücklich gewählt
    const order = [
      ...m.spools.filter((s) => s.id === b.spoolId),
      ...m.spools.filter((s) => s.id !== b.spoolId && !s.fremd).sort((a, c) => a.restGramm - c.restGramm),
    ];
    const spools = new Map(m.spools.map((s) => [s.id, { ...s }]));
    for (const s of order) {
      if (rest <= 0) break;
      const sp = spools.get(s.id)!;
      const take = Math.min(Math.max(0, sp.restGramm), rest);
      if (take <= 0) continue;
      sp.restGramm = r2(sp.restGramm - take);
      rest = r2(rest - take);
      buchungen.push({ materialId: m.id, spoolId: s.id, gramm: r2(take) });
    }
    if (rest > 0) fehlend.push({ id: m.id, art: 'material', name: m.name, menge: rest, einheit: 'g' });
    mats = mats.map((x) => (x.id === m.id ? { ...x, spools: m.spools.map((s) => spools.get(s.id)!) } : x));
  }
  return { materials: mats, buchungen, fehlend };
}

/** Gibt abgebuchtes Filament auf die Spulen zurück (fehlende Spulen werden übersprungen) */
export function zurueckbuchen(materials: Material[], buchungen: Abbuchung[]): Material[] {
  return materials.map((m) => {
    const mine = buchungen.filter((b) => b.materialId === m.id);
    if (!mine.length) return m;
    return {
      ...m,
      spools: m.spools.map((s) => {
        const g = mine.filter((b) => b.spoolId === s.id).reduce((a, b) => a + b.gramm, 0);
        return g ? { ...s, restGramm: r2(s.restGramm + g) } : s;
      }),
    };
  });
}

/* ---------- Extras ---------- */

/** Extras eines Auftrags, die im Lager geführt werden (Zuordnung über den Namen) */
export const extraBedarf = (o: Order, items: ExtraItem[]): ExtraAbbuchung[] =>
  o.extras
    .map((e) => ({ item: items.find((x) => x.name === e.name && x.bestand !== null), menge: typeof e.menge === 'number' ? e.menge : 1 }))
    .filter((x) => x.item && x.menge > 0)
    .map((x) => ({ extraId: x.item!.id, menge: x.menge }));

export const extraMindest = (e: ExtraItem) => n(e.mindestBestand);

export function extraStatus(data: Data, e: ExtraItem, ohneOrderId?: string) {
  const b = n(e.bestand);
  const res = data.orders
    .filter((o) => o.id !== ohneOrderId && !o.extrasAbgebucht && o.status === 'Auftrag')
    .flatMap((o) => extraBedarf(o, data.extraItems))
    .filter((x) => x.extraId === e.id)
    .reduce((a, x) => a + x.menge, 0);
  const frei = b - res;
  return { item: e, bestand: b, reserviert: res, frei, knapp: e.bestand !== null && frei < extraMindest(e), fehlt: e.bestand !== null && frei < 0 };
}

/** Bucht Extras ab. `gebucht` enthält nur, was wirklich vom Lager ging (bei Fehlmenge weniger als bestellt),
 *  damit das Zurückbuchen keinen Bestand aus dem Nichts erzeugt. */
export function extrasAbbuchen(items: ExtraItem[], list: ExtraAbbuchung[]): { items: ExtraItem[]; fehlend: Fehlend; gebucht: ExtraAbbuchung[] } {
  const fehlend: Fehlend = [];
  const gebucht: ExtraAbbuchung[] = [];
  const out = items.map((e) => {
    const menge = list.filter((x) => x.extraId === e.id).reduce((a, x) => a + x.menge, 0);
    if (!menge || e.bestand === null) return e;
    const da = Math.max(0, e.bestand);
    if (menge > da) fehlend.push({ id: e.id, art: 'extra', name: e.name, menge: menge - da, einheit: 'Stk' });
    const take = Math.min(menge, da);
    if (take > 0) gebucht.push({ extraId: e.id, menge: take });
    return { ...e, bestand: Math.max(0, e.bestand - menge) };
  });
  return { items: out, fehlend, gebucht };
}

export const extrasZurueck = (items: ExtraItem[], list: ExtraAbbuchung[]) =>
  items.map((e) => {
    const menge = list.filter((x) => x.extraId === e.id).reduce((a, x) => a + x.menge, 0);
    return menge && e.bestand !== null ? { ...e, bestand: e.bestand + menge } : e;
  });

/** Bestand aus Sicht des Stores */
export interface Lager {
  materials: Material[];
  extraItems: ExtraItem[];
  settings: Settings;
}

/**
 * Hält Bestand und Auftrag stimmig: alte Buchung zurück, neue Buchung, wenn der Status verbraucht.
 * Gibt neues Lager, den aktualisierten Auftrag und Fehlmengen zurück.
 */
export function syncBestand(lager: Lager, prev: Order | undefined, next: Order) {
  const { settings } = lager;
  let mats = prev?.abgebucht ? zurueckbuchen(lager.materials, prev.abgebucht) : lager.materials;
  let items = prev?.extrasAbgebucht ? extrasZurueck(lager.extraItems, prev.extrasAbgebucht) : lager.extraItems;
  let order: Order = { ...next, abgebucht: null, extrasAbgebucht: null };
  let fehlend: Fehlend = [];
  // Altbestand: bezahlte Aufträge aus der Excel wurden nie abgebucht, die bleiben unberührt
  const schonVorher = prev && verbraucht(prev.status, settings) && !prev.abgebucht;
  if (verbraucht(next.status, settings) && !schonVorher) {
    const res = abbuchen(mats, next.filamente);
    const ex = extraBedarf(next, items);
    const resEx = extrasAbbuchen(items, ex);
    mats = res.materials;
    items = resEx.items;
    order = { ...order, abgebucht: res.buchungen, extrasAbgebucht: resEx.gebucht };
    fehlend = [...res.fehlend, ...resEx.fehlend];
  }
  return { materials: mats, extraItems: items, order, fehlend };
}

/* ---------- Übernahme alter Daten (Version 1) ---------- */

/** "Dunkelgrün, Gelb je 1000 g" oder "Rot 360 g, Weiß 1000 g" → Spulen */
export function spulenAusText(farben: string, spulen: number | null, restGramm: number | null, uid: () => string, startGramm = 1000): Spool[] {
  const out: Spool[] = [];
  const je = farben.match(/^(.*)\sje\s([\d.,]+)\s*g$/i);
  if (je) {
    const g = Number(je[2].replace(',', '.'));
    for (const f of je[1].split(',').map((x) => x.trim()).filter(Boolean)) out.push({ id: uid(), farbe: f, startGramm, restGramm: g, notiz: '' });
  } else if (farben.trim()) {
    for (const part of farben.split(',').map((x) => x.trim()).filter(Boolean)) {
      const m = part.match(/^(.*?)\s([\d.,]+)\s*g$/i);
      if (m) out.push({ id: uid(), farbe: m[1].trim(), startGramm, restGramm: Number(m[2].replace(',', '.')), notiz: '' });
    }
  }
  if (out.length === n(spulen) && out.length > 0) return out;
  // Farben passen nicht zur Anzahl: Rest gleichmäßig aufteilen
  const count = Math.max(0, Math.round(n(spulen)));
  if (!count) return out;
  return Array.from({ length: count }, (_, i) => ({ id: uid(), farbe: out[i]?.farbe ?? '', startGramm, restGramm: r2(n(restGramm) / count), notiz: '' }));
}

/* ---------- Warnungen eines Auftrags ---------- */

export interface AuftragsWarnung {
  text: string;
  soft?: boolean; // nur Hinweis
  art: 'material' | 'extra';
  id: string; // Sprungziel
  name: string;
  link?: string;
}

/** Bestandswarnungen für einen (noch nicht abgebuchten) Auftrag; gleiches Material in mehreren Slots wird addiert */
export function auftragsWarnungen(o: Order, data: Data): AuftragsWarnung[] {
  const out: AuftragsWarnung[] = [];
  if (o.status === 'Abgelehnt') return out; // wird nie gedruckt, also auch nichts abgebucht
  const fmt = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 0 });
  if (!o.abgebucht) {
    const proMat = new Map<string, number>();
    for (const f of o.filamente) if (f.materialId && n(f.gramm) > 0 && !ausFremd(data.materials, o, f)) proMat.set(f.materialId, (proMat.get(f.materialId) ?? 0) + n(f.gramm));
    for (const [matId, gramm] of proMat) {
      const m = data.materials.find((x) => x.id === matId);
      if (!m) continue;
      const frei = materialStatus(data, m, o.id).frei;
      if (gramm > frei) out.push({ art: 'material', id: m.id, name: m.name, link: m.link, text: tr(`${m.name}: braucht ${fmt(gramm)} g, frei sind nur ${fmt(Math.max(0, frei))} g (offene Aufträge eingerechnet).`, `${m.name}: needs ${fmt(gramm)} g, only ${fmt(Math.max(0, frei))} g available (open orders included).`) });
    }
    for (const f of o.filamente) {
      const m = data.materials.find((x) => x.id === f.materialId);
      const sp = m?.spools.find((x) => x.id === f.spoolId);
      if (m && sp && n(f.gramm) > sp.restGramm)
        out.push({ art: 'material', id: m.id, name: m.name, soft: true, text: tr(`Spule ${sp.farbe || 'ohne Farbe'} hat nur ${fmt(sp.restGramm)} g. Der Rest kommt von anderen Spulen.`, `Spool ${sp.farbe || 'without colour'} only has ${fmt(sp.restGramm)} g. The rest comes from other spools.`) });
    }
  }
  if (!o.extrasAbgebucht) {
    for (const e of data.extraItems.filter((x) => x.bestand !== null)) {
      const menge = o.extras.filter((x) => x.name === e.name).reduce((a, x) => a + (x.menge ?? 1), 0);
      const frei = extraStatus(data, e, o.id).frei;
      if (menge > frei) out.push({ art: 'extra', id: e.id, name: e.name, link: e.link, text: tr(`${e.name}: braucht ${fmt(menge)} Stück, frei sind nur ${fmt(Math.max(0, frei))}.`, `${e.name}: needs ${fmt(menge)} pcs, only ${fmt(Math.max(0, frei))} available.`) });
    }
  }
  return out;
}
