// Einstellungen ab 1.4.2: Privat/Gewerbe mit einzeln schaltbaren Funktionen, Eilzuschlag und Belegung, Gebühren,
// Staffelpreise, Angaben für die E-Rechnung, Export und Änderungsprotokoll.
import { useState } from 'react';
import { Platform, Switch, View } from 'react-native';

import { Button, Card, NumField, PctField, Row, Section, SelectField, TextField } from '@/components/ui';
import { C } from '@/constants/theme';
import { info } from '@/lib/confirm';
import { desktop } from '@/lib/desktop';
import { eRechnungFehlt } from '@/lib/erechnung';
import { auftraegeCsv, belegeCsv, datevCsv } from '@/lib/export';
import { date, num, pct, today } from '@/lib/format';
import { an, FUNKTIONEN, modusVon, voreinstellung } from '@/lib/funktionen';
import { cur, geld, tr } from '@/lib/i18n';
import { dataOf, uid, useStore } from '@/lib/store';
import type { FunktionId, Gebuehr, ProtokollEintrag, Settings, Staffel, Verkaeufer } from '@/lib/types';

const Schalter = ({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) => (
  <Switch value={value} onValueChange={onChange} trackColor={{ true: C.accent, false: C.border }} thumbColor={C.text} {...({ activeThumbColor: C.text } as object)} />
);

/** Ist die Funktion an? (Hook, folgt den Einstellungen) */
export const useFunktion = (id: FunktionId) => useStore((x) => an(x.settings, id));

export function ModusUndFunktionen() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  const [offen, setOffen] = useState(false);
  const modus = modusVon(s);
  const setFunktion = (id: FunktionId, v: boolean) => {
    const f = { ...(s.funktionen ?? {}) };
    const merke = (fid: FunktionId, wert: boolean) => {
      // gleich der Voreinstellung: nichts merken, dann folgt die Funktion künftig dem Modus
      if (wert === voreinstellung(s, fid)) delete f[fid];
      else f[fid] = wert;
    };
    merke(id, v);
    // Rechnungsnummern und Änderungsprotokoll gehören zusammen: mit den Rechnungen kommt das Protokoll dazu
    if (id === 'rechnungen' && v) merke('protokoll', true);
    set({ funktionen: f });
  };
  const eigene = Object.keys(s.funktionen ?? {}).length;
  return (
    <Section
      title={tr('Privat oder Gewerbe', 'Private or business')}
      footer={tr(
        'Der Modus setzt nur die Voreinstellung. Jede Funktion lässt sich einzeln ein- oder ausschalten. Ausgeschaltete Funktionen verschwinden aus der Oberfläche und der Rechnung, ihre Daten bleiben erhalten.',
        'The mode only sets the defaults. Every feature can be switched on or off on its own. Switched-off features disappear from the screens and the calculation, their data is kept.',
      )}>
      <Card>
        <SelectField
          label={tr('Modus', 'Mode')}
          value={modus}
          options={[
            { value: 'privat', label: tr('Privat', 'Private'), sub: tr('Hobby, Freunde, Kleinunternehmer', 'Hobby, friends, small business') },
            { value: 'gewerbe', label: tr('Gewerblich', 'Business'), sub: tr('mit Rechnungsnummern, Steuer, Export …', 'with invoice numbers, tax, export …') },
          ]}
          onChange={(v) => set({ modus: v as Settings['modus'] })}
        />
        <Row
          label={tr('Funktionen einzeln schalten', 'Switch features individually')}
          sub={eigene ? tr(`${eigene} abweichend vom Modus`, `${eigene} differ from the mode`) : undefined}
          chevron
          onPress={() => setOffen((o) => !o)}
        />
        {offen
          ? FUNKTIONEN.map((f) => (
              <Row
                key={f.id}
                label={f.name()}
                sub={f.text() + (s.funktionen?.[f.id] !== undefined ? tr(' · eigene Wahl', ' · own choice') : '')}
                value={<Schalter value={an(s, f.id)} onChange={(v) => setFunktion(f.id, v)} />}
              />
            ))
          : null}
        {offen && eigene ? <Row label={tr('Alle auf den Modus zurücksetzen', 'Reset all to the mode')} tone="accent" onPress={() => set({ funktionen: {} })} /> : null}
      </Card>
    </Section>
  );
}

export function EilUndBelegung() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  if (!an(s, 'eil')) return null;
  return (
    <Section
      title={tr('Eilaufträge und Belegung', 'Rush orders and occupancy')}
      footer={tr(
        'Vorschläge für den Auftrag, dort einzeln an- und abwählbar. Der Eilzuschlag gilt auf den Druck nach Aufschlag, die Belegungskosten kommen als fester Betrag dazu.',
        'Suggestions for the order, switched on per order. The rush surcharge applies to the print after markup, the occupancy fee is added as a fixed amount.',
      )}>
      <Card>
        <PctField label={tr('Dringlichkeitszuschlag', 'Rush surcharge')} value={s.eilZuschlag ?? 0.25} onChange={(v) => set({ eilZuschlag: v ?? 0 })} />
        <NumField label={tr('Belegungskosten', 'Occupancy fee')} sub={tr('fester Betrag je Auftrag', 'fixed amount per order')} value={s.belegung ?? null} onChange={(v) => set({ belegung: v ?? 0 })} unit={cur()} />
      </Card>
    </Section>
  );
}

export function Gebuehren() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  if (!an(s, 'gebuehren')) return null;
  const liste = s.gebuehren ?? [];
  const aendern = (id: string, patch: Partial<Gebuehr>) => set({ gebuehren: liste.map((g) => (g.id === id ? { ...g, ...patch } : g)) });
  return (
    <Section
      title={tr('Plattform- und Zahlungsgebühren', 'Platform and payment fees')}
      right={<Button title={tr('+ Gebühr', '+ Fee')} kind="ghost" small onPress={() => set({ gebuehren: [...liste, { id: uid(), name: '', prozent: 0, fest: 0 }] })} />}
      footer={tr(
        'Prozent vom Bruttopreis plus fester Betrag je Verkauf. Im Auftrag wählst du, worüber verkauft bzw. bezahlt wird; die Gebühr zählt dann als Geldausgabe. Aktuelle Sätze bitte bei der Plattform nachsehen.',
        'Percent of the gross price plus a fixed amount per sale. In the order you choose where it was sold or paid; the fee then counts as a cash cost. Please check current rates with the platform.',
      )}>
      {liste.length === 0 ? (
        <Card>
          <Row label={tr('Noch keine Gebühren', 'No fees yet')} sub={tr('z. B. Etsy, eBay, PayPal', 'e.g. Etsy, eBay, PayPal')} tone="muted" />
        </Card>
      ) : null}
      {liste.map((g) => (
        <Card key={g.id}>
          <TextField label="Name" value={g.name} onChange={(v) => aendern(g.id, { name: v })} placeholder={tr('z. B. PayPal', 'e.g. PayPal')} />
          <PctField label={tr('Prozent', 'Percent')} value={g.prozent} onChange={(v) => aendern(g.id, { prozent: v ?? 0 })} />
          <NumField label={tr('Fester Betrag', 'Fixed amount')} value={g.fest} onChange={(v) => aendern(g.id, { fest: v ?? 0 })} unit={cur()} />
          <Row label={tr('Entfernen', 'Remove')} tone="red" onPress={() => set({ gebuehren: liste.filter((x) => x.id !== g.id) })} />
        </Card>
      ))}
    </Section>
  );
}

export function Staffelpreise() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  if (!an(s, 'staffel')) return null;
  const liste = s.staffel ?? [];
  const aendern = (i: number, patch: Partial<Staffel>) => set({ staffel: liste.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  return (
    <Section
      title={tr('Staffelpreise', 'Volume pricing')}
      right={<Button title={tr('+ Stufe', '+ Tier')} kind="ghost" small onPress={() => set({ staffel: [...liste, { abStueck: liste.length ? Math.max(...liste.map((x) => x.abStueck)) * 2 || 10 : 10, nachlass: 0.05 }] })} />}
      footer={tr(
        'Nachlass auf den Druck ab einer Stückzahl im Auftrag. Es gilt die höchste erreichte Stufe. Steht als eigene Zeile auf Angebot und Rechnung, nicht bei vereinbartem Preis.',
        'Discount on the print from a quantity in the order. The highest tier reached applies. Shown as its own line on quote and invoice, not with an agreed price.',
      )}>
      <Card>
        {liste.length === 0 ? <Row label={tr('Noch keine Stufen', 'No tiers yet')} sub={tr('z. B. ab 10 Stück 5 %, ab 50 Stück 10 %', 'e.g. from 10 pieces 5 %, from 50 pieces 10 %')} tone="muted" /> : null}
        {liste.map((x, i) => (
          <View key={i}>
            <NumField label={tr(`Stufe ${i + 1}: ab Stück`, `Tier ${i + 1}: from pieces`)} value={x.abStueck} onChange={(v) => aendern(i, { abStueck: v ?? 0 })} />
            <PctField label={tr('Nachlass', 'Discount')} value={x.nachlass} onChange={(v) => aendern(i, { nachlass: v ?? 0 })} />
            <Row label={tr('Stufe entfernen', 'Remove tier')} tone="red" onPress={() => set({ staffel: liste.filter((_, j) => j !== i) })} />
          </View>
        ))}
      </Card>
    </Section>
  );
}

const LEER: Verkaeufer = { strasse: '', plz: '', ort: '', land: 'DE', email: '', ustId: '', iban: '' };

export function ERechnungDaten() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  if (!an(s, 'erechnung')) return null;
  const v = { ...LEER, ...(s.verkaeufer ?? {}) };
  const aendern = (patch: Partial<Verkaeufer>) => set({ verkaeufer: { ...v, ...patch } });
  const fehlt = eRechnungFehlt(dataOf(useStore.getState()));
  return (
    <Section
      title={tr('E-Rechnung', 'E-invoice')}
      footer={
        tr(
          'Für die Rechnungsdaten als XML (UN/CEFACT CII, Profil EN 16931, wie ZUGFeRD/Factur-X). Die XML liegt neben dem PDF und steckt als Anhang darin. Das PDF selbst ist kein geprüftes PDF/A-3; wer eine geprüfte E-Rechnung verlangt, bekommt die XML-Datei.',
          'For the invoice data as XML (UN/CEFACT CII, EN 16931 profile, like ZUGFeRD/Factur-X). The XML is saved next to the PDF and attached to it. The PDF itself is not a validated PDF/A-3; send the XML file to anyone who requires a validated e-invoice.',
        ) + (fehlt.length ? tr(` Es fehlt noch: ${fehlt.join(', ')}.`, ` Still missing: ${fehlt.join(', ')}.`) : '')
      }>
      <Card>
        <TextField label={tr('Straße', 'Street')} value={v.strasse} onChange={(x) => aendern({ strasse: x })} />
        <TextField label={tr('PLZ', 'Postcode')} value={v.plz} onChange={(x) => aendern({ plz: x })} />
        <TextField label={tr('Ort', 'City')} value={v.ort} onChange={(x) => aendern({ ort: x })} />
        <TextField label={tr('Land', 'Country')} value={v.land} onChange={(x) => aendern({ land: x.toUpperCase().slice(0, 2) })} placeholder="DE" autoCapitalize="characters" />
        <TextField label="E-Mail" value={v.email} onChange={(x) => aendern({ email: x })} keyboardType="email-address" autoCapitalize="none" />
        <TextField label={tr('USt-IdNr.', 'VAT ID')} value={v.ustId} onChange={(x) => aendern({ ustId: x })} placeholder={tr('leer = Steuernummer aus MwSt', 'empty = tax number from VAT')} autoCapitalize="characters" />
        <TextField label="IBAN" value={v.iban} onChange={(x) => aendern({ iban: x })} placeholder={tr('für Überweisung, optional', 'for bank transfer, optional')} autoCapitalize="characters" />
      </Card>
    </Section>
  );
}

/** Datei speichern: am PC im PDF-Ordner unter „Export“, sonst als Download */
export async function speichern(name: string, text: string) {
  if (desktop?.saveText) {
    const pfad = await desktop.saveText('Export', name, text, true);
    return info(tr('Gespeichert', 'Saved'), pfad);
  }
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' }));
    a.download = name;
    a.click();
  }
}

export function Export() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  if (!an(s, 'export')) return null;
  const k = s.exportKonten ?? { erloese: '', gegenkonto: '' };
  const daten = () => dataOf(useStore.getState());
  return (
    <Section
      title={tr('Export', 'Export')}
      footer={tr(
        'CSV-Dateien öffnen sich direkt in Excel. Die Buchungsliste hat die Spalten des DATEV-Buchungsstapels (Bruttobeträge, ohne DATEV-Dateikopf); welche Konten passen, sagt dir die Steuerberatung. Das Programm ist keine Buchhaltung: Pflichtangaben, Aufbewahrung (GoBD) und Nachvollziehbarkeit bitte selbst prüfen.',
        'CSV files open directly in Excel. The booking list has the columns of the DATEV booking batch (gross amounts, without the DATEV file header); your accountant tells you which accounts fit. The program is not accounting software: please check mandatory details, retention and traceability yourself.',
      )}>
      <Card>
        <Row label={tr('Aufträge als CSV', 'Orders as CSV')} sub={tr('alle Aufträge mit Preis, Kasse und Gewinn', 'all orders with price, till and profit')} chevron onPress={() => speichern(`SlicERP ${tr('Aufträge', 'Orders')} ${today()}.csv`, auftraegeCsv(daten()))} />
        <Row label={tr('Rechnungen als CSV', 'Invoices as CSV')} sub={tr('ausgestellte Rechnungen und Stornos', 'issued invoices and cancellations')} chevron onPress={() => speichern(`SlicERP ${tr('Rechnungen', 'Invoices')} ${today()}.csv`, belegeCsv(daten()))} />
        <Row label={tr('Buchungsliste (DATEV-Spalten)', 'Booking list (DATEV columns)')} sub={tr('je Rechnung und Storno eine Buchung', 'one booking per invoice and cancellation')} chevron onPress={() => speichern(`SlicERP DATEV ${today()}.csv`, datevCsv(daten()))} />
        <TextField label={tr('Erlöskonto', 'Revenue account')} value={k.erloese} onChange={(v) => set({ exportKonten: { ...k, erloese: v } })} placeholder={tr('von der Steuerberatung', 'from your accountant')} />
        <TextField label={tr('Gegenkonto', 'Contra account')} value={k.gegenkonto} onChange={(v) => set({ exportKonten: { ...k, gegenkonto: v } })} placeholder={tr('z. B. Kasse oder Debitor', 'e.g. cash or debtor')} />
      </Card>
    </Section>
  );
}

export function Protokoll() {
  const s = useStore((x) => x.settings);
  const protokoll = useStore((x) => x.protokoll) ?? [];
  const [alle, setAlle] = useState(false);
  if (!an(s, 'protokoll')) return null;
  const liste = [...protokoll].reverse();
  const zeigen = alle ? liste : liste.slice(0, 8);
  return (
    <Section
      title={tr('Änderungsprotokoll', 'Change log')}
      footer={tr('Wann an welchem PC Aufträge, Status und Rechnungen geändert wurden. Einträge lassen sich nicht löschen.', 'When and on which PC orders, status and invoices were changed. Entries cannot be deleted.')}>
      <Card>
        {liste.length === 0 ? <Row label={tr('Noch keine Einträge', 'No entries yet')} tone="muted" /> : null}
        {zeigen.map((e, i) => (
          <ProtokollZeile key={i} e={e} />
        ))}
        {liste.length > 8 && !alle ? <Row label={tr(`Alle ${liste.length} zeigen`, `Show all ${liste.length}`)} tone="accent" onPress={() => setAlle(true)} /> : null}
      </Card>
    </Section>
  );
}

export function ProtokollZeile({ e }: { e: ProtokollEintrag }) {
  const d = new Date(e.am);
  const zeit = `${date(e.am.slice(0, 10))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return <Row label={`${e.nr !== null ? tr(`Nr. ${e.nr}: `, `No. ${e.nr}: `) : ''}${e.text}`} sub={`${zeit} · ${e.pc}`} tone="muted" />;
}

/** Kurztext einer Gebühr für Auswahllisten */
export const gebuehrText = (g: Gebuehr) => [g.prozent ? pct(g.prozent, 2) : '', g.fest ? `+ ${geld(num(g.fest, 2))}` : ''].filter(Boolean).join(' ') || tr('keine Gebühr', 'no fee');

