// PC: Speicherort der Daten wählen, z. B. einen OneDrive-, Dropbox- oder Netzwerkordner, damit mehrere PCs dieselben Daten nutzen
import { useEffect, useState } from 'react';

import { Button, ButtonRow, Card, Row, Section } from '@/components/ui';
import { confirm, info } from '@/lib/confirm';
import { desktop, type SpeicherortStand } from '@/lib/desktop';
import { tr } from '@/lib/i18n';

/** Merkt sich den Einführungsschritt über den Neustart hinweg */
export const EINFUEHRUNG_SCHRITT = 'slicerp-einfuehrung-schritt';

export function Speicherort({ einfuehrung }: { einfuehrung?: boolean }) {
  const [stand, setStand] = useState<SpeicherortStand | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  useEffect(() => {
    desktop?.speicherort?.().then(setStand);
  }, []);
  if (!desktop?.speicherort || !stand) return null;

  const setzen = async (root: string | null, modus: 'mitnehmen' | 'verwenden') => {
    setLaeuft(true);
    if (einfuehrung) {
      try {
        localStorage.setItem(EINFUEHRUNG_SCHRITT, 'speicherort');
      } catch {}
    }
    const r = await desktop!.speicherortSetzen!(root, modus);
    if (!r.ok) {
      setLaeuft(false);
      info(tr('Speicherort nicht geändert', 'Location not changed'), r.fehler ?? '');
    }
    // sonst startet das Programm gleich neu
  };

  const waehlen = async () => {
    const z = await desktop!.speicherortWaehlen!();
    if (!z) return;
    if (z.gleich) return info(tr('Speicherort', 'Location'), tr('Das ist schon der aktuelle Speicherort.', 'That is already the current location.'));
    if (z.vorhanden)
      return confirm(
        tr('Dort liegen schon SlicERP-Daten', 'SlicERP data found there'),
        tr(
          `${z.daten}\n\nSlicERP nutzt ab jetzt diese Daten, z. B. die von deinem anderen PC. Deine bisherigen Daten bleiben unverändert am alten Ort liegen. Das Programm startet dafür neu.`,
          `${z.daten}\n\nSlicERP will use this data from now on, e.g. the data from your other PC. Your current data stays unchanged at the old location. The program restarts for this.`,
        ),
        () => setzen(z.root, 'verwenden'),
        tr('Diese Daten verwenden', 'Use this data'),
      );
    confirm(
      tr('Daten dorthin mitnehmen?', 'Move data there?'),
      tr(
        `Neuer Speicherort:\n${z.root}\n\nDaten, Sicherungen, PDFs und Briefpapier werden dorthin kopiert, der alte Ordner bleibt als Kopie liegen (du kannst ihn später löschen). Das Programm startet dafür neu.`,
        `New location:\n${z.root}\n\nData, backups, PDFs and letterheads are copied there, the old folder stays as a copy (you can delete it later). The program restarts for this.`,
      ),
      () => setzen(z.root, 'mitnehmen'),
      tr('Mitnehmen', 'Move'),
    );
  };

  return (
    <Section
      title={tr('Speicherort', 'Storage location')}
      footer={tr(
        'Legst du den Speicherort in einen Cloud-Ordner (OneDrive, Dropbox, Google Drive, Nextcloud) oder auf ein Netzlaufwerk, arbeitest du auf jedem PC mit denselben Daten: dort einfach SlicERP installieren und denselben Ordner wählen. Nicht auf zwei PCs gleichzeitig bearbeiten, sonst gewinnt die zuletzt gespeicherte Fassung. Gilt je PC.',
        'If you put the location in a cloud folder (OneDrive, Dropbox, Google Drive, Nextcloud) or on a network drive, every PC works with the same data: install SlicERP there and pick the same folder. Do not edit on two PCs at the same time, otherwise the last saved version wins. Applies per PC.',
      )}>
      <Card>
        <Row label={tr('Daten', 'Data')} sub={stand.daten} />
        <Row label="PDF" sub={stand.pdf} />
        <Row label={tr('Art', 'Type')} value={stand.standard ? tr('Standard', 'Default') : tr('selbst gewählt', 'custom')} tone="muted" />
      </Card>
      <ButtonRow>
        <Button title={laeuft ? tr('Startet neu …', 'Restarting …') : tr('Anderen Ordner wählen', 'Choose another folder')} kind="secondary" onPress={waehlen} disabled={laeuft} />
        {!stand.standard ? (
          <Button
            title={tr('Zurück zum Standard', 'Back to default')}
            kind="ghost"
            disabled={laeuft}
            onPress={() =>
              confirm(
                tr('Zurück zum Standardort?', 'Back to the default location?'),
                tr(
                  `${stand.standardRoot}

${stand.standardVorhanden ? 'Dort liegen schon Daten, SlicERP nutzt diese. Deine Daten am jetzigen Ort bleiben unverändert.' : 'Deine Daten werden dorthin kopiert.'} Das Programm startet neu.`,
                  `${stand.standardRoot}

${stand.standardVorhanden ? 'There is already data there, SlicERP uses it. Your data at the current location stays unchanged.' : 'Your data is copied there.'} The program restarts.`,
                ),
                () => setzen(null, stand.standardVorhanden ? 'verwenden' : 'mitnehmen'),
                tr('Zurück', 'Back'),
              )
            }
          />
        ) : null}
      </ButtonRow>
    </Section>
  );
}
