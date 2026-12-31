# SlicERP im Browser (Linux-Server, Docker)

Läuft als Server im Heimnetz, bedient wird im Browser: `http://<server>:8100`.

```
docker compose -f docker-compose.server.yml up -d --build
```

Daten, Sicherungen, PDFs, Briefpapier und Drucker-Zugangsdaten liegen in `./daten` (wird gesichert!).
Der Server läuft im Container ohne root-Rechte; die Dateien in `./daten` gehören beim Start automatisch UID 1000.
Beim ersten Aufruf legst du im Browser den ersten Benutzer an (Seite /setup); danach ist alles nur nach Anmeldung erreichbar. Die Benutzer liegen (Passwort als scrypt-Hash) in `daten/benutzer.json`. Hinter einem HTTPS-Proxy bitte `X-Forwarded-Proto` weiterreichen, dann wird das Cookie als `Secure` gesetzt.

## Drucke automatisch erkennen (Bambu Lab, z. B. P1S)

Einstellungen → Drucker → Verbindung: IP, Seriennummer und Zugangscode des Druckers eintragen (am Drucker unter
WLAN/LAN). Der Server hält dann eine Verbindung (MQTT, Port 8883) zum Drucker. Sobald im Bambu Studio „Drucken“
gedrückt wird und der Drucker den Auftrag startet, holt der Server die `.gcode.3mf` per FTPS (Port 990) von der
SD-Karte des Druckers und der Browser fragt „Als neuen Auftrag übernehmen?“. Ist gerade kein Browser offen,
wartet die Meldung bis zu 24 Stunden. Protokoll: `daten/bambu-druck.log`, Zustand: `/api/drucker-status`.

Voraussetzungen: SD-Karte im Drucker, Server und Drucker im selben Netz.

## Unterschiede zur Windows-Fassung

- Kein Slicer-Ordner-Überwachen, kein „Slicer starten/öffnen“, kein Auto-Update: Exporte per **Import** hochladen,
  Updates per `git pull` + neu bauen.
- PDFs werden auf dem Server erzeugt (Chromium) und im Browser heruntergeladen; Kopie bleibt in `daten/PDF`.
- Mehrere Browser arbeiten auf denselben Daten (zuletzt gespeicherter Stand gewinnt, die anderen laden neu).
