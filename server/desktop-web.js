// Browser-Fassung der Brücke `window.desktop` (siehe src/lib/desktop.ts): spricht mit server.js statt mit Electron.
(function () {
  'use strict';
  var clientId = (crypto.randomUUID && crypto.randomUUID()) || String(Math.random()).slice(2);
  var H = { 'X-Client': clientId };
  var lauscher = {}; // Ereignisname → Funktionen
  var nichtDa = function () { return Promise.resolve(null); };

  function req(method, url, body, extra) {
    var opt = { method: method, headers: Object.assign({}, H, extra || {}) };
    if (body !== undefined) opt.body = body;
    return fetch(url, opt).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) throw new Error((j && j.fehler) || 'Serverfehler ' + r.status);
        return j;
      });
    });
  }
  var get = function (u) { return req('GET', u); };
  var post = function (u, obj) { return req('POST', u, JSON.stringify(obj), { 'Content-Type': 'application/json' }); };
  function on(name, cb) {
    (lauscher[name] = lauscher[name] || []).push(cb);
    return function () { lauscher[name] = (lauscher[name] || []).filter(function (f) { return f !== cb; }); };
  }
  function ruf(name, a, b) { (lauscher[name] || []).slice().forEach(function (f) { try { f(a, b); } catch (e) { console.error(e); } }); }

  function hinweis(text) {
    var d = document.createElement('div');
    d.textContent = text;
    d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:90vw;background:#1c2330;color:#e8ecf3;border:1px solid #3a4560;border-radius:10px;padding:12px 18px;font:14px system-ui,sans-serif;z-index:99999;box-shadow:0 6px 24px #0008';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 12000);
  }
  function benachrichtigen(titel, text) {
    try {
      if (document.hidden && window.Notification && Notification.permission === 'granted') new Notification(titel, { body: text });
    } catch (e) {}
  }
  // Benachrichtigungen bei Druckstart, wenn der Tab im Hintergrund ist: einmal um Erlaubnis bitten (nach erstem Klick)
  document.addEventListener('click', function f() {
    document.removeEventListener('click', f);
    try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {}
  });

  // Ereignisse vom Server
  var es = new EventSource('/api/events?client=' + encodeURIComponent(clientId));
  es.addEventListener('data-changed', function () { ruf('data-changed'); });
  es.addEventListener('sliced-file', function (e) {
    var d = JSON.parse(e.data);
    benachrichtigen('Druck erkannt', (d.meta && d.meta.name) || '');
    ruf('sliced-file', d.pfad, d.meta);
  });
  es.addEventListener('druck-ohne-datei', function (e) {
    var m = JSON.parse(e.data);
    benachrichtigen('Druck erkannt', m.name);
    hinweis('Druck „' + m.name + '“ erkannt, die Datei war aber nicht vom Drucker abrufbar. Bitte per „Import“ hochladen.');
  });

  function dateiWaehlen(accept) {
    return new Promise(function (ok) {
      var i = document.createElement('input');
      i.type = 'file';
      i.accept = accept;
      i.style.display = 'none';
      i.onchange = function () { ok(i.files && i.files[0] ? i.files[0] : null); i.remove(); };
      i.oncancel = function () { ok(null); i.remove(); };
      document.body.appendChild(i);
      i.click();
    });
  }
  function herunterladen(pfad) {
    var a = document.createElement('a');
    a.href = '/api/file?download=1&p=' + encodeURIComponent(pfad);
    a.download = '';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // kleiner Abmelden-Link
  document.addEventListener('DOMContentLoaded', function () {
    var a = document.createElement('a');
    a.href = '/logout';
    a.textContent = (navigator.language || 'de').slice(0, 2) === 'de' ? 'Abmelden' : 'Sign out';
    a.style.cssText = 'position:fixed;right:10px;bottom:6px;font:12px system-ui,sans-serif;color:#6E778A;text-decoration:none;z-index:9999';
    document.body.appendChild(a);
  });

  window.desktop = {
    web: true,
    dataPath: function () { return get('/api/info').then(function (i) { return i.dataPath; }); },
    version: function () { return get('/api/info').then(function (i) { return i.version; }); },
    readData: function () { return get('/api/read-data-info').then(function (r) { return r.status === 'ok' ? r.text : null; }); },
    readDataInfo: function () { return get('/api/read-data-info'); },
    pcName: function () { return Promise.resolve('Browser'); },
    onFlush: function (cb) {
      var f = function () { if (document.visibilityState === 'hidden') cb(); };
      document.addEventListener('visibilitychange', f);
      window.addEventListener('pagehide', f);
      return function () { document.removeEventListener('visibilitychange', f); window.removeEventListener('pagehide', f); };
    },
    onKonflikt: function () { return function () {}; },
    sicherungen: function () { return get('/api/sicherungen'); },
    sicherungZurueck: function (name) { return post('/api/sicherung-zurueck', { name: name }); },
    sicherungOrdner: function () { return Promise.resolve(); },
    fassungen: function () { return Promise.resolve([]); },
    fassungUebernehmen: function () { return Promise.resolve(false); },
    fassungWeg: function () { return Promise.resolve([]); },
    fassungZeigen: function () { return Promise.resolve(); },
    onFassungen: function () { return function () {}; },
    anderePcs: function () { return Promise.resolve([]); },
    sperre: function () { return Promise.resolve(null); },
    sperreUebernehmen: function () { return Promise.resolve(null); },
    onSperre: function () { return function () {}; },
    saveText: function (ordner, name, text, oeffnen) {
      return post('/api/save-text', { ordner: ordner, name: name, text: text }).then(function (p) { if (oeffnen) herunterladen(p); return p; });
    },
    writeData: function (json) { return req('POST', '/api/write-data', json, { 'Content-Type': 'text/plain; charset=utf-8' }).then(function () {}); },
    onDataChanged: function (cb) { return on('data-changed', cb); },
    onSlicedFile: function (cb) { return on('sliced-file', cb); },
    readFile: function (p) {
      return fetch('/api/file?p=' + encodeURIComponent(p)).then(function (r) {
        if (!r.ok) throw new Error('Datei nicht gefunden');
        return r.arrayBuffer();
      }).then(function (b) { return new Uint8Array(b); });
    },
    pickSlicedFile: function () {
      return dateiWaehlen('.3mf,.gcode').then(function (f) {
        if (!f) return null;
        return req('POST', '/api/upload?name=' + encodeURIComponent(f.name), f, { 'Content-Type': 'application/octet-stream' });
      });
    },
    slicers: function () { return Promise.resolve(['bambu', 'orca']); },
    startSlicer: function () { hinweis('Der Slicer läuft auf deinem PC – hier kann er nicht gestartet werden.'); return Promise.resolve(false); },
    openInSlicer: function () { return Promise.resolve(false); },
    setSprache: function () { return Promise.resolve(); },
    savePdf: function (html, name, vorlage, anhang) {
      return post('/api/save-pdf', { html: html, name: name, vorlage: vorlage, anhang: anhang }).then(function (p) { herunterladen(p); return p; });
    },
    showInFolder: function (p) { if (/^(srv:)?(PDF|Eingang|Vorlagen)\//.test(String(p))) herunterladen(p); return Promise.resolve(); },
    fehlerLog: function () {
      return get('/api/fehler-log').then(function (t) {
        var w = window.open('', '_blank');
        if (w) { w.document.title = 'fehler.log'; w.document.body.innerHTML = '<pre></pre>'; w.document.querySelector('pre').textContent = t || '(leer)'; }
      });
    },
    vorlageWaehlen: function (fuer) {
      return dateiWaehlen('.pdf,.jpg,.jpeg,.png').then(function (f) {
        if (!f) return null;
        return req('POST', '/api/vorlage?fuer=' + encodeURIComponent(fuer) + '&name=' + encodeURIComponent(f.name), f, { 'Content-Type': 'application/octet-stream' });
      });
    },
    vorlageDa: function (name) { return get('/api/vorlage-da?name=' + encodeURIComponent(name)); },
    vorlageZeigen: function (name) { herunterladen('Vorlagen/' + name); return Promise.resolve(); },
    bambuGet: function (id) { return get('/api/bambu?id=' + encodeURIComponent(id)); },
    bambuSet: function (id, v) { return post('/api/bambu', { id: id, v: v }); },
    ams: function (id) { return get('/api/ams?id=' + encodeURIComponent(id)).catch(function (e) { return { ok: false, fehler: e.message }; }); },
    getBegleiter: function () { return Promise.resolve(false); },
    setBegleiter: function () { return Promise.resolve(false); },
    onBegleiterChanged: function () { return function () {}; },
  };
})();
