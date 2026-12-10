// Quellen für allgemeine Hinweise im Programm (Fehlerhilfe, Verschleiß-Richtwerte).
// Die Texte im Programm sind selbst formuliert; die Quellen beschreiben dasselbe Thema ausführlicher
// und dienen zum Nachlesen und Nachprüfen. Stand der Adressen: Dezember 2026.

export interface Quelle {
  name: string;
  url: string;
}

export const QUELLEN_STAND = '12/2026';

const bambu = (titel: string, pfad: string): Quelle => ({ name: `Bambu Lab Wiki – ${titel}`, url: `https://wiki.bambulab.com/en/${pfad}` });
const prusa = (titel: string, pfad: string): Quelle => ({ name: `Prusa Knowledge Base – ${titel}`, url: `https://help.prusa3d.com/${pfad}` });
const s3d = (titel: string, pfad: string): Quelle => ({
  name: `Simplify3D Print Quality Guide – ${titel}`,
  url: `https://www.simplify3d.com/resources/print-quality-troubleshooting/${pfad}/`,
});

/** Je Problem der Fehlerhilfe (id aus fehlerhilfe.ts) */
export const QUELLEN_FEHLERHILFE: Record<string, Quelle[]> = {
  warping: [
    bambu('Model Warping, Falling Off, or Collapsing', 'filament-acc/filament/print-quality/warping-falling-off-collapsing'),
    prusa('Warping', 'article/warping_2011'),
    s3d('Warping', 'warping'),
  ],
  haftung: [
    bambu('Model Warping, Falling Off, or Collapsing', 'filament-acc/filament/print-quality/warping-falling-off-collapsing'),
    prusa('First layer issues', 'article/first-layer-issues_1804'),
    s3d('Not Sticking to the Bed', 'not-sticking-to-the-bed'),
  ],
  elefantenfuss: [
    bambu('Elephant foot compensation', 'software/bambu-studio/parameter/elephant-foot'),
    prusa('Elephant foot compensation', 'article/elephant-foot-compensation_114487'),
  ],
  'erste-schicht': [
    bambu('Identify and Fix First Layer Issues With a Simple Test Print', 'knowledge-sharing/identify-and-fix-first-layer-issues-with-a-test-print'),
    prusa('First layer issues', 'article/first-layer-issues_1804'),
  ],
  unterextrusion: [
    bambu('Print quality problems and solutions', 'filament-acc/filament/print-quality'),
    prusa('Under-extrusion', 'article/under-extrusion_2007'),
    s3d('Under-Extrusion', 'under-extrusion'),
  ],
  ueberextrusion: [bambu('Common print quality problems and solutions', 'knowledge-sharing/common-print-quality-problem'), s3d('Over-Extrusion', 'over-extrusion')],
  verstopfung: [
    bambu('How to avoid nozzle clogs', 'knowledge-sharing/how_to_avoid_nozzle_clogs'),
    bambu('What is heat creep?', 'filament-acc/filament/heat-creep'),
    s3d('Clogged Extruder', 'clogged-extruder'),
    s3d('Grinding Filament', 'grinding-filament'),
  ],
  stringing: [
    bambu('Stringing and oozing', 'filament-acc/filament/print-quality/stringing-oozing'),
    prusa('Stringing and oozing', 'article/stringing-and-oozing_1805'),
    s3d('Stringing or Oozing', 'stringing-or-oozing'),
  ],
  oozing: [bambu('Stringing and oozing', 'filament-acc/filament/print-quality/stringing-oozing'), s3d('Blobs and Zits', 'blobs-and-zits')],
  schichthaftung: [prusa('Layer separation and splitting', 'article/layer-separation-and-splitting-fdm_1806'), s3d('Layer Separation and Splitting', 'layer-separation-and-splitting')],
  'layer-shift': [bambu('Layer Shift: Causes and Solutions', 'knowledge-sharing/layer-shifts'), prusa('Layer shifting', 'article/layer-shifting_2020'), s3d('Layer Shifting', 'layer-shifting')],
  ringing: [prusa('Ghosting', 'article/ghosting_1801'), s3d('Vibrations and Ringing', 'vibrations-and-ringing')],
  'z-banding': [
    bambu('Troubleshooting and Solutions for 3D Printing Layer Lines', 'filament-acc/filament/print-quality/severe-layer-artifacts'),
    s3d('Lines on the Side of Print', 'lines-on-the-side-of-print'),
  ],
  ueberhang: [bambu('Print quality problems and solutions', 'filament-acc/filament/print-quality'), s3d('Curling or Rough Corners', 'curling-or-rough-corners')],
  bruecken: [prusa('Poor bridging', 'article/poor-bridging_1802'), s3d('Poor Bridging', 'poor-bridging')],
  stuetzen: [
    prusa('Failing supports', 'article/failing-supports_1807'),
    prusa('Bad looking surface above supports', 'article/bad-looking-surface-above-supports_1803'),
    s3d('Poor Surface Above Supports', 'poor-surface-above-supports'),
  ],
  deckflaeche: [s3d('Gaps in Top Layers', 'gaps-in-top-layers'), bambu('Ironing', 'software/bambu-studio/parameter/ironing')],
  naht: [
    { name: 'OrcaSlicer Wiki – Seam', url: 'https://github.com/OrcaSlicer/OrcaSlicer/wiki/quality_settings_seam' },
    s3d('Blobs and Zits', 'blobs-and-zits'),
  ],
  mass: [bambu('Auto Circle Holes-contour Compensation', 'software/bambu-studio/manual/auto-circle-contour-compensation'), s3d('Dimensional Accuracy', 'dimensional-accuracy')],
  spaghetti: [bambu('Troubleshooting Spaghetti in 3D Printing', 'filament-acc/filament/print-quality/spaghetti'), bambu('Spaghetti Detection', 'knowledge-sharing/Spaghetti_detection')],
  kollision: [
    bambu('Layer Shift: Causes and Solutions', 'knowledge-sharing/layer-shifts'),
    bambu('The filament sticks to the nozzle', 'filament-acc/filament/print-quality/filament-sticks-to-nozzle'),
  ],
  feucht: [bambu("Beginner's Guide to Filaments Usage", 'filament/beginner'), bambu('AMS Humidity Detection Function', 'ams/manual/humidity-detection-function')],
  ams: [
    bambu('AMS filament loading & unloading failure troubleshooting', 'ams/troubleshooting/ams-loading-unloading-failure'),
    bambu('AMS lite Filament Loading & Unloading Failure Troubleshooting', 'ams-lite/troubleshooting/amslite-loading-unloading-failure'),
  ],
  'filament-ende': [s3d('Stops Extruding Mid Print', 'stops-extruding-mid-print'), bambu('AMS filament loading & unloading failure troubleshooting', 'ams/troubleshooting/ams-loading-unloading-failure')],
  farbe: [bambu('Prime tower', 'software/bambu-studio/parameter/prime-tower'), prusa('Colour bleeding', 'guide/colour-bleeding_108248')],
  thermisch: [bambu('What is heat creep?', 'filament-acc/filament/heat-creep'), bambu('Introduction to Bambu Lab 3D Printer Fans', 'filament-acc/acc/fans'), s3d('Overheating', 'overheating')],
  abbruch: [bambu('Power Loss Recovery', 'knowledge-sharing/power-loss-recovery')],
  bedienfehler: [bambu('Filament guide – Printer, Nozzle, AMS, Build Plate, Glue Compatibility', 'general/filament-guide-material-table')],
  sonstiges: [
    bambu('Print quality problems and solutions', 'filament-acc/filament/print-quality'),
    prusa('Print quality troubleshooting', 'en/category/print-quality-troubleshooting_225'),
    { name: 'Simplify3D Print Quality Troubleshooting Guide', url: 'https://www.simplify3d.com/resources/print-quality-troubleshooting/' },
  ],
};

/** Zu den Richtwerten für Düsen und Druckplatten (wear.ts) */
export const QUELLEN_VERSCHLEISS: Quelle[] = [
  bambu('Filament guide – Printer, Nozzle, AMS, Build Plate, Glue Compatibility', 'general/filament-guide-material-table'),
  prusa('Nozzle types for Nextruder printers', 'article/prusa-nozzle-types-for-nextruder-printers_928993'),
  bambu('Bambu Lab Textured PEI Plate Cleaning Guide', 'filament-acc/acc/pei-plate-clean-guide'),
  bambu('How to Replace the Bambu Lab Plate Sheet', 'x1/maintenance/replace-build-sheet'),
];
