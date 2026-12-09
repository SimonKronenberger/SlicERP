// Schutz der Daten (ab 1.4.2): Meldung, wenn die Datendatei nicht lesbar ist, zweite Fassungen von OneDrive,
// Hinweis auf einen zweiten PC und die Tagessicherungen zum Zurückholen. Nur im Windows-Programm.
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Banner, Button, ButtonRow, Card, Row, Section } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, info } from '@/lib/confirm';
import { desktop, type DateiInfo } from '@/lib/desktop';
import { date, num } from '@/lib/format';
import { tr } from '@/lib/i18n';
import { useDatenStatus } from '@/lib/store';

const neuLaden = () => (globalThis as any).location?.reload?.();
const wann = (iso: string) => {
  const d = new Date(iso);
  return `${date(iso.slice(0, 10))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const groesse = (b: number) => (b > 1024 * 1024 ? `${num(b / 1024 / 1024, 1)} MB` : `${num(b / 1024, 0)} KB`);
const unterzeile = (f: DateiInfo) => [wann(f.geaendert), f.auftraege !== null ? tr(`${f.auftraege} Aufträge`, `${f.auftraege} orders`) : tr('nicht lesbar', 'not readable'), groesse(f.groesse)].join(' · ');

/** Sicherung zurückholen: der aktuelle Stand wird vorher gesichert, danach lädt das Programm neu */
export function sicherungHolen(f: DateiInfo) {
  confirm(
    tr('Sicherung zurückholen?', 'Restore backup?'),
    tr(
      `„${f.name}“ (${unterzeile(f)}) wird zur aktuellen Datendatei. Der bisherige Stand landet vorher als „vor Wiederherstellung …“ in den Sicherungen.`,
      `“${f.name}” (${unterzeile(f)}) becomes the current data file. The current state is saved first as “vor Wiederherstellung …” in the backups.`,
    ),
    async () => {
      try {
        await desktop!.sicherungZurueck!(f.name);
        neuLaden();
      } catch (e: any) {
        info(tr('Zurückholen fehlgeschlagen', 'Restore failed'), e?.message ?? String(e));
      }
    },
    tr('Zurückholen', 'Restore'),
  );
}

function useSicherungen() {
  const [liste, setListe] = useState<DateiInfo[] | null>(null);
  useEffect(() => {
    desktop?.sicherungen?.().then(setListe).catch(() => setListe([]));
  }, []);
  return liste;
}

/** Ganze Seite statt der Daten, wenn die Datendatei beim Start nicht lesbar war. Es wird dann nichts gespeichert. */
export function DatenProblem() {
  const problem = useDatenStatus((s) => s.problem);
  const liste = useSicherungen();
  if (!problem) return null;
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.bg, zIndex: 1000 }}>
      <ScrollView contentContainerStyle={{ padding: S.xl, gap: S.xl, maxWidth: 760, width: '100%', alignSelf: 'center' }}>
        <Text style={{ color: C.text, fontSize: 24, fontWeight: '800' }}>{tr('Deine Daten sind geschützt', 'Your data is protected')}</Text>
        <Banner text={problem.fehler} />
        <Text style={{ color: C.text2, fontSize: 15, lineHeight: 22 }}>
          {tr(
            'SlicERP konnte die Datendatei nicht lesen und speichert deshalb nichts, damit sie nicht überschrieben wird. Oft hilft es, kurz zu warten, bis OneDrive fertig ist, und es erneut zu versuchen. Sonst kannst du unten eine Tagessicherung zurückholen.',
            'SlicERP could not read the data file and therefore saves nothing, so it is not overwritten. Often it helps to wait until the cloud sync is done and try again. Otherwise restore a daily backup below.',
          )}
        </Text>
        <Text style={{ color: C.text3, fontSize: 12 }}>{problem.pfad}</Text>
        <ButtonRow>
          <Button title={tr('Erneut versuchen', 'Try again')} onPress={neuLaden} />
          <Button title={tr('Ordner zeigen', 'Show folder')} kind="secondary" onPress={() => desktop?.showInFolder(problem.pfad)} />
        </ButtonRow>
        <Section title={tr('Tagessicherungen', 'Daily backups')}>
          <Card>
            {liste === null ? <Row label={tr('Lade …', 'Loading …')} tone="muted" /> : null}
            {liste?.length === 0 ? <Row label={tr('Keine Sicherungen gefunden', 'No backups found')} tone="muted" /> : null}
            {(liste ?? []).slice(0, 15).map((f) => (
              <Row key={f.name} label={f.name} sub={unterzeile(f)} chevron onPress={() => sicherungHolen(f)} />
            ))}
          </Card>
        </Section>
      </ScrollView>
    </View>
  );
}

/** Leiste unten, solange ein anderer PC bearbeitet */
export function NurLesenLeiste() {
  const pc = useDatenStatus((s) => s.nurLesen);
  if (!pc) return null;
  return (
    <View style={{ position: 'absolute', left: S.lg, right: S.lg, bottom: S.lg, zIndex: 900, backgroundColor: C.bg, borderRadius: 14, padding: S.md, gap: S.sm }}>
      <Banner
        tone="info"
        text={tr(
          `Nur lesen: ${pc} bearbeitet gerade. Änderungen werden hier nicht gespeichert.`,
          `Read only: ${pc} is editing. Changes are not saved here.`,
        )}
      />
      <ButtonRow>
        <Button
          title={tr('Bearbeitung übernehmen', 'Take over editing')}
          kind="secondary"
          small
          onPress={() =>
            confirm(
              tr('Bearbeitung übernehmen?', 'Take over editing?'),
              tr(`${pc} kann dann nur noch lesen. Warte vorher, bis dort alles gespeichert und synchronisiert ist.`, `${pc} will become read only. Make sure everything there is saved and synced first.`),
              async () => {
                await desktop!.sperreUebernehmen!();
                neuLaden();
              },
              tr('Übernehmen', 'Take over'),
            )
          }
        />
      </ButtonRow>
    </View>
  );
}

/** Hinweise oben in der Auftragsliste: Speicherfehler, zweite Fassungen, anderer PC */
export function DatenHinweise() {
  const speicherFehler = useDatenStatus((s) => s.speicherFehler);
  const konflikt = useDatenStatus((s) => s.konflikt);
  const [fassungen, setFassungen] = useState<DateiInfo[]>([]);
  const [andere, setAndere] = useState<{ pc: string; puls: string }[]>([]);
  useEffect(() => {
    if (!desktop?.fassungen) return;
    const laden = () => desktop!.fassungen!().then(setFassungen).catch(() => {});
    const pcs = () => desktop!.anderePcs?.().then(setAndere).catch(() => {});
    laden();
    pcs();
    const aus = desktop.onFassungen?.(laden);
    const t = setInterval(() => {
      laden();
      pcs();
    }, 60 * 1000);
    return () => {
      aus?.();
      clearInterval(t);
    };
  }, [konflikt]);
  if (!desktop) return null;
  const uebernehmen = (f: DateiInfo) =>
    confirm(
      tr('Diese Fassung übernehmen?', 'Use this version?'),
      tr(
        `„${f.name}“ (${unterzeile(f)}) wird zur aktuellen Datendatei. Der bisherige Stand kommt vorher in die Sicherungen.`,
        `“${f.name}” (${unterzeile(f)}) becomes the current data file. The current state goes to the backups first.`,
      ),
      async () => {
        try {
          await desktop!.fassungUebernehmen!(f.name);
          neuLaden();
        } catch (e: any) {
          info(tr('Übernehmen fehlgeschlagen', 'Failed'), e?.message ?? String(e));
        }
      },
      tr('Übernehmen', 'Use'),
    );
  return (
    <>
      {speicherFehler ? <Banner text={tr(`Speichern fehlgeschlagen: ${speicherFehler}`, `Saving failed: ${speicherFehler}`)} /> : null}
      {andere.length ? (
        <Banner
          tone="info"
          text={tr(
            `SlicERP ist gerade auch auf ${andere.map((a) => a.pc).join(', ')} geöffnet. Arbeite möglichst nur an einem PC gleichzeitig, sonst entstehen zwei Fassungen.`,
            `SlicERP is also open on ${andere.map((a) => a.pc).join(', ')} right now. Try to work on one PC at a time, otherwise two versions are created.`,
          )}
        />
      ) : null}
      {fassungen.length ? (
        <Section
          title={tr('Zweite Fassung gefunden', 'Second version found')}
          footer={tr(
            'Entsteht, wenn an zwei PCs gleichzeitig gearbeitet wurde (OneDrive legt dann eine Kopie mit dem PC-Namen an) oder wenn SlicERP beim Speichern merkt, dass die Datei inzwischen woanders geändert wurde. Nichts geht verloren: Übernehmen macht die Fassung zur aktuellen, Erledigt legt sie zu den Sicherungen.',
            'Happens when two PCs worked at the same time (the cloud folder then creates a copy with the PC name) or when SlicERP notices while saving that the file was changed elsewhere. Nothing is lost: Use makes this version the current one, Done moves it to the backups.',
          )}>
          <Card>
            {fassungen.map((f) => (
              <View key={f.name}>
                <Row label={f.name} sub={unterzeile(f)} tone="red" />
                <View style={{ paddingHorizontal: S.lg, paddingBottom: S.md }}>
                  <ButtonRow>
                    <Button title={tr('Übernehmen', 'Use')} kind="secondary" small onPress={() => uebernehmen(f)} />
                    <Button title={tr('Im Ordner zeigen', 'Show in folder')} kind="ghost" small onPress={() => desktop!.fassungZeigen?.(f.name)} />
                    <Button title={tr('Erledigt', 'Done')} kind="ghost" small onPress={() => desktop!.fassungWeg?.(f.name).then(setFassungen)} />
                  </ButtonRow>
                </View>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}
    </>
  );
}

/** Einstellungen → Daten: Tagessicherungen zurückholen */
export function Tagessicherungen() {
  const liste = useSicherungen();
  const [alle, setAlle] = useState(false);
  if (!desktop?.sicherungen) return null;
  const zeigen = alle ? (liste ?? []) : (liste ?? []).slice(0, 5);
  return (
    <Section
      title={tr('Sicherung zurückholen', 'Restore a backup')}
      right={<Button title={tr('Ordner', 'Folder')} kind="ghost" small onPress={() => desktop!.sicherungOrdner?.()} />}
      footer={tr(
        'Jeden Tag mit Änderungen entsteht vor dem ersten Speichern eine Sicherung, die letzten 30 bleiben. Zurückholen ersetzt die aktuellen Daten, der bisherige Stand wird vorher gesichert.',
        'Every day with changes, a backup is made before the first save; the last 30 are kept. Restoring replaces the current data, the current state is backed up first.',
      )}>
      <Card>
        {liste === null ? <Row label={tr('Lade …', 'Loading …')} tone="muted" /> : null}
        {liste?.length === 0 ? <Row label={tr('Noch keine Sicherungen', 'No backups yet')} tone="muted" /> : null}
        {zeigen.map((f) => (
          <Row key={f.name} label={f.name.replace(/\.json$/i, '')} sub={unterzeile(f)} chevron onPress={() => sicherungHolen(f)} />
        ))}
        {(liste?.length ?? 0) > 5 && !alle ? <Row label={tr(`Alle ${liste!.length} zeigen`, `Show all ${liste!.length}`)} tone="accent" onPress={() => setAlle(true)} /> : null}
      </Card>
    </Section>
  );
}
