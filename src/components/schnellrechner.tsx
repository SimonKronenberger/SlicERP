import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, Card, NumField, Row, SelectField, Sheet } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { ergebnis, kgPreis } from '@/lib/calc';
import { eur } from '@/lib/format';
import { cur, tr } from '@/lib/i18n';
import { newOrder, useData, useStore } from '@/lib/store';
import { KLASSEN, type Data, type Klasse, type Material, type Printer } from '@/lib/types';

const EIGEN = '__eigen';
const TEMP_MAT = '__schnell';
const TEMP_DRUCKER = '__schnell-drucker';

/** Ersatzdrucker, solange noch keiner eingerichtet ist (Richtwerte eines Bambu-Druckers) */
const ERSATZ_DRUCKER: Printer = {
  id: TEMP_DRUCKER,
  name: 'Richtwert',
  anschaffung: 750,
  zubehoer: 0,
  nutzungsdauer: 5000,
  wartung: 0.1,
  kw: { PLA: 0.16, PETG: 0.18, 'ASA/ABS': 0.33, TPU: 0.16 },
  verkauftFuer: null,
  bambuKennung: '',
  amsAnzahl: 0,
  doppelDuese: false,
};

/** Schnellrechner: erster Preis ohne Auftrag, geht auch vor der Einrichtung */
export function Schnellrechner({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const data = useData();
  const mitPreis = data.materials.filter((m) => kgPreis(m) !== null);
  const [matId, setMatId] = useState<string>('');
  const [kg, setKg] = useState<number | null>(25);
  const [klasse, setKlasse] = useState<Klasse>('PLA');
  const [gramm, setGramm] = useState<number | null>(null);
  const [stunden, setStunden] = useState<number | null>(null);
  const [minuten, setMinuten] = useState<number | null>(null);
  const [stueck, setStueck] = useState<number | null>(1);

  const gewaehlt = matId && matId !== EIGEN ? mitPreis.find((m) => m.id === matId) : undefined;
  const ersatzDrucker = !data.printers.some((p) => p.verkauftFuer === null);

  const { r, order } = (() => {
    const temp: Material = {
      id: TEMP_MAT,
      name: tr('Eigener Preis', 'Own price'),
      hersteller: '',
      typ: klasse,
      sorte: '',
      klasse,
      preisSpule: kg,
      grammSpule: 1000,
      link: '',
      mindestGramm: null,
      spools: [],
      notiz: '',
    };
    const d: Data = {
      ...data,
      materials: [...data.materials, temp],
      printers: ersatzDrucker ? [...data.printers, ERSATZ_DRUCKER] : data.printers,
    };
    const o = newOrder(d, {
      ...(ersatzDrucker ? { druckerId: TEMP_DRUCKER } : {}),
      filamente: [{ materialId: gewaehlt?.id ?? TEMP_MAT, spoolId: '', gramm }],
      stunden,
      minuten,
      stueck: stueck || 1,
    });
    return { r: ergebnis(o, d), order: o };
  })();

  const ok = r.pruefung === 'OK';
  const anlegen = () => {
    if (!gewaehlt || ersatzDrucker) return;
    const o = newOrder(data, { filamente: [{ materialId: gewaehlt.id, spoolId: '', gramm }], stunden, minuten, stueck: stueck || 1 });
    useStore.getState().saveOrder(o);
    onClose();
    router.push({ pathname: '/auftrag/[id]', params: { id: o.id } });
  };

  return (
    <Sheet visible={visible} title={tr('Schnellrechner', 'Quick calculator')} onClose={onClose}>
      <View style={{ gap: S.lg }}>
        <Text style={{ color: C.text2, fontSize: 14, lineHeight: 20 }}>
          {tr(
            'Erster Preis ohne Auftrag. Gerechnet wird mit deinen Einstellungen (Stundensatz, Aufschlag, Strompreis).',
            'A first price without an order. Uses your settings (hourly rate, markup, power price).',
          )}
          {ersatzDrucker ? tr(' Noch kein Drucker eingerichtet: es gelten Richtwerte.', ' No printer set up yet: typical values are used.') : ''}
        </Text>
        <Card>
          <SelectField
            label="Material"
            value={gewaehlt ? gewaehlt.id : EIGEN}
            options={[...mitPreis.map((m) => ({ value: m.id, label: `${m.name} · ${eur(kgPreis(m)!)}/kg` })), { value: EIGEN, label: tr('Eigener Preis je kg …', 'Own price per kg …') }]}
            onChange={setMatId}
          />
          {!gewaehlt ? (
            <>
              <NumField label={tr('Preis je kg', 'Price per kg')} value={kg} onChange={setKg} unit={cur()} />
              <SelectField label={tr('Klasse', 'Class')} value={klasse} options={KLASSEN.map((k) => ({ value: k, label: k }))} onChange={(v) => setKlasse(v as Klasse)} />
            </>
          ) : null}
          <NumField label={tr('Filament', 'Filament')} value={gramm} onChange={setGramm} unit="g" />
          <NumField label={tr('Druckzeit Stunden', 'Print time hours')} value={stunden} onChange={setStunden} unit="h" />
          <NumField label={tr('Druckzeit Minuten', 'Print time minutes')} value={minuten} onChange={setMinuten} unit="min" />
          <NumField label={tr('Stück', 'Pieces')} value={stueck} onChange={setStueck} />
        </Card>
        <Card>
          {ok ? (
            <>
              <Row label={tr('Material', 'Material')} value={eur(r.material)} />
              <Row label={tr('Strom und Maschine', 'Power and machine')} value={eur(r.strom + r.maschine)} />
              <Row label={tr('Arbeit', 'Labour')} value={eur(r.arbeit)} />
              <Row label={tr('Selbstkosten', 'Cost price')} value={eur(r.selbstkosten)} />
              <Row label={tr('Preisvorschlag', 'Suggested price')} sub={(order.stueck ?? 1) > 1 ? tr(`${eur(r.preisStueck)} je Stück`, `${eur(r.preisStueck)} each`) : undefined} value={eur(r.preisGueltig)} tone="accent" bold />
            </>
          ) : (
            <Row label={tr('Noch nicht vollständig', 'Not complete yet')} sub={r.pruefung} tone="muted" />
          )}
        </Card>
        {gewaehlt && !ersatzDrucker ? <Button title={tr('Als Angebot anlegen', 'Create as quote')} kind="secondary" onPress={anlegen} disabled={!ok} /> : null}
      </View>
    </Sheet>
  );
}
