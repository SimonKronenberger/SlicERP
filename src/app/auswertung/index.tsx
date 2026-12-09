import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Banner, Card, Chips, Row, Screen, Section, Stat, StatGrid } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { auswertung, jahresverbrauch } from '@/lib/calc';
import { problemName } from '@/lib/fehlerhilfe';
import { eur, hours, num, pct } from '@/lib/format';
import { zuTeil } from '@/lib/goto';
import { anzeige, tr } from '@/lib/i18n';
import { useData } from '@/lib/store';
import { laufzeit, teilName } from '@/lib/wear';

function Bar({ value, warn }: { value: number; warn?: boolean }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={styles.barBg}>
      <View style={[styles.bar, { width: `${v * 100}%`, backgroundColor: warn !== undefined ? (warn ? C.red : C.accent) : v >= 1 ? C.green : C.accent }]} />
    </View>
  );
}

export default function Auswertung() {
  const data = useData();
  const a = useMemo(() => auswertung(data), [data]);
  const verbrauch = useMemo(() => jahresverbrauch(data), [data]);
  const [vJahr, setVJahr] = useState<string>(String(new Date().getFullYear()));
  const vj = verbrauch.find((x) => x.jahr === vJahr) ?? verbrauch[0];
  const [jahr, setJahr] = useState<string>('Gesamt');
  const [offen, setOffen] = useState(false);
  const j = jahr === 'Gesamt' ? null : a.jahre.find((x) => x.jahr === jahr);

  const k = j
    ? { anzahl: j.anzahl, umsatz: j.umsatz, geldausgaben: j.geldausgaben, kasse: j.kasse, gewinn: j.gewinn }
    : { anzahl: a.bezahlt, umsatz: a.umsatz, geldausgaben: a.geldausgaben, kasse: a.kasse, gewinn: a.gewinn };

  return (
    <Screen>
      <Text style={styles.intro}>
        {tr(
          'Gezählt werden Aufträge mit Status „Bezahlt“. Der eigene Lohn ist keine Geldausgabe, deshalb zählt „Bleibt in der Kasse“.',
          'Only orders with status “Paid” are counted. Your own wage is not a cash cost, so “Left in the till” is what counts.',
        )}
        {data.settings.mwstAktiv ? tr(' Alle Beträge netto, ohne Mehrwertsteuer.', ' All amounts net, without VAT.') : ''}
      </Text>

      {a.fehler > 0 ? (
        <>
          <Pressable onPress={() => setOffen(!offen)}>
            <Banner
              text={
                tr(`${a.fehler} Auftrag/Aufträge mit Fehler in der Prüfung werden nicht gezählt.`, `${a.fehler} order(s) with a failed check are not counted.`) +
                (offen ? tr(' Tippen zum Zuklappen.', ' Tap to collapse.') : tr(' Tippen, um sie zu sehen.', ' Tap to see them.'))
              }
            />
          </Pressable>
          {offen ? (
            <Card>
              {a.nichtGezaehlt.map((x) => (
                <Row
                  key={x.id}
                  label={`#${x.nr} ${x.teil || tr('ohne Namen', 'unnamed')}`}
                  sub={`${anzeige(x.status)} · ${x.grund}`}
                  chevron
                  onPress={() => router.push({ pathname: '/auftrag/[id]', params: { id: x.id } })}
                />
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      <Section title={tr('Zeitraum', 'Period')}>
        <Chips value={jahr} onChange={setJahr} options={[{ value: 'Gesamt', label: anzeige('Gesamt') }, ...a.jahre.map((x) => ({ value: x.jahr, label: anzeige(x.jahr) }))]} />
      </Section>

      <StatGrid>
        <Stat label={tr('Umsatz', 'Revenue')} value={eur(k.umsatz)} sub={tr(`${k.anzahl} bezahlte Aufträge`, `${k.anzahl} paid orders`)} />
        <Stat label={tr('Bleibt in der Kasse', 'Left in the till')} value={eur(k.kasse)} tone={k.kasse >= 0 ? 'green' : 'red'} />
        <Stat label={tr('Geldausgaben', 'Cash costs')} value={eur(k.geldausgaben)} tone="muted" />
        <Stat label={tr('Gewinn nach Lohn', 'Profit after wage')} value={eur(k.gewinn)} tone={k.gewinn >= 0 ? 'green' : 'red'} sub={tr('und Maschine', 'and machine')} />
      </StatGrid>

      {!j && (
        <Section title={tr('Arbeit & Pipeline', 'Work & pipeline')}>
          <Card>
            <Row label={tr('Arbeitsstunden', 'Working hours')} value={`${num(a.arbeitH)} h`} />
            <Row label={tr('Echter Stundenlohn', 'Real hourly rate')} sub={tr('Kasse je Arbeitsstunde', 'Till per working hour')} value={eur(a.stundenlohn)} tone="accent" />
            <Row label={tr('Offene Aufträge', 'Open orders')} sub={tr('Status „Auftrag“', 'Status “Order”')} value={eur(a.offeneAuftraege)} />
            <Row label={tr('Offene Angebote', 'Open quotes')} sub={tr('Status „Angebot“', 'Status “Quote”')} value={eur(a.offeneAngebote)} />
          </Card>
        </Section>
      )}

      <Section
        title={tr('Drucker refinanziert?', 'Printer paid off?')}
        footer={tr(
          'Verkaufserlös + was die bezahlten Aufträge des Druckers in der Kasse gelassen haben, im Verhältnis zur Investition.',
          'Sale proceeds + what the printer’s paid orders left in the till, relative to the investment.',
        )}
      >
        <View style={{ gap: S.sm }}>
          {[...a.drucker, { name: tr('Alle Drucker', 'All printers'), ...a.druckerGesamt }].map((d, i) => (
            <View key={i} style={styles.printer}>
              <View style={styles.printerHead}>
                <Text style={styles.printerName}>{d.name}</Text>
                <Text style={[styles.printerPct, { color: d.quote >= 1 ? C.green : C.accent }]}>{pct(d.quote, 0)}</Text>
              </View>
              <Bar value={d.quote} />
              <View style={styles.printerGrid}>
                <Mini label={tr('Investiert', 'Invested')} value={eur(d.investiert, 0)} />
                <Mini label={tr('Verkauft', 'Sold')} value={d.verkauft ? eur(d.verkauft, 0) : '–'} />
                <Mini label={tr('Aus Aufträgen', 'From orders')} value={eur(d.kasse, 0)} />
                <Mini label={tr('Noch offen', 'Remaining')} value={eur(d.offen, 0)} />
              </View>
            </View>
          ))}
        </View>
      </Section>

      {a.fehldrucke.anzahl > 0 && (
        <Section
          title={tr('Fehldrucke', 'Failed prints')}
          footer={tr('Filamentkosten zu aktuellen Preisen. Strom und Zeit sind nicht eingerechnet.', 'Filament cost at current prices. Power and time are not included.')}
        >
          <Card>
            <Row label={tr('Anzahl', 'Count')} value={String(a.fehldrucke.anzahl)} />
            <Row label={tr('Filament verloren', 'Filament lost')} value={`${num(a.fehldrucke.gramm, 0)} g`} />
            <Row label={tr('Druckzeit verloren', 'Print time lost')} value={hours(a.fehldrucke.stunden)} />
            <Row label={tr('Kosten', 'Cost')} value={eur(a.fehldrucke.kosten)} tone="red" bold />
          </Card>
          {a.fehldrucke.ursachen.some((u) => u.id) ? (
            <Card>
              {a.fehldrucke.ursachen.map((u) => (
                <Row key={u.id || 'ohne'} label={u.id ? problemName(u.id) || u.id : tr('Ohne Ursache', 'No cause given')} value={`${u.anzahl}×`} tone={u.id ? 'default' : 'muted'} />
              ))}
            </Card>
          ) : null}
        </Section>
      )}

      {verbrauch.length > 0 && vj ? (
        <Section
          title={tr('Filamentverbrauch', 'Filament consumption')}
          footer={tr(
            'Gramm aus gedruckten Aufträgen (Status wie beim Abbuchen, Jahr nach Zahl- bzw. Auftragsdatum) und allen Fehldrucken.',
            'Grams from printed orders (status as for booking out, year by payment or order date) and all failed prints.',
          )}>
          <Chips value={vj.jahr} onChange={setVJahr} options={verbrauch.map((x) => ({ value: x.jahr, label: x.jahr }))} />
          <Card>
            <Row label={tr(`Verbrauch ${vj.jahr}`, `Consumption ${vj.jahr}`)} value={`${num(vj.gramm, 0)} g`} tone="accent" bold sub={vj.gramm >= 1000 ? `${num(vj.gramm / 1000, 2)} kg` : undefined} />
            <Row label={tr('Aus Aufträgen', 'From orders')} value={`${num(vj.auftraege, 0)} g`} />
            <Row label={tr('Fehldrucke', 'Failed prints')} value={`${num(vj.fehldrucke, 0)} g`} tone={vj.fehldrucke ? 'red' : 'muted'} />
            {vj.fremd > 0 ? (
              <Row label={tr('Davon von fremden Rollen', 'Of which from third-party spools')} sub={tr(`eigene Rollen: ${num(vj.gramm - vj.fremd, 0)} g`, `own spools: ${num(vj.gramm - vj.fremd, 0)} g`)} value={`${num(vj.fremd, 0)} g`} tone="muted" />
            ) : null}
          </Card>
          <Card>
            {vj.materialien.map((m) => (
              <Row key={m.id} label={m.name} sub={m.fremd > 0 ? tr(`davon ${num(m.fremd, 0)} g fremd`, `of which ${num(m.fremd, 0)} g third-party`) : undefined} value={`${num(m.gramm, 0)} g`} />
            ))}
          </Card>
        </Section>
      ) : null}

      {data.teile.some((t) => t.aktiv) && (
        <Section
          title={tr('Verschleiß', 'Wear')}
          footer={tr(
            'Laufzeit aktiver Düsen und Druckplatten. Grenzwerte trägst du unter Stammdaten → Drucker ein.',
            'Running time of active nozzles and build plates. Set limits under Inventory → Printer.',
          )}
        >
          <View style={{ gap: S.sm }}>
            {data.teile
              .filter((t) => t.aktiv)
              .map((t) => {
                const l = laufzeit(t, data);
                return (
                  <Pressable key={t.id} onPress={() => zuTeil(t.id, t.art)} accessibilityRole="button" style={({ pressed }) => [styles.printer, pressed && { opacity: 0.6 }]}>
                    <View style={styles.printerHead}>
                      <Text style={styles.printerName}>{teilName(t)}</Text>
                      <Text style={[styles.printerPct, { color: l.faellig ? C.red : C.text }]}>{hours(l.stunden)} ›</Text>
                    </View>
                    {t.grenzeStunden ? <Bar value={l.stunden / t.grenzeStunden} warn={l.bald} /> : null}
                    <Text style={{ color: C.text3, fontSize: 12 }}>
                      {t.art === 'duese' ? tr('Düse', 'Nozzle') : tr('Druckplatte', 'Build plate')}
                      {t.grenzeStunden
                        ? tr(` · Wechsel nach ${num(t.grenzeStunden)} h`, ` · replace after ${num(t.grenzeStunden)} h`)
                        : tr(' · keine Grenze eingetragen', ' · no limit set')}
                      {l.faellig ? tr(' · fällig', ' · due') : ''}
                    </Text>
                  </Pressable>
                );
              })}
          </View>
        </Section>
      )}

      {a.jahre.length > 0 && (
        <Section title={tr('Nach Jahr (Zahldatum)', 'By year (payment date)')}>
          <Card>
            {a.jahre.map((y) => (
              <Row
                key={y.jahr}
                label={anzeige(y.jahr)}
                sub={tr(
                  `${y.anzahl} Aufträge · Umsatz ${eur(y.umsatz)}${y.fehldruckKosten ? ` · Fehldrucke ${eur(y.fehldruckKosten)}` : ''}`,
                  `${y.anzahl} orders · revenue ${eur(y.umsatz)}${y.fehldruckKosten ? ` · failed prints ${eur(y.fehldruckKosten)}` : ''}`,
                )}
                value={eur(y.kasse)}
                tone="green"
              />
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexBasis: '47%', flexGrow: 1 }}>
      <Text style={{ color: C.text3, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: C.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { color: C.text2, fontSize: 14, lineHeight: 20 },
  barBg: { height: 6, borderRadius: 3, backgroundColor: C.cardHigh, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  printer: { backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, gap: S.md, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  printerHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  printerName: { color: C.text, fontSize: 16, fontWeight: '600' },
  printerPct: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  printerGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: S.sm, columnGap: S.md },
});
