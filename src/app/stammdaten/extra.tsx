import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { openLink } from '@/components/stock';
import { useFunktion } from '@/components/gewerbe';
import { Button, Card, HeaderButton, NumField, Row, Screen, Section, SelectField, TextField } from '@/components/ui';
import { extraEinkaufStueck, extraVerkaufStueck } from '@/lib/calc';
import { confirm } from '@/lib/confirm';
import { eur, num } from '@/lib/format';
import { cur, tr } from '@/lib/i18n';
import { extraStatus } from '@/lib/stock';
import { sortiert } from '@/lib/lagerorte';
import { uid, useData, useStore } from '@/lib/store';
import type { ExtraItem } from '@/lib/types';

export default function ExtraEdit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { saveExtraItem, deleteExtraItem, saveOrder } = useStore.getState();
  const existing = data.extraItems.find((x) => x.id === id);
  const [x, setX] = useState<ExtraItem>(existing ?? { id: uid(), name: '', packungspreis: null, stueckJePackung: null, notiz: '', bestand: null, mindestBestand: null, link: '' });
  const set = <K extends keyof ExtraItem>(k: K, v: ExtraItem[K]) => setX((e) => ({ ...e, [k]: v }));
  const ek = extraEinkaufStueck(x);
  const st = extraStatus(data, x);
  const stk = tr('Stk', 'pcs');
  const fLager = useFunktion('lagerorte');
  const lagerorte = sortiert(data.settings.lagerorte ?? []);

  const save = () => {
    const name = x.name.trim();
    if (!name) return;
    // Umbenennen: Aufträge, die das Extra nutzen, mitziehen
    if (existing && existing.name !== name) {
      for (const o of data.orders) {
        if (!o.frozen && o.extras.some((e) => e.name === existing.name)) saveOrder({ ...o, extras: o.extras.map((e) => (e.name === existing.name ? { ...e, name } : e)) });
      }
    }
    saveExtraItem({ ...x, name });
    router.back();
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? x.name || 'Extra' : tr('Neues Extra', 'New extra'),
          headerLeft: () => <HeaderButton title={tr('Abbrechen', 'Cancel')} onPress={() => router.back()} />,
          headerRight: () => <HeaderButton title={tr('Sichern', 'Save')} onPress={save} />,
        }}
      />
      <Screen>
        <Section title="Extra" footer={tr('Packungspreis und Stück je Packung eintragen, der Stückpreis rechnet sich.', 'Enter pack price and pieces per pack, the unit price is calculated.')}>
          <Card>
            <TextField label="Name" value={x.name} onChange={(v) => set('name', v)} placeholder={tr('z. B. Magnet 6x3', 'e.g. magnet 6x3')} />
            <NumField label={tr('Packungspreis', 'Pack price')} value={x.packungspreis} onChange={(v) => set('packungspreis', v)} unit={cur()} />
            <NumField label={tr('Stück je Packung', 'Pieces per pack')} value={x.stueckJePackung} onChange={(v) => set('stueckJePackung', v)} />
            <TextField label={tr('Notiz', 'Note')} value={x.notiz} onChange={(v) => set('notiz', v)} />
          </Card>
        </Section>
        <Section
          title={tr('Lager', 'Stock')}
          footer={
            data.settings.abbuchenBei === 'Auftrag'
              ? tr(
                  'Bestand leer = wird nicht geführt. Mit Bestand wird ab Status „Auftrag“ automatisch abgebucht (wie beim Filament). Zuordnung über den Namen im Auftrag.',
                  'Empty stock = not tracked. With stock, items are booked out automatically from status “Order” (like filament). Matched by the name in the order.',
                )
              : tr(
                  'Bestand leer = wird nicht geführt. Mit Bestand wird beim Status „Bezahlt“ automatisch abgebucht (wie beim Filament). Zuordnung über den Namen im Auftrag.',
                  'Empty stock = not tracked. With stock, items are booked out automatically at status “Paid” (like filament). Matched by the name in the order.',
                )
          }
        >
          <Card>
            <NumField label={tr('Bestand', 'Stock')} value={x.bestand} onChange={(v) => set('bestand', v)} unit={stk} placeholder={tr('nicht geführt', 'not tracked')} />
            {x.bestand !== null ? (
              <NumField label={tr('Mindestbestand', 'Minimum stock')} sub={tr('Warnung darunter', 'warning below')} value={x.mindestBestand} onChange={(v) => set('mindestBestand', v)} unit={stk} placeholder="0" />
            ) : null}
            {x.bestand !== null ? <Row label={tr('Reserviert für offene Aufträge', 'Reserved for open orders')} value={`${num(st.reserviert)} ${stk}`} /> : null}
            {x.bestand !== null ? <Row label={tr('Frei', 'Free')} value={`${num(st.frei)} ${stk}`} tone={st.fehlt ? 'red' : st.knapp ? 'red' : 'green'} bold /> : null}
            {fLager ? (
              <SelectField
                label={tr('Lagerort', 'Location')}
                value={x.lagerort ?? ''}
                options={(x.lagerort && !lagerorte.includes(x.lagerort) ? [x.lagerort, ...lagerorte] : lagerorte).map((l) => ({ value: l, label: l }))}
                onChange={(v) => set('lagerort', v || undefined)}
                allowEmpty={tr('Ohne Lagerort', 'No location')}
                placeholder={lagerorte.length ? tr('Ohne', 'None') : tr('Lagerorte unter Stammdaten → Lager anlegen', 'Add locations under Inventory → Storage')}
              />
            ) : null}
            <TextField label={tr('Produktlink', 'Product link')} value={x.link} onChange={(v) => set('link', v)} placeholder="https://…" autoCapitalize="none" keyboardType="url" />
          </Card>
          {x.link ? <Button title={tr('Zum Produkt ↗', 'View product ↗')} kind="secondary" small onPress={() => openLink(x.link)} /> : null}
        </Section>
        <Section title={tr('Ergebnis', 'Result')}>
          <Card>
            <Row label={tr('Einkauf je Stück', 'Purchase per piece')} value={eur(ek, 4)} />
            <Row label={tr('Verkauf je Stück', 'Sale per piece')} sub={tr('mit Aufschlag auf Extras', 'with markup on extras')} value={eur(extraVerkaufStueck(ek, data.settings))} tone="accent" bold />
          </Card>
        </Section>
        <Button title={tr('Sichern', 'Save')} onPress={save} disabled={!x.name.trim()} />
        {existing ? (
          <Button
            title={tr('Extra löschen', 'Delete extra')}
            kind="danger"
            onPress={() =>
              confirm(
                tr('Extra löschen?', 'Delete extra?'),
                tr(
                  `„${x.name}“ wird aus der Extraliste entfernt. Aufträge, die es nutzen, zeigen dann „Extra ohne Preis“.`,
                  `“${x.name}” will be removed from the extras list. Orders using it will then show “Extra without price”.`,
                ),
                () => {
                  deleteExtraItem(x.id);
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
