// Export für Excel und Steuerberatung (ab 1.4.2): CSV mit Semikolon, Zahlen mit Komma (öffnet in deutschem Excel direkt).
// Ohne Expo-Abhängigkeiten, damit testbar.
import { ergebnis, genutzt, mitMwst, positionen } from './calc.ts';
import type { Beleg, Data, Order } from './types';

const n = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const zahl = (v: number) => (Math.round((v + Number.EPSILON) * 100) / 100).toFixed(2).replace('.', ',');
const feld = (v: string | number | null | undefined) => {
  const t = typeof v === 'number' ? zahl(v) : String(v ?? '');
  return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
const csv = (kopf: string[], zeilen: (string | number | null | undefined)[][]) => [kopf, ...zeilen].map((z) => z.map(feld).join(';')).join('\r\n') + '\r\n';
/** Anzahl ohne feste Nachkommastellen (Nummer, Stück, Menge) */
const anzahl = (v: number | null | undefined) => (typeof v === 'number' ? String(v).replace('.', ',') : '');
const datumDe = (iso: string | null | undefined) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

/** Alle Aufträge mit Preis und Ergebnis (Beträge netto) */
export function auftraegeCsv(data: Data): string {
  const zeilen = [...data.orders]
    .sort((a, b) => a.nr - b.nr)
    .map((o) => {
      const r = ergebnis(o, data);
      const ok = r.pruefung === 'OK';
      const m = mitMwst(ok ? r.preisGueltig : 0, r.mwstSatz);
      return [
        anzahl(o.nr),
        datumDe(o.datum),
        o.kunde,
        o.teil,
        o.status,
        datumDe(o.bezahltAm),
        ok ? m.netto : '',
        ok ? m.mwst : '',
        ok ? m.brutto : '',
        ok ? r.selbstkosten : '',
        ok ? r.geldausgaben : '',
        ok ? r.kasse : '',
        ok ? r.gewinn : '',
        ok ? '' : r.pruefung,
        (o.belege ?? []).map((b) => b.nr).join(' '),
        o.archiv ?? '',
      ];
    });
  return csv(
    ['Nr', 'Datum', 'Kunde', 'Teil', 'Status', 'Bezahlt am', 'Netto', 'MwSt', 'Brutto', 'Selbstkosten', 'Geldausgaben', 'Bleibt in der Kasse', 'Gewinn', 'Prüfung', 'Belege', 'Archiv'],
    zeilen,
  );
}

const alleBelege = (data: Data) =>
  data.orders
    .flatMap((o) => (o.belege ?? []).map((b) => ({ b, o })))
    .sort((x, y) => x.b.datum.localeCompare(y.b.datum) || x.b.nr.localeCompare(y.b.nr));

/** Ausgestellte Rechnungen und Stornos */
export function belegeCsv(data: Data): string {
  return csv(
    ['Nummer', 'Art', 'Datum', 'Auftrag', 'Kunde', 'Netto', 'MwSt-Satz', 'MwSt', 'Brutto', 'Zu Rechnung', 'Storniert', 'Grund'],
    alleBelege(data).map(({ b, o }: { b: Beleg; o: Order }) => [
      b.nr,
      b.art === 'storno' ? 'Storno' : 'Rechnung',
      datumDe(b.datum),
      anzahl(o.nr),
      b.kunde,
      b.netto,
      `${Math.round(n(b.satz) * 10000) / 100} %`,
      b.mwst,
      b.brutto,
      b.bezug ?? '',
      b.storniert ? 'ja' : '',
      b.grund ?? '',
    ]),
  );
}

/**
 * Buchungsliste in den Spalten des DATEV-Buchungsstapels (ohne den DATEV-Dateikopf): je Beleg eine Zeile mit dem
 * Bruttobetrag. Rechnung = Soll auf das Gegenkonto, Storno = Haben. Die Konten trägt die Steuerberatung ein bzw. gibt sie vor.
 */
export function datevCsv(data: Data): string {
  const konten = data.settings.exportKonten ?? { erloese: '', gegenkonto: '' };
  return csv(
    ['Umsatz (ohne Soll/Haben-Kz)', 'Soll/Haben-Kennzeichen', 'WKZ Umsatz', 'Konto', 'Gegenkonto (ohne BU-Schlüssel)', 'BU-Schlüssel', 'Belegdatum', 'Belegfeld 1', 'Buchungstext'],
    alleBelege(data).map(({ b, o }) => [
      Math.abs(b.brutto),
      b.art === 'storno' ? 'H' : 'S',
      data.settings.waehrung ?? 'EUR',
      konten.gegenkonto,
      konten.erloese,
      '',
      `${b.datum.slice(8, 10)}${b.datum.slice(5, 7)}`,
      b.nr,
      `${b.kunde} ${o.teil}`.trim().slice(0, 60),
    ]),
  );
}

/** Ein einzelner Auftrag (ab 1.4.2): Angaben, Zeilen wie auf dem Dokument, Rechenweg und Belege, untereinander in Blöcken */
export function auftragCsv(o: Order, data: Data): string {
  const r = ergebnis(o, data);
  const ok = r.pruefung === 'OK';
  const pos = positionen(o, data);
  // Preis für den Druck nach Aufrunden und Mindestpreis (ohne Belegung und weitere Positionen)
  const druckPreis = r.preisVorschlag - n(r.belegung) - n(r.postenVK);
  const leer: string[] = [];
  const h = (n(o.stunden) + n(o.minuten) / 60).toFixed(2).replace('.', ',');
  const fil = genutzt(o.filamente).map((f) => {
    const m = data.materials.find((x) => x.id === f.materialId);
    return `${m?.name ?? '?'} ${String(n(f.gramm)).replace('.', ',')} g`;
  });
  const zeilen: (string | number | null | undefined)[][] = [
    ['Auftrag', anzahl(o.nr)],
    ['Datum', datumDe(o.datum)],
    ['Kunde', o.kunde],
    ['Teil', o.teil],
    ['Status', o.status],
    ['Bezahlt am', datumDe(o.bezahltAm)],
    ['Drucker', data.printers.find((p) => p.id === o.druckerId)?.name ?? ''],
    ['Filament', fil.join(' + ')],
    ['Druckzeit (h)', h],
    ['Stück', anzahl(o.stueck ?? 1)],
    ['Notiz', o.notiz],
    ...(ok ? [] : [['Prüfung', r.pruefung]]),
    leer,
    ['Leistung', 'Detail', 'Menge', 'Betrag'],
    ...pos.lines.map((l) => [l.leistung, l.detail, anzahl(l.menge), l.betrag]),
    ...(ok ? [['Summe netto', '', '', pos.total]] : []),
    ...(ok && pos.satz > 0
      ? [
          [`MwSt ${Math.round(pos.satz * 10000) / 100} %`, '', '', pos.mwst],
          ['Summe brutto', '', '', pos.brutto],
        ]
      : []),
    ...(ok
      ? [
          leer,
          ['Rechenweg', 'Betrag'],
          ['Material', r.material],
          ['Strom', r.strom],
          ['Maschine', r.maschine],
          ['Ausschuss', r.ausschuss],
          ['Arbeit', r.arbeit],
          ['Extras Einkauf', r.extrasEK],
          ['Selbstkosten', r.selbstkosten],
          ['Aufschlag', `${Math.round(r.aufschlag * 10000) / 100} %`],
          ...(n(r.eil) > 0 ? [['Eilzuschlag', n(r.eil)]] : []),
          ...(typeof r.preisBerechnet === 'number' ? [['Berechnet nach Aufschlag', r.preisBerechnet]] : []),
          ...(r.mindestpreis ? [['Mindestpreis greift', druckPreis]] : typeof r.preisBerechnet === 'number' && Math.abs(druckPreis - r.preisBerechnet) >= 0.005 ? [['Aufgerundet auf', druckPreis]] : []),
          ...(n(r.belegung) > 0 ? [['Belegungskosten', n(r.belegung)]] : []),
          ...(typeof r.postenVK === 'number' ? [['Weitere Positionen', r.postenVK]] : []),
          ...(n(r.staffel) > 0 ? [['Staffelpreis', -n(r.staffel)]] : []),
          ...(n(r.rabatt) > 0 ? [['Rabatt', -n(r.rabatt)]] : []),
          ...(n(o.versand) > 0 ? [['Versand', n(o.versand)]] : []),
          ['Preis (netto)', r.preisGueltig],
          ['Preis je Stück', r.preisStueck],
          ...(n(r.gebuehr) > 0 ? [[`Gebühr ${r.gebuehrName ?? ''}`.trim(), n(r.gebuehr)]] : []),
          ['Geldausgaben', r.geldausgaben],
          ['Bleibt in der Kasse', r.kasse],
          ['Gewinn nach Lohn und Maschine', r.gewinn],
        ]
      : []),
    ...((o.belege ?? []).length
      ? [
          leer,
          ['Beleg', 'Art', 'Datum', 'Netto', 'Brutto', 'Zu Rechnung', 'Storniert', 'Grund'],
          ...(o.belege ?? []).map((b) => [b.nr, b.art === 'storno' ? 'Storno' : 'Rechnung', datumDe(b.datum), b.netto, b.brutto, b.bezug ?? '', b.storniert ? 'ja' : '', b.grund ?? '']),
        ]
      : []),
  ];
  return [['Feld', 'Wert'], ...zeilen].map((z) => z.map(feld).join(';')).join('\r\n') + '\r\n';
}

/** Dateiname für den Export eines Auftrags, ohne Zeichen, die Windows nicht mag */
export const auftragDateiname = (o: Order) => `SlicERP Auftrag ${o.nr}${o.teil ? ` ${o.teil}` : ''}.csv`.replace(/[\/:*?"<>|]/g, '-');
