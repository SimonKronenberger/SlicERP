// Baut src/lib/filament-parameter.json: Herstellerangaben (Druckparameter) je Filamentprofil aus Bambu Studio.
// Schlüssel ist der Profilname ohne „@…“ (z. B. „SUNLU PLA+ 2.0“, „Bambu PLA Basic“, „Generic PETG“),
// so wie namensVorschlag() in src/lib/filament.ts ihn bildet.
//
// Dazu die Herstellerpreise (filament_cost, Preis je kg) als UVP-Voreinstellung (ab 1.4.2). Nur Werte, die ein
// Herstellerprofil selbst setzt; die Platzhalter der Grundprofile (fdm_…, z. B. 20) zählen nicht.
//
// Aufruf: node scripts/filament-parameter.mjs [Bambu-Studio-Ordner]
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dir = path.join(process.argv[2] ?? 'C:/Program Files/Bambu Studio', 'resources/profiles/BBL/filament');

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : []));
const presets = {};
for (const f of walk(dir)) {
  try {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (j.name) presets[j.name] = j;
  } catch {}
}
const erbt = (j, key, tiefe = 0) => (!j || tiefe > 12 ? undefined : j[key] !== undefined ? j[key] : erbt(presets[j.inherits], key, tiefe + 1));
const zahl = (j, key) => {
  const v = erbt(j, key);
  const x = Number(Array.isArray(v) ? v[0] : v);
  return Number.isFinite(x) && x > 0 ? x : undefined;
};

// je Profil die passendste Fassung: X1C/P1S mit 0,4-Düse, sonst irgendeine Bambu-Fassung, sonst @base
const rang = (name) => {
  const teil = name.split(' @')[1] ?? '';
  if (/nozzle/i.test(teil)) return 9;
  if (/^BBL X1C$/i.test(teil)) return 0;
  if (/^BBL (X1|P1S|P1P)$/i.test(teil)) return 1;
  if (/^BBL /i.test(teil)) return 2;
  if (/^base$/i.test(teil)) return 3;
  return 5;
};
const bester = {};
for (const name of Object.keys(presets)) {
  if (name.startsWith('fdm_') || !name.includes(' @')) continue;
  const base = name.split(' @')[0];
  if (!bester[base] || rang(name) < rang(bester[base])) bester[base] = name;
}

/** filament_cost aus der Vererbungskette, aber nur aus Herstellerprofilen (nicht fdm_…) */
const kosten = (j, tiefe = 0) => {
  if (!j || tiefe > 12 || String(j.name ?? '').startsWith('fdm_')) return undefined;
  if (j.filament_cost !== undefined) {
    const x = Number(Array.isArray(j.filament_cost) ? j.filament_cost[0] : j.filament_cost);
    return Number.isFinite(x) && x > 0 ? x : undefined;
  }
  return kosten(presets[j.inherits], tiefe + 1);
};
const uvp = {};
const out = {};
for (const [base, name] of Object.entries(bester).sort(([a], [b]) => a.localeCompare(b))) {
  const j = presets[name];
  const p = {
    duese: zahl(j, 'nozzle_temperature'),
    dueseErste: zahl(j, 'nozzle_temperature_initial_layer'),
    bettTexturiert: zahl(j, 'textured_plate_temp'),
    bettGlatt: zahl(j, 'hot_plate_temp'),
    bettCool: zahl(j, 'cool_plate_temp'),
    fluss: zahl(j, 'filament_flow_ratio'),
    pa: zahl(j, 'pressure_advance'),
    volumen: zahl(j, 'filament_max_volumetric_speed'),
    luefterMin: zahl(j, 'fan_min_speed'),
    luefterMax: zahl(j, 'fan_max_speed'),
    trocknenC: zahl(j, 'filament_dev_ams_drying_temperature'),
    trocknenH: zahl(j, 'filament_dev_ams_drying_time'),
  };
  const ohneLeer = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
  if (Object.keys(ohneLeer).length) out[base] = ohneLeer;
  const preis = kosten(j);
  if (preis && !/^Generic /.test(base)) uvp[base] = preis; // allgemeine Profile haben keinen Hersteller
}

const stand = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(root, 'src/lib/filament-parameter.json'), JSON.stringify({ stand, profile: out, uvpStand: stand, uvp }));
console.log(`${Object.keys(out).length} Profile mit Druckparametern, ${Object.keys(uvp).length} mit Herstellerpreis, Stand ${stand}`);
