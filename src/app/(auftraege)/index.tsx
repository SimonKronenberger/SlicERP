import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { DatenHinweise } from '@/components/daten-schutz';
import { Schnellrechner } from '@/components/schnellrechner';
import { Badge, Banner, Button, Card, Chips, Empty, HeaderButton, Row, Screen, Section, Segmented } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { ergebnis } from '@/lib/calc';
import { DOCS } from '@/lib/doc-html';
import { date, eur, hours, num } from '@/lib/format';
import { zuExtra, zuMaterial, zuTeil } from '@/lib/goto';
import { laufzeit, teilName } from '@/lib/wear';
import { info } from '@/lib/confirm';
import { extraStatus, materialStatus } from '@/lib/stock';
import { desktop } from '@/lib/desktop';
import { anzeige, tr } from '@/lib/i18n';
import { importSliced } from '@/lib/import-slicer';
import { auftragsJahr, erledigt, useData, useStore } from '@/lib/store';
import { SLICER_NAME, STATUS, type Status } from '@/lib/types';

type Filter = 'Offen' | 'Alle' | 'Archiv' | Status;

export default function Auftraege() {
  const data = useData();
  const [filterWahl, setFilter] = useState<Filter>('Offen');
  const [query, setQuery] = useState('');
  const [archivJahrWahl, setArchivJahr] = useState('Alle');
  const [rechner, setRechner] = useState(false);
  // dichte Tabelle nur am PC (genug Breite)
  const tabelle = !!desktop && data.settings.auftragsAnsicht === 'tabelle';
  const archivJahre = [...new Set(data.orders.filter((o) => o.archiv).map((o) => String(o.archiv)))].sort().reverse();
  // gewähltes Jahr ist inzwischen leer (z. B. zurückgeholt): wieder alle zeigen
  const archivJahr = archivJahre.includes(archivJahrWahl) ? archivJahrWahl : 'Alle';
  // Archiv ganz leer: der Archiv-Knopf verschwindet, also nicht auf einer leeren Liste stehen bleiben
  const filter: Filter = filterWahl === 'Archiv' && !archivJahre.length ? 'Offen' : filterWahl;
  // Erledigte Aufträge aus Vorjahren: Hinweis auf Jahresabschluss
  const diesesJahr = new Date().getFullYear();
  const altErledigt = data.orders.filter((o) => !o.archiv && erledigt(o) && (auftragsJahr(o) ?? diesesJahr) < diesesJahr).length;

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.orders]
      .filter((o) => (filter === 'Archiv' ? !!o.archiv && (archivJahr === 'Alle' || String(o.archiv) === archivJahr) : !o.archiv))
      .filter((o) => (filter === 'Alle' || filter === 'Archiv' ? true : filter === 'Offen' ? o.status === 'Angebot' || o.status === 'Auftrag' : o.status === filter))
      // auch Belegnummern wie „R-12“ oder „AB-12“ finden
      .filter((o) => !q || `${o.nr} ${o.teil} ${o.kunde} ${DOCS.map((d) => `${d.prefix}-${o.nr}`).join(' ')}`.toLowerCase().includes(q))
      .sort((a, b) => b.nr - a.nr);
  }, [data.orders, filter, query, archivJahr]);

  // Warnungen, jede führt direkt zur passenden Seite
  const warnungen = [
    ...data.materials
      .map((m) => materialStatus(data, m))
      .filter((x) => x.fehlt)
      .map((x) => ({ key: x.material.id, label: x.material.name, sub: tr('reicht nicht für offene Aufträge', 'not enough for open orders'), value: `− ${num(-x.frei, 0)} g`, go: () => zuMaterial(x.material.id) })),
    ...data.extraItems
      .map((e) => extraStatus(data, e))
      .filter((x) => x.fehlt)
      .map((x) => ({ key: x.item.id, label: x.item.name, sub: tr('reicht nicht für offene Aufträge', 'not enough for open orders'), value: `− ${num(-x.frei)} ${tr('Stk', 'pcs')}`, go: () => zuExtra(x.item.id) })),
    ...data.teile
      .filter((t) => t.aktiv)
      .map((t) => ({ t, l: laufzeit(t, data) }))
      .filter((x) => x.l.faellig)
      .map(({ t, l }) => ({ key: t.id, label: teilName(t), sub: tr('Wechsel fällig', 'Replacement due'), value: hours(l.stunden), go: () => zuTeil(t.id, t.art) })),
  ];

  const importSlicer = async () => {
    try {
      if (desktop) {
        // PC: Windows-Dateiauswahl, Pfad wird am Auftrag gemerkt
        const path = await desktop.pickSlicedFile();
        if (!path) return;
        await importSliced(await desktop.readFile(path), path.split(/[\\/]/).pop() ?? path, path);
        return;
      }
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (res.canceled) return;
      const asset = res.assets[0];
      const bytes = Platform.OS === 'web' && asset.file ? await asset.file.arrayBuffer() : await new File(asset.uri).bytes();
      await importSliced(bytes, asset.name);
    } catch (e: any) {
      info(tr('Import fehlgeschlagen', 'Import failed'), e?.message ?? String(e));
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => <HeaderButton title="Import" onPress={importSlicer} />,
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: S.md }}>
              {desktop && !desktop.web ? <HeaderButton title={SLICER_NAME[data.settings.slicer ?? 'bambu']} onPress={() => desktop!.startSlicer(data.settings.slicer)} /> : null}
              <HeaderButton title={tr('Neu', 'New')} onPress={() => router.push({ pathname: '/bearbeiten', params: { id: 'neu' } })} />
            </View>
          ),
        }}
      />
      <Screen>
        <DatenHinweise />
        <View style={{ gap: S.md }}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={tr('Suchen: Teil, Kunde, Nummer', 'Search: part, customer, number')}
            placeholderTextColor={C.text3}
            style={styles.search}
            clearButtonMode="while-editing"
            selectionColor={C.accent}
          />
          <Chips<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'Offen', label: tr('Offen', 'Open') },
              { value: 'Alle', label: tr('Alle', 'All') },
              ...STATUS.map((s) => ({ value: s as Filter, label: anzeige(s) })),
              ...(archivJahre.length ? [{ value: 'Archiv' as Filter, label: tr('Archiv', 'Archive') }] : []),
            ]}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
            <Button title={tr('Schnellrechner', 'Quick calculator')} kind="ghost" small onPress={() => setRechner(true)} />
            <View style={{ flex: 1 }} />
            {desktop ? (
              <View style={{ width: 200 }}>
                <Segmented<'karten' | 'tabelle'>
                  value={tabelle ? 'tabelle' : 'karten'}
                  onChange={(v) => useStore.getState().setSettings({ auftragsAnsicht: v })}
                  options={[
                    { value: 'karten', label: tr('Karten', 'Cards') },
                    { value: 'tabelle', label: tr('Tabelle', 'Table') },
                  ]}
                />
              </View>
            ) : null}
          </View>
          {filter === 'Archiv' && archivJahre.length > 1 ? <Chips value={archivJahr} onChange={setArchivJahr} options={['Alle', ...archivJahre].map((j) => ({ value: j, label: j === 'Alle' ? tr('Alle', 'All') : j }))} /> : null}
        </View>

        {altErledigt > 0 && filter !== 'Archiv' ? (
          <Pressable onPress={() => router.navigate('/einstellungen')}>
            <Banner
              tone="info"
              text={tr(
                `${altErledigt} erledigte Aufträge aus Vorjahren. Unter Einstellungen → Jahresabschluss ins Archiv verschieben.`,
                `${altErledigt} completed orders from previous years. Move them to the archive under Settings → Year-end closing.`,
              )}
            />
          </Pressable>
        ) : null}

        {warnungen.length > 0 ? (
          <Section title={tr('Achtung', 'Attention')}>
            <Card>
              {warnungen.map((w) => (
                <Row key={w.key} label={w.label} sub={w.sub} tone="red" value={w.value} chevron onPress={w.go} />
              ))}
            </Card>
          </Section>
        ) : null}

        {list.length === 0 ? (
          <Empty
            title={tr('Keine Aufträge', 'No orders')}
            text={tr('Oben rechts „Neu“ tippen oder eine geslicte\n.gcode.3mf über „Import“ einlesen.', 'Tap “New” at the top right or load a sliced\n.gcode.3mf or .gcode via “Import”.')}
          />
        ) : tabelle ? (
          <View style={styles.tabelle}>
            <View style={[styles.zeile, styles.kopf]}>
              <Text style={[styles.kopfText, styles.spNr]}>{tr('Nr.', 'No.')}</Text>
              <Text style={[styles.kopfText, styles.spDatum]}>{tr('Datum', 'Date')}</Text>
              <Text style={[styles.kopfText, { flex: 2 }]}>{tr('Teil', 'Part')}</Text>
              <Text style={[styles.kopfText, { flex: 1.5 }]}>{tr('Kunde', 'Customer')}</Text>
              <Text style={[styles.kopfText, styles.spStatus]}>Status</Text>
              <Text style={[styles.kopfText, styles.spPreis]}>{tr('Preis', 'Price')}</Text>
            </View>
            {list.map((o, i) => {
              const r = ergebnis(o, data);
              const ok = r.pruefung === 'OK';
              return (
                <Pressable
                  key={o.id}
                  onPress={() => router.push({ pathname: '/auftrag/[id]', params: { id: o.id } })}
                  style={({ pressed }) => [styles.zeile, i % 2 === 1 && { backgroundColor: C.cardHigh + '55' }, pressed && { backgroundColor: C.cardHigh }]}>
                  <Text style={[styles.zelle, styles.spNr, { color: C.text3 }]}>{o.nr}</Text>
                  <Text style={[styles.zelle, styles.spDatum, { color: C.text2 }]}>{o.datum ? date(o.datum) : ''}</Text>
                  <Text style={[styles.zelle, { flex: 2, fontWeight: '600' }]} numberOfLines={1}>
                    {o.teil || tr('Ohne Bezeichnung', 'Untitled')}
                  </Text>
                  <Text style={[styles.zelle, { flex: 1.5, color: C.text2 }]} numberOfLines={1}>
                    {o.kunde}
                  </Text>
                  <View style={styles.spStatus}>
                    <Badge status={o.status} />
                  </View>
                  <Text style={[styles.zelle, styles.spPreis, { fontWeight: '600' }, !ok && { color: C.red, fontWeight: '400' }]} numberOfLines={1}>
                    {ok ? eur(r.preisGueltig) : r.pruefung}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={{ gap: S.sm }}>
            {list.map((o) => {
              const r = ergebnis(o, data);
              const ok = r.pruefung === 'OK';
              return (
                <Pressable
                  key={o.id}
                  onPress={() => router.push({ pathname: '/auftrag/[id]', params: { id: o.id } })}
                  style={({ pressed }) => [styles.item, pressed && { backgroundColor: C.cardHigh }]}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.meta}>
                      {tr('Nr.', 'No.')} {o.nr}
                      {o.datum ? `  ·  ${date(o.datum)}` : ''}
                    </Text>
                    <Text style={styles.title} numberOfLines={1}>
                      {o.teil || tr('Ohne Bezeichnung', 'Untitled')}
                    </Text>
                    <Text style={styles.sub} numberOfLines={1}>
                      {o.kunde || tr('Kein Kunde', 'No customer')}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 8 }}>
                    <Text style={[styles.price, !ok && { color: C.red, fontSize: 13, fontWeight: '500' }]}>{ok ? eur(r.preisGueltig) : r.pruefung}</Text>
                    <Badge status={o.status} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </Screen>
      <Schnellrechner visible={rechner} onClose={() => setRechner(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  search: { backgroundColor: C.card, borderRadius: R.md, paddingHorizontal: S.lg, paddingVertical: 11, color: C.text, fontSize: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border, gap: S.md },
  meta: { color: C.text3, fontSize: 12, fontVariant: ['tabular-nums'] },
  title: { color: C.text, fontSize: 17, fontWeight: '600' },
  sub: { color: C.text2, fontSize: 14 },
  tabelle: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border, overflow: 'hidden' },
  zeile: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.md, paddingVertical: 7, gap: S.md },
  kopf: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  kopfText: { color: C.text3, fontSize: 12, fontWeight: '600' },
  zelle: { color: C.text, fontSize: 14, fontVariant: ['tabular-nums'] },
  spNr: { width: 44 },
  spDatum: { width: 86 },
  spStatus: { width: 96 },
  spPreis: { width: 110, textAlign: 'right' },
  price: { color: C.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
