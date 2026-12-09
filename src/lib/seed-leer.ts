// Weitergabe-Fassung: ersetzt seed.ts beim Bauen (metro.config.js), damit keine persönlichen Startdaten im Programm landen.
// Alles startet leer, die Einführung führt durch die Einrichtung.
import { systemSprache, systemWaehrung } from './i18n.ts';
import type { Data, Verschleissteil } from './types';

export const standardTeile = (_x2d = ''): Verschleissteil[] => [];

export const seedData = (): Data => ({
  version: 3,
  settings: {
    strompreis: 0,
    lohnRuesten: 0,
    lohnCAD: 0,
    ruestMin: 0,
    aufschlag: 0,
    mindestpreis: 0,
    rundung: 0,
    gueltigTage: 0,
    aufschlagExtras: 0,
    absender: '',
    kontakt: '',
    hinweis: '',
    rechnungHinweis: '',
    zahlungsInfo: '',
    zahlungszielTage: 0,
    ausschuss: { PLA: 0, PETG: 0, 'ASA/ABS': 0, TPU: 0 },
    warnGramm: 0,
    abbuchenBei: 'Bezahlt',
    eingerichtet: false,
    sprache: systemSprache(),
    waehrung: systemWaehrung(),
    slicer: 'bambu',
  },
  printers: [],
  materials: [],
  extraItems: [],
  orders: [],
  kunden: [],
  teile: [],
});
