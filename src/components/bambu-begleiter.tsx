import { useEffect, useState } from 'react';
import { Switch } from 'react-native';

import { Card, Row, Section } from '@/components/ui';
import { C } from '@/constants/theme';
import { desktop } from '@/lib/desktop';
import { tr } from '@/lib/i18n';

/** PC: SlicERP mit Windows im Hintergrund starten und mit dem Slicer (Bambu Studio oder OrcaSlicer) aufgehen lassen */
export function BambuBegleiter({ footer }: { footer?: string }) {
  const [aktiv, setAktiv] = useState<boolean | null>(null);
  useEffect(() => {
    if (!desktop) return;
    desktop.getBegleiter().then(setAktiv);
    return desktop.onBegleiterChanged(setAktiv);
  }, []);
  if (!desktop || desktop.web) return null;
  return (
    <Section
      title={tr('Begleiter', 'Companion')}
      footer={
        footer ??
        tr(
          'SlicERP startet dann mit Windows unsichtbar und wartet als Symbol unten rechts neben der Uhr. Sobald Bambu Studio oder OrcaSlicer startet, geht SlicERP mit auf. Fenster schließen lässt es im Hintergrund weiterlaufen, ganz beenden über das Symbol → Beenden. Exporte und „Druckplatte drucken“ werden immer erkannt, solange SlicERP läuft.',
          'SlicERP then starts invisibly with Windows and waits as an icon at the bottom right next to the clock. As soon as Bambu Studio or OrcaSlicer starts, SlicERP opens too. Closing the window keeps it running in the background; quit completely via the icon → Quit. Exports and “Print plate” are always detected while SlicERP is running.',
        )
      }>
      <Card>
        <Row
          label={tr('Mit dem Slicer starten', 'Start with the slicer')}
          sub={aktiv ? tr('an: wartet im Hintergrund', 'on: waiting in the background') : tr('aus', 'off')}
          value={<Switch value={!!aktiv} disabled={aktiv === null} onValueChange={(v) => desktop!.setBegleiter(v).then(setAktiv)} trackColor={{ true: C.accent, false: C.border }} thumbColor={C.text} {...({ activeThumbColor: C.text } as object)} />}
        />
      </Card>
    </Section>
  );
}
