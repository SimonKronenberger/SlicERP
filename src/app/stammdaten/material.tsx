import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Banner, Button, ButtonRow, Card, HeaderButton, NumField, Row, Screen, Section, SelectField, Sheet, TextField } from '@/components/ui';
import { FarbPalette, Swatch } from '@/components/farbe';
import { openLink, StockBar } from '@/components/stock';
import { C, R, S } from '@/constants/theme';
import { euroJeKg, jahresverbrauch, kgPreis } from '@/lib/calc';
import { useFunktion } from '@/components/gewerbe';
import { confirm } from '@/lib/confirm';
import { herstellerParameter, PARAMETER_STAND, UVP_STAND, uvpVon, HERSTELLER, herstellerName, hexNorm, katalogHersteller, klasseVonTyp, namensVorschlag, sortenVon, sorteVon, spulenHex, TYPEN, typenVon, typVon } from '@/lib/filament';
import { eur, num } from '@/lib/format';
import { cur, tr } from '@/lib/i18n';
import { bestandFremd, materialStatus, mindest } from '@/lib/stock';
import { sortiert } from '@/lib/lagerorte';
import { uid, useData, useStore } from '@/lib/store';
import { KLASSEN, type DruckParameter, type Material, type Spool } from '@/lib/types';

const ANDERE = '__andere';
/** Namensvorschlag aus Hersteller, Typ und Sorte (wie das Profil in Bambu Studio heißt) */
const vorschlag = (x: Material) => namensVorschlag(katalogHersteller(x.hersteller), typVon(x), sorteVon(x));

export default function MaterialEdit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { saveMaterial, deleteMaterial } = useStore.getState();
  const existing = data.materials.find((m) => m.id === id);
  const [m, setM] = useState<Material>(
    existing ?? { id: uid(), name: '', hersteller: '', typ: 'PLA', sorte: '', klasse: 'PLA', preisSpule: null, grammSpule: 1000, link: '', mindestGramm: null, spools: [], notiz: '' },
  );
  const [eigenerHersteller, setEigenerHersteller] = useState(!!m.hersteller.trim() && !HERSTELLER.includes(katalogHersteller(m.hersteller)));
  const [spoolId, setSpoolId] = useState<string | null>(null);
  const set = <K extends keyof Material>(k: K, v: Material[K]) => setM((x) => ({ ...x, [k]: v }));
  /** Hersteller, Typ oder Sorte ändern: Klasse folgt dem Typ, Name folgt, solange er nicht von Hand geändert wurde */
  const setKatalog = (patch: Pick<Partial<Material>, 'hersteller' | 'typ' | 'sorte'>) =>
    setM((x) => {
      const auto = !x.name.trim() || x.name === vorschlag(x);
      const neu: Material = { ...x, typ: typVon(x), sorte: sorteVon(x), ...patch };
      if (patch.typ !== undefined) neu.klasse = klasseVonTyp(neu.typ ?? '') || x.klasse;
      // Sorte nur behalten, wenn es sie beim neuen Hersteller/Typ gibt
      if ((patch.hersteller !== undefined || patch.typ !== undefined) && patch.sorte === undefined && !sortenVon(katalogHersteller(neu.hersteller), neu.typ ?? '').includes(neu.sorte ?? ''))
        neu.sorte = '';
      if (auto) neu.name = vorschlag(neu);
      return neu;
    });
  const hk = katalogHersteller(m.hersteller);
  const typ = typVon(m);
  const sorte = sorteVon(m);
  const sorten = sortenVon(hk, typ);
  const eigeneTypen = typenVon(hk);
  const typOptionen = [...eigeneTypen, ...TYPEN.filter((t) => !eigeneTypen.includes(t))].map((t) => ({ value: t, label: t }));
  if (typ && !TYPEN.includes(typ)) typOptionen.unshift({ value: typ, label: typ });
  const eigenKg = euroJeKg(m);
  const uvp = uvpVon(m);
  const kg = kgPreis({ ...m, uvpKg: uvp?.kg ?? null });
  const fLager = useFunktion('lagerorte');
  const lagerorte = sortiert(data.settings.lagerorte ?? []);
  const setSettings = useStore((x) => x.setSettings);
  const favoriten = data.settings.favoriten ?? [];
  const istFav = (h: string) => !!h.trim() && favoriten.some((f) => f.toLowerCase() === h.trim().toLowerCase());
  const favUmschalten = () => {
    const h = m.hersteller.trim();
    if (!h) return;
    setSettings({ favoriten: istFav(h) ? favoriten.filter((f) => f.toLowerCase() !== h.toLowerCase()) : [...favoriten, h] });
  };
  const herstellerListe = [...HERSTELLER.filter((h) => istFav(h)), ...HERSTELLER.filter((h) => !istFav(h))];
  const used = data.orders.filter((o) => o.filamente.some((f) => f.materialId === m.id)).length;
  const st = materialStatus(data, m);
  const spool = m.spools.find((s) => s.id === spoolId) ?? null;
  const trennung = !!data.settings.rollenTrennung;
  const nameEigen = data.settings.rollenEigen?.trim() || tr('Eigene Rollen', 'Own spools');
  const nameFremd = data.settings.rollenFremd?.trim() || tr('Fremde Rollen', 'Third-party spools');
  // Rolle als Bezahlung eines Auftrags: zeigt Auftrag und Kunden
  const rolleVon = (spoolId: string) => {
    const o = data.orders.find((x) => x.rolle?.spoolId === spoolId);
    return o ? tr(`Bezahlung Nr. ${o.nr}${o.kunde ? ` (${o.kunde})` : ''}`, `payment no. ${o.nr}${o.kunde ? ` (${o.kunde})` : ''}`) : '';
  };
  const jahr = String(new Date().getFullYear());
  const vj = jahresverbrauch(data).find((x) => x.jahr === jahr)?.materialien.find((x) => x.id === m.id)?.gramm ?? 0;
  const vjVorher = jahresverbrauch(data).find((x) => x.jahr === String(Number(jahr) - 1))?.materialien.find((x) => x.id === m.id)?.gramm ?? 0;
  const hp = herstellerParameter(m);
  const [paramRev, setParamRev] = useState(0);
  const setParam = (key: keyof DruckParameter, v: number | null) => setM((x) => ({ ...x, parameter: { ...(x.parameter ?? {}), [key]: v } }));
  const eigeneParameter = Object.values(m.parameter ?? {}).some((v) => typeof v === 'number');
  const setSpool = (patch: Partial<Spool>) => setM((x) => ({ ...x, spools: x.spools.map((s) => (s.id === spoolId ? { ...s, ...patch } : s)) }));

  const addSpool = () => {
    const s: Spool = { id: uid(), farbe: '', startGramm: 1000, restGramm: 1000, notiz: '' };
    setM((x) => ({ ...x, spools: [...x.spools, s] }));
    setSpoolId(s.id);
  };

  const save = () => {
    if (!m.name.trim()) return;
    saveMaterial({ ...m, name: m.name.trim(), hersteller: m.hersteller.trim(), typ: typVon(m), sorte: sorteVon(m), link: m.link.trim() });
    router.back();
  };

  // Druckparameter: beim Bearbeiten oben bei den Spulen, beim Anlegen ganz unten
  const parameterAbschnitt = (
    <Section
      title={tr('Druckparameter', 'Print parameters')}
      right={eigeneParameter ? <Button title={tr('Herstellerwerte', 'Manufacturer values')} kind="ghost" small onPress={() => { set('parameter', undefined); setParamRev((r) => r + 1); }} /> : undefined}
      footer={
        hp
          ? tr(
              `Grau = Herstellerangabe aus dem Bambu-Studio-Profil „${hp.profil}“${hp.allgemein ? ' (allgemeines Profil, kein eigenes für diese Sorte)' : ''}, Stand ${PARAMETER_STAND}. Eigene Kalibrierung eintragen überschreibt sie, leer lassen = Herstellerangabe.`,
              `Grey = manufacturer value from the Bambu Studio profile “${hp.profil}”${hp.allgemein ? ' (generic profile, none for this line)' : ''}, as of ${PARAMETER_STAND}. Entering your own calibration overrides it, leave empty = manufacturer value.`,
            )
          : tr('Kein passendes Profil in Bambu Studio gefunden. Trag die Werte vom Etikett oder deiner Kalibrierung ein.', 'No matching profile found in Bambu Studio. Enter the values from the label or your calibration.')
      }>
      <Card>
        {PARAMETER_FELDER.map(([key, de, en, unit]) => {
          const h = hp?.werte[key];
          const eigen = m.parameter?.[key];
          return (
            <NumField
              key={`${key}-${paramRev}`}
              label={tr(de, en)}
              sub={typeof eigen === 'number' ? (typeof h === 'number' ? tr(`eigene Kalibrierung · Hersteller ${num(h)}`, `own calibration · manufacturer ${num(h)}`) : tr('eigene Kalibrierung', 'own calibration')) : undefined}
              value={typeof eigen === 'number' ? eigen : null}
              onChange={(v) => setParam(key, v)}
              unit={unit}
              placeholder={typeof h === 'number' ? num(h) : '–'}
            />
          );
        })}
      </Card>
    </Section>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? m.name || 'Material' : tr('Neues Material', 'New material'),
          headerLeft: () => <HeaderButton title={tr('Abbrechen', 'Cancel')} onPress={() => router.back()} />,
          headerRight: () => <HeaderButton title={tr('Sichern', 'Save')} onPress={save} />,
        }}
      />
      <Screen>
        {/* Bestand auf einen Blick */}
        <View style={styles.hero}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Text style={styles.heroLabel}>{tr('Bestand', 'Stock')}</Text>
              <Text style={[styles.heroValue, st.knapp && { color: C.red }]}>{num(st.bestand, 0)} g</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.heroLabel}>{tr('frei nach offenen Aufträgen', 'free after open orders')}</Text>
              <Text style={[styles.heroSmall, st.fehlt && { color: C.red }]}>{num(st.frei, 0)} g</Text>
            </View>
          </View>
          {bestandFremd(m) > 0 ? <Text style={styles.heroLabel}>{tr(`dazu ${num(bestandFremd(m), 0)} g auf ${nameFremd.toLowerCase()} (nicht im Bestand)`, `plus ${num(bestandFremd(m), 0)} g on ${nameFremd.toLowerCase()} (not in stock)`)}</Text> : null}
          <Text style={styles.heroLabel}>
            {tr(`Verbrauch ${jahr}: ${num(vj, 0)} g`, `Consumption ${jahr}: ${num(vj, 0)} g`)}
            {vjVorher ? tr(` · ${Number(jahr) - 1}: ${num(vjVorher, 0)} g`, ` · ${Number(jahr) - 1}: ${num(vjVorher, 0)} g`) : ''}
          </Text>
          {st.reserviert > 0 ? (
            <Text style={styles.heroLabel}>{tr(`${num(st.reserviert, 0)} g für Aufträge mit Status „Auftrag“ reserviert`, `${num(st.reserviert, 0)} g reserved for orders with status “Order”`)}</Text>
          ) : null}
          {m.link ? <Button title={tr('Zum Produkt ↗', 'View product ↗')} kind="secondary" onPress={() => openLink(m.link)} /> : null}
        </View>
        {st.knapp ? (
          <Banner text={tr(`Unter dem Mindestbestand von ${num(mindest(m, data.settings), 0)} g. Zeit zum Nachkaufen.`, `Below the minimum stock of ${num(mindest(m, data.settings), 0)} g. Time to restock.`)} />
        ) : null}

        <Section
          title={tr('Spulen', 'Spools')}
          right={<Button title={tr('+ Spule', '+ Spool')} kind="ghost" small onPress={addSpool} />}
          footer={
            data.settings.abbuchenBei === 'Auftrag'
              ? tr('Gewichte ohne Leerspule. Ab Status „Auftrag“ wird automatisch abgebucht.', 'Weights without the empty spool. Filament is booked out automatically from status “Order”.')
              : tr('Gewichte ohne Leerspule. Beim Status „Bezahlt“ wird automatisch abgebucht.', 'Weights without the empty spool. Filament is booked out automatically at status “Paid”.')
          }
        >
          <Card>
            {m.spools.length === 0 ? <Row label={tr('Keine Spulen im Regal', 'No spools on the shelf')} sub={tr('Mit „+ Spule“ anlegen', 'Add one with “+ Spool”')} tone="muted" /> : null}
            {(trennung ? [...m.spools].sort((a, b) => Number(!!a.fremd) - Number(!!b.fremd)) : m.spools).map((s, i, liste) => (
              <View key={s.id}>
                {trennung && (i === 0 || !!liste[i - 1].fremd !== !!s.fremd) ? <Text style={styles.gruppe}>{s.fremd ? nameFremd : nameEigen}</Text> : null}
                <Row
                  left={<Swatch hex={spulenHex(m, s)} size={24} />}
                  label={s.farbe || tr('Ohne Farbe', 'No colour')}
                  sub={
                    [
                      s.restGramm <= 0 ? tr('leer', 'empty') : s.startGramm ? tr(`von ${num(s.startGramm, 0)} g`, `of ${num(s.startGramm, 0)} g`) : '',
                      s.fremd && !trennung ? nameFremd : '',
                      s.fremd && s.startGramm ? tr(`${num(Math.max(0, s.startGramm - s.restGramm), 0)} g verbraucht`, `${num(Math.max(0, s.startGramm - s.restGramm), 0)} g used`) : '',
                      rolleVon(s.id),
                    ]
                      .filter(Boolean)
                      .join(' · ') || undefined
                  }
                  value={`${num(s.restGramm, 0)} g`}
                  tone={s.restGramm <= 0 ? 'muted' : 'default'}
                  chevron
                  onPress={() => setSpoolId(s.id)}
                />
                <View style={{ paddingHorizontal: S.lg, paddingBottom: S.md, marginTop: -6 }}>
                  <StockBar value={s.restGramm} max={s.startGramm ?? 1000} warn={s.restGramm < 150} />
                </View>
              </View>
            ))}
          </Card>
        </Section>

        {existing ? parameterAbschnitt : null}

        <Section
          title="Material"
          footer={tr(
            'Hersteller, Materialtypen und Sorten wie in Bambu Studio. Der Name folgt der Auswahl, damit der Import aus Bambu Studio das Material erkennt. Die Klasse bestimmt Strom und Ausschuss in der Kalkulation.',
            'Brands, material types and lines as in Bambu Studio. The name follows the selection so imports from Bambu Studio recognise the material. The class sets power and waste in the calculation.',
          )}
        >
          <Card>
            <SelectField
              label={tr('Hersteller', 'Brand')}
              value={eigenerHersteller ? ANDERE : HERSTELLER.includes(hk) ? hk : ''}
              options={[...herstellerListe.map((h) => ({ value: h, label: (istFav(h) ? '★ ' : '') + herstellerName(h) })), { value: ANDERE, label: tr('Anderer Hersteller …', 'Other brand …') }]}
              onChange={(v) => {
                if (v === ANDERE) {
                  setEigenerHersteller(true);
                  setKatalog({ hersteller: '' });
                } else {
                  setEigenerHersteller(false);
                  setKatalog({ hersteller: v });
                }
              }}
            />
            {eigenerHersteller ? <TextField label={tr('Name des Herstellers', 'Brand name')} value={m.hersteller} onChange={(v) => setKatalog({ hersteller: v })} autoFocus={!m.hersteller} /> : null}
            {m.hersteller.trim() ? (
              <Row
                label={istFav(m.hersteller) ? tr('★ Lieblingshersteller', '★ Favourite brand') : tr('☆ Als Lieblingshersteller merken', '☆ Mark as favourite brand')}
                sub={tr('steht in Listen oben', 'shown first in lists')}
                tone={istFav(m.hersteller) ? 'accent' : 'default'}
                onPress={favUmschalten}
              />
            ) : null}
            <SelectField label="Material" value={typ} options={typOptionen} onChange={(v) => setKatalog({ typ: v })} />
            {sorten.length || sorte ? (
              <SelectField
                label={tr('Sorte', 'Line')}
                value={sorte}
                options={(sorten.includes(sorte) || !sorte ? sorten : [sorte, ...sorten]).map((x) => ({ value: x, label: x }))}
                onChange={(v) => setKatalog({ sorte: v })}
                allowEmpty={tr('Keine bestimmte Sorte', 'No specific line')}
                placeholder={tr('Keine bestimmte', 'None')}
              />
            ) : null}
            <TextField label="Name" value={m.name} onChange={(v) => set('name', v)} placeholder={tr('z. B. SUNLU PLA+', 'e.g. SUNLU PLA+')} />
            <SelectField label={tr('Klasse (Kalkulation)', 'Class (calculation)')} value={m.klasse} options={KLASSEN.map((k) => ({ value: k, label: k }))} onChange={(v) => set('klasse', v as Material['klasse'])} />
            <TextField label={tr('Produktlink', 'Product link')} value={m.link} onChange={(v) => set('link', v)} placeholder="https://…" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
          </Card>
        </Section>

        <Section
          title={tr('Preis', 'Price')}
          footer={tr('Preis und Gewicht je Kauf, z. B. 4er-Pack: 4000 g. Gewicht ohne Leerspule.', 'Price and weight per purchase, e.g. pack of 4: 4000 g. Weight without the empty spool.')}
        >
          <Card>
            <NumField
              label={tr('Preis je Kauf', 'Price per purchase')}
              value={m.preisSpule}
              onChange={(v) => set('preisSpule', v)}
              unit={cur()}
              placeholder={uvp ? num((uvp.kg * (m.grammSpule || 1000)) / 1000, 2) : undefined}
            />
            <NumField label={tr('Filament je Kauf', 'Filament per purchase')} value={m.grammSpule} onChange={(v) => set('grammSpule', v)} unit="g" />
            <Row
              label={tr(`${cur()} je kg`, `${cur()} per kg`)}
              sub={
                eigenKg === null && uvp
                  ? tr(`Herstellerpreis (UVP) aus Bambu Studio „${uvp.profil}“, Stand ${UVP_STAND}. Eigenen Preis eintragen überschreibt ihn.`, `Manufacturer list price from Bambu Studio “${uvp.profil}”, as of ${UVP_STAND}. Entering your own price overrides it.`)
                  : eigenKg !== null && uvp
                    ? tr(`UVP laut Bambu Studio: ${eur(uvp.kg)} je kg`, `List price per Bambu Studio: ${eur(uvp.kg)} per kg`)
                    : undefined
              }
              value={kg === null ? tr('Preis fehlt', 'No price') : eur(kg)}
              tone={kg === null ? 'red' : 'accent'}
              bold
            />
          </Card>
        </Section>

        <Section title={tr('Warnung', 'Warning')}>
          <Card>
            <NumField
              label={tr('Mindestbestand', 'Minimum stock')}
              sub={tr(`leer = Standard (${num(data.settings.warnGramm, 0)} g)`, `empty = default (${num(data.settings.warnGramm, 0)} g)`)}
              value={m.mindestGramm}
              onChange={(v) => set('mindestGramm', v)}
              unit="g"
            />
            <TextField label={tr('Notiz', 'Note')} value={m.notiz} onChange={(v) => set('notiz', v)} />
          </Card>
        </Section>

        {/* neues Filament: erst Hersteller, Preis und Warnung, die Druckparameter ganz unten */}
        {existing ? null : parameterAbschnitt}

        <Button title={tr('Sichern', 'Save')} onPress={save} disabled={!m.name.trim()} />
        {existing ? (
          <Button
            title={tr('Material löschen', 'Delete material')}
            kind="danger"
            onPress={() =>
              confirm(
                tr('Material löschen?', 'Delete material?'),
                used
                  ? tr(
                      `Wird in ${used} Auftrag/Aufträgen verwendet. Diese zeigen danach „Material fehlt“ (festgeschriebene bleiben unverändert).`,
                      `Used in ${used} order(s). They will then show “Material missing” (locked ones stay unchanged).`,
                    )
                  : tr(`„${m.name}“ wird entfernt.`, `“${m.name}” will be removed.`),
                () => {
                  deleteMaterial(m.id);
                  router.back();
                },
              )
            }
          />
        ) : null}
      </Screen>

      <Sheet visible={spool !== null} title={tr('Spule', 'Spool')} onClose={() => setSpoolId(null)}>
        {spool ? (
          <View style={{ gap: S.xl }}>
            <View style={styles.farbKopf}>
              <Swatch hex={spulenHex(m, spool)} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={styles.farbName}>{spool.farbe || tr('Noch keine Farbe', 'No colour yet')}</Text>
                <Text style={styles.heroLabel}>
                  {[m.hersteller, sorteVon(m) || typVon(m), spool.farbCode ? tr(`Farbcode ${spool.farbCode}`, `Colour code ${spool.farbCode}`) : '', spulenHex(m, spool)?.join(' / ')]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </View>
            <Card>
              {trennung ? (
                <SelectField
                  label={tr('Rolle', 'Spool')}
                  value={spool.fremd ? 'fremd' : 'eigen'}
                  options={[
                    { value: 'eigen', label: nameEigen },
                    { value: 'fremd', label: nameFremd, sub: tr('wird nie automatisch gewählt', 'never picked automatically') },
                  ]}
                  onChange={(v) => setSpool({ fremd: v === 'fremd' || undefined })}
                />
              ) : null}
              <TextField label={tr('Farbe', 'Colour')} value={spool.farbe} onChange={(v) => setSpool({ farbe: v })} placeholder={tr('z. B. Schwarz', 'e.g. Black')} />
              <HexFeld key={`h${spool.id}`} wert={spool.hex} onChange={(hex) => setSpool({ hex, farbCode: undefined })} />
              <NumField key={`s${spool.id}`} label={tr('Neu', 'New')} sub={tr('Filament einer vollen Spule', 'Filament on a full spool')} value={spool.startGramm} onChange={(v) => setSpool({ startGramm: v })} unit="g" />
              <NumField
                key={`r${spool.id}`}
                label={tr('Rest', 'Remaining')}
                sub={tr('nachwiegen minus Leerspule', 'weigh minus empty spool')}
                value={spool.restGramm}
                onChange={(v) => setSpool({ restGramm: v ?? 0 })}
                unit="g"
              />
              {fLager ? (
                <SelectField
                  label={tr('Lagerort', 'Location')}
                  value={spool.lagerort ?? ''}
                  options={(spool.lagerort && !lagerorte.includes(spool.lagerort) ? [spool.lagerort, ...lagerorte] : lagerorte).map((x) => ({ value: x, label: x }))}
                  onChange={(v) => setSpool({ lagerort: v || undefined })}
                  allowEmpty={tr('Ohne Lagerort', 'No location')}
                  placeholder={lagerorte.length ? tr('Ohne', 'None') : tr('Lagerorte unter Stammdaten → Lager anlegen', 'Add locations under Inventory → Storage')}
                />
              ) : null}
              <TextField label={tr('Notiz', 'Note')} value={spool.notiz} onChange={(v) => setSpool({ notiz: v })} />
            </Card>
            <Section
              title={tr('Farbpalette', 'Colour palette')}
              footer={tr(
                'Bambu Lab: offizielle Farbcodes aus Bambu Studio. Andere Hersteller: Farbwerte aus SpoolmanDB, sie können vom echten Filament leicht abweichen.',
                'Bambu Lab: official colour codes from Bambu Studio. Other brands: colour values from SpoolmanDB, they may differ slightly from the real filament.',
              )}
            >
              <FarbPalette material={m} wert={spulenHex(m, spool)} onPick={(f) => setSpool({ farbe: f.name, hex: f.hex, farbCode: f.code })} />
            </Section>
            <ButtonRow>
              <Button title={tr('Als leer markieren', 'Mark as empty')} kind="secondary" onPress={() => setSpool({ restGramm: 0 })} />
              <Button
                title={tr('Entfernen', 'Remove')}
                kind="danger"
                onPress={() => {
                  const sid = spool.id;
                  setSpoolId(null);
                  setM((x) => ({ ...x, spools: x.spools.filter((s) => s.id !== sid) }));
                }}
              />
            </ButtonRow>
            <Text style={{ color: C.text3, fontSize: 12 }}>{tr('Änderungen gelten nach „Sichern“ im Material.', 'Changes apply after “Save” in the material.')}</Text>
          </View>
        ) : null}
      </Sheet>
    </>
  );
}

/** Hex-Code von Hand, z. B. #FF6A13 oder für Mehrfarbe #FF6A13, #FFFFFF */
function HexFeld({ wert, onChange }: { wert?: string[]; onChange: (hex: string[] | undefined) => void }) {
  // Änderungen von außen (Farbpalette) übernehmen, eigene Eingaben aber nicht umformatieren –
  // kein key-Wechsel, sonst verliert das Feld beim Tippen den Fokus
  const aussen = (wert ?? []).join(', ');
  const [text, setText] = useState(aussen);
  const [zuletzt, setZuletzt] = useState(aussen);
  if (aussen !== zuletzt) {
    setZuletzt(aussen);
    const eigen = text.split(/[,;\s]+/).filter(Boolean).map(hexNorm).join(', ');
    if (eigen !== aussen) setText(aussen);
  }
  return (
    <TextField
      label={tr('Hex-Code', 'Hex code')}
      value={text}
      onChange={(t) => {
        setText(t);
        const teile = t.split(/[,;\s]+/).filter(Boolean);
        if (!teile.length) return onChange(undefined);
        const hex = teile.map(hexNorm);
        if (hex.every(Boolean)) onChange(hex as string[]);
      }}
      onBlur={() => setText((wert ?? []).join(', '))}
      placeholder={tr('aus Palette oder z. B. #FF6A13', 'from palette or e.g. #FF6A13')}
      autoCapitalize="characters"
      autoCorrect={false}
    />
  );
}

/** Felder der Druckparameter: Schlüssel, Beschriftung Deutsch/Englisch, Einheit */
const PARAMETER_FELDER: [keyof DruckParameter, string, string, string | undefined][] = [
  ['duese', 'Düsentemperatur', 'Nozzle temperature', '°C'],
  ['dueseErste', 'Düse erste Schicht', 'Nozzle first layer', '°C'],
  ['bettTexturiert', 'Bett Textured PEI', 'Bed textured PEI', '°C'],
  ['bettGlatt', 'Bett Smooth PEI / High Temp', 'Bed smooth PEI / high temp', '°C'],
  ['bettCool', 'Bett Cool Plate', 'Bed cool plate', '°C'],
  ['fluss', 'Flussrate (Flow)', 'Flow ratio', undefined],
  ['pa', 'Pressure Advance (K)', 'Pressure advance (K)', undefined],
  ['volumen', 'Max. Volumenstrom', 'Max volumetric speed', 'mm³/s'],
  ['luefterMin', 'Lüfter min.', 'Fan min', '%'],
  ['luefterMax', 'Lüfter max.', 'Fan max', '%'],
  ['trocknenC', 'Trocknen Temperatur', 'Drying temperature', '°C'],
  ['trocknenH', 'Trocknen Dauer', 'Drying time', 'h'],
];

const styles = StyleSheet.create({
  gruppe: { color: C.text3, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, paddingHorizontal: S.lg, paddingTop: S.md },
  farbKopf: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.xs },
  farbName: { color: C.text, fontSize: 18, fontWeight: '700' },
  hero: { backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, gap: S.md, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  heroLabel: { color: C.text3, fontSize: 12 },
  heroValue: { color: C.text, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  heroSmall: { color: C.text, fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'], marginTop: 2 },
});
