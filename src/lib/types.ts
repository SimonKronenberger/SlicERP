export const KLASSEN = ['PLA', 'PETG', 'ASA/ABS', 'TPU'] as const;
export type Klasse = (typeof KLASSEN)[number];

export const STATUS = ['Angebot', 'Auftrag', 'Bezahlt', 'Abgelehnt', 'Eigenbedarf'] as const;
export type Status = (typeof STATUS)[number];

export interface Settings {
  strompreis: number; // € je kWh
  lohnRuesten: number; // € je h
  lohnCAD: number; // € je h
  ruestMin: number; // min je Druckplatte
  aufschlag: number; // Anteil, 0.3 = 30 %
  mindestpreis: number; // € ohne Versand
  rundung: number; // € Schritt, 0 = auf Cent
  gueltigTage: number;
  aufschlagExtras: number; // Anteil
  absender: string;
  kontakt: string;
  hinweis: string;
  rechnungHinweis: string; // z. B. Kleinunternehmer nach § 19 UStG
  zahlungsInfo: string; // z. B. PayPal oder Bankverbindung
  zahlungszielTage: number;
  ausschuss: Record<Klasse, number>; // Anteil je Materialklasse
  warnGramm: number; // Standard-Warnschwelle je Material
  abbuchenBei: AbbuchenBei; // ab welchem Status Filament abgebucht wird
  eingerichtet?: boolean; // Weitergabe-Fassung: Einführung abgeschlossen
  sprache?: 'de' | 'en'; // fehlt = Deutsch
  waehrung?: string; // ISO-Code, fehlt = EUR
  slicer?: Slicer; // womit Projekte geöffnet werden, fehlt = Bambu Studio
  mwstAktiv?: boolean; // gewerblich: Mehrwertsteuer auf Angebot, Auftragsbestätigung und Rechnung ausweisen (alle Preise im Programm sind dann netto)
  mwst?: number; // Steuersatz als Anteil, 0.19 = 19 %
  steuernummer?: string; // Steuernummer oder USt-IdNr. für die Rechnung
  rollenTrennung?: boolean; // Filamentmanager: eigene und fremde Rollen getrennt führen
  rollenEigen?: string; // Bezeichnung der eigenen Rollen, leer = „Eigene Rollen“
  rollenBezahlung?: boolean; // Aufträge dürfen mit einer Filamentrolle bezahlt werden (Rest bleibt beim Drucker)
  rollenFremd?: string; // Bezeichnung der fremden Rollen, leer = „Fremde Rollen“ (z. B. „Kundenrollen“)
  vorlagen?: Partial<Record<VorlageFuer, string>>; // Briefpapier (PDF/JPG/PNG) je Dokument, Dateiname im Ordner „Vorlagen“ (nur PC)
  vorlageOben?: number | null; // Abstand oben in mm, damit der Text nicht ins Briefpapier läuft
  vorlageUnten?: number | null; // Abstand unten in mm
  vorlageKopf?: boolean; // eigenen Kopf (Absender) trotz Briefpapier drucken
  // ---------- ab 1.4.2 ----------
  modus?: Modus; // Privat oder Gewerbe: setzt nur die Voreinstellung der Funktionen, fehlt = privat
  funktionen?: Partial<Record<FunktionId, boolean>>; // einzeln ein- oder ausgeschaltet, fehlt = Voreinstellung des Modus
  favoriten?: string[]; // Filamenthersteller als Favoriten (oben in Listen, mit Stern)
  lagerorte?: string[]; // frei benannte Lagerorte für Spulen und Extras
  eilZuschlag?: number; // Dringlichkeitszuschlag als Anteil (0.25 = 25 %), Vorschlag für eilige Aufträge
  belegung?: number; // Belegungskosten je Auftrag (fester Betrag), Vorschlag
  gebuehren?: Gebuehr[]; // Plattform- und Zahlungsgebühren (Etsy, eBay, PayPal …)
  staffel?: Staffel[]; // Staffelpreise: Nachlass ab Stückzahl
  auftragsAnsicht?: 'karten' | 'tabelle'; // Auftragsliste am PC
  verkaeufer?: Verkaeufer; // Angaben für die E-Rechnung
  exportKonten?: { erloese: string; gegenkonto: string }; // Konten für den Export an die Steuerberatung (leer = nicht angegeben)
}

export const MODI = ['privat', 'gewerbe'] as const;
export type Modus = (typeof MODI)[number];

/** Funktionen, die sich einzeln schalten lassen (Voreinstellung je Modus in funktionen.ts) */
export const FUNKTION_IDS = ['mwst', 'rechnungen', 'protokoll', 'erechnung', 'export', 'gebuehren', 'staffel', 'eil', 'lagerorte', 'sammeldruck', 'positionen'] as const;
export type FunktionId = (typeof FUNKTION_IDS)[number];

export interface Gebuehr {
  id: string;
  name: string; // z. B. „Etsy“ oder „PayPal“
  prozent: number; // Anteil vom Bruttopreis, 0.065 = 6,5 %
  fest: number; // fester Betrag je Verkauf
}

export interface Staffel {
  abStueck: number;
  nachlass: number; // Anteil, 0.05 = 5 %
}

export interface Verkaeufer {
  strasse: string;
  plz: string;
  ort: string;
  land: string; // ISO, z. B. DE
  email: string;
  ustId: string; // USt-IdNr. (DE…), sonst Steuernummer aus der MwSt
  iban: string;
}

/** Briefpapier: für alle Dokumente oder je Dokumentart */
export const VORLAGE_FUER = ['alle', 'angebot', 'bestaetigung', 'rechnung'] as const;
export type VorlageFuer = (typeof VORLAGE_FUER)[number];

export const SLICER = ['bambu', 'orca'] as const;
export type Slicer = (typeof SLICER)[number];
export const SLICER_NAME: Record<Slicer, string> = { bambu: 'Bambu Studio', orca: 'OrcaSlicer' };

export interface Printer {
  id: string;
  name: string;
  anschaffung: number;
  zubehoer: number;
  nutzungsdauer: number; // h
  wartung: number; // € je h
  kw: Record<Klasse, number>;
  verkauftFuer: number | null;
  bambuKennung: string; // Drucker-Kennung aus dem Slicer: printer_model_id (Bambu, z. B. N6) oder printer_model (Orca)
  amsAnzahl: number; // 0 bis 4 AMS-Einheiten, je 4 Slots
  doppelDuese: boolean; // Haupt- und Nebendüse (X2D): eine Spule mehr gleichzeitig
  werkzeuge?: number; // Werkzeugwechsler: Druckköpfe mit eigener Düse und eigenem Filament (P3C 7, H3C 9), fehlt/0 = keiner
  schema?: MaschinenSchema; // Maschinenstundensatz nach Schema (Technikerschule), ersetzt Nutzungsdauer und Wartung, wenn aktiv
}

/**
 * Maschinenstundensatz nach Schema: feste Kosten (Abschreibung vom Wiederbeschaffungswert, Zinsen, Miete, Grundgebühr)
 * + variable Kosten (Instandhaltung, Werkzeug, Hilfs- und Betriebsstoffe) je Jahr, geteilt durch die Laufzeit je Jahr.
 * Strom bleibt draußen, er wird je Auftrag nach Materialklasse gerechnet. Anteile als Zahl (0.02 = 2 %).
 */
export interface MaschinenSchema {
  aktiv: boolean;
  jahre: number | null; // Nutzungsdauer n in Jahren
  teuerung: number | null; // Preissteigerung IR je Jahr
  restwert: number | null; // RW am Ende der Nutzung
  zins: number | null; // kalkulatorischer Zinssatz z
  flaeche: number | null; // Platzbedarf m²
  miete: number | null; // Mietfaktor je m² und Monat
  grundgebuehr: number | null; // Anteil Grundgebühr Strom je Jahr
  stundenTag: number | null;
  schichten: number | null;
  tageWoche: number | null;
  wochenJahr: number | null;
  auslastung: number | null; // Auslastungsfaktor
  instandhaltung: number | null; // je Jahr
  werkzeug: number | null; // je Jahr (Düsen, Platten …)
  hilfsstoffe: number | null; // je Jahr (Kleber, Reiniger, Fett …)
}

/** Bambu-Verbindung im Heimnetz (LAN), je PC gespeichert, nicht in den Daten */
export interface BambuVerbindung {
  ip: string;
  seriennummer: string;
  zugangscode: string;
}

/** Ein Platz im AMS (oder die externe Spule), wie der Drucker ihn meldet */
export interface AmsSlot {
  ams: number; // 0 … 3, 254/255 = externe Spule
  slot: number; // 0 … 3
  typ: string; // z. B. PLA
  marke: string; // z. B. "PLA Basic"
  hex: string | null; // '#RRGGBB'
  restProzent: number | null; // nur Spulen mit Chip
  leer: boolean;
}

/** Verschleißteile mit Stundenzähler: Düsen und Druckplatten */
export const DUESEN = [0.2, 0.4, 0.6, 0.8] as const;
export const PLATTEN_TYPEN = ['Textured PEI', 'Smooth PEI', 'Cool Plate', 'Cool Plate SuperTack', 'Engineering Plate', 'High Temp Plate'] as const;
export type TeilArt = 'duese' | 'platte';

export interface Verschleissteil {
  id: string;
  art: TeilArt;
  name: string; // z. B. "0,4 gehärtet" oder "Textured PEI #2"
  durchmesser: number | null; // nur Düse, mm
  typ: string; // Düse: Edelstahl/Gehärtet …, Platte: Plattentyp
  druckerId: string; // leer = passt in alle Drucker
  startStunden: number | null; // Stunden, die das Teil schon vor der App gelaufen ist
  grenzeStunden: number | null; // Warnung ab dieser Laufzeit
  aktiv: boolean; // false = ausgemustert
  notiz: string;
  resets?: TeilReset[]; // Zähler zurückgesetzt (z. B. Düse getauscht, Platte gereinigt); der letzte zählt
}

export interface TeilReset {
  am: string; // ISO-Datum
  stunden: number; // Laufzeit ohne Reset in diesem Moment, wird ab dann abgezogen
  abrasiv?: number; // davon mit abrasivem Filament
  notiz: string;
}

export interface Kunde {
  id: string;
  name: string;
  adresse: string; // mehrzeilig, erscheint im PDF
  email: string;
  telefon: string;
  notiz: string;
}

/** Eine physische Spule im Regal */
export interface Spool {
  id: string;
  farbe: string;
  startGramm: number | null; // Filament neu, ohne Leerspule
  restGramm: number; // Filament übrig, ohne Leerspule
  notiz: string;
  bambuId?: string; // Spule aus der Bambu-Studio-Bibliothek
  hex?: string[]; // Farbe als '#RRGGBB', mehrere bei Verlauf/Mehrfarbe; fehlt = über den Farbnamen
  farbCode?: string; // Farbcode des Herstellers (Bambu Lab, z. B. 10101)
  fremd?: boolean; // fremde Rolle (z. B. vom Kunden gestellt), nur bei eingeschalteter Rollen-Trennung; wird nie automatisch gewählt
  lagerort?: string; // Name des Lagerorts (ab 1.4.2)
}

/** Druckparameter: Herstellerangaben (aus Bambu Studio) oder eigene Kalibrierung */
export interface DruckParameter {
  duese?: number | null; // °C
  dueseErste?: number | null; // °C erste Schicht
  bettTexturiert?: number | null; // °C Textured PEI
  bettGlatt?: number | null; // °C Smooth PEI / High Temp Plate
  bettCool?: number | null; // °C Cool Plate
  fluss?: number | null; // Flow-Ratio, z. B. 0.98
  pa?: number | null; // Pressure Advance K
  volumen?: number | null; // max. Volumenstrom mm³/s
  luefterMin?: number | null; // %
  luefterMax?: number | null; // %
  trocknenC?: number | null; // °C
  trocknenH?: number | null; // h
}

export interface Material {
  id: string;
  name: string;
  hersteller: string;
  typ?: string; // Materialtyp wie in Bambu Studio (PLA, PETG, PETG-CF …); fehlt = aus Name/Klasse geraten
  sorte?: string; // Produktlinie (z. B. „PLA Matte“, „PLA+ 2.0“), leer = keine
  klasse: Klasse | '';
  preisSpule: number | null; // Preis je Kauf (Spule oder Packung)
  grammSpule: number | null; // Filament je Kauf, ohne Leerspule
  link: string; // Produktseite zum Nachkaufen
  mindestGramm: number | null; // Warnschwelle, leer = Standard aus Einstellungen
  spools: Spool[];
  notiz: string;
  parameter?: DruckParameter; // eigene Kalibrierung, überschreibt die Herstellerangaben
  uvpKg?: number | null; // Herstellerpreis (UVP) je kg aus dem Bambu-Studio-Profil, gilt solange kein eigener Preis eingetragen ist
}

/**
 * Bezahlung mit Filamentrolle: Der Kunde bestellt bzw. stellt eine Rolle, du druckst damit und behältst den Rest.
 * Die Rolle steht als fremde Rolle im Material; bei „Bezahlt“ wird sie deine (mit dem Rest).
 * Der Wert des Rests wird mit dem Preis verrechnet und zählt als Einnahme (Sachwert).
 */
export interface RollenZahlung {
  materialId: string;
  spoolId: string;
  wert: number | null; // Kaufpreis der vollen Rolle, leer = Preis je kg des Materials
}

/** Rabatt: Prozent (0.1 = 10 %) oder fester Betrag */
export interface Rabatt {
  art: 'prozent' | 'betrag';
  wert: number;
}

/** Abgebuchtes Filament eines Auftrags, damit es zurückgebucht werden kann */
export interface Abbuchung {
  materialId: string;
  spoolId: string;
  gramm: number;
}

/** Abgebuchte Extras eines Auftrags */
export interface ExtraAbbuchung {
  extraId: string;
  menge: number;
}

/** Ein Filament im Auftrag (ein AMS-Slot) */
export interface FilamentPos {
  materialId: string;
  spoolId: string; // leer = automatisch
  gramm: number | null;
  ams?: string; // AMS-Platz aus dem Abgleich mit dem Drucker, z. B. „A2“ (nur Hinweis)
}

/** Fehldruck: Filament ist weg, Stunden laufen trotzdem auf Düse und Platte */
export interface Fehldruck {
  id: string;
  datum: string;
  filamente: FilamentPos[];
  minuten: number | null;
  notiz: string;
  abgebucht: Abbuchung[];
  ursache?: string; // Kennung aus der Fehlerhilfe (z. B. 'warping')
}

export const ABBUCHEN_BEI = ['Bezahlt', 'Auftrag'] as const;
export type AbbuchenBei = (typeof ABBUCHEN_BEI)[number];

export interface ExtraItem {
  id: string;
  name: string;
  packungspreis: number | null;
  stueckJePackung: number | null;
  notiz: string;
  bestand: number | null; // Stück im Lager, leer = nicht verwaltet
  mindestBestand: number | null;
  link: string;
  lagerort?: string; // ab 1.4.2
}

export interface OrderExtra {
  id: string;
  name: string; // Name aus Extraliste oder frei getippt
  menge: number | null; // leer = 1
  preisAbweichend: number | null; // Einkauf je Stück, überschreibt Extraliste
}

export interface ExtraLine {
  name: string;
  menge: number;
  einkaufStueck: number | null;
  einkaufSumme: number | null;
  verkaufStueck: number | null;
  verkaufSumme: number | null;
  ok: boolean;
}

export interface OrderResult {
  pruefung: string; // "OK" oder Fehlertext
  material: number;
  strom: number;
  maschine: number;
  ausschuss: number;
  arbeit: number;
  extrasEK: number;
  extrasVK: number;
  selbstkosten: number;
  aufschlag: number;
  preisVorschlag: number; // ohne Versand
  rabatt?: number; // Rabatt in Geld auf den Preisvorschlag (fehlt = keiner)
  sachwert?: number; // Bezahlung mit Filamentrolle: Wert des Rests, der bei dir bleibt (zählt als Einnahme)
  anrechnung?: number; // davon mit dem Preis verrechnet (der Kunde zahlt so viel weniger)
  fremdGramm?: number; // Filament von fremden Rollen (kostet dich nichts)
  belegung?: number; // Belegungskosten (fester Betrag, Teil der Selbstkosten)
  eil?: number; // Dringlichkeitszuschlag in Geld
  staffel?: number; // Staffelnachlass in Geld
  staffelAnteil?: number;
  postenVK?: number; // weitere Positionen (Verkauf)
  postenEK?: number; // weitere Positionen (Einkauf)
  gebuehr?: number; // Plattform-/Zahlungsgebühr (Geldausgabe)
  gebuehrName?: string;
  sammelAnteil?: number; // Sammeldruck: Anteil an der Druckzeit (nach Gewicht)
  preisBerechnet?: number; // tatsächlicher Wert nach Aufschlag, vor Aufrunden und Mindestpreis (fehlt bei alten festgeschriebenen Aufträgen)
  mindestpreis?: boolean; // Mindestpreis hat den Preis angehoben
  mwstSatz?: number; // bei der Berechnung gültiger MwSt-Satz, 0 = keine MwSt (fehlt = keine)
  preisGueltig: number; // inkl. Versand
  preisStueck: number;
  geldausgaben: number;
  kasse: number; // Deckungsbeitrag
  gewinn: number; // nach Lohn & Maschine
  arbeitH: number;
  druckH: number;
  extras: ExtraLine[];
}

export interface Order {
  id: string;
  nr: number;
  datum: string | null; // ISO yyyy-mm-dd
  kunde: string;
  kundeId: string;
  teil: string;
  status: Status;
  druckerId: string;
  filamente: FilamentPos[];
  duesen: string[]; // Verschleißteil-IDs, bei Doppeldüse zwei
  platteId: string;
  stunden: number | null;
  minuten: number | null;
  stueck: number | null;
  platten: number | null;
  nacharbeitMin: number | null;
  konstruktionH: number | null;
  versand: number | null;
  aufschlag: number | null; // leer = Standard
  vereinbart: number | null; // inkl. Versand
  rabatt?: Rabatt | null; // auf den Preisvorschlag, gilt nicht bei vereinbartem Preis
  rolle?: RollenZahlung | null; // Bezahlung mit einer Filamentrolle: Kunde stellt die Rolle, der Rest bleibt bei dir
  notiz: string;
  extras: OrderExtra[];
  bezahltAm: string | null;
  frozen: { am: string; result: OrderResult } | null;
  abgebucht: Abbuchung[] | null; // null = nichts vom Bestand abgezogen
  extrasAbgebucht: ExtraAbbuchung[] | null;
  fehldrucke: Fehldruck[];
  archiv: number | null; // Jahr des Jahresabschlusses, null = aktiv
  datei?: string; // Pfad der Slicer-Datei (nur am PC)
  // ---------- ab 1.4.2 ----------
  eilZuschlag?: number | null; // Dringlichkeitszuschlag als Anteil, leer = kein Eilauftrag
  belegung?: number | null; // Belegungskosten (fester Betrag), leer = keine
  gebuehrId?: string; // Plattform/Zahlungsweg mit Gebühr
  posten?: Posten[]; // weitere Positionen im Angebot (Pauschalen, Dienstleistungen, Zukauf)
  sammelId?: string; // gehört zu einem Sammeldruck (mehrere Aufträge auf einer Platte)
  belege?: Beleg[]; // ausgestellte Rechnungen und Stornos (unveränderbar)
}

/** Weitere Position im Angebot, z. B. „Montage“ oder „Konstruktion pauschal“ */
export interface Posten {
  id: string;
  text: string;
  menge: number | null; // leer = 1
  preis: number | null; // Verkauf je Stück (netto)
  einkauf: number | null; // eigene Kosten je Stück (Geldausgabe), leer = keine
}

/** Sammeldruck: mehrere Aufträge zusammen gedruckt. Rüstzeit gleichmäßig, Druckzeit nach Gewicht verteilt. */
export interface Sammeldruck {
  id: string;
  name: string;
  stunden: number | null;
  minuten: number | null;
  platten: number | null;
}

/** Zeile eines Dokuments (auch im Beleg gespeichert) */
export interface BelegZeile {
  leistung: string;
  detail: string;
  menge: number | null;
  betrag: number;
}

/** Ausgestellte Rechnung oder Storno: Stand beim Ausstellen, ändert sich danach nicht mehr */
export interface Beleg {
  art: 'rechnung' | 'storno';
  nr: string; // fortlaufend, z. B. R-2026-001
  datum: string; // ISO
  zeilen: BelegZeile[];
  netto: number;
  satz: number;
  mwst: number;
  brutto: number;
  kunde: string;
  adresse: string;
  bezug?: string; // Storno: Nummer der stornierten Rechnung
  grund?: string;
  storniert?: boolean; // Rechnung wurde storniert
}

/** Änderungsprotokoll */
export interface ProtokollEintrag {
  am: string; // ISO mit Uhrzeit
  pc: string; // Rechnername
  art: 'auftrag' | 'status' | 'rechnung' | 'storno' | 'loeschen' | 'wiederherstellen';
  nr: number | null;
  text: string;
}

export interface Data {
  version: 3;
  settings: Settings;
  printers: Printer[];
  materials: Material[];
  extraItems: ExtraItem[];
  orders: Order[];
  kunden: Kunde[];
  teile: Verschleissteil[];
  sammeldrucke?: Sammeldruck[]; // ab 1.4.2
  protokoll?: ProtokollEintrag[]; // ab 1.4.2
}
