// Stellt der App `window.desktop` bereit (siehe src/lib/desktop.ts)
const { contextBridge, ipcRenderer } = require('electron');

const on = (channel, cb) => {
  const fn = (_e, ...args) => cb(...args);
  ipcRenderer.on(channel, fn);
  return () => ipcRenderer.removeListener(channel, fn);
};

contextBridge.exposeInMainWorld('desktop', {
  dataPath: () => ipcRenderer.invoke('data-path'),
  version: () => ipcRenderer.invoke('version'),
  readData: () => ipcRenderer.invoke('read-data'),
  readDataInfo: () => ipcRenderer.invoke('read-data-info'),
  pcName: () => ipcRenderer.invoke('pc-name'),
  onFlush: (cb) => {
    const fn = async () => {
      try {
        await cb();
      } finally {
        ipcRenderer.send('flush-done');
      }
    };
    ipcRenderer.on('flush', fn);
    return () => ipcRenderer.removeListener('flush', fn);
  },
  onKonflikt: (cb) => on('konflikt', cb),
  sicherungen: () => ipcRenderer.invoke('sicherungen-get'),
  sicherungZurueck: (name) => ipcRenderer.invoke('sicherung-zurueck', name),
  sicherungOrdner: () => ipcRenderer.invoke('sicherung-ordner'),
  fassungen: () => ipcRenderer.invoke('fassungen-get'),
  fassungUebernehmen: (name) => ipcRenderer.invoke('fassung-uebernehmen', name),
  fassungWeg: (name) => ipcRenderer.invoke('fassung-weg', name),
  fassungZeigen: (name) => ipcRenderer.invoke('fassung-zeigen', name),
  onFassungen: (cb) => on('fassungen-changed', cb),
  anderePcs: () => ipcRenderer.invoke('andere-pcs'),
  sperre: () => ipcRenderer.invoke('sperre-get'),
  sperreUebernehmen: () => ipcRenderer.invoke('sperre-uebernehmen'),
  onSperre: (cb) => on('sperre', cb),
  api: () => ipcRenderer.invoke('api-get'),
  setApi: (an) => ipcRenderer.invoke('api-set', an),
  saveText: (ordner, name, text, oeffnen) => ipcRenderer.invoke('save-text', ordner, name, text, oeffnen),
  writeData: (json) => ipcRenderer.invoke('write-data', json),
  onDataChanged: (cb) => on('data-changed', cb),
  onSlicedFile: (cb) => on('sliced-file', cb),
  readFile: async (p) => new Uint8Array(await ipcRenderer.invoke('read-file', p)),
  pickSlicedFile: () => ipcRenderer.invoke('pick-sliced'),
  slicers: () => ipcRenderer.invoke('slicers'),
  ordner: () => ipcRenderer.invoke('ordner-get'),
  ordnerHinzu: () => ipcRenderer.invoke('ordner-add'),
  ordnerWeg: (p) => ipcRenderer.invoke('ordner-remove', p),
  startSlicer: (id) => ipcRenderer.invoke('start-slicer', id),
  openInSlicer: (p, id) => ipcRenderer.invoke('open-in-slicer', p, id),
  setSprache: (s) => ipcRenderer.invoke('set-sprache', s),
  savePdf: (html, name, vorlage, anhang) => ipcRenderer.invoke('save-pdf', html, name, vorlage, anhang),
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  showInFolder: (p) => ipcRenderer.invoke('show-in-folder', p),
  fehlerLog: () => ipcRenderer.invoke('fehler-log'),
  vorlageWaehlen: (fuer) => ipcRenderer.invoke('vorlage-waehlen', fuer),
  vorlageDa: (name) => ipcRenderer.invoke('vorlage-da', name),
  vorlageZeigen: (name) => ipcRenderer.invoke('vorlage-zeigen', name),
  speicherort: () => ipcRenderer.invoke('speicherort-get'),
  speicherortWaehlen: () => ipcRenderer.invoke('speicherort-waehlen'),
  speicherortSetzen: (root, modus) => ipcRenderer.invoke('speicherort-setzen', root, modus),
  bambuGet: (id) => ipcRenderer.invoke('bambu-get', id),
  bambuSet: (id, v) => ipcRenderer.invoke('bambu-set', id, v),
  ams: (id) => ipcRenderer.invoke('ams', id),
  getBegleiter: () => ipcRenderer.invoke('begleiter-get'),
  setBegleiter: (aktiv) => ipcRenderer.invoke('begleiter-set', aktiv),
  onBegleiterChanged: (cb) => on('begleiter-changed', cb),
  updateAktiv: () => ipcRenderer.invoke('update-aktiv'),
  updateAuto: () => ipcRenderer.invoke('update-auto-get'),
  setUpdateAuto: (v) => ipcRenderer.invoke('update-auto-set', v),
  updatePruefen: () => ipcRenderer.invoke('update-pruefen'),
  updateLetztes: () => ipcRenderer.invoke('update-letztes'),
  updateInstallieren: () => ipcRenderer.invoke('update-installieren'),
  onUpdateGefunden: (cb) => on('update-gefunden', cb),
  onUpdateFortschritt: (cb) => on('update-fortschritt', cb),
});
