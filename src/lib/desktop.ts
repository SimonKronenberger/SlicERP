// Brücke zum Windows-Programm (Electron). Im iPhone und im normalen Browser ist `desktop` null.
import type { AmsSlot, BambuVerbindung, Slicer } from './types';

export interface DesktopApi {
  /** Server-Fassung im Browser (Linux): kein Slicer auf dem Gerät, Dateien liegen auf dem Server */
  web?: boolean;
  /** Pfad der Datendatei (im OneDrive-Ordner) */
  dataPath: () => Promise<string>;
  /** Versionsnummer des installierten Programms, z. B. 1.1.0 */
  version: () => Promise<string>;
  readData: () => Promise<string | null>;
  /** Datendatei mit Befund (ab 1.4.2): bei „fehler“ bleibt das Speichern gesperrt */
  readDataInfo?: () => Promise<{ status: 'ok'; text: string } | { status: 'fehlt' } | { status: 'fehler'; fehler: string; pfad: string }>;
  /** Rechnername (für das Änderungsprotokoll) */
  pcName?: () => Promise<string>;
  /** Vor dem Schließen: letzte Änderung sofort speichern */
  onFlush?: (cb: () => Promise<void>) => () => void;
  /** Datei wurde von außen geändert, der eigene Stand liegt als zweite Fassung daneben */
  onKonflikt?: (cb: (name: string) => void) => () => void;
  /** Tagessicherungen */
  sicherungen?: () => Promise<DateiInfo[]>;
  /** Sicherung als Datendatei übernehmen (der bisherige Stand wird vorher gesichert); danach neu laden */
  sicherungZurueck?: (name: string) => Promise<boolean>;
  sicherungOrdner?: () => Promise<void>;
  /** Zweite Fassungen neben der Datendatei (Konfliktkopien von OneDrive) */
  fassungen?: () => Promise<DateiInfo[]>;
  fassungUebernehmen?: (name: string) => Promise<boolean>;
  fassungWeg?: (name: string) => Promise<DateiInfo[]>;
  fassungZeigen?: (name: string) => Promise<void>;
  onFassungen?: (cb: () => void) => () => void;
  /** Andere PCs, auf denen SlicERP gerade offen ist */
  anderePcs?: () => Promise<{ pc: string; puls: string }[]>;
  /** Name des PCs, der gerade bearbeitet (dann hier nur lesen), sonst null (ab 1.4.2) */
  sperre?: () => Promise<string | null>;
  sperreUebernehmen?: () => Promise<string | null>;
  onSperre?: (cb: (pc: string | null) => void) => () => void;
  /** Schnittstelle für andere Programme (nur lesen, nur dieser PC) */
  api?: () => Promise<{ an: boolean; token: string; port: number }>;
  setApi?: (an: boolean) => Promise<{ an: boolean; token: string; port: number }>;
  /** Textdatei (CSV, XML) im PDF-Ordner bzw. Unterordner speichern */
  saveText?: (ordner: string, name: string, text: string, oeffnen?: boolean) => Promise<string>;
  writeData: (json: string) => Promise<void>;
  /** Wird aufgerufen, wenn die Datendatei von außen geändert wurde (z. B. OneDrive-Sync) */
  onDataChanged: (cb: () => void) => () => void;

  /** Neuer Slicer-Export (.gcode.3mf oder .gcode) in Downloads oder im Exportordner von Bambu Studio/OrcaSlicer, oder ein Druckauftrag (druck: true) */
  onSlicedFile: (cb: (path: string, meta?: SlicedMeta) => void) => () => void;
  readFile: (path: string) => Promise<Uint8Array>;
  pickSlicedFile: () => Promise<string | null>;

  /** Installierte Slicer, z. B. ['bambu', 'orca'] */
  slicers: () => Promise<Slicer[]>;
  /** Überwachte Ordner: eigene (samt Unterordnern, je PC) und automatisch gefundene (fehlt in älteren Programmversionen) */
  ordner?: () => Promise<OrdnerStand>;
  /** Ordner per Windows-Auswahl hinzufügen */
  ordnerHinzu?: () => Promise<OrdnerStand>;
  ordnerWeg?: (pfad: string) => Promise<OrdnerStand>;
  /** Slicer starten (gewünschter, sonst ein installierter) */
  startSlicer: (id?: Slicer) => Promise<boolean>;
  openInSlicer: (path: string, id?: Slicer) => Promise<boolean>;
  /** Sprache für Menü, Dialoge und Farbnamen im PC-Programm */
  setSprache: (s: 'de' | 'en') => Promise<void>;

  /** PDF im Ordner "Angebote" speichern und öffnen. Gibt den Pfad zurück. */
  savePdf: (html: string, fileName: string, vorlage?: string, anhang?: { name: string; text: string; ablage?: string; beschreibung?: string }) => Promise<string>;
  showInFolder: (path: string) => Promise<void>;
  /** Fehlerprotokoll im Explorer zeigen (fehlt in älteren Programmversionen) */
  fehlerLog?: () => Promise<void>;

  /** Briefpapier (ab 1.4.1): Datei wählen, wird in den Ordner Vorlagen kopiert */
  vorlageWaehlen?: (fuer: string) => Promise<{ name: string; original: string } | null>;
  vorlageDa?: (name: string) => Promise<boolean>;
  vorlageZeigen?: (name: string) => Promise<void>;

  /** Speicherort der Daten (ab 1.4.1), je PC */
  speicherort?: () => Promise<SpeicherortStand>;
  speicherortWaehlen?: () => Promise<{ root: string; daten: string; vorhanden: boolean; gleich: boolean } | null>;
  /** Startet das Programm danach neu */
  speicherortSetzen?: (root: string | null, modus: 'mitnehmen' | 'verwenden') => Promise<{ ok: boolean; fehler?: string }>;

  /** Bambu Lab im Heimnetz (ab 1.4.1): Verbindung je Drucker, Zugangscode wird nie zurückgegeben */
  bambuGet?: (druckerId: string) => Promise<{ ip: string; seriennummer: string; hatCode: boolean } | null>;
  bambuSet?: (druckerId: string, v: Partial<BambuVerbindung> | null) => Promise<{ ip: string; seriennummer: string; hatCode: boolean } | null>;
  /** Was gerade im AMS geladen ist */
  ams?: (druckerId: string) => Promise<{ ok: true; slots: AmsSlot[] } | { ok: false; fehler: string }>;

  /** Begleiter: mit Windows im Hintergrund starten und mit dem Slicer aufgehen */
  getBegleiter: () => Promise<boolean>;
  setBegleiter: (aktiv: boolean) => Promise<boolean>;
  onBegleiterChanged: (cb: (aktiv: boolean) => void) => () => void;

  /** Updates aus GitHub (nur öffentliche Fassung; fehlt in älteren Programmversionen) */
  updateAktiv?: () => Promise<boolean>;
  /** Automatische Update-Suche an/aus (ab 1.4.2), je PC */
  updateAuto?: () => Promise<boolean>;
  setUpdateAuto?: (an: boolean) => Promise<boolean>;
  updatePruefen?: () => Promise<UpdateInfo | null>;
  updateLetztes?: () => Promise<UpdateInfo | null>;
  /** Lädt herunter, prüft und startet den Installer; das Programm beendet sich danach und startet neu */
  updateInstallieren?: () => Promise<{ ok: boolean; fehler?: string }>;
  onUpdateGefunden?: (cb: (u: UpdateInfo) => void) => () => void;
  /** Download-Fortschritt 0 … 1 */
  onUpdateFortschritt?: (cb: (anteil: number) => void) => () => void;
}

export interface DateiInfo {
  name: string;
  geaendert: string; // ISO
  groesse: number;
  auftraege: number | null;
}

export interface SpeicherortStand {
  root: string;
  daten: string;
  pdf: string;
  vorlagen: string;
  standard: boolean;
  standardRoot: string;
  /** Liegen am Standardort schon Daten? */
  standardVorhanden: boolean;
}

export interface OrdnerStand {
  eigene: { pfad: string; da: boolean }[];
  automatisch: string[];
}

export interface UpdateInfo {
  version: string;
  titel: string;
  notizen: string; // Release-Notes (Markdown)
  seite: string; // Release-Seite auf GitHub
  groesse: number; // Bytes
}

/** Zusatzinfos bei „Druckplatte drucken“: Projektname und Projektdatei */
export interface SlicedMeta {
  name: string;
  origin: string;
  druck: boolean;
  slicer?: Slicer;
}

export const desktop: DesktopApi | null = (globalThis as any).desktop ?? null;
export const isDesktop = desktop !== null;
