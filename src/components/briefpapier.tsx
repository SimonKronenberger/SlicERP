// PC: eigenes Briefpapier (PDF, JPG oder PNG in A4) für Angebot, Auftragsbestätigung und Rechnung
import { useEffect, useMemo, useState } from 'react';
import { Switch } from 'react-native';

import { Button, ButtonRow, Card, NumField, Row, Section } from '@/components/ui';
import { C } from '@/constants/theme';
import { confirm, info } from '@/lib/confirm';
import { desktop } from '@/lib/desktop';
import { tr } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { VORLAGE_FUER, type VorlageFuer } from '@/lib/types';

export const VORLAGE_OBEN = 45;
export const VORLAGE_UNTEN = 25;

const fuerName = (f: VorlageFuer) =>
  ({
    alle: tr('Alle Dokumente', 'All documents'),
    angebot: tr('Angebot', 'Quote'),
    bestaetigung: tr('Auftragsbestätigung', 'Order confirmation'),
    rechnung: tr('Rechnung', 'Invoice'),
  })[f];

export function Briefpapier() {
  const s = useStore((x) => x.settings);
  const setSettings = useStore((x) => x.setSettings);
  const vorlagen = useMemo(() => s.vorlagen ?? {}, [s.vorlagen]);
  const [fehlt, setFehlt] = useState<Partial<Record<VorlageFuer, boolean>>>({});

  // Datei noch da? (z. B. nach Wechsel des Speicherorts auf einem PC ohne die Datei)
  useEffect(() => {
    let aus = false;
    (async () => {
      const r: Partial<Record<VorlageFuer, boolean>> = {};
      for (const f of VORLAGE_FUER) {
        const name = vorlagen[f];
        if (name && desktop?.vorlageDa) r[f] = !(await desktop.vorlageDa(name));
      }
      if (!aus) setFehlt(r);
    })();
    return () => {
      aus = true;
    };
  }, [vorlagen]);

  if (!desktop?.vorlageWaehlen) return null;

  const waehlen = async (f: VorlageFuer) => {
    const r = await desktop!.vorlageWaehlen!(f);
    if (r) setSettings({ vorlagen: { ...vorlagen, [f]: r.name } });
  };
  const entfernen = (f: VorlageFuer) => {
    const rest = { ...vorlagen };
    delete rest[f];
    setSettings({ vorlagen: rest });
  };

  const art = (name: string) => (name.toLowerCase().endsWith('.pdf') ? 'PDF' : name.toLowerCase().endsWith('.png') ? 'PNG' : 'JPG');

  return (
    <Section
      title={tr('Briefpapier', 'Letterhead')}
      footer={tr(
        'Eigenes Design als PDF, JPG oder PNG im A4-Format, z. B. mit Logo, Kopf- und Fußzeile. Das Dokument wird darauf gedruckt. Ein PDF mit zwei Seiten nutzt Seite 2 für Folgeseiten. „Alle Dokumente“ gilt, wenn für eine Dokumentart nichts eigenes gewählt ist. Mit den Abständen hältst du Kopf und Fuß des Briefpapiers frei.',
        'Your own design as PDF, JPG or PNG in A4, e.g. with logo, header and footer. The document is printed onto it. A two-page PDF uses page 2 for following pages. “All documents” applies when nothing specific is chosen for a document type. Use the margins to keep the letterhead’s header and footer clear.',
      )}>
      <Card>
        {VORLAGE_FUER.map((f) => {
          const name = vorlagen[f];
          return (
            <Row
              key={f}
              label={fuerName(f)}
              sub={
                name
                  ? fehlt[f]
                    ? tr('Datei fehlt im Ordner Vorlagen, bitte neu wählen', 'File missing in the Vorlagen folder, please choose again')
                    : `${art(name)} · ${tr('antippen zum Ansehen', 'tap to view')}`
                  : f === 'alle'
                    ? tr('kein Briefpapier', 'no letterhead')
                    : vorlagen.alle
                      ? tr('wie „Alle Dokumente“', 'same as “All documents”')
                      : tr('kein Briefpapier', 'no letterhead')
              }
              tone={name && fehlt[f] ? 'red' : 'default'}
              onPress={name && !fehlt[f] ? () => desktop?.vorlageZeigen?.(name) : undefined}
              value={
                <ButtonRow>
                  <Button small kind="secondary" title={name ? tr('Ändern', 'Change') : tr('Wählen', 'Choose')} onPress={() => waehlen(f)} />
                  {name ? (
                    <Button
                      small
                      kind="ghost"
                      title={tr('Entfernen', 'Remove')}
                      onPress={() => confirm(tr('Briefpapier entfernen?', 'Remove letterhead?'), fuerName(f), () => entfernen(f), tr('Entfernen', 'Remove'))}
                    />
                  ) : null}
                </ButtonRow>
              }
            />
          );
        })}
      </Card>
      {Object.keys(vorlagen).length ? (
        <Card style={{ marginTop: 12 }}>
          <NumField
            label={tr('Abstand oben', 'Top margin')}
            sub={tr('Platz für den Kopf des Briefpapiers', 'room for the letterhead header')}
            value={s.vorlageOben ?? null}
            placeholder={String(VORLAGE_OBEN)}
            onChange={(v) => setSettings({ vorlageOben: v })}
            unit="mm"
          />
          <NumField
            label={tr('Abstand unten', 'Bottom margin')}
            sub={tr('Platz für den Fuß des Briefpapiers', 'room for the letterhead footer')}
            value={s.vorlageUnten ?? null}
            placeholder={String(VORLAGE_UNTEN)}
            onChange={(v) => setSettings({ vorlageUnten: v })}
            unit="mm"
          />
          <Row
            label={tr('Eigenen Kopf trotzdem drucken', 'Print own header anyway')}
            sub={tr('Absender und Logo aus SlicERP zusätzlich zum Briefpapier', 'sender and logo from SlicERP in addition to the letterhead')}
            value={
              <Switch
                value={!!s.vorlageKopf}
                onValueChange={(v) => setSettings({ vorlageKopf: v })}
                trackColor={{ true: C.accent, false: C.border }}
                thumbColor={C.text}
                {...({ activeThumbColor: C.text } as object)}
              />
            }
          />
        </Card>
      ) : null}
      {Object.values(fehlt).some(Boolean) ? (
        <ButtonRow>
          <Button
            kind="ghost"
            title={tr('Warum fehlt die Datei?', 'Why is the file missing?')}
            onPress={() =>
              info(
                tr('Briefpapier fehlt', 'Letterhead missing'),
                tr(
                  'Das Briefpapier liegt im Ordner „Vorlagen“ am Speicherort. Fehlt es, wurde der Ordner nicht mitkopiert oder gelöscht. Wähle die Datei einfach neu, bis dahin wird ohne Briefpapier gedruckt.',
                  'The letterhead lives in the “Vorlagen” folder at the storage location. If it is missing, the folder was not copied or was deleted. Just choose the file again; until then documents print without letterhead.',
                ),
              )
            }
          />
        </ButtonRow>
      ) : null}
    </Section>
  );
}
