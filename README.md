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
- [Features at a glance](#features-at-a-glance)
- [How an order flows](#how-an-order-flows)
- [How the price is calculated](#how-the-price-is-calculated)
- [Slicer integration](#slicer-integration-bambu-studio--orcaslicer)
- [Printers, nozzles and build plates](#printers-nozzles-and-build-plates)
- [Filament and parts stock](#filament-and-parts-stock)
- [Documents (PDF)](#documents-pdf)
- [Reports](#reports)
- [Guided setup](#guided-setup)
- [Install](#install)
- [Your data](#your-data)
- [New in 1.4.2](#new-in-142)
- [Network connections](#network-connections)
- [FAQ](#faq)
- [Source code and building](#source-code-and-building)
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
| 📍 **Storage places** | Name your own places for spools and parts |
| 🛡️ **Data protection** | Nothing is overwritten if the data file can't be read; daily backups can be restored from the program; changes from a second PC create a conflict copy |
| ⚡ **Quick calculator, table view** | A first price without creating an order; dense order table on the PC; favourite brands and manufacturer list prices |

These are in addition to the features below.

## Features at a glance

| | |
|---|---|
| 🧮 **Full cost calculation** | Material, power, machine wear, waste surcharge, labour, design time and extras – every step explained |
| 💶 **Price suggestion** | Markup on cost, separate markup on bought-in parts, minimum price, rounding to nice amounts – or agree your own price. If the minimum price kicks in, you still see what the order would have cost after markup |
| 🧾 **VAT for businesses** | Optional: add VAT at your rate (e.g. 19 %) on quotes, order confirmations and invoices – net, VAT and gross listed separately, with your tax / VAT number on the invoice. Off for private use and small businesses |
| 🖨️ **Slicer integration** | Detects *Print* and sliced exports (`.gcode.3mf`, `.gcode`) from Bambu Studio and OrcaSlicer and turns them into orders |
| 📋 **Bambu Lab presets** | All current Bambu Lab printers from A1 mini to H2D, X2D and the toolchangers P3C (7 tools) and H3C (9 tools) with slicer ID, print head and power draw guide values per material from the Bambu Lab Wiki |
| 📄 **PDF documents** | Quote, order confirmation, invoice and an internal calculation sheet with your sender details – optionally on **your own letterhead** (PDF, JPG or PNG) |
| 🏷️ **Discounts** | Per order in percent or as an amount, shown as its own line on quote and invoice |
| 🧶 **Customer spools & payment with a spool** | Keep your own and third-party spools apart (names up to you). Optional: a customer orders a spool, you print with it and keep the rest – its value is settled against the price |
| 📡 **Bambu AMS (optional)** | Reads what is loaded in the AMS of a Bambu Lab printer on your network and compares it with the order – read only |
| 🧵 **Filament stock** | Brand, material and product line picked from the Bambu Studio presets; spool colours from the manufacturer palettes with a colour dot everywhere; reserved for open orders, booked out when printed |
| 🔩 **Parts stock** | Magnets, threaded inserts, screws, packaging – with stock, pack prices and restock links |
| ⚠️ **Warnings that lead somewhere** | Low stock, missing prices, nozzle due for replacement – tap the warning and you land exactly where you need to act |
| ⏱️ **Wear tracking** | Hour counters for every nozzle and build plate, warning at 90 %, “replacement due” at the limit, reset after a replacement with guide values per type and abrasive hours shown separately |
| ❌ **Failed prints** | Record filament and minutes lost – booked out of stock and counted in the reports |
| 🛠️ **Troubleshooting** | Pick the cause of a failed print (warping, stringing, clogged nozzle, layer shift, spaghetti, wet filament and 20+ more) and get causes and solutions |
| 👥 **Customers** | Created automatically from your orders, with address for the documents and revenue per customer |
| 📊 **Reports** | Revenue, cash left over, profit after wage and machine, real hourly rate, failed print costs by cause, yearly filament consumption in grams, printer payback |
| 🗄️ **Year-end closing** | Moves completed orders of a year to an archive – the list stays tidy, the reports keep counting them |
| 🌍 **English & German** | Switch language any time; dates follow your Windows region (MM/DD/YYYY in the US); 24 common currencies to choose from – € $ £ CHF, CA$ A$ NZ$, zł Kč Ft lei kr, ₺ ¥ CN¥ ₩ ₹ S$ HK$ R$ MX$ R (yen, won and forint without cents) |
| 🔒 **Local & private** | Everything is stored on your PC with daily backups – or in a folder of your choice (e.g. OneDrive, Dropbox, a network drive) to work on several PCs. No account, no tracking |

## How an order flows

```
Quote  ──►  Order  ──►  Paid
  │           │
  └──► Declined          Own use (printed for yourself)
```

| Status | What happens |
|---|---|
| **Quote** | Only calculated. Nothing is reserved. Create the quote PDF. |
| **Order** | The customer said yes. Filament and parts are reserved, so “free stock” already accounts for them. |
| **Paid** | Money is in. Filament and parts are booked out of stock, nozzle and plate get the print hours, and all figures are **locked** – later price changes never alter old orders. |
| **Declined** | Counts nowhere, reservations are released. |
| **Own use** | Booked out and counted in wear, but not in revenue. |

You choose whether stock is booked out at **Paid** or already at **Order** (handy if you print right away). Setting an order back books everything back.

## How the price is calculated

| Cost | Formula |
|---|---|
| Material | grams × price per kg of each filament (price per kg comes from what you paid per purchase, e.g. a 4-pack); filament from a third-party spool costs nothing |
| Power | print time × printer power draw for the material class × electricity price |
| Machine | print time × machine rate, where machine rate = (purchase price + accessories) ÷ service life + maintenance per hour – or, optionally per printer, the full method: depreciation from replacement value, interest, rent, base fee, maintenance, tools and consumables per year ÷ machine running time |
| Waste | surcharge per material class (e.g. PLA 5 %, ASA/ABS 12 %) on material, power and machine |
| Labour | (setup minutes × number of plates + post-processing minutes) × hourly wage, plus design hours × design rate |
| Extras | bought-in parts at purchase price |

**Suggested price** = (cost without extras) × (1 + markup) + extras with their own markup, rounded up to your step (e.g. 0.50) and never below your minimum price. If the minimum price applies, the order still shows the value calculated after markup. Shipping is added on top. A **discount** (percent or amount) is taken off the suggested price and shown as its own line. You can always enter an agreed price instead.

**Paid with a filament spool (optional, *Settings → Filament manager*):** a customer orders or supplies a spool, you print the order with it and keep the rest. Pick the spool and its price under *Payment* in the order: the value of what is left is settled against the price (its own line on quote and invoice) and counts as income. The spool stays third-party until the order is paid, then it is yours.

**VAT (optional):** all prices in the program are net. Turn on *Settings → VAT* for commercial use and quotes, order confirmations and invoices list the net total, the VAT and the gross total. Paid orders keep the rate they were invoiced with; reports stay net.

Every order also shows **what it really earns**: cash left over after material, power, extras and shipping; profit after your wage and machine wear; your **real hourly rate**; and the **break-even price** below which you lose money.

## Slicer integration (Bambu Studio & OrcaSlicer)

While SlicERP is running it recognises:

- **Print** – when you send a plate to the printer, the slicer drops the sliced file into its working folder. SlicERP picks it up and asks whether to create an order.
- **Exports** – a `.gcode.3mf` or `.gcode` saved to your Downloads folder, the slicer's export folder or **a folder of your choice** – e.g. company data on a second hard drive or a network drive: add it under *Settings → Folders for sliced files*. It is watched including all subfolders, *Import* opens there, and if the drive is missing for a while it is picked up again as soon as it is back.
- **Manual import** – *Orders → Import* and pick any sliced file.

Taken over automatically: part name, **printer** (by its slicer ID), **filaments with grams** (merged per material, as many as the printer can run at once), **print time** and **number of plates**. Anything ambiguous is shown as a hint at the top of the order. Spools are picked from the ones you have by matching colour – **SlicERP never creates spools on its own**. In an order, *+ From file* adds the filaments of another sliced file (e.g. a second plate), and filaments can be removed again.

From an order you can **open the project in your slicer** again or show it in Explorer. The button in the order list starts your slicer of choice.

**Companion mode:** turn on *Settings → Companion → Start with the slicer* and SlicERP starts invisibly with Windows, waits in the tray next to the clock and opens together with Bambu Studio or OrcaSlicer – so no print is ever missed.

## Printers, nozzles and build plates

- **Presets** for Bambu Lab A1 mini, A1, A2L, P1P, P1S, P2S, P3C, X1, X1 Carbon, X1E, X2D, H2S, H2D, H2D Pro, H2C and H3C – or set up any other printer by hand.
- **AMS support:** 0–4 AMS units plus a second nozzle decide how many filaments an order can use (e.g. X2D with one AMS: 5 at once).
- **Toolchangers:** P3C and H3C have their own nozzle and filament per tool (7 and 9 tools). Pick *Print head → Toolchanger* and the number of tools (2–12) for other machines; the order then shows one nozzle per tool.
- **Machine rate per hour** from purchase price, accessories, expected service life and maintenance.
- **Power draw per material class** (PLA, PETG, ASA/ABS, TPU). Choosing a Bambu Lab model fills in guide values from the [Bambu Lab Wiki](https://wiki.bambulab.com/en/general/power-consumption), labelled with their source; values Bambu Lab doesn't list are derived and marked. Measure with a plug-in power meter for exact costs.
- **Nozzles** (0.2–0.8 mm, hardened / stainless / brass) and **build plates** (Textured PEI, Smooth PEI, Cool Plate, SuperTack, Engineering, High Temp) each with their own hour counter and replacement limit. Retire old parts instead of deleting them so old orders stay correct.
- **Bambu AMS (optional):** enter IP address, serial number and access code of a Bambu Lab printer. SlicERP then reads which spools are loaded in the AMS (read only, nothing is controlled), compares them with the order (*Compare with AMS*) and notes the AMS slot per filament on import. The access code is stored encrypted on this PC only.
- **Wear reset:** reset a counter after replacing a nozzle or plate, the history is kept. Guide values per type – abrasive filament (CF, GF, glow, metal, wood …) wears nozzles much faster, so abrasive hours are shown separately.
- Sold a printer? Enter the sale price – it stays in old orders and counts towards its payback, but no longer appears when planning new orders. SlicERP asks before saving and warns about open orders on that printer.

## Filament and parts stock

- One entry per **filament type** with brand, class, price per purchase and product link; below it the **spools** on your shelf with colour and remaining weight.
- **Filament library:** pick the brand (31 brands from Bambu Studio), the material (PLA, PETG, ABS, ASA, TPU, PA-CF …) and the product line (e.g. PLA Matte, PLA+ 2.0). The name follows the Bambu Studio profile name, so slicer imports recognise the filament, and the cost class is set automatically.
- **Colour palettes:** choose each spool's colour from the manufacturer's palette – Bambu Lab with the official colour codes shipped with Bambu Studio, other brands (SUNLU, Polymaker, eSUN, Overture, ELEGOO, Prusament …) from the open [SpoolmanDB](https://github.com/Donkie/SpoolmanDB). Or enter your own hex code. The colour shows as a dot in the stock list, on every spool, in the spool picker and on each filament slot of an order.
- **Free stock** = what is left after all accepted orders. Drops below your minimum → appears under **Restock** with a one-click link to the shop.
- **Bought-in parts (extras)** with pack price, pieces per pack, optional stock and minimum – reserved and booked out like filament.
- **Print parameters** per filament: manufacturer values from the Bambu Studio profiles (nozzle and bed temperature, flow, max. volumetric speed, fan, drying), overridable with your own calibration.
- **Own and third-party spools (optional):** *Settings → Filament manager*, name both groups as you like (e.g. “customer spools”). Third-party spools are listed separately, don't count towards stock and are only used when you pick them.
- **Yearly consumption** in grams per material, also shown on each filament; third-party filament is counted separately.
- Weigh a spool now and then, subtract the empty spool, enter the rest – done.

## Documents (PDF)

| Document | Number | Contents |
|---|---|---|
| Quote | Q-… | Items, total, “valid until” |
| Order confirmation | OC-… | Confirms the accepted order |
| Invoice | INV-… | Payment term, payment details, optional VAT with net / VAT / gross and your tax number, optional tax note |
| Calculation (internal) | C-… | The complete breakdown – just for you |

Your sender name, contact details, footer note and the customer's address are filled in automatically. PDFs are saved to `Documents\SlicERP\PDF` and open immediately. Documents follow the language you selected (English or German).

**Your own letterhead:** *Settings → Letterhead* – a PDF, JPG or PNG in A4 for all documents or one each for quote, order confirmation and invoice. A two-page PDF uses page 2 for following pages; top and bottom margins are adjustable.

## Reports

Pick *All time* or a single year:

- Revenue, cash costs, **left in the till**, profit after wage and machine
- Working hours and **real hourly rate**
- Value of open quotes and open orders
- **Failed prints**: count, filament and print time lost, cost, and how often each cause occurred
- **Filament consumption** per year and material in grams, third-party spools separately
- **Wear** of every active nozzle and build plate
- **Printer payback**: invested vs. earned per printer and for all printers together

## Guided setup

SlicERP starts completely empty. A step-by-step **introduction** (about 10–15 minutes) walks you through everything and explains each setting in plain language: language and currency, your sender details, deadlines and payment, hourly rates, markup and minimum price (with a live example), waste surcharges, stock rules, your printer (with presets), nozzles and plates, filament, extras, the slicer connection, and how orders flow from quote to invoice. At the end a checklist shows what is still missing. You can pause with *Later* and restart it any time from *Settings → Help*.

## Install

1. Download **`SlicERP-Setup-x.y.z.exe`** from the [latest release](../../releases/latest).
2. Double-click it. Windows SmartScreen may show *“Windows protected your PC”* because the installer is not code-signed – click **More info → Run anyway**.

   If Windows 11 blocks it instead with no way to continue, or SlicERP won't start afterwards, **Smart App Control** is switched on – it only allows signed programs. Turn it off under *Windows Security → App & browser control → Smart App Control settings → Off*, then install again. On Windows 11 with the update from spring 2026 or later you can switch it back on there after installing; on older versions it can only be turned on again by resetting Windows.
3. Choose the install folder (the suggestion is usually fine). SlicERP installs for your user (no admin rights needed), creates a desktop and Start menu shortcut and starts.
4. Pick **English** on the first page of the introduction.

**Requirements:** Windows 10 or 11, 64-bit. Bambu Studio or OrcaSlicer are optional.

**Update:** SlicERP checks for a new version at start-up and every 6 hours. When one is out, it shows what's new and installs it with one click (download, SHA-256 check, silent install, restart) – your data stays. *Settings → Help → Check for a new version* checks right away. Versions before 1.3.1 have to install the newer installer by hand once. **Smart App Control also blocks the update from inside the program:** the new installer is unsigned, so Windows won't let it run and the update is not installed. Turn Smart App Control off as described under [Install](#install), then click *Install now* again.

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

## FAQ

**Does SlicERP send data anywhere?**
No data from your orders, customers or stock leaves your PC. It needs no account and works offline; the only automatic connection is the update check, see [Network connections](#network-connections).

**Can I use SlicERP on two PCs?**
Yes – put your data in a shared folder under *Settings → Storage location* and pick the same folder on the second PC. Just don't edit on both at the same time.

**Is there a Mac or iPhone version?**
Not at the moment – Windows only.

**Can I use other slicers?**
Bambu Studio and OrcaSlicer are supported. Orders can always be entered by hand.

**Does it convert currencies?**
No, the currency only sets the symbol and how amounts are written. Choose it under *Settings → Language & currency*.

**Why the Windows warning during installation?**
Code-signing certificates are expensive; the installer is not signed. *More info → Run anyway* installs it normally. If **Smart App Control** (Windows 11) is on, it blocks unsigned programs completely – see [Install](#install). That includes updates installed from inside SlicERP.

## Source code and building

The source code is in this repository. Requirements: Windows, [Node.js](https://nodejs.org) 24 or later.

```powershell
npm ci
npm run verify
node scripts/build-desktop.mjs --dist --weitergabe
```

The installer ends up in `desktop/release-weitergabe`. Built with Expo / React Native Web, Electron and electron-builder; all dependencies are listed in `package.json` and `desktop/package.json`. See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Bugs and ideas: [open an issue](../../issues).

## License

SlicERP is **open source** under the [GNU General Public License v3.0](LICENSE): use it privately or commercially, study it, change it and pass it on; if you distribute a changed version, its source must be available under the same license. Provided as is, without warranty. Prices, invoices and tax data are suggestions – check them yourself; SlicERP is not accounting software. SlicERP is not affiliated with or endorsed by Bambu Lab or the OrcaSlicer project.

---

<a id="deutsch"></a>

## Deutsch

**SlicERP rechnet für jeden 3D-Druck aus, was er wirklich kostet und was du verlangen solltest.** Kalkulation, Angebote, Rechnungen, Filamentlager und Verschleiß für den 3D-Druck unter Windows – auf Deutsch und Englisch, mit Anbindung an **Bambu Studio** und **OrcaSlicer**. Kostenlos und Open Source (GPL-3.0), ohne Konto, ohne Cloud. Nicht mit Bambu Lab verbunden.

**Neu in 1.4.2:** Schalter Privat/Gewerbe mit einzeln schaltbaren Funktionen, fortlaufende Rechnungsnummern mit Storno und Änderungsprotokoll, E-Rechnungsdaten (ZUGFeRD/Factur-X, PDF nicht als PDF/A-3 geprüft), CSV- und DATEV-Export, Eilzuschlag, Gebühren, Staffelpreise, weitere Positionen, Sammeldruck, Lagerorte, Schnellrechner, Tabellenansicht und besserer Schutz der Daten mit Rückholen der Tagessicherungen.

**Was es kann:**

- **Vollständige Kalkulation:** Material, Strom, Maschinenverschleiß, Ausschuss-Zuschlag, Arbeit, Konstruktion und Zukaufteile, jeder Rechenschritt erklärt, mit Preisvorschlag (Aufschlag, Mindestpreis, Aufrunden). Greift der Mindestpreis, siehst du trotzdem den berechneten Wert nach Aufschlag.
- **Mehrwertsteuer für Gewerbliche:** wahlweise mit eigenem Steuersatz (z. B. 19 %) auf Angebot, Auftragsbestätigung und Rechnung – netto, MwSt. und brutto getrennt ausgewiesen, Steuernummer bzw. USt-IdNr. auf der Rechnung. Für privat und Kleinunternehmer einfach aus lassen.
- **Slicer-Anbindung:** Drückst du in Bambu Studio oder OrcaSlicer auf *Drucken* oder exportierst eine geslicte Datei, fragt SlicERP „Als neuen Auftrag übernehmen?“ – Drucker, Filamente mit Gramm und Druckzeit sind schon eingetragen. Liegen deine Exporte woanders (z. B. Firmendaten auf einer zweiten Festplatte oder einem Netzlaufwerk), wählst du den Ordner unter *Einstellungen → Ordner für geslicte Dateien* – er wird samt Unterordnern überwacht.
- **Vorlagen für alle aktuellen Bambu-Lab-Drucker** (A1 mini bis H2D und X2D, dazu die Werkzeugwechsler P3C mit 7 und H3C mit 9 Werkzeugen) mit Kennung, Druckkopf und Strom-Richtwerten je Material aus dem Bambu Lab Wiki (mit Quellenangabe), AMS-Unterstützung.
- **PDF-Dokumente:** Angebot, Auftragsbestätigung, Rechnung und interne Kalkulation, auf Wunsch auf **eigenem Briefpapier** (PDF, JPG oder PNG, für alle Dokumente oder je Dokument eigenes).
- **Rabatte** je Auftrag in Prozent oder als Betrag, als eigene Zeile auf Angebot und Rechnung.
- **Bezahlung mit Filamentrolle** (optional): Der Kunde bestellt oder stellt eine Rolle, du druckst damit und behältst den Rest. Der Wert des Rests wird mit dem Preis verrechnet. Eigene und fremde Rollen (z. B. „Kundenrollen“) lassen sich getrennt führen, fremdes Filament kostet in der Kalkulation nichts.
- **Bambu-AMS** (optional): SlicERP liest aus, welche Spulen im AMS eines Bambu-Lab-Druckers im Heimnetz stecken, und gleicht sie mit dem Auftrag ab – nur lesend.
- **Speicherort frei wählbar:** Daten z. B. in OneDrive, Dropbox oder auf einem Netzlaufwerk, damit mehrere PCs mit denselben Daten arbeiten.
- **Lager:** Filamentsorten mit einzelnen Spulen, Zukaufteile, Reservierung für offene Aufträge, Nachkauf-Warnungen mit Link zum Shop.
- **Filament-Bibliothek:** Hersteller, Material und Sorte wie in Bambu Studio zur Auswahl. Die Spulenfarbe kommt aus der Farbpalette des Herstellers (Bambu Lab mit den offiziellen Farbcodes aus Bambu Studio, andere Hersteller aus SpoolmanDB) und erscheint als Farbpunkt im Lager, an jeder Spule, in der Spulenauswahl und an jedem Filament-Slot im Auftrag.
- **Verschleiß:** Stundenzähler für jede Düse und Druckplatte mit Wechsel-Warnung, Zurücksetzen nach dem Tausch mit Richtwerten je Typ, abrasive Stunden extra.
- **Fehlerhilfe:** Beim Fehldruck die Ursache wählen (Warping, Stringing, verstopfte Düse, Layer Shift, Spaghetti, feuchtes Filament und über 20 weitere) und Ursachen und Lösungen sehen.
- **Druckparameter je Filament** aus den Bambu-Studio-Profilen, mit eigener Kalibrierung überschreibbar. **Jahresverbrauch** in Gramm je Material.
- **Filamente im Auftrag** wieder entfernen oder mit *+ Aus Datei* aus einer weiteren geslicten Datei dazunehmen. Rollen werden nach Farbe gewählt, **nie automatisch angelegt**. Verkaufte Drucker stehen beim Planen nicht mehr zur Wahl.
- **Fehldrucke** erfassen, **Kunden** automatisch aus Aufträgen, **Auswertung** mit Umsatz, was in der Kasse bleibt, echtem Stundenlohn und ob sich dein Drucker schon bezahlt gemacht hat, **Jahresabschluss** mit Archiv.
- **Einführung Schritt für Schritt** erklärt beim ersten Start jede Einstellung, danach ist alles einsatzbereit.

**Installieren:** `SlicERP-Setup-x.y.z.exe` aus dem [neuesten Release](../../releases/latest) laden und doppelt anklicken. Bei der blauen Windows-Warnung auf **Weitere Informationen → Trotzdem ausführen**. Blockiert Windows 11 die Installation ohne diese Möglichkeit oder startet SlicERP danach nicht, ist **Smart App Control** eingeschaltet – es lässt nur signierte Programme zu. Ausschalten unter *Windows-Sicherheit → App- & Browsersteuerung → Einstellungen für Smart App Control → Aus*, dann erneut installieren. Ab dem Windows-11-Update vom Frühjahr 2026 lässt es sich dort danach wieder einschalten, auf älteren Ständen nur durch Zurücksetzen von Windows. Der Installer fragt nach dem Ordner. Auf der ersten Seite der Einführung wählst du die Sprache.

**Aktualisieren:** SlicERP sucht beim Start und alle 6 Stunden nach einer neuen Version, zeigt die Neuerungen und installiert sie auf Klick direkt aus dem Programm – deine Daten bleiben. Sofort prüfen: *Einstellungen → Hilfe → Nach neuer Version suchen*. Versionen vor 1.3.1 einmal von Hand mit dem neuen Installer aktualisieren. **Smart App Control verhindert auch das Update aus dem Programm:** Der neue Installer ist nicht signiert, Windows lässt ihn nicht laufen und das Update wird nicht installiert. Smart App Control wie unter *Installieren* beschrieben ausschalten, dann erneut auf *Jetzt installieren* klicken.

**Daten:** `Dokumente\SlicERP\Data` (tägliche Sicherung in `Backups`), PDFs in `Dokumente\SlicERP\PDF`. Anderer Ort, z. B. ein Cloud-Ordner für mehrere PCs: *Einstellungen → Speicherort*. Nicht gleichzeitig auf zwei PCs bearbeiten.

**Verbindungen ins Netz:** keine Telemetrie. Nur die Update-Suche bei GitHub, die AMS-Abfrage im eigenen Netz (falls eingerichtet) und Links, die du anklickst.

**Quellcode:** liegt in diesem Repository, Bauanleitung siehe [oben](#source-code-and-building). Fehler und Wünsche bitte als [Issue](../../issues).

**Währung:** 24 gängige Währungen zur Auswahl (Euro, Dollar, Pfund, Franken, Kronen, Złoty, Yen …) unter *Einstellungen → Sprache & Währung*. Es wird nichts umgerechnet, nur Zeichen und Schreibweise ändern sich.

**Lizenz:** Open Source unter der [GPL-3.0](LICENSE): privat und gewerblich nutzen, ändern und weitergeben; wer eine geänderte Fassung weitergibt, muss deren Quellcode unter derselben Lizenz offenlegen. Ohne Gewähr. Preise und Rechnungen selbst prüfen, SlicERP ist keine Buchhaltung.
