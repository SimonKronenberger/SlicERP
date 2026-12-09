// Rechenlogik 1:1 aus der Excel "3D-Druck Kalkulation (Stand 2026-11-26)".
// Spaltenbezüge im Kommentar beziehen sich auf das Blatt "Aufträge".
import { an } from './funktionen.ts';
import { geld, locale, tr } from './i18n.ts';
import { verbraucht } from './stock.ts';
import type { Data, ExtraItem, ExtraLine, FilamentPos, Klasse, MaschinenSchema, Material, Order, OrderResult, Posten, Printer, Rabatt, Sammeldruck, Settings, Spool } from './types';

export const n = (v: number | null | undefined) => (typeof v === 'number' && isFinite(v) ? v : 0);
export const round = (v: number, d = 2) => {
  const f = Math.pow(10, d);
  return Math.round((v + Number.EPSILON) * f) / f;
};
/** Excel CEILING für positive Werte */
export const ceiling = (v: number, step: number) => round(Math.ceil(round(v / step, 9)) * step, 6);

/** Maschinenstundensatz: einfach (Excel) oder nach Schema, wenn am Drucker eingeschaltet */
export const maschinensatz = (p: Printer) =>
  p.schema?.aktiv ? schemaRechnung(p).satz : n(p.nutzungsdauer) > 0 ? (n(p.anschaffung) + n(p.zubehoer)) / p.nutzungsdauer + n(p.wartung) : 0;

/** Schema leer: Vorschlag aus den einfachen Werten (Laufzeit so, dass Jahre × Laufzeit = Nutzungsdauer) */
export const schemaVorlage = (p: Printer): MaschinenSchema => ({
  aktiv: true,
  jahre: 4,
  teuerung: 0.02,
  restwert: 0,
  zins: 0.05,
  flaeche: 1,
  miete: 0,
  grundgebuehr: 0,
  stundenTag: 8,
  schichten: 1,
  tageWoche: 5,
  wochenJahr: 48,
  auslastung: 0.5,
  instandhaltung: round(n(p.wartung) * 960, 2),
  werkzeug: 0,
  hilfsstoffe: 0,
});

/** Rechenweg wie im Schema (Modul 11): alles je Jahr, Strom ausgenommen */
export function schemaRechnung(p: Printer) {
  const s = p.schema;
  const aw = n(p.anschaffung) + n(p.zubehoer);
  const jahre = n(s?.jahre);
  const rw = n(s?.restwert);
  const wbw = aw * Math.pow(1 + n(s?.teuerung), jahre); // Wiederbeschaffungswert
  const abschreibung = jahre > 0 ? (wbw - rw) / jahre : 0;
  const zinsen = ((aw + rw) / 2) * n(s?.zins);
  const miete = n(s?.miete) * 12 * n(s?.flaeche);
  const grundgebuehr = n(s?.grundgebuehr);
  const fix = abschreibung + zinsen + miete + grundgebuehr;
  const instandhaltung = n(s?.instandhaltung);
  const werkzeug = n(s?.werkzeug);
  const hilfsstoffe = n(s?.hilfsstoffe);
  const variabel = instandhaltung + werkzeug + hilfsstoffe;
  const laufzeit = n(s?.stundenTag) * (n(s?.schichten) || 1) * n(s?.tageWoche) * n(s?.wochenJahr) * n(s?.auslastung);
  const gesamt = fix + variabel;
  return { aw, wbw, abschreibung, zinsen, miete, grundgebuehr, fix, instandhaltung, werkzeug, hilfsstoffe, variabel, gesamt, laufzeit, satz: laufzeit > 0 ? gesamt / laufzeit : 0 };
}

/** Filamente gleichzeitig: 4 je AMS (ohne AMS 1 externe Spule), Doppeldüse +1 */
/** Werkzeugwechsler (P3C, H3C): Anzahl Druckköpfe, sonst 0 */
export const werkzeuge = (p: Printer | undefined) => (p && n(p.werkzeuge) > 1 ? Math.round(n(p.werkzeuge)) : 0);

/** Filamente gleichzeitig: AMS-Slots (+1 bei Nebendüse); Werkzeugwechsler: je Werkzeug eins, mit AMS ggf. mehr */
export const slots = (p: Printer | undefined) =>
  !p ? 1 : werkzeuge(p) ? Math.max(werkzeuge(p), n(p.amsAnzahl) * 4) : Math.max(1, n(p.amsAnzahl) * 4) + (p.doppelDuese ? 1 : 0);

/** Ausgefüllte Filament-Zeilen (leere Zeilen zählen nicht) */
export const genutzt = (list: FilamentPos[]) => list.filter((f) => f.materialId || n(f.gramm) > 0);
export const grammGesamt = (list: FilamentPos[]) => list.reduce((a, f) => a + n(f.gramm), 0);

/** Filamentkosten einer Liste (für Fehldrucke) */
export const filamentKosten = (list: FilamentPos[], materials: Material[]) =>
  list.reduce((a, f) => {
    const m = materials.find((x) => x.id === f.materialId);
    const kg = m ? kgPreis(m) : null;
    return a + (kg === null ? 0 : (n(f.gramm) * kg) / 1000);
  }, 0);

export const euroJeKg = (m: { preisSpule: number | null; grammSpule: number | null }) =>
  n(m.preisSpule) > 0 && n(m.grammSpule) > 0 ? (m.preisSpule! / m.grammSpule!) * 1000 : null;

/** Preis je kg, mit dem gerechnet wird: eigener Preis, sonst die UVP des Herstellers (ab 1.4.2) */
export const kgPreis = (m: { preisSpule: number | null; grammSpule: number | null; uvpKg?: number | null }) => euroJeKg(m) ?? (n(m.uvpKg) > 0 ? m.uvpKg! : null);
/** Rechnet das Material gerade mit der UVP (kein eigener Preis eingetragen)? */
export const mitUvp = (m: { preisSpule: number | null; grammSpule: number | null; uvpKg?: number | null }) => euroJeKg(m) === null && n(m.uvpKg) > 0;

/**
 * Druckzeit und Platten eines Auftrags. Im Sammeldruck (mehrere Aufträge zusammen gedruckt) bekommt jeder Auftrag
 * die Druckzeit nach dem Gewicht seiner Teile und die Rüstzeit (Platten) zu gleichen Teilen.
 */
export function druckDaten(order: Order, data: Pick<Data, 'orders' | 'settings'> & { sammeldrucke?: Sammeldruck[] }) {
  const eigen = { druckH: n(order.stunden) + n(order.minuten) / 60, platten: n(order.platten) > 0 ? order.platten! : 1, anteil: undefined as number | undefined, gruppe: undefined as Sammeldruck | undefined, mitglieder: 1 };
  if (!order.sammelId || !an(data.settings, 'sammeldruck')) return eigen;
  const gruppe = data.sammeldrucke?.find((x) => x.id === order.sammelId);
  if (!gruppe) return eigen;
  // der Auftrag selbst zählt mit seinem aktuellen Stand (auch ungesichert im Bearbeiten)
  const mitglieder = [...data.orders.filter((o) => o.sammelId === gruppe.id && o.id !== order.id), order];
  const gramm = (o: Order) => grammGesamt(genutzt(o.filamente));
  const summe = mitglieder.reduce((a, o) => a + gramm(o), 0);
  const anteil = summe > 0 ? gramm(order) / summe : 1 / mitglieder.length;
  return {
    druckH: (n(gruppe.stunden) + n(gruppe.minuten) / 60) * anteil,
    platten: (n(gruppe.platten) > 0 ? gruppe.platten! : 1) / mitglieder.length,
    anteil,
    gruppe,
    mitglieder: mitglieder.length,
  };
}

/** Weitere Positionen eines Auftrags (nur wenn die Funktion an ist) */
export const postenVon = (order: Pick<Order, 'posten'>, s: Settings): Posten[] =>
  an(s, 'positionen') ? (order.posten ?? []).filter((p) => p.text.trim() || n(p.preis) !== 0) : [];
const menge = (p: Posten) => (typeof p.menge === 'number' ? p.menge : 1);

/** Staffelnachlass als Anteil für die Stückzahl, 0 = keiner */
export function staffelAnteil(stueck: number | null, s: Settings) {
  if (!an(s, 'staffel')) return 0;
  const st = [...(s.staffel ?? [])].filter((x) => n(x.abStueck) > 0 && n(x.nachlass) > 0).sort((a, b) => b.abStueck - a.abStueck);
  const stufe = st.find((x) => Math.max(1, n(stueck)) >= x.abStueck);
  return stufe ? Math.min(1, stufe.nachlass) : 0;
}

export const extraEinkaufStueck = (e: ExtraItem) =>
  typeof e.packungspreis === 'number' ? (n(e.stueckJePackung) > 0 ? e.packungspreis / e.stueckJePackung! : e.packungspreis) : null;

export const extraVerkaufStueck = (einkauf: number | null, s: Settings) =>
  einkauf === null ? null : round(einkauf * (1 + n(s.aufschlagExtras)), 2);

export function extraLines(order: Order, data: Data): ExtraLine[] {
  return order.extras
    .filter((e) => e.name.trim() !== '')
    .map((e) => {
      const menge = typeof e.menge === 'number' ? e.menge : 1;
      let ek: number | null = null;
      if (typeof e.preisAbweichend === 'number') ek = e.preisAbweichend;
      else {
        const item = data.extraItems.find((x) => x.name === e.name);
        ek = item ? extraEinkaufStueck(item) : null;
      }
      const vk = extraVerkaufStueck(ek, data.settings);
      return {
        name: e.name,
        menge,
        einkaufStueck: ek,
        einkaufSumme: ek === null ? null : menge * ek,
        verkaufStueck: vk,
        verkaufSumme: vk === null ? null : menge * vk,
        ok: ek !== null,
      };
    });
}

/** Kommt das Filament dieser Zeile von einer fremden Rolle (z. B. vom Kunden)? Dann kostet es dich nichts. */
export function vonFremderRolle(f: FilamentPos, order: Pick<Order, 'rolle'>, data: Pick<Data, 'materials'>) {
  if (!f.spoolId) return false;
  if (order.rolle?.spoolId === f.spoolId) return true;
  return !!data.materials.find((m) => m.id === f.materialId)?.spools.find((s) => s.id === f.spoolId)?.fremd;
}

/** Bezahlung mit Filamentrolle: Rolle, verbrauchte Gramm darauf, Rest und Wert je Gramm */
export function rolleInfo(order: Pick<Order, 'rolle' | 'filamente'>, data: Pick<Data, 'materials'>): { m: Material; spool: Spool; start: number; verbraucht: number; rest: number; wertJeGramm: number | null } | null {
  const r = order.rolle;
  if (!r?.spoolId) return null;
  const m = data.materials.find((x) => x.id === r.materialId);
  const spool = m?.spools.find((x) => x.id === r.spoolId);
  if (!m || !spool) return null;
  const start = n(spool.startGramm) > 0 ? n(spool.startGramm) : n(spool.restGramm);
  const verbraucht = genutzt(order.filamente)
    .filter((f) => f.spoolId === r.spoolId)
    .reduce((a, f) => a + n(f.gramm), 0);
  const rest = Math.max(0, start - verbraucht);
  const kg = kgPreis(m);
  const wertJeGramm = n(r.wert) > 0 && start > 0 ? n(r.wert) / start : kg !== null ? kg / 1000 : null;
  return { m, spool, start, verbraucht, rest, wertJeGramm };
}

/** Spalte "Prüfung" */
export function pruefe(order: Order, data: Data): string {
  const lines = extraLines(order, data);
  if (lines.some((l) => !l.ok)) return tr('Extra ohne Preis', 'Extra without price');
  const printer = data.printers.find((p) => p.id === order.druckerId);
  if (!printer) return tr('Drucker fehlt', 'Printer missing');
  const fil = genutzt(order.filamente);
  if (!fil.length) return tr('Material 1 fehlt', 'Material 1 missing');
  const mats = fil.map((f) => data.materials.find((m) => m.id === f.materialId));
  for (let i = 0; i < fil.length; i++) {
    if (!mats[i]) return tr(`Material ${i + 1} fehlt`, `Material ${i + 1} missing`);
    if (n(fil[i].gramm) <= 0) return tr(`Gramm ${i + 1} fehlt`, `Grams ${i + 1} missing`);
  }
  if (druckDaten(order, data).druckH <= 0) return tr('Druckzeit fehlt', 'Print time missing');
  for (let i = 0; i < fil.length; i++) if (!mats[i]!.klasse) return tr(`Klasse Material ${i + 1} fehlt`, `Class of material ${i + 1} missing`);
  for (let i = 0; i < fil.length; i++) if (kgPreis(mats[i]!) === null && !vonFremderRolle(fil[i], order, data)) return tr(`Preis Material ${i + 1} fehlt`, `Price of material ${i + 1} missing`);
  const ri = rolleInfo(order, data);
  if (order.rolle && !ri) return tr('Rolle zur Bezahlung fehlt', 'Spool for payment missing');
  if (ri && ri.wertJeGramm === null) return tr('Wert der Rolle fehlt', 'Value of the spool missing');
  if (maschinensatz(printer) <= 0) return tr('Druckerdaten fehlen', 'Printer costs missing');
  return 'OK';
}

export const emptyResult = (pruefung: string, extras: ExtraLine[] = []): OrderResult => ({
  pruefung,
  material: 0,
  strom: 0,
  maschine: 0,
  ausschuss: 0,
  arbeit: 0,
  extrasEK: 0,
  extrasVK: 0,
  selbstkosten: 0,
  aufschlag: 0,
  preisVorschlag: 0,
  preisGueltig: 0,
  preisStueck: 0,
  geldausgaben: 0,
  kasse: 0,
  gewinn: 0,
  arbeitH: 0,
  druckH: 0,
  extras,
});

/** Live-Berechnung ohne Berücksichtigung des Festschreibens */
export function berechne(order: Order, data: Data): OrderResult {
  const s = data.settings;
  const extras = extraLines(order, data);
  const pruefung = pruefe(order, data);
  if (pruefung !== 'OK') return emptyResult(pruefung, extras);

  const printer = data.printers.find((p) => p.id === order.druckerId)!;
  const fil = genutzt(order.filamente).map((f) => ({ g: n(f.gramm), m: data.materials.find((m) => m.id === f.materialId)!, fremd: vonFremderRolle(f, order, data) }));
  const klassen = fil.map((x) => x.m.klasse as Klasse);

  const dd = druckDaten(order, data);
  const druckH = dd.druckH;
  const platten = dd.platten;

  // Filament von fremden Rollen (z. B. vom Kunden gestellt) kostet dich nichts
  const material = fil.reduce((a, x) => a + (x.fremd ? 0 : (x.g * kgPreis(x.m)!) / 1000), 0); // AB
  const fremdGramm = fil.reduce((a, x) => a + (x.fremd ? x.g : 0), 0);
  const kw = Math.max(...klassen.map((k) => n(printer.kw[k])));
  const strom = druckH * kw * n(s.strompreis); // AC
  const maschine = druckH * maschinensatz(printer); // AD
  const ausPct = Math.max(...klassen.map((k) => n(s.ausschuss[k])));
  const ausschuss = (material + strom + maschine) * ausPct; // AE
  const arbeit = ((n(s.ruestMin) * platten + n(order.nacharbeitMin)) / 60) * n(s.lohnRuesten) + n(order.konstruktionH) * n(s.lohnCAD); // AF
  const extrasEK = extras.reduce((a, l) => a + n(l.einkaufSumme), 0); // AK
  const extrasVK = extras.reduce((a, l) => a + n(l.verkaufSumme), 0); // AL
  const selbstkosten = material + strom + maschine + ausschuss + arbeit + extrasEK; // AG
  const aufschlag = typeof order.aufschlag === 'number' ? order.aufschlag : n(s.aufschlag); // AH

  // Dringlichkeitszuschlag (ab 1.4.2): Anteil auf den Druck nach Aufschlag, nicht auf Extras
  const eilAnteil = an(s, 'eil') ? Math.max(0, n(order.eilZuschlag)) : 0;
  const eil = (selbstkosten - extrasEK) * (1 + aufschlag) * eilAnteil;
  const roh = (selbstkosten - extrasEK) * (1 + aufschlag) + eil + extrasVK;
  const gerundet = n(s.rundung) > 0 ? ceiling(round(roh, 6), s.rundung) : round(roh, 2);
  const druckPreis = Math.max(n(s.mindestpreis), gerundet);
  const preisBerechnet = round(roh, 2); // tatsächlicher Wert nach Aufschlag, vor Aufrunden und Mindestpreis
  const mindestpreis = n(s.mindestpreis) > gerundet;
  // Belegungskosten (fester Betrag) und weitere Positionen kommen ohne Aufschlag dazu
  const belegung = an(s, 'eil') ? Math.max(0, n(order.belegung)) : 0;
  const posten = postenVon(order, s);
  const postenVK = round(posten.reduce((a, p) => a + round(menge(p) * n(p.preis), 2), 0), 2); // je Zeile gerundet wie auf dem Dokument
  const postenEK = posten.reduce((a, p) => a + menge(p) * n(p.einkauf), 0);
  const preisVorschlag = druckPreis + belegung + postenVK; // W
  const versand = n(order.versand);
  const vereinbart = typeof order.vereinbart === 'number';
  // Staffelpreis: Nachlass auf den Druck ab einer Stückzahl
  const stAnteil = vereinbart ? 0 : staffelAnteil(order.stueck, s);
  const staffel = round(druckPreis * stAnteil, 2);
  // Rabatt auf den Preisvorschlag (nicht auf Versand); ein vereinbarter Preis gilt immer so, wie er ist
  const rabatt = vereinbart ? 0 : rabattBetrag(order.rabatt, preisVorschlag - staffel);
  // Bezahlung mit Filamentrolle: der Rest der Rolle bleibt bei dir und wird mit dem Preis verrechnet (Versand nicht)
  const ri = rolleInfo(order, data);
  const sachwert = ri ? round(ri.rest * n(ri.wertJeGramm), 2) : 0;
  const anrechnung = vereinbart ? 0 : Math.min(sachwert, Math.max(0, preisVorschlag - staffel - rabatt));
  const preisGueltig = vereinbart ? order.vereinbart! : preisVorschlag - staffel - rabatt - anrechnung + versand; // X
  const preisStueck = preisGueltig / (n(order.stueck) > 0 ? order.stueck! : 1); // Y
  // Plattform-/Zahlungsgebühr vom Bruttopreis (was der Kunde zahlt)
  const geb = an(s, 'gebuehren') && order.gebuehrId ? s.gebuehren?.find((g) => g.id === order.gebuehrId) : undefined;
  const gebuehr = geb ? round(mitMwst(preisGueltig, mwstSatzAus(s)).brutto * n(geb.prozent) + n(geb.fest), 2) : 0;
  const geldausgaben = (material + strom) * (1 + ausPct) + extrasEK + versand + postenEK + gebuehr; // AI
  const kasse = preisGueltig + sachwert - geldausgaben; // Z
  const gewinn = preisGueltig + sachwert - selbstkosten - versand - postenEK - gebuehr; // AA
  const arbeitH = (n(s.ruestMin) * platten + n(order.nacharbeitMin)) / 60 + n(order.konstruktionH); // AJ

  return {
    pruefung,
    material,
    strom,
    maschine,
    ausschuss,
    arbeit,
    extrasEK,
    extrasVK,
    selbstkosten,
    aufschlag,
    preisVorschlag,
    ...(rabatt > 0 ? { rabatt } : {}),
    ...(ri ? { sachwert, anrechnung } : {}),
    ...(fremdGramm > 0 ? { fremdGramm } : {}),
    ...(belegung > 0 ? { belegung } : {}),
    ...(eil > 0 ? { eil: round(eil, 2) } : {}),
    ...(staffel > 0 ? { staffel, staffelAnteil: stAnteil } : {}),
    ...(posten.length ? { postenVK, postenEK } : {}),
    ...(geb ? { gebuehr, gebuehrName: geb.name } : {}),
    ...(dd.gruppe ? { sammelAnteil: dd.anteil } : {}),
    preisBerechnet,
    mindestpreis,
    mwstSatz: mwstSatzAus(s),
    preisGueltig,
    preisStueck,
    geldausgaben,
    kasse,
    gewinn,
    arbeitH,
    druckH,
    extras,
  };
}

/** Rabatt in Geld: Prozent vom Preis oder fester Betrag, nie mehr als der Preis selbst, auf den Cent gerundet */
export function rabattBetrag(r: Rabatt | null | undefined, preis: number) {
  if (!r || !(n(r.wert) > 0) || preis <= 0) return 0;
  const b = r.art === 'prozent' ? preis * Math.min(1, n(r.wert)) : n(r.wert);
  return round(Math.min(preis, b), 2);
}

/** Text für Dokumente und Anzeige: „Rabatt 10 %“ oder „Rabatt“ */
export const rabattText = (r: Rabatt | null | undefined) =>
  r?.art === 'prozent' ? tr(`Rabatt ${pctText(n(r.wert))}`, `Discount ${pctText(n(r.wert))}`) : tr('Rabatt', 'Discount');
const pctText = (v: number) => `${(v * 100).toLocaleString(locale(), { maximumFractionDigits: 2 })} %`;

/** MwSt-Satz aus den Einstellungen, 0 = keine MwSt ausweisen (auch wenn die Funktion ausgeschaltet ist) */
export const mwstSatzAus = (s: Data['settings']) => (s.mwstAktiv && an(s, 'mwst') ? Math.max(0, n(s.mwst)) : 0);

/** Netto → MwSt und Brutto, auf den Cent gerundet (Satz aus dem Ergebnis, damit festgeschriebene Aufträge ihren Satz behalten) */
export function mitMwst(netto: number, satz: number | undefined) {
  const p = n(satz);
  const mwst = p > 0 ? round(netto * p, 2) : 0;
  return { netto, satz: p, mwst, brutto: round(netto + mwst, 2) };
}

/** Mindestpreis hat den berechneten Preis angehoben? */
export const mindestpreisGreift = (r: OrderResult) => r.mindestpreis === true;

/** Ergebnis, wie es angezeigt wird: festgeschriebene Aufträge behalten ihre Werte */
export const ergebnis = (order: Order, data: Data): OrderResult => order.frozen?.result ?? berechne(order, data);

export const materialText = (order: Order, data: Data) =>
  [...new Set(genutzt(order.filamente).map((f) => data.materials.find((m) => m.id === f.materialId)?.name ?? ''))].filter(Boolean).join(' + ');

export interface DocLine {
  leistung: string;
  detail: string;
  menge: number | null;
  betrag: number;
}

/** Positionen wie im Blatt "Angebot": Druck, Extras, Versand */
export function positionen(order: Order, data: Data): { lines: DocLine[]; total: number; druckNegativ: boolean; satz: number; mwst: number; brutto: number } {
  const r = ergebnis(order, data);
  if (r.pruefung !== 'OK') return { lines: [], total: 0, druckNegativ: false, satz: 0, mwst: 0, brutto: 0 };
  const versand = n(order.versand);
  const rabatt = n(r.rabatt);
  const staffel = n(r.staffel);
  const eil = n(r.eil);
  const belegung = n(r.belegung);
  // weitere Positionen: so, wie sie beim Rechnen galten (festgeschriebene Aufträge behalten ihre Summe)
  const posten = typeof r.postenVK === 'number' ? (order.posten ?? []).filter((p) => p.text.trim() || n(p.preis) !== 0) : [];
  // Druckposition vor Rabatt, der Rabatt steht als eigene Zeile darunter
  const anrechnung = n(r.anrechnung);
  const druck = r.preisGueltig - versand - r.extrasVK - n(r.postenVK) - belegung - eil + staffel + rabatt + anrechnung;
  const lines: DocLine[] = [
    { leistung: order.teil, detail: materialText(order, data), menge: Math.max(1, n(order.stueck)), betrag: druck },
    ...(eil > 0 ? [{ leistung: tr('Eilzuschlag', 'Rush surcharge'), detail: '', menge: null, betrag: eil }] : []),
    ...r.extras.map((l) => ({
      leistung: l.name,
      detail: tr(`${geld(fmtNum(n(l.verkaufStueck)))} je Stück`, `${geld(fmtNum(n(l.verkaufStueck)))} each`),
      menge: l.menge,
      betrag: n(l.verkaufSumme),
    })),
    ...posten.map((p) => ({
      leistung: p.text,
      detail: (p.menge ?? 1) !== 1 ? tr(`${geld(fmtNum(n(p.preis)))} je Stück`, `${geld(fmtNum(n(p.preis)))} each`) : '',
      menge: p.menge ?? 1,
      betrag: round((p.menge ?? 1) * n(p.preis), 2),
    })),
    ...(belegung > 0 ? [{ leistung: tr('Belegungskosten', 'Occupancy fee'), detail: tr('Drucker für diesen Auftrag belegt', 'printer reserved for this order'), menge: null, betrag: belegung }] : []),
  ];
  if (staffel > 0) lines.push({ leistung: tr(`Staffelpreis ab ${num0(order.stueck)} Stück`, `Volume price from ${num0(order.stueck)} pieces`), detail: tr(`${pctText(n(r.staffelAnteil))} Nachlass`, `${pctText(n(r.staffelAnteil))} off`), menge: null, betrag: -staffel });
  if (rabatt > 0) lines.push({ leistung: rabattText(order.rabatt), detail: '', menge: null, betrag: -rabatt });
  if (anrechnung > 0) {
    const ri = rolleInfo(order, data);
    lines.push({
      leistung: tr('Verrechnet mit Filamentrolle', 'Settled with filament spool'),
      detail: ri ? tr(`Rest der Rolle, ca. ${Math.round(ri.rest)} g ${ri.m.name}`, `rest of the spool, approx. ${Math.round(ri.rest)} g ${ri.m.name}`) : '',
      menge: null,
      betrag: -anrechnung,
    });
  }
  if (versand > 0) lines.push({ leistung: tr('Versand', 'Shipping'), detail: '', menge: null, betrag: versand });
  const total = lines.reduce((a, l) => a + l.betrag, 0);
  const m = mitMwst(total, r.mwstSatz);
  return { lines, total, druckNegativ: druck < 0, satz: m.satz, mwst: m.mwst, brutto: m.brutto };
}

const fmtNum = (v: number) => v.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num0 = (v: number | null | undefined) => Math.max(1, n(v)).toLocaleString(locale(), { maximumFractionDigits: 0 });

export interface Auswertung {
  bezahlt: number;
  umsatz: number;
  geldausgaben: number;
  kasse: number;
  gewinn: number;
  arbeitH: number;
  stundenlohn: number;
  offeneAuftraege: number;
  offeneAngebote: number;
  fehler: number;
  nichtGezaehlt: { id: string; nr: number; teil: string; status: Order['status']; grund: string }[];
  drucker: { name: string; investiert: number; verkauft: number; kasse: number; offen: number; quote: number }[];
  druckerGesamt: { investiert: number; verkauft: number; kasse: number; offen: number; quote: number };
  jahre: { jahr: string; anzahl: number; umsatz: number; geldausgaben: number; kasse: number; gewinn: number; fehldruckKosten: number }[];
  fehldrucke: { anzahl: number; gramm: number; kosten: number; stunden: number; ursachen: { id: string; anzahl: number }[] };
}

/** Filamentverbrauch je Jahr: gedruckte Aufträge (Status wie beim Abbuchen) und alle Fehldrucke, in Gramm je Material */
export interface Jahresverbrauch {
  jahr: string;
  gramm: number;
  auftraege: number; // davon aus Aufträgen
  fehldrucke: number; // davon Fehldrucke
  fremd: number; // davon von fremden Rollen (z. B. vom Kunden gestellt oder als Bezahlung)
  materialien: { id: string; name: string; gramm: number; fremd: number }[];
}

export function jahresverbrauch(data: Data): Jahresverbrauch[] {
  const jahre = new Map<string, { a: number; f: number; fremd: number; m: Map<string, { g: number; fremd: number }> }>();
  const add = (jahr: string, list: FilamentPos[], fehl: boolean, o: Order) => {
    const j = jahre.get(jahr) ?? { a: 0, f: 0, fremd: 0, m: new Map<string, { g: number; fremd: number }>() };
    for (const f of list) {
      const g = n(f.gramm);
      if (g <= 0) continue;
      const fremd = vonFremderRolle(f, o, data);
      if (fehl) j.f += g;
      else j.a += g;
      if (fremd) j.fremd += g;
      const e = j.m.get(f.materialId) ?? { g: 0, fremd: 0 };
      e.g += g;
      if (fremd) e.fremd += g;
      j.m.set(f.materialId, e);
    }
    jahre.set(jahr, j);
  };
  for (const o of data.orders) {
    const jahr = (o.bezahltAm ?? o.datum ?? '').slice(0, 4);
    if (jahr && verbraucht(o.status, data.settings)) add(jahr, o.filamente, false, o);
    for (const f of o.fehldrucke ?? []) if (f.datum) add(f.datum.slice(0, 4), f.filamente, true, o);
  }
  return [...jahre.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([jahr, j]) => ({
      jahr,
      gramm: j.a + j.f,
      auftraege: j.a,
      fehldrucke: j.f,
      fremd: j.fremd,
      materialien: [...j.m.entries()]
        .map(([id, e]) => ({ id, name: data.materials.find((m) => m.id === id)?.name ?? tr('Material gelöscht', 'Material deleted'), gramm: e.g, fremd: e.fremd }))
        .sort((a, b) => b.gramm - a.gramm),
    }));
}

/** Einnahme eines Auftrags: Geld plus Sachwert (Rest einer Filamentrolle) */
export const einnahme = (r: OrderResult) => r.preisGueltig + n(r.sachwert);

export function auswertung(data: Data): Auswertung {
  const rows = data.orders.map((o) => ({ o, r: ergebnis(o, data) }));
  const paid = rows.filter((x) => x.o.status === 'Bezahlt' && x.r.pruefung === 'OK');
  const sum = (xs: typeof rows, f: (r: OrderResult) => number) => xs.reduce((a, x) => a + f(x.r), 0);
  const umsatz = sum(paid, einnahme);
  const geldausgaben = sum(paid, (r) => r.geldausgaben);
  const arbeitH = sum(paid, (r) => r.arbeitH);
  const kasse = umsatz - geldausgaben;

  const drucker = data.printers.map((p) => {
    const investiert = n(p.anschaffung) + n(p.zubehoer);
    const verkauft = n(p.verkauftFuer);
    const k = sum(
      paid.filter((x) => x.o.druckerId === p.id),
      (r) => r.kasse,
    );
    return { name: p.name, investiert, verkauft, kasse: k, offen: Math.max(0, investiert - verkauft - k), quote: investiert > 0 ? (verkauft + k) / investiert : 0 };
  });
  const inv = drucker.reduce((a, d) => a + d.investiert, 0);
  const verk = drucker.reduce((a, d) => a + d.verkauft, 0);
  const dk = drucker.reduce((a, d) => a + d.kasse, 0);

  const fd = data.orders.flatMap((o) => o.fehldrucke ?? []);
  const fdKosten = (list: typeof fd) => list.reduce((a, f) => a + filamentKosten(f.filamente, data.materials), 0);

  const byYear = new Map<string, typeof paid>();
  for (const x of paid) {
    const key = x.o.bezahltAm ? x.o.bezahltAm.slice(0, 4) : 'ohne Zahldatum';
    byYear.set(key, [...(byYear.get(key) ?? []), x]);
  }
  const jahre = [...byYear.entries()]
    .sort(([a], [b]) => (a === 'ohne Zahldatum' ? 1 : b === 'ohne Zahldatum' ? -1 : b.localeCompare(a)))
    .map(([jahr, xs]) => {
      const u = sum(xs, einnahme);
      const g = sum(xs, (r) => r.geldausgaben);
      return { jahr, anzahl: xs.length, umsatz: u, geldausgaben: g, kasse: u - g, gewinn: sum(xs, (r) => r.gewinn), fehldruckKosten: fdKosten(fd.filter((f) => f.datum.slice(0, 4) === jahr)) };
    });

  return {
    bezahlt: paid.length,
    umsatz,
    geldausgaben,
    kasse,
    gewinn: sum(paid, (r) => r.gewinn),
    arbeitH,
    stundenlohn: arbeitH > 0 ? kasse / arbeitH : 0,
    offeneAuftraege: sum(
      rows.filter((x) => x.o.status === 'Auftrag' && x.r.pruefung === 'OK'),
      (r) => r.preisGueltig,
    ),
    offeneAngebote: sum(
      rows.filter((x) => x.o.status === 'Angebot' && x.r.pruefung === 'OK'),
      (r) => r.preisGueltig,
    ),
    fehler: rows.filter((x) => x.r.pruefung !== 'OK').length,
    nichtGezaehlt: rows
      .filter((x) => x.r.pruefung !== 'OK')
      .sort((a, b) => b.o.nr - a.o.nr)
      .map((x) => ({ id: x.o.id, nr: x.o.nr, teil: x.o.teil, status: x.o.status, grund: x.r.pruefung })),
    drucker,
    druckerGesamt: { investiert: inv, verkauft: verk, kasse: dk, offen: Math.max(0, inv - verk - dk), quote: inv > 0 ? (verk + dk) / inv : 0 },
    jahre,
    fehldrucke: {
      anzahl: fd.length,
      gramm: fd.reduce((a, f) => a + grammGesamt(f.filamente), 0),
      kosten: fdKosten(fd),
      stunden: fd.reduce((a, f) => a + n(f.minuten) / 60, 0),
      ursachen: [...fd.reduce((m, f) => m.set(f.ursache ?? '', (m.get(f.ursache ?? '') ?? 0) + 1), new Map<string, number>())]
        .map(([id, anzahl]) => ({ id, anzahl }))
        .sort((a, b) => b.anzahl - a.anzahl),
    },
  };
}
