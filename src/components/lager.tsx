import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Swatch } from '@/components/farbe';
import { Button, Card, Row, Section, Sheet, TextField } from '@/components/ui';
import { S } from '@/constants/theme';
import { confirm } from '@/lib/confirm';
import { spulenHex } from '@/lib/filament';
import { num } from '@/lib/format';
import { tr } from '@/lib/i18n';
import { useData, useStore } from '@/lib/store';

/** Reiter „Lager“: Lagerorte verwalten und Spulen und Extras nach Ort zeigen */
export function LagerTab() {
  const data = useData();
  const orte = data.settings.lagerorte ?? [];
  const [neu, setNeu] = useState('');
  const [bearbeiten, setBearbeiten] = useState<{ alt: string; name: string } | null>(null);

  /** Ort umbenennen (name) oder entfernen (null): Spulen und Extras ziehen mit */
  const umstellen = (alt: string, name: string | null) => {
    const { saveMaterial, saveExtraItem, setSettings } = useStore.getState();
    for (const m of data.materials) {
      if (m.spools.some((s) => s.lagerort === alt))
        saveMaterial({ ...m, spools: m.spools.map((s) => (s.lagerort === alt ? { ...s, lagerort: name ?? undefined } : s)) });
    }
    for (const x of data.extraItems) if (x.lagerort === alt) saveExtraItem({ ...x, lagerort: name ?? undefined });
    setSettings({ lagerorte: name === null ? orte.filter((o) => o !== alt) : orte.map((o) => (o === alt ? name : o)) });
  };

  const hinzufuegen = () => {
    const name = neu.trim();
    if (!name || orte.includes(name)) return;
    useStore.getState().setSettings({ lagerorte: [...orte, name] });
    setNeu('');
  };

  const spulen = data.materials.flatMap((m) => m.spools.filter((s) => s.restGramm > 0).map((s) => ({ m, s })));
  const gruppen = [...orte, ''].map((ort) => ({
    ort,
    spulen: spulen.filter((x) => (x.s.lagerort ?? '') === ort || (ort === '' && x.s.lagerort && !orte.includes(x.s.lagerort))),
    extras: data.extraItems.filter((x) => (x.lagerort ?? '') === ort || (ort === '' && x.lagerort && !orte.includes(x.lagerort))),
  }));

  return (
    <>
      <Section
        title={tr('Lagerorte', 'Locations')}
        footer={tr('Zum Beispiel Regal, Trockenbox oder Keller. Den Ort wählst du an der Spule oder am Extra.', 'For example shelf, dry box or basement. Pick the location on the spool or extra.')}
      >
        <Card>
          {orte.length === 0 ? <Row label={tr('Noch keine Lagerorte', 'No locations yet')} tone="muted" /> : null}
          {orte.map((o) => (
            <Row key={o} label={o} chevron onPress={() => setBearbeiten({ alt: o, name: o })} />
          ))}
          <TextField label={tr('Neuer Ort', 'New location')} value={neu} onChange={setNeu} placeholder={tr('z. B. Trockenbox', 'e.g. dry box')} onSubmitEditing={hinzufuegen} />
        </Card>
        <Button title={tr('+ Lagerort', '+ Location')} kind="secondary" small onPress={hinzufuegen} disabled={!neu.trim() || orte.includes(neu.trim())} />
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
          </Card>
          <Button
            title={tr('Umbenennen', 'Rename')}
            disabled={!bearbeiten?.name.trim() || (bearbeiten.name.trim() !== bearbeiten.alt && orte.includes(bearbeiten.name.trim()))}
            onPress={() => {
              if (bearbeiten && bearbeiten.name.trim() !== bearbeiten.alt) umstellen(bearbeiten.alt, bearbeiten.name.trim());
              setBearbeiten(null);
            }}
          />
          <Button
            title={tr('Lagerort löschen', 'Delete location')}
            kind="danger"
            onPress={() => {
              const b = bearbeiten;
              if (!b) return;
              confirm(
                tr('Lagerort löschen?', 'Delete location?'),
                tr(`Spulen und Extras in „${b.alt}“ stehen danach ohne Lagerort da.`, `Spools and extras in “${b.alt}” will have no location afterwards.`),
                () => {
                  umstellen(b.alt, null);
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
