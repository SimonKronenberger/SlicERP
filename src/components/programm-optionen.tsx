// Zeilen unter Einstellungen → Hilfe: automatische Update-Suche und die Schnittstelle für andere Programme.
import { useEffect, useState } from 'react';

import { Row } from '@/components/ui';
import { desktop } from '@/lib/desktop';
import { tr } from '@/lib/i18n';

export function ProgrammOptionen({ oeffentlich }: { oeffentlich: boolean }) {
  const [auto, setAuto] = useState<boolean | null>(null);
  const [api, setApi] = useState<{ an: boolean; token: string; port: number } | null>(null);
  useEffect(() => {
    desktop?.updateAuto?.().then(setAuto);
    desktop?.api?.().then(setApi);
  }, []);
  return (
    <>
      {oeffentlich && auto !== null ? (
        <Row
          label={tr('Automatisch nach Updates suchen', 'Check for updates automatically')}
          sub={tr('Aus: SlicERP verbindet sich nicht von selbst mit GitHub', 'Off: SlicERP does not contact GitHub by itself')}
          value={auto ? tr('An', 'On') : tr('Aus', 'Off')}
          onPress={() => desktop!.setUpdateAuto!(!auto).then(setAuto)}
        />
      ) : null}
      {api ? (
        <Row
          label={tr('Schnittstelle für andere Programme', 'Interface for other programs')}
          sub={
            api.an
              ? `http://127.0.0.1:${api.port}/api/auftraege · Token: ${api.token}`
              : tr('Nur lesen, nur von diesem PC aus', 'Read only, from this PC only')
          }
          value={api.an ? tr('An', 'On') : tr('Aus', 'Off')}
          onPress={() => desktop!.setApi!(!api.an).then(setApi)}
        />
      ) : null}
    </>
  );
}
