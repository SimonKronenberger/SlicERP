// Liest geslicte Dateien aus Bambu Studio und OrcaSlicer: .gcode.3mf (wie Bambu-Import/import.ps1) und reinen G-Code
import JSZip from 'jszip';

import { amsAbgleich, slotName, spuleNachFarbe } from './ams';
import { slots } from './calc';
import { DRUCKER_VORLAGEN } from './drucker-vorlagen';
import { hexNorm, klasseVonTyp } from './filament';
import { tr } from './i18n';
import type { AmsSlot, Data, FilamentPos, Klasse, Order } from './types';

export interface SliceInfo {
  name: string;
  seconds: number;
  plates: number;
  printerId: string;
  filaments: { profile: string; type: string; gramm: number; farbe?: string | null }[];
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? '';

/** Druckermodell aus dem Slicer (z. B. "Bambu Lab X1 Carbon") → Kennung der Vorlage (BL-P001), sonst der Name selbst */
const kennungVon = (modell: string) => {
  const m = modell.trim();
  return DRUCKER_VORLAGEN.find((v) => v.name.toLowerCase() === m.toLowerCase())?.kennung ?? m;
};

const keinSlice = () =>
  new Error(
    tr(
      'Keine Slicer-Daten gefunden. Bitte in Bambu Studio oder OrcaSlicer die geslicte Datei exportieren (.gcode.3mf oder .gcode).',
      'No slicer data found. Please export the sliced file from Bambu Studio or OrcaSlicer (.gcode.3mf or .gcode).',
    ),
  );

export async function readSlicedFile(bytes: Uint8Array | ArrayBuffer, fileName: string): Promise<SliceInfo> {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!(u8[0] === 0x50 && u8[1] === 0x4b)) return readGcode(u8, fileName); // kein ZIP: reiner G-Code
  const zip = await JSZip.loadAsync(u8);
  const info = await zip.file('Metadata/slice_info.config')?.async('string');
  const settings = await zip.file('Metadata/project_settings.config')?.async('string');
  if (!info) throw keinSlice();

  let names: string[] = [];
  let modell = '';
  if (settings) {
    try {
      const j = JSON.parse(settings);
      names = j.filament_settings_id ?? [];
      modell = typeof j.printer_model === 'string' ? j.printer_model : '';
    } catch {}
  }

  let seconds = 0;
  let plates = 0;
  let printerId = '';
  const filaments: SliceInfo['filaments'] = [];
  for (const [, body] of info.matchAll(/<plate>([\s\S]*?)<\/plate>/g)) {
    const meta: Record<string, string> = {};
    for (const [tag] of body.matchAll(/<metadata\b[^>]*\/?>/g)) meta[attr(tag, 'key')] = attr(tag, 'value');
    const used = [...body.matchAll(/<filament\b[^>]*\/?>/g)].map(([t]) => t);
    const time = Number(meta.prediction) || 0;
    if (time <= 0 || used.length === 0) continue;
    seconds += time;
    plates++;
    if (meta.printer_model_id) printerId = meta.printer_model_id;
    for (const t of used) {
      const idx = Number(attr(t, 'id')) - 1;
      const profile = idx >= 0 && idx < names.length ? names[idx].split(' @')[0] : '';
      filaments.push({ profile, type: attr(t, 'type'), gramm: Number(attr(t, 'used_g')) || 0, farbe: hexNorm(attr(t, 'color'))?.slice(0, 7) ?? null });
    }
  }
  if (plates === 0) throw new Error(tr('Die Datei ist nicht geslict (keine Druckzeit enthalten).', 'The file is not sliced (no print time found).'));
  if (!printerId && modell) printerId = kennungVon(modell); // OrcaSlicer mit anderem Drucker: Modellname statt Kennung
  return { name: fileName.replace(/(\.gcode)?\.3mf$/i, ''), seconds, plates, printerId, filaments };
}

/** "1d 2h 3m 4s" → Sekunden */
const dauer = (s: string) => {
  const g = (re: RegExp) => Number(s.match(re)?.[1] ?? 0);
  return g(/(\d+)\s*d/) * 86400 + g(/(\d+)\s*h/) * 3600 + g(/(\d+)\s*m(?!s)/) * 60 + g(/(\d+)\s*s/);
};

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Reiner G-Code aus OrcaSlicer, PrusaSlicer oder Bambu Studio: Angaben stehen als Kommentare am Anfang und Ende */
function readGcode(u8: Uint8Array, fileName: string): SliceInfo {
  const dec = new TextDecoder('utf-8');
  const text = dec.decode(u8.subarray(0, 128 * 1024)) + '\n' + dec.decode(u8.subarray(Math.max(0, u8.length - 512 * 1024)));
  const wert = (key: string) => text.match(new RegExp(`^;\\s*${esc(key)}\\s*[=:]\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';
  const liste = (s: string, sep: RegExp) => (s ? s.split(sep).map((x) => x.trim().replace(/^"|"$/g, '')) : []);

  const zeit = text.match(/total estimated time:\s*([^;\n]+)/i)?.[1] ?? text.match(/estimated printing time \(normal mode\)\s*=\s*([^\n]+)/i)?.[1] ?? '';
  const seconds = dauer(zeit);
  // je Filament: Orca/Prusa "filament used [g] = 1.2, 3.4", Bambu "total filament weight [g] : 1.2,3.4"
  const gramm = liste(wert('filament used [g]') || wert('total filament weight [g]'), /,/).map(Number);
  const typen = liste(wert('filament_type'), /;/);
  const profile = liste(wert('filament_settings_id'), /;/);
  const farben = liste(wert('filament_colour'), /[;,]/);
  if (seconds <= 0 || !gramm.some((g) => g > 0)) throw keinSlice();

  const filaments = gramm
    .map((g, i) => ({ profile: (profile[i] ?? '').split(' @')[0], type: typen[i] ?? typen[0] ?? '', gramm: g || 0, farbe: hexNorm(farben[i] ?? '')?.slice(0, 7) ?? null }))
    .filter((f) => f.gramm > 0);
  const modell = wert('printer_model') || wert('printer_settings_id');
  return { name: fileName.replace(/\.gcode$/i, ''), seconds, plates: 1, printerId: modell ? kennungVon(modell) : '', filaments };
}

const key = (s: string) => s.replace(/\+/g, 'plus').replace(/[^A-Za-z0-9]/g, '').toLowerCase();
const klasseOf = (type: string): Klasse | '' => klasseVonTyp(type);
const woerter = (s: string) => s.toLowerCase().replace(/\+/g, 'plus').split(/[^a-z0-9äöüß]+/).filter(Boolean);

/**
 * Filamentzeilen aus den Slicer-Daten: gleiches Material in gleicher Farbe zusammengefasst, Rolle nach der Farbe
 * gewählt (nur vorhandene eigene Rollen, es wird nie eine Rolle angelegt). Mit AMS-Plätzen wird zusätzlich abgeglichen.
 */
export function filamenteAus(info: Pick<SliceInfo, 'filaments'>, data: Data, max = 16, ams?: AmsSlot[] | null): { filamente: FilamentPos[]; notes: string[] } {
  const notes: string[] = [];
  const note = (t: string) => {
    if (!notes.includes(t)) notes.push(t);
  };
  const resolve = (f: { profile: string; type: string }) => {
    const hit = data.materials.find((m) => key(m.name) === key(f.profile));
    if (hit) return hit.id;
    const klasse = klasseOf(f.type);
    // alle Wörter des Materialnamens stecken im Slicer-Profil („SUNLU PLA+“ in „SUNLU PLA High Speed PLA+“)
    const imProfil = new Set(woerter(f.profile));
    const passend = data.materials.filter((m) => (!klasse || !m.klasse || m.klasse === klasse) && woerter(m.name).length > 0 && woerter(m.name).every((w) => imProfil.has(w)));
    if (passend.length === 1) {
      note(tr(`Material nach Namen gewählt (Slicer: ${f.profile})`, `Material chosen by name (slicer: ${f.profile})`));
      return passend[0].id;
    }
    const same = data.materials.filter((m) => klasse && m.klasse === klasse);
    if (same.length === 1) {
      note(tr(`Material nach Klasse ${klasse} gewählt (Slicer: ${f.profile})`, `Material chosen by class ${klasse} (slicer: ${f.profile})`));
      return same[0].id;
    }
    note(tr(`Material bitte wählen (Slicer: ${f.profile || '?'} ${f.type})`, `Please choose the material (slicer: ${f.profile || '?'} ${f.type})`));
    return '';
  };

  // je Material und Farbe eine Zeile (AMS: mehrere Farben gleichen Materials = mehrere Rollen)
  const byMat = new Map<string, { id: string; gramm: number; label: string; farbe: string | null }>();
  for (const f of info.filaments) {
    const id = resolve(f);
    const farbe = f.farbe ?? null;
    const k = `${id || `?${key(f.profile)}${f.type}`}|${farbe ?? ''}`;
    const e = byMat.get(k);
    if (e) e.gramm += f.gramm;
    else byMat.set(k, { id, gramm: f.gramm, label: f.profile || f.type, farbe });
  }
  const all = [...byMat.values()].sort((a, b) => b.gramm - a.gramm);
  const list = all.slice(0, max);
  if (all.length > max) {
    const rest = all
      .slice(max)
      .map((x) => `${x.label} ${x.gramm.toFixed(1)} g`)
      .join(', ');
    note(tr(`Mehr Materialien als Slots (${max}): ${rest} nicht übernommen`, `More materials than slots (${max}): ${rest} not imported`));
  }

  const filamente: FilamentPos[] = list.map((x) => {
    const m = data.materials.find((y) => y.id === x.id);
    const sp = spuleNachFarbe(m, x.farbe);
    if (m && x.farbe && !sp && m.spools.some((s) => !s.fremd && s.restGramm > 0))
      note(tr(`${m.name} ${x.farbe}: keine Rolle in dieser Farbe, bitte Rolle wählen`, `${m.name} ${x.farbe}: no spool in this colour, please choose one`));
    if (m && !m.spools.some((s) => !s.fremd && s.restGramm > 0)) note(tr(`${m.name}: keine Rolle mit Rest vorhanden`, `${m.name}: no spool with filament left`));
    return { materialId: x.id, spoolId: sp?.id ?? '', gramm: Math.round(x.gramm * 100) / 100 };
  });

  if (ams?.length) {
    const { treffer } = amsAbgleich(filamente, data, ams);
    for (const t of treffer) {
      const f = filamente[t.index];
      const m = data.materials.find((y) => y.id === f.materialId);
      if (!m) continue;
      if (!t.slot) note(tr(`AMS: ${m.name} ist nicht geladen`, `AMS: ${m.name} is not loaded`));
      else {
        f.ams = slotName(t.slot);
        if (t.abstand !== null && t.abstand > 60) note(tr(`AMS ${f.ams}: ${m.name} geladen, aber andere Farbe (${t.slot.hex})`, `AMS ${f.ams}: ${m.name} loaded but different colour (${t.slot.hex})`));
      }
    }
  }
  return { filamente, notes };
}

/** Macht aus den Slicer-Daten Felder für einen neuen Auftrag. Notizen sagen, was noch zu prüfen ist. */
export function toOrderPatch(info: SliceInfo, data: Data, ams?: AmsSlot[] | null): { patch: Partial<Order>; notes: string[] } {
  const notes: string[] = [];
  const passend = data.printers.filter((p) => p.bambuKennung && p.bambuKennung === info.printerId);
  const printer = passend.find((p) => p.verkauftFuer === null) ?? passend[0];
  if (!printer) notes.push(tr(`Drucker bitte wählen (Kennung „${info.printerId || '?'}“)`, `Please choose the printer (ID "${info.printerId || '?'}")`));
  const { filamente, notes: fNotes } = filamenteAus(info, data, printer ? slots(printer) : 16, ams);
  notes.push(...fNotes);

  const minutes = Math.round(info.seconds / 60);
  return {
    notes,
    patch: {
      teil: info.name,
      ...(printer ? { druckerId: printer.id } : {}),
      filamente: filamente.length ? filamente : [{ materialId: '', spoolId: '', gramm: null }],
      stunden: Math.floor(minutes / 60),
      minuten: minutes % 60,
      platten: info.plates,
      notiz: tr(`Import aus ${info.name}`, `Imported from ${info.name}`),
    },
  };
}
