// Richtwerte für den Stromverbrauch aus den Druckervorlagen: Hinweis, Quelle und Übernehmen
import { Text, View } from 'react-native';

import { openLink } from '@/components/stock';
import { Button, ButtonRow } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { herkunftText, STROM_QUELLE, watt, type DruckerVorlage } from '@/lib/drucker-vorlagen';
import { tr } from '@/lib/i18n';
import { KLASSEN, type Klasse, type Printer } from '@/lib/types';

/** Unterzeile im Modell-Auswahlfeld: „PLA 197 W · PETG 150 W · ASA/ABS 395 W“ */
export const stromKurz = (v: DruckerVorlage) => (['PLA', 'PETG', 'ASA/ABS'] as Klasse[]).map((k) => `${k} ${watt(v.kw[k])}`).join(' · ');

/** Unterzeile je Materialklasse: „Richtwert 197 W · Bambu Lab Wiki“ */
export const richtwertSub = (v: DruckerVorlage | undefined, k: Klasse) => (v ? tr(`Richtwert ${watt(v.kw[k])} · ${herkunftText(v.herkunft[k])}`, `Guide value ${watt(v.kw[k])} · ${herkunftText(v.herkunft[k])}`) : undefined);

export const stromFooter = (v: DruckerVorlage | undefined) =>
  v
    ? tr(
        `Nur Richtwerte: mittlere Leistung beim Drucken laut ${STROM_QUELLE.name} (Stand ${STROM_QUELLE.stand}, gemessen bei ca. 25 °C Raumtemperatur). Wo Bambu Lab für ein Material nichts angibt, ist der Wert abgeleitet (siehe Unterzeile). Echte Werte hängen von Raumtemperatur, Bett- und Düsentemperatur, Kammerheizung und Druckdauer ab – mit einem Steckdosen-Messgerät nachmessen: kWh eines Drucks ÷ Druckstunden.`,
        `Guide values only: average power while printing according to ${STROM_QUELLE.name} (as of ${STROM_QUELLE.stand}, measured at about 25 °C room temperature). Where Bambu Lab gives no figure for a material, the value is derived (see the line below each field). Real values depend on room, bed and nozzle temperature, chamber heating and print length – measure with a plug-in power meter: kWh of one print ÷ print hours.`,
      )
    : tr(
        'Durchschnittliche Leistung beim Drucken. Mit einem Steckdosen-Messgerät nachmessen: kWh eines Drucks ÷ Druckstunden.',
        'Average power while printing. Measure with a plug-in power meter: kWh of one print ÷ print hours.',
      );

/** Quelle öffnen und Richtwerte übernehmen (nur wenn die Werte abweichen) */
export function StromQuelle({ vorlage, kw, onUebernehmen }: { vorlage: DruckerVorlage | undefined; kw: Printer['kw']; onUebernehmen: (kw: Printer['kw']) => void }) {
  if (!vorlage) return null;
  const abweichend = KLASSEN.some((k) => Math.abs((kw[k] ?? 0) - vorlage.kw[k]) > 0.0005);
  return (
    <View style={{ gap: S.xs }}>
      <ButtonRow>
        <Button title={tr('Quelle: Bambu Lab Wiki ↗', 'Source: Bambu Lab Wiki ↗')} kind="ghost" small onPress={() => openLink(STROM_QUELLE.url)} />
        {abweichend ? <Button title={tr('Richtwerte übernehmen', 'Use guide values')} kind="secondary" small onPress={() => onUebernehmen({ ...vorlage.kw })} /> : null}
      </ButtonRow>
      <Text style={{ color: C.text3, fontSize: 11, paddingHorizontal: S.xs }} selectable>
        {STROM_QUELLE.url}
      </Text>
    </View>
  );
}
