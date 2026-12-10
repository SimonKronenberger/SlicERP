import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Swatch } from '@/components/farbe';
import { Button, Card, Row, Section, SelectField, Sheet, TextField } from '@/components/ui';
import { S } from '@/constants/theme';
import { confirm } from '@/lib/confirm';
import { spulenHex } from '@/lib/filament';
import { num } from '@/lib/format';
import { tr } from '@/lib/i18n';
import { elternOrt, kurzName, liegtIn, nachLoeschen, ortName, sortiert, teile, TRENNER, umbenannt } from '@/lib/lagerorte';
import { useData, useStore } from '@/lib/store';

/** Reiter „Lager“: Lagerorte verwalten und Spulen und Extras nach Ort zeigen */
export function LagerTab() {
  const data = useData();
  const orte = data.settings.lagerorte ?? [];
  const [neu, setNeu] = useState('');
  const [neuIn, setNeuIn] = useState('');
  const [bearbeiten, setBearbeiten] = useState<{ alt: string; name: string; eltern: string } | null>(null);
  const baum = sortiert(orte);
  const wahl = (liste: string[]) => liste.map((o) => ({ value: o, label: o }));

  /** Orte neu benennen (z. B. umbenannt, verschoben, gelöscht): Spulen und Extras ziehen mit */
  const umstellen = (neuerName: (ort: string) => string, liste: string[]) => {
    const { saveMaterial, saveExtraItem, setSettings } = useStore.getState();
    const neuOrt = (o?: string) => (o ? neuerName(o) || undefined : undefined);
    for (const m of data.materials) {
      if (m.spools.some((s) => neuOrt(s.lagerort) !== s.lagerort))
        saveMaterial({ ...m, spools: m.spools.map((s) => ({ ...s, lagerort: neuOrt(s.lagerort) })) });
    }
    for (const x of data.extraItems) if (neuOrt(x.lagerort) !== x.lagerort) saveExtraItem({ ...x, lagerort: neuOrt(x.lagerort) });
    setSettings({ lagerorte: [...new Set(liste.map(neuerName).filter(Boolean))] });
  };

  const neuerOrt = neu.trim() ? ortName(orte.includes(neuIn) ? neuIn : '', neu.trim()) : '';
  const gueltig = (name: string) => !!name.trim() && !name.includes(TRENNER.trim());
  const hinzufuegen = () => {
    if (!gueltig(neu) || orte.includes(neuerOrt)) return;
    useStore.getState().setSettings({ lagerorte: [...orte, neuerOrt] });
    setNeu('');
  };

  const ziel = bearbeiten ? ortName(bearbeiten.eltern, bearbeiten.name.trim()) : '';

  const spulen = data.materials.flatMap((m) => m.spools.filter((s) => s.restGramm > 0).map((s) => ({ m, s })));
  const gruppen = [...baum, ''].map((ort) => ({
    ort,
    spulen: spulen.filter((x) => (x.s.lagerort ?? '') === ort || (ort === '' && x.s.lagerort && !orte.includes(x.s.lagerort))),
    extras: data.extraItems.filter((x) => (x.lagerort ?? '') === ort || (ort === '' && x.lagerort && !orte.includes(x.lagerort))),
  }));

  return (
    <>
      <Section
        title={tr('Lagerorte', 'Locations')}
        footer={tr('Zum Beispiel Regal, Trockenbox oder Keller. Ein Ort kann in einem anderen liegen, z. B. ein Fach im Regal. Den Ort wählst du an der Spule oder am Extra.', 'For example shelf, dry box or basement. A location can sit inside another one, e.g. a compartment in a shelf. Pick it on the spool or extra.')}
      >
        <Card>
          {orte.length === 0 ? <Row label={tr('Noch keine Lagerorte', 'No locations yet')} tone="muted" /> : null}
          {baum.map((o) => (
            <Row
              key={o}
              label={kurzName(o)}
              left={teile(o).length > 1 ? <View style={{ width: (teile(o).length - 1) * S.lg }} /> : undefined}
              chevron
              onPress={() => setBearbeiten({ alt: o, name: kurzName(o), eltern: elternOrt(o) })}
            />
          ))}
          <TextField label={tr('Neuer Ort', 'New location')} value={neu} onChange={setNeu} placeholder={tr('z. B. Trockenbox', 'e.g. dry box')} onSubmitEditing={hinzufuegen} />
          {orte.length ? (
            <SelectField label={tr('Liegt in', 'Inside')} value={orte.includes(neuIn) ? neuIn : ''} options={wahl(baum)} onChange={setNeuIn} allowEmpty={tr('Oberste Ebene', 'Top level')} placeholder={tr('Oberste Ebene', 'Top level')} />
          ) : null}
        </Card>
        <Button title={tr('+ Lagerort', '+ Location')} kind="secondary" small onPress={hinzufuegen} disabled={!gueltig(neu) || orte.includes(neuerOrt)} />
      </Section>

      {gruppen.map((g) =>
        g.spulen.length || g.extras.length ? (
          <Section key={g.ort || 'ohne'} title={g.ort || tr('Ohne Lagerort', 'No location')}>
            <Card>
              {g.spulen.map(({ m, s }) => (
                <Row
                  key={s.id}
                  extra={<Swatch hex={spulenHex(m, s)} size={20} />}
                  label={m.name}
                  sub={[s.farbe, s.fremd ? data.settings.rollenFremd?.trim() || tr('fremd', 'third-party') : ''].filter(Boolean).join(' · ')}
                  value={`${num(s.restGramm, 0)} g`}
                  chevron
                  onPress={() => router.push({ pathname: '/stammdaten/material', params: { id: m.id } })}
                />
              ))}
              {g.extras.map((x) => (
                <Row
                  key={x.id}
                  label={x.name}
                  sub="Extra"
                  value={x.bestand === null ? '–' : `${num(x.bestand)} ${tr('Stk', 'pcs')}`}
                  chevron
                  onPress={() => router.push({ pathname: '/stammdaten/extra', params: { id: x.id } })}
                />
              ))}
            </Card>
          </Section>
        ) : null,
      )}

      <Sheet visible={bearbeiten !== null} title={tr('Lagerort', 'Location')} onClose={() => setBearbeiten(null)}>
        <View style={{ gap: S.lg }}>
          <Card>
            <TextField label="Name" value={bearbeiten?.name ?? ''} onChange={(v) => setBearbeiten((b) => (b ? { ...b, name: v } : b))} />
            <SelectField
              label={tr('Liegt in', 'Inside')}
              value={bearbeiten?.eltern ?? ''}
              options={wahl(baum.filter((o) => !bearbeiten || !liegtIn(o, bearbeiten.alt)))}
              onChange={(v) => setBearbeiten((b) => (b ? { ...b, eltern: v } : b))}
              allowEmpty={tr('Oberste Ebene', 'Top level')}
              placeholder={tr('Oberste Ebene', 'Top level')}
            />
          </Card>
          <Button
            title={tr('Speichern', 'Save')}
            disabled={!gueltig(bearbeiten?.name ?? '') || (ziel !== bearbeiten?.alt && orte.includes(ziel))}
            onPress={() => {
              if (bearbeiten && ziel !== bearbeiten.alt) umstellen((o) => umbenannt(o, bearbeiten.alt, ziel), orte);
              setBearbeiten(null);
            }}
          />
          <Button
            title={tr('Lagerort löschen', 'Delete location')}
            kind="danger"
            onPress={() => {
              const b = bearbeiten;
              if (!b) return;
              const oben = elternOrt(b.alt);
              confirm(
                tr('Lagerort löschen?', 'Delete location?'),
                oben
                  ? tr(`Inhalt und Unterorte von „${b.alt}“ rücken nach „${oben}“.`, `Contents and sub-locations of “${b.alt}” move to “${oben}”.`)
                  : tr(`Spulen und Extras in „${b.alt}“ stehen danach ohne Lagerort da, Unterorte rücken nach oben.`, `Spools and extras in “${b.alt}” will have no location, sub-locations move to the top level.`),
                () => {
                  umstellen((o) => nachLoeschen(o, b.alt), orte);
                  setBearbeiten(null);
                },
              );
            }}
          />
        </View>
      </Sheet>
    </>
  );
}
