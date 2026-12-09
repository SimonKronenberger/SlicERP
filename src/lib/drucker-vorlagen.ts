// Vorlagen für Bambu-Lab-Drucker. Kennung = model_id aus den Druckerprofilen von Bambu Studio
// (resources\profiles\BBL\machine\*.json), damit Importe aus Bambu Studio und OrcaSlicer den Drucker sofort erkennen.
//
// Strom: mittlere Leistung beim Drucken in kW, nur Richtwerte. Quelle ist die Tabelle „Printer Power Consumption“
// im Bambu Lab Wiki (Stand Dezember 2026), gemessen bei ca. 25 °C Raumtemperatur. Wo Bambu Lab für ein Material
// nichts angibt, ist der Wert abgeleitet und so gekennzeichnet. Am eigenen Drucker mit Steckdosen-Messgerät nachmessen.
import { tr } from './i18n.ts';
import { KLASSEN, type Klasse, type Printer } from './types.ts';

export const STROM_QUELLE = { name: 'Bambu Lab Wiki – Printer power parameters', url: 'https://wiki.bambulab.com/en/general/power-consumption', stand: '12/2026' };

/**
 * Herkunft eines Stromwerts:
 * wiki = Durchschnittsleistung für dieses Material aus dem Wiki
 * pc = Wiki nennt für ASA/ABS nichts, Wert für PC übernommen (ähnliche Bett- und Düsentemperatur)
 * pcHeizmodus = wie pc; beim X2D laufen ABS/ASA und PC laut X2D-FAQ im selben Heizmodus (Kammer warm gehalten)
 * wiePla = Wiki nennt nichts, Wert wie PLA (PETG und TPU liegen laut Wiki-Messungen auf PLA-Niveau oder darunter)
 * abs14 = Wiki nennt nichts, ASA/ABS ≈ 1,4 × PLA (Verhältnis aus den Wiki-Werten von X1C, P1S, P1P)
 * wieH2d = kein eigener Eintrag, Werte des H2D
 * schaetzung = keine Herstellerangabe, grobe Schätzung
 */
export type StromHerkunft = 'wiki' | 'pc' | 'pcHeizmodus' | 'wiePla' | 'abs14' | 'wieH2d' | 'schaetzung';

export interface DruckerVorlage {
  id: string;
  name: string;
  kennung: string;
  doppelDuese: boolean;
  werkzeuge?: number; // Werkzeugwechsler: Anzahl Druckköpfe
  kw: Record<Klasse, number>;
  herkunft: Record<Klasse, StromHerkunft>;
}

type W = [kw: number, herkunft: StromHerkunft];
const strom = (PLA: W, PETG: W, ASA: W, TPU: W = [PLA[0], 'wiePla']) => {
  const werte: Record<Klasse, W> = { PLA, PETG, 'ASA/ABS': ASA, TPU };
  return {
    kw: Object.fromEntries(KLASSEN.map((k) => [k, werte[k][0]])) as Record<Klasse, number>,
    herkunft: Object.fromEntries(KLASSEN.map((k) => [k, werte[k][1]])) as Record<Klasse, StromHerkunft>,
  };
};

export const DRUCKER_VORLAGEN: DruckerVorlage[] = [
  // A1 mini: PLA 80 W, PETG 75 W
  { id: 'a1mini', name: 'Bambu Lab A1 mini', kennung: 'N1', doppelDuese: false, ...strom([0.08, 'wiki'], [0.075, 'wiki'], [0.11, 'abs14']) },
  // A1: PLA 95 W, ABS 200 W, PC 150 W
  { id: 'a1', name: 'Bambu Lab A1', kennung: 'N2S', doppelDuese: false, ...strom([0.095, 'wiki'], [0.095, 'wiePla'], [0.2, 'wiki']) },
  // A2L: 0,145 kWh in 1 h PLA
  { id: 'a2l', name: 'Bambu Lab A2L', kennung: 'N9', doppelDuese: false, ...strom([0.145, 'wiki'], [0.145, 'wiePla'], [0.2, 'abs14']) },
  // P1P: PLA 110 W, ABS 170 W, PC 160 W
  { id: 'p1p', name: 'Bambu Lab P1P', kennung: 'C11', doppelDuese: false, ...strom([0.11, 'wiki'], [0.11, 'wiePla'], [0.17, 'wiki']) },
  // P1S: PLA 105 W, ABS 140 W, PC 135 W
  { id: 'p1s', name: 'Bambu Lab P1S', kennung: 'C12', doppelDuese: false, ...strom([0.105, 'wiki'], [0.105, 'wiePla'], [0.14, 'wiki']) },
  // P2S: PLA 200 W (Dauerleistung)
  { id: 'p2s', name: 'Bambu Lab P2S', kennung: 'N7', doppelDuese: false, ...strom([0.2, 'wiki'], [0.2, 'wiePla'], [0.28, 'abs14']) },
  // P3C: nicht im Wiki
  { id: 'p3c', name: 'Bambu Lab P3C', kennung: 'N11', doppelDuese: false, werkzeuge: 7, ...strom([0.13, 'schaetzung'], [0.16, 'schaetzung'], [0.22, 'schaetzung'], [0.13, 'schaetzung']) },
  // X1/X1C: PLA 105 W, ABS 150 W, PC 135 W
  { id: 'x1', name: 'Bambu Lab X1', kennung: 'BL-P002', doppelDuese: false, ...strom([0.105, 'wiki'], [0.105, 'wiePla'], [0.15, 'wiki']) },
  { id: 'x1c', name: 'Bambu Lab X1 Carbon', kennung: 'BL-P001', doppelDuese: false, ...strom([0.105, 'wiki'], [0.105, 'wiePla'], [0.15, 'wiki']) },
  // X1E: PLA 185 W, ABS 260 W, PC 230 W
  { id: 'x1e', name: 'Bambu Lab X1E', kennung: 'C13', doppelDuese: false, ...strom([0.185, 'wiki'], [0.185, 'wiePla'], [0.26, 'wiki']) },
  // X2D: PLA 250 W, PC 550 W (Dauerleistung). Wiki, X2D-FAQ und Datenblatt (bambulab.com/en/x2d/specs) nennen
  // nur diese beiden Werte (Stand 12/2026). Laut X2D-FAQ drucken ABS/PC im Heizmodus mit warmer Kammer → ASA/ABS = PC.
  { id: 'x2d', name: 'Bambu Lab X2D', kennung: 'N6', doppelDuese: true, ...strom([0.25, 'wiki'], [0.25, 'wiePla'], [0.55, 'pcHeizmodus']) },
  // H2S: PLA 200 W, PETG 180 W, PC 330 W
  { id: 'h2s', name: 'Bambu Lab H2S', kennung: 'O1S', doppelDuese: false, ...strom([0.2, 'wiki'], [0.18, 'wiki'], [0.33, 'pc']) },
  // H2D: PLA 197 W, PETG 150 W, PC 395 W
  { id: 'h2d', name: 'Bambu Lab H2D', kennung: 'O1D', doppelDuese: true, ...strom([0.197, 'wiki'], [0.15, 'wiki'], [0.395, 'pc']) },
  // H2D Pro: eigener Eintrag fehlt, Werte des H2D
  { id: 'h2dpro', name: 'Bambu Lab H2D Pro', kennung: 'O1E', doppelDuese: true, ...strom([0.197, 'wieH2d'], [0.15, 'wieH2d'], [0.395, 'wieH2d'], [0.197, 'wieH2d']) },
  // H2C: PLA 200 W, PETG 193 W, PC 294 W
  { id: 'h2c', name: 'Bambu Lab H2C', kennung: 'O1C2', doppelDuese: true, ...strom([0.2, 'wiki'], [0.193, 'wiki'], [0.294, 'pc']) },
  // H3C: PLA 240 W, PC 540 W (Dauerleistung)
  { id: 'h3c', name: 'Bambu Lab H3C', kennung: 'N10', doppelDuese: false, werkzeuge: 9, ...strom([0.24, 'wiki'], [0.24, 'wiePla'], [0.54, 'pc']) },
];

/** Kurztext zur Herkunft eines Richtwerts */
export const herkunftText = (h: StromHerkunft) =>
  ({
    wiki: tr('Bambu Lab Wiki', 'Bambu Lab Wiki'),
    pc: tr('Wiki-Wert für PC', 'Wiki value for PC'),
    pcHeizmodus: tr('Wiki-Wert für PC, gleicher Heizmodus wie ABS', 'Wiki value for PC, same heating mode as ABS'),
    wiePla: tr('wie PLA angenommen', 'assumed as PLA'),
    abs14: tr('geschätzt: 1,4 × PLA', 'estimated: 1.4 × PLA'),
    wieH2d: tr('Wiki-Wert des H2D', 'Wiki value of the H2D'),
    schaetzung: tr('geschätzt, keine Herstellerangabe', 'estimated, no manufacturer figure'),
  })[h];

/** Leistung in W für Listen: 0.197 → „197 W“ */
export const watt = (kw: number) => `${Math.round(kw * 1000)} W`;

/** Vorlage, zu der ein Drucker passt (über die Kennung) */
export const vorlageVon = (p: Pick<Printer, 'bambuKennung'>) => DRUCKER_VORLAGEN.find((v) => v.kennung && v.kennung === p.bambuKennung);

/** Vorlage auf einen Drucker anwenden: Name nur, wenn leer oder noch der alte Vorlagenname */
export function mitVorlage<T extends Printer>(p: T, v: DruckerVorlage): T {
  const alt = vorlageVon(p);
  const name = !p.name.trim() || p.name === alt?.name ? v.name : p.name;
  return {
    ...p,
    name,
    bambuKennung: v.kennung,
    doppelDuese: v.doppelDuese,
    werkzeuge: v.werkzeuge ?? 0,
    kw: { ...v.kw },
    nutzungsdauer: p.nutzungsdauer || 5000,
    wartung: p.wartung || 0.1,
  };
}
