import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Badge, Button, Card, HeaderButton, Row, Screen, Section, Stat, StatGrid, TextField } from '@/components/ui';
import { ergebnis } from '@/lib/calc';
import { confirm } from '@/lib/confirm';
import { date, eur } from '@/lib/format';
import { tr } from '@/lib/i18n';
import { uid, useData, useStore } from '@/lib/store';
import type { Kunde } from '@/lib/types';

export default function KundeEdit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { saveKunde, deleteKunde } = useStore.getState();
  const existing = data.kunden.find((k) => k.id === id);
  const [k, setK] = useState<Kunde>(existing ?? { id: uid(), name: '', adresse: '', email: '', telefon: '', notiz: '' });
  const set = <K extends keyof Kunde>(key: K, v: Kunde[K]) => setK((x) => ({ ...x, [key]: v }));

  const orders = data.orders.filter((o) => o.kundeId === k.id).sort((a, b) => b.nr - a.nr);
  const bezahlt = orders.filter((o) => o.status === 'Bezahlt').map((o) => ergebnis(o, data));
  const umsatz = bezahlt.reduce((a, r) => a + r.preisGueltig, 0);
  const offen = orders.filter((o) => o.status === 'Angebot' || o.status === 'Auftrag').length;
  const doppelt = data.kunden.some((x) => x.id !== k.id && x.name.trim().toLowerCase() === k.name.trim().toLowerCase());

  const save = () => {
    if (!k.name.trim() || doppelt) return;
    saveKunde({ ...k, name: k.name.trim() });
    router.back();
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? k.name || tr('Kunde', 'Customer') : tr('Neuer Kunde', 'New customer'),
          headerRight: () => <HeaderButton title={tr('Sichern', 'Save')} onPress={save} />,
        }}
      />
      <Screen>
        {existing ? (
          <StatGrid>
            <Stat label={tr('Umsatz bezahlt', 'Revenue paid')} value={eur(umsatz)} tone="accent" />
            <Stat label={tr('Aufträge', 'Orders')} value={String(orders.length)} sub={offen ? tr(`${offen} offen`, `${offen} open`) : undefined} />
          </StatGrid>
        ) : null}

        <Section
          title={tr('Kontakt', 'Contact')}
          footer={
            doppelt
              ? tr('Diesen Namen gibt es schon im Kundenstamm.', 'This name already exists in your customers.')
              : tr('Die Adresse erscheint auf Angebot, Auftragsbestätigung und Rechnung.', 'The address appears on quote, order confirmation and invoice.')
          }
        >
          <Card>
            <TextField label="Name" value={k.name} onChange={(v) => set('name', v)} placeholder={tr('Vor- und Nachname oder Firma', 'Full name or company')} />
            <TextField label={tr('Adresse', 'Address')} value={k.adresse} onChange={(v) => set('adresse', v)} placeholder={tr('Straße Nr.\nPLZ Ort', 'Street and number\nPostcode and town')} multiline />
            <TextField label={tr('E-Mail', 'Email')} value={k.email} onChange={(v) => set('email', v)} placeholder="name@example.com" autoCapitalize="none" keyboardType="email-address" />
            <TextField label={tr('Telefon', 'Phone')} value={k.telefon} onChange={(v) => set('telefon', v)} placeholder="optional" keyboardType="phone-pad" />
            <TextField label={tr('Notiz', 'Note')} value={k.notiz} onChange={(v) => set('notiz', v)} multiline placeholder={tr('z. B. bevorzugte Farben', 'e.g. preferred colours')} />
          </Card>
        </Section>

        {orders.length ? (
          <Section title={tr('Aufträge', 'Orders')}>
            <Card>
              {orders.map((o) => {
                const r = ergebnis(o, data);
                return (
                  <Row
                    key={o.id}
                    label={`${o.nr} · ${o.teil || tr('Ohne Bezeichnung', 'Untitled')}`}
                    sub={[o.datum ? date(o.datum) : '', o.archiv ? `${tr('Archiv', 'Archive')} ${o.archiv}` : ''].filter(Boolean).join(' · ') || undefined}
                    value={r.pruefung === 'OK' ? eur(r.preisGueltig) : <Badge status={o.status} />}
                    chevron
                    onPress={() => router.push({ pathname: '/auftrag/[id]', params: { id: o.id } })}
                  />
                );
              })}
            </Card>
          </Section>
        ) : null}

        <Button title={tr('Sichern', 'Save')} onPress={save} disabled={!k.name.trim() || doppelt} />
        {existing ? (
          <Button
            title={tr('Kunde löschen', 'Delete customer')}
            kind="danger"
            onPress={() =>
              confirm(
                tr('Kunde löschen?', 'Delete customer?'),
                orders.length
                  ? tr(`Die ${orders.length} Aufträge behalten den Namen, verlieren aber die Verknüpfung.`, `The ${orders.length} orders keep the name but lose the link.`)
                  : tr(`„${k.name}“ wird entfernt.`, `“${k.name}” will be removed.`),
                () => {
                  deleteKunde(k.id);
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
