<p align="center">
  <img src="assets/images/icon.png" width="170" alt="SlicERP logo">
</p>

<h1 align="center">SlicERP</h1>

<p align="center">
  <b>Know what every 3D print really costs – and what to charge for it.</b><br>
  Cost calculation, quotes, invoices, filament stock and wear tracking for 3D printing on Windows.<br>
  English &amp; German · works with <b>Bambu Studio</b> and <b>OrcaSlicer</b> · free & open source (GPL-3.0) · no account · no cloud · not affiliated with Bambu Lab
</p>

<p align="center">
  <a href="../../releases/latest"><b>⬇&nbsp; Download the latest version for Windows</b></a>
  &nbsp;·&nbsp; <a href="#deutsch">Deutsch</a>
</p>

---

## Contents

- [Why SlicERP](#why-slicerp)
- [Screenshots](#screenshots)
- [New in 1.4.2](#new-in-142)
- [Install](#install)
- [Your data](#your-data)
- [Network connections](#network-connections)
- [Requirements and limitations](#requirements-versions-and-limitations)
- [Restoring your data](#restoring-your-data-by-hand)
- [Code signing policy](#code-signing-policy)
- [FAQ](#faq)
- [Source code](#source-code-and-building)
- [License](#license)
- [Deutsch](#deutsch)

---

## Why SlicERP

Selling 3D prints – to friends, at work or as a side business – usually means guessing a price from the filament weight. That forgets power, machine wear, failed prints, your time at the printer, design work and the magnets you glued in. SlicERP adds all of it up for you, suggests a price, writes the quote and the invoice, and keeps your filament stock and nozzle hours up to date while you work.

You slice as usual. When you hit **Print** in Bambu Studio or OrcaSlicer, SlicERP asks *“Create a new order?”* – printer, filaments, grams and print time are already filled in. You add the customer and you're done.

## Screenshots

<sub>All names and figures are example data.</sub>

| Orders | Cost calculation |
|---|---|
| <img src="screenshots/orders.png" alt="Order list with quotes, orders and paid jobs"> | <img src="screenshots/calculation.png" alt="Cost breakdown of an order"> |
| **After *Print* in the slicer** | **The finished quote (PDF)** |
| <img src="screenshots/print-detected.png" alt="Dialog: print started, import as a new order?"> | <img src="screenshots/quote.png" alt="A finished quote as PDF"> |
| **Reports** | **Filament stock** |
| <img src="screenshots/reports.png" alt="Reports with revenue, cash and real hourly rate"> | <img src="screenshots/inventory.png" alt="Filament stock grouped by material with spool colours"> |
| **Order with filament slots** | **Folders for sliced files** |
| <img src="screenshots/order.png" alt="Editing an order: printer, nozzles, build plate and filament slots with spool colours, add filaments from a file or remove them"> | <img src="screenshots/folders.png" alt="Settings: slicer and your own folders for sliced files"> |
| **Paid with a filament spool** | **Troubleshooting** |
| <img src="screenshots/payment.png" alt="Order paid with a customer's filament spool: the value of the rest is settled against the price"> | <img src="screenshots/troubleshooting.png" alt="Troubleshooting: known 3D printing problems with causes and solutions"> |

## New in 1.4.2

| | |
|---|---|
| 🏠 **Private or business** | One switch sets the defaults, every feature can also be turned on or off on its own |
| 🧾 **Business invoicing** | Consecutive invoice numbers, issued invoices stay unchanged, cancellation invoice, change log, e-invoice data (ZUGFeRD/Factur-X XML attached to the PDF – the PDF is **not** validated PDF/A-3) |
| 📤 **Export** | Orders and invoices as CSV, booking list in the DATEV column layout (without DATEV header line), single order as CSV |
| ➕ **More on an order** | Rush surcharge, occupancy fee, platform / payment fees, extra line items, graduated prices |
| 🧱 **Batch printing** | Several orders on one build plate: setup time split evenly, print time by part weight |
| 📍 **Storage places** | Name your own places for spools and parts, nested if you like (shelf › compartment) |
| 🛡️ **Data protection** | Nothing is overwritten if the data file can't be read; daily backups can be restored from the program; changes from a second PC create a conflict copy |
| ⚡ **Quick calculator, table view** | A first price without creating an order; dense order table on the PC; favourite brands and manufacturer list prices |
| 👀 **Several PCs** | Only one PC edits at a time, the others see the data read-only; editing can be taken over |
| 🔌 **Interface** | Optional read-only access for other programs on the same PC |
| 🔐 **Security** | Signed updates, orders with invoices can't be deleted, hardened window (see [SECURITY.md](SECURITY.md)) |

The full description is in [docs/FEATURES.md](docs/FEATURES.md), all changes and fixes per version in [CHANGELOG.md](CHANGELOG.md).

## Install

1. Download **`SlicERP-Setup-x.y.z.exe`** from the [latest release](../../releases/latest).
2. Double-click it. Windows SmartScreen may show *“Windows protected your PC”* because the installer is not code-signed – click **More info → Run anyway**.

   **Windows 11 with Smart App Control** blocks unsigned programs without a "Run anyway" option. SlicERP then cannot be installed. We do **not** recommend switching a Windows protection off for one program: wait for a signed release, or build SlicERP yourself from the source if you can judge the risk. See [Code signing](#code-signing-policy).
3. Choose the install folder (the suggestion is usually fine). SlicERP installs for your user (no admin rights needed), creates a desktop and Start menu shortcut and starts.
4. Pick **English** on the first page of the introduction.

**Requirements:** Windows 10 or 11, 64-bit. Bambu Studio or OrcaSlicer are optional.

**Update:** SlicERP checks for a new version at start-up and every 6 hours. When one is out, it shows what's new and installs it with one click (download, SHA-256 check, silent install, restart) – your data stays. *Settings → Help → Check for a new version* checks right away. Versions before 1.3.1 have to install the newer installer by hand once. Automatic checking can be switched off under *Settings → Help*. With Smart App Control switched on, an unsigned update is blocked as well.

**Uninstall:** *Windows Settings → Apps → SlicERP*. Your data in `Documents\SlicERP` is kept, the autostart entry is removed.

**Verify your download:** each release lists the SHA-256 checksum of the installer. Compare it in PowerShell with `Get-FileHash .\SlicERP-Setup-1.4.2.exe`.

## Your data

| What | Where |
|---|---|
| All data | `Documents\SlicERP\Data\daten.json` |
| Automatic daily backups (last 30) | `Documents\SlicERP\Backups` |
| PDFs | `Documents\SlicERP\PDF` |

If your Documents folder is synced by OneDrive, your data is backed up with it. You can also export and load a backup file under *Settings → Data*.

**Another location or several PCs:** *Settings → Storage location → Choose another folder*, e.g. in OneDrive, Dropbox, Google Drive, Nextcloud or on a network drive. Data, PDFs, backups and letterheads move along. On a second PC install SlicERP and pick the same folder – both then work with the same data (don't edit on two PCs at the same time).

## Network connections

SlicERP has no telemetry, no account and no server of its own.

| Connection | When | What is sent |
|---|---|---|
| `api.github.com` / GitHub downloads | update check at start-up and every 6 hours, and the download when you click *Install now* | a normal web request with the program name; no data from SlicERP |
| Your Bambu Lab printer (local network, port 8883) | only if you set up the AMS query | serial number and access code, read only |
| Your web browser | when you click a product or source link | whatever your browser sends |

## Requirements, versions and limitations

- **System:** Windows 10 or 11, 64-bit, about 500 MB free disk space. Mac: experimental and untested, see [MAC.md](MAC.md).
- **Slicers:** Bambu Studio and OrcaSlicer, current releases. Developed with OrcaSlicer 2.5.3 and a Bambu Lab X2D. Older slicer versions are not tested.
- **Not yet tested on real hardware:** the AMS query and detecting a print from OrcaSlicer.
- **Several PCs:** one edits, the others read. The lock is checked before every save, and a change that may not be written is kept as a second version instead of being lost. Invoices and cancellations cannot be issued on a read-only PC. With cloud folders the lock only arrives with the sync delay (and not at all while offline): in that window both PCs can edit, so finish on one PC and let the sync complete before working on the other – especially before issuing invoices, to avoid duplicate numbers.
- **No real database:** all data is one JSON file. That is easy to back up and inspect, but not meant for many users or very large histories.
- **E-invoice:** ZUGFeRD/Factur-X XML is attached, the PDF is not validated PDF/A-3.
- **Not accounting software** (see below). No sync with a phone app.

## How it is built

An [Expo](https://expo.dev) / React Native Web interface (`src/`) shown in an [Electron](https://www.electronjs.org) window (`desktop/`). The calculation lives in `src/lib/calc.ts` and is covered by the checks in `scripts/`. The interface cannot access files directly; it talks to the main process through `desktop/preload.js`. Each release includes a software bill of materials (CycloneDX).

**Data format changes:** when a new version changes the data format, it converts your file on first start (`src/lib/migrate.ts`). The daily backup keeps the previous state. Going back to an older program version after that is not supported.

## Restoring your data by hand

1. Close SlicERP on every PC.
2. Open the `Backups` folder next to your `Data` folder. Files are named `daten YYYY-MM-DD.json`.
3. In `Data`, rename the damaged `daten.json` (for example to `damaged.json`) – do not delete it.
4. Copy the backup into `Data` and name it `daten.json`.
5. Start SlicERP and check the latest orders.

Inside the program the same works under *Settings → Restore a backup*. If a second file such as `daten-PCNAME.json` appears, SlicERP shows it on the order list; use *Use* or *Done* there.

## Interface for other programs

Switch it on under *Settings → Help*. It answers only on this PC, only reads, and needs the token shown there:

```powershell
curl.exe -H "Authorization: Bearer YOUR_TOKEN" http://127.0.0.1:47811/api/auftraege
```

Paths: `/api/auftraege` (orders), `/api/kunden` (customers), `/api/filamente`, `/api/drucker` (printers), `/api/extras`, `/api/version`.

## Invoices and tax – please check yourself

SlicERP helps writing quotes and invoices. You are responsible for the mandatory invoice details (for example full names and addresses, tax or VAT number, date of supply, consecutive number, tax rate or the note on your exemption), for the retention periods and for proper, traceable record keeping (in Germany: GoBD). SlicERP does not guarantee any of this and does not replace accounting software or tax advice.

## Code signing policy

The installer is **not signed yet**. We have applied to the [SignPath Foundation](https://signpath.org) for free code signing of open source projects (SignPath.io, certificate by SignPath Foundation). Signed installers will be built only by the public [build workflow](.github/workflows/build.yml) from the source code in this repository, and every release is approved by hand before it is signed.

**Team roles:**
- Committers and reviewers: [SimonKronenberger](https://github.com/SimonKronenberger)
- Approvers: [SimonKronenberger](https://github.com/SimonKronenberger)

Changes proposed by others (pull requests) are reviewed before they are merged.

**Privacy policy:** This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. SlicERP has no telemetry and no accounts and sends nothing to the author. The update check only asks GitHub whether a new version exists and can be switched off; all connections are listed under [Network connections](#network-connections).

**Uninstall:** *Windows Settings → Apps → SlicERP → Uninstall*. Your data folder stays and can be deleted by hand.

## FAQ

**Does SlicERP send data anywhere?**
No data from your orders, customers or stock leaves your PC. It needs no account and works offline; the only automatic connection is the update check, see [Network connections](#network-connections).

**Can I use SlicERP on two PCs?**
Yes – put your data in a shared folder under *Settings → Storage location* and pick the same folder on the second PC. Just don't edit on both at the same time.

**Is there a Mac or iPhone version?**
No released one – the download is for Windows. A Mac build can be made from the source, but it is experimental and untested (see [MAC.md](MAC.md)). There is no iPhone version.

**Can I use other slicers?**
Bambu Studio and OrcaSlicer are supported. Orders can always be entered by hand.

**Does it convert currencies?**
No, the currency only sets the symbol and how amounts are written. Choose it under *Settings → Language & currency*.

**Why the Windows warning during installation?**
Code-signing certificates are expensive; the installer is not signed. *More info → Run anyway* installs it normally. With **Smart App Control** (Windows 11) switched on, unsigned programs are blocked – see [Install](#install).

## Source code and building

The source code is in this repository. Requirements: Windows, [Node.js](https://nodejs.org) 24 or later.

```powershell
npm ci
npm run verify
node scripts/build-desktop.mjs --dist --weitergabe
```

The installer ends up in `desktop/release-weitergabe`. Built with Expo / React Native Web, Electron and electron-builder; all dependencies are listed in `package.json` and `desktop/package.json`. See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Bugs and ideas: [open an issue](../../issues).

## License

Copyright © 2026 [SimonKronenberger](https://github.com/SimonKronenberger) and contributors.

SlicERP is **open source** under the [GNU General Public License v3.0](LICENSE): use it privately or commercially, study it, change it and pass it on; if you distribute a changed version, its source must be available under the same license. Provided as is, without warranty. Prices, invoices and tax data are suggestions – check them yourself; SlicERP is not accounting software. SlicERP is not affiliated with or endorsed by Bambu Lab or the OrcaSlicer project.

---

---

<a id="deutsch"></a>

## Deutsch

**SlicERP rechnet für jeden 3D-Druck aus, was er wirklich kostet und was du verlangen solltest** – mit Angeboten, Rechnungen, Filamentlager und Verschleiß, angebunden an Bambu Studio und OrcaSlicer. Open Source (GPL-3.0), ohne Konto, ohne Cloud, nicht mit Bambu Lab verbunden.

**Neu in 1.4.2:** Privat/Gewerbe mit einzeln schaltbaren Funktionen, Rechnungsnummern mit Storno und Änderungsprotokoll, E-Rechnungsdaten (PDF nicht als PDF/A-3 geprüft), CSV- und DATEV-Export, Zuschläge, Gebühren, Staffelpreise, Sammeldruck, Lagerorte, Schnellrechner, Datenschutz beim Speichern, Bearbeitungssperre für mehrere PCs und eine Nur-Lese-Schnittstelle.

**Installieren:** `SlicERP-Setup-x.y.z.exe` aus dem [neuesten Release](../../releases/latest) laden, bei der blauen Windows-Warnung auf **Weitere Informationen → Trotzdem ausführen**. Ist **Smart App Control** eingeschaltet, blockiert Windows unsignierte Programme ganz. Wir raten **nicht**, dafür eine Windows-Schutzfunktion abzuschalten: auf eine signierte Fassung warten oder selbst aus dem Quellcode bauen. Die Prüfsumme steht beim Release (`Get-FileHash`).

**Updates und Netz:** Suche beim Start und alle 6 Stunden, abschaltbar unter *Einstellungen → Hilfe*. Keine Telemetrie. Sonst nur die AMS-Abfrage im eigenen Netz (falls eingerichtet) und Links, die du anklickst.

**Daten von Hand wiederherstellen:** SlicERP überall schließen, in `Data` die defekte `daten.json` umbenennen (nicht löschen), eine Datei aus `Backups` hineinkopieren und `daten.json` nennen, dann starten und die letzten Aufträge prüfen.

**Rechnungen:** Pflichtangaben, Aufbewahrungsfristen und GoBD selbst prüfen. SlicERP ist keine Buchhaltung und keine Steuerberatung.

**Grenzen:** eine Datendatei statt Datenbank; bei mehreren PCs bearbeitet einer, die anderen lesen; AMS-Abfrage und OrcaSlicer-Druckerkennung noch nicht am echten Gerät getestet; Mac-Fassung ungetestet.

**Lizenz:** [GPL-3.0](LICENSE), ohne Gewähr. Ausführliche Beschreibung (englisch): [docs/FEATURES.md](docs/FEATURES.md), Versionsverlauf: [CHANGELOG.md](CHANGELOG.md). Fehler und Wünsche als [Issue](../../issues).
