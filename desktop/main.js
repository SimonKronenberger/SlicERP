// SlicERP für Windows: zeigt die Web-Version der App (Ordner app/) und verbindet sie
// mit OneDrive (Datendatei), Bambu Studio und OrcaSlicer (Start, Export- und Druck-Erkennung, Spulen-Bibliothek) und dem PDF-Ordner.
const { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, net, protocol, session, shell } = require('electron');
const { execFile, spawn } = require('node:child_process');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const APP_DIR = path.join(__dirname, 'app');
const MAC = process.platform === 'darwin';
const ONEDRIVE = process.env.OneDrive || (MAC ? path.join(os.homedir(), 'Library', 'CloudStorage', 'OneDrive-Personal') : path.join(os.homedir(), 'OneDrive'));
const KALK_DIR = path.join(ONEDRIVE, '3D-Druck', 'Kalkulation');
// Fassung: "eigen" (Daten im OneDrive-Ordner der Kalkulation) oder "weitergabe" (öffentlich, alles im Ordner Dokumente/SlicERP)
const EDITION = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'edition.json'), 'utf8')).edition;
  } catch {
    return 'eigen';
  }
})();
const WEITERGABE = EDITION === 'weitergabe';
const TEST = Boolean(process.env.DRUCKKALK_DATA);
// Name bis Version 1.3.3 (nur zusammengesetzt, damit er nirgends mehr als Text auftaucht)
const ALT = ['3D', 'ERP'].join('-');
// Umbenennung in SlicERP (1.4.0): alten Ordner einmalig umbenennen; klappt das nicht, bleibt es beim alten.
// Direkt nach dem Update kann das eben beendete alte Programm (oder ein Virenscanner) noch Dateien sperren,
// deshalb mehrere Versuche. Was passiert ist, landet später im Fehlerprotokoll.
const umzugLog = [];
const warte = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function umziehen(alt, neu) {
  try {
    if (!fs.existsSync(alt)) return neu;
    if (fs.existsSync(neu)) {
      // Electron legt den Programmordner beim Start teils schon an (nur Crashpad) – dann gewinnt der alte Ordner
      const inhalt = fs.readdirSync(neu);
      if (inhalt.some((n) => n !== 'Crashpad')) {
        umzugLog.push(`Umzug übersprungen, ${neu} ist schon belegt (${inhalt.slice(0, 5).join(', ')})`);
        return neu;
      }
      fs.rmSync(neu, { recursive: true, force: true });
    }
    for (let versuch = 1; ; versuch++) {
      try {
        fs.renameSync(alt, neu);
        umzugLog.push(`Umzug ${alt} → ${neu} (Versuch ${versuch})`);
        return neu;
      } catch (e) {
        if (versuch >= 20) throw e;
        warte(500);
      }
    }
  } catch (e) {
    umzugLog.push(`Umzug ${alt} → ${neu} fehlgeschlagen: ${e?.message || e}`);
    return fs.existsSync(alt) ? alt : neu;
  }
}
const DOKUMENTE = app.getPath('documents');
const TEST_HOME = process.env.DRUCKKALK_DATA; // nur zum Testen
// Testlauf: eigener Programmordner, damit er neben dem installierten SlicERP laufen kann
if (TEST) app.setPath('userData', process.env.DRUCKKALK_PROFIL || path.join(TEST_HOME, 'programm')); // zweites Programm im Test: eigenes Profil
// Öffentliche Fassung: eigener Programmordner, damit sie neben der eigenen Fassung laufen kann (eigene Einzelinstanz-Sperre)
else if (WEITERGABE) app.setPath('userData', umziehen(path.join(app.getPath('appData'), `${ALT} Public`), path.join(app.getPath('appData'), 'SlicERP Public')));
else app.setPath('userData', umziehen(path.join(app.getPath('appData'), ALT), path.join(app.getPath('appData'), 'SlicERP')));

// Speicherort (ab 1.4.1): je PC wählbar, z. B. ein OneDrive- oder Dropbox-Ordner, damit mehrere PCs dieselben Daten nutzen.
// Steht in userData/speicherort.json; fehlt die Datei, gilt der Standardort der Fassung.
const SPEICHERORT_FILE = path.join(app.getPath('userData'), 'speicherort.json');
const gewaehlterOrt = (() => {
  try {
    const o = JSON.parse(fs.readFileSync(SPEICHERORT_FILE, 'utf8')).ordner;
    return typeof o === 'string' && o ? o : null;
  } catch {
    return null;
  }
})();
const WEITER_DIR = WEITERGABE && !TEST && !gewaehlterOrt ? umziehen(path.join(DOKUMENTE, ALT), path.join(DOKUMENTE, 'SlicERP')) : path.join(DOKUMENTE, 'SlicERP');
// Testlauf: alles im Testordner, nie die echten Daten
const STANDARD_ROOT = TEST ? TEST_HOME : WEITERGABE ? WEITER_DIR : fs.existsSync(KALK_DIR) ? KALK_DIR : DOKUMENTE;
const BASE_DIR = gewaehlterOrt || STANDARD_ROOT;
/** Ordneraufbau unter einem Speicherort: öffentliche Fassung Data/PDF (sprachneutral, die Sprache steht erst nach dem Laden fest), eigene SlicERP/Angebote */
const aufbau = (root) =>
  WEITERGABE
    ? { daten: path.join(root, 'Data'), pdf: path.join(root, 'PDF'), sicherung: path.join(root, 'Data', 'Backups'), vorlagen: path.join(root, 'Vorlagen') }
    : { daten: path.join(root, 'SlicERP'), pdf: path.join(root, 'Angebote'), sicherung: path.join(root, 'SlicERP', 'Sicherungen'), vorlagen: path.join(root, 'SlicERP', 'Vorlagen') };
/** Ordner am Standardort (Testlauf: flach im Testordner) */
const standardOrte = () =>
  TEST ? { daten: TEST_HOME, pdf: path.join(TEST_HOME, WEITERGABE ? 'PDF' : 'Angebote'), sicherung: path.join(TEST_HOME, 'Sicherungen'), vorlagen: path.join(TEST_HOME, 'Vorlagen') } : aufbau(STANDARD_ROOT);
const ORTE = gewaehlterOrt ? aufbau(gewaehlterOrt) : standardOrte();
const DATA_DIR = !TEST && !WEITERGABE && !gewaehlterOrt ? umziehen(path.join(BASE_DIR, ALT), ORTE.daten) : ORTE.daten;
const OLD_DIR = path.join(BASE_DIR, 'Druckkalkulator'); // Ordner vor der Umbenennung
const DATA_FILE = path.join(DATA_DIR, 'daten.json');
const BACKUP_DIR = ORTE.sicherung;
const VORLAGEN_DIR = ORTE.vorlagen;
const PDF_DIR = ORTE.pdf;
// Name des Autostart-Eintrags in der Registry (installer.nsh entfernt ihn beim Deinstallieren).
const AUTOSTART_NAME = WEITERGABE ? 'SlicERP Public' : 'SlicERP';
// Eintrag unter dem alten Namen (bis 1.3.3); wird beim Start entfernt, setBegleiter legt ihn neu an
const AUTOSTART_ALT = WEITERGABE ? `${ALT} Public` : `electron.app.${ALT}`;

let win = null;

// ---------- Sprache (kommt aus der App, für Menü, Dialoge und Farbnamen) ----------
let sprache = 'de';
const tr = (de, en) => (sprache === 'en' ? en : de);

// ---------- Slicer: Bambu Studio und OrcaSlicer ----------
const PF = process.env.ProgramFiles || 'C:\\Program Files';
const PF86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
const LOCAL = process.env.LOCALAPPDATA || '';
const ROAMING = process.env.APPDATA || '';
// Microsoft-Store-Fassungen (z. B. OrcaSlicer aus dem Store) liegen geschützt unter WindowsApps und werden über diesen Startverweis aufgerufen
const STORE = path.join(LOCAL, 'Microsoft', 'WindowsApps');
const SLICER = {
  bambu: {
    name: 'Bambu Studio',
    proc: 'bambu-studio.exe',
    exe: [path.join(PF, 'Bambu Studio', 'bambu-studio.exe'), path.join(PF86, 'Bambu Studio', 'bambu-studio.exe'), path.join(LOCAL, 'Programs', 'Bambu Studio', 'bambu-studio.exe'), path.join(STORE, 'bambu-studio.exe')],
    conf: path.join(ROAMING, 'BambuStudio', 'BambuStudio.conf'),
    temp: 'bamboo_model',
  },
  orca: {
    name: 'OrcaSlicer',
    proc: 'orca-slicer.exe',
    exe: [path.join(PF, 'OrcaSlicer', 'orca-slicer.exe'), path.join(PF86, 'OrcaSlicer', 'orca-slicer.exe'), path.join(LOCAL, 'Programs', 'OrcaSlicer', 'orca-slicer.exe'), path.join(PF, 'Orca Slicer', 'orca-slicer.exe'), path.join(STORE, 'orca-slicer.exe')],
    conf: path.join(ROAMING, 'OrcaSlicer', 'OrcaSlicer.conf'),
    temp: 'orcaslicer_model',
  },
};
// Store-Startverweise meldet fs.existsSync als "nicht da" (kein Lesezugriff), lstat findet sie trotzdem
const vorhanden = (p) => {
  try {
    fs.lstatSync(p);
    return true;
  } catch {
    return false;
  }
};
const slicerExe = (id) => SLICER[id]?.exe.find(vorhanden) ?? null;
if (MAC) {
  const support = path.join(os.homedir(), 'Library', 'Application Support');
  Object.assign(SLICER.bambu, { proc: 'BambuStudio', exe: ['/Applications/BambuStudio.app'], conf: path.join(support, 'BambuStudio', 'BambuStudio.conf') });
  Object.assign(SLICER.orca, { proc: 'OrcaSlicer', exe: ['/Applications/OrcaSlicer.app'], conf: path.join(support, 'OrcaSlicer', 'OrcaSlicer.conf') });
}
const installierteSlicer = () => Object.keys(SLICER).filter((id) => slicerExe(id));

/** Slicer auf einem anderen Laufwerk (z. B. D:\Programme): Installationsort aus der Windows-Registry nachtragen */
async function slicerAusRegistry() {
  if (MAC) return;
  const wurzeln = ['HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall', 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall', 'HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall'];
  for (const s of Object.values(SLICER)) {
    if (s.exe.some(vorhanden)) continue;
    for (const w of wurzeln) {
      const out = await new Promise((r) => execFile('reg', ['query', w, '/s', '/f', s.proc, '/d'], { windowsHide: true }, (_e, o) => r(String(o || ''))));
      const re = new RegExp(`([A-Za-z]:\\\\[^"\\r\\n]*?${s.proc.replace('.', '\\.')})`, 'gi');
      for (const m of out.matchAll(re)) if (!s.exe.includes(m[1]) && vorhanden(m[1])) s.exe.push(m[1]);
    }
  }
}

// ---------- Begleiter: wartet im Hintergrund und geht mit dem Slicer auf ----------
const HIDDEN_START = process.argv.includes('--hintergrund'); // so startet Windows das Programm bei der Anmeldung
const BEGLEITER_FILE = path.join(TEST ? DATA_DIR : app.getPath('userData'), 'begleiter.json'); // Einstellung je PC, nicht in OneDrive
// Programme, bei deren Start SlicERP aufgeht (Variable nur zum Testen)
const SLICER_PROCS = TEST && process.env.DRUCKKALK_BAMBU_PROC ? [process.env.DRUCKKALK_BAMBU_PROC] : Object.values(SLICER).map((s) => s.proc);
let begleiter = false;
let tray = null;
let quitting = false;

function showWin() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function loadBegleiter() {
  try {
    begleiter = JSON.parse(fs.readFileSync(BEGLEITER_FILE, 'utf8')).aktiv === true;
  } catch {
    begleiter = false;
  }
}

function setBegleiter(aktiv) {
  begleiter = Boolean(aktiv);
  fs.mkdirSync(path.dirname(BEGLEITER_FILE), { recursive: true });
  fs.writeFileSync(BEGLEITER_FILE, JSON.stringify({ aktiv: begleiter }));
  // Autostart mit Windows nur im installierten Programm, nie beim Testen
  if (app.isPackaged && !TEST) app.setLoginItemSettings({ openAtLogin: begleiter, args: ['--hintergrund'], name: AUTOSTART_NAME });
  updateTray();
  if (!begleiter && win && !win.isVisible()) showWin(); // ausgeschaltet: nichts bleibt unsichtbar zurück
  win?.webContents.send('begleiter-changed', begleiter);
  return begleiter;
}

function updateTray() {
  if (!begleiter) {
    tray?.destroy();
    tray = null;
    return;
  }
  if (!tray) {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 }));
    tray.on('click', showWin);
  }
  tray.setToolTip(tr('SlicERP wartet auf den Slicer', 'SlicERP is waiting for the slicer'));
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: tr('SlicERP öffnen', 'Open SlicERP'), click: showWin },
      { label: tr('Mit dem Slicer starten', 'Start with the slicer'), type: 'checkbox', checked: begleiter, click: (item) => setBegleiter(item.checked) },
      { type: 'separator' },
      { label: tr('Beenden', 'Quit'), click: () => app.quit() },
    ]),
  );
}

/** Läuft gerade ein Slicer? Eine tasklist-Abfrage für alle Programme. */
function slicerLaeuft() {
  if (MAC) {
    return new Promise((resolve) =>
      execFile('ps', ['-axo', 'comm='], { maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
        const namen = String(out || '').toLowerCase().split('\n').map((z) => path.basename(z.trim()));
        resolve(!err && SLICER_PROCS.some((p) => namen.includes(p.toLowerCase())));
      }),
    );
  }
  return new Promise((resolve) =>
    execFile('tasklist', ['/NH', '/FO', 'CSV'], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
      const liste = String(out || '').toLowerCase();
      resolve(!err && SLICER_PROCS.some((p) => liste.includes(`"${p.toLowerCase()}"`)));
    }),
  );
}

// Alle 3 s: Ist ein Slicer gerade neu gestartet worden, Fenster zeigen
function watchBambuStart() {
  let lief = null;
  const check = async () => {
    if (!begleiter) {
      lief = null;
      return;
    }
    const laeuft = await slicerLaeuft();
    if (lief === false && laeuft) showWin();
    lief = laeuft;
  };
  check();
  setInterval(check, 3000);
}

// ---------- App-Dateien über app:// ausliefern (Router-Pfade fallen auf index.html zurück) ----------
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

// Die Oberfläche darf nur eigene Skripte laden und nichts aus dem Netz nachladen (ab 1.4.2)
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'";
const APP_ORIGIN = 'app://local';

function serveApp() {
  protocol.handle('app', async (req) => {
    let rel = '/';
    try {
      rel = decodeURIComponent(new URL(req.url).pathname);
    } catch {}
    let file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(APP_DIR, 'index.html');
    const res = await net.fetch(pathToFileURL(file).toString());
    if (!/\.html?$/i.test(file)) return res;
    const headers = new Headers(res.headers);
    headers.set('Content-Security-Policy', CSP);
    return new Response(res.body, { status: res.status, headers });
  });
}

/** IPC nur von der eigenen Oberfläche annehmen (nicht von fremden Seiten oder eingebetteten Frames) */
const vonApp = (e) => {
  const url = e?.senderFrame?.url ?? '';
  return url === APP_ORIGIN || url.startsWith(`${APP_ORIGIN}/`);
};
function handle(kanal, fn) {
  ipcMain.handle(kanal, (e, ...args) => {
    if (!vonApp(e)) throw new Error('Nicht erlaubt');
    return fn(e, ...args);
  });
}
/** Nur geslicte Dateien (.gcode, .3mf) dürfen gelesen bzw. an den Slicer übergeben werden */
const istSlicerPfad = (p) => typeof p === 'string' && path.isAbsolute(p) && /\.(gcode|3mf)$/i.test(p);

// ---------- Version ----------
// Electron und der Installer kennen nur x.y.z. Für Nachbesserungen wie 1.3.1.1 steht die volle Nummer in version.json;
// sie gilt nur, solange sie zur Programmversion passt (beim nächsten x.y.z-Release wird sie ignoriert).
const VERSION = (() => {
  try {
    const voll = String(JSON.parse(fs.readFileSync(path.join(__dirname, 'version.json'), 'utf8')).voll || '');
    if (voll.startsWith(`${app.getVersion()}.`)) return voll;
  } catch {}
  return app.getVersion();
})();

// ---------- Fehlerprotokoll ----------
// %APPDATA%/SlicERP/fehler.log (öffentliche Fassung: SlicERP Public): Hänger, Abstürze und Speicherfehler, damit sich Meldungen nachvollziehen lassen
const FEHLER_LOG = path.join(TEST ? DATA_DIR : app.getPath('userData'), 'fehler.log');
function logFehler(text) {
  const zeile = `${new Date().toISOString()} v${VERSION} ${String(text).slice(0, 2000)}\n`;
  fsp
    .stat(FEHLER_LOG)
    .then((s) => (s.size > 1024 * 1024 ? fsp.rm(FEHLER_LOG, { force: true }) : null)) // höchstens 1 MB
    .catch(() => null)
    .then(() => fsp.appendFile(FEHLER_LOG, zeile))
    .catch(() => {});
}
for (const m of umzugLog) logFehler(m);
process.on('uncaughtException', (e) => logFehler(`Hauptprozess: ${e?.stack || e}`));
process.on('unhandledRejection', (e) => logFehler(`Hauptprozess (Promise): ${e?.stack || e}`));

// ---------- Datendatei ----------
// lastWritten = der Stand, den das Programm zuletzt gelesen oder geschrieben hat. Weicht die Datei beim Speichern davon ab,
// hat sie jemand anders geändert (zweiter PC über OneDrive): dann wird nicht überschrieben (ab 1.4.2).
let lastWritten = null;
// Konnte die Datei beim Start nicht gelesen werden (gesperrt, beschädigt), wird nichts gespeichert (ab 1.4.2).
let lesefehler = null;
const PC_NAME = (process.env.COMPUTERNAME || os.hostname() || 'PC').trim();

async function readData() {
  try {
    return await fsp.readFile(DATA_FILE, 'utf8');
  } catch {
    return null;
  }
}

/** Datendatei mit Befund: ok, fehlt (erster Start) oder fehler (dann bleibt Speichern gesperrt) */
async function readDataInfo() {
  let text;
  try {
    text = await nochmal(() => fsp.readFile(DATA_FILE, 'utf8'), 10);
  } catch (e) {
    if (e?.code === 'ENOENT') {
      // Keine Datei, aber Sicherungen: Datei ist verschwunden oder noch nicht aus OneDrive geladen – nicht neu anfangen
      const sich = await sicherungenListe().catch(() => []);
      if (!sich.length) {
        lesefehler = null;
        return { status: 'fehlt' };
      }
      lesefehler = tr('Die Datendatei fehlt, es gibt aber Sicherungen. Vielleicht hat OneDrive sie noch nicht geladen.', 'The data file is missing, but there are backups. Maybe your cloud folder has not downloaded it yet.');
    } else lesefehler = tr(`Die Datendatei lässt sich nicht lesen (${e?.code || e?.message || e}).`, `The data file cannot be read (${e?.code || e?.message || e}).`);
    logFehler(`Lesen gesperrt: ${lesefehler}`);
    return { status: 'fehler', fehler: lesefehler, pfad: DATA_FILE };
  }
  try {
    const d = JSON.parse(text);
    if (!d || typeof d !== 'object' || !Array.isArray(d.orders)) throw new Error(tr('keine SlicERP-Daten', 'not SlicERP data'));
  } catch (e) {
    lesefehler = tr(`Die Datendatei ist beschädigt (${e?.message || e}).`, `The data file is damaged (${e?.message || e}).`);
    logFehler(`Lesen gesperrt: ${lesefehler}`);
    return { status: 'fehler', fehler: lesefehler, pfad: DATA_FILE };
  }
  lesefehler = null;
  lastWritten = text;
  return { status: 'ok', text };
}

// Schreibvorgänge nacheinander (nie zwei gleichzeitig auf daten.json.tmp); solange einer läuft, ignoriert watchData die Datei
let schreibKette = Promise.resolve();
let schreibend = 0;
function writeData(text) {
  schreibend++;
  const r = schreibKette.then(() => writeDataJetzt(text));
  schreibKette = r
    .catch((e) => logFehler(`Speichern fehlgeschlagen: ${e?.message || e}`))
    .finally(() => {
      schreibend--;
    });
  return r;
}

/** OneDrive oder Virenscanner sperren die Datei manchmal kurz: ein paar Mal erneut versuchen */
async function nochmal(fn, mal = 8) {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= mal || !['EPERM', 'EBUSY', 'EACCES'].includes(e?.code)) throw e;
      await new Promise((r) => setTimeout(r, 150 * i));
    }
  }
}

async function writeDataJetzt(text, ohnePruefung = false) {
  if (lesefehler && !ohnePruefung) throw new Error(`Speichern gesperrt: ${lesefehler}`);
  JSON.parse(text); // nie etwas Unlesbares schreiben
  await fsp.mkdir(DATA_DIR, { recursive: true });
  // Vor jedem Speichern nachsehen, ob inzwischen ein anderer PC bearbeitet. Dann daten.json nicht anfassen,
  // die Änderung aber auch nicht wegwerfen, sondern als zweite Fassung ablegen.
  if (!ohnePruefung && (await sperreStand())) {
    const aktuell = await readData();
    if (aktuell !== text) {
      const name = `daten-konflikt ${PC_NAME} ${zeitstempel()}.json`;
      await fsp.writeFile(path.join(DATA_DIR, name), text, 'utf8');
      logFehler(`Nur lesen (${nurLesenVon} bearbeitet): Änderung als ${name} abgelegt`);
      if (aktuell !== null) lastWritten = aktuell;
      win?.webContents.send('konflikt', name);
      win?.webContents.send('data-changed');
    }
    return;
  }
  // Wurde die Datei inzwischen von außen geändert (anderer PC), nicht überschreiben: eigenen Stand als zweite Fassung ablegen
  if (!ohnePruefung && lastWritten !== null && text !== lastWritten) {
    const aufPlatte = await readData();
    if (aufPlatte !== null && aufPlatte !== lastWritten) {
      let fremdOk = true;
      try {
        JSON.parse(aufPlatte);
      } catch {
        fremdOk = false; // halb synchronisiert: dann doch speichern, die Datei wäre sonst kaputt
      }
      if (fremdOk) {
        const name = `daten-konflikt ${PC_NAME} ${zeitstempel()}.json`;
        await fsp.writeFile(path.join(DATA_DIR, name), text, 'utf8');
        lastWritten = aufPlatte;
        logFehler(`Konflikt: Datei wurde von außen geändert, eigener Stand als ${name} abgelegt`);
        win?.webContents.send('konflikt', name);
        win?.webContents.send('data-changed');
        return;
      }
    }
  }
  // eine Sicherung pro Tag, die letzten 30 bleiben
  const today = zeitstempel().slice(0, 10);
  const backup = path.join(BACKUP_DIR, `daten ${today}.json`);
  if (fs.existsSync(DATA_FILE) && !fs.existsSync(backup)) {
    await fsp.mkdir(BACKUP_DIR, { recursive: true });
    await fsp.copyFile(DATA_FILE, backup);
    const old = (await fsp.readdir(BACKUP_DIR)).filter((f) => f.startsWith('daten ')).sort().slice(0, -30);
    await Promise.all(old.map((f) => fsp.rm(path.join(BACKUP_DIR, f), { force: true })));
  }
  lastWritten = text;
  const tmp = DATA_FILE + '.tmp';
  await nochmal(() => fsp.writeFile(tmp, text, 'utf8'));
  await nochmal(() => fsp.rename(tmp, DATA_FILE));
}

// ---------- Sicherungen zurückholen und zweite Fassungen (ab 1.4.2) ----------
const istDatenDatei = (t) => {
  try {
    const d = JSON.parse(t);
    return d && typeof d === 'object' && Array.isArray(d.orders);
  } catch {
    return false;
  }
};
// Ortszeit wie im Programm (nicht UTC), sonst trägt die Sicherung nach Mitternacht das Datum vom Vortag
function zeitstempel(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}`;
}
const nurName = (name) => (typeof name === 'string' && name && name !== '.' && name !== '..' && path.basename(name) === name ? name : null);
/** Dateiname ohne Zeichen, die Windows nicht erlaubt, und nie nur aus Punkten (sonst Ordner darüber) */
const sichererName = (name, ersatz) => {
  const n = String(name ?? '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim();
  return n && !/^\.+$/.test(n) ? n : ersatz;
};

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

/** Weitere Fassungen neben daten.json: Konfliktkopien von OneDrive (daten-PCNAME.json) und eigene (daten-konflikt …) */
async function zweiteFassungen() {
  const namen = (await fsp.readdir(DATA_DIR).catch(() => [])).filter((f) => /^daten.+\.json$/i.test(f) && f.toLowerCase() !== 'daten.json');
  const liste = await Promise.all(namen.map((n) => dateiInfo(DATA_DIR, n).catch(() => null)));
  return liste.filter(Boolean).sort((a, b) => b.geaendert.localeCompare(a.geaendert));
}

/** Datei als neue Datendatei übernehmen; der bisherige Stand landet vorher in den Sicherungen */
async function uebernehmen(quelle, vorher) {
  const text = await fsp.readFile(quelle, 'utf8');
  if (!istDatenDatei(text)) throw new Error(tr('Keine gültige SlicERP-Datei.', 'Not a valid SlicERP file.'));
  const anderer = await sperreStand();
  if (anderer) throw new Error(tr(`Nur lesen: ${anderer} bearbeitet gerade.`, `Read only: ${anderer} is editing.`));
  await fsp.mkdir(BACKUP_DIR, { recursive: true });
  if (fs.existsSync(DATA_FILE)) await fsp.copyFile(DATA_FILE, path.join(BACKUP_DIR, `${vorher} ${zeitstempel()}.json`));
  // Fehler beim Schreiben an den Aufrufer weitergeben (sonst meldet die Oberfläche Erfolg, obwohl nichts übernommen wurde)
  const r = schreibKette.then(() => writeDataJetzt(text, true));
  schreibKette = r.catch((e) => logFehler(`Übernehmen: ${e?.message || e}`));
  await r;
  lesefehler = null;
  lastWritten = text;
}

async function sicherungZurueck(name) {
  const n = nurName(name);
  if (!n) throw new Error('Ungültiger Name');
  await uebernehmen(path.join(BACKUP_DIR, n), 'vor Wiederherstellung');
  logFehler(`Sicherung zurückgeholt: ${n}`);
  return true;
}

async function fassungUebernehmen(name) {
  const n = nurName(name);
  if (!n) throw new Error('Ungültiger Name');
  await uebernehmen(path.join(DATA_DIR, n), 'vor Übernahme');
  await fassungWeg(n);
  logFehler(`Zweite Fassung übernommen: ${n}`);
  return true;
}

/** Zweite Fassung aus dem Datenordner in die Sicherungen verschieben (nicht löschen) */
async function fassungWeg(name) {
  const n = nurName(name);
  if (!n) return zweiteFassungen();
  await fsp.mkdir(BACKUP_DIR, { recursive: true });
  await nochmal(() => fsp.rename(path.join(DATA_DIR, n), path.join(BACKUP_DIR, `erledigt ${n}`)));
  return zweiteFassungen();
}

// ---------- Auf welchen PCs ist SlicERP offen, und wer darf bearbeiten? (ab 1.4.2) ----------
// Je PC eine kleine Datei im Ordner „Geöffnet“ neben den Daten, alle 30 Sekunden aufgefrischt. Bearbeiten darf nur
// ein PC: der zuerst geöffnet wurde, oder der zuletzt „Bearbeitung übernehmen“ gewählt hat. Die anderen lesen nur.
// Bei Cloud-Ordnern kommt die Datei verzögert an; für diesen Fall bleibt die Konfliktkopie beim Speichern.
const OFFEN_DIR = path.join(DATA_DIR, 'Geöffnet');
const OFFEN_FILE = path.join(OFFEN_DIR, `${PC_NAME.replace(/[<>:"/\\|?*]/g, '_')}.json`);
const SEIT = Date.now();
let vorrang = 0;
let nurLesenVon = null; // Name des PCs, der gerade bearbeitet
function offenSchreiben() {
  return fsp
    .mkdir(OFFEN_DIR, { recursive: true })
    .then(() => fsp.writeFile(OFFEN_FILE, JSON.stringify({ pc: PC_NAME, puls: new Date().toISOString(), seit: SEIT, vorrang })))
    .catch(() => {});
}
function offenMelden() {
  offenSchreiben().then(sperreStand);
  setInterval(() => offenSchreiben().then(sperreStand), 30 * 1000);
}
async function anderePcs() {
  const namen = await fsp.readdir(OFFEN_DIR).catch(() => []);
  const jetzt = Date.now();
  const liste = [];
  for (const n of namen) {
    try {
      const d = JSON.parse(await fsp.readFile(path.join(OFFEN_DIR, n), 'utf8'));
      if (d.pc && d.pc !== PC_NAME && jetzt - Date.parse(d.puls) < 5 * 60 * 1000) liste.push({ pc: d.pc, puls: d.puls, seit: d.seit || 0, vorrang: d.vorrang || 0 });
    } catch {}
  }
  return liste;
}
async function sperreStand() {
  const alle = [{ pc: PC_NAME, seit: SEIT, vorrang }, ...(await anderePcs())];
  alle.sort((a, b) => b.vorrang - a.vorrang || a.seit - b.seit || a.pc.localeCompare(b.pc));
  const neu = alle[0].pc === PC_NAME ? null : alle[0].pc;
  if (neu !== nurLesenVon) {
    nurLesenVon = neu;
    win?.webContents.send('sperre', neu);
  }
  return nurLesenVon;
}
async function bearbeitungUebernehmen() {
  const andere = await anderePcs();
  vorrang = Math.max(Date.now(), ...andere.map((a) => a.vorrang + 1));
  await offenSchreiben();
  return sperreStand();
}

// ---------- Schnittstelle für andere Programme (ab 1.4.2): nur lesen, nur dieser PC, standardmäßig aus ----------
const API_PORT = Number(process.env.DRUCKKALK_API_PORT) || 47811;
const apiDatei = () => path.join(app.getPath('userData'), 'api.json');
let apiServer = null;
function apiStand() {
  try {
    const c = JSON.parse(fs.readFileSync(apiDatei(), 'utf8'));
    return { an: Boolean(c.an), token: c.token || '', port: API_PORT };
  } catch {
    return { an: false, token: '', port: API_PORT };
  }
}
function apiAntworten(req, res) {
  const antworte = (code, inhalt) => {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(inhalt));
  };
  const { token } = apiStand();
  const crypto = require('node:crypto');
  const gegeben = Buffer.from(String(req.headers.authorization || ''));
  const erwartet = Buffer.from(`Bearer ${token}`);
  // Host prüfen, damit keine Webseite die Adresse auf diesen PC umbiegen kann
  if (![`127.0.0.1:${API_PORT}`, `localhost:${API_PORT}`].includes(req.headers.host)) return antworte(403, { fehler: 'host' });
  if (!token || gegeben.length !== erwartet.length || !crypto.timingSafeEqual(gegeben, erwartet)) return antworte(401, { fehler: 'token' });
  if (req.method !== 'GET') return antworte(405, { fehler: 'nur lesen' });
  const pfad = new URL(req.url, 'http://x').pathname;
  if (pfad === '/api/version') return antworte(200, { version: VERSION });
  const feld = { '/api/auftraege': 'orders', '/api/kunden': 'kunden', '/api/filamente': 'materials', '/api/drucker': 'printers', '/api/extras': 'extraItems' }[pfad];
  if (!feld) return antworte(404, { fehler: 'unbekannt' });
  readData()
    .then((t) => antworte(200, JSON.parse(t || '{}')[feld] ?? []))
    .catch(() => antworte(503, { fehler: 'Daten nicht lesbar' }));
}
function apiStarten() {
  apiServer?.close();
  apiServer = null;
  if (!apiStand().an) return;
  apiServer = require('node:http').createServer(apiAntworten);
  apiServer.on('error', (e) => logFehler(`Schnittstelle: ${e.message}`));
  apiServer.listen(API_PORT, '127.0.0.1');
}
function apiSetzen(an) {
  const alt = apiStand();
  const token = alt.token || require('node:crypto').randomBytes(24).toString('hex');
  fs.writeFileSync(apiDatei(), JSON.stringify({ an: Boolean(an), token }));
  apiStarten();
  return apiStand();
}

// ---------- Text-Dateien (Export, E-Rechnung) im PDF-Ordner (ab 1.4.2) ----------
async function saveText(unterordner, fileName, text, oeffnen) {
  const dir = unterordner ? path.join(PDF_DIR, nurName(unterordner) ?? 'Export') : PDF_DIR;
  await fsp.mkdir(dir, { recursive: true });
  const target = path.join(dir, sichererName(fileName, 'Export.txt'));
  // CSV für Excel: mit BOM, damit Umlaute stimmen
  await fsp.writeFile(target, (/\.csv$/i.test(target) ? '\ufeff' : '') + text, 'utf8');
  if (oeffnen && !TEST) shell.showItemInFolder(target);
  return target;
}

// Alter Ordnername "Druckkalkulator": einmalig umziehen
function moveOldData() {
  if (TEST || WEITERGABE || gewaehlterOrt || fs.existsSync(DATA_DIR) || !fs.existsSync(OLD_DIR)) return;
  try {
    fs.renameSync(OLD_DIR, DATA_DIR);
  } catch {
    fs.cpSync(OLD_DIR, DATA_DIR, { recursive: true });
  }
}

function watchData() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  let timer = null;
  fs.watch(DATA_DIR, (_e, name) => {
    if (name && /^daten.+\.json$/i.test(name) && name.toLowerCase() !== 'daten.json') win?.webContents.send('fassungen-changed');
    if (name !== 'daten.json') return;
    clearTimeout(timer);
    const pruefen = async () => {
      // eigener Schreibvorgang läuft noch: sonst würde die alte Fassung als „von außen geändert“ neu eingelesen
      if (schreibend > 0) return (timer = setTimeout(pruefen, 500));
      const text = await readData();
      if (!text || text === lastWritten) return;
      try {
        JSON.parse(text);
      } catch {
        return; // halb geschriebene oder kaputte Datei nicht übernehmen
      }
      lastWritten = text;
      win?.webContents.send('data-changed');
    };
    timer = setTimeout(pruefen, 500);
  });
}

// ---------- Slicer starten und Exportordner ----------
/** Slicer starten: der gewünschte, sonst ein anderer installierter */
function startSlicer(id, args = []) {
  const reihenfolge = [id, 'bambu', 'orca'].filter((x, i, a) => x && SLICER[x] && a.indexOf(x) === i);
  for (const s of reihenfolge) {
    const exe = slicerExe(s);
    if (!exe) continue;
    if (MAC) spawn('open', ['-a', exe, ...args], { detached: true, stdio: 'ignore' }).unref();
    else spawn(exe, args, { detached: true, stdio: 'ignore', cwd: path.dirname(exe) }).unref();
    return true;
  }
  return false;
}

// Alles asynchron: ein Exportordner auf einem nicht erreichbaren Netzlaufwerk oder in einem großen Cloud-Ordner
// darf den Hauptprozess nicht blockieren, sonst meldet Windows „Keine Rückmeldung“.
async function watchFolders() {
  if (process.env.DRUCKKALK_WATCH) return [process.env.DRUCKKALK_WATCH]; // nur zum Testen
  const folders = [];
  for (const s of Object.values(SLICER)) {
    try {
      const text = await fsp.readFile(s.conf, 'utf8');
      let p = '';
      try {
        p = JSON.parse(text).app?.last_export_path ?? '';
      } catch {}
      if (!p) {
        // Datei nicht als Ganzes lesbar: nur den Eintrag herausholen (JSON-Zeichenkette, also auch ä usw.)
        const m = text.match(/"last_export_path"\s*:\s*("(?:[^"\\]|\\.)*")/);
        if (m) p = JSON.parse(m[1]);
      }
      if (p) folders.push(p.replace(/\//g, path.sep));
    } catch {}
  }
  folders.push(path.join(os.homedir(), 'Downloads'));
  const da = await Promise.all([...new Set(folders)].map(async (f) => ((await fsp.stat(f).catch(() => null))?.isDirectory() ? f : null)));
  return da.filter(Boolean);
}

// ---------- Eigene Ordner für geslicte Dateien (je PC, z. B. Firmendaten auf einer zweiten Festplatte) ----------
// Werden samt Unterordnern überwacht, per Windows-Benachrichtigung statt Abfrage, damit große Ordner nichts bremsen.
const ORDNER_FILE = path.join(TEST ? DATA_DIR : app.getPath('userData'), 'ordner.json');
let eigeneOrdner = [];
const ordnerWaechter = new Map(); // Ordner → FSWatcher
const gemeldet = new Map(); // Datei → "mtime:größe" der schon gemeldeten Fassung (gemeinsam für alle Wege)

function ladeOrdner() {
  try {
    eigeneOrdner = (JSON.parse(fs.readFileSync(ORDNER_FILE, 'utf8')).ordner || []).filter((x) => typeof x === 'string' && x);
  } catch {
    eigeneOrdner = [];
  }
}

async function speichereOrdner() {
  await fsp.mkdir(path.dirname(ORDNER_FILE), { recursive: true });
  await fsp.writeFile(ORDNER_FILE, JSON.stringify({ ordner: eigeneOrdner }, null, 2));
}

const istSliceDatei = (name) => /\.gcode(\.3mf)?$/i.test(name);

/** Datei melden, sobald sie fertig geschrieben ist (Größe zweimal gleich) und diese Fassung noch nicht gemeldet wurde */
const pruefend = new Set();
async function meldeWennFertig(file) {
  if (pruefend.has(file)) return;
  pruefend.add(file);
  try {
    let vorher = '';
    for (let i = 0; i < 120; i++) {
      await sleep(1000);
      const st = await fsp.stat(file).catch(() => null);
      if (!st?.isFile()) return;
      const sig = `${st.mtimeMs}:${st.size}`;
      if (st.size > 0 && sig === vorher) {
        if (gemeldet.get(file) === sig) return;
        gemeldet.set(file, sig);
        if (/\.3mf$/i.test(file) || (await istSlicerGcode(file))) melde(file);
        return;
      }
      vorher = sig;
    }
  } finally {
    pruefend.delete(file);
  }
}

let neuVersuch = null;
/** Einmal später neu verbinden (nicht pro Ordner und Versuch ein eigener Timer) */
function spaeterNeuStarten() {
  if (neuVersuch) return;
  neuVersuch = setTimeout(() => {
    neuVersuch = null;
    waechterStarten();
  }, 30000);
}

function waechterStarten() {
  for (const [dir, w] of ordnerWaechter) {
    if (!eigeneOrdner.includes(dir)) {
      w.close();
      ordnerWaechter.delete(dir);
    }
  }
  for (const dir of eigeneOrdner) {
    if (ordnerWaechter.has(dir)) continue;
    try {
      const w = fs.watch(dir, { recursive: true }, (_e, rel) => {
        if (rel && istSliceDatei(rel)) meldeWennFertig(path.join(dir, rel));
      });
      w.on('error', () => {
        // Laufwerk weg (USB-Platte abgezogen, Netzwerk): später neu versuchen
        w.close();
        ordnerWaechter.delete(dir);
        spaeterNeuStarten();
      });
      ordnerWaechter.set(dir, w);
    } catch {
      spaeterNeuStarten(); // Ordner gerade nicht erreichbar
    }
  }
}

/** Für die Einstellungen: eigene Ordner (mit Erreichbarkeit) und die automatisch gefundenen */
async function ordnerStand() {
  const eigene = await Promise.all(eigeneOrdner.map(async (p) => ({ pfad: p, da: Boolean((await fsp.stat(p).catch(() => null))?.isDirectory()) })));
  return { eigene, automatisch: await watchFolders() };
}

/** Reine G-Code-Datei mit Slicer-Angaben (OrcaSlicer, PrusaSlicer, Bambu Studio)? Liest nur Anfang und Ende. */
async function istSlicerGcode(file) {
  let fh;
  try {
    fh = await fsp.open(file, 'r');
    const { size } = await fh.stat();
    const teil = async (pos, len) => {
      const buf = Buffer.alloc(len);
      await fh.read(buf, 0, len, pos);
      return buf.toString('utf8');
    };
    const text = (await teil(0, Math.min(size, 64 * 1024))) + (await teil(Math.max(0, size - 256 * 1024), Math.min(size, 256 * 1024)));
    return /filament (used|weight) \[g\]/i.test(text) && /(estimated printing time|total estimated time)/i.test(text);
  } catch {
    return false;
  } finally {
    await fh?.close();
  }
}

// Fragt alle 2 s die Ordner ab (wie Bambu-Import/import.ps1). Gemeldet wird erst, wenn die Datei fertig geschrieben ist.
function watchSlicer() {
  const seen = gemeldet; // gemeinsam mit den eigenen Ordnern, damit nichts doppelt gemeldet wird
  const pending = new Map();
  const bekannt = new Set(); // schon einmal abgefragte Ordner
  let ordner = [];
  let ordnerStand = 0;
  let laeuft = false;
  const scan = async (report) => {
    if (laeuft) return; // langsamer Ordner: Abfragen nicht stapeln
    laeuft = true;
    try {
      if (Date.now() - ordnerStand > 30000) {
        ordner = await watchFolders(); // Ordnerliste nur alle 30 s neu bestimmen
        ordnerStand = Date.now();
      }
      for (const dir of ordner) await scanOrdner(dir, report);
    } finally {
      laeuft = false;
    }
  };
  const scanOrdner = async (dir, report) => {
    {
      let names = [];
      try {
        names = await fsp.readdir(dir);
      } catch {
        return;
      }
      const erstesMal = !bekannt.has(dir);
      bekannt.add(dir);
      for (const n of names) {
        const klein = n.toLowerCase();
        if (!klein.endsWith('.gcode.3mf') && !klein.endsWith('.gcode')) continue;
        const file = path.join(dir, n);
        let st;
        try {
          st = await fsp.stat(file);
        } catch {
          continue;
        }
        const sig = `${st.mtimeMs}:${st.size}`;
        if (seen.get(file) === sig) continue;
        // Ordner kommt neu dazu (Slicer exportiert jetzt woanders hin): alte Dateien dort nicht alle melden,
        // nur was gerade erst geschrieben wurde – das ist der Export, der den Ordner gewechselt hat
        if (!report || (erstesMal && Date.now() - st.mtimeMs > 3 * 60 * 1000)) {
          seen.set(file, sig);
          continue;
        }
        if (pending.get(file) === sig && st.size > 0) {
          seen.set(file, sig);
          pending.delete(file);
          if (klein.endsWith('.3mf')) melde(file);
          else istSlicerGcode(file).then((ok) => ok && melde(file));
        } else pending.set(file, sig);
      }
    }
  };
  scan(false).finally(() => setInterval(() => scan(true), 2000));
}

/** Neue geslicte Datei an die App melden und das Fenster nach vorn holen (auch aus dem Hintergrund) */
function melde(file, meta) {
  win?.webContents.send('sliced-file', file, meta);
  if (win && !win.isVisible()) win.show();
  else if (win?.isMinimized()) win.restore();
  win?.flashFrame(true);
}

// ---------- „Druckplatte drucken“ erkennen ----------
// Beim Drucken packt Bambu Studio die Platte als .3mf in seinen Arbeitsordner (Temp\bamboo_model\…) und lädt sie
// zum Drucker hoch. Daneben liegt origin.txt mit der Projektdatei. Die Datei wird sofort kopiert, bevor sie verschwindet.
// OrcaSlicer macht es bei Bambu-Druckern genauso; beobachtet werden beide möglichen Arbeitsordner.
const PRINT_DIRS =
  TEST && process.env.DRUCKKALK_PRINTDIR
    ? [{ dir: process.env.DRUCKKALK_PRINTDIR, slicer: 'bambu' }] // Variable nur zum Testen
    : Object.entries(SLICER).map(([id, s]) => ({ dir: path.join(os.tmpdir(), s.temp), slicer: id }));
const PRINT_LOG = path.join(TEST ? DATA_DIR : app.getPath('userData'), 'bambu-druck.log');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function logDruck(text) {
  fsp.appendFile(PRINT_LOG, `${new Date().toISOString()} ${text}\n`).catch(() => {});
}

async function projektVon(file, root) {
  // origin.txt liegt im Sitzungsordner, 1–3 Ebenen über der Datei
  let dir = path.dirname(file);
  for (let i = 0; i < 3 && dir.startsWith(root) && dir !== root; i++) {
    try {
      return (await fsp.readFile(path.join(dir, 'origin.txt'), 'utf8')).trim();
    } catch {}
    dir = path.dirname(dir);
  }
  return '';
}

async function holeDruckauftrag(file, root, slicer) {
  // warten, bis der Slicer fertig geschrieben hat (Größe zweimal gleich)
  let last = -1;
  for (let i = 0; i < 75; i++) {
    await sleep(400);
    let size;
    try {
      size = (await fsp.stat(file)).size;
    } catch {
      logDruck(`verschwunden: ${file}`);
      return null;
    }
    if (size > 0 && size === last) break;
    last = size;
  }
  const buf = await fsp.readFile(file);
  const geslict = buf.includes('Metadata/slice_info.config') && buf.includes('.gcode');
  logDruck(`${geslict ? 'Druckauftrag' : 'übersprungen'}: ${file} (${buf.length} Bytes)`);
  if (!geslict) return null;
  const origin = await projektVon(file, root);
  const name = (origin ? path.basename(origin) : tr('Druckauftrag', 'Print job')).replace(/(\.gcode)?\.3mf$/i, '');
  const copy = path.join(app.getPath('temp'), 'SlicERP', `${name.replace(/[<>:"/\\|?*]/g, '_')}.gcode.3mf`);
  await fsp.mkdir(path.dirname(copy), { recursive: true });
  await fsp.writeFile(copy, buf);
  melde(copy, { name, origin, druck: true, slicer });
  return true;
}

function watchPrintJobs() {
  for (const p of PRINT_DIRS) watchPrintDir(p.dir, p.slicer);
}

function watchPrintDir(PRINT_DIR, slicer) {
  const seen = new Map(); // Datei → Zeitstempel der schon gemeldeten Fassung
  const busy = new Set();
  const start = () => {
    if (!fs.existsSync(PRINT_DIR)) return setTimeout(start, 10000); // Slicer noch nie gelaufen
    try {
      const watcher = fs.watch(PRINT_DIR, { recursive: true }, async (_e, rel) => {
        if (!rel || !/\.3mf$/i.test(rel)) return;
        const file = path.join(PRINT_DIR, rel);
        if (busy.has(file)) return; // Windows meldet eine Datei mehrfach, nur einmal bearbeiten
        busy.add(file);
        let st;
        try {
          st = await fsp.stat(file);
        } catch {
          busy.delete(file);
          return;
        }
        if (seen.get(file) === st.mtimeMs) return busy.delete(file);
        try {
          await holeDruckauftrag(file, PRINT_DIR, slicer);
          seen.set(file, (await fsp.stat(file).catch(() => st)).mtimeMs);
        } catch (e) {
          logDruck(`Fehler: ${file} ${e?.message ?? e}`);
        } finally {
          busy.delete(file);
        }
      });
      watcher.on('error', () => setTimeout(start, 10000)); // Ordner gelöscht: neu ansetzen
    } catch {
      setTimeout(start, 10000);
    }
  };
  start();
}

// ---------- PDF ----------
let pdfOffline = false;
/** HTML → PDF; mit Briefpapier (PDF, JPG oder PNG aus dem Ordner Vorlagen) liegt der Inhalt auf dem Briefpapier */
async function savePdf(html, fileName, vorlage, anhang) {
  await fsp.mkdir(PDF_DIR, { recursive: true });
  const safe = sichererName(fileName, 'Dokument.pdf');
  const target = path.join(PDF_DIR, safe);
  const tmpHtml = path.join(app.getPath('temp'), `druckkalkulator-${Date.now()}.html`);
  await fsp.writeFile(tmpHtml, String(html), 'utf8');
  // Eigene Sitzung ohne Netz: Dokumente laden nichts aus dem Internet nach (kein Tracking über Bild-Adressen)
  const pdfSession = session.fromPartition('slicerp-pdf');
  if (!pdfOffline) {
    pdfSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|data):/i.test(d.url) }));
    pdfOffline = true;
  }
  const pdfWin = new BrowserWindow({ show: false, webPreferences: { javascript: false, session: pdfSession, sandbox: true } });
  try {
    await pdfWin.loadFile(tmpHtml);
    let pdf = await pdfWin.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true });
    const vPfad = vorlage ? vorlagePfad(vorlage) : null;
    if (vPfad && fs.existsSync(vPfad)) pdf = await aufBriefpapier(pdf, vPfad);
    else if (vorlage) logFehler(`Briefpapier nicht gefunden: ${vorlage}`);
    // E-Rechnung (ab 1.4.2): XML einbetten und daneben ablegen
    if (anhang?.name && typeof anhang.text === 'string') {
      pdf = await mitAnhang(pdf, anhang);
      await fsp.writeFile(path.join(PDF_DIR, nurName(anhang.ablage) ?? safe.replace(/\.pdf$/i, '.xml')), anhang.text, 'utf8');
    }
    await fsp.writeFile(target, pdf);
  } finally {
    pdfWin.destroy();
    fsp.rm(tmpHtml, { force: true });
  }
  if (!TEST) shell.openPath(target);
  return target;
}

/** Datei ins PDF einbetten (z. B. factur-x.xml) */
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

/** Nur Dateinamen im Ordner Vorlagen zulassen */
const vorlagePfad = (name) => (nurName(name) && /\.(pdf|jpe?g|png)$/i.test(name) ? path.join(VORLAGEN_DIR, name) : null);

/**
 * Legt jede Seite des Dokuments auf das Briefpapier. PDF-Briefpapier: Seite 1 für die erste Seite, Seite 2 (falls vorhanden)
 * für alle weiteren. Bilder werden auf A4 gestreckt.
 */
async function aufBriefpapier(inhaltBytes, vPfad) {
  const { PDFDocument } = require('pdf-lib');
  const inhalt = await PDFDocument.load(inhaltBytes);
  const out = await PDFDocument.create();
  const bytes = await fsp.readFile(vPfad);
  const ext = path.extname(vPfad).toLowerCase();
  const [B, H] = [595.28, 841.89]; // A4 in Punkt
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

async function vorlageWaehlen(fuer) {
  const r = await dialog.showOpenDialog(win, {
    title: tr('Briefpapier wählen (PDF, JPG oder PNG, A4)', 'Choose letterhead (PDF, JPG or PNG, A4)'),
    filters: [{ name: 'PDF, JPG, PNG', extensions: ['pdf', 'jpg', 'jpeg', 'png'] }],
    properties: ['openFile'],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const quelle = r.filePaths[0];
  const ext = path.extname(quelle).toLowerCase().replace('.jpeg', '.jpg');
  const name = `${String(fuer).replace(/[^a-z]/gi, '') || 'alle'}-${Date.now()}${ext}`;
  await fsp.mkdir(VORLAGEN_DIR, { recursive: true });
  await fsp.copyFile(quelle, path.join(VORLAGEN_DIR, name));
  return { name, original: path.basename(quelle) };
}

// ---------- Speicherort wechseln ----------
/** Ordner, den der Nutzer wählt → Speicherort: liegen dort schon SlicERP-Daten, genau den; sonst Unterordner „SlicERP“ */
function ortAusAuswahl(gewaehlt) {
  if (fs.existsSync(path.join(aufbau(gewaehlt).daten, 'daten.json'))) return gewaehlt;
  const unter = path.join(gewaehlt, 'SlicERP');
  if (WEITERGABE) return path.basename(gewaehlt).toLowerCase() === 'slicerp' ? gewaehlt : unter;
  return gewaehlt; // eigene Fassung legt ohnehin SlicERP\ und Angebote\ darin an
}

function speicherortStand() {
  return { root: BASE_DIR, daten: DATA_FILE, pdf: PDF_DIR, vorlagen: VORLAGEN_DIR, standard: !gewaehlterOrt, standardRoot: STANDARD_ROOT, standardVorhanden: fs.existsSync(path.join(standardOrte().daten, 'daten.json')) };
}

async function speicherortWaehlen() {
  const r = await dialog.showOpenDialog(win, { title: tr('Speicherort für die Daten', 'Location for the data'), defaultPath: path.dirname(BASE_DIR), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  const root = ortAusAuswahl(r.filePaths[0]);
  const ziel = aufbau(root);
  return { root, daten: path.join(ziel.daten, 'daten.json'), vorhanden: fs.existsSync(path.join(ziel.daten, 'daten.json')), gleich: path.resolve(root).toLowerCase() === path.resolve(BASE_DIR).toLowerCase() };
}

/**
 * Neuen Speicherort setzen und neu starten. modus "mitnehmen": Daten, PDFs, Sicherungen und Briefpapier dorthin kopieren
 * (der alte Ordner bleibt als Kopie liegen); "verwenden": die dort liegenden Daten nutzen (z. B. zweiter PC). root null = Standardort.
 */
async function speicherortSetzen(root, modus) {
  const neuRoot = root || STANDARD_ROOT;
  const ziel = root ? aufbau(root) : standardOrte();
  const zielDatei = path.join(ziel.daten, 'daten.json');
  if (modus === 'mitnehmen') {
    if (fs.existsSync(zielDatei)) return { ok: false, fehler: tr('Am Ziel liegen schon SlicERP-Daten. Wähle „Dort vorhandene Daten verwenden“.', 'There is already SlicERP data at the destination. Choose “Use the data there”.') };
    await schreibKette.catch(() => {}); // laufendes Speichern abwarten
    try {
      const kopiere = async (von, nach) => {
        if (!fs.existsSync(von) || path.resolve(von).toLowerCase() === path.resolve(nach).toLowerCase()) return;
        await fsp.mkdir(nach, { recursive: true });
        await fsp.cp(von, nach, { recursive: true, force: false, errorOnExist: false, filter: (q) => !q.endsWith('.tmp') && !q.includes(`${path.sep}programm`) && (von === PDF_DIR || !(q === PDF_DIR || q.startsWith(PDF_DIR + path.sep))) });
      };
      await kopiere(DATA_DIR, ziel.daten);
      if (!BACKUP_DIR.startsWith(DATA_DIR)) await kopiere(BACKUP_DIR, ziel.sicherung);
      await kopiere(PDF_DIR, ziel.pdf);
      if (!VORLAGEN_DIR.startsWith(DATA_DIR)) await kopiere(VORLAGEN_DIR, ziel.vorlagen);
      if (!fs.existsSync(zielDatei)) throw new Error(tr('Kopieren fehlgeschlagen.', 'Copying failed.'));
    } catch (e) {
      logFehler(`Speicherort mitnehmen fehlgeschlagen: ${e?.message || e}`);
      return { ok: false, fehler: e?.message || String(e) };
    }
  }
  try {
    if (!root || path.resolve(neuRoot).toLowerCase() === path.resolve(STANDARD_ROOT).toLowerCase()) await fsp.rm(SPEICHERORT_FILE, { force: true });
    else {
      await fsp.mkdir(path.dirname(SPEICHERORT_FILE), { recursive: true });
      await fsp.writeFile(SPEICHERORT_FILE, JSON.stringify({ ordner: neuRoot }, null, 2));
    }
  } catch (e) {
    return { ok: false, fehler: e?.message || String(e) };
  }
  logFehler(`Speicherort gewechselt (${modus}): ${BASE_DIR} → ${neuRoot}`);
  setTimeout(() => {
    quitting = true;
    app.relaunch();
    app.exit(0);
  }, 300);
  return { ok: true };
}

// ---------- Bambu Lab im Heimnetz: was ist gerade im AMS geladen? ----------
// Verbindung je Drucker (IP, Seriennummer, Zugangscode) liegt je PC in userData/bambu.json, der Zugangscode
// mit Windows verschlüsselt (safeStorage). Abfrage über MQTT im LAN (Port 8883, Benutzer bblp), nur lesend.
const BAMBU_FILE = path.join(app.getPath('userData'), 'bambu.json');
function ladeBambu() {
  try {
    return JSON.parse(fs.readFileSync(BAMBU_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}
const { safeStorage } = require('electron');
const verschluesseln = (s) => (safeStorage.isEncryptionAvailable() ? { enc: safeStorage.encryptString(s).toString('base64') } : { klar: s });
const entschluesseln = (c) => {
  try {
    return c?.enc ? safeStorage.decryptString(Buffer.from(c.enc, 'base64')) : (c?.klar ?? '');
  } catch {
    return '';
  }
};
function bambuGet(id) {
  const v = ladeBambu()[id];
  return v ? { ip: v.ip || '', seriennummer: v.seriennummer || '', hatCode: Boolean(v.code) } : null;
}
async function bambuSet(id, v) {
  const alle = ladeBambu();
  if (!v || (!v.ip && !v.seriennummer)) delete alle[id];
  else {
    const alt = alle[id] || {};
    alle[id] = { ip: String(v.ip || '').trim(), seriennummer: String(v.seriennummer || '').trim().toUpperCase(), code: v.zugangscode ? verschluesseln(String(v.zugangscode).trim()) : alt.code };
  }
  await fsp.mkdir(path.dirname(BAMBU_FILE), { recursive: true });
  await fsp.writeFile(BAMBU_FILE, JSON.stringify(alle, null, 2));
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
  // externe Spule: vt_tray (ältere Firmware) oder vir_slot (H2D und neuer)
  const extern = [...(print?.vt_tray ? [print.vt_tray] : []), ...(Array.isArray(print?.vir_slot) ? print.vir_slot : [])];
  extern.forEach((t, i) => {
    if (!t || (!t.tray_type && slots.some((s) => s.ams >= 254))) return;
    slots.push({ ams: 254 + i, slot: 0, typ: t.tray_type || '', marke: t.tray_sub_brands || '', hex: t.tray_type ? hexAus(t.tray_color) : null, restProzent: null, leer: !t.tray_type });
  });
  return slots;
}

/** Fragt den Drucker einmal ab („pushall“) und liefert die AMS-Plätze */
function amsAbfragen(id) {
  const v = ladeBambu()[id];
  const code = entschluesseln(v?.code);
  if (!v?.ip || !v?.seriennummer || !code) return Promise.resolve({ ok: false, fehler: tr('Verbindung zum Drucker ist nicht eingerichtet.', 'Printer connection is not set up.') });
  const mqtt = require('mqtt');
  return new Promise((resolve) => {
    let fertig = false;
    const client = mqtt.connect(`mqtts://${v.ip}:8883`, {
      username: 'bblp',
      password: code,
      rejectUnauthorized: false, // der Drucker hat ein eigenes, nicht öffentlich signiertes Zertifikat
      connectTimeout: 6000,
      reconnectPeriod: 0,
      clientId: `slicerp_${Math.random().toString(16).slice(2, 10)}`,
    });
    const ende = (r) => {
      if (fertig) return;
      fertig = true;
      clearTimeout(timer);
      try {
        client.end(true);
      } catch {}
      resolve(r);
    };
    const timer = setTimeout(() => ende({ ok: false, fehler: tr('Keine Antwort vom Drucker. IP-Adresse prüfen und ob Drucker und PC im selben Netz sind.', 'No answer from the printer. Check the IP address and that printer and PC are on the same network.') }), 10000);
    client.on('connect', () => {
      client.subscribe(`device/${v.seriennummer}/report`, (err) => {
        if (err) return ende({ ok: false, fehler: err.message });
        client.publish(`device/${v.seriennummer}/request`, JSON.stringify({ pushing: { sequence_id: '0', command: 'pushall' } }));
      });
    });
    client.on('message', (_t, buf) => {
      try {
        const print = JSON.parse(String(buf)).print;
        if (!print?.ams?.ams && !print?.vt_tray && !print?.vir_slot) return; // Teilmeldung, auf die volle warten
        ende({ ok: true, slots: traysAus(print) });
      } catch {}
    });
    client.on('error', (e) => {
      const nichtErlaubt = /not authorized|bad user name or password/i.test(e?.message || '');
      const nichtDa = /ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|ETIMEDOUT|ENOTFOUND|EADDRNOTAVAIL/i.test(`${e?.code || ''} ${e?.message || ''}`);
      ende({
        ok: false,
        fehler: nichtErlaubt
          ? tr('Zugangscode oder Seriennummer falsch.', 'Access code or serial number wrong.')
          : nichtDa
            ? tr(`Drucker unter ${v.ip} nicht erreichbar. Ist er eingeschaltet, im selben Netz und stimmt die IP-Adresse? (${e?.code || e?.message})`, `Printer at ${v.ip} not reachable. Is it switched on, on the same network and is the IP address right? (${e?.code || e?.message})`)
            : e?.message || String(e),
      });
    });
  });
}

// ---------- Updates (nur öffentliche Fassung): neueste Version auf GitHub ----------
// Die eigene Fassung hat eine andere App-Kennung und Startdaten, sie wird nicht aus GitHub aktualisiert.
// DRUCKKALK_UPDATE_URL: nur zum Testen, eigene Adresse mit Release-Daten im Format der GitHub-API.
const UPDATE_URL = process.env.DRUCKKALK_UPDATE_URL || 'https://api.github.com/repos/SimonKronenberger/SlicERP/releases/latest';
// Mac: noch kein Update aus dem Programm, der Installer-Weg ist nur für Windows
const UPDATE_AKTIV = (WEITERGABE && !MAC) || Boolean(process.env.DRUCKKALK_UPDATE_URL);
const UPDATE_DIR = path.join(app.getPath('temp'), 'SlicERP-Update');
const UPDATE_DIR_ALT = path.join(app.getPath('temp'), `${ALT}-Update`); // vom Update auf 1.4.0
let updateInfo = null; // zuletzt gefundenes Update
let updateLaeuft = false;

/** "1.10.0" > "1.9.2" */
const neuer = (a, b) => {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};

/** Fürs Fenster nur das Nötige (ohne Download-Adresse) */
const updateFuersFenster = (u) => u && { version: u.version, titel: u.titel, notizen: u.notizen, seite: u.seite, groesse: u.groesse };

async function updatePruefen() {
  if (!UPDATE_AKTIV) return null;
  try {
    const res = await net.fetch(UPDATE_URL, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'SlicERP-Updater' } });
    if (!res.ok) return null;
    const r = await res.json();
    const version = String(r.tag_name || '').replace(/^v/i, '');
    if (!version || r.draft || r.prerelease || !neuer(version, VERSION)) return (updateInfo = null);
    const asset = (r.assets || []).find((a) => /\.exe$/i.test(a.name) && /setup/i.test(a.name));
    if (!asset?.browser_download_url) return null;
    // nur Downloads von GitHub zulassen (außer der Testadresse)
    const host = new URL(asset.browser_download_url).hostname;
    if (!process.env.DRUCKKALK_UPDATE_URL && host !== 'github.com') return null;
    updateInfo = {
      version,
      titel: r.name || `SlicERP ${version}`,
      notizen: String(r.body || ''),
      seite: r.html_url || 'https://github.com/SimonKronenberger/SlicERP/releases/latest',
      url: asset.browser_download_url,
      sigUrl: (r.assets || []).find((a) => a.name === `${asset.name}.sig`)?.browser_download_url ?? null,
      datei: asset.name,
      groesse: asset.size || 0,
      sha256: /^sha256:([0-9a-f]{64})$/i.exec(asset.digest || '')?.[1]?.toLowerCase() ?? null,
    };
    return updateFuersFenster(updateInfo);
  } catch {
    return null; // offline oder GitHub nicht erreichbar: kein Hinweis
  }
}

/** Installer herunterladen, prüfen, still installieren und das Programm danach neu starten */
async function updateInstallieren() {
  if (!updateInfo) return { ok: false, fehler: tr('Kein Update gefunden.', 'No update found.') };
  if (updateLaeuft) return { ok: false, fehler: tr('Update läuft schon.', 'Update already running.') };
  updateLaeuft = true;
  const melde = (anteil) => win?.webContents.send('update-fortschritt', anteil);
  try {
    await fsp.rm(UPDATE_DIR, { recursive: true, force: true });
    await fsp.mkdir(UPDATE_DIR, { recursive: true });
    const ziel = path.join(UPDATE_DIR, path.basename(updateInfo.datei).replace(/[^\w.\- ]/g, '_'));
    const res = await net.fetch(updateInfo.url, { headers: { 'User-Agent': 'SlicERP-Updater' } });
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    const gesamt = Number(res.headers.get('content-length')) || updateInfo.groesse || 0;
    const hash = require('node:crypto').createHash('sha256');
    const out = fs.createWriteStream(ziel);
    let geladen = 0;
    let zuletzt = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      hash.update(value);
      geladen += value.length;
      if (!out.write(Buffer.from(value))) await new Promise((r) => out.once('drain', r));
      if (gesamt && Date.now() - zuletzt > 150) {
        zuletzt = Date.now();
        melde(Math.min(0.99, geladen / gesamt));
      }
    }
    await new Promise((r, j) => out.end((e) => (e ? j(e) : r())));
    if (updateInfo.groesse && geladen !== updateInfo.groesse) throw new Error(tr('Download unvollständig.', 'Download incomplete.'));
    if (updateInfo.sha256 && hash.digest('hex') !== updateInfo.sha256) throw new Error(tr('Prüfsumme stimmt nicht, die Datei wurde verworfen.', 'Checksum mismatch, the file was discarded.'));
    const schluessel = updateSchluessel();
    if (schluessel) {
      const sigRes = updateInfo.sigUrl ? await net.fetch(updateInfo.sigUrl, { headers: { 'User-Agent': 'SlicERP-Updater' } }) : null;
      const sig = sigRes?.ok ? Buffer.from((await sigRes.text()).trim(), 'base64') : null;
      if (!sig || !require('node:crypto').verify(null, await fsp.readFile(ziel), schluessel, sig))
        throw new Error(tr('Die Unterschrift des Updates fehlt oder stimmt nicht, die Datei wurde verworfen.', 'The update signature is missing or wrong, the file was discarded.'));
    }
    melde(1);
    // still installieren (/S), als Update kennzeichnen (Autostart bleibt) und danach starten (--force-run)
    spawn(ziel, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => {
      quitting = true;
      app.quit();
    }, 800);
    return { ok: true };
  } catch (e) {
    updateLaeuft = false;
    await fsp.rm(UPDATE_DIR, { recursive: true, force: true }).catch(() => {}); // abgebrochene oder falsche Datei nicht liegen lassen
    return { ok: false, fehler: e?.message || String(e) };
  }
}

// Automatische Suche je PC abschaltbar (userData/updates.json). Von Hand suchen geht immer.
const updateDatei = () => path.join(app.getPath('userData'), 'updates.json');
function updateAuto() {
  try {
    return JSON.parse(fs.readFileSync(updateDatei(), 'utf8')).auto !== false;
  } catch {
    return true;
  }
}
function setUpdateAuto(auto) {
  fs.writeFileSync(updateDatei(), JSON.stringify({ auto: Boolean(auto) }));
  return updateAuto();
}

// Signierte Updates: liegt update-key.pub.pem im Programm, wird nur installiert, was mit dem passenden
// privaten Schlüssel unterschrieben ist (Datei <Installer>.sig neben dem Installer im Release).
function updateSchluessel() {
  try {
    return fs.readFileSync(path.join(__dirname, 'update-key.pub.pem'), 'utf8');
  } catch {
    return null;
  }
}

/** Beim Start und danach alle 6 Stunden prüfen; neues Update dem Fenster melden */
function watchUpdates() {
  if (!UPDATE_AKTIV) return;
  const pruefen = async () => {
    if (!updateAuto()) return;
    const u = await updatePruefen();
    if (u) win?.webContents.send('update-gefunden', u);
  };
  setTimeout(() => {
    for (const d of [UPDATE_DIR, UPDATE_DIR_ALT]) fsp.rm(d, { recursive: true, force: true }).catch(() => {}); // Installer vom letzten Update wegräumen
    pruefen();
  }, 8000);
  setInterval(pruefen, 6 * 60 * 60 * 1000);
}

// ---------- Fenster ----------
function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: 'SlicERP',
    show: !(HIDDEN_START && begleiter), // Hintergrundstart: erst mit Bambu Studio zeigen
    backgroundColor: '#0B0D11',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  win.removeMenu();
  win.on('focus', () => win.flashFrame(false));
  // Hänger und Abstürze der Oberfläche protokollieren; nach einem Absturz neu laden statt weißem Fenster
  let haengtSeit = 0;
  win.on('unresponsive', () => {
    haengtSeit = Date.now();
    logFehler(`Fenster reagiert nicht (URL ${win.webContents.getURL()})`);
  });
  win.on('responsive', () => {
    if (haengtSeit) logFehler(`Fenster reagiert wieder nach ${Math.round((Date.now() - haengtSeit) / 1000)} s`);
    haengtSeit = 0;
  });
  win.webContents.on('render-process-gone', (_e, d) => {
    logFehler(`Oberfläche beendet: ${d.reason} (Code ${d.exitCode})`);
    if (d.reason !== 'clean-exit' && !quitting) setTimeout(() => win && !win.isDestroyed() && win.reload(), 500);
  });
  win.webContents.on('console-message', (e, level, message, line, quelle) => {
    // Electron ≥ 35 liefert alles im Ereignis, ältere Versionen als Argumente
    const stufe = e?.level ?? level;
    if (stufe === 'error' || stufe === 3) logFehler(`Oberfläche: ${e?.message ?? message} (${e?.sourceId ?? quelle}:${e?.lineNumber ?? line})`);
  });
  // Begleiter aktiv: Schließen versteckt nur, beenden über das Symbol neben der Uhr
  // Vor dem echten Schließen holt sich das Programm die letzte, noch nicht gespeicherte Änderung (ab 1.4.2)
  let geflusht = false;
  win.on('close', (e) => {
    if (begleiter && !quitting) {
      e.preventDefault();
      win.hide();
      return;
    }
    if (geflusht || win.webContents.isCrashed?.()) return;
    e.preventDefault();
    geflusht = true;
    let fertig = false;
    const schliessen = () => {
      if (fertig) return;
      fertig = true;
      ipcMain.removeListener('flush-done', schliessen);
      schreibKette.finally(() => {
        if (win && !win.isDestroyed()) win.close();
        if (quitting) app.quit();
      });
    };
    ipcMain.on('flush-done', schliessen);
    setTimeout(schliessen, 2500);
    win.webContents.send('flush');
  });
  // Links (Produktseiten) im normalen Browser öffnen
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Das Fenster bleibt immer in der App; Webseiten gehen in den Browser, alles andere wird nicht geöffnet
  win.webContents.on('will-navigate', (e, url) => {
    if (url === APP_ORIGIN || url.startsWith(`${APP_ORIGIN}/`)) return;
    e.preventDefault();
    if (/^https?:/i.test(url)) shell.openExternal(url);
  });
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.key === 'F12') win.webContents.toggleDevTools();
    if (input.type === 'keyDown' && input.key === 'F5') win.webContents.reload();
  });
  win.loadURL('app://local/');
}

handle('data-path', () => DATA_FILE);
handle('version', () => VERSION);
handle('read-data', () => readData());
handle('read-data-info', () => readDataInfo());
handle('pc-name', () => PC_NAME);
handle('sicherungen-get', () => sicherungenListe());
handle('sicherung-zurueck', (_e, name) => sicherungZurueck(name));
handle('sicherung-ordner', () => {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  return shell.openPath(BACKUP_DIR);
});
handle('fassungen-get', () => zweiteFassungen());
handle('fassung-uebernehmen', (_e, name) => fassungUebernehmen(name));
handle('fassung-weg', (_e, name) => fassungWeg(name));
handle('fassung-zeigen', (_e, name) => {
  const n = nurName(name);
  if (n) shell.showItemInFolder(path.join(DATA_DIR, n));
});
handle('andere-pcs', () => anderePcs());
handle('sperre-get', () => sperreStand());
handle('sperre-uebernehmen', () => bearbeitungUebernehmen());
handle('api-get', () => apiStand());
handle('api-set', (_e, an) => apiSetzen(an));
handle('save-text', (_e, ordner, name, text, oeffnen) => saveText(ordner, name, text, oeffnen));
handle('write-data', (_e, text) => writeData(text));
handle('read-file', async (_e, p) => {
  if (!istSlicerPfad(p)) throw new Error(tr('Nur geslicte Dateien (.gcode, .3mf) können gelesen werden.', 'Only sliced files (.gcode, .3mf) can be read.'));
  return fsp.readFile(p);
});
handle('pick-sliced', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: tr('Geslicte Datei aus dem Slicer', 'Sliced file from your slicer'),
    defaultPath: (await ordnerStand()).eigene.find((o) => o.da)?.pfad ?? (await watchFolders())[0],
    filters: [{ name: 'Bambu Studio / OrcaSlicer (*.gcode.3mf, *.gcode)', extensions: ['3mf', 'gcode'] }],
    properties: ['openFile'],
  });
  return r.canceled ? null : r.filePaths[0];
});
handle('slicers', () => installierteSlicer());
handle('ordner-get', () => ordnerStand());
handle('ordner-add', async () => {
  const r = await dialog.showOpenDialog(win, { title: tr('Ordner mit geslicten Dateien', 'Folder with sliced files'), properties: ['openDirectory'] });
  const neu = r.canceled ? null : r.filePaths[0];
  if (neu && !eigeneOrdner.some((o) => o.toLowerCase() === neu.toLowerCase())) {
    eigeneOrdner = [...eigeneOrdner, neu];
    await speichereOrdner();
    waechterStarten();
  }
  return ordnerStand();
});
handle('ordner-remove', async (_e, p) => {
  eigeneOrdner = eigeneOrdner.filter((o) => o !== p);
  await speichereOrdner();
  waechterStarten();
  return ordnerStand();
});
handle('start-slicer', (_e, id) => startSlicer(id));
handle('open-in-slicer', (_e, p, id) => istSlicerPfad(p) && fs.existsSync(p) && startSlicer(id, [p]));
handle('set-sprache', (_e, s) => {
  sprache = s === 'en' ? 'en' : 'de';
  if (tray) updateTray();
});
handle('save-pdf', (_e, html, name, vorlage, anhang) => savePdf(html, name, vorlage, anhang));
handle('vorlage-waehlen', (_e, fuer) => vorlageWaehlen(fuer));
handle('vorlage-da', (_e, name) => {
  const p = vorlagePfad(name);
  return Boolean(p && fs.existsSync(p));
});
handle('vorlage-zeigen', (_e, name) => {
  const p = vorlagePfad(name);
  return p && fs.existsSync(p) ? shell.openPath(p) : null;
});
handle('speicherort-get', () => speicherortStand());
handle('speicherort-waehlen', () => speicherortWaehlen());
handle('speicherort-setzen', (_e, root, modus) => {
  if (root !== null && !(typeof root === 'string' && path.isAbsolute(root))) throw new Error('Ungültiger Ordner');
  return speicherortSetzen(root, modus === 'mitnehmen' ? 'mitnehmen' : 'verwenden');
});
handle('bambu-get', (_e, id) => bambuGet(id));
handle('bambu-set', (_e, id, v) => bambuSet(id, v));
handle('ams', (_e, id) => amsAbfragen(id));
handle('show-in-folder', (_e, p) => {
  if (typeof p === 'string' && path.isAbsolute(p)) shell.showItemInFolder(p);
});
handle('fehler-log', async () => {
  // Datei anlegen, falls noch nichts protokolliert wurde, damit der Explorer sie markieren kann
  await fsp.appendFile(FEHLER_LOG, '').catch(() => {});
  shell.showItemInFolder(FEHLER_LOG);
});
handle('begleiter-get', () => begleiter);
handle('begleiter-set', (_e, aktiv) => setBegleiter(aktiv));
handle('update-aktiv', () => UPDATE_AKTIV);
handle('update-auto-get', () => updateAuto());
handle('update-auto-set', (_e, v) => setUpdateAuto(v));
handle('update-pruefen', () => updatePruefen());
handle('update-letztes', () => updateFuersFenster(updateInfo)); // Fenster fragt beim Laden nach, falls die Meldung vorher kam
handle('update-installieren', () => updateInstallieren());

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', showWin);
  app.on('before-quit', () => {
    quitting = true;
  });
  app.on('will-quit', () => {
    try {
      fs.rmSync(OFFEN_FILE, { force: true });
    } catch {}
  });
  // Abstürze von Hilfsprozessen (Grafik, Netzwerk) mitschreiben, um den Absturz vom 06.12. einzugrenzen (ab 1.4.2)
  app.on('child-process-gone', (_e, d) => logFehler(`Hilfsprozess beendet: ${d.type} ${d.reason} (Code ${d.exitCode})${d.name ? ` ${d.name}` : ''}`));
  app.whenReady().then(() => {
    serveApp();
    moveOldData();
    watchData();
    offenMelden();
    apiStarten();
    watchSlicer();
    ladeOrdner();
    waechterStarten();
    watchPrintJobs();
    slicerAusRegistry().catch(() => {});
    loadBegleiter();
    if (app.isPackaged && !TEST) app.setLoginItemSettings({ openAtLogin: false, name: AUTOSTART_ALT }); // alter Name (bis 1.3.3)
    fsp.rm(path.join(app.getPath('temp'), ALT), { recursive: true, force: true }).catch(() => {});
    createWindow();
    if (begleiter) setBegleiter(true); // Autostart-Eintrag auffrischen (z. B. nach Update)
    watchBambuStart();
    watchUpdates();
  });
  app.on('window-all-closed', () => app.quit());
}
