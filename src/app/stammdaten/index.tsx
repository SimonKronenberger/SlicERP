import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput } from 'react-native';


import { SwatchStack } from '@/components/farbe';
import { useFunktion } from '@/components/gewerbe';
import { LagerTab } from '@/components/lager';
import { openLink } from '@/components/stock';
import { Button, Card, Empty, HeaderButton, Row, Screen, Section, Segmented } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { ergebnis, euroJeKg, extraEinkaufStueck, kgPreis, extraVerkaufStueck, maschinensatz, slots, werkzeuge } from '@/lib/calc';
import { spulenHex } from '@/lib/filament';
import { eur, hours, num } from '@/lib/format';
import { anzeige, tr } from '@/lib/i18n';
import { bestandFremd, extraStatus, materialStatus } from '@/lib/stock';
import { laufzeit, teilName } from '@/lib/wear';
import { useData } from '@/lib/store';
import { KLASSEN } from '@/lib/types';

type Tab = 'material' | 'extra' | 'lager' | 'drucker' | 'kunde';

export default function Stammdaten() {
  const data = useData();
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const [tab, setTab] = useState<Tab>(params.tab ?? 'material');
  // Sprung aus einer Warnung: passenden Reiter zeigen (beim Rendern angleichen, kein Effekt nötig)
  const [letzterSprung, setLetzterSprung] = useState(params.tab);
  if (params.tab !== letzterSprung) {
    setLetzterSprung(params.tab);
    if (params.tab) setTab(params.tab);
  }
  const [suche, setSuche] = useState('');
  const fLager = useFunktion('lagerorte');
  const favoriten = (data.settings.favoriten ?? []).map((f) => f.toLowerCase());
  const istFav = (h: string) => !!h.trim() && favoriten.includes(h.trim().toLowerCase());
  const knapp = data.materials.map((m) => materialStatus(data, m)).filter((x) => x.knapp);
  const extrasKnapp = data.extraItems.map((e) => extraStatus(data, e)).filter((x) => x.knapp);
  // Der Reiter „Lager“ hat keine eigene Bearbeiten-Seite (seine Einträge öffnen Material oder Extra)
  const open = (id: string) => {
    if (tab !== 'lager') router.push({ pathname: `/stammdaten/${tab}`, params: { id } });
  };
  const openTeil = (id: string, art: 'duese' | 'platte') => router.push({ pathname: '/stammdaten/teil', params: { id, art } });
  const kunden = [...data.kunden]
    .filter((k) => !suche.trim() || `${k.name} ${k.email} ${k.adresse}`.toLowerCase().includes(suche.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const teilRow = (t: (typeof data.teile)[number]) => {
    const l = laufzeit(t, data);
    const drucker = data.printers.find((p) => p.id === t.druckerId)?.name ?? tr('alle Drucker', 'all printers');
    return (
      <Row
        key={t.id}
        label={teilName(t)}
        sub={[anzeige(t.typ), drucker, t.aktiv ? '' : tr('ausgemustert', 'retired')].filter(Boolean).join(' · ')}
        value={`${hours(l.stunden)}${t.grenzeStunden ? ` / ${num(t.grenzeStunden)} h` : ''}`}
        tone={l.faellig ? 'red' : t.aktiv ? 'default' : 'muted'}
        chevron
        onPress={() => openTeil(t.id, t.art)}
      />
    );
  };
  const nachkaufenFooter = tr('Freier Bestand (nach offenen Aufträgen) unter dem Mindestbestand.', 'Free stock (after open orders) below the minimum stock.');

  return (
    <>
      <Stack.Screen options={{ headerRight: () => (tab === 'lager' ? null : <HeaderButton title={tr('Neu', 'New')} onPress={() => open('neu')} />) }} />
      <Screen>
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'material', label: 'Material' },
            { value: 'extra', label: 'Extras' },
            ...(fLager ? [{ value: 'lager' as Tab, label: tr('Lager', 'Storage') }] : []),
            { value: 'drucker', label: tr('Drucker', 'Printers') },
            { value: 'kunde', label: tr('Kunden', 'Customers') },
          ]}
        />

        {tab === 'material' && knapp.length > 0 && (
          <Section title={tr('Nachkaufen', 'Restock')} footer={nachkaufenFooter}>
            <Card>
              {knapp.map((x) => (
                <Row
                  key={x.material.id}
                  label={x.material.name}
                  sub={x.fehlt ? tr(`fehlen ${num(-x.frei, 0)} g für offene Aufträge`, `${num(-x.frei, 0)} g missing for open orders`) : tr(`noch ${num(x.frei, 0)} g frei`, `${num(x.frei, 0)} g free`)}
                  value={x.material.link ? <Button title={tr('Kaufen ↗', 'Buy ↗')} kind="ghost" small onPress={() => openLink(x.material.link)} /> : undefined}
                  onPress={() => open(x.material.id)}
                />
              ))}
            </Card>
          </Section>
        )}

        {tab === 'material' &&
          [...KLASSEN, ''].map((k) => {
            const list = data.materials.filter((m) => m.klasse === k).sort((a, b) => Number(istFav(b.hersteller)) - Number(istFav(a.hersteller)));
            if (!list.length) return null;
            return (
              <Section key={k || 'ohne'} title={k || tr('Ohne Klasse', 'No class')}>
                <Card>
                  {list.map((m) => {
                    const kg = kgPreis(m);
                    const uvp = euroJeKg(m) === null && kg !== null;
                    const st = materialStatus(data, m);
                    const voll = m.spools.filter((sp) => sp.restGramm > 0 && !sp.fremd).length;
                    const fremd = m.spools.filter((sp) => sp.restGramm > 0 && sp.fremd).length;
                    return (
                      <Row
                        key={m.id}
                        extra={<SwatchStack farben={m.spools.filter((sp) => sp.restGramm > 0).map((sp) => spulenHex(m, sp))} />}
                        label={(istFav(m.hersteller) ? '★ ' : '') + m.name}
                        sub={[
                          m.hersteller,
                          `${voll} ${voll === 1 ? tr('Spule', 'spool') : tr('Spulen', 'spools')}`,
                          fremd ? `+ ${fremd} ${data.settings.rollenFremd?.trim() || tr('fremd', 'third-party')} (${num(bestandFremd(m), 0)} g)` : '',
                          kg === null ? tr('Preis fehlt', 'No price') : `${eur(kg)}/kg${uvp ? tr(' (UVP)', ' (list price)') : ''}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        value={`${num(st.bestand, 0)} g`}
                        tone={st.knapp ? 'red' : 'default'}
                        chevron
                        onPress={() => open(m.id)}
                      />
                    );
                  })}
                </Card>
              </Section>
            );
          })}
        {tab === 'material' && data.materials.length === 0 && <Empty title={tr('Noch kein Material', 'No material yet')} />}

        {tab === 'extra' && extrasKnapp.length > 0 && (
          <Section title={tr('Nachkaufen', 'Restock')} footer={nachkaufenFooter}>
            <Card>
              {extrasKnapp.map((x) => (
                <Row
                  key={x.item.id}
                  label={x.item.name}
                  sub={x.fehlt ? tr(`fehlen ${num(-x.frei)} Stück für offene Aufträge`, `${num(-x.frei)} pcs missing for open orders`) : tr(`noch ${num(x.frei)} Stück frei`, `${num(x.frei)} pcs free`)}
                  value={x.item.link ? <Button title={tr('Kaufen ↗', 'Buy ↗')} kind="ghost" small onPress={() => openLink(x.item.link)} /> : undefined}
                  onPress={() => open(x.item.id)}
                />
              ))}
            </Card>
          </Section>
        )}

        {tab === 'extra' && (
          <Section
            title={tr('Extraliste', 'Extras list')}
            footer={tr(
              `Verkauf = Einkauf + ${num(data.settings.aufschlagExtras * 100)} % Aufschlag auf Extras (Einstellungen).`,
              `Sale = purchase + ${num(data.settings.aufschlagExtras * 100)} % markup on extras (Settings).`,
            )}
          >
            <Card>
              {data.extraItems.length === 0 ? <Row label={tr('Noch keine Extras', 'No extras yet')} tone="muted" /> : null}
              {data.extraItems.map((x) => {
                const ek = extraEinkaufStueck(x);
                const st = extraStatus(data, x);
                return (
                  <Row
                    key={x.id}
                    label={x.name}
                    sub={[
                      ek === null
                        ? tr('Kein Preis', 'No price')
                        : tr(`Einkauf ${eur(ek, 4)}, Verkauf ${eur(extraVerkaufStueck(ek, data.settings))}`, `Purchase ${eur(ek, 4)}, sale ${eur(extraVerkaufStueck(ek, data.settings))}`),
                      x.bestand === null ? tr('Lager nicht geführt', 'Stock not tracked') : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    value={x.bestand === null ? '–' : `${num(x.bestand)} ${tr('Stk', 'pcs')}`}
                    tone={ek === null || st.knapp ? 'red' : 'default'}
                    chevron
                    onPress={() => open(x.id)}
                  />
                );
              })}
            </Card>
          </Section>
        )}

        {tab === 'lager' && <LagerTab />}

        {tab === 'drucker' && (
          <Section
            title={tr('Drucker', 'Printers')}
            footer={tr('Maschinensatz = (Anschaffung + Zubehör) / Nutzungsdauer + Wartung.', 'Machine rate = (purchase + accessories) / service life + maintenance.')}
          >
            <Card>
              {data.printers.length === 0 ? <Row label={tr('Noch kein Drucker', 'No printer yet')} tone="muted" /> : null}
              {data.printers.map((p) => (
                <Row
                  key={p.id}
                  label={p.name}
                  sub={
                    p.verkauftFuer !== null
                      ? tr(`verkauft für ${eur(p.verkauftFuer, 0)}`, `sold for ${eur(p.verkauftFuer, 0)}`)
                      : `${p.amsAnzahl ? `${p.amsAnzahl} AMS` : tr('ohne AMS', 'no AMS')}${werkzeuge(p) ? tr(` · ${werkzeuge(p)} Werkzeuge`, ` · ${werkzeuge(p)} tools`) : p.doppelDuese ? tr(' · Doppeldüse', ' · dual nozzle') : ''} · ${slots(p)} ${tr('Filamente', 'filaments')}`
                  }
                  value={`${eur(maschinensatz(p), 3)}/h`}
                  tone="muted"
                  chevron
                  onPress={() => open(p.id)}
                />
              ))}
            </Card>
          </Section>
        )}

        {tab === 'drucker' && (
          <Section
            title={tr('Düsen', 'Nozzles')}
            right={<Button title={tr('+ Düse', '+ Nozzle')} kind="ghost" small onPress={() => openTeil('neu', 'duese')} />}
            footer={tr('Stunden aus gedruckten Aufträgen und Fehldrucken. Die Düse wählst du im Auftrag.', 'Hours from printed orders and failed prints. You pick the nozzle in the order.')}
          >
            <Card>
              {data.teile.filter((t) => t.art === 'duese').length === 0 ? <Row label={tr('Noch keine Düse', 'No nozzle yet')} tone="muted" /> : null}
              {data.teile.filter((t) => t.art === 'duese').sort((a, b) => Number(b.aktiv) - Number(a.aktiv)).map(teilRow)}
            </Card>
          </Section>
        )}
        {tab === 'drucker' && (
          <Section title={tr('Druckplatten', 'Build plates')} right={<Button title={tr('+ Platte', '+ Plate')} kind="ghost" small onPress={() => openTeil('neu', 'platte')} />}>
            <Card>
              {data.teile.filter((t) => t.art === 'platte').length === 0 ? <Row label={tr('Noch keine Druckplatte', 'No build plate yet')} tone="muted" /> : null}
              {data.teile.filter((t) => t.art === 'platte').sort((a, b) => Number(b.aktiv) - Number(a.aktiv)).map(teilRow)}
            </Card>
          </Section>
        )}

        {tab === 'kunde' && (
          <TextInput
            value={suche}
            onChangeText={setSuche}
            placeholder={tr('Kunden suchen', 'Search customers')}
            placeholderTextColor={C.text3}
            style={{ backgroundColor: C.card, borderRadius: R.md, paddingHorizontal: S.lg, paddingVertical: 11, color: C.text, fontSize: 16 }}
            clearButtonMode="while-editing"
          />
        )}
        {tab === 'kunde' && (
          <Section footer={tr('Neue Kunden entstehen automatisch, wenn du im Auftrag einen neuen Namen einträgst.', 'New customers are created automatically when you enter a new name in an order.')}>
            <Card>
              {kunden.length === 0 ? <Row label={suche ? tr('Kein Treffer', 'No match') : tr('Noch keine Kunden', 'No customers yet')} tone="muted" /> : null}
              {kunden.map((k) => {
                const os = data.orders.filter((o) => o.kundeId === k.id);
                const umsatz = os.filter((o) => o.status === 'Bezahlt').reduce((a, o) => a + ergebnis(o, data).preisGueltig, 0);
                return (
                  <Row
                    key={k.id}
                    label={k.name}
                    sub={[`${os.length} ${os.length === 1 ? tr('Auftrag', 'order') : tr('Aufträge', 'orders')}`, k.email].filter(Boolean).join(' · ')}
                    value={umsatz ? eur(umsatz) : ''}
                    chevron
                    onPress={() => open(k.id)}
                  />
                );
              })}
            </Card>
          </Section>
        )}
      </Screen>
    </>
  );
}

