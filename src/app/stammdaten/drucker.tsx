import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { richtwertSub, stromFooter, stromKurz, StromQuelle } from '@/components/strom-richtwerte';
import { DruckkopfFelder, druckkopfHinweis } from '@/components/druckkopf';
import { BambuVerbindungAbschnitt } from '@/components/bambu-ams';
import { MaschinenSchemaAbschnitt } from '@/components/maschinen-schema';
import { desktop } from '@/lib/desktop';
import { Banner, Button, Card, HeaderButton, NumField, Row, Screen, Section, SelectField, TextField } from '@/components/ui';
import { maschinensatz, slots } from '@/lib/calc';
import { confirm } from '@/lib/confirm';
import { DRUCKER_VORLAGEN, mitVorlage, vorlageVon } from '@/lib/drucker-vorlagen';
import { eur } from '@/lib/format';
import { cur, tr } from '@/lib/i18n';
import { uid, useData, useStore } from '@/lib/store';
import { KLASSEN, type Printer } from '@/lib/types';

export default function DruckerEdit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { savePrinter, deletePrinter } = useStore.getState();
  const existing = data.printers.find((p) => p.id === id);
  const [p, setP] = useState<Printer>(
    existing ?? { id: uid(), name: '', anschaffung: 0, zubehoer: 0, nutzungsdauer: 5000, wartung: 0.1, kw: { PLA: 0.15, PETG: 0.18, 'ASA/ABS': 0.25, TPU: 0.15 }, verkauftFuer: null, bambuKennung: '', amsAnzahl: 0, doppelDuese: false },
  );
  const set = <K extends keyof Printer>(k: K, v: Printer[K]) => setP((x) => ({ ...x, [k]: v }));
  const used = data.orders.filter((o) => o.druckerId === p.id).length;
  const vorlage = vorlageVon(p);

  // offene Angebote und Aufträge auf diesem Drucker
  const offen = data.orders.filter((o) => o.druckerId === p.id && (o.status === 'Angebot' || o.status === 'Auftrag') && o.archiv === null).length;
  const neuVerkauft = p.verkauftFuer !== null && (existing?.verkauftFuer ?? null) === null;
  const speichern = () => {
    savePrinter({ ...p, name: p.name.trim() });
    router.back();
  };
  const save = () => {
    if (!p.name.trim()) return;
    // Verkauf frisch eingetragen: nachfragen, weil der Drucker danach beim Planen fehlt
    if (neuVerkauft)
      return confirm(
        tr(`${p.name.trim()} als verkauft speichern?`, `Save ${p.name.trim()} as sold?`),
        tr(
          `Der Drucker steht danach beim Planen nicht mehr zur Auswahl (neue Aufträge, Import, Düsen und Platten). Alte Aufträge behalten ihn und er zählt weiter bei der Refinanzierung.${offen ? `

Achtung: ${offen} offene(s) Angebot/Auftrag läuft noch auf diesem Drucker. Bitte dort einen anderen Drucker wählen.` : ''}`,
          `The printer will no longer be available when planning (new orders, import, nozzles and plates). Old orders keep it and it still counts towards paying off.${offen ? `

Note: ${offen} open quote(s)/order(s) still use this printer. Please choose another printer there.` : ''}`,
        ),
        speichern,
        tr('Als verkauft speichern', 'Save as sold'),
      );
    speichern();
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? p.name || tr('Drucker', 'Printer') : tr('Neuer Drucker', 'New printer'),
          headerLeft: () => <HeaderButton title={tr('Abbrechen', 'Cancel')} onPress={() => router.back()} />,
          headerRight: () => <HeaderButton title={tr('Sichern', 'Save')} onPress={save} />,
        }}
      />
      <Screen>
        <Section
          title={tr('Drucker', 'Printer')}
          footer={tr(
            'Mit einem Bambu-Lab-Modell werden Kennung, Doppeldüse und Richtwerte für den Stromverbrauch vorbelegt. Die Kennung erkennt den Drucker beim Import aus Bambu Studio oder OrcaSlicer.',
            'Picking a Bambu Lab model fills in the slicer ID, dual nozzle and guide values for power draw. The slicer ID recognises the printer when importing from Bambu Studio or OrcaSlicer.',
          )}
        >
          <Card>
            <SelectField
              label={tr('Modell', 'Model')}
              value={vorlage?.id ?? 'andere'}
              options={[...DRUCKER_VORLAGEN.map((v) => ({ value: v.id, label: v.name, sub: stromKurz(v) })), { value: 'andere', label: tr('Anderer Drucker', 'Other printer') }]}
              onChange={(v) => {
                const neu = DRUCKER_VORLAGEN.find((x) => x.id === v);
                if (neu) setP((x) => mitVorlage(x, neu));
                else setP((x) => ({ ...x, bambuKennung: '' }));
              }}
            />
            <TextField label="Name" value={p.name} onChange={(v) => set('name', v)} placeholder={tr('z. B. Bambu X2D', 'e.g. Bambu X2D')} />
            <TextField label={tr('Slicer-Kennung', 'Slicer ID')} value={p.bambuKennung} onChange={(v) => set('bambuKennung', v)} placeholder={tr('z. B. N6', 'e.g. N6')} autoCapitalize="characters" />
          </Card>
        </Section>
        <Section
          title={tr('AMS & Düsen', 'AMS & nozzles')}
          footer={tr(
            'Ein AMS hat 4 Slots, bis zu 4 AMS sind möglich. ',
            'An AMS has 4 slots, up to 4 AMS are possible. ',
          ) + druckkopfHinweis()}
        >
          <Card>
            <SelectField
              label="AMS"
              value={String(p.amsAnzahl)}
              options={[0, 1, 2, 3, 4].map((n) => ({ value: String(n), label: n === 0 ? tr('Kein AMS', 'No AMS') : `${n} AMS (${n * 4} Slots)` }))}
              onChange={(v) => set('amsAnzahl', Number(v))}
            />
            <DruckkopfFelder p={p} onChange={(patch) => setP((x) => ({ ...x, ...patch }))} />
            <Row label={tr('Filamente gleichzeitig', 'Filaments at once')} value={String(slots(p))} tone="accent" bold />
          </Card>
        </Section>
        <Section
          title={tr('Kosten', 'Costs')}
          footer={tr('Nutzungsdauer und Wartung sind Annahmen (Düsen, Platten, Riemen, Kleber).', 'Service life and maintenance are estimates (nozzles, plates, belts, glue).')}
        >
          <Card>
            <NumField label={tr('Anschaffung', 'Purchase price')} value={p.anschaffung} onChange={(v) => set('anschaffung', v ?? 0)} unit={cur()} />
            <NumField label={tr('Zubehör', 'Accessories')} sub={tr('Düsen usw.', 'nozzles etc.')} value={p.zubehoer} onChange={(v) => set('zubehoer', v ?? 0)} unit={cur()} />
            {p.schema?.aktiv ? null : <NumField label={tr('Nutzungsdauer', 'Service life')} value={p.nutzungsdauer} onChange={(v) => set('nutzungsdauer', v ?? 0)} unit="h" />}
            {p.schema?.aktiv ? null : <NumField label={tr('Wartung & Verschleiß', 'Maintenance & wear')} value={p.wartung} onChange={(v) => set('wartung', v ?? 0)} unit={`${cur()}/h`} />}
            <Row
              label={tr('Maschinensatz', 'Machine rate')}
              sub={p.schema?.aktiv ? tr('nach Schema, siehe unten', 'full method, see below') : undefined}
              value={`${eur(maschinensatz(p), 4)}/h`}
              tone="accent"
              bold
            />
          </Card>
        </Section>
        <MaschinenSchemaAbschnitt p={p} onChange={(schema) => set('schema', schema)} />
        {desktop ? <BambuVerbindungAbschnitt printer={p} /> : null}
        <Section title={tr('Leistungsaufnahme je Material', 'Power draw per material')} footer={stromFooter(vorlage)}>
          <Card>
            {KLASSEN.map((k) => (
              <NumField key={k} label={k} sub={richtwertSub(vorlage, k)} value={p.kw[k]} onChange={(v) => set('kw', { ...p.kw, [k]: v ?? 0 })} unit="kW" />
            ))}
          </Card>
          <StromQuelle vorlage={vorlage} kw={p.kw} onUebernehmen={(kw) => set('kw', kw)} />
        </Section>
        <Section
          title={tr('Verkauf', 'Sale')}
          footer={tr('Verkaufte Drucker bleiben für alte Aufträge in der Liste und zählen bei der Refinanzierung. Zum Planen stehen sie nicht mehr zur Wahl; „Verkauft für“ leeren macht ihn wieder verfügbar.', 'Sold printers stay in the list for old orders and count towards paying off. They are no longer offered when planning; clearing “Sold for” makes it available again.')}
        >
          <Card>
            <NumField label={tr('Verkauft für', 'Sold for')} value={p.verkauftFuer} onChange={(v) => set('verkauftFuer', v)} unit={cur()} placeholder={tr('nicht verkauft', 'not sold')} />
          </Card>
          {p.verkauftFuer !== null ? (
            <Banner
              text={
                tr('Verkauft: Dieser Drucker steht beim Planen nicht mehr zur Auswahl (neue Aufträge, Import, Düsen und Platten).', 'Sold: this printer is no longer available when planning (new orders, import, nozzles and plates).') +
                (offen ? tr(` ${offen} offene(s) Angebot/Auftrag läuft noch darauf.`, ` ${offen} open quote(s)/order(s) still use it.`) : '')
              }
            />
          ) : null}
        </Section>
        <Button title={tr('Sichern', 'Save')} onPress={save} disabled={!p.name.trim()} />
        {existing ? (
          <Button
            title={tr('Drucker löschen', 'Delete printer')}
            kind="danger"
            onPress={() =>
              confirm(
                tr('Drucker löschen?', 'Delete printer?'),
                used
                  ? tr(
                      `Wird in ${used} Auftrag/Aufträgen verwendet. Tipp: statt löschen lieber „Verkauft für“ eintragen.`,
                      `Used in ${used} order(s). Tip: rather than deleting, enter “Sold for”.`,
                    )
                  : tr(`„${p.name}“ wird entfernt.`, `“${p.name}” will be removed.`),
                () => {
                  deletePrinter(p.id);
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
