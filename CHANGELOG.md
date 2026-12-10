# Changelog

All notable changes per version. Installers, checksums and the German notes are on the [releases page](../../releases).

## 1.4.2

First open-source release (GPL-3.0), new logo.

**New**
- Private or business: one switch sets the defaults, every feature can be turned on or off on its own.
- Business invoicing: consecutive invoice numbers per year, issued invoices stay unchanged, cancellation invoice, change log, e-invoice data (ZUGFeRD/Factur-X XML attached; the PDF is not validated PDF/A-3).
- Export: orders and invoices as CSV, booking list in the DATEV column layout (without header line), single order as CSV.
- On an order: rush surcharge, occupancy fee, platform/payment fees, extra line items, graduated prices, batch printing (several orders on one plate).
- Storage places for spools and parts, can be nested (shelf › compartment). Favourite brands, manufacturer list prices, quick calculator, table view.
- Troubleshooting and wear guide values list their sources (Bambu Lab Wiki, Prusa Knowledge Base, Simplify3D, OrcaSlicer Wiki) with links.
- Data protection: nothing is overwritten if the data file can't be read, daily backups can be restored in the program, a conflict copy is kept if another PC changed the data.
- Several PCs: one edits, the others read only. Optional read-only interface for other programs. The update check can be switched off.

**Changed**
- An order with an invoice or cancellation can no longer be deleted: invoices have to be kept and their numbers are never given out twice. Cancel and archive it instead.
- E-invoice data always contains payment terms ("payable immediately" if no due date is set).

**Security**
- Updates are signed (Ed25519); SlicERP only installs an update whose signature matches.
- The main process only accepts requests from SlicERP's own interface; files can only be read or opened in the slicer if they are `.gcode` / `.3mf`.
- Content Security Policy, no navigation to other pages, PDFs are created without scripts or network access.
- File names such as `..` can no longer point outside the PDF folder.

**Fixed**
- The currency symbol is now in front everywhere in English.
- Characters that are not allowed in XML no longer break the e-invoice data.
- A failed save while taking over editing from another PC is now reported instead of shown as success.
- Restoring a backup checks that the file really is a SlicERP backup.
- In the introduction, a filament or extra that was filled in but not saved is no longer lost when moving on.
- Daily backups and conflict copies are named in local time instead of UTC.
- The hints about the data and PDF folder refer to the chosen storage location.

## 1.4.1 – 2026-12-07

**New**
- Storage location of your choice (OneDrive, Dropbox, network drive …) to work on several PCs with the same data.
- The installer asks for the install folder.
- Troubleshooting for failed prints with causes and solutions; reports count failed prints by cause.
- Your own letterhead (PDF, JPG or PNG) for quote, order confirmation and invoice.
- Discounts per order.
- Remove filaments from an order or add the filaments of another sliced file. Spools are never created automatically.
- Bambu AMS query (optional, read only, local network).
- Print parameters per filament from the Bambu Studio profiles.
- Own and third-party spools, payment with a filament spool (both optional).
- Sold printers no longer appear when planning.
- Yearly filament consumption in grams.
- Reset wear counters after replacing a nozzle or plate, with guide values.
- Machine hour rate, full method (optional, per printer).

## 1.4.0 – 2026-12-05

**New**
- New name and logo: SlicERP. Data, PDFs, backups and shortcuts move over automatically.
- VAT for businesses: net, VAT and gross on quote, order confirmation and invoice.
- When the minimum price applies, the value calculated after markup is shown.
- Toolchangers: presets for Bambu Lab P3C and H3C, other printers with 2–12 tools.
