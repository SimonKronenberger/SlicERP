// Beispiel-Startdaten (erfunden). Die öffentliche Fassung wird mit seed-leer.ts gebaut und startet leer;
// diese Datei dient den Rechenprüfungen und dem Selbstbau ohne --weitergabe.
import { spulenAusText } from './stock.ts';
import type { Data, Kunde, Material, Order, Verschleissteil } from './types';

// Spulen aus Anzahl, Rest und Farben
const mat = (id: string, name: string, hersteller: string, klasse: Material['klasse'], preisSpule: number | null, grammSpule: number, spulen: number | null, restGramm: number | null, farben: string, notiz = ''): Material => {
  let i = 0;
  return {
    id,
    name,
    hersteller,
    klasse,
    preisSpule,
    grammSpule,
    link: '',
    mindestGramm: null,
    spools: spulenAusText(farben, spulen, restGramm, () => `${id}-s${++i}`),
    notiz,
  };
};

const order = ({ mat, g, ...o }: Partial<Order> & Pick<Order, 'id' | 'nr' | 'teil' | 'status'> & { mat?: string; g?: number }): Order => ({
  datum: null,
  kunde: '',
  kundeId: o.kunde ? `k-${o.kunde.toLowerCase().replace(/[^a-z]/g, '')}` : '',
  druckerId: '',
  filamente: mat ? [{ materialId: mat, spoolId: '', gramm: g ?? null }] : [],
  duesen: [],
  platteId: '',
  stunden: null,
  minuten: null,
  stueck: 1,
  platten: 1,
  nacharbeitMin: null,
  konstruktionH: null,
  versand: null,
  aufschlag: null,
  vereinbart: null,
  notiz: '',
  extras: [],
  bezahltAm: null,
  frozen: null,
  abgebucht: null,
  extrasAbgebucht: null,
  fehldrucke: [],
  archiv: null,
  ...o,
});

const kunde = (name: string): Kunde => ({ id: `k-${name.toLowerCase().replace(/[^a-z]/g, '')}`, name, adresse: '', email: '', telefon: '', notiz: '' });

/** Startausstattung, bitte in den Stammdaten anpassen */
export const standardTeile = (x2d = 'p-x2d'): Verschleissteil[] => [
  { id: 't-x2d-haupt', art: 'duese', name: '0,4 Hauptdüse', durchmesser: 0.4, typ: 'Gehärtet', druckerId: x2d, startStunden: null, grenzeStunden: null, aktiv: true, notiz: '' },
  { id: 't-x2d-neben', art: 'duese', name: '0,4 Nebendüse', durchmesser: 0.4, typ: 'Gehärtet', druckerId: x2d, startStunden: null, grenzeStunden: null, aktiv: true, notiz: '' },
  { id: 't-platte-pei', art: 'platte', name: 'Textured PEI', durchmesser: null, typ: 'Textured PEI', druckerId: '', startStunden: null, grenzeStunden: null, aktiv: true, notiz: '' },
];

export const seedData = (): Data => ({
  version: 3,
  settings: {
    strompreis: 0.3026,
    lohnRuesten: 30,
    lohnCAD: 30,
    ruestMin: 5,
    aufschlag: 0.3,
    mindestpreis: 5,
    rundung: 0.5,
    gueltigTage: 14,
    aufschlagExtras: 0.5,
    absender: 'Maker Workshop',
    kontakt: '',
    hinweis: '3D-Druck-Teile: leichte Schichtlinien sind verfahrensbedingt.',
    rechnungHinweis: '',
    zahlungsInfo: '',
    zahlungszielTage: 14,
    ausschuss: { PLA: 0.05, PETG: 0.08, 'ASA/ABS': 0.12, TPU: 0.1 },
    warnGramm: 200,
    abbuchenBei: 'Bezahlt',
  },
  printers: [
    {
      id: 'p-x2d',
      name: 'Bambu X2D',
      anschaffung: 749,
      zubehoer: 33.98,
      nutzungsdauer: 5000,
      wartung: 0.1,
      kw: { PLA: 0.16, PETG: 0.18, 'ASA/ABS': 0.33, TPU: 0.16 },
      verkauftFuer: null,
      bambuKennung: 'N6',
      amsAnzahl: 1,
      doppelDuese: true,
    },
    {
      id: 'p-p1s',
      name: 'Bambu P1S',
      anschaffung: 550,
      zubehoer: 0,
      nutzungsdauer: 5000,
      wartung: 0.1,
      kw: { PLA: 0.12, PETG: 0.15, 'ASA/ABS': 0.2, TPU: 0.12 },
      verkauftFuer: 300,
      bambuKennung: 'C12',
      amsAnzahl: 0,
      doppelDuese: false,
    },
  ],
  materials: [
    mat('m-bambu-pla', 'Bambu PLA Basic', 'Bambu Lab', 'PLA', 25.99, 1000, null, null, ''),
    mat('m-bambu-petghf', 'Bambu PETG-HF', 'Bambu Lab', 'PETG', 25.99, 1000, 1, 360, 'Rot 360 g'),
    mat('m-sunlu-asa', 'SUNLU ASA', 'SUNLU', 'ASA/ABS', 22.99, 1000, null, null, '', 'Preis aus Bambu-Filamentprofil, bitte prüfen'),
    mat('m-sunlu-petghf', 'SUNLU PETG HF', 'SUNLU', 'PETG', 24.99, 2000, null, null, ''),
    mat('m-sunlu-pla', 'SUNLU PLA', 'SUNLU', 'PLA', 32.29, 4000, 4, 4000, 'Dunkelgrün, Gelb, Grau, Schwarz je 1000 g'),
    mat('m-overture', 'Overture Matte PLA', 'Overture', 'PLA', null, 1000, 1, 304, 'Gelbgrün 304 g', 'Preis bitte eintragen'),
    mat('m-pla-ohne', 'PLA (ohne Marke)', '', 'PLA', null, 1000, 2, 2000, 'Rot, Weiß je 1000 g', 'Preis bitte eintragen'),
    mat('m-sunlu-petg', 'SUNLU PETG', 'SUNLU', 'PETG', 24.99, 2000, 1, 1000, 'Schwarz 1000 g'),
    mat('m-sunlu-plaplus', 'SUNLU PLA+', 'SUNLU', 'PLA', 12.76, 1000, 5, 5000, 'Braun (Eiche), Dunkelgrün, Gelb, Rot, Weiß je 1000 g'),
    mat('m-sunlu-plaplus2', 'SUNLU PLA+ 2.0', 'SUNLU', 'PLA', 12.76, 1000, 1, 1000, 'Grau 1000 g'),
  ],
  extraItems: [
    { id: 'x-m5', name: 'M5x9,5 Einschmelzgewinde', packungspreis: 8.49, stueckJePackung: 50, notiz: '', bestand: null, mindestBestand: null, link: '' },
    { id: 'x-magnet', name: 'Magnet', packungspreis: null, stueckJePackung: null, notiz: '', bestand: null, mindestBestand: null, link: '' },
    { id: 'x-schraube', name: 'Schraube', packungspreis: null, stueckJePackung: null, notiz: '', bestand: null, mindestBestand: null, link: '' },
    { id: 'x-karton', name: 'Karton / Verpackung', packungspreis: null, stueckJePackung: null, notiz: '', bestand: null, mindestBestand: null, link: '' },
  ],
  orders: [
    order({ id: 'o1', nr: 1, teil: 'Modellschloss (2 Stück)', status: 'Bezahlt', druckerId: 'p-p1s', mat: 'm-bambu-petghf', g: 160, stunden: 16, minuten: 30, stueck: 2, platten: 1, vereinbart: 16, notiz: 'Beispielauftrag' }),
    order({ id: 'o2', nr: 2, teil: 'Ständer groß und klein', status: 'Bezahlt', druckerId: 'p-p1s', mat: 'm-bambu-petghf', g: 390, stunden: 9, minuten: 45, vereinbart: 20, notiz: 'Beispielauftrag' }),
    order({ id: 'o3', nr: 3, teil: 'Ständer groß und klein', status: 'Bezahlt', druckerId: 'p-p1s', mat: 'm-bambu-petghf', g: 390, stunden: 9, minuten: 45, vereinbart: 20, notiz: 'Beispielauftrag' }),
    order({ id: 'o4', nr: 4, datum: '2026-11-25', kunde: 'Anna Miller', teil: 'Sensorgehäuse', status: 'Auftrag', druckerId: 'p-x2d', mat: 'm-sunlu-asa', g: 971.84, stunden: 34, minuten: 49, platten: 2, nacharbeitMin: 10, extras: [{ id: 'e1', name: 'M5x9,5 Einschmelzgewinde', menge: 12, preisAbweichend: null }] }),
    order({ id: 'o5', nr: 5, datum: '2026-11-26', kunde: 'Tom Becker', teil: 'Wandhalter', status: 'Auftrag', druckerId: 'p-x2d', mat: 'm-sunlu-petg', g: 48.95, stunden: 1, minuten: 32, stueck: 4 }),
    order({ id: 'o6', nr: 6, datum: '2026-11-26', kunde: 'Northwind Robotics', teil: 'Roboterfigur', status: 'Angebot', druckerId: 'p-x2d', mat: 'm-sunlu-pla', g: 306.28, stunden: 17, minuten: 3, nacharbeitMin: 10 }),
    order({ id: 'o7', nr: 7, datum: '2026-12-01', kunde: 'Ben', teil: 'Deko-Stiefel', status: 'Auftrag', druckerId: 'p-x2d', mat: 'm-sunlu-pla', g: 60, stunden: 2 }),
  ],
  kunden: ['Anna Miller', 'Tom Becker', 'Northwind Robotics', 'Ben'].map(kunde),
  teile: standardTeile(),
});
