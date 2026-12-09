// Fehlerhilfe: bekannte Probleme im FDM-3D-Druck mit Ursachen und Lösungen (Deutsch/Englisch).
// Beim Fehldruck wählbar; nach der Auswahl erscheint ein Fenster, das quittiert werden muss.
import { englisch } from './i18n.ts';

interface Text {
  name: string;
  erkennen: string; // woran man es erkennt
  ursachen: string[];
  loesungen: string[];
}
export interface Problem {
  id: string;
  gruppe: 'haftung' | 'extrusion' | 'oberflaeche' | 'mechanik' | 'material' | 'geraet';
  de: Text;
  en: Text;
}

export const GRUPPEN: Record<Problem['gruppe'], [string, string]> = {
  haftung: ['Haftung & erste Schicht', 'Adhesion & first layer'],
  extrusion: ['Extrusion', 'Extrusion'],
  oberflaeche: ['Oberfläche & Maßhaltigkeit', 'Surface & accuracy'],
  mechanik: ['Mechanik & Bewegung', 'Mechanics & motion'],
  material: ['Filament & AMS', 'Filament & AMS'],
  geraet: ['Drucker & Abbruch', 'Printer & stops'],
};

const p = (id: string, gruppe: Problem['gruppe'], de: Text, en: Text): Problem => ({ id, gruppe, de, en });

export const PROBLEME: Problem[] = [
  p(
    'warping',
    'haftung',
    {
      name: 'Warping (Ecken heben sich)',
      erkennen: 'Ecken oder Kanten biegen sich von der Druckplatte nach oben, der Boden ist nicht mehr flach.',
      ursachen: [
        'Material schrumpft beim Abkühlen ungleichmäßig (vor allem ABS, ASA, PA, PC, PETG bei großen Flächen)',
        'Druckbett zu kalt oder Zugluft bzw. kühle Raumtemperatur',
        'Bauteillüfter zu stark in den ersten Schichten',
        'Schlechte Haftung: fettige oder verschlissene Platte, falscher Plattentyp',
        'Große, flache Teile mit scharfen Ecken',
      ],
      loesungen: [
        'Platte mit Spülmittel und warmem Wasser oder Isopropanol reinigen, nicht mit den Fingern anfassen',
        'Betttemperatur um 5–10 °C erhöhen und Herstellerangabe des Filaments prüfen',
        'Bei ABS/ASA/PA/PC Gehäuse geschlossen halten, Drucker vorheizen, Zugluft vermeiden',
        'Lüfter für die ersten Schichten aus, danach reduzieren',
        'Brim (5–10 mm) oder Mouse Ears an den Ecken nutzen, Klebestift als Trennschicht',
        'Ecken im Modell abrunden, große Flächen ggf. teilen',
      ],
    },
    {
      name: 'Warping (corners lift)',
      erkennen: 'Corners or edges bend up from the build plate, the bottom is no longer flat.',
      ursachen: [
        'Material shrinks unevenly while cooling (especially ABS, ASA, PA, PC, PETG with large areas)',
        'Bed too cold, draughts or a cold room',
        'Part cooling fan too strong in the first layers',
        'Poor adhesion: greasy or worn plate, wrong plate type',
        'Large flat parts with sharp corners',
      ],
      loesungen: [
        'Clean the plate with dish soap and warm water or isopropyl alcohol, do not touch it with your fingers',
        'Raise bed temperature by 5–10 °C and check the filament manufacturer’s value',
        'For ABS/ASA/PA/PC keep the enclosure closed, preheat, avoid draughts',
        'Fan off for the first layers, reduced afterwards',
        'Use a brim (5–10 mm) or mouse ears at the corners, glue stick as release layer',
        'Round off corners in the model, split large flat parts',
      ],
    },
  ),
  p(
    'haftung',
    'haftung',
    {
      name: 'Erste Schicht haftet nicht / Teil löst sich',
      erkennen: 'Die erste Schicht bleibt nicht liegen, wird mitgezogen oder das Teil reißt während des Drucks ab.',
      ursachen: [
        'Platte verschmutzt (Fingerabdrücke, Fett, Kleberreste)',
        'Düse zu weit von der Platte (Z-Offset, Bettnivellierung)',
        'Betttemperatur zu niedrig oder falscher Plattentyp im Slicer',
        'Erste Schicht zu schnell oder zu dünn',
        'Platte verschlissen oder beschädigt',
      ],
      loesungen: [
        'Platte gründlich reinigen (Spülmittel, Isopropanol)',
        'Bettnivellierung / Kalibrierung neu laufen lassen, Z-Offset prüfen',
        'Richtigen Plattentyp im Slicer wählen, Betttemperatur erhöhen',
        'Erste Schicht langsamer (z. B. 30–50 mm/s) und etwas dicker drucken',
        'Brim verwenden, bei glatten Platten Klebestift',
        'Verschlissene Platte tauschen (Stundenzähler unter Druckplatten)',
      ],
    },
    {
      name: 'First layer does not stick / part detaches',
      erkennen: 'The first layer does not stay down, gets dragged along, or the part breaks loose during the print.',
      ursachen: [
        'Dirty plate (fingerprints, grease, glue residue)',
        'Nozzle too far from the plate (Z offset, bed levelling)',
        'Bed temperature too low or wrong plate type in the slicer',
        'First layer too fast or too thin',
        'Worn or damaged plate',
      ],
      loesungen: [
        'Clean the plate thoroughly (dish soap, isopropyl alcohol)',
        'Run bed levelling / calibration again, check the Z offset',
        'Pick the right plate type in the slicer, raise the bed temperature',
        'Print the first layer slower (e.g. 30–50 mm/s) and slightly thicker',
        'Use a brim, glue stick on smooth plates',
        'Replace a worn plate (hour counter under build plates)',
      ],
    },
  ),
  p(
    'elefantenfuss',
    'haftung',
    {
      name: 'Elefantenfuß',
      erkennen: 'Die untersten Schichten stehen nach außen über, das Teil ist unten breiter.',
      ursachen: ['Düse zu nah an der Platte (zu viel Anpressen)', 'Betttemperatur zu hoch, unterste Schichten bleiben weich', 'Zu viel Flow in der ersten Schicht'],
      loesungen: [
        'Z-Offset leicht erhöhen bzw. Kalibrierung prüfen',
        'Betttemperatur um 5 °C senken',
        'Im Slicer „Elefantenfuß-Kompensation“ (z. B. 0,1–0,2 mm) setzen',
        'Unterkante im Modell anfasen',
      ],
    },
    {
      name: 'Elephant’s foot',
      erkennen: 'The bottom layers bulge outwards, the part is wider at the base.',
      ursachen: ['Nozzle too close to the plate (squished too much)', 'Bed too hot, bottom layers stay soft', 'Too much flow in the first layer'],
      loesungen: ['Raise the Z offset slightly or check calibration', 'Lower bed temperature by 5 °C', 'Set “elephant foot compensation” in the slicer (e.g. 0.1–0.2 mm)', 'Chamfer the bottom edge in the model'],
    },
  ),
  p(
    'erste-schicht',
    'haftung',
    {
      name: 'Erste Schicht ungleichmäßig (Rillen, Lücken, zu flach)',
      erkennen: 'Linien der ersten Schicht haben Lücken, sind wellig, durchsichtig oder stellenweise breitgedrückt.',
      ursachen: ['Bett nicht eben oder Nivellierung veraltet', 'Z-Offset falsch', 'Düse teilweise verstopft', 'Platte verbogen oder nicht richtig eingelegt'],
      loesungen: [
        'Platte richtig einlegen, Rückseite und Magnetbett säubern',
        'Bettnivellierung neu laufen lassen',
        'Z-Offset in kleinen Schritten anpassen',
        'Düse reinigen (Cold Pull) und Extrusion prüfen',
      ],
    },
    {
      name: 'Uneven first layer (grooves, gaps, over-squished)',
      erkennen: 'Lines of the first layer show gaps, are wavy, see-through or squished in places.',
      ursachen: ['Bed not flat or levelling outdated', 'Wrong Z offset', 'Partially clogged nozzle', 'Plate bent or not seated properly'],
      loesungen: ['Seat the plate properly, clean its back and the magnetic bed', 'Run bed levelling again', 'Adjust the Z offset in small steps', 'Clean the nozzle (cold pull) and check extrusion'],
    },
  ),
  p(
    'unterextrusion',
    'extrusion',
    {
      name: 'Unterextrusion (Lücken, dünne Wände)',
      erkennen: 'Löcher in Wänden und Deckflächen, dünne oder fehlende Linien, Teil ist brüchig.',
      ursachen: [
        'Düse teilweise verstopft',
        'Druck zu schnell für die Hotend-Leistung (max. Volumenstrom überschritten)',
        'Temperatur zu niedrig',
        'Feuchtes Filament',
        'Extruderzahnrad rutscht oder ist verschmutzt, Filament klemmt an der Spule',
        'Flow-Ratio zu niedrig',
      ],
      loesungen: [
        'Düse reinigen (Cold Pull) oder tauschen',
        'Max. Volumenstrom im Filamentprofil senken bzw. langsamer drucken',
        'Düsentemperatur um 5–10 °C erhöhen',
        'Filament trocknen',
        'Extruder reinigen, Spule auf freien Lauf und Knoten prüfen',
        'Flow-Kalibrierung durchführen und Wert in den Druckparametern eintragen',
      ],
    },
    {
      name: 'Under-extrusion (gaps, thin walls)',
      erkennen: 'Holes in walls and top surfaces, thin or missing lines, the part is brittle.',
      ursachen: [
        'Partially clogged nozzle',
        'Printing too fast for the hotend (max volumetric speed exceeded)',
        'Temperature too low',
        'Wet filament',
        'Extruder gear slipping or dirty, filament stuck on the spool',
        'Flow ratio too low',
      ],
      loesungen: [
        'Clean (cold pull) or replace the nozzle',
        'Lower max volumetric speed in the filament profile or print slower',
        'Raise nozzle temperature by 5–10 °C',
        'Dry the filament',
        'Clean the extruder, check the spool runs freely and has no knots',
        'Run a flow calibration and enter the value in the print parameters',
      ],
    },
  ),
  p(
    'ueberextrusion',
    'extrusion',
    {
      name: 'Überextrusion (Wülste, Maße zu groß)',
      erkennen: 'Raue, wulstige Oberfläche, Kanten mit Nasen, Teile passen nicht zusammen.',
      ursachen: ['Flow-Ratio zu hoch', 'Falscher Filamentdurchmesser im Profil', 'Temperatur zu hoch'],
      loesungen: ['Flow-Kalibrierung durchführen', 'Filamentdurchmesser im Profil prüfen (1,75 mm)', 'Düsentemperatur senken', 'Bei Passungen im Slicer XY-Kompensation nutzen'],
    },
    {
      name: 'Over-extrusion (blobs, parts too large)',
      erkennen: 'Rough, bulging surface, edges with blobs, parts do not fit together.',
      ursachen: ['Flow ratio too high', 'Wrong filament diameter in the profile', 'Temperature too high'],
      loesungen: ['Run a flow calibration', 'Check the filament diameter in the profile (1.75 mm)', 'Lower nozzle temperature', 'Use XY compensation in the slicer for fits'],
    },
  ),
  p(
    'verstopfung',
    'extrusion',
    {
      name: 'Düse verstopft / Extruder klickt',
      erkennen: 'Kein oder kaum Filament kommt heraus, der Extruder klackt oder schleift das Filament ab.',
      ursachen: [
        'Verkohlte Reste in der Düse (zu lange heiß ohne Bewegung)',
        'Heat Creep: Filament wird schon oben im Hotend weich (warmer Raum, Kühlkörperlüfter, PLA im geschlossenen Gehäuse)',
        'Fremdkörper oder Staub am Filament',
        'Düse zu nah an der Platte (erste Schicht kann nicht fließen)',
        'Temperatur zu niedrig für das Material',
      ],
      loesungen: [
        'Cold Pull durchführen oder Düse mit Reinigungsnadel freimachen',
        'Bei PLA Gehäusetür/Deckel öffnen, Hotend-Lüfter prüfen',
        'Düse tauschen, wenn nichts hilft',
        'Filament sauber halten, Staubfilter nutzen',
        'Z-Offset und Temperatur prüfen',
      ],
    },
    {
      name: 'Nozzle clog / extruder clicking',
      erkennen: 'Little or no filament comes out, the extruder clicks or grinds the filament.',
      ursachen: [
        'Burnt residue in the nozzle (too long hot without moving)',
        'Heat creep: filament softens high up in the hotend (warm room, heatsink fan, PLA in a closed enclosure)',
        'Debris or dust on the filament',
        'Nozzle too close to the plate (first layer cannot flow)',
        'Temperature too low for the material',
      ],
      loesungen: [
        'Do a cold pull or clear the nozzle with a cleaning needle',
        'For PLA open the door/lid, check the hotend fan',
        'Replace the nozzle if nothing helps',
        'Keep filament clean, use a dust filter',
        'Check Z offset and temperature',
      ],
    },
  ),
  p(
    'stringing',
    'extrusion',
    {
      name: 'Stringing (Fäden zwischen Teilen)',
      erkennen: 'Feine Fäden oder „Spinnweben“ zwischen getrennten Bereichen des Modells.',
      ursachen: ['Feuchtes Filament (häufigste Ursache bei PETG, TPU, PA)', 'Temperatur zu hoch', 'Rückzug (Retraction) zu kurz oder zu langsam', 'Langsame Leerfahrten'],
      loesungen: [
        'Filament trocknen (Werte in den Druckparametern) und trocken lagern',
        'Düsentemperatur in 5-°C-Schritten senken (Temperaturturm drucken)',
        'Retraction-Länge/-Geschwindigkeit erhöhen bzw. im Slicer kalibrieren',
        'Leerfahrten schneller, „Wipe“ und „Avoid crossing walls“ einschalten',
        'Fäden nachträglich kurz mit Heißluft entfernen',
      ],
    },
    {
      name: 'Stringing (strings between parts)',
      erkennen: 'Thin strings or “cobwebs” between separate areas of the model.',
      ursachen: ['Wet filament (most common with PETG, TPU, PA)', 'Temperature too high', 'Retraction too short or too slow', 'Slow travel moves'],
      loesungen: [
        'Dry the filament (values in the print parameters) and store it dry',
        'Lower nozzle temperature in 5 °C steps (print a temperature tower)',
        'Increase retraction length/speed or calibrate it in the slicer',
        'Faster travel, enable “wipe” and “avoid crossing walls”',
        'Remove strings afterwards with a quick blast of hot air',
      ],
    },
  ),
  p(
    'oozing',
    'extrusion',
    {
      name: 'Pickel und Blobs (Zits)',
      erkennen: 'Kleine Punkte oder Knötchen auf der Oberfläche, meist an der Naht.',
      ursachen: ['Druckaufbau beim Start und Ende einer Wand', 'Feuchtes Filament', 'Pressure Advance nicht kalibriert', 'Naht zufällig verteilt'],
      loesungen: ['Pressure Advance kalibrieren und in den Druckparametern eintragen', 'Filament trocknen', 'Naht „ausgerichtet“ oder „hinten“ setzen, Scarf Seam nutzen', '„Wipe on loop“ bzw. Coasting im Slicer testen'],
    },
    {
      name: 'Zits and blobs',
      erkennen: 'Small dots or blobs on the surface, mostly at the seam.',
      ursachen: ['Pressure build-up at start and end of a wall', 'Wet filament', 'Pressure advance not calibrated', 'Seam set to random'],
      loesungen: ['Calibrate pressure advance and enter it in the print parameters', 'Dry the filament', 'Set the seam to “aligned” or “back”, use scarf seam', 'Try “wipe on loop” or coasting in the slicer'],
    },
  ),
  p(
    'schichthaftung',
    'oberflaeche',
    {
      name: 'Schichten lösen sich (Delamination, Risse)',
      erkennen: 'Teil bricht entlang der Schichten oder zeigt Risse zwischen den Schichten, oft bei hohen Teilen.',
      ursachen: ['Temperatur zu niedrig', 'Zu starke Kühlung (vor allem ABS/ASA/PC)', 'Zugluft, Gehäuse offen', 'Zu schnell gedruckt, Unterextrusion', 'Feuchtes Filament'],
      loesungen: ['Düsentemperatur erhöhen', 'Lüfter reduzieren', 'Gehäuse schließen, Raum warm halten', 'Langsamer drucken, Flow prüfen', 'Filament trocknen', 'Teil so ausrichten, dass Kräfte nicht quer zu den Schichten wirken'],
    },
    {
      name: 'Layer separation (delamination, cracks)',
      erkennen: 'The part breaks along the layers or shows cracks between layers, often on tall parts.',
      ursachen: ['Temperature too low', 'Too much cooling (especially ABS/ASA/PC)', 'Draughts, enclosure open', 'Printed too fast, under-extrusion', 'Wet filament'],
      loesungen: ['Raise nozzle temperature', 'Reduce the fan', 'Close the enclosure, keep the room warm', 'Print slower, check flow', 'Dry the filament', 'Orient the part so forces do not act across the layers'],
    },
  ),
  p(
    'layer-shift',
    'mechanik',
    {
      name: 'Layer Shift (Schichten verschoben)',
      erkennen: 'Ab einer Höhe ist der Rest des Teils seitlich versetzt.',
      ursachen: ['Düse stößt an hochgebogene Teile oder Kanten (Warping, Überextrusion)', 'Riemen locker oder verschlissen', 'Zu hohe Beschleunigung', 'Achsen schwergängig oder verschmutzt', 'Drucker angestoßen'],
      loesungen: [
        'Warping und Curling beheben (siehe dort), Z-Hop einschalten',
        'Riemenspannung prüfen, ggf. Riemen tauschen',
        'Beschleunigung reduzieren',
        'Achsen reinigen und schmieren',
        'Drucker auf festem Untergrund aufstellen',
      ],
    },
    {
      name: 'Layer shift',
      erkennen: 'From a certain height the rest of the part is offset sideways.',
      ursachen: ['Nozzle hits curled-up parts or edges (warping, over-extrusion)', 'Belts loose or worn', 'Acceleration too high', 'Axes stiff or dirty', 'Printer bumped'],
      loesungen: ['Fix warping and curling (see there), enable Z hop', 'Check belt tension, replace belts if needed', 'Reduce acceleration', 'Clean and lubricate the axes', 'Place the printer on a solid surface'],
    },
  ),
  p(
    'ringing',
    'mechanik',
    {
      name: 'Ghosting / Ringing (Wellen nach Kanten)',
      erkennen: 'Wiederholte Wellen oder Echos neben Kanten, Buchstaben und Löchern.',
      ursachen: ['Vibrationen bei hoher Beschleunigung', 'Lockere Riemen oder Schrauben', 'Wackelige Unterlage', 'Resonanzkompensation veraltet'],
      loesungen: ['Vibrationskompensation / Kalibrierung neu laufen lassen', 'Beschleunigung oder Geschwindigkeit der Außenwand senken', 'Riemen und Schrauben prüfen', 'Drucker auf schwere, feste Unterlage stellen'],
    },
    {
      name: 'Ghosting / ringing',
      erkennen: 'Repeated waves or echoes next to edges, letters and holes.',
      ursachen: ['Vibrations at high acceleration', 'Loose belts or screws', 'Wobbly surface', 'Resonance compensation outdated'],
      loesungen: ['Run vibration compensation / calibration again', 'Lower acceleration or outer wall speed', 'Check belts and screws', 'Put the printer on a heavy, solid surface'],
    },
  ),
  p(
    'z-banding',
    'mechanik',
    {
      name: 'Z-Banding (Streifen in der Höhe)',
      erkennen: 'Regelmäßige waagerechte Streifen oder Rillen über die Höhe des Teils.',
      ursachen: ['Z-Spindel verschmutzt, verbogen oder trocken', 'Schwankende Betttemperatur', 'Schichthöhe passt nicht zu den Motorschritten', 'Ungleichmäßiger Filamentdurchmesser'],
      loesungen: ['Z-Spindeln reinigen und schmieren', 'Schichthöhe in üblichen Werten (0,08/0,12/0,16/0,2/0,28 mm) wählen', 'Filament einer anderen Charge testen'],
    },
    {
      name: 'Z banding (horizontal stripes)',
      erkennen: 'Regular horizontal stripes or ridges along the height of the part.',
      ursachen: ['Z lead screw dirty, bent or dry', 'Fluctuating bed temperature', 'Layer height does not match motor steps', 'Inconsistent filament diameter'],
      loesungen: ['Clean and lubricate the Z lead screws', 'Use common layer heights (0.08/0.12/0.16/0.2/0.28 mm)', 'Try filament from another batch'],
    },
  ),
  p(
    'ueberhang',
    'oberflaeche',
    {
      name: 'Überhänge hängen durch / Curling',
      erkennen: 'Überhänge sind unsauber, hängen nach unten oder Kanten biegen sich nach oben (Curling).',
      ursachen: ['Zu wenig Kühlung', 'Überhang zu steil ohne Stützen', 'Zu schnell gedruckt', 'Temperatur zu hoch'],
      loesungen: ['Lüfter erhöhen (bei PLA bis 100 %)', 'Stützen ab ca. 45–50° einschalten', 'Überhanggeschwindigkeit senken', 'Temperatur senken', 'Teil anders ausrichten oder Überhänge anfasen'],
    },
    {
      name: 'Sagging overhangs / curling',
      erkennen: 'Overhangs are messy, droop down, or edges curl upwards.',
      ursachen: ['Too little cooling', 'Overhang too steep without supports', 'Printed too fast', 'Temperature too high'],
      loesungen: ['Increase the fan (up to 100 % for PLA)', 'Enable supports from about 45–50°', 'Lower overhang speed', 'Lower temperature', 'Reorient the part or chamfer overhangs'],
    },
  ),
  p(
    'bruecken',
    'oberflaeche',
    {
      name: 'Brücken hängen durch',
      erkennen: 'Frei gespannte Linien zwischen zwei Punkten hängen durch oder reißen.',
      ursachen: ['Zu wenig Kühlung', 'Brückengeschwindigkeit oder Flow ungünstig', 'Brücke zu lang'],
      loesungen: ['Lüfter für Brücken auf 100 %', 'Brücken-Flow leicht senken (z. B. 0,9)', 'Brückengeschwindigkeit anpassen', 'Lange Brücken mit Stützen versehen'],
    },
    {
      name: 'Sagging bridges',
      erkennen: 'Lines spanning freely between two points sag or break.',
      ursachen: ['Too little cooling', 'Unfavourable bridge speed or flow', 'Bridge too long'],
      loesungen: ['Fan for bridges at 100 %', 'Lower bridge flow slightly (e.g. 0.9)', 'Adjust bridge speed', 'Support long bridges'],
    },
  ),
  p(
    'stuetzen',
    'oberflaeche',
    {
      name: 'Stützen versagen oder lassen sich schlecht lösen',
      erkennen: 'Stützen kippen um, lösen sich ab, oder sie kleben so fest, dass das Teil beim Entfernen beschädigt wird.',
      ursachen: ['Zu kleine Auflagefläche der Stützen', 'Abstand Stütze–Teil (Z-Distanz) falsch', 'Kein Interface-Layer bzw. falsches Interface-Material'],
      loesungen: ['Baumstützen oder Stützen-Brim nutzen', 'Z-Abstand anpassen (meist 0,1–0,2 mm)', 'Interface-Schichten einschalten, mit AMS Stützmaterial (Support for PLA/PETG) für die Kontaktfläche'],
    },
    {
      name: 'Supports fail or are hard to remove',
      erkennen: 'Supports topple, detach, or stick so hard the part gets damaged when removing them.',
      ursachen: ['Supports have too small a footprint', 'Wrong support–part gap (Z distance)', 'No interface layer or wrong interface material'],
      loesungen: ['Use tree supports or a support brim', 'Adjust the Z gap (usually 0.1–0.2 mm)', 'Enable interface layers, with AMS use support material (Support for PLA/PETG) for the contact surface'],
    },
  ),
  p(
    'deckflaeche',
    'oberflaeche',
    {
      name: 'Löcher in der Deckfläche (Pillowing)',
      erkennen: 'Deckfläche ist löchrig, wellig oder zeigt die Füllung darunter.',
      ursachen: ['Zu wenige obere Schichten', 'Füllung zu gering', 'Zu wenig Kühlung auf der Oberseite', 'Unterextrusion'],
      loesungen: ['Obere Schichten erhöhen (mind. 0,8–1 mm Dicke)', 'Füllungsdichte erhöhen oder Gyroid nutzen', 'Lüfter für die Deckfläche erhöhen', 'Bügeln (Ironing) für glatte Flächen'],
    },
    {
      name: 'Holes in the top surface (pillowing)',
      erkennen: 'The top surface has holes, is wavy, or shows the infill underneath.',
      ursachen: ['Too few top layers', 'Infill too sparse', 'Too little cooling on top', 'Under-extrusion'],
      loesungen: ['Increase top layers (at least 0.8–1 mm thickness)', 'Raise infill density or use gyroid', 'Increase the fan for the top surface', 'Ironing for smooth surfaces'],
    },
  ),
  p(
    'naht',
    'oberflaeche',
    {
      name: 'Sichtbare Naht',
      erkennen: 'Eine senkrechte Linie oder Lücke, wo jede Schicht beginnt und endet.',
      ursachen: ['Naht an sichtbarer Stelle', 'Pressure Advance nicht kalibriert', 'Feuchtes Filament'],
      loesungen: ['Naht auf eine Kante oder nach hinten legen', 'Scarf Seam einschalten', 'Pressure Advance kalibrieren', 'Filament trocknen'],
    },
    {
      name: 'Visible seam',
      erkennen: 'A vertical line or gap where each layer starts and ends.',
      ursachen: ['Seam on a visible spot', 'Pressure advance not calibrated', 'Wet filament'],
      loesungen: ['Place the seam on an edge or at the back', 'Enable scarf seam', 'Calibrate pressure advance', 'Dry the filament'],
    },
  ),
  p(
    'mass',
    'oberflaeche',
    {
      name: 'Maße stimmen nicht / Teile passen nicht',
      erkennen: 'Bohrungen zu klein, Zapfen zu groß, Gesamtmaße weichen ab.',
      ursachen: ['Material schrumpft (ABS, ASA, PA)', 'Überextrusion', 'Elefantenfuß', 'Kein Spiel für Passungen im Modell'],
      loesungen: ['Flow kalibrieren', 'XY-Loch- und Konturkompensation im Slicer nutzen', 'Spiel von 0,2–0,3 mm in der Konstruktion vorsehen', 'Schrumpfungsfaktor des Filaments eintragen'],
    },
    {
      name: 'Wrong dimensions / parts do not fit',
      erkennen: 'Holes too small, pins too large, overall dimensions off.',
      ursachen: ['Material shrinkage (ABS, ASA, PA)', 'Over-extrusion', 'Elephant’s foot', 'No clearance for fits in the model'],
      loesungen: ['Calibrate flow', 'Use XY hole and contour compensation in the slicer', 'Design 0.2–0.3 mm clearance', 'Enter the filament’s shrinkage factor'],
    },
  ),
  p(
    'spaghetti',
    'geraet',
    {
      name: 'Spaghetti (Druck in der Luft)',
      erkennen: 'Der Drucker extrudiert ins Leere, es entsteht ein Knäuel aus Filament.',
      ursachen: ['Teil hat sich gelöst (Haftung, Warping)', 'Stützen umgekippt', 'Layer Shift', 'Düse hat das Teil umgestoßen'],
      loesungen: ['Ursache wie Haftung oder Warping beheben (siehe dort)', 'Stützen und Brim verstärken', 'Spaghetti-Erkennung der Kamera einschalten', 'Hotend auf Filamentreste prüfen und reinigen („Blob of death“ vermeiden)'],
    },
    {
      name: 'Spaghetti (printing in mid-air)',
      erkennen: 'The printer extrudes into thin air, producing a tangle of filament.',
      ursachen: ['Part detached (adhesion, warping)', 'Supports toppled', 'Layer shift', 'Nozzle knocked the part over'],
      loesungen: ['Fix the cause such as adhesion or warping (see there)', 'Strengthen supports and brim', 'Enable the camera’s spaghetti detection', 'Check and clean the hotend of filament residue (avoid a “blob of death”)'],
    },
  ),
  p(
    'kollision',
    'geraet',
    {
      name: 'Düse kollidiert mit dem Teil',
      erkennen: 'Kratzgeräusche, Düse schleift über das Teil, Teil wird umgestoßen.',
      ursachen: ['Curling an Überhängen oder Kanten', 'Überextrusion', 'Kein Z-Hop bei Leerfahrten'],
      loesungen: ['Z-Hop einschalten', 'Kühlung erhöhen, Curling vermeiden', 'Flow kalibrieren', 'Teile mit mehr Abstand anordnen'],
    },
    {
      name: 'Nozzle collides with the part',
      erkennen: 'Scraping noises, the nozzle drags over the part, the part is knocked over.',
      ursachen: ['Curling on overhangs or edges', 'Over-extrusion', 'No Z hop on travel moves'],
      loesungen: ['Enable Z hop', 'Increase cooling, avoid curling', 'Calibrate flow', 'Space parts further apart'],
    },
  ),
  p(
    'feucht',
    'material',
    {
      name: 'Feuchtes Filament',
      erkennen: 'Knistern oder Ploppen an der Düse, Dampf, Blasen, raue Oberfläche, viel Stringing, spröde Teile.',
      ursachen: ['Offen gelagertes Filament nimmt Luftfeuchtigkeit auf (stark: PA, PETG, TPU, PVA, PC)', 'Trockenmittel im AMS verbraucht'],
      loesungen: [
        'Filament trocknen (Temperatur und Zeit in den Druckparametern, Herstellerangabe beachten)',
        'Luftdicht mit Trockenmittel lagern',
        'AMS-Trockenmittel wechseln oder regenerieren, Luftfeuchte im AMS prüfen',
        'Bei PA und PC direkt aus der Trockenbox drucken',
      ],
    },
    {
      name: 'Wet filament',
      erkennen: 'Crackling or popping at the nozzle, steam, bubbles, rough surface, lots of stringing, brittle parts.',
      ursachen: ['Filament stored open absorbs humidity (strongly: PA, PETG, TPU, PVA, PC)', 'Desiccant in the AMS used up'],
      loesungen: [
        'Dry the filament (temperature and time in the print parameters, follow the manufacturer)',
        'Store airtight with desiccant',
        'Replace or regenerate the AMS desiccant, check AMS humidity',
        'Print PA and PC straight from a dry box',
      ],
    },
  ),
  p(
    'ams',
    'material',
    {
      name: 'AMS: Filament klemmt, Knoten oder Ladefehler',
      erkennen: 'AMS meldet Fehler beim Laden/Entladen, Filament reißt oder bleibt stecken.',
      ursachen: [
        'Spule mit Knoten oder überkreuzten Wicklungen',
        'Pappspulen reiben oder passen nicht',
        'Filament zu weich (TPU) oder zu spröde (CF, Silk) für das AMS',
        'Abgeknickte PTFE-Schläuche, verschlissene Teile im Buffer',
        'Filamentende schief abgeschnitten',
      ],
      loesungen: [
        'Spule abwickeln und Knoten lösen, Filamentende gerade und spitz abschneiden',
        'Pappspulen auf Kunststoffspule umspulen oder Adapterring nutzen',
        'TPU und sehr spröde Filamente über die externe Spule drucken',
        'PTFE-Schläuche auf Knicke prüfen, Buffer und Feeder reinigen',
      ],
    },
    {
      name: 'AMS: filament jam, knots or loading errors',
      erkennen: 'The AMS reports errors loading/unloading, filament breaks or gets stuck.',
      ursachen: [
        'Spool with knots or crossed windings',
        'Cardboard spools rub or do not fit',
        'Filament too soft (TPU) or too brittle (CF, silk) for the AMS',
        'Kinked PTFE tubes, worn parts in the buffer',
        'Filament end cut at an angle',
      ],
      loesungen: [
        'Unwind the spool and untangle knots, cut the filament end straight and pointed',
        'Respool cardboard spools onto plastic or use an adapter ring',
        'Print TPU and very brittle filament from the external spool',
        'Check PTFE tubes for kinks, clean buffer and feeder',
      ],
    },
  ),
  p(
    'filament-ende',
    'material',
    {
      name: 'Filament leer oder gerissen',
      erkennen: 'Druck pausiert oder läuft ohne Material weiter, Filament ist abgerissen.',
      ursachen: ['Spule leer (Bestand im Programm zu hoch eingeschätzt)', 'Spröde gewordenes Filament (alt, trocken, PLA bricht)', 'Spule klemmt am Halter'],
      loesungen: [
        'Restgewicht der Spule nachwiegen und im Filamentmanager korrigieren',
        'Filament-Ende-Erkennung und automatisches Nachladen (Auto-Refill) nutzen',
        'Spröde Rolle nicht im AMS nutzen, ggf. aufbrauchen bzw. entsorgen',
        'Spulenhalter auf freien Lauf prüfen',
      ],
    },
    {
      name: 'Filament ran out or snapped',
      erkennen: 'The print pauses or keeps running without material, the filament has snapped.',
      ursachen: ['Spool empty (stock in the program estimated too high)', 'Filament has become brittle (old, dry, PLA snaps)', 'Spool stuck on the holder'],
      loesungen: [
        'Weigh the spool and correct the remaining weight in the filament manager',
        'Use run-out detection and auto refill',
        'Do not use brittle rolls in the AMS, use them up or discard them',
        'Check that the spool holder runs freely',
      ],
    },
  ),
  p(
    'farbe',
    'material',
    {
      name: 'Falsche Farbe / Farbmischung (Spülen)',
      erkennen: 'Farben vermischen sich, Teile haben Farbschlieren nach dem Farbwechsel.',
      ursachen: ['Spülmenge zu gering, vor allem von dunkel nach hell', 'Falscher AMS-Slot zugeordnet'],
      loesungen: ['Spülvolumen im Slicer erhöhen (Multiplikator)', '„In Füllung spülen“ bzw. „In Objekt spülen“ nutzen', 'Slot-Zuordnung vor dem Druck prüfen (AMS-Abgleich im Auftrag)'],
    },
    {
      name: 'Wrong colour / colour bleeding (purge)',
      erkennen: 'Colours mix, parts show colour streaks after a colour change.',
      ursachen: ['Purge volume too low, especially from dark to light', 'Wrong AMS slot assigned'],
      loesungen: ['Increase purge volume in the slicer (multiplier)', 'Use “flush into infill” or “flush into object”', 'Check slot mapping before printing (AMS check in the order)'],
    },
  ),
  p(
    'thermisch',
    'geraet',
    {
      name: 'Heizfehler / Temperatur schwankt',
      erkennen: 'Drucker bricht mit Heizfehler ab oder die Temperatur springt.',
      ursachen: ['Wackelkontakt am Thermistor oder Heizpatronen-Kabel', 'Silikonsocke fehlt, Lüfter kühlt den Heizblock', 'Defekter Thermistor oder Heizung'],
      loesungen: ['Silikonsocke aufziehen', 'Stecker und Kabel am Hotend prüfen', 'Hotend bzw. Thermistor tauschen', 'Fehlercode im Wiki des Herstellers nachschlagen'],
    },
    {
      name: 'Heating error / unstable temperature',
      erkennen: 'The printer stops with a heating error or the temperature jumps.',
      ursachen: ['Loose contact on thermistor or heater cable', 'Silicone sock missing, fan cools the heater block', 'Faulty thermistor or heater'],
      loesungen: ['Fit the silicone sock', 'Check plugs and cables on the hotend', 'Replace the hotend or thermistor', 'Look up the error code in the manufacturer’s wiki'],
    },
  ),
  p(
    'abbruch',
    'geraet',
    {
      name: 'Abbruch durch Strom, Netzwerk oder Software',
      erkennen: 'Druck endet ohne Fehlerbild im Teil: Stromausfall, Firmwarefehler, Verbindungsabbruch, falsche Datei.',
      ursachen: ['Stromausfall oder abgeschaltete Steckdose', 'Netzwerk/Cloud-Abbruch beim Senden', 'Firmware- oder Slicerfehler', 'SD-Karte/Speicher voll oder defekt'],
      loesungen: ['Wiederaufnahme nach Stromausfall einschalten', 'Per LAN oder SD-Karte drucken', 'Firmware und Slicer aktualisieren', 'Speicher prüfen und aufräumen'],
    },
    {
      name: 'Stopped by power, network or software',
      erkennen: 'The print ends with no defect in the part: power cut, firmware error, connection loss, wrong file.',
      ursachen: ['Power cut or switched-off socket', 'Network/cloud dropout while sending', 'Firmware or slicer bug', 'SD card/storage full or faulty'],
      loesungen: ['Enable power-loss recovery', 'Print via LAN or SD card', 'Update firmware and slicer', 'Check and clean up storage'],
    },
  ),
  p(
    'bedienfehler',
    'geraet',
    {
      name: 'Falsche Einstellung oder Bedienfehler',
      erkennen: 'Falsches Profil, falsche Platte, falsches Material, Modell falsch skaliert oder ausgerichtet.',
      ursachen: ['Falsches Drucker-, Platten- oder Filamentprofil gewählt', 'Modell in falscher Einheit (Zoll/mm) oder Ausrichtung', 'Kalibrierung übersprungen'],
      loesungen: ['Vor dem Senden Profil, Platte und Filament-Zuordnung prüfen', 'Maße in der Slicer-Vorschau kontrollieren', 'Kalibrierung vor wichtigen Drucken laufen lassen'],
    },
    {
      name: 'Wrong setting or operating error',
      erkennen: 'Wrong profile, wrong plate, wrong material, model scaled or oriented wrongly.',
      ursachen: ['Wrong printer, plate or filament profile chosen', 'Model in the wrong unit (inch/mm) or orientation', 'Calibration skipped'],
      loesungen: ['Check profile, plate and filament mapping before sending', 'Check dimensions in the slicer preview', 'Run calibration before important prints'],
    },
  ),
  p(
    'sonstiges',
    'geraet',
    {
      name: 'Sonstiges',
      erkennen: 'Ursache nicht in der Liste oder unklar.',
      ursachen: ['Unbekannt'],
      loesungen: ['Bild vom Fehldruck machen und in der Notiz beschreiben, was passiert ist', 'Fehlercode des Druckers im Hersteller-Wiki nachschlagen', 'Eine Einstellung nach der anderen ändern und testen'],
    },
    {
      name: 'Other',
      erkennen: 'Cause not in the list or unclear.',
      ursachen: ['Unknown'],
      loesungen: ['Take a photo of the failed print and describe in the note what happened', 'Look up the printer’s error code in the manufacturer’s wiki', 'Change one setting at a time and test'],
    },
  ),
];

/** Text in der eingestellten Sprache */
export const problemText = (pr: Problem): Text => (englisch() ? pr.en : pr.de);
export const problem = (id: string | undefined) => PROBLEME.find((x) => x.id === id);
export const problemName = (id: string | undefined) => {
  const pr = problem(id);
  return pr ? problemText(pr).name : '';
};
export const gruppenName = (g: Problem['gruppe']) => (englisch() ? GRUPPEN[g][1] : GRUPPEN[g][0]);
