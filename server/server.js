// SlicERP-Server: liefert die Web-App aus und ersetzt die Electron-Teile (Datei, PDF, Drucker) für den Browser.
// Der Browser bekommt über /desktop-web.js ein `window.desktop`, das hierher spricht (siehe desktop-web.js).
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 8100);
const ROOT = path.resolve(process.env.DATA_ROOT || '/data');
const APP_DIR = path.resolve(process.env.APP_DIR || path.join(__dirname, 'app'));
const VERSION = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'version.json'), 'utf8')).version;
  } catch {
    return '1.4.2';
  }
})();

const DATA_DIR = path.join(ROOT, 'Data');
const DATA_FILE = path.join(DATA_DIR, 'daten.json');
const BACKUP_DIR = path.join(ROOT, 'Backups');
const PDF_DIR = path.join(ROOT, 'PDF');
const VORLAGEN_DIR = path.join(ROOT, 'Vorlagen');
const EINGANG_DIR = path.join(ROOT, 'Eingang'); // vom Drucker geholte oder hochgeladene geslicte Dateien
const BAMBU_FILE = path.join(ROOT, 'bambu.json');
const LOG_FILE = path.join(ROOT, 'fehler.log');
const PRINT_LOG = path.join(ROOT, 'bambu-druck.log');
for (const d of [DATA_DIR, BACKUP_DIR, PDF_DIR, VORLAGEN_DIR, EINGANG_DIR]) fs.mkdirSync(d, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const logTo = (file, text) => fsp.appendFile(file, `${new Date().toISOString()} ${String(text).slice(0, 2000)}\n`).catch(() => {});
const logFehler = (t) => (console.error(t), logTo(LOG_FILE, `v${VERSION} ${t}`));
const logDruck = (t) => (console.log('[druck]', t), logTo(PRINT_LOG, t));
process.on('uncaughtException', (e) => logFehler(`Server: ${e?.stack || e}`));
process.on('unhandledRejection', (e) => logFehler(`Server (Promise): ${e?.stack || e}`));

// ---------- Hilfen ----------
const nurName = (n) => (typeof n === 'string' && n && n !== '.' && n !== '..' && path.basename(n) === n ? n : null);
const sichererName = (n, ersatz) => {
  const s = String(n ?? '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim();
  return s && !/^\.+$/.test(s) ? s : ersatz;
};
const zeitstempel = (d = new Date()) => {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}`;
};
const istDatenDatei = (t) => {
  try {
    const d = JSON.parse(t);
    return d && typeof d === 'object' && Array.isArray(d.orders);
  } catch {
    return false;
  }
};

// ---------- Ereignisse an die Browser (Server-Sent Events) ----------
const clients = new Map(); // clientId → res
function senden(event, data, nurAn, nichtAn) {
  let n = 0;
  for (const [id, res] of clients) {
    if ((nurAn && id !== nurAn) || (nichtAn && id === nichtAn)) continue;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data ?? null)}\n\n`);
    n++;
  }
  return n;
}
// Erkannte Drucke warten, bis ein Browser da ist (höchstens 24 Stunden)
let wartende = [];
function meldeGeslict(pfad, meta) {
  const e = { pfad, meta, zeit: Date.now() };
  if (!senden('sliced-file', { pfad, meta })) wartende.push(e);
}
setInterval(() => (wartende = wartende.filter((e) => Date.now() - e.zeit < 24 * 3600e3)), 60e3).unref();

// ---------- Datendatei ----------
let lastWritten = null;
let lesefehler = null;
let schreibKette = Promise.resolve();

async function readDataInfo() {
  let text;
  try {
    text = await fsp.readFile(DATA_FILE, 'utf8');
  } catch (e) {
    if (e?.code === 'ENOENT') {
      const sich = await sicherungenListe().catch(() => []);
      if (!sich.length) return (lesefehler = null), { status: 'fehlt' };
      lesefehler = 'Die Datendatei fehlt, es gibt aber Sicherungen.';
    } else lesefehler = `Die Datendatei lässt sich nicht lesen (${e?.code || e?.message || e}).`;
    logFehler(`Lesen gesperrt: ${lesefehler}`);
    return { status: 'fehler', fehler: lesefehler, pfad: DATA_FILE };
  }
  if (!istDatenDatei(text)) {
    lesefehler = 'Die Datendatei ist beschädigt oder keine SlicERP-Datei.';
    logFehler(`Lesen gesperrt: ${lesefehler}`);
    return { status: 'fehler', fehler: lesefehler, pfad: DATA_FILE };
  }
  lesefehler = null;
  lastWritten = text;
  return { status: 'ok', text };
}

async function schreibenJetzt(text, ohnePruefung = false) {
  if (lesefehler && !ohnePruefung) throw new Error(`Speichern gesperrt: ${lesefehler}`);
  JSON.parse(text); // nie etwas Unlesbares schreiben
  // Tagessicherung (letzte 30), vor dem ersten Schreiben des Tages
  const heute = zeitstempel().slice(0, 10);
  const backup = path.join(BACKUP_DIR, `daten ${heute}.json`);
  if (fs.existsSync(DATA_FILE) && !fs.existsSync(backup)) {
    await fsp.copyFile(DATA_FILE, backup).catch(() => {});
    const alt = (await fsp.readdir(BACKUP_DIR)).filter((f) => f.startsWith('daten ')).sort().slice(0, -30);
    await Promise.all(alt.map((f) => fsp.rm(path.join(BACKUP_DIR, f), { force: true })));
  }
  const tmp = `${DATA_FILE}.tmp`;
  await fsp.writeFile(tmp, text, 'utf8');
  await fsp.rename(tmp, DATA_FILE);
  lastWritten = text;
}
function writeData(text) {
  const r = schreibKette.then(() => schreibenJetzt(text));
  schreibKette = r.catch((e) => logFehler(`Speichern fehlgeschlagen: ${e?.message || e}`));
  return r;
}

async function dateiInfo(dir, name) {
  const p = path.join(dir, name);
  const st = await fsp.stat(p);
  let auftraege = null;
  try {
    auftraege = JSON.parse(await fsp.readFile(p, 'utf8')).orders?.length ?? null;
  } catch {}
  return { name, geaendert: st.mtime.toISOString(), groesse: st.size, auftraege };
}
async function sicherungenListe() {
  const namen = (await fsp.readdir(BACKUP_DIR).catch(() => [])).filter((f) => f.toLowerCase().endsWith('.json'));
  const liste = await Promise.all(namen.map((n) => dateiInfo(BACKUP_DIR, n).catch(() => null)));
  return liste.filter(Boolean).sort((a, b) => b.geaendert.localeCompare(a.geaendert));
}
async function sicherungZurueck(name, von) {
  const n = nurName(name);
  if (!n) throw new Error('Ungültiger Name');
  const text = await fsp.readFile(path.join(BACKUP_DIR, n), 'utf8');
  if (!istDatenDatei(text)) throw new Error('Keine gültige SlicERP-Datei.');
  if (fs.existsSync(DATA_FILE)) await fsp.copyFile(DATA_FILE, path.join(BACKUP_DIR, `vor Wiederherstellung ${zeitstempel()}.json`));
  const r = schreibKette.then(() => schreibenJetzt(text, true));
  schreibKette = r.catch(() => {});
  await r;
  lesefehler = null;
  senden('data-changed', null, null, von);
  logFehler(`Sicherung zurückgeholt: ${n}`);
  return true;
}

// ---------- PDF ----------
let browserP = null;
function chrome() {
  if (!browserP) {
    const puppeteer = require('puppeteer-core');
    browserP = puppeteer
      .launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
      .then((b) => (b.on('disconnected', () => (browserP = null)), b))
      .catch((e) => ((browserP = null), Promise.reject(e)));
  }
  return browserP;
}
const vorlagePfad = (n) => (nurName(n) && /\.(pdf|jpe?g|png)$/i.test(n) ? path.join(VORLAGEN_DIR, n) : null);

async function aufBriefpapier(inhaltBytes, vPfad) {
  const { PDFDocument } = require('pdf-lib');
  const inhalt = await PDFDocument.load(inhaltBytes);
  const out = await PDFDocument.create();
  const bytes = await fsp.readFile(vPfad);
  const ext = path.extname(vPfad).toLowerCase();
  const [B, H] = [595.28, 841.89];
  let zeichne;
  if (ext === '.pdf') {
    const tpl = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const seiten = await out.embedPdf(tpl, tpl.getPageCount() > 1 ? [0, 1] : [0]);
    zeichne = (page, i) => page.drawPage(seiten[i > 0 && seiten[1] ? 1 : 0], { x: 0, y: 0, width: B, height: H });
  } else {
    const bild = ext === '.png' ? await out.embedPng(bytes) : await out.embedJpg(bytes);
    zeichne = (page) => page.drawImage(bild, { x: 0, y: 0, width: B, height: H });
  }
  const eingebettet = await out.embedPdf(inhalt, inhalt.getPageIndices());
  eingebettet.forEach((s, i) => {
    const page = out.addPage([B, H]);
    zeichne(page, i);
    page.drawPage(s, { x: 0, y: 0, width: B, height: H });
  });
  return Buffer.from(await out.save());
}
async function mitAnhang(pdfBytes, anhang) {
  const { PDFDocument, AFRelationship } = require('pdf-lib');
  const doc = await PDFDocument.load(pdfBytes);
  await doc.attach(Buffer.from(anhang.text, 'utf8'), anhang.name, {
    mimeType: 'text/xml',
    description: anhang.beschreibung || 'Factur-X/ZUGFeRD',
    creationDate: new Date(),
    modificationDate: new Date(),
    ...(AFRelationship ? { afRelationship: AFRelationship.Alternative } : {}),
  });
  return Buffer.from(await doc.save());
}
async function savePdf(html, fileName, vorlage, anhang) {
  const safe = sichererName(fileName, 'Dokument.pdf');
  const page = await (await chrome()).newPage();
  let pdf;
  try {
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true); // nichts aus dem Netz nachladen
    page.on('request', (r) => (/^(data|about):/i.test(r.url()) ? r.continue() : r.abort()));
    await page.setContent(String(html), { waitUntil: 'load' });
    pdf = Buffer.from(await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true }));
  } finally {
    await page.close().catch(() => {});
  }
  const vPfad = vorlage ? vorlagePfad(vorlage) : null;
  if (vPfad && fs.existsSync(vPfad)) pdf = await aufBriefpapier(pdf, vPfad);
  else if (vorlage) logFehler(`Briefpapier nicht gefunden: ${vorlage}`);
  if (anhang?.name && typeof anhang.text === 'string') {
    pdf = await mitAnhang(pdf, anhang);
    await fsp.writeFile(path.join(PDF_DIR, nurName(anhang.ablage) ?? safe.replace(/\.pdf$/i, '.xml')), anhang.text, 'utf8');
  }
  await fsp.writeFile(path.join(PDF_DIR, safe), pdf);
  return `PDF/${safe}`;
}
async function saveText(unterordner, fileName, text) {
  const sub = unterordner ? nurName(unterordner) ?? 'Export' : '';
  const dir = path.join(PDF_DIR, sub);
  await fsp.mkdir(dir, { recursive: true });
  const name = sichererName(fileName, 'Export.txt');
  await fsp.writeFile(path.join(dir, name), (/\.csv$/i.test(name) ? '\ufeff' : '') + text, 'utf8');
  return `PDF/${sub ? `${sub}/` : ''}${name}`;
}

// ---------- Bambu-Drucker ----------
const ladeBambu = () => {
  try {
    return JSON.parse(fs.readFileSync(BAMBU_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
};
const bambuGet = (id) => {
  const v = ladeBambu()[id];
  return v ? { ip: v.ip || '', seriennummer: v.seriennummer || '', hatCode: Boolean(v.code) } : null;
};
async function bambuSet(id, v) {
  const alle = ladeBambu();
  if (!v || (!v.ip && !v.seriennummer)) delete alle[id];
  else {
    const alt = alle[id] || {};
    alle[id] = { ip: String(v.ip || '').trim(), seriennummer: String(v.seriennummer || '').trim().toUpperCase(), code: v.zugangscode ? String(v.zugangscode).trim() : alt.code };
  }
  await fsp.writeFile(BAMBU_FILE, JSON.stringify(alle, null, 2), { mode: 0o600 });
  druckerNeuVerbinden();
  return bambuGet(id);
}
const hexAus = (c) => (/^[0-9a-f]{6}/i.test(String(c || '')) ? `#${String(c).slice(0, 6).toUpperCase()}` : null);
function traysAus(print) {
  const slots = [];
  for (const a of print?.ams?.ams ?? []) {
    for (const t of a.tray ?? []) {
      const leer = !t.tray_type;
      slots.push({ ams: Number(a.id) || 0, slot: Number(t.id) || 0, typ: t.tray_type || '', marke: t.tray_sub_brands || '', hex: leer ? null : hexAus(t.tray_color), restProzent: typeof t.remain === 'number' && t.remain >= 0 ? t.remain : null, leer });
    }
  }
  const extern = [...(print?.vt_tray ? [print.vt_tray] : []), ...(Array.isArray(print?.vir_slot) ? print.vir_slot : [])];
  extern.forEach((t, i) => {
    if (!t || (!t.tray_type && slots.some((s) => s.ams >= 254))) return;
    slots.push({ ams: 254 + i, slot: 0, typ: t.tray_type || '', marke: t.tray_sub_brands || '', hex: t.tray_type ? hexAus(t.tray_color) : null, restProzent: null, leer: !t.tray_type });
  });
  return slots;
}

/** Dauerhafte Verbindung je Drucker: hält den letzten Stand (AMS) und erkennt neue Druckaufträge */
const dauer = new Map(); // druckerId → { client, stand, state, ip, sn, code }
const mqttOptionen = (v) => ({
  username: 'bblp',
  password: v.code,
  rejectUnauthorized: false, // eigenes, nicht öffentlich signiertes Zertifikat des Druckers
  connectTimeout: 8000,
  reconnectPeriod: 10000,
  clientId: `slicerp_${crypto.randomBytes(4).toString('hex')}`,
});
function druckerNeuVerbinden() {
  const alle = ladeBambu();
  for (const [id, d] of dauer) {
    const v = alle[id];
    if (!v || v.ip !== d.ip || v.seriennummer !== d.sn || v.code !== d.code) {
      try {
        d.client.end(true);
      } catch {}
      dauer.delete(id);
    }
  }
  for (const [id, v] of Object.entries(alle)) if (v.ip && v.seriennummer && v.code && !dauer.has(id)) druckerVerbinden(id, v);
}
function druckerVerbinden(id, v) {
  const mqtt = require('mqtt');
  const d = { ip: v.ip, sn: v.seriennummer, code: v.code, stand: {}, state: null, verbunden: false, letzter: null, client: null };
  d.client = mqtt.connect(`mqtts://${v.ip}:8883`, mqttOptionen(v));
  dauer.set(id, d);
  d.client.on('connect', () => {
    d.verbunden = true;
    logDruck(`${id}: verbunden mit ${v.ip}`);
    d.client.subscribe(`device/${v.seriennummer}/report`, (err) => {
      if (!err) d.client.publish(`device/${v.seriennummer}/request`, JSON.stringify({ pushing: { sequence_id: '0', command: 'pushall' } }));
    });
  });
  d.client.on('close', () => (d.verbunden = false));
  d.client.on('error', (e) => {
    d.fehler = e?.message || String(e);
    if (!d.fehlerGemeldet) (d.fehlerGemeldet = true), logDruck(`${id}: ${d.fehler}`);
  });
  d.client.on('message', (_t, buf) => {
    let print;
    try {
      print = JSON.parse(String(buf)).print;
    } catch {
      return;
    }
    if (!print) return;
    d.fehlerGemeldet = false;
    Object.assign(d.stand, print); // Teilmeldungen zum Gesamtstand zusammenfügen
    pruefeDruckstart(id, d, print);
  });
}

/** Neuer Druck: Zustand wechselt von Leerlauf/fertig/Fehler auf Vorbereitung/Druck */
const AKTIV = new Set(['PREPARE', 'RUNNING', 'SLICING']);
const RUHE = new Set(['IDLE', 'FINISH', 'FAILED']);
function pruefeDruckstart(id, d, print) {
  const neu = print.gcode_state;
  if (!neu) return;
  const alt = d.state;
  d.state = neu;
  if (RUHE.has(neu)) d.vorherName = String(d.stand.subtask_name || ''); // Name des letzten Auftrags merken
  if (alt === null) return; // erste Meldung nach dem Verbinden: laufenden Druck nicht noch einmal melden
  if (AKTIV.has(neu) && RUHE.has(alt)) {
    logDruck(`${id}: Druck erkannt (${alt} → ${neu})`);
    druckStarteAuftrag(id, d).catch((e) => logDruck(`${id}: Fehler ${e?.stack || e}`));
  }
}

async function druckStarteAuftrag(id, d) {
  // Projektname trifft oft erst nach dem Zustandswechsel ein
  // (der Drucker meldet anfangs oft noch den Namen des vorigen Auftrags: bis zu 12 s auf einen neuen warten)
  let name = '';
  for (let i = 0; i < 30; i++) {
    await sleep(1000);
    name = String(d.stand.subtask_name || '').trim();
    if (name && (name !== d.vorherName || i >= 12)) break;
  }
  const taskId = `${id}|${d.stand.task_id}|${d.stand.subtask_id}|${name}`;
  if (d.letzter === taskId && Date.now() - (d.letzterZeit || 0) < 60e3) return;
  d.letzter = taskId;
  d.letzterZeit = Date.now();
  logDruck(`${id}: Druckauftrag „${name}“ (task ${d.stand.task_id}, sub ${d.stand.subtask_id}, gcode ${d.stand.gcode_file})`);
  let datei = null;
  try {
    datei = await holeVomDrucker(d, name);
  } catch (e) {
    logDruck(`${id}: Datei vom Drucker nicht abrufbar: ${e?.message || e}`);
  }
  const meta = { name: name || 'Druckauftrag', origin: name, druck: true, slicer: 'bambu', druckerId: id, ...(datei ? {} : { ohneDatei: true }) };
  if (datei) meldeGeslict(`srv:Eingang/${datei}`, meta);
  else senden('druck-ohne-datei', meta) || wartende.push({ pfad: null, meta, zeit: Date.now() });
}

/** Holt die gerade gedruckte .gcode.3mf per FTPS (Port 990) von der SD-Karte des Druckers */
async function ftpClient(d) {
  const ftp = require('basic-ftp');
  const c = new ftp.Client(20000);
  await c.access({ host: d.ip, port: 990, user: 'bblp', password: d.code, secure: 'implicit', secureOptions: { rejectUnauthorized: false } });
  return c;
}
const ORDNER_SUCHE = ['/', '/cache', '/model', '/sdcard', '/sdcard/cache'];
async function holeVomDrucker(d, name) {
  const c = await ftpClient(d);
  try {
    const basis = name.replace(/(\.gcode)?\.3mf$/i, '').toLowerCase();
    let besten = null;
    for (const ordner of ORDNER_SUCHE) {
      let liste;
      try {
        liste = await c.list(ordner);
      } catch {
        continue;
      }
      for (const f of liste) {
        if (!f.isFile || !/\.3mf$/i.test(f.name)) continue;
        const n = f.name.toLowerCase();
        const passt = basis ? n.replace(/(\.gcode)?\.3mf$/, '') === basis : false;
        const teil = basis ? n.includes(basis) : false;
        const t = f.modifiedAt?.getTime?.() ?? 0;
        const wert = (passt ? 2e15 : teil ? 1e15 : 0) + t;
        if (!basis || passt || teil) if (!besten || wert > besten.wert) besten = { wert, pfad: `${ordner === '/' ? '' : ordner}/${f.name}`, name: f.name };
      }
    }
    if (!besten) throw new Error(`keine passende .3mf auf dem Drucker gefunden (gesucht: „${name}“)`);
    const lokal = `${sichererName(basis ? name.replace(/(\.gcode)?\.3mf$/i, '') : besten.name.replace(/(\.gcode)?\.3mf$/i, ''), 'Druckauftrag')}.gcode.3mf`;
    const ziel = path.join(EINGANG_DIR, lokal);
    await c.downloadTo(ziel, besten.pfad);
    const buf = await fsp.readFile(ziel);
    if (!(buf.includes('Metadata/slice_info.config') && buf.includes('.gcode'))) {
      await fsp.rm(ziel, { force: true });
      throw new Error(`${besten.pfad} ist keine geslicte Datei`);
    }
    logDruck(`Datei geholt: ${besten.pfad} (${buf.length} Bytes) → ${lokal}`);
    return lokal;
  } finally {
    c.close();
  }
}

/** AMS: aktueller Stand aus der dauernden Verbindung, sonst einmal abfragen */
async function amsAbfragen(id) {
  const v = ladeBambu()[id];
  if (!v?.ip || !v?.seriennummer || !v?.code) return { ok: false, fehler: 'Verbindung zum Drucker ist nicht eingerichtet.' };
  const d = dauer.get(id);
  if (d?.verbunden) {
    d.client.publish(`device/${v.seriennummer}/request`, JSON.stringify({ pushing: { sequence_id: '0', command: 'pushall' } }));
    for (let i = 0; i < 20; i++) {
      if (d.stand.ams?.ams || d.stand.vt_tray || d.stand.vir_slot) return { ok: true, slots: traysAus(d.stand) };
      await sleep(500);
    }
  }
  const fehler = d?.fehler || '';
  if (/not authorized|bad user name or password/i.test(fehler)) return { ok: false, fehler: 'Zugangscode oder Seriennummer falsch.' };
  return { ok: false, fehler: `Drucker unter ${v.ip} nicht erreichbar${fehler ? ` (${fehler})` : ''}. Ist er eingeschaltet und stimmt die IP-Adresse?` };
}


// ---------- Benutzer und Anmeldung ----------
// Beim ersten Start gibt es keinen Benutzer: /setup legt den ersten an. Danach ist alles nur nach Anmeldung erreichbar.
const USERS_FILE = path.join(ROOT, 'benutzer.json');
const SESSIONS_FILE = path.join(ROOT, 'sitzungen.json');
const SITZUNG_TAGE = 30;
const ladeJson = (f, std) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return std;
  }
};
const speichereJson = (f, obj) => fs.writeFileSync(f, JSON.stringify(obj, null, 2), { mode: 0o600 });
let benutzer = ladeJson(USERS_FILE, []); // [{ name, salt, hash }]
let sitzungen = ladeJson(SESSIONS_FILE, {}); // tokenHash → { name, bis }
const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 64).toString('hex');
const tokenHash = (t) => crypto.createHash('sha256').update(t).digest('hex');
function benutzerAnlegen(name, pw) {
  name = String(name || '').trim();
  if (!/^[\p{L}\p{N}._@-]{2,40}$/u.test(name)) throw new Error('Benutzername: 2–40 Zeichen (Buchstaben, Zahlen, . _ - @)');
  if (String(pw || '').length < 8) throw new Error('Das Passwort braucht mindestens 8 Zeichen.');
  if (benutzer.some((u) => u.name.toLowerCase() === name.toLowerCase())) throw new Error('Diesen Benutzer gibt es schon.');
  const salt = crypto.randomBytes(16).toString('hex');
  benutzer.push({ name, salt, hash: hashPw(pw, salt) });
  speichereJson(USERS_FILE, benutzer);
}
function anmelden(name, pw) {
  const u = benutzer.find((x) => x.name.toLowerCase() === String(name || '').trim().toLowerCase());
  // immer rechnen, damit die Antwortzeit nichts verrät
  const h = hashPw(pw, u?.salt || '0'.repeat(32));
  if (!u || !crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(u.hash, 'hex'))) return null;
  const token = crypto.randomBytes(32).toString('hex');
  const jetzt = Date.now();
  for (const [k, v] of Object.entries(sitzungen)) if (v.bis < jetzt) delete sitzungen[k];
  sitzungen[tokenHash(token)] = { name: u.name, bis: jetzt + SITZUNG_TAGE * 864e5 };
  speichereJson(SESSIONS_FILE, sitzungen);
  return token;
}
const cookieVon = (req) => /(?:^|;\s*)slicerp_sitzung=([0-9a-f]{64})/.exec(req.headers.cookie || '')?.[1] || null;
const sitzungVon = (req) => {
  const t = cookieVon(req);
  const s = t && sitzungen[tokenHash(t)];
  return s && s.bis > Date.now() ? s : null;
};
const cookieSetzen = (req, token, tage) =>
  `slicerp_sitzung=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.round(tage * 86400)}${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`;
// Bremse gegen Raten: je Adresse höchstens 10 Fehlversuche in 10 Minuten
const fehlversuche = new Map();
const gesperrt = (ip) => (fehlversuche.get(ip) || []).filter((t) => Date.now() - t < 600e3).length >= 10;
const fehlversuch = (ip) => fehlversuche.set(ip, [...(fehlversuche.get(ip) || []).filter((t) => Date.now() - t < 600e3), Date.now()]);

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function seite(req, modus, fehler = '') {
  const de = !/^en/i.test(req.headers['accept-language'] || 'de');
  const T = de
    ? { setup: 'Willkommen bei SlicERP', setupSub: 'Lege den ersten Benutzer an. Er meldet sich danach im Browser an.', login: 'SlicERP', loginSub: 'Bitte anmelden.', user: 'Benutzername', pw: 'Passwort', pw2: 'Passwort wiederholen', go: 'Anmelden', create: 'Benutzer anlegen', hint: 'Mindestens 8 Zeichen.' }
    : { setup: 'Welcome to SlicERP', setupSub: 'Create the first user. They sign in with it in the browser.', login: 'SlicERP', loginSub: 'Please sign in.', user: 'Username', pw: 'Password', pw2: 'Repeat password', go: 'Sign in', create: 'Create user', hint: 'At least 8 characters.' };
  const setup = modus === 'setup';
  return `<!doctype html><html lang="${de ? 'de' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SlicERP</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0B0D11;color:#E6E9EF;font:16px/1.45 system-ui,sans-serif}
form{width:min(360px,92vw);display:grid;gap:12px}h1{margin:0;font-size:22px}p{margin:0;color:#98A1B3}label{display:grid;gap:4px;font-size:14px;color:#98A1B3}
input{padding:10px 12px;border-radius:8px;border:1px solid #2A3040;background:#141821;color:inherit;font:inherit}input:focus{outline:2px solid #4C8DFF;border-color:transparent}
button{padding:11px;border:0;border-radius:8px;background:#4C8DFF;color:#08101F;font:inherit;font-weight:600;cursor:pointer}.f{color:#FF8A80;font-size:14px}small{color:#6E778A}</style></head>
<body><form method="post" action="${setup ? '/setup' : '/login'}"><h1>${setup ? T.setup : T.login}</h1><p>${setup ? T.setupSub : T.loginSub}</p>${fehler ? `<div class="f" role="alert">${esc(fehler)}</div>` : ''}
<label>${T.user}<input name="name" autocomplete="username" required autofocus></label>
<label>${T.pw}<input name="pw" type="password" autocomplete="${setup ? 'new-password' : 'current-password'}" required minlength="${setup ? 8 : 1}"></label>
${setup ? `<label>${T.pw2}<input name="pw2" type="password" autocomplete="new-password" required minlength="8"></label><small>${T.hint}</small>` : ''}
<button>${setup ? T.create : T.go}</button></form></body></html>`;
}
const formDaten = async (req) => Object.fromEntries(new URLSearchParams((await lesen(req, 64 * 1024)).toString('utf8')));
const weiter = (res, ziel, cookie) => (res.writeHead(303, { Location: ziel, ...(cookie ? { 'Set-Cookie': cookie } : {}), 'Cache-Control': 'no-store' }), res.end());
const html = (res, body, code = 200) => (res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }), res.end(body));
/** true, wenn die Anfrage hier schon beantwortet wurde (Anmeldeseiten) oder abgewiesen ist */
async function zugang(req, res, url) {
  const ip = req.socket.remoteAddress || '';
  if (!benutzer.length) {
    if (url.pathname === '/setup' && req.method === 'POST') {
      const f = await formDaten(req);
      try {
        if (f.pw !== f.pw2) throw new Error('Die Passwörter sind nicht gleich.');
        if (benutzer.length) throw new Error('Es gibt schon einen Benutzer.');
        benutzerAnlegen(f.name, f.pw);
      } catch (e) {
        return html(res, seite(req, 'setup', e.message), 400), true;
      }
      return weiter(res, '/', cookieSetzen(req, anmelden(f.name, f.pw), SITZUNG_TAGE)), true;
    }
    if (url.pathname === '/setup') return html(res, seite(req, 'setup')), true;
    if (url.pathname.startsWith('/api/')) return json(res, { fehler: 'Erst den ersten Benutzer anlegen (/setup)' }, 401), true;
    return weiter(res, '/setup'), true;
  }
  if (url.pathname === '/logout') {
    const t = cookieVon(req);
    if (t) (delete sitzungen[tokenHash(t)], speichereJson(SESSIONS_FILE, sitzungen));
    return weiter(res, '/login', 'slicerp_sitzung=; Path=/; HttpOnly; Max-Age=0'), true;
  }
  if (sitzungVon(req)) return url.pathname === '/login' || url.pathname === '/setup' ? (weiter(res, '/'), true) : false;
  if (url.pathname === '/login' && req.method === 'POST') {
    if (gesperrt(ip)) return html(res, seite(req, 'login', 'Zu viele Versuche. Bitte in ein paar Minuten noch einmal.'), 429), true;
    const f = await formDaten(req);
    const token = anmelden(f.name, f.pw);
    if (!token) return fehlversuch(ip), html(res, seite(req, 'login', 'Benutzername oder Passwort falsch.'), 401), true;
    return weiter(res, '/', cookieSetzen(req, token, SITZUNG_TAGE)), true;
  }
  if (url.pathname === '/login') return html(res, seite(req, 'login')), true;
  if (url.pathname.startsWith('/api/')) return json(res, { fehler: 'Nicht angemeldet' }, 401), true;
  return weiter(res, '/login'), true;
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.csv': 'text/csv; charset=utf-8', '.xml': 'application/xml', '.map': 'application/json' };
const lesen = (req, max = 200 * 1024 * 1024) =>
  new Promise((ok, fail) => {
    const teile = [];
    let n = 0;
    req.on('data', (c) => ((n += c.length) > max ? (fail(new Error('zu groß')), req.destroy()) : teile.push(c)));
    req.on('end', () => ok(Buffer.concat(teile)));
    req.on('error', fail);
  });
const json = (res, obj, code = 200) => {
  const b = Buffer.from(JSON.stringify(obj ?? null));
  res.writeHead(code, { 'Content-Type': 'application/json', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
  res.end(b);
};
const dateiSenden = (res, file, download) => {
  const st = fs.statSync(file);
  const h = { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size };
  if (download) h['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(file))}`;
  res.writeHead(200, h);
  fs.createReadStream(file).pipe(res);
};
/** Dateien nur aus den freigegebenen Ordnern: "srv:Eingang/x.gcode.3mf" bzw. "PDF/…" */
function aufloesen(p) {
  const rel = String(p || '').replace(/^srv:/, '');
  const [wurzel, ...rest] = rel.split('/');
  const basis = { PDF: PDF_DIR, Eingang: EINGANG_DIR, Vorlagen: VORLAGEN_DIR }[wurzel];
  if (!basis || !rest.length) return null;
  const file = path.resolve(basis, ...rest);
  return file.startsWith(basis + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

const INDEX_PATCH = '<script src="/desktop-web.js"></script>';
const api = {
  async 'GET /info'() {
    return { version: VERSION, dataPath: `Server · ${DATA_FILE}` };
  },
  async 'GET /read-data-info'() {
    return readDataInfo();
  },
  async 'POST /write-data'(req) {
    const text = (await lesen(req)).toString('utf8');
    await writeData(text);
    senden('data-changed', null, null, req.headers['x-client']);
    return true;
  },
  async 'GET /sicherungen'() {
    return sicherungenListe();
  },
  async 'POST /sicherung-zurueck'(req) {
    return sicherungZurueck(JSON.parse(await lesen(req)).name, req.headers['x-client']);
  },
  async 'POST /save-pdf'(req) {
    const { html, name, vorlage, anhang } = JSON.parse(await lesen(req));
    return savePdf(html, name, vorlage, anhang);
  },
  async 'POST /save-text'(req) {
    const { ordner, name, text } = JSON.parse(await lesen(req));
    return saveText(ordner, name, text);
  },
  async 'POST /upload'(req, res, url) {
    const name = sichererName(url.searchParams.get('name'), 'Upload.gcode.3mf');
    if (!/\.(gcode|3mf)$/i.test(name)) throw new Error('Nur geslicte Dateien (.gcode, .3mf)');
    await fsp.writeFile(path.join(EINGANG_DIR, name), await lesen(req));
    return `srv:Eingang/${name}`;
  },
  async 'POST /vorlage'(req, res, url) {
    const orig = sichererName(url.searchParams.get('name'), 'briefpapier.pdf');
    const ext = path.extname(orig).toLowerCase().replace('.jpeg', '.jpg');
    if (!['.pdf', '.jpg', '.png'].includes(ext)) throw new Error('Nur PDF, JPG oder PNG');
    const name = `${String(url.searchParams.get('fuer') || '').replace(/[^a-z]/gi, '') || 'alle'}-${Date.now()}${ext}`;
    await fsp.writeFile(path.join(VORLAGEN_DIR, name), await lesen(req));
    return { name, original: orig };
  },
  async 'GET /vorlage-da'(req, res, url) {
    const p = vorlagePfad(url.searchParams.get('name'));
    return Boolean(p && fs.existsSync(p));
  },
  async 'GET /bambu'(req, res, url) {
    return bambuGet(url.searchParams.get('id'));
  },
  async 'POST /bambu'(req) {
    const { id, v } = JSON.parse(await lesen(req));
    return bambuSet(id, v);
  },
  async 'GET /ams'(req, res, url) {
    return amsAbfragen(url.searchParams.get('id'));
  },
  async 'GET /drucker-status'() {
    return [...dauer].map(([id, d]) => ({ id, ip: d.ip, verbunden: d.verbunden, zustand: d.state, fehler: d.fehler || null, projekt: d.stand.subtask_name || null }));
  },
  async 'GET /fehler-log'() {
    return fs.existsSync(LOG_FILE) ? fs.readFileSync(LOG_FILE, 'utf8').slice(-20000) : '';
  },
  async 'GET /druck-log'() {
    return fs.existsSync(PRINT_LOG) ? fs.readFileSync(PRINT_LOG, 'utf8').slice(-20000) : '';
  },
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (await zugang(req, res, url)) return;
    if (url.pathname === '/api/events') {
      const id = url.searchParams.get('client') || crypto.randomUUID();
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 3000\n\n');
      clients.set(id, res);
      const beat = setInterval(() => res.write(': \n\n'), 20e3);
      req.on('close', () => (clearInterval(beat), clients.get(id) === res && clients.delete(id)));
      // Drucke, die kamen, als kein Browser offen war
      const rest = wartende;
      wartende = [];
      for (const e of rest) e.pfad ? res.write(`event: sliced-file\ndata: ${JSON.stringify({ pfad: e.pfad, meta: e.meta })}\n\n`) : res.write(`event: druck-ohne-datei\ndata: ${JSON.stringify(e.meta)}\n\n`);
      return;
    }
    if (url.pathname === '/api/file') {
      const f = aufloesen(url.searchParams.get('p'));
      return f ? dateiSenden(res, f, url.searchParams.has('download')) : (res.writeHead(404), res.end('nicht gefunden'));
    }
    if (url.pathname.startsWith('/api/')) {
      const fn = api[`${req.method} ${url.pathname.slice(4)}`];
      if (!fn) return res.writeHead(404), res.end('unbekannt');
      try {
        return json(res, await fn(req, res, url));
      } catch (e) {
        logFehler(`${req.method} ${url.pathname}: ${e?.stack || e}`);
        return json(res, { fehler: String(e?.message || e) }, 500);
      }
    }
    if (url.pathname === '/desktop-web.js') return dateiSenden(res, path.join(__dirname, 'desktop-web.js'));
    // statische Web-App
    let rel = '/';
    try {
      rel = decodeURIComponent(url.pathname);
    } catch {}
    let file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(APP_DIR, 'index.html');
    if (/\.html?$/i.test(file)) {
      const html = fs.readFileSync(file, 'utf8').replace(/<head[^>]*>/i, (m) => `${m}${INDEX_PATCH}`);
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
      return res.end(html);
    }
    dateiSenden(res, file);
  } catch (e) {
    logFehler(`HTTP: ${e?.stack || e}`);
    if (!res.headersSent) res.writeHead(500);
    res.end('Fehler');
  }
});
server.requestTimeout = 0;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`SlicERP-Server v${VERSION} läuft auf Port ${PORT}, Daten in ${ROOT}`);
  druckerNeuVerbinden();
});
