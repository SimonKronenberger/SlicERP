// Update-Hinweis im Windows-Programm (öffentliche Fassung): neue Version auf GitHub → anzeigen, herunterladen, installieren
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { create } from 'zustand';

import { openLink } from '@/components/stock';
import { Button, ButtonRow } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { desktop, type UpdateInfo } from '@/lib/desktop';
import { getSprache, tr } from '@/lib/i18n';

type Phase = 'frage' | 'laden' | 'installieren' | 'fehler';

/** Gefundenes Update; „Später“ merkt sich die Version bis zum nächsten Programmstart */
export const useUpdate = create<{ info: UpdateInfo | null; offen: boolean; spaeter: string | null; zeigen: (u: UpdateInfo, erzwingen?: boolean) => void; schliessen: () => void }>((set, get) => ({
  info: null,
  offen: false,
  spaeter: null,
  zeigen: (u, erzwingen) => set({ info: u, offen: erzwingen || get().spaeter !== u.version }),
  schliessen: () => set((s) => ({ offen: false, spaeter: s.info?.version ?? null })),
}));

/** Release-Notes kurz und ohne Markdown: deutscher Absatz, wenn vorhanden, sonst der englische Teil vor „Download“ */
function neuerungen(text: string) {
  const de = text.split(/\*\*Deutsch:\*\*/)[1];
  const teil = getSprache() === 'de' && de ? de : text.split(/###\s*Download/i)[0];
  return teil
    .replace(/^#+\s*/gm, '')
    .replace(/\*\*|`|^---$/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const mb = (b: number) => `${(b / 1024 / 1024).toFixed(b < 10 * 1024 * 1024 ? 1 : 0)} MB`;

export function UpdateHinweis() {
  const { info, offen, zeigen, schliessen } = useUpdate();
  const [phase, setPhase] = useState<Phase>('frage');
  const [anteil, setAnteil] = useState(0);
  const [fehler, setFehler] = useState('');
  const [version, setVersion] = useState('');

  useEffect(() => {
    if (!desktop?.onUpdateGefunden) return;
    desktop.version().then(setVersion);
    const weg1 = desktop.onUpdateGefunden((u) => zeigen(u));
    const weg2 = desktop.onUpdateFortschritt?.((a) => setAnteil(a));
    // falls die Meldung kam, bevor das Fenster fertig geladen war
    desktop.updateLetztes?.().then((u) => {
      if (u) zeigen(u);
    });
    return () => {
      weg1();
      weg2?.();
    };
  }, [zeigen]);

  if (!info || !offen) return null;

  const installieren = async () => {
    setPhase('laden');
    setAnteil(0);
    const r = await desktop!.updateInstallieren!();
    if (r.ok) setPhase('installieren');
    else {
      setFehler(r.fehler ?? '');
      setPhase('fehler');
    }
  };
  const beschaeftigt = phase === 'laden' || phase === 'installieren';
  // beim nächsten Öffnen (z. B. „Nach neuer Version suchen“) nicht die alte Fehlermeldung zeigen
  const zu = () => {
    schliessen();
    setPhase('frage');
    setFehler('');
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {
        if (!beschaeftigt) zu();
      }}>
      <View style={styles.hinten}>
        <View style={styles.karte}>
          <Text style={styles.klein}>{tr('Update verfügbar', 'Update available')}</Text>
          <Text style={styles.titel}>{info.titel}</Text>
          <Text style={styles.text2}>
            {tr(`Installiert: ${version || '?'} → neu: ${info.version}`, `Installed: ${version || '?'} → new: ${info.version}`)}
            {info.groesse ? ` · ${mb(info.groesse)}` : ''}
          </Text>

          {phase === 'frage' || phase === 'fehler' ? (
            <ScrollView style={styles.notizen} contentContainerStyle={{ padding: S.md }}>
              <Text style={styles.notizText} selectable>
                {neuerungen(info.notizen) || tr('Keine Beschreibung.', 'No description.')}
              </Text>
            </ScrollView>
          ) : null}

          {phase === 'laden' ? (
            <View style={{ gap: S.sm }}>
              <Text style={styles.text}>{tr(`Lädt herunter … ${Math.round(anteil * 100)} %`, `Downloading … ${Math.round(anteil * 100)} %`)}</Text>
              <View style={styles.balken}>
                <View style={[styles.balkenFuell, { width: `${Math.round(anteil * 100)}%` }]} />
              </View>
            </View>
          ) : null}
          {phase === 'installieren' ? (
            <Text style={styles.text}>
              {tr('Wird installiert. SlicERP schließt sich jetzt und startet in einigen Sekunden neu. Deine Daten bleiben erhalten.', 'Installing. SlicERP closes now and restarts in a few seconds. Your data is kept.')}
            </Text>
          ) : null}
          {phase === 'fehler' ? (
            <Text style={[styles.text, { color: C.red }]}>
              {tr(`Update fehlgeschlagen: ${fehler.replace(/.$/, '')}. Du kannst es auch auf GitHub herunterladen.`, `Update failed: ${fehler.replace(/.$/, '')}. You can also download it from GitHub.`)}
            </Text>
          ) : null}

          {!beschaeftigt ? (
            <>
              <Text style={styles.hinweis}>{tr('Deine Daten bleiben beim Update erhalten. Das Programm startet danach von selbst neu.', 'Your data is kept during the update. The program restarts by itself afterwards.')}</Text>
              <ButtonRow>
                <Button title={phase === 'fehler' ? tr('Nochmal versuchen', 'Try again') : tr('Jetzt installieren', 'Install now')} onPress={installieren} />
                <Button title={tr('Später', 'Later')} kind="secondary" onPress={zu} />
              </ButtonRow>
              <Pressable onPress={() => openLink(info.seite)} hitSlop={8} style={{ alignSelf: 'center' }}>
                <Text style={{ color: C.accent, fontSize: 13 }}>{tr('Auf GitHub ansehen ↗', 'View on GitHub ↗')}</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  hinten: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: S.lg },
  karte: { width: '100%', maxWidth: 520, backgroundColor: C.card, borderRadius: R.lg, padding: S.xl, gap: S.md, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  klein: { color: C.accent, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  titel: { color: C.text, fontSize: 22, fontWeight: '800' },
  text: { color: C.text, fontSize: 15, lineHeight: 21 },
  text2: { color: C.text2, fontSize: 13 },
  notizen: { maxHeight: 260, backgroundColor: C.bg, borderRadius: R.md, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  notizText: { color: C.text2, fontSize: 13, lineHeight: 19 },
  hinweis: { color: C.text3, fontSize: 12, lineHeight: 17 },
  balken: { height: 8, backgroundColor: C.cardHigh, borderRadius: 4, overflow: 'hidden' },
  balkenFuell: { height: 8, backgroundColor: C.accent, borderRadius: 4 },
});
