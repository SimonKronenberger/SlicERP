// Prüft Bestand (Filament und Extras), Fehldrucke, Stundenzähler und Datenübernahme. Aufruf: node scripts/verify-stock.ts
import { berechne, slots } from '../src/lib/calc.ts';
import { abschliessen, auftragsJahr, erledigt, migrateData, mitKunde } from '../src/lib/migrate.ts';
import { seedData } from '../src/lib/seed.ts';
import { abbuchen, bestand, extraStatus, materialStatus, spulenAusText, syncBestand } from '../src/lib/stock.ts';
import type { Order } from '../src/lib/types.ts';
import { laufzeit } from '../src/lib/wear.ts';

let fails = 0;
const check = (label: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}: ${JSON.stringify(got)}${ok ? '' : ` (erwartet ${JSON.stringify(want)})`}`);
};
const r2 = (v: number) => Math.round(v * 100) / 100;

const d = seedData();
const pla = () => d.materials.find((m) => m.id === 'm-sunlu-pla')!;
check('Seed SUNLU PLA Spulen', pla().spools.map((s) => `${s.farbe} ${s.restGramm}`), ['Dunkelgrün 1000', 'Gelb 1000', 'Grau 1000', 'Schwarz 1000']);
check('Seed Bambu PETG-HF', d.materials.find((m) => m.id === 'm-bambu-petghf')!.spools.map((s) => `${s.farbe} ${s.restGramm}`), ['Rot 360']);

// Auftrag 7 (60 g SUNLU PLA, Status Auftrag) ist reserviert, nicht abgebucht
check('Reserviert SUNLU PLA', materialStatus(d, pla()).reserviert, 60);

// Auftrag 6 (306,28 g, Spule Grau gewählt) wird bezahlt
const base = d.orders.find((o) => o.nr === 6)!;
const o6: Order = { ...base, filamente: [{ ...base.filamente[0], spoolId: 'm-sunlu-pla-s3' }] };
let r = syncBestand(d, o6, { ...o6, status: 'Bezahlt' });
const pla2 = r.materials.find((m) => m.id === 'm-sunlu-pla')!;
check('Abbuchung auf gewählte Spule', pla2.spools.find((s) => s.id === 'm-sunlu-pla-s3')!.restGramm, 693.72);
check('Bestand danach', bestand(pla2), 3693.72);
check('Buchung gemerkt', r.order.abgebucht, [{ materialId: 'm-sunlu-pla', spoolId: 'm-sunlu-pla-s3', gramm: 306.28 }]);

// zurück auf Angebot: alles zurückgebucht
const back = syncBestand({ ...d, materials: r.materials, extraItems: r.extraItems }, r.order, { ...r.order, status: 'Angebot' });
check('Zurückbuchen', bestand(back.materials.find((m) => m.id === 'm-sunlu-pla')!), 4000);
check('Buchung gelöscht', back.order.abgebucht, null);

// zu wenig Filament: Bambu PETG-HF hat 360 g, Auftrag braucht 500 g
const big: Order = { ...o6, filamente: [{ materialId: 'm-bambu-petghf', spoolId: '', gramm: 500 }], status: 'Auftrag' };
r = syncBestand(d, big, { ...big, status: 'Eigenbedarf' });
check('Fehlmenge gemeldet', r.fehlend, [{ id: 'm-bambu-petghf', art: 'material', name: 'Bambu PETG-HF', menge: 140, einheit: 'g' }]);
check('Spule leer', r.materials.find((m) => m.id === 'm-bambu-petghf')!.spools[0].restGramm, 0);

// mehrere Filamente (AMS): drei Zeilen, zwei Materialien
const multi: Order = {
  ...o6,
  filamente: [
    { materialId: 'm-sunlu-pla', spoolId: '', gramm: 100 },
    { materialId: 'm-sunlu-plaplus', spoolId: '', gramm: 50 },
    { materialId: 'm-sunlu-pla', spoolId: '', gramm: 20 },
  ],
};
r = syncBestand(d, multi, { ...multi, status: 'Bezahlt' });
check('AMS: PLA abgebucht', bestand(r.materials.find((m) => m.id === 'm-sunlu-pla')!), 3880);
check('AMS: PLA+ abgebucht', bestand(r.materials.find((m) => m.id === 'm-sunlu-plaplus')!), 4950);
check('AMS: Materialkosten', r2(berechne(multi, d).material), r2((120 * 32.29) / 4 / 1000 + (50 * 12.76) / 1000));
check('Slots X2D (1 AMS + Doppeldüse)', slots(d.printers[0]), 5);
check('Slots P1S ohne AMS', slots(d.printers[1]), 1);
check('Slots 4 AMS ohne Doppeldüse', slots({ ...d.printers[1], amsAnzahl: 4 }), 16);

// alte bezahlte Aufträge (aus Excel, nie abgebucht) bleiben beim Speichern unberührt
const o1 = d.orders.find((o) => o.nr === 1)!;
r = syncBestand(d, o1, { ...o1, notiz: 'geändert' });
check('Altbestand nicht abgebucht', r.order.abgebucht, null);

// Extras-Bestand: 30 Einschmelzgewinde im Lager, Auftrag 4 braucht 12
const dx = { ...d, extraItems: d.extraItems.map((e) => (e.id === 'x-m5' ? { ...e, bestand: 30, mindestBestand: 20 } : e)) };
const st = extraStatus(dx, dx.extraItems.find((e) => e.id === 'x-m5')!);
check('Extras reserviert / frei / knapp', [st.reserviert, st.frei, st.knapp], [12, 18, true]);
const o4 = dx.orders.find((o) => o.nr === 4)!;
r = syncBestand(dx, o4, { ...o4, status: 'Bezahlt' });
check('Extras abgebucht', r.extraItems.find((e) => e.id === 'x-m5')!.bestand, 18);
check('Extras-Buchung gemerkt', r.order.extrasAbgebucht, [{ extraId: 'x-m5', menge: 12 }]);
const r4 = syncBestand({ ...dx, materials: r.materials, extraItems: r.extraItems }, r.order, { ...r.order, status: 'Auftrag' });
check('Extras zurückgebucht', r4.extraItems.find((e) => e.id === 'x-m5')!.bestand, 30);
const wenig = { ...dx, extraItems: dx.extraItems.map((e) => (e.id === 'x-m5' ? { ...e, bestand: 5 } : e)) };
check('Extras Fehlmenge', syncBestand(wenig, o4, { ...o4, status: 'Bezahlt' }).fehlend, [
  { id: 'm-sunlu-asa', art: 'material', name: 'SUNLU ASA', menge: 971.84, einheit: 'g' },
  { id: 'x-m5', art: 'extra', name: 'M5x9,5 Einschmelzgewinde', menge: 7, einheit: 'Stk' },
]);
// bei Fehlmenge nur das wirklich Abgebuchte merken, sonst entsteht beim Zurückbuchen Bestand aus dem Nichts
const rw = syncBestand(wenig, o4, { ...o4, status: 'Bezahlt' });
check('Extras-Buchung bei Fehlmenge', rw.order.extrasAbgebucht, [{ extraId: 'x-m5', menge: 5 }]);
const rw2 = syncBestand({ ...wenig, materials: rw.materials, extraItems: rw.extraItems }, rw.order, { ...rw.order, status: 'Angebot' });
check('Zurückbuchen nach Fehlmenge', rw2.extraItems.find((e) => e.id === 'x-m5')!.bestand, 5);

// Fehldruck: 40 g PLA weg, unabhängig vom Status
const fd = abbuchen(d.materials, [{ materialId: 'm-sunlu-pla', spoolId: 'm-sunlu-pla-s2', gramm: 40 }]);
check('Fehldruck abgebucht', fd.materials.find((m) => m.id === 'm-sunlu-pla')!.spools.find((s) => s.id === 'm-sunlu-pla-s2')!.restGramm, 960);

// Stundenzähler: Auftrag 7 (2 h) bezahlt auf Hauptdüse + PEI, dazu 30 min Fehldruck
const dw = {
  ...d,
  orders: d.orders.map((o) =>
    o.nr === 7
      ? { ...o, status: 'Bezahlt' as const, duesen: ['t-x2d-haupt'], platteId: 't-platte-pei', fehldrucke: [{ id: 'f1', datum: '2026-12-02', filamente: [], minuten: 30, notiz: '', abgebucht: [] }] }
      : o.nr === 5
        ? { ...o, duesen: ['t-x2d-haupt'] } // Status Auftrag: zählt noch nicht
        : o,
  ),
};
const haupt = dw.teile.find((t) => t.id === 't-x2d-haupt')!;
check('Düse Stunden (2 h + 0,5 h Fehldruck)', laufzeit(haupt, dw).stunden, 2.5);
check('Düse mit Startwert über Grenze', laufzeit({ ...haupt, startStunden: 198, grenzeStunden: 200 }, dw).faellig, true);
check('Platte Stunden', laufzeit(dw.teile.find((t) => t.id === 't-platte-pei')!, dw).stunden, 2.5);
check('Nebendüse unbenutzt', laufzeit(dw.teile.find((t) => t.id === 't-x2d-neben')!, dw).stunden, 0);

// Kunden: gleicher Name (andere Schreibweise) wird zugeordnet, neuer Name angelegt
const mk = mitKunde(d.kunden, { ...o6, kunde: 'ben ', kundeId: '' });
check('Kunde zugeordnet', [mk.order.kundeId, mk.kunden.length], ['k-ben', 4]);
const mk2 = mitKunde(d.kunden, { ...o6, kunde: 'Lisa Neu', kundeId: '' });
check('Kunde angelegt', [mk2.kunden.length, mk2.kunden[4].name, mk2.order.kundeId === mk2.kunden[4].id], [5, 'Lisa Neu', true]);

// Jahresabschluss-Regeln
check('Erledigt', d.orders.map(erledigt), [true, true, true, false, false, false, false]);
check('Auftragsjahr', [auftragsJahr({ ...o6, bezahltAm: '2025-12-30' }), auftragsJahr(o6), auftragsJahr({ ...o6, datum: null })], [2025, 2026, null]);

const ab = abschliessen(
  d.orders.map((o) => (o.nr === 5 ? { ...o, status: 'Bezahlt' as const, bezahltAm: '2027-01-03' } : o)),
  2026,
);
check('Jahresabschluss 2026', [ab.anzahl, ab.orders.map((o) => o.archiv)], [3, [2026, 2026, 2026, null, null, null, null]]);

// Datenübernahme Version 2 → 3
const v2 = {
  version: 2,
  settings: d.settings,
  printers: d.printers.map(({ amsAnzahl, doppelDuese, ...p }) => p),
  materials: d.materials,
  extraItems: d.extraItems.map(({ bestand, mindestBestand, link, ...e }) => e),
  orders: [
    { id: 'a', nr: 1, kunde: 'Ben', teil: 'X', status: 'Auftrag', mat1Id: 'm-sunlu-pla', gramm1: 10, spool1Id: '', mat2Id: 'm-sunlu-petg', gramm2: 5, spool2Id: 's', extras: [] },
    { id: 'b', nr: 2, kunde: 'ben', teil: 'Y', status: 'Angebot', mat1Id: 'm-sunlu-pla', gramm1: 3, spool1Id: '', mat2Id: '', gramm2: null, spool2Id: '', extras: [] },
  ],
};
const v3 = migrateData(v2);
check('Migration Filamente', v3.orders.map((o) => o.filamente.length), [2, 1]);
check('Migration zweite Spule', v3.orders[0].filamente[1], { materialId: 'm-sunlu-petg', spoolId: 's', gramm: 5 });
check('Migration Kunden', [v3.kunden.length, v3.orders[0].kundeId === v3.orders[1].kundeId], [1, true]);
check('Migration Drucker', v3.printers.map((p) => [p.amsAnzahl, p.doppelDuese]), [
  [1, true],
  [0, false],
]);
check('Migration Teile + Version', [v3.teile.length, v3.version], [3, 3]);

check('Text "Rot 360 g, Weiß 1000 g"', spulenAusText('Rot 360 g, Weiß 1000 g', 2, 1360, () => 'x').map((s) => s.restGramm), [360, 1000]);
check('Farben passen nicht', spulenAusText('', 2, 1500, () => 'x').map((s) => s.restGramm), [750, 750]);

console.log(fails ? `\n${fails} Fehler` : '\nBestandslogik in Ordnung.');
process.exit(fails ? 1 : 0);
