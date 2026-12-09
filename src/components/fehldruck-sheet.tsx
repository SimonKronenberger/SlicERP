import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { FehlerHilfeFenster, ursachenOptionen } from '@/components/fehlerhilfe';
import { Button, Card, NumField, SelectField, Sheet, TextField } from '@/components/ui';
import { S } from '@/constants/theme';
import { info } from '@/lib/confirm';
import { spulenHex } from '@/lib/filament';
import { num } from '@/lib/format';
import { meldeFehlend } from '@/lib/goto';
import { tr } from '@/lib/i18n';
import { today, uid, useData, useStore } from '@/lib/store';
import type { FilamentPos, Order } from '@/lib/types';

/** Fehldruck erfassen: verbrauchtes Filament wird sofort abgebucht, die Zeit läuft auf Düse und Platte */
export function FehldruckSheet({ order, visible, onClose }: { order: Order; visible: boolean; onClose: () => void }) {
  const data = useData();
  const start = (): FilamentPos[] => {
    const list = order.filamente.filter((f) => f.materialId).map((f) => ({ materialId: f.materialId, spoolId: f.spoolId, gramm: null }));
    return list.length ? list : [{ materialId: '', spoolId: '', gramm: null }];
  };
  const [datum, setDatum] = useState<string | null>(today());
  const [fil, setFil] = useState<FilamentPos[]>(start);
  const [minuten, setMinuten] = useState<number | null>(null);
  const [notiz, setNotiz] = useState('');
  const [ursache, setUrsache] = useState('');
  const [hilfe, setHilfe] = useState<string | null>(null);

  const reset = () => {
    setDatum(today());
    setFil(start());
    setMinuten(null);
    setNotiz('');
    setUrsache('');
  };
  const close = () => {
    reset();
    onClose();
  };

  const matOptions = data.materials.map((m) => ({ value: m.id, label: m.name, sub: [m.klasse, m.hersteller].filter(Boolean).join(' · ') }));
  const spoolOptions = (matId: string) =>
    (data.materials.find((m) => m.id === matId)?.spools ?? [])
      .filter((sp) => sp.restGramm > 0)
      .map((sp) => ({ value: sp.id, label: sp.farbe || tr('Ohne Farbe', 'No colour'), sub: tr(`${num(sp.restGramm, 0)} g übrig`, `${num(sp.restGramm, 0)} g left`), swatch: spulenHex(data.materials.find((m) => m.id === matId), sp) }));
  const set = (i: number, patch: Partial<FilamentPos>) => setFil((l) => l.map((f, j) => (j === i ? { ...f, ...patch } : f)));

  const save = () => {
    const filamente = fil.filter((f) => f.materialId && (f.gramm ?? 0) > 0);
    if (!filamente.length && !minuten) return info(tr('Fehldruck', 'Failed print'), tr('Bitte Gramm oder Druckzeit eintragen.', 'Please enter grams or print time.'));
    const fehlend = useStore.getState().addFehldruck(order.id, { id: uid(), datum: datum ?? today(), filamente, minuten, notiz, ...(ursache ? { ursache } : {}) });
    close();
    meldeFehlend(fehlend);
  };

  return (
    <Sheet visible={visible} title={tr('Fehldruck erfassen', 'Record failed print')} onClose={close}>
      <View style={{ gap: S.xl }}>
        <Card>
          <DateField label={tr('Datum', 'Date')} value={datum} onChange={setDatum} />
          <NumField label={tr('Gedruckt bis Abbruch', 'Printed until stop')} value={minuten} onChange={setMinuten} unit="min" sub={tr('zählt auf Düse und Platte', 'counts towards nozzle and plate')} />
        </Card>
        {fil.map((f, i) => {
          const sp = spoolOptions(f.materialId);
          return (
            <Card key={i}>
              <SelectField label={`Filament ${i + 1}`} value={f.materialId} options={matOptions} onChange={(v) => set(i, { materialId: v, spoolId: '' })} placeholder={tr('Material wählen', 'Choose material')} />
              {sp.length ? <SelectField label={tr('Spule', 'Spool')} value={f.spoolId} options={sp} onChange={(v) => set(i, { spoolId: v })} allowEmpty={tr('Automatisch', 'Automatic')} placeholder={tr('Automatisch', 'Automatic')} /> : null}
              <NumField label={tr('Verbraucht', 'Used')} value={f.gramm} onChange={(v) => set(i, { gramm: v })} unit="g" />
            </Card>
          );
        })}
        <Button title={tr('+ Weiteres Filament', '+ Another filament')} kind="ghost" small onPress={() => setFil((l) => [...l, { materialId: '', spoolId: '', gramm: null }])} />
        <Card>
          <SelectField
            label={tr('Ursache', 'Cause')}
            value={ursache}
            options={ursachenOptionen()}
            onChange={(v) => {
              setUrsache(v);
              if (v) setHilfe(v); // Ursachen und Lösungen sofort zeigen, muss quittiert werden
            }}
            allowEmpty={tr('Keine Angabe', 'Not specified')}
            placeholder={tr('z. B. Warping', 'e.g. warping')}
          />
          {ursache ? <Button title={tr('Ursachen und Lösungen zeigen', 'Show causes and solutions')} kind="ghost" small onPress={() => setHilfe(ursache)} /> : null}
        </Card>
        <Card>
          <TextField label="" value={notiz} onChange={setNotiz} placeholder={tr('Notiz, z. B. was genau passiert ist', 'Note, e.g. what exactly happened')} multiline />
        </Card>
        <Button title={tr('Fehldruck sichern', 'Save failed print')} onPress={save} />
      </View>
      <FehlerHilfeFenster id={hilfe} onOk={() => setHilfe(null)} />
    </Sheet>
  );
}
