// Baut src/lib/filament-katalog.json: Hersteller, Materialtypen, Sorten und Farbpaletten.
//
// Quellen:
// - Bambu Studio (resources\profiles\BBL\filament): Hersteller und Sorten aus den Filament-Presets,
//   Bambu-Lab-Farben aus filaments_color_codes.json (offizielle Hex-Codes und deutsche Namen)
// - SpoolmanDB (https://github.com/Donkie/SpoolmanDB, MIT): Herstellerfarben für SUNLU, Polymaker, eSUN usw.
//
// Aufruf: node scripts/filament-katalog.mjs [Pfad zu SpoolmanDB filaments.json] [Bambu-Studio-Ordner]
// Ohne Pfad wird filaments.json von donkie.github.io geladen.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const bambuDir = path.join(process.argv[3] ?? 'C:/Program Files/Bambu Studio', 'resources/profiles/BBL/filament');

/* ---------- Materialtypen (filament_type aus Bambu Studio) ---------- */

const TYPEN = [
  'PLA', 'PLA-CF', 'PLA-AERO', 'PETG', 'PETG-CF', 'PCTG', 'PET-CF', 'ABS', 'ABS-GF', 'ASA', 'ASA-CF', 'ASA-AERO',
  'TPU', 'PC', 'PA', 'PA-CF', 'PA-GF', 'PA6-CF', 'PPA-CF', 'PPA-GF', 'PPS', 'PPS-CF', 'PP', 'PP-CF', 'PP-GF',
  'PE', 'PE-CF', 'PVA', 'BVOH', 'HIPS', 'EVA', 'PHA',
];

/** Materialbezeichnung aus Bambu Studio oder SpoolmanDB → Typ aus TYPEN, sonst null */
function typVon(raw) {
  let t = String(raw ?? '').toUpperCase().trim();
  if (t === 'TPU-AMS' || t === 'TPE' || /^TPU/.test(t)) return 'TPU';
  if (t === 'WOOD') return 'PLA';
  t = t.replace(/\+$/, ''); // PLA+ → PLA, ABS+ → ABS
  if (/^PA(11|12|HT)-CF/.test(t)) return 'PA-CF';
  if (/^PA6-GF/.test(t)) return 'PA-GF';
  if (/^PA(6|11|12)$/.test(t)) return 'PA';
  if (/^PC[+-]/.test(t)) return 'PC';
  t = t.replace(/(CF|GF)\d+$/, '$1'); // ABS-GF25 → ABS-GF
  if (/^PPS-GF/.test(t)) return 'PPS';
  return TYPEN.includes(t) ? t : null;
}

/* ---------- Hersteller ---------- */

// Reihenfolge: Bambu Lab und Generic zuerst, Rest alphabetisch.
// Namen aus den Presets und aus der Herstellerliste von „Filament anlegen“ in Bambu Studio, dazu Das Filament.
const HERSTELLER = [
  'Bambu Lab', 'Generic', '3DXTECH', 'AMOLEN', 'Anycubic', 'BASF', 'Creality', 'Das Filament', 'Duramic', 'ELEGOO',
  'Eryone', 'eSUN', 'FlashForge', 'FusRock', 'Giantarm', 'Hatchbox', 'Inland', 'iProspect', 'Justmaker', 'Kexcelled',
  'Kingroon', 'LDO', 'MIKA3D', 'Novamaker', 'Overture', 'Polymaker', 'Priline', 'Protopasta', 'Prusament', 'SUNLU', '3Dgenius',
].sort((a, b) => (a === 'Bambu Lab' ? -1 : b === 'Bambu Lab' ? 1 : a === 'Generic' ? -1 : b === 'Generic' ? 1 : a.localeCompare(b, 'de', { sensitivity: 'base' })));

const k = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
/** Sorten gleich, wenn dieselben Wörter drin sind („Silk PLA+“ = „PLA+ Silk“) */
const wk = (s) => String(s).toLowerCase().split(/\s+/).filter(Boolean).sort().join(' ');
const herstellerVon = (name) => HERSTELLER.find((h) => k(h) === k(name));

/* ---------- Bambu-Studio-Presets ---------- */

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : []));
const presets = {};
for (const f of walk(bambuDir)) {
  try {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (j.name) presets[j.name] = j;
  } catch {}
}
const erbt = (j, key, tiefe = 0) => (!j || tiefe > 10 ? undefined : j[key] !== undefined ? j[key] : erbt(presets[j.inherits], key, tiefe + 1));
const eins = (x) => (Array.isArray(x) ? x[0] : x);

const sorten = {}; // hersteller → typ → Set(sorte)
const profile = {}; // hersteller → sorte → Profilname in Bambu Studio
const sorteVonId = {}; // filament_id → sorte (für die Bambu-Farben)
const addSorte = (h, typ, sorte) => {
  const s = ((sorten[h] ??= {})[typ] ??= new Map());
  if (![...s.keys()].some((x) => wk(x) === wk(sorte))) s.set(sorte, true);
};

for (const [name, j] of Object.entries(presets)) {
  if (name.startsWith('fdm_') || j.instantiation === 'false') continue;
  const h = herstellerVon(eins(erbt(j, 'filament_vendor')));
  const typ = typVon(eins(erbt(j, 'filament_type')));
  if (!h || !typ) continue;
  const base = name.split(' @')[0];
  if (/support/i.test(base)) continue; // Stützmaterial ist kein Lagerfilament
  const prefix = h === 'Bambu Lab' ? 'Bambu ' : `${h} `;
  const sorte = base.toLowerCase().startsWith(prefix.toLowerCase()) ? base.slice(prefix.length) : base;
  addSorte(h, typ, sorte);
  (profile[h] ??= {})[sorte] = base;
  const fid = eins(erbt(j, 'filament_id'));
  if (fid && h === 'Bambu Lab') sorteVonId[fid] = { sorte, typ };
}

/* ---------- Farben ---------- */

const farben = {}; // hersteller → sorte → [[name, hex, code?]]
const hexOk = (h) => /^[0-9A-F]{6}([0-9A-F]{2})?$/i.test(h);
const hexNorm = (h) => {
  const x = String(h).replace('#', '').toUpperCase();
  return x.length === 8 && x.endsWith('FF') ? x.slice(0, 6) : x;
};
const addFarbe = (h, sorte, eintrag) => {
  const list = ((farben[h] ??= {})[sorte] ??= []);
  if (!list.some((e) => e[0].toLowerCase() === eintrag[0].toLowerCase())) list.push(eintrag);
};

// Bambu Lab: offizielle Farbcodes aus Bambu Studio
const bambu = JSON.parse(fs.readFileSync(path.join(bambuDir, 'filaments_color_codes.json'), 'utf8')).data;
let bambuAnzahl = 0;
for (const e of bambu) {
  const s = sorteVonId[e.fila_id];
  if (!s) continue;
  const hex = e.fila_color.map(hexNorm).filter(hexOk);
  if (!hex.length) continue;
  addSorte('Bambu Lab', s.typ, s.sorte);
  addFarbe('Bambu Lab', s.sorte, [e.fila_color_name.de || e.fila_color_name.en, hex.join(','), e.fila_color_code]);
  bambuAnzahl++;
}

// Andere Hersteller: SpoolmanDB
let spoolman;
if (process.argv[2]) spoolman = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
else spoolman = await (await fetch('https://donkie.github.io/SpoolmanDB/filaments.json')).json();
let smAnzahl = 0;
for (const f of spoolman) {
  const h = herstellerVon(f.manufacturer);
  if (!h || h === 'Bambu Lab' || h === 'Generic') continue;
  if (f.diameter && f.diameter !== 1.75) continue;
  const typ = typVon(f.material);
  if (!typ) continue;
  const hex = (f.color_hexes?.length ? f.color_hexes : [f.color_hex]).filter(Boolean).map(hexNorm).filter(hexOk);
  if (!hex.length) continue;
  const { linie, marke, farbe } = linieVon(String(f.name));
  // Produktreihe mit ™ (PolyLite, Panchroma) steht vorn wie in den Bambu-Presets („PolyLite PLA“)
  const worte = [...(marke ? [marke] : []), String(f.material).toUpperCase() === 'WOOD' ? 'Wood PLA' : f.material];
  const zusatz = f.finish === 'matte' ? 'Matte' : f.finish === 'glossy' ? 'Silk' : '';
  if (zusatz && !linie.some((w) => w.toLowerCase() === zusatz.toLowerCase())) worte.push(zusatz);
  const sorte = [...worte, ...linie].join(' ');
  // gleiche Sorte aus den Presets (z. B. „PLA Matte“) wiederverwenden, damit nichts doppelt erscheint
  const vorhanden = [...(sorten[h]?.[typ]?.keys() ?? [])].find((x) => wk(x) === wk(sorte)) ?? sorte;
  addSorte(h, typ, vorhanden);
  addFarbe(h, vorhanden, [farbe, hex.join(',')]);
  smAnzahl++;
}

/** „Panchroma™ Matte Ash Grey“ → Linie [Panchroma, Matte], Farbe „Ash Grey“; „2.0 Black“ → [2.0], „Black“ */
function linieVon(name) {
  const MOD = ['matte', 'silk', '2.0', 'meta', 'lite', 'transparent', 'anti-string', 'lightweight', 'basic', 'cored', 'luminous', 'easy', 'rapid', 'magic', 'mystic', 'celestial', 'galaxy', 'satin', 'translucent', 'rainbow', 'marble'];
  const t = name.replace(/\s+/g, ' ').trim().split(' ');
  const linie = [];
  const marke = t.length > 1 && /[™®]$/.test(t[0]) ? t.shift().replace(/[™®]/g, '') : '';
  while (t.length > 1) {
    const w = t[0].toLowerCase();
    if (w === 'high' && t[1].toLowerCase() === 'speed' && t.length > 2) linie.push(t.shift(), t.shift());
    else if (MOD.includes(w)) linie.push(t.shift());
    else break;
  }
  // GROSSSCHRIFT („Matte MILKY WHITE“) normal schreiben
  const farbe = t.map((w) => (w.length > 3 && w === w.toUpperCase() && /[A-Z]/.test(w) ? w[0] + w.slice(1).toLowerCase() : w)).join(' ');
  return { linie: linie.map((w) => (w === 'RAPID' ? 'Rapid' : w === 'lite' ? 'Lite' : w)), marke, farbe };
}

/* ---------- Ausgabe ---------- */

const sortiert = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true })));
const out = {
  stand: new Date().toISOString().slice(0, 10),
  quellen: ['Bambu Studio (Presets und filaments_color_codes.json)', 'SpoolmanDB (MIT, github.com/Donkie/SpoolmanDB)'],
  typen: TYPEN,
  hersteller: HERSTELLER,
  sorten: Object.fromEntries(
    Object.entries(sorten).map(([h, t]) => [h, Object.fromEntries(TYPEN.filter((x) => t[x]).map((x) => [x, [...t[x].keys()].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }))]))]),
  ),
  profile,
  farben: Object.fromEntries(Object.entries(farben).map(([h, s]) => [h, sortiert(s)])),
};
const ziel = path.join(root, 'src/lib/filament-katalog.json');
fs.writeFileSync(ziel, JSON.stringify(out));
const anzahl = Object.values(farben).reduce((a, s) => a + Object.values(s).reduce((b, l) => b + l.length, 0), 0);
console.log(`${ziel}: ${HERSTELLER.length} Hersteller, ${anzahl} Farben (Bambu ${bambuAnzahl}, SpoolmanDB ${smAnzahl} Einträge), ${(fs.statSync(ziel).size / 1024).toFixed(0)} KB`);
for (const h of HERSTELLER) {
  const s = farben[h];
  if (s) console.log(`  ${h}: ${Object.entries(s).map(([n, l]) => `${n} ${l.length}`).join(', ')}`);
}
