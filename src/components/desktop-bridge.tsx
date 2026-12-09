import { useEffect } from 'react';

import { confirm, info } from '@/lib/confirm';
import { desktop } from '@/lib/desktop';
import { tr } from '@/lib/i18n';
import { importSliced } from '@/lib/import-slicer';
import { SLICER_NAME } from '@/lib/types';

/** PC: fragt bei jedem neuen Export oder Druck aus Bambu Studio oder OrcaSlicer, ob er als Auftrag übernommen werden soll */
export function DesktopBridge() {
  useEffect(() => {
    if (!desktop) return;
    return desktop.onSlicedFile((path, meta) => {
      const datei = path.split(/[\\/]/).pop() ?? path;
      const name = meta?.name || datei;
      const slicer = meta?.slicer ? SLICER_NAME[meta.slicer] : tr('dem Slicer', 'your slicer');
      confirm(
        meta?.druck ? tr(`Druck in ${slicer} gestartet`, `Print started in ${slicer}`) : tr('Neuer Export aus dem Slicer', 'New export from your slicer'),
        `${name}\n\n${tr('Als neuen Auftrag in die Kalkulation übernehmen?', 'Import as a new order?')}`,
        async () => {
          try {
            // beim Druck merkt sich der Auftrag die Projektdatei, damit „Im Slicer öffnen“ das Projekt lädt
            await importSliced(await desktop!.readFile(path), meta?.druck ? `${name}.gcode.3mf` : datei, meta?.origin || path);
          } catch (e: any) {
            info(tr('Import fehlgeschlagen', 'Import failed'), e?.message ?? String(e));
          }
        },
        tr('Übernehmen', 'Import'),
      );
    });
  }, []);
  return null;
}
