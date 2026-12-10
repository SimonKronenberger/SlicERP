// Prüft die Geldrechnung mit festen Zahlen (Material, Strom, Ausschuss, Rabatt, MwSt und die Funktionen ab 1.4.2).
// Aufruf: node scripts/verify-calc.ts
import { berechne, ergebnis, mitMwst, positionen } from '../src/lib/calc.ts';
import { eRechnungXml } from '../src/lib/erechnung.ts';
import { auftragCsv, auftragDateiname, datevCsv } from '../src/lib/export.ts';
import { PROBLEME } from '../src/lib/fehlerhilfe.ts';
import { QUELLEN_FEHLERHILFE, QUELLEN_VERSCHLEISS } from '../src/lib/quellen.ts';
import { seedData } from '../src/lib/seed.ts';
import type { Beleg, Data, Order } from '../src/lib/types.ts';

let fails = 0;
const check = (label: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}: ${JSON.stringify(got)}${ok ? '' : ` (erwartet ${JSON.stringify(want)})`}`);
};
const r2 = (v: number | undefined) => Math.round((v ?? 0) * 100) / 100;
const r4 = (v: number | undefined) => Math.round((v ?? 0) * 10000) / 10000;

// feste Testwerte: 20 €/kg, Drucker 0,30 €/h, 0,2 kW, Strom 0,30 €/kWh, 10 % Ausschuss, Rüsten 10 min à 30 €/h, 30 % Aufschlag
const seed = seedData();
const basis: Data = {
  ...seed,
  settings: {
    ...seed.settings,
    strompreis: 0.3,
    lohnRuesten: 30,
    lohnCAD: 40,
    ruestMin: 10,
    aufschlag: 0.3,
    mindestpreis: 0,
    rundung: 0,
    aufschlagExtras: 0.2,
    ausschuss: { PLA: 0.1, PETG: 0.1, 'ASA/ABS': 0.1, TPU: 0.1 },
    mwstAktiv: false,
    modus: 'privat',
    funktionen: { eil: true, staffel: true, gebuehren: true, positionen: true, sammeldruck: true, mwst: true },
    staffel: [{ abStueck: 10, nachlass: 0.1 }],
    gebuehren: [{ id: 'g1', name: 'PayPal', prozent: 0.0249, fest: 0.35 }],
  },
  printers: [{ id: 'p', name: 'Test', anschaffung: 1000, zubehoer: 0, nutzungsdauer: 5000, wartung: 0.1, kw: { PLA: 0.2, PETG: 0.2, 'ASA/ABS': 0.2, TPU: 0.2 }, verkauftFuer: null, bambuKennung: '', amsAnzahl: 0, doppelDuese: false }],
  materials: [{ id: 'm', name: 'Test PLA', hersteller: '', typ: 'PLA', sorte: '', klasse: 'PLA', preisSpule: 20, grammSpule: 1000, link: '', mindestGramm: null, spools: [], notiz: '' }],
  extraItems: [],
  orders: [],
  sammeldrucke: [],
};
const auftrag = (patch: Partial<Order> = {}): Order => ({
  ...seed.orders[0],
  id: 'o',
  nr: 1,
  druckerId: 'p',
  filamente: [{ materialId: 'm', spoolId: '', gramm: 100 }],
  stunden: 2,
  minuten: 0,
  stueck: 1,
  platten: 1,
  nacharbeitMin: null,
  konstruktionH: null,
  versand: null,
  aufschlag: null,
  vereinbart: null,
  extras: [],
  rabatt: null,
  rolle: null,
  frozen: null,
  status: 'Angebot',
  ...patch,
});

// Grundrechnung
const r = berechne(auftrag(), basis);
check('Material 100 g à 20 €/kg', r2(r.material), 2);
check('Strom 2 h × 0,2 kW × 0,30 €', r2(r.strom), 0.12);
check('Maschine 2 h × 0,30 €/h', r2(r.maschine), 0.6);
check('Ausschuss 10 % von Material+Strom+Maschine', r4(r.ausschuss), 0.272);
check('Arbeit 10 min Rüsten à 30 €/h', r2(r.arbeit), 5);
check('Selbstkosten', r4(r.selbstkosten), 7.992);
check('Preis mit 30 % Aufschlag', r2(r.preisGueltig), 10.39);
check('Geldausgaben (Material+Strom mit Ausschuss)', r4(r.geldausgaben), 2.332);
check('Gewinn nach Lohn', r4(r.gewinn), 2.398);

// Mindestpreis und Rundung
check('Mindestpreis greift', berechne(auftrag(), { ...basis, settings: { ...basis.settings, mindestpreis: 15 } }).preisGueltig, 15);
check('Aufrunden auf 0,50 €', berechne(auftrag(), { ...basis, settings: { ...basis.settings, rundung: 0.5 } }).preisGueltig, 10.5);

// Rabatt
check('Rabatt 10 %', [r2(berechne(auftrag({ rabatt: { art: 'prozent', wert: 0.1 } }), basis).rabatt), r2(berechne(auftrag({ rabatt: { art: 'prozent', wert: 0.1 } }), basis).preisGueltig)], [1.04, 9.35]);
check('Rabatt 3 € fest', r2(berechne(auftrag({ rabatt: { art: 'betrag', wert: 3 } }), basis).preisGueltig), 7.39);
check('Vereinbarter Preis gilt, Rabatt nicht', berechne(auftrag({ vereinbart: 12, rabatt: { art: 'prozent', wert: 0.5 } }), basis).preisGueltig, 12);

// MwSt
const mw = { ...basis, settings: { ...basis.settings, mwstAktiv: true, mwst: 0.19 } };
const rm = berechne(auftrag(), mw);
check('MwSt 19 % auf 10,39 €', mitMwst(rm.preisGueltig, rm.mwstSatz), { netto: 10.39, satz: 0.19, mwst: 1.97, brutto: 12.36 });
check('MwSt aus, wenn Funktion abgeschaltet', berechne(auftrag(), { ...mw, settings: { ...mw.settings, funktionen: { ...mw.settings.funktionen, mwst: false } } }).mwstSatz, 0);

// Eilzuschlag 25 % auf den Druck nach Aufschlag
const re = berechne(auftrag({ eilZuschlag: 0.25 }), basis);
check('Eilzuschlag', [re.eil, r2(re.preisGueltig)], [2.6, 12.99]);
check('Eilzuschlag aus, wenn Funktion abgeschaltet', r2(berechne(auftrag({ eilZuschlag: 0.25 }), { ...basis, settings: { ...basis.settings, funktionen: { eil: false } } }).preisGueltig), 10.39);

// Belegungskosten: fester Betrag ohne Aufschlag
const rb = berechne(auftrag({ belegung: 5 }), basis);
check('Belegungskosten 5 €', [rb.belegung, r2(rb.preisGueltig), r4(rb.gewinn)], [5, 15.39, 7.398]);

// weitere Positionen: 2 × 3,333 € (Einkauf 1 €)
const rp = berechne(auftrag({ posten: [{ id: 'x', text: 'Montage', menge: 2, preis: 3.333, einkauf: 1 }] }), basis);
check('Positionen Verkauf/Einkauf', [rp.postenVK, rp.postenEK], [6.67, 2]);
check('Positionen im Preis und Gewinn', [r2(rp.preisGueltig), r4(rp.gewinn), r4(rp.geldausgaben)], [17.06, 7.068, 4.332]);

// Staffelpreis ab 10 Stück 10 %
const rs = berechne(auftrag({ stueck: 10 }), basis);
check('Staffelpreis', [rs.staffel, rs.staffelAnteil, r2(rs.preisGueltig), r2(rs.preisStueck)], [1.04, 0.1, 9.35, 0.94]);
check('Staffel greift unter 10 Stück nicht', berechne(auftrag({ stueck: 9 }), basis).staffel, undefined);

// Gebühr vom Bruttopreis: 2,49 % + 0,35 €
const rg = berechne(auftrag({ gebuehrId: 'g1' }), basis);
check('Gebühr PayPal', [rg.gebuehr, rg.gebuehrName, r4(rg.gewinn)], [0.61, 'PayPal', 1.788]);
check('Gebühr vom Brutto bei MwSt', berechne(auftrag({ gebuehrId: 'g1' }), mw).gebuehr, Math.round((12.36 * 0.0249 + 0.35) * 100) / 100);

// Sammeldruck: 4 h, eine Platte, A 100 g und B 300 g → Druckzeit nach Gewicht, Rüsten gleich verteilt
const a = auftrag({ id: 'a', sammelId: 'sd' });
const b = auftrag({ id: 'b', nr: 2, sammelId: 'sd', filamente: [{ materialId: 'm', spoolId: '', gramm: 300 }] });
const ds: Data = { ...basis, orders: [a, b], sammeldrucke: [{ id: 'sd', name: 'Platte 1', stunden: 4, minuten: 0, platten: 1 }] };
const ra = berechne(a, ds);
const rbb = berechne(b, ds);
check('Sammeldruck Anteil A', [ra.sammelAnteil, ra.druckH, r2(ra.arbeit)], [0.25, 1, 2.5]);
check('Sammeldruck Anteil B', [rbb.sammelAnteil, rbb.druckH, r2(rbb.arbeit)], [0.75, 3, 2.5]);
check('Sammeldruck: Maschine zusammen wie ein Druck', r2(ra.maschine + rbb.maschine), r2(4 * 0.3));
check('Sammeldruck aus: eigene Zeit', berechne(a, { ...ds, settings: { ...ds.settings, funktionen: { sammeldruck: false } } }).druckH, 2);

// Positionen auf dem Dokument ergeben den Preis (alles zusammen)
const alles = auftrag({ eilZuschlag: 0.25, belegung: 5, stueck: 10, rabatt: { art: 'prozent', wert: 0.05 }, versand: 4.9, posten: [{ id: 'x', text: 'Montage', menge: 2, preis: 3.333, einkauf: 1 }] });
const ral = berechne(alles, basis);
const pos = positionen(alles, basis);
check('Dokumentzeilen = Preis', r2(pos.lines.reduce((s, l) => s + l.betrag, 0)), r2(ral.preisGueltig));
check('Dokument Summe = Preis', r2(pos.total), r2(ral.preisGueltig));

// festgeschriebene Aufträge bleiben, auch wenn sich Einstellungen ändern
const fest = auftrag({ frozen: { am: '2026-12-01', result: r } });
check('Festgeschrieben unverändert', ergebnis(fest, { ...basis, settings: { ...basis.settings, aufschlag: 1, strompreis: 1 } }).preisGueltig, r.preisGueltig);

// E-Rechnung und Export
const zeilen = positionen(auftrag(), mw).lines;
const beleg: Beleg = { art: 'rechnung', nr: 'R-2026-001', datum: '2026-12-09', zeilen, netto: 10.39, satz: 0.19, mwst: 1.97, brutto: 12.36, kunde: 'Kunde', adresse: 'Straße 1\n12345 Ort' };
const xml = eRechnungXml(beleg, { ...mw, settings: { ...mw.settings, absender: 'Test' } } as Data, 'EUR');
check('E-Rechnung Art 380', xml.includes('<ram:TypeCode>380</ram:TypeCode>'), true);
check('E-Rechnung Bruttosumme', xml.includes('<ram:GrandTotalAmount>12.36</ram:GrandTotalAmount>'), true);
const storno: Beleg = { ...beleg, art: 'storno', nr: 'R-2026-002', bezug: 'R-2026-001', grund: 'Test', zeilen: zeilen.map((z) => ({ ...z, betrag: -z.betrag })), netto: -10.39, mwst: -1.97, brutto: -12.36 };
const xs = eRechnungXml(storno, mw, 'EUR');
check('Storno als Gutschrift 381 mit positiver Summe', [xs.includes('<ram:TypeCode>381</ram:TypeCode>'), xs.includes('<ram:GrandTotalAmount>12.36</ram:GrandTotalAmount>')], [true, true]);
// BR-CO-25: ohne Zahlungsziel stehen Zahlungsbedingungen drin; Steuerzeichen aus Eingaben fliegen raus (sonst kein gültiges XML)
const ohneZiel = eRechnungXml({ ...beleg, kunde: 'A\u0001B & <C>' }, { ...mw, settings: { ...mw.settings, absender: 'Test', zahlungszielTage: 0 } } as Data, 'EUR');
check('E-Rechnung: Zahlungsbedingungen ohne Zahlungsziel', [ohneZiel.includes('<ram:SpecifiedTradePaymentTerms>'), ohneZiel.includes('Zahlbar sofort')], [true, true]);
check('E-Rechnung: Steuerzeichen entfernt, Sonderzeichen maskiert', [ohneZiel.includes('\u0001'), ohneZiel.includes('AB &amp; &lt;C&gt;')], [false, true]);
const dv = datevCsv({ ...mw, orders: [auftrag({ belege: [beleg, storno] })] });
check('DATEV: Rechnung S, Storno H', [dv.includes('12,36;S'), dv.includes('12,36;H')], [true, true]);

const ein = auftragCsv(auftrag({ teil: 'Halter: groß', posten: [{ id: 'x', text: 'Montage', menge: 2, preis: 3.333, einkauf: 1 }] }), basis);
check('Einzelauftrag: Preis und Position', [ein.includes('Preis (netto);17,06'), ein.includes('Montage;3,33 € je Stück;2;6,67'), ein.split(String.fromCharCode(13, 10)).includes('Auftrag;1'), ein.includes('Filament;Test PLA 100 g')], [true, true, true, true]);
const einMin = auftragCsv(auftrag(), { ...basis, settings: { ...basis.settings, mindestpreis: 15 } });
check('Einzelauftrag: Mindestpreis im Rechenweg', [einMin.includes('Berechnet nach Aufschlag;10,39'), einMin.includes('Mindestpreis greift;15,00')], [true, true]);
const einRund = auftragCsv(auftrag(), { ...basis, settings: { ...basis.settings, rundung: 0.5 } });
check('Einzelauftrag: Aufrunden im Rechenweg', [einRund.includes('Aufgerundet auf;10,50'), einRund.includes('Mindestpreis')], [true, false]);
check('Einzelauftrag: ohne Mindestpreis keine Zusatzzeile', [ein.includes('Mindestpreis'), ein.includes('Aufgerundet')], [false, false]);
check('Einzelauftrag: Dateiname ohne Sonderzeichen', auftragDateiname(auftrag({ teil: 'Halter: groß' })), 'SlicERP Auftrag 1 Halter- groß.csv');

const ohneQuelle = PROBLEME.filter((p) => !QUELLEN_FEHLERHILFE[p.id]?.length).map((p) => p.id);
check('Fehlerhilfe: jedes Problem hat eine Quelle', ohneQuelle, []);
const alleQuellen = [...Object.values(QUELLEN_FEHLERHILFE).flat(), ...QUELLEN_VERSCHLEISS];
check('Quellen: nur https-Adressen, keine verwaisten Einträge', [alleQuellen.every((q) => q.url.startsWith('https://') && !/\s/.test(q.url)), Object.keys(QUELLEN_FEHLERHILFE).filter((id) => !PROBLEME.some((p) => p.id === id))], [true, []]);

console.log(fails ? `\n${fails} Prüfung(en) fehlgeschlagen` : '\nAlle Rechenprüfungen OK');
process.exit(fails ? 1 : 0);
