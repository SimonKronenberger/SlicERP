import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Swatch } from '@/components/farbe';
import { FehldruckSheet } from '@/components/fehldruck-sheet';
import { ProtokollZeile, speichern, useFunktion } from '@/components/gewerbe';
import { auftragCsv, auftragDateiname } from '@/lib/export';
import { Badge, Banner, Button, ButtonRow, Card, Chips, Empty, HeaderButton, Pill, Row, Screen, Section, Segmented, Sheet, TextField } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { druckDaten, ergebnis, filamentKosten, genutzt, grammGesamt, mindestpreisGreift, mitMwst, n, positionen, rabattText } from '@/lib/calc';
import { belegTitel } from '@/lib/doc-html';
import { eRechnungFehlt, eRechnungXml } from '@/lib/erechnung';
import { slotSpule, spulenHex } from '@/lib/filament';
import { date, eur, hours, num, pct } from '@/lib/format';
import { DOCS, exportPdf, type DocType } from '@/lib/pdf';
import { confirm, info } from '@/lib/confirm';
import { desktop } from '@/lib/desktop';
import { problemName } from '@/lib/fehlerhilfe';
import { WEITERGABE } from '@/lib/edition';
import { meldeFehlend, zuExtra, zuMaterial } from '@/lib/goto';
import { anzeige, cur, tr } from '@/lib/i18n';
import { auftragsWarnungen } from '@/lib/stock';
import { auftragsJahr, erledigt, gueltigeRechnung, newOrder, uid, useData, useStore } from '@/lib/store';
import { SLICER_NAME, STATUS, type Beleg, type Status } from '@/lib/types';
import { teilName } from '@/lib/wear';

type Tab = 'uebersicht' | 'rechenweg' | 'daten';

export default function AuftragDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { setStatus, deleteOrder, saveOrder, freeze, deleteFehldruck, setArchiv } = useStore.getState();
  const [tab, setTab] = useState<Tab>('uebersicht');
  const [fehldruck, setFehldruck] = useState(false);
  const [busy, setBusy] = useState<DocType | null>(null);
  const [storno, setStorno] = useState<string | null>(null); // Grund, solange das Storno-Fenster offen ist
  const fRechnungen = useFunktion('rechnungen');
  const fERechnung = useFunktion('erechnung');
  const fProtokoll = useFunktion('protokoll');
  const order = data.orders.find((o) => o.id === id);

  if (!order) return <Empty title={tr('Auftrag nicht gefunden', 'Order not found')} />;
  const r = ergebnis(order, data);
  const ok = r.pruefung === 'OK';
  const pos = positionen(order, data);
  const printer = data.printers.find((p) => p.id === order.druckerId);
  const platte = data.teile.find((t) => t.id === order.platteId);
  const versand = order.versand ?? 0;
  const mwst = mitMwst(r.preisGueltig, r.mwstSatz); // Satz aus dem Ergebnis: festgeschriebene Aufträge behalten ihn
  const slicer = SLICER_NAME[data.settings.slicer ?? 'bambu'];

  const edit = () => {
    if (order.frozen) {
      info(tr('Festgeschrieben', 'Locked'), tr('Bezahlte Aufträge sind festgeschrieben. Zum Ändern den Status zurücksetzen.', 'Paid orders are locked. Change the status back to edit.'));
      return;
    }
    router.push({ pathname: '/bearbeiten', params: { id: order.id } });
  };

  /** Beleg als PDF (bei E-Rechnung mit XML) */
  const belegPdf = async (b: Beleg) => {
    try {
      setBusy('rechnung');
      const xml = fERechnung && desktop ? eRechnungXml(b, useStore.getState() as any, data.settings.waehrung ?? 'EUR') : null;
      await exportPdf('rechnung', order, data, b, xml ? { name: 'factur-x.xml', text: xml, ablage: `${belegTitel(b)} ${b.nr}.xml` } : undefined);
      const fehlt = xml ? eRechnungFehlt(data) : [];
      if (fehlt.length) info(tr('E-Rechnung unvollständig', 'E-invoice incomplete'), tr(`Für eine gültige E-Rechnung fehlt in den Einstellungen noch: ${fehlt.join(', ')}.`, `For a valid e-invoice, settings are still missing: ${fehlt.join(', ')}.`));
    } catch (e: any) {
      info(tr('PDF fehlgeschlagen', 'PDF failed'), e?.message ?? String(e));
    } finally {
      setBusy(null);
    }
  };

  const pdf = async (type: DocType) => {
    if (!ok) return info(tr('Kein PDF', 'No PDF'), tr(`Auftrag ist unvollständig: ${r.pruefung}`, `Order is incomplete: ${r.pruefung}`));
    // Rechnungsnummern an: gültige Rechnung erneut drucken oder eine neue ausstellen
    if (type === 'rechnung' && fRechnungen) {
      const alt = gueltigeRechnung(order);
      if (alt) return belegPdf(alt);
      if (pos.druckNegativ) return info(tr('Keine Rechnung', 'No invoice'), tr('Der vereinbarte Preis deckt Extras und Versand nicht.', 'The agreed price does not cover extras and shipping.'));
      return confirm(
        tr('Rechnung ausstellen?', 'Issue invoice?'),
        tr(
          'Die Rechnung bekommt die nächste fortlaufende Nummer und bleibt danach unverändert, auch wenn du den Auftrag änderst. Korrigieren lässt sie sich nur über ein Storno.',
          'The invoice gets the next consecutive number and stays unchanged afterwards, even if you edit the order. It can only be corrected by cancelling it.',
        ),
        () => {
          const b = useStore.getState().rechnungAusstellen(order.id);
          if (b) belegPdf(b);
        },
        tr('Ausstellen', 'Issue'),
      );
    }
    if (type !== 'kalkulation' && pos.druckNegativ) return info(tr('Kein PDF', 'No PDF'), tr('Der vereinbarte Preis deckt Extras und Versand nicht.', 'The agreed price does not cover extras and shipping.'));
    try {
      setBusy(type);
      await exportPdf(type, order, data);
    } catch (e: any) {
      info(tr('PDF fehlgeschlagen', 'PDF failed'), e?.message ?? String(e));
    } finally {
      setBusy(null);
    }
  };
  const gueltig = gueltigeRechnung(order);
  const dd = druckDaten(order, data);

  const changeStatus = (s: Status) => {
    if (s === order.status) return;
    if (order.frozen && s !== 'Bezahlt') {
      confirm(
        tr('Festschreibung aufheben?', 'Unlock order?'),
        tr('Der Auftrag rechnet dann wieder mit den aktuellen Preisen aus Material und Einstellungen.', 'The order will then be calculated again with the current material prices and settings.'),
        () => meldeFehlend(setStatus(order.id, s)),
      );
      return;
    }
    meldeFehlend(setStatus(order.id, s));
  };

  const duplicate = () => {
    const { id: _id, nr: _nr, ...rest } = order;
    const copy = newOrder(data, {
      ...rest,
      datum: newOrder(data).datum,
      status: 'Angebot',
      bezahltAm: null,
      frozen: null,
      abgebucht: null,
      extrasAbgebucht: null,
      fehldrucke: [],
      archiv: null,
      belege: [],
      sammelId: undefined,
      extras: order.extras.map((e) => ({ ...e, id: uid() })),
      posten: order.posten?.map((p) => ({ ...p, id: uid() })),
    });
    saveOrder(copy);
    router.replace({ pathname: '/auftrag/[id]', params: { id: copy.id } });
  };

  const pdfOrt = desktop
    ? WEITERGABE
      ? tr('PDFs landen in deinem Ordner Dokumente › SlicERP › PDF und öffnen sich direkt.', 'PDFs are saved to Documents › SlicERP › PDF and open right away.')
      : 'PDFs landen in OneDrive unter 3D-Druck › Kalkulation › Angebote und öffnen sich direkt.'
    : tr('Das PDF öffnet das Teilen-Menü: in Dateien sichern, per Mail oder Messenger senden.', 'The PDF opens the share menu: save to Files, send by mail or messenger.');
  const abbuchStatus = data.settings.abbuchenBei === 'Auftrag' ? tr('„Auftrag“, ', '“Order”, ') : '';

  return (
    <>
      <Stack.Screen options={{ title: tr(`Auftrag ${order.nr}`, `Order ${order.nr}`), headerRight: () => <HeaderButton title={tr('Bearbeiten', 'Edit')} onPress={edit} /> }} />
      <Screen>
        {/* Kopf */}
        <View style={styles.hero}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: S.md }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.heroTitle}>{order.teil || tr('Ohne Bezeichnung', 'Untitled')}</Text>
              <Text style={styles.heroSub} onPress={order.kundeId ? () => router.push({ pathname: '/stammdaten/kunde', params: { id: order.kundeId } }) : undefined}>
                {order.kunde || tr('Kein Kunde', 'No customer')}
                {order.datum ? `  ·  ${date(order.datum)}` : ''}
              </Text>
            </View>
            <Badge status={order.status} />
          </View>
          {ok ? (
            <View style={styles.priceRow}>
              <View>
                <Text style={styles.price}>{eur(r.preisGueltig)}</Text>
                <Text style={styles.priceSub}>
                  {typeof order.vereinbart === 'number' ? tr('Vereinbarter Preis', 'Agreed price') : tr('Preisvorschlag', 'Suggested price')}
                  {versand > 0 ? tr(' inkl. Versand', ' incl. shipping') : ''}
                  {mwst.satz > 0 ? tr(`, netto · ${eur(mwst.brutto)} brutto`, `, net · ${eur(mwst.brutto)} gross`) : ''}
                </Text>
              </View>
              {(order.stueck ?? 1) > 1 ? (
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.priceSmall}>{eur(r.preisStueck)}</Text>
                  <Text style={styles.priceSub}>{tr(`je Stück (${num(order.stueck)} Stk.)`, `each (${num(order.stueck)} pcs)`)}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
          {order.frozen || order.archiv ? (
            <View style={{ flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' }}>
              {order.frozen ? <Pill text={tr(`Festgeschrieben am ${date(order.frozen.am)}`, `Locked on ${date(order.frozen.am)}`)} color={C.green} bg={C.greenSoft} /> : null}
              {order.archiv ? <Pill text={tr(`Archiv ${order.archiv}`, `Archive ${order.archiv}`)} color={C.text2} bg={C.cardHigh} /> : null}
            </View>
          ) : null}
        </View>

        {!ok ? <Banner text={tr(`Prüfung: ${r.pruefung}. Ohne vollständige Daten wird kein Preis gerechnet.`, `Check: ${r.pruefung}. Without complete data no price is calculated.`)} /> : null}
        {ok && pos.druckNegativ ? <Banner text={tr('Achtung: Der vereinbarte Preis ist niedriger als Extras und Versand zusammen.', 'Attention: the agreed price is lower than extras and shipping combined.')} /> : null}
        {order.archiv || erledigt(order) // erledigt: schon abgebucht, abgelehnt oder Altbestand – keine Bestandswarnung mehr
          ? null
          : auftragsWarnungen(order, data)
              .filter((w) => !w.soft)
              .map((w) => <Banner key={w.art + w.id} text={w.text} onPress={() => (w.art === 'extra' ? zuExtra(w.id) : zuMaterial(w.id))} hint={tr(`Öffnet ${w.name}`, `Opens ${w.name}`)} />)}

        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'uebersicht', label: tr('Übersicht', 'Overview') },
            { value: 'rechenweg', label: tr('Rechenweg', 'Calculation') },
            { value: 'daten', label: tr('Daten', 'Details') },
          ]}
        />

        {tab === 'uebersicht' && (
          <>
            <Section title={tr('Status', 'Status')}>
              <Chips<Status> value={order.status} onChange={changeStatus} options={STATUS.map((s) => ({ value: s, label: anzeige(s) }))} />
              {order.status === 'Bezahlt' && !order.frozen && ok ? <Button title={tr('Jetzt festschreiben', 'Lock now')} kind="secondary" onPress={() => freeze(order.id)} /> : null}
            </Section>

            <Section
              title={tr('Fehldrucke', 'Failed prints')}
              right={<Button title={tr('+ Fehldruck', '+ Failed print')} kind="ghost" small onPress={() => setFehldruck(true)} />}
              footer={tr(
                'Filament wird sofort vom Bestand abgebucht, die Zeit läuft auf Düse und Druckplatte. Tippen zum Löschen (bucht zurück).',
                'Filament is deducted from stock right away, the time counts towards nozzle and build plate. Tap to delete (puts it back).',
              )}>
              <Card>
                {order.fehldrucke.length === 0 ? <Row label={tr('Keine Fehldrucke', 'No failed prints')} tone="muted" /> : null}
                {order.fehldrucke.map((f) => (
                  <Row
                    key={f.id}
                    label={`${date(f.datum)} · ${num(grammGesamt(f.filamente), 0)} g${f.minuten ? ` · ${num(f.minuten)} min` : ''}`}
                    sub={[problemName(f.ursache), f.notiz || f.filamente.map((x) => data.materials.find((m) => m.id === x.materialId)?.name).filter(Boolean).join(', ')].filter(Boolean).join(' · ') || undefined}
                    value={`− ${eur(filamentKosten(f.filamente, data.materials))}`}
                    tone="red"
                    onPress={() =>
                      confirm(tr('Fehldruck löschen?', 'Delete failed print?'), tr('Das Filament wird auf die Spulen zurückgebucht.', 'The filament is put back on the spools.'), () => deleteFehldruck(order.id, f.id), tr('Löschen', 'Delete'))
                    }
                  />
                ))}
              </Card>
            </Section>

            <Section title={tr('Dokumente', 'Documents')} footer={pdfOrt}>
              <Card>
                {DOCS.map((d) => (
                  <Row
                    key={d.type}
                    label={busy === d.type ? `${d.label} …` : d.label}
                    sub={
                      d.type === 'kalkulation'
                        ? tr('Rechenweg, nur für dich', 'Calculation, just for you')
                        : d.type === 'rechnung' && fRechnungen
                          ? gueltig
                            ? tr(`${gueltig.nr} vom ${date(gueltig.datum)} (ausgestellt)`, `${gueltig.nr} of ${date(gueltig.datum)} (issued)`)
                            : tr('noch nicht ausgestellt, bekommt die nächste Nummer', 'not issued yet, gets the next number')
                          : `${d.prefix}-${order.nr}`
                    }
                    chevron
                    onPress={() => pdf(d.type)}
                  />
                ))}
              </Card>
            </Section>

            {fRechnungen && order.belege?.length ? (
              <Section
                title={tr('Rechnungen und Stornos', 'Invoices and cancellations')}
                footer={tr(
                  'Ausgestellte Belege bleiben unverändert. Zum Korrigieren die Rechnung stornieren und danach eine neue ausstellen.',
                  'Issued documents stay unchanged. To correct one, cancel the invoice and then issue a new one.',
                )}>
                <Card>
                  {[...order.belege].reverse().map((b) => (
                    <Row
                      key={b.nr}
                      label={`${belegTitel(b)} ${b.nr}`}
                      sub={[date(b.datum), b.bezug ? tr(`zu ${b.bezug}`, `for ${b.bezug}`) : '', b.storniert ? tr('storniert', 'cancelled') : '', b.grund ?? ''].filter(Boolean).join(' · ')}
                      value={eur(b.netto)}
                      tone={b.art === 'storno' || b.storniert ? 'muted' : 'default'}
                      chevron
                      onPress={() => belegPdf(b)}
                    />
                  ))}
                </Card>
                {gueltig ? <Button title={tr(`${gueltig.nr} stornieren …`, `Cancel ${gueltig.nr} …`)} kind="secondary" onPress={() => setStorno('')} /> : null}
              </Section>
            ) : null}

            {desktop && order.datei ? (
              <Section title={tr('Slicer-Datei', 'Slicer file')} footer={order.datei}>
                <ButtonRow>
                  <Button
                    title={tr(`In ${slicer} öffnen`, `Open in ${slicer}`)}
                    kind="secondary"
                    onPress={async () => {
                      if (!(await desktop!.openInSlicer(order.datei!, data.settings.slicer))) info(tr('Datei nicht gefunden', 'File not found'), order.datei!);
                    }}
                  />
                  <Button title={tr('Im Ordner zeigen', 'Show in folder')} kind="ghost" onPress={() => desktop!.showInFolder(order.datei!)} />
                </ButtonRow>
              </Section>
            ) : null}

            {ok && (
              <Section title={tr('Was bringt der Auftrag?', 'What does the order earn?')}>
                <Card>
                  <Row
                    label={tr('Gesamtsumme', 'Total')}
                    sub={mwst.satz > 0 ? tr(`zahlt der Kunde, netto · ${eur(mwst.brutto)} brutto`, `paid by the customer, net · ${eur(mwst.brutto)} gross`) : tr('zahlt der Kunde', 'paid by the customer')}
                    value={eur(r.preisGueltig)}
                    tone="accent"
                    bold
                  />
                  <Row
                    label={tr('Geldausgaben', 'Cash costs')}
                    sub={tr('Material, Strom (mit Ausschuss), Extras, Versand', 'Material, power (with waste), extras, shipping') + (n(r.postenEK) > 0 ? tr(', Einkauf Positionen', ', line item purchases') : '') + (n(r.gebuehr) > 0 ? tr(`, Gebühr ${r.gebuehrName ?? ''} ${eur(n(r.gebuehr))}`, `, fee ${r.gebuehrName ?? ''} ${eur(n(r.gebuehr))}`) : '')}
                    value={eur(r.geldausgaben)}
                  />
                  {typeof r.sachwert === 'number' ? (
                    <Row
                      label={tr('Restfilament als Bezahlung', 'Leftover filament as payment')}
                      sub={tr('Wert des Rests der Kundenrolle, der bei dir bleibt; zählt als Einnahme', 'value of the rest of the customer spool you keep; counts as income')}
                      value={eur(r.sachwert)}
                      tone="green"
                    />
                  ) : null}
                  <Row label={tr('Bleibt in der Kasse', 'Left in the till')} sub={tr('Bezahlt Drucker und deine Zeit', 'Pays for the printer and your time')} value={eur(r.kasse)} tone={r.kasse >= 0 ? 'green' : 'red'} bold />
                  <Row label={tr('Gewinn nach Lohn & Maschine', 'Profit after labour & machine')} value={eur(r.gewinn)} tone={r.gewinn >= 0 ? 'green' : 'red'} />
                  <Row label={tr('Echter Stundenlohn', 'Real hourly rate')} sub={tr('Kasse je Arbeitsstunde', 'Till per working hour')} value={r.arbeitH > 0 ? eur(r.kasse / r.arbeitH) : '–'} />
                  <Row label={tr('Schmerzgrenze', 'Break-even')} sub={tr('Darunter zahlst du drauf (inkl. Versand)', 'Below this you lose money (incl. shipping)')} value={eur(r.selbstkosten + versand)} tone="muted" />
                </Card>
              </Section>
            )}

            <Section title={tr('Aktionen', 'Actions')}>
              <ButtonRow>
                <Button title={tr('Duplizieren', 'Duplicate')} kind="secondary" onPress={duplicate} />
                <Button title={tr('Exportieren', 'Export')} kind="secondary" onPress={() => speichern(auftragDateiname(order), auftragCsv(order, data))} />
                {order.archiv ? (
                  <Button title={tr('Aus Archiv holen', 'Restore from archive')} kind="secondary" onPress={() => setArchiv(order.id, null)} />
                ) : erledigt(order) ? (
                  <Button title={tr('Archivieren', 'Archive')} kind="secondary" onPress={() => setArchiv(order.id, auftragsJahr(order) ?? new Date().getFullYear())} />
                ) : null}
                <Button
                  title={tr('Löschen', 'Delete')}
                  kind="danger"
                  onPress={() =>
                    order.belege?.length
                      ? info(
                          tr('Auftrag hat Rechnungen', 'Order has invoices'),
                          tr(
                            `Zu diesem Auftrag gibt es ausgestellte Belege (${order.belege.map((b) => b.nr).join(', ')}). Sie müssen aufbewahrt werden und ihre Nummern dürfen nicht neu vergeben werden, deshalb lässt sich der Auftrag nicht löschen. Stornieren und archivieren geht.`,
                            `This order has issued documents (${order.belege.map((b) => b.nr).join(', ')}). They must be kept and their numbers must not be reused, so the order cannot be deleted. You can cancel and archive it.`,
                          ),
                        )
                      : confirm(
                      tr('Auftrag löschen?', 'Delete order?'),
                      tr(
                        `Nr. ${order.nr} „${order.teil}“ wird entfernt.${order.abgebucht?.length ? ' Abgebuchtes Filament kommt zurück auf die Spulen.' : ''}`,
                        `No. ${order.nr} “${order.teil}” will be removed.${order.abgebucht?.length ? ' Deducted filament goes back on the spools.' : ''}`,
                      ),
                      () => {
                        router.back();
                        deleteOrder(order.id);
                      },
                    )
                  }
                />
              </ButtonRow>
            </Section>
          </>
        )}

        {tab === 'rechenweg' &&
          (ok ? (
            <>
              <Section title={tr('Selbstkosten', 'Cost')}>
                <Card>
                  <Row
                    label="Material"
                    sub={n(r.fremdGramm) > 0 ? tr(`Gramm × ${cur()} je kg, ohne ${num(n(r.fremdGramm), 0)} g von fremden Rollen (kosten dich nichts)`, `Grams × ${cur()} per kg, without ${num(n(r.fremdGramm), 0)} g from third-party spools (free for you)`) : tr(`Gramm × ${cur()} je kg`, `Grams × ${cur()} per kg`)}
                    value={eur(r.material)}
                  />
                  <Row label={tr('Strom', 'Power')} sub={tr('Druckzeit × Leistung × Strompreis', 'Print time × power draw × electricity price')} value={eur(r.strom)} />
                  <Row label={tr('Maschine', 'Machine')} sub={tr('Druckzeit × Maschinensatz', 'Print time × machine rate')} value={eur(r.maschine)} />
                  <Row label={tr('Ausschuss', 'Waste')} sub={tr('Zuschlag für Fehldrucke', 'Surcharge for failed prints')} value={eur(r.ausschuss)} />
                  <Row label={tr('Arbeit', 'Labour')} sub={tr('Rüsten, Nacharbeit, Konstruktion', 'Setup, post-processing, design')} value={eur(r.arbeit)} />
                  <Row label="Extras" sub={tr('Einkauf', 'Purchase')} value={eur(r.extrasEK)} />
                  <Row label={tr('Selbstkosten', 'Cost')} value={eur(r.selbstkosten)} bold />
                </Card>
              </Section>
              <Section title={tr('Preis', 'Price')}>
                <Card>
                  <Row label={tr('Aufschlag auf den Druck', 'Markup on the print')} value={pct(r.aufschlag)} sub={typeof order.aufschlag === 'number' ? tr('individuell', 'custom') : tr('Standard', 'default')} />
                  <Row
                    label={tr(`Aufschlag in ${cur()}`, `Markup in ${cur()}`)}
                    sub={tr(`davon an Extras: ${eur(r.extrasVK - r.extrasEK)}`, `of which on extras: ${eur(r.extrasVK - r.extrasEK)}`)}
                    value={eur((r.selbstkosten - r.extrasEK) * r.aufschlag + r.extrasVK - r.extrasEK)}
                  />
                  {typeof r.preisBerechnet === 'number' ? (
                    <Row
                      label={tr('Berechnet nach Aufschlag', 'Calculated after markup')}
                      sub={mindestpreisGreift(r) ? tr('liegt unter dem Mindestpreis', 'below the minimum price') : tr('Selbstkosten + Aufschlag, vor dem Aufrunden', 'cost + markup, before rounding up')}
                      value={eur(r.preisBerechnet)}
                      tone={mindestpreisGreift(r) ? 'muted' : 'default'}
                    />
                  ) : null}
                  <Row
                    label={tr('Preisvorschlag', 'Suggested price')}
                    sub={
                      mindestpreisGreift(r)
                        ? tr(`ohne Versand, auf den Mindestpreis angehoben (+ ${eur(r.preisVorschlag - r.preisBerechnet!)})`, `without shipping, raised to the minimum price (+ ${eur(r.preisVorschlag - r.preisBerechnet!)})`)
                        : tr('ohne Versand, gerundet, mind. Mindestpreis', 'without shipping, rounded, at least the minimum price')
                    }
                    value={eur(r.preisVorschlag)}
                  />
                  {n(r.eil) > 0 ? <Row label={tr('darin Eilzuschlag', 'including rush surcharge')} sub={tr(`${pct(n(order.eilZuschlag))} auf den Druck`, `${pct(n(order.eilZuschlag))} on the print`)} value={eur(n(r.eil))} /> : null}
                  {n(r.belegung) > 0 ? <Row label={tr('darin Belegungskosten', 'including occupancy fee')} sub={tr('fester Betrag, ohne Aufschlag', 'fixed amount, no markup')} value={eur(n(r.belegung))} /> : null}
                  {typeof r.postenVK === 'number' ? <Row label={tr('darin weitere Positionen', 'including further line items')} sub={tr(`Einkauf ${eur(n(r.postenEK))}`, `purchase ${eur(n(r.postenEK))}`)} value={eur(r.postenVK)} /> : null}
                  {n(r.staffel) > 0 ? <Row label={tr('Staffelpreis', 'Volume price')} sub={tr(`${pct(n(r.staffelAnteil))} ab ${num(order.stueck)} Stück`, `${pct(n(r.staffelAnteil))} from ${num(order.stueck)} pieces`)} value={`− ${eur(n(r.staffel))}`} /> : null}
                  {n(r.rabatt) > 0 ? <Row label={rabattText(order.rabatt)} sub={tr('auf den Preisvorschlag', 'on the suggested price')} value={`− ${eur(n(r.rabatt))}`} /> : null}
                  {n(r.anrechnung) > 0 ? <Row label={tr('Verrechnet mit Filamentrolle', 'Settled with filament spool')} sub={tr('der Kunde zahlt so viel weniger', 'the customer pays this much less')} value={`− ${eur(n(r.anrechnung))}`} /> : null}
                  <Row label={tr('Versand', 'Shipping')} sub={tr('ohne Aufschlag durchgereicht', 'passed on without markup')} value={eur(versand)} />
                  <Row
                    label={tr('Preis gültig', 'Valid price')}
                    sub={typeof order.vereinbart === 'number' ? tr('vereinbarter Preis', 'agreed price') : n(r.rabatt) > 0 ? tr('Vorschlag − Rabatt + Versand', 'suggestion − discount + shipping') : tr('Vorschlag + Versand', 'suggestion + shipping')}
                    value={eur(r.preisGueltig)}
                    bold
                    tone="accent"
                  />
                  {mwst.satz > 0 ? (
                    <>
                      <Row label={tr(`MwSt. ${pct(mwst.satz)}`, `VAT ${pct(mwst.satz)}`)} sub={tr('auf den gültigen Preis', 'on the valid price')} value={eur(mwst.mwst)} />
                      <Row label={tr('Preis brutto', 'Gross price')} sub={tr('zahlt der Kunde', 'paid by the customer')} value={eur(mwst.brutto)} bold />
                    </>
                  ) : null}
                  <Row label={tr('Preis je Stück', 'Price each')} value={eur(r.preisStueck)} />
                  {n(r.gebuehr) > 0 ? <Row label={tr(`Gebühr ${r.gebuehrName ?? ''}`, `Fee ${r.gebuehrName ?? ''}`)} sub={tr('vom Bruttopreis, zählt als Geldausgabe', 'of the gross price, counts as a cash cost')} value={`− ${eur(n(r.gebuehr))}`} tone="red" /> : null}
                </Card>
              </Section>
              {r.extras.length > 0 && (
                <Section title={tr('Extras im Einzelnen', 'Extras in detail')}>
                  <Card>
                    {r.extras.map((l, i) => (
                      <Row
                        key={i}
                        label={l.name}
                        sub={tr(`${num(l.menge)} × ${eur(l.einkaufStueck)} Einkauf, ${eur(l.verkaufStueck)} Verkauf`, `${num(l.menge)} × ${eur(l.einkaufStueck)} purchase, ${eur(l.verkaufStueck)} sale`)}
                        value={eur(l.einkaufSumme)}
                      />
                    ))}
                  </Card>
                </Section>
              )}
            </>
          ) : (
            <Empty title={tr('Noch kein Rechenweg', 'No calculation yet')} text={r.pruefung} />
          ))}

        {tab === 'daten' && (
          <>
            <Section title={tr('Druck', 'Print')}>
              <Card>
                <Row label={tr('Drucker', 'Printer')} value={printer?.name ?? '–'} />
                {order.duesen.map((tid, i) => {
                  const t = data.teile.find((x) => x.id === tid);
                  const label = order.duesen.length > 1 ? (i === 0 ? tr('Hauptdüse', 'Main nozzle') : tr('Nebendüse', 'Second nozzle')) : tr('Düse', 'Nozzle');
                  return <Row key={tid} label={label} value={t ? teilName(t) : tr('gelöscht', 'deleted')} />;
                })}
                {platte ? <Row label={tr('Druckplatte', 'Build plate')} value={teilName(platte)} /> : null}
                {genutzt(order.filamente).map((f, i) => {
                  const m = data.materials.find((x) => x.id === f.materialId);
                  const sp = slotSpule(m, f.spoolId);
                  return (
                    <Row
                      key={i}
                      left={<Swatch hex={spulenHex(m, sp)} size={20} />}
                      label={`Slot ${i + 1}`}
                      sub={m ? [m.name, sp?.farbe, f.ams ? `AMS ${f.ams}` : ''].filter(Boolean).join(' · ') : tr('Material fehlt', 'Material missing')}
                      value={`${num(f.gramm)} g`}
                    />
                  );
                })}
                <Row
                  label={tr('Druckzeit', 'Print time')}
                  sub={dd.gruppe ? tr(`Anteil am Sammeldruck „${dd.gruppe.name}“: ${pct(dd.anteil ?? 1)} nach Gewicht, Rüsten 1/${dd.mitglieder}`, `Share of batch “${dd.gruppe.name}”: ${pct(dd.anteil ?? 1)} by weight, setup 1/${dd.mitglieder}`) : undefined}
                  value={hours(dd.druckH)}
                />
                <Row label={tr('Stück', 'Quantity')} value={num(order.stueck) || '1'} />
                <Row label={tr('Druckplatten', 'Plates')} value={num(order.platten) || '1'} />
              </Card>
            </Section>
            <Section title={tr('Arbeit & Preis', 'Labour & price')}>
              <Card>
                <Row label={tr('Nacharbeit', 'Post-processing')} value={order.nacharbeitMin ? `${num(order.nacharbeitMin)} min` : '–'} />
                <Row label={tr('Konstruktion', 'Design (CAD)')} value={order.konstruktionH ? `${num(order.konstruktionH)} h` : '–'} />
                <Row label={tr('Versand', 'Shipping')} value={order.versand ? eur(order.versand) : '–'} />
                <Row label={tr('Aufschlag', 'Markup')} value={typeof order.aufschlag === 'number' ? pct(order.aufschlag) : tr('Standard', 'Default')} />
                {order.rabatt && n(order.rabatt.wert) > 0 ? (
                  <Row
                    label={tr('Rabatt', 'Discount')}
                    sub={typeof order.vereinbart === 'number' ? tr('zählt nicht, Preis ist vereinbart', 'ignored, price is agreed') : undefined}
                    value={order.rabatt.art === 'prozent' ? pct(order.rabatt.wert) : eur(order.rabatt.wert)}
                  />
                ) : null}
                <Row label={tr('Vereinbarter Preis', 'Agreed price')} value={typeof order.vereinbart === 'number' ? eur(order.vereinbart) : '–'} />
                {order.bezahltAm ? <Row label={tr('Bezahlt am', 'Paid on')} value={date(order.bezahltAm)} /> : null}
              </Card>
            </Section>
            <Section
              title="Filament"
              footer={
                order.abgebucht
                  ? undefined
                  : tr(`Wird beim Status ${abbuchStatus}„Bezahlt“ oder „Eigenbedarf“ vom Bestand abgebucht.`, `Deducted from stock at status ${abbuchStatus}“Paid” or “Own use”.`)
              }>
              <Card>
                {order.abgebucht === null ? <Row label={tr('Noch nicht abgebucht', 'Not deducted yet')} tone="muted" /> : null}
                {order.abgebucht?.length === 0 ? <Row label={tr('Nichts abgebucht', 'Nothing deducted')} sub={tr('Keine Spulen im Bestand', 'No spools in stock')} tone="muted" /> : null}
                {(order.abgebucht ?? []).map((b, i) => {
                  const m = data.materials.find((x) => x.id === b.materialId);
                  const sp = m?.spools.find((x) => x.id === b.spoolId);
                  return (
                    <Row
                      key={i}
                      left={<Swatch hex={spulenHex(m, sp)} size={20} />}
                      label={m?.name ?? tr('Material gelöscht', 'Material deleted')}
                      sub={sp ? tr(`Spule ${sp.farbe || 'ohne Farbe'}`, `Spool ${sp.farbe || 'without colour'}`) : tr('Spule entfernt', 'Spool removed')}
                      value={`− ${num(b.gramm, 0)} g`}
                      tone="muted"
                    />
                  );
                })}
              </Card>
            </Section>
            {order.extrasAbgebucht?.length ? (
              <Section title={tr('Extras abgebucht', 'Extras deducted')}>
                <Card>
                  {order.extrasAbgebucht.map((b, i) => (
                    <Row key={i} label={data.extraItems.find((x) => x.id === b.extraId)?.name ?? tr('Extra gelöscht', 'Extra deleted')} value={`− ${num(b.menge)} ${tr('Stk', 'pcs')}`} tone="muted" />
                  ))}
                </Card>
              </Section>
            ) : null}
            <Section title="Extras">
              <Card>
                {order.extras.length === 0 ? <Row label={tr('Keine Extras', 'No extras')} tone="muted" /> : null}
                {r.extras.map((l, i) => (
                  <Row key={i} label={l.name} value={`${num(l.menge)} ×`} sub={l.ok ? tr(`${eur(l.verkaufStueck)} je Stück (Verkauf)`, `${eur(l.verkaufStueck)} each (sale)`) : tr('Preis fehlt', 'Price missing')} />
                ))}
              </Card>
            </Section>
            {fProtokoll && (data.protokoll ?? []).some((e) => e.nr === order.nr) ? (
              <Section title={tr('Änderungsprotokoll', 'Change log')}>
                <Card>
                  {(data.protokoll ?? [])
                    .filter((e) => e.nr === order.nr)
                    .reverse()
                    .slice(0, 20)
                    .map((e, i) => (
                      <ProtokollZeile key={i} e={e} />
                    ))}
                </Card>
              </Section>
            ) : null}
            {order.notiz ? (
              <Section title={tr('Notiz', 'Note')}>
                <Card>
                  <Text style={{ color: C.text2, padding: S.lg, fontSize: 15, lineHeight: 21 }}>{order.notiz}</Text>
                </Card>
              </Section>
            ) : null}
          </>
        )}
      </Screen>
      <FehldruckSheet order={order} visible={fehldruck} onClose={() => setFehldruck(false)} />
      <Sheet visible={storno !== null} title={tr('Rechnung stornieren', 'Cancel invoice')} onClose={() => setStorno(null)}>
        <View style={{ gap: S.xl }}>
          <Text style={{ color: C.text2, fontSize: 15, lineHeight: 21 }}>
            {tr(
              `Für ${gueltig?.nr ?? ''} entsteht eine Stornorechnung mit eigener Nummer und negativen Beträgen. Danach kannst du eine neue Rechnung ausstellen.`,
              `A cancellation invoice with its own number and negative amounts is created for ${gueltig?.nr ?? ''}. Afterwards you can issue a new invoice.`,
            )}
          </Text>
          <Card>
            <TextField label={tr('Grund', 'Reason')} value={storno ?? ''} onChange={setStorno} placeholder={tr('z. B. Preis geändert', 'e.g. price changed')} />
          </Card>
          <Button
            title={tr('Stornieren', 'Cancel invoice')}
            kind="danger"
            onPress={() => {
              const b = useStore.getState().stornieren(order.id, storno ?? '');
              setStorno(null);
              if (b) belegPdf(b);
            }}
          />
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, gap: S.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  heroTitle: { color: C.text, fontSize: 22, fontWeight: '700' },
  heroSub: { color: C.text2, fontSize: 15 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  price: { color: C.accent, fontSize: 34, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  priceSmall: { color: C.text, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  priceSub: { color: C.text3, fontSize: 12, marginTop: 2 },
});
