import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Platform, Switch } from 'react-native';

import { BambuBegleiter } from '@/components/bambu-begleiter';
import { Tagessicherungen } from '@/components/daten-schutz';
import { EilUndBelegung, ERechnungDaten, Export, Gebuehren, ModusUndFunktionen, Protokoll, Staffelpreise, useFunktion } from '@/components/gewerbe';
import { FehlerHilfeListe } from '@/components/fehlerhilfe';
import { MwstAbschnitt } from '@/components/mwst-abschnitt';
import { Briefpapier } from '@/components/briefpapier';
import { Speicherort } from '@/components/speicherort';
import { SlicerOrdner } from '@/components/slicer-ordner';
import { openLink } from '@/components/stock';
import { useUpdate } from '@/components/update-hinweis';
import { Card, NumField, PctField, Row, Screen, Section, SelectField, TextField } from '@/components/ui';
import { C } from '@/constants/theme';
import { confirm, info } from '@/lib/confirm';
import { desktop } from '@/lib/desktop';
import { useEinfuehrung, WEITERGABE } from '@/lib/edition';
import { anzeige, cur, SPRACHEN, tr, waehrungOptionen, type Sprache } from '@/lib/i18n';
import { seedData } from '@/lib/seed';
import { ProgrammOptionen } from '@/components/programm-optionen';
import { auftragsJahr, dataOf, erledigt, today, useStore } from '@/lib/store';
import { ABBUCHEN_BEI, KLASSEN, SLICER, SLICER_NAME, type AbbuchenBei, type Data, type Slicer } from '@/lib/types';

export default function Einstellungen() {
  const s = useStore((x) => x.settings);
  const setSettings = useStore((x) => x.setSettings);
  const replaceAll = useStore((x) => x.replaceAll);
  const einfuehrungOffen = useEinfuehrung((x) => x.offen);
  const setEinfuehrung = useEinfuehrung((x) => x.setOffen);
  const orders = useStore((x) => x.orders);
  const mwstAn = useFunktion('mwst');
  // Installierte Slicer (nur Windows-Programm)
  const [installiert, setInstalliert] = useState<Slicer[] | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [suche, setSuche] = useState(false);
  const [fehlerhilfe, setFehlerhilfe] = useState(false);
  const zeigeUpdate = useUpdate((x) => x.zeigen);
  /** Öffentliche Fassung: im Programm nach Updates suchen, ältere Programme öffnen die Download-Seite */
  const nachUpdateSuchen = async () => {
    if (!desktop?.updatePruefen) return openLink('https://github.com/SimonKronenberger/SlicERP/releases/latest');
    setSuche(true);
    const u = await desktop.updatePruefen();
    setSuche(false);
    if (u) zeigeUpdate(u, true);
    else info(tr('Kein Update', 'No update'), tr(`Du hast die neueste Version (${version ?? '?'}).`, `You have the latest version (${version ?? '?'}).`));
  };
  useEffect(() => {
    desktop?.slicers().then(setInstalliert);
    desktop?.version?.().then(setVersion);
  }, []);
  // Jahre mit erledigten, noch nicht archivierten Aufträgen
  const offeneJahre = [...orders.filter((o) => erledigt(o) && !o.archiv).reduce((m, o) => {
    const j = auftragsJahr(o) ?? new Date().getFullYear(); // ohne Datum: beim aktuellen Jahr
    m.set(j, (m.get(j) ?? 0) + 1);
    return m;
  }, new Map<number, number>())].sort((a, b) => b[0] - a[0]);
  const archiviert = orders.filter((o) => o.archiv).length;
  // Neuaufbau der Felder nach Import/Reset
  const [rev, setRev] = useState(0);
  const tage = tr('Tage', 'days');

  const backup = async () => {
    const json = JSON.stringify(dataOf(useStore.getState()), null, 2);
    const name = `SlicERP ${tr('Sicherung', 'Backup')} ${today()}.json`;
    if (Platform.OS === 'web') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = name;
      a.click();
      return;
    }
    const f = new File(Paths.cache, name);
    if (f.exists) f.delete();
    f.create();
    f.write(json);
    await Sharing.shareAsync(f.uri, { UTI: 'public.json', mimeType: 'application/json', dialogTitle: name });
  };

  const restore = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
      if (res.canceled) return;
      const asset = res.assets[0];
      const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
      const d = JSON.parse(text) as Data;
      if (!d || typeof d !== 'object' || !d.version || !Array.isArray(d.orders) || !Array.isArray(d.materials) || !d.settings || typeof d.settings !== 'object') throw new Error(tr('Keine gültige Sicherung.', 'Not a valid backup.'));
      confirm(
        tr('Sicherung laden?', 'Load backup?'),
        tr(
          `${d.orders.length} Aufträge, ${d.materials.length} Materialien. Alle aktuellen Daten werden ersetzt.`,
          `${d.orders.length} orders, ${d.materials.length} materials. All current data will be replaced.`,
        ),
        () => {
          replaceAll(d);
          setRev((r) => r + 1);
        },
        tr('Laden', 'Load'),
      );
    } catch (e: any) {
      info(tr('Laden fehlgeschlagen', 'Loading failed'), e?.message ?? String(e));
    }
  };

  const slicer = s.slicer ?? 'bambu';

  return (
    <Screen key={`${rev}-${einfuehrungOffen}`}>
      <Section
        title={tr('Sprache & Währung', 'Language & currency')}
        footer={tr(
          'Die Währung ist nur das Zeichen bei allen Beträgen, es wird nichts umgerechnet.',
          'The currency is only the symbol shown with all amounts, nothing is converted.',
        )}
      >
        <Card>
          <SelectField label={tr('Sprache', 'Language')} value={s.sprache ?? 'de'} options={SPRACHEN.map((x) => ({ value: x.value, label: x.label }))} onChange={(v) => setSettings({ sprache: v as Sprache })} />
          <SelectField label={tr('Währung', 'Currency')} value={s.waehrung ?? 'EUR'} options={waehrungOptionen()} onChange={(v) => setSettings({ waehrung: v })} />
        </Card>
      </Section>

      <ModusUndFunktionen />

      {desktop ? (
        <Section
          title="Slicer"
          footer={tr(
            'Der Knopf oben in der Auftragsliste startet diesen Slicer. Exporte und Drucke aus Bambu Studio und OrcaSlicer werden immer beide erkannt.',
            'The button at the top of the order list starts this slicer. Exports and prints from Bambu Studio and OrcaSlicer are always both detected.',
          )}
        >
          <Card>
            <SelectField
              label={tr('Mein Slicer', 'My slicer')}
              value={slicer}
              options={SLICER.map((x) => ({
                value: x,
                label: installiert && !installiert.includes(x) ? `${SLICER_NAME[x]} ${tr('(nicht gefunden)', '(not found)')}` : SLICER_NAME[x],
              }))}
              onChange={(v) => setSettings({ slicer: v as Slicer })}
            />
          </Card>
        </Section>
      ) : null}
      {desktop ? <SlicerOrdner /> : null}

      <Section title={tr('Kalkulation', 'Calculation')}>
        <Card>
          <NumField label={tr('Strompreis', 'Electricity price')} value={s.strompreis} onChange={(v) => setSettings({ strompreis: v ?? 0 })} unit={`${cur()}/kWh`} />
          <NumField label={tr('Stundenlohn Rüsten / Nacharbeit', 'Hourly wage setup / post-processing')} value={s.lohnRuesten} onChange={(v) => setSettings({ lohnRuesten: v ?? 0 })} unit={`${cur()}/h`} />
          <NumField label={tr('Stundensatz Konstruktion', 'Hourly rate design')} value={s.lohnCAD} onChange={(v) => setSettings({ lohnCAD: v ?? 0 })} unit={`${cur()}/h`} />
          <NumField label={tr('Rüstzeit je Druckplatte', 'Setup time per plate')} value={s.ruestMin} onChange={(v) => setSettings({ ruestMin: v ?? 0 })} unit="min" />
        </Card>
      </Section>

      <Section
        title={tr('Preis', 'Price')}
        footer={tr('Aufschlag auf Extras gilt je Stück für alle Zukaufteile, statt des Standard-Aufschlags.', 'Markup on extras applies per piece to all bought-in parts instead of the standard markup.')}
      >
        <Card>
          <PctField label={tr('Standard-Aufschlag', 'Standard markup')} sub={tr('auf Selbstkosten', 'on cost')} value={s.aufschlag} onChange={(v) => setSettings({ aufschlag: v ?? 0 })} />
          <PctField label={tr('Aufschlag auf Extras', 'Markup on extras')} value={s.aufschlagExtras} onChange={(v) => setSettings({ aufschlagExtras: v ?? 0 })} />
          <NumField label={tr('Mindestpreis je Auftrag', 'Minimum price per order')} sub={tr('ohne Versand', 'without shipping')} value={s.mindestpreis} onChange={(v) => setSettings({ mindestpreis: v ?? 0 })} unit={cur()} />
          <NumField label={tr('Aufrunden auf Schritte von', 'Round up to steps of')} sub={tr('0 = auf den Cent', '0 = to the cent')} value={s.rundung} onChange={(v) => setSettings({ rundung: v ?? 0 })} unit={cur()} />
        </Card>
      </Section>

      <EilUndBelegung />
      <Staffelpreise />
      <Gebuehren />

      {mwstAn ? <MwstAbschnitt /> : null}

      <Section title={tr('Ausschuss-Zuschlag je Materialklasse', 'Waste surcharge per material class')} footer={tr('Annahmen. Passe sie an deine Fehldrucke an.', 'Estimates. Adjust them to your failed prints.')}>
        <Card>
          {KLASSEN.map((k) => (
            <PctField key={k} label={k} value={s.ausschuss[k]} onChange={(v) => setSettings({ ausschuss: { ...s.ausschuss, [k]: v ?? 0 } })} />
          ))}
        </Card>
      </Section>

      <Section
        title={tr('Bestand', 'Stock')}
        footer={tr(
          'Gilt für Filament, Extras mit Lagerbestand und die Stundenzähler von Düsen und Platten. Eigenbedarf zählt immer. Bei „Auftrag“ wird schon beim Drucken abgezogen, sonst erst bei „Bezahlt“. Zurück auf Angebot oder Abgelehnt bucht wieder zurück. Fehldrucke werden sofort abgebucht.',
          'Applies to filament, extras with stock and the hour counters of nozzles and plates. Own use always counts. With “Order” stock is booked out when printing, otherwise only at “Paid”. Going back to Quote or Declined books it back. Failed prints are booked out immediately.',
        )}
      >
        <Card>
          <SelectField
            label={tr('Abbuchen ab Status', 'Book out from status')}
            value={s.abbuchenBei}
            options={ABBUCHEN_BEI.map((v) => ({ value: v, label: anzeige(v) }))}
            onChange={(v) => setSettings({ abbuchenBei: v as AbbuchenBei })}
          />
          <NumField label={tr('Mindestbestand', 'Minimum stock')} sub={tr('Warnung je Material, wenn weniger frei ist', 'warning per material when less is free')} value={s.warnGramm} onChange={(v) => setSettings({ warnGramm: v ?? 0 })} unit="g" />
        </Card>
      </Section>

      <Section
        title={tr('Filamentmanager', 'Filament manager')}
        footer={tr(
          'Für alle, die auch Rollen anderer verdrucken (z. B. vom Kunden gestellt). Fremde Rollen stehen getrennt, zählen nicht zum Bestand und werden beim Abbuchen nur genommen, wenn du sie im Auftrag ausdrücklich wählst. Die Namen kannst du frei vergeben. Bezahlung mit Filamentrolle: im Auftrag unter Bezahlung, der Wert des Rests wird mit dem Preis verrechnet und die Rolle ist nach „Bezahlt“ deine.',
          'For anyone who also prints other people’s spools (e.g. supplied by a customer). Third-party spools are listed separately, do not count towards stock and are only used when you pick them explicitly in the order. You can name both groups freely. Payment with a filament spool: in the order under Payment, the value of the rest is settled against the price and the spool becomes yours once paid.',
        )}>
        <Card>
          <Row
            label={tr('Eigene und fremde Rollen trennen', 'Separate own and third-party spools')}
            value={
              <Switch
                value={!!s.rollenTrennung}
                onValueChange={(v) => setSettings({ rollenTrennung: v })}
                trackColor={{ true: C.accent, false: C.border }}
                thumbColor={C.text}
                {...({ activeThumbColor: C.text } as object)}
              />
            }
          />
          {s.rollenTrennung ? <TextField label={tr('Name eigene', 'Name own')} value={s.rollenEigen ?? ''} onChange={(v) => setSettings({ rollenEigen: v })} placeholder={tr('Eigene Rollen', 'Own spools')} /> : null}
          {s.rollenTrennung ? <TextField label={tr('Name fremde', 'Name third-party')} value={s.rollenFremd ?? ''} onChange={(v) => setSettings({ rollenFremd: v })} placeholder={tr('z. B. Kundenrollen', 'e.g. customer spools')} /> : null}
          <Row
            label={tr('Bezahlung mit Filamentrolle zulassen', 'Allow payment with a filament spool')}
            sub={tr('Kunde bestellt eine Rolle, du druckst und behältst den Rest', 'Customer orders a spool, you print and keep the rest')}
            value={
              <Switch
                value={!!s.rollenBezahlung}
                onValueChange={(v) => setSettings({ rollenBezahlung: v })}
                trackColor={{ true: C.accent, false: C.border }}
                thumbColor={C.text}
                {...({ activeThumbColor: C.text } as object)}
              />
            }
          />
        </Card>
      </Section>

      <Section
        title={tr('Dokumente', 'Documents')}
        footer={tr(
          'Kontakt erscheint unter dem Absender (Anschrift, Telefon, E-Mail). Steuerhinweise wie Kleinunternehmer nur eintragen, wenn sie für dich gelten.',
          'Contact appears below the sender (address, phone, email). Only enter tax notes (e.g. small business exemption) if they apply to you.',
        )}
      >
        <Card>
          <TextField label={tr('Absender', 'Sender')} value={s.absender} onChange={(v) => setSettings({ absender: v })} />
          <TextField label={tr('Kontakt', 'Contact')} value={s.kontakt} onChange={(v) => setSettings({ kontakt: v })} placeholder="optional" multiline />
          <TextField label={tr('Hinweistext', 'Footer note')} value={s.hinweis} onChange={(v) => setSettings({ hinweis: v })} multiline />
          <NumField label={tr('Angebot gültig', 'Quote valid for')} value={s.gueltigTage} onChange={(v) => setSettings({ gueltigTage: v ?? 0 })} unit={tage} />
        </Card>
      </Section>

      {desktop ? <Briefpapier /> : null}

      <Section title={tr('Rechnung', 'Invoice')}>
        <Card>
          <TextField label={tr('Steuerhinweis', 'Tax note')} value={s.rechnungHinweis} onChange={(v) => setSettings({ rechnungHinweis: v })} placeholder="optional" multiline />
          <TextField label={tr('Zahlungsinfo', 'Payment details')} value={s.zahlungsInfo} onChange={(v) => setSettings({ zahlungsInfo: v })} placeholder={tr('z. B. PayPal oder IBAN', 'e.g. PayPal or bank details')} multiline />
          <NumField label={tr('Zahlungsziel', 'Payment term')} value={s.zahlungszielTage} onChange={(v) => setSettings({ zahlungszielTage: v ?? 0 })} unit={tage} />
        </Card>
      </Section>

      <ERechnungDaten />
      <Export />

      <Section
        title={tr('Jahresabschluss', 'Year-end closing')}
        footer={tr(
          `Erledigte Aufträge (Bezahlt, Abgelehnt, Eigenbedarf) eines Jahres wandern ins Archiv. Offene Angebote und Aufträge bleiben in der Liste. In der Auswertung zählen archivierte Aufträge weiter. ${archiviert ? `Im Archiv: ${archiviert} Aufträge.` : ''}`,
          `Completed orders (Paid, Declined, Own use) of a year move to the archive. Open quotes and orders stay in the list. Archived orders still count in the reports. ${archiviert ? `In the archive: ${archiviert} orders.` : ''}`,
        )}>
        <Card>
          {offeneJahre.length === 0 ? (
            <Row label={tr('Nichts abzuschließen', 'Nothing to close')} sub={tr('Keine erledigten Aufträge außerhalb des Archivs', 'No completed orders outside the archive')} tone="muted" />
          ) : null}
          {offeneJahre.map(([jahr, n]) => (
            <Row
              key={jahr}
              label={tr(`${jahr} abschließen`, `Close ${jahr}`)}
              sub={tr(`${n} ${n === 1 ? 'erledigter Auftrag' : 'erledigte Aufträge'} ins Archiv`, `${n} completed ${n === 1 ? 'order' : 'orders'} to the archive`)}
              chevron
              onPress={() =>
                confirm(
                  tr(`Jahr ${jahr} abschließen?`, `Close year ${jahr}?`),
                  tr(
                    `Alle erledigten Aufträge bis einschließlich ${jahr} wandern ins Archiv. Du findest sie in der Auftragsliste unter „Archiv“ und kannst sie jederzeit zurückholen.`,
                    `All completed orders up to and including ${jahr} move to the archive. You find them in the order list under “Archive” and can bring them back at any time.`,
                  ),
                  () => {
                    const count = useStore.getState().jahresabschluss(jahr);
                    info(tr('Jahresabschluss', 'Year-end closing'), tr(`${count} Aufträge archiviert.`, `${count} orders archived.`));
                  },
                  tr('Abschließen', 'Close'),
                )
              }
            />
          ))}
        </Card>
      </Section>

      {desktop ? <BambuBegleiter /> : null}

      <Section
        title={tr('Hilfe', 'Help')}
        footer={tr(
          'Die Einführung erklärt jede Einstellung und den Ablauf im Programm. Deine Werte bleiben dabei erhalten und lassen sich unterwegs ändern.',
          'The introduction explains every setting and the workflow in the program. Your values are kept and can be changed along the way.',
        )}
      >
        <Card>
          <Row label={tr('Einführung starten', 'Start introduction')} sub={tr('Schritt für Schritt durch alle Einstellungen', 'Step by step through all settings')} chevron onPress={() => setEinfuehrung(true)} />
          <Row label={tr('Fehlerhilfe', 'Troubleshooting')} sub={tr('Druckprobleme mit Ursachen und Lösungen', 'Print problems with causes and solutions')} chevron onPress={() => setFehlerhilfe(true)} />
          {version ? <Row label={tr('Version', 'Version')} value={version} /> : null}
          {desktop && WEITERGABE ? (
            <Row
              label={suche ? tr('Suche …', 'Checking …') : tr('Nach neuer Version suchen', 'Check for a new version')}
              sub={tr('Sucht auch beim Start und alle 6 Stunden von selbst auf GitHub', 'Also checks GitHub by itself at start and every 6 hours')}
              chevron
              onPress={nachUpdateSuchen}
            />
          ) : null}
          <ProgrammOptionen oeffentlich={WEITERGABE} />
          {desktop?.fehlerLog ? (
            <Row
              label={tr('Fehlerprotokoll zeigen', 'Show error log')}
              sub={tr('Hänger und Fehler – bei Problemen mitschicken', 'Freezes and errors – send it along when reporting a problem')}
              chevron
              onPress={() => desktop!.fehlerLog!()}
            />
          ) : null}
        </Card>
      </Section>

      {desktop ? <Speicherort /> : null}
      {desktop ? <Tagessicherungen /> : null}
      <Protokoll />

      <Section
        title={tr('Daten', 'Data')}
        footer={
          desktop
            ? WEITERGABE
              ? tr('Die Daten liegen in deinem Ordner Dokumente\\SlicERP (siehe unten links), mit täglicher Sicherung.', 'Your data is stored in Documents\\SlicERP (see bottom left), with a daily backup.')
              : 'Die Daten liegen in OneDrive (siehe unten links), mit täglicher Sicherung.'
            : tr('Alles liegt nur auf diesem Gerät. Sicherung regelmäßig in Dateien/OneDrive ablegen.', 'Everything is stored on this device only. Save a backup to Files/cloud regularly.')
        }>
        <Card>
          <Row label={tr('Sicherung exportieren', 'Export backup')} sub={tr('Sicherungsdatei speichern oder teilen', 'Save or share a backup file')} chevron onPress={backup} />
          <Row label={tr('Sicherung laden', 'Load backup')} sub={tr('ersetzt alle Daten', 'replaces all data')} chevron onPress={restore} />
          {WEITERGABE ? (
            <Row
              label={tr('Alles löschen und neu beginnen', 'Delete everything and start over')}
              sub={tr('Aufträge, Stammdaten und Einstellungen', 'Orders, inventory and settings')}
              tone="red"
              chevron
              onPress={() =>
                confirm(
                  tr('Alles löschen?', 'Delete everything?'),
                  tr(
                    'Alle Aufträge, Kunden, Drucker, Materialien, Extras und Einstellungen werden gelöscht. Danach startet die Einführung neu. Tipp: vorher eine Sicherung exportieren.',
                    'All orders, customers, printers, materials, extras and settings will be deleted. The introduction then starts again. Tip: export a backup first.',
                  ),
                  () => {
                    // Sprache, Währung und Slicer bleiben, damit die Einführung gleich passend startet
                    const { sprache, waehrung, slicer: sl } = useStore.getState().settings;
                    const neu = seedData();
                    replaceAll({ ...neu, settings: { ...neu.settings, sprache, waehrung, slicer: sl } });
                    setRev((r) => r + 1);
                  },
                  tr('Alles löschen', 'Delete everything'),
                )
              }
            />
          ) : (
            <Row
              label="Auf Excel-Stand zurücksetzen"
              sub="Daten aus der Kalkulation vom 26.11.2026"
              tone="red"
              chevron
              onPress={() =>
                confirm('Zurücksetzen?', 'Alle Aufträge, Materialien und Einstellungen werden durch den Excel-Stand ersetzt.', () => {
                  replaceAll(seedData());
                  setRev((r) => r + 1);
                }, 'Zurücksetzen')
              }
            />
          )}
        </Card>
      </Section>
      <FehlerHilfeListe visible={fehlerhilfe} onClose={() => setFehlerhilfe(false)} />
    </Screen>
  );
}
