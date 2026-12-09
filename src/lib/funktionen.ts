// Privat oder Gewerbe (ab 1.4.2): Der Modus setzt nur die Voreinstellung, jede Funktion lässt sich einzeln schalten.
// Ausgeschaltete Funktionen verschwinden aus der Oberfläche und der Rechnung, ihre Daten bleiben erhalten.
// Ohne Expo-Abhängigkeiten, damit Rechenweg und Tests es nutzen können.
import { tr } from './i18n.ts';
import type { FunktionId, Modus, Settings } from './types';

interface FunktionInfo {
  id: FunktionId;
  privat: boolean; // Voreinstellung im Privat-Modus
  gewerbe: boolean; // Voreinstellung im Gewerbe-Modus
  name: () => string;
  text: () => string;
}

export const FUNKTIONEN: FunktionInfo[] = [
  {
    id: 'positionen',
    privat: true,
    gewerbe: true,
    name: () => tr('Mehrere Positionen', 'Several line items'),
    text: () => tr('Weitere Positionen im Angebot, z. B. Montage oder Konstruktion pauschal', 'Additional line items on the quote, e.g. assembly or a design flat fee'),
  },
  {
    id: 'sammeldruck',
    privat: true,
    gewerbe: true,
    name: () => tr('Sammeldruck (bauraumorientiert)', 'Batch printing (by build plate)'),
    text: () => tr('Mehrere Aufträge zusammen drucken: Rüstzeit gleichmäßig, Druckzeit nach Gewicht verteilt', 'Print several orders together: setup split evenly, print time by weight'),
  },
  {
    id: 'lagerorte',
    privat: true,
    gewerbe: true,
    name: () => tr('Lagerorte', 'Storage locations'),
    text: () => tr('Spulen und Extras frei benannten Lagerorten zuordnen', 'Assign spools and extras to storage locations you name'),
  },
  {
    id: 'mwst',
    privat: false,
    gewerbe: true,
    name: () => tr('Mehrwertsteuer', 'VAT'),
    text: () => tr('Steuersatz und Steuernummer auf Angebot, Auftragsbestätigung und Rechnung', 'VAT rate and tax number on quote, order confirmation and invoice'),
  },
  {
    id: 'rechnungen',
    privat: false,
    gewerbe: true,
    name: () => tr('Rechnungsnummern und Storno', 'Invoice numbers and cancellation'),
    text: () =>
      tr(
        'Fortlaufende Nummern je Jahr (R-2026-001), ausgestellte Rechnungen bleiben unverändert, Korrektur nur über Storno. Schaltet das Änderungsprotokoll mit ein.',
        'Consecutive numbers per year (INV-2026-001), issued invoices stay unchanged, corrections only by cancellation. Also turns on the change log.',
      ),
  },
  {
    id: 'protokoll',
    privat: false,
    gewerbe: true,
    name: () => tr('Änderungsprotokoll', 'Change log'),
    text: () => tr('Hält fest, wann an welchem PC Aufträge, Status und Rechnungen geändert wurden', 'Records when orders, status and invoices were changed and on which PC'),
  },
  {
    id: 'erechnung',
    privat: false,
    gewerbe: true,
    name: () => tr('E-Rechnung', 'E-invoice'),
    text: () => tr('Rechnungsdaten als XML (ZUGFeRD/Factur-X, Profil EN 16931) neben dem PDF und darin eingebettet', 'Invoice data as XML (ZUGFeRD/Factur-X, EN 16931 profile) next to the PDF and embedded in it'),
  },
  {
    id: 'export',
    privat: false,
    gewerbe: true,
    name: () => tr('Export für Excel und Steuerberatung', 'Export for Excel and accountant'),
    text: () => tr('Aufträge und Rechnungen als CSV, Buchungsliste im DATEV-Spaltenaufbau', 'Orders and invoices as CSV, booking list in DATEV column layout'),
  },
  {
    id: 'gebuehren',
    privat: false,
    gewerbe: true,
    name: () => tr('Plattform- und Zahlungsgebühren', 'Platform and payment fees'),
    text: () => tr('Etsy, eBay, PayPal …: Gebühr je Auftrag als Geldausgabe', 'Etsy, eBay, PayPal …: fee per order as a cash cost'),
  },
  {
    id: 'staffel',
    privat: false,
    gewerbe: true,
    name: () => tr('Staffelpreise', 'Volume pricing'),
    text: () => tr('Nachlass ab einer Stückzahl, automatisch im Angebot', 'Discount from a quantity, applied automatically'),
  },
  {
    id: 'eil',
    privat: false,
    gewerbe: true,
    name: () => tr('Dringlichkeitszuschlag und Belegungskosten', 'Rush surcharge and occupancy fee'),
    text: () => tr('Zuschlag für Eilaufträge und ein fester Betrag fürs Belegen des Druckers', 'Surcharge for rush orders and a fixed fee for occupying the printer'),
  },
];

export const modusVon = (s: Pick<Settings, 'modus'>): Modus => s.modus ?? 'privat';

/** Voreinstellung einer Funktion im Modus. Mehrwertsteuer: wer sie schon eingeschaltet hat, behält sie. */
export function voreinstellung(s: Pick<Settings, 'modus' | 'mwstAktiv'>, id: FunktionId): boolean {
  const f = FUNKTIONEN.find((x) => x.id === id);
  if (!f) return false;
  if (id === 'mwst' && s.mwstAktiv) return true;
  return modusVon(s) === 'gewerbe' ? f.gewerbe : f.privat;
}

/** Ist die Funktion eingeschaltet? Eigene Wahl vor Voreinstellung. */
export const an = (s: Pick<Settings, 'modus' | 'funktionen' | 'mwstAktiv'>, id: FunktionId): boolean => s.funktionen?.[id] ?? voreinstellung(s, id);
