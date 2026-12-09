// PC: eigene Ordner für geslicte Dateien wählen (z. B. Firmendaten auf einer zweiten Festplatte)
import { useEffect, useState } from 'react';

import { Card, Row, Section } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { desktop, type OrdnerStand } from '@/lib/desktop';
import { tr } from '@/lib/i18n';

const name = (p: string) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p;

export function SlicerOrdner() {
  const [stand, setStand] = useState<OrdnerStand | null>(null);
  useEffect(() => {
    // regelmäßig neu lesen: ein Laufwerk kann jederzeit verschwinden oder wiederkommen (USB-Platte, Netzlaufwerk)
    const laden = () => desktop?.ordner?.().then(setStand).catch(() => {});
    laden();
    const id = setInterval(laden, 5000);
    return () => clearInterval(id);
  }, []);
  if (!desktop?.ordner) return null;

  const automatisch = stand?.automatisch.length ? stand.automatisch.join('\n') : tr('keine', 'none');
  return (
    <Section
      title={tr('Ordner für geslicte Dateien', 'Folders for sliced files')}
      footer={tr(
        `Speicherst du Exporte woanders (z. B. auf einer zweiten Festplatte oder einem Netzlaufwerk), füge den Ordner hier hinzu. Er wird samt Unterordnern überwacht und ist beim Import vorausgewählt. Die Auswahl gilt nur für diesen PC.\n\nAutomatisch überwacht (ohne Unterordner):\n${automatisch}`,
        `If you save exports somewhere else (e.g. on a second drive or a network drive), add the folder here. It is watched including subfolders and preselected when importing. The choice applies to this PC only.\n\nWatched automatically (without subfolders):\n${automatisch}`,
      )}>
      <Card>
        {stand?.eigene.map((o) => (
          <Row
            key={o.pfad}
            label={name(o.pfad)}
            sub={o.da ? o.pfad : `${o.pfad} · ${tr('gerade nicht erreichbar', 'currently not reachable')}`}
            tone={o.da ? 'default' : 'red'}
            value={tr('Entfernen', 'Remove')}
            onPress={() =>
              confirm(
                tr('Ordner entfernen?', 'Remove folder?'),
                tr(`${o.pfad}\n\nwird nicht mehr überwacht. Die Dateien darin bleiben unberührt.`, `${o.pfad}\n\nwill no longer be watched. The files in it are not touched.`),
                () => desktop!.ordnerWeg!(o.pfad).then(setStand),
                tr('Entfernen', 'Remove'),
              )
            }
          />
        ))}
        <Row label={tr('Ordner hinzufügen …', 'Add folder …')} tone="accent" chevron onPress={() => desktop!.ordnerHinzu!().then(setStand)} />
      </Card>
    </Section>
  );
}
