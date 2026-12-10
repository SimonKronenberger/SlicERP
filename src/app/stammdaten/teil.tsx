import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { QuellenListe } from '@/components/quellen';
import { StockBar } from '@/components/stock';
import { Banner, Button, Card, HeaderButton, NumField, Row, Screen, Section, SelectField, TextField } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm } from '@/lib/confirm';
import { date, hours, num } from '@/lib/format';
import { anzeige, tr } from '@/lib/i18n';
import { QUELLEN_VERSCHLEISS } from '@/lib/quellen';
import { today, uid, useData, useStore } from '@/lib/store';
import { DUESEN, PLATTEN_TYPEN, type TeilArt, type Verschleissteil } from '@/lib/types';
import { laufzeit, richtwert, teilName, zuruecksetzen } from '@/lib/wear';

const DUESEN_TYPEN = ['Gehärtet', 'Edelstahl', 'Messing'];

export default function TeilEdit() {
  const { id, art } = useLocalSearchParams<{ id: string; art?: TeilArt }>();
  const data = useData();
  const { saveTeil, deleteTeil } = useStore.getState();
  const existing = data.teile.find((t) => t.id === id);
  const [t, setT] = useState<Verschleissteil>(
    existing ?? {
      id: uid(),
      art: art ?? 'duese',
      name: '',
      durchmesser: art === 'platte' ? null : 0.4,
      typ: art === 'platte' ? 'Textured PEI' : 'Gehärtet',
      druckerId: art === 'platte' ? '' : (data.printers.find((p) => p.verkauftFuer === null)?.id ?? ''),
      startStunden: null,
      grenzeStunden: null,
      aktiv: true,
      notiz: '',
    },
  );
  const set = <K extends keyof Verschleissteil>(k: K, v: Verschleissteil[K]) => setT((x) => ({ ...x, [k]: v }));
  const duese = t.art === 'duese';
  const l = laufzeit(t, data);
  const rw = richtwert(t);
  const used = data.orders.filter((o) => o.platteId === t.id || o.duesen.includes(t.id)).length;
  // verkaufte Drucker nur, wenn das Teil schon dazu gehört
  const printerOptions = data.printers.filter((p) => p.verkauftFuer === null || p.id === t.druckerId).map((p) => ({ value: p.id, label: p.name }));
  const alle = tr('Passt in alle', 'Fits all');

  const save = () => {
    saveTeil({ ...t, name: t.name.trim() });
    router.back();
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? teilName(t) : duese ? tr('Neue Düse', 'New nozzle') : tr('Neue Druckplatte', 'New build plate'),
          headerLeft: () => <HeaderButton title={tr('Abbrechen', 'Cancel')} onPress={() => router.back()} />,
          headerRight: () => <HeaderButton title={tr('Sichern', 'Save')} onPress={save} />,
        }}
      />
      <Screen>
        {existing ? (
          <Section title={tr('Laufzeit', 'Running time')}>
            <Card>
              <Row
                label={l.reset ? tr('Seit dem Zurücksetzen', 'Since reset') : tr('Gesamt', 'Total')}
                sub={l.reset ? tr(`zurückgesetzt am ${date(l.reset.am)} · insgesamt ${hours(l.gesamt)}`, `reset on ${date(l.reset.am)} · total ${hours(l.gesamt)}`) : undefined}
                value={hours(l.stunden)}
                tone={l.faellig ? 'red' : 'accent'}
                bold
              />
              {t.grenzeStunden ? (
                <View style={{ paddingHorizontal: S.lg, paddingVertical: S.md }}>
                  <StockBar value={l.stunden} max={t.grenzeStunden} warn={l.bald} />
                </View>
              ) : null}
              <Row label={tr('Aus Aufträgen', 'From orders')} sub={tr(`${l.anzahl} gedruckte Aufträge`, `${l.anzahl} printed orders`)} value={hours(l.auftraege)} />
              <Row label={tr('Aus Fehldrucken', 'From failed prints')} value={hours(l.fehldrucke)} />
              <Row label={tr('Startwert', 'Starting value')} value={hours(t.startStunden ?? 0)} tone="muted" />
              {l.abrasiv > 0 ? (
                <Row
                  label={tr('Davon mit abrasivem Filament', 'Of which with abrasive filament')}
                  sub={tr('CF/GF, Glow, Metall-, Holz- oder Marmorfüllung', 'CF/GF, glow, metal, wood or marble fill')}
                  value={hours(l.abrasiv)}
                  tone="red"
                />
              ) : null}
            </Card>
            {l.faellig ? <Banner text={tr(`Grenze von ${num(t.grenzeStunden)} h erreicht. Zeit für einen Wechsel.`, `Limit of ${num(t.grenzeStunden)} h reached. Time for a replacement.`)} /> : null}
            <Button
              title={tr('Zähler zurücksetzen', 'Reset counter')}
              kind="secondary"
              onPress={() =>
                confirm(
                  tr('Zähler zurücksetzen?', 'Reset counter?'),
                  tr(
                    `Der Zähler startet wieder bei 0 h, z. B. nach dem Tausch der Düse oder dem Erneuern der Platte. Die bisherigen ${hours(l.stunden)} bleiben im Verlauf.`,
                    `The counter starts again at 0 h, e.g. after swapping the nozzle or renewing the plate. The previous ${hours(l.stunden)} stay in the history.`,
                  ),
                  () => {
                    const neu = zuruecksetzen(t, data, today());
                    setT(neu);
                    saveTeil(neu);
                  },
                  tr('Zurücksetzen', 'Reset'),
                )
              }
            />
            {t.resets?.length ? (
              <Card>
                {[...t.resets].reverse().map((r, i) => (
                  <Row key={i} label={tr(`Zurückgesetzt am ${date(r.am)}`, `Reset on ${date(r.am)}`)} sub={r.notiz || undefined} value={tr(`bei ${hours(r.stunden)}`, `at ${hours(r.stunden)}`)} tone="muted" />
                ))}
              </Card>
            ) : null}
          </Section>
        ) : null}

        <Section title={duese ? tr('Düse', 'Nozzle') : tr('Druckplatte', 'Build plate')}>
          <Card>
            {duese ? (
              <SelectField
                label={tr('Durchmesser', 'Diameter')}
                value={String(t.durchmesser ?? '')}
                options={DUESEN.map((d) => ({ value: String(d), label: `${num(d)} mm` }))}
                onChange={(v) => set('durchmesser', Number(v))}
              />
            ) : null}
            <SelectField
              label={duese ? tr('Ausführung', 'Type') : tr('Plattentyp', 'Plate type')}
              value={t.typ}
              options={(duese ? DUESEN_TYPEN : [...PLATTEN_TYPEN]).map((x) => ({ value: x, label: anzeige(x) }))}
              onChange={(v) => set('typ', v)}
            />
            <TextField
              label={tr('Bezeichnung', 'Label')}
              value={t.name}
              onChange={(v) => set('name', v)}
              placeholder={duese ? tr('z. B. 0,4 Hauptdüse', 'e.g. 0.4 main nozzle') : tr('z. B. Textured PEI #2', 'e.g. Textured PEI #2')}
            />
            <SelectField label={tr('Drucker', 'Printer')} value={t.druckerId} options={printerOptions} onChange={(v) => set('druckerId', v)} allowEmpty={alle} placeholder={alle} />
          </Card>
        </Section>

        <Section
          title={tr('Stundenzähler', 'Hour counter')}
          footer={tr(
            'Startwert: Stunden, die das Teil vor der App schon gelaufen ist. Gezählt werden Aufträge ab dem Status, bei dem auch Filament abgebucht wird, und alle Fehldrucke.',
            'Starting value: hours the part had already run before the app. Orders count from the status at which filament is booked out, plus all failed prints.',
          )}
        >
          <Card>
            <NumField label={tr('Startwert', 'Starting value')} value={t.startStunden} onChange={(v) => set('startStunden', v)} unit="h" placeholder="0" />
            <NumField
              key={`g${t.grenzeStunden}`}
              label={tr('Wechsel nach', 'Replace after')}
              sub={rw ? tr(`Warnung ab 90 % · Richtwert ${num(rw)} h`, `Warning from 90 % · guide value ${num(rw)} h`) : tr('Warnung ab 90 %', 'Warning from 90 %')}
              value={t.grenzeStunden}
              onChange={(v) => set('grenzeStunden', v)}
              unit="h"
              placeholder={tr('keine Grenze', 'no limit')}
            />
          </Card>
          {rw && t.grenzeStunden !== rw ? <Button title={tr(`Richtwert ${num(rw)} h übernehmen`, `Use guide value ${num(rw)} h`)} kind="ghost" small onPress={() => set('grenzeStunden', rw)} /> : null}
          <Banner
            tone="info"
            text={tr(
              'Die Grenzen sind Richtwerte, keine Herstellergarantie. Abrasives Filament (Kohle- oder Glasfaser CF/GF, Glow-in-the-dark, Metall-, Holz- oder Marmorfüllung) kann die Standzeit stark verkürzen, bei Messing- und Edelstahldüsen auf einen Bruchteil. Prüf Düse und Platte deshalb regelmäßig selbst und setz die Grenze für deinen Einsatz niedriger, wenn du viel abrasiv druckst.',
              'The limits are guide values, not a manufacturer guarantee. Abrasive filament (carbon or glass fibre CF/GF, glow-in-the-dark, metal, wood or marble fill) can shorten the service life a lot, for brass and stainless steel nozzles to a fraction. Check nozzle and plate yourself regularly and set a lower limit if you print a lot of abrasive material.',
            )}
          />
          <Text style={{ color: C.text3, fontSize: 12, lineHeight: 17 }}>
            {tr(
              'Die Stundenzahlen sind eigene, vorsichtige Schätzungen: Die Hersteller nennen keine festen Stunden. Bambu Lab behandelt Druckplatten als Verschleißteil, das ersetzt wird, wenn die Oberfläche beschädigt ist oder nicht mehr haftet; welche Düse zu welchem Filament passt und dass abrasives Filament Messingdüsen schnell verschleißt, steht in den Quellen unten.',
              'The hours are our own cautious estimates: manufacturers give no fixed hours. Bambu Lab treats build plates as a wear part to replace when the surface is damaged or no longer holds; which nozzle suits which filament and that abrasive filament wears brass nozzles quickly is described in the sources below.',
            )}
          </Text>
          <QuellenListe quellen={QUELLEN_VERSCHLEISS} />
        </Section>

        <Section>
          <Card>
            <TextField label={tr('Notiz', 'Note')} value={t.notiz} onChange={(v) => set('notiz', v)} multiline placeholder={tr('z. B. Kaufdatum, Händler', 'e.g. purchase date, shop')} />
          </Card>
        </Section>

        <Button title={tr('Sichern', 'Save')} onPress={save} />
        {existing ? (
          <Button
            title={t.aktiv ? tr('Ausmustern', 'Retire') : tr('Wieder einsetzen', 'Reactivate')}
            kind="secondary"
            onPress={() => {
              saveTeil({ ...t, aktiv: !t.aktiv });
              router.back();
            }}
          />
        ) : null}
        {existing ? (
          <Button
            title={tr('Löschen', 'Delete')}
            kind="danger"
            onPress={() =>
              confirm(
                tr('Teil löschen?', 'Delete part?'),
                used
                  ? tr(`Wird in ${used} Aufträgen verwendet, die Zuordnung geht verloren. Tipp: lieber ausmustern.`, `Used in ${used} orders, the link will be lost. Tip: retire it instead.`)
                  : tr(`„${teilName(t)}“ wird entfernt.`, `“${teilName(t)}” will be removed.`),
                () => {
                  deleteTeil(t.id);
                  router.back();
                },
              )
            }
          />
        ) : null}
      </Screen>
    </>
  );
}
