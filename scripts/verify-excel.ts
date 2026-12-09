// Vergleicht die App-Berechnung mit den Werten, die Excel für die Startdaten berechnet hat.
// Aufruf: node scripts/verify-excel.ts
import { auswertung, berechne, positionen } from '../src/lib/calc.ts';
import { slots } from '../src/lib/calc.ts';
import { buildHtml } from '../src/lib/doc-html.ts';
import { DRUCKER_VORLAGEN, mitVorlage } from '../src/lib/drucker-vorlagen.ts';
import { migrateData } from '../src/lib/migrate.ts';
import { duesenPlaetze } from '../src/lib/wear.ts';
import { seedData } from '../src/lib/seed.ts';

const data = seedData();
const excel: Record<number, Record<string, number>> = {
  1: { preisVorschlag: 15.5, preisGueltig: 16, kasse: 10.7000782, gewinn: 4.4578782, selbstkosten: 11.5421218, geldausgaben: 5.2999218 },
  2: { preisVorschlag: 21, preisGueltig: 20, kasse: 8.5750553, gewinn: 3.8637553, selbstkosten: 16.1362447, geldausgaben: 11.4249447 },
  3: { preisVorschlag: 21, preisGueltig: 20, kasse: 8.5750553, gewinn: 3.8637553, selbstkosten: 16.1362447 },
  4: { preisVorschlag: 67, preisGueltig: 67, kasse: 36.044756784, gewinn: 16.038881296, selbstkosten: 50.961118704, geldausgaben: 30.955243216, extrasEK: 2.0376, extrasVK: 3 },
  5: { preisVorschlag: 5, preisGueltig: 5, preisStueck: 1.25, kasse: 4.249240322, gewinn: 1.324317346, selbstkosten: 3.675682654 },
  6: { preisVorschlag: 20.5, kasse: 17.037164995, gewinn: 4.943455105, selbstkosten: 15.556544895, material: 2.4724453, strom: 0.8254928, maschine: 4.3749618, arbeit: 7.5 },
  7: { preisVorschlag: 5, kasse: 4.3897589, gewinn: 1.3509073, selbstkosten: 3.6490927 },
};

let fails = 0;
const check = (label: string, got: number, want: number) => {
  const ok = Math.abs(got - want) < 1e-6;
  if (!ok) fails++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}: app=${got} excel=${want}`);
};

for (const o of data.orders) {
  const r = berechne(o, data);
  if (r.pruefung !== 'OK') {
    fails++;
    console.log(`FAIL Nr ${o.nr}: Prüfung ${r.pruefung}`);
    continue;
  }
  for (const [k, v] of Object.entries(excel[o.nr])) check(`Nr ${o.nr} ${k}`, (r as any)[k], v);
}

const a = auswertung(data);
check('Auswertung bezahlt', a.bezahlt, 3);
check('Auswertung Umsatz', a.umsatz, 56);
check('Auswertung Geldausgaben', a.geldausgaben, 28.1498112);
check('Auswertung Gewinn', a.gewinn, 12.1853888);
check('Auswertung Arbeitsstunden', a.arbeitH, 0.25);
check('Auswertung offene Aufträge', a.offeneAuftraege, 77);
check('Auswertung offene Angebote', a.offeneAngebote, 20.5);
check('Refinanzierung P1S Kasse', a.drucker[1].kasse, 27.8501888);
check('Refinanzierung gesamt offen', a.druckerGesamt.offen, 1005.1298112);

const p = positionen(data.orders[3], data);
check('Angebot A-4 Druckzeile', p.lines[0].betrag, 64);
check('Angebot A-4 Extrazeile', p.lines[1].betrag, 3);
check('Angebot A-4 Gesamt', p.total, 67);
check('Angebot A-4 ohne MwSt: brutto = netto', p.brutto, 67);

// Mindestpreis: der berechnete Wert bleibt sichtbar (Nr 5 und 7 liegen darunter)
const r5 = berechne(data.orders[4], data);
check('Nr 5 Mindestpreis greift', Number((r5.preisBerechnet ?? 99) < r5.preisVorschlag), 1);
check('Nr 5 Vorschlag = Mindestpreis', r5.preisVorschlag, data.settings.mindestpreis);
const r1 = berechne(data.orders[0], data);
check('Nr 1 Mindestpreis greift nicht', Number(r1.mindestpreis), 0);
check('Nr 1 berechnet ≤ Vorschlag (nur aufgerundet)', Number((r1.preisBerechnet ?? 99) <= r1.preisVorschlag), 1);

// Mehrwertsteuer: Preise bleiben netto, auf den Belegen kommt sie obendrauf
const mitSt = { ...data, settings: { ...data.settings, mwstAktiv: true, mwst: 0.19 } };
const pm = positionen(mitSt.orders[3], mitSt);
check('MwSt: Netto unverändert', pm.total, 67);
check('MwSt: 19 % von 67', pm.mwst, 12.73);
check('MwSt: Brutto', pm.brutto, 79.73);
check('MwSt: Auswertung bleibt netto', auswertung(mitSt).umsatz, 56);
check('MwSt aus: Satz 0', berechne(data.orders[0], data).mwstSatz ?? -1, 0);
const html = buildHtml('rechnung', mitSt.orders[3], { ...mitSt, settings: { ...mitSt.settings, steuernummer: 'DE123456789' } });
check('Rechnung: MwSt-Zeile', Number(html.includes('zzgl. 19 % MwSt.')), 1);
check('Rechnung: Brutto-Summe', Number(html.includes('Gesamtbetrag (brutto)')), 1);
check('Rechnung: Steuernummer', Number(html.includes('DE123456789')), 1);
check('Rechnung ohne MwSt: keine MwSt-Zeile', Number(buildHtml('rechnung', data.orders[3], data).includes('MwSt')), 0);
// festgeschriebener Auftrag behält seinen Satz, auch wenn die MwSt später ausgeschaltet wird
const eingefroren = { ...data.orders[3], frozen: { am: '2026-12-01', result: berechne(mitSt.orders[3], mitSt) } };
check('Festgeschrieben: Satz bleibt', positionen(eingefroren, data).mwst, 12.73);

// Werkzeugwechsler: P3C 7, H3C 9 Werkzeuge mit eigener Düse und eigenem Filament
const basis = data.printers[0];
const p3c = mitVorlage(basis, DRUCKER_VORLAGEN.find((v) => v.id === 'p3c')!);
const h3c = mitVorlage(basis, DRUCKER_VORLAGEN.find((v) => v.id === 'h3c')!);
check('P3C Filamente gleichzeitig', slots({ ...p3c, amsAnzahl: 0 }), 7);
check('P3C Düsenplätze', duesenPlaetze(p3c), 7);
check('H3C Filamente gleichzeitig', slots({ ...h3c, amsAnzahl: 1 }), 9);
check('H3C Düsenplätze', duesenPlaetze(h3c), 9);
check('H3C mit 4 AMS: AMS-Slots zählen', slots({ ...h3c, amsAnzahl: 4 }), 16);
check('X2D bleibt Doppeldüse', slots({ ...mitVorlage(basis, DRUCKER_VORLAGEN.find((v) => v.id === 'x2d')!), amsAnzahl: 1 }), 5);
const alt = migrateData({ ...data, printers: [{ ...basis, bambuKennung: 'N10', werkzeuge: undefined }, { ...basis, id: 'pp', bambuKennung: 'N11', werkzeuge: 3 }] });
check('Migration: alter H3C bekommt 9 Werkzeuge', alt.printers[0].werkzeuge ?? 0, 9);
check('Migration: eigene Einstellung bleibt', alt.printers[1].werkzeuge ?? 0, 3);

console.log(fails ? `\n${fails} Abweichung(en)` : '\nAlle Werte stimmen mit Excel überein.');
process.exit(fails ? 1 : 0);
