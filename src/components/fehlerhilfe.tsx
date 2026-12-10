// Fehlerhilfe: Fenster mit Ursachen und Lösungen zu einem Druckproblem (muss mit „Verstanden“ quittiert werden)
// und eine Liste zum Nachschlagen aller Probleme.
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { QuellenListe } from '@/components/quellen';
import { Button, Card, Row, Section, Sheet } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { GRUPPEN, gruppenName, problem, problemText, PROBLEME, type Problem } from '@/lib/fehlerhilfe';
import { tr } from '@/lib/i18n';
import { QUELLEN_FEHLERHILFE } from '@/lib/quellen';

/** Fenster zu einem Problem. Schließt nur über „Verstanden“. */
export function FehlerHilfeFenster({ id, onOk }: { id: string | null; onOk: () => void }) {
  const pr = problem(id ?? undefined);
  if (!pr) return null;
  const t = problemText(pr);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {}}>
      <View style={st.hinten}>
        <View style={st.karte}>
          <Text style={st.klein}>{tr('Fehlerhilfe', 'Troubleshooting')} · {gruppenName(pr.gruppe)}</Text>
          <Text style={st.titel}>{t.name}</Text>
          <Text style={st.text2}>{t.erkennen}</Text>
          <ScrollView style={st.inhalt} contentContainerStyle={{ padding: S.md, gap: S.md }}>
            <Text style={st.ueber}>{tr('Mögliche Ursachen', 'Possible causes')}</Text>
            {t.ursachen.map((u, i) => (
              <Text key={`u${i}`} style={st.punkt}>
                •  {u}
              </Text>
            ))}
            <Text style={[st.ueber, { marginTop: S.sm }]}>{tr('Lösungen', 'Solutions')}</Text>
            {t.loesungen.map((l, i) => (
              <Text key={`l${i}`} style={st.punkt}>
                {i + 1}.  {l}
              </Text>
            ))}
            <View style={{ marginTop: S.sm }}>
              <QuellenListe quellen={QUELLEN_FEHLERHILFE[pr.id]} />
            </View>
          </ScrollView>
          <Text style={st.hinweis}>
            {tr(
              'Allgemeine Hinweise in eigenen Worten, ausführlicher in den Quellen oben. Ändere am besten eine Einstellung nach der anderen und teste mit einem kleinen Druck.',
              'General advice in our own words, covered in more detail by the sources above. Ideally change one setting at a time and test with a small print.',
            )}
          </Text>
          <Button title={tr('Verstanden', 'Got it')} onPress={onOk} />
        </View>
      </View>
    </Modal>
  );
}

/** Auswahlliste für SelectField, nach Gruppen sortiert */
export const ursachenOptionen = () =>
  (Object.keys(GRUPPEN) as Problem['gruppe'][]).flatMap((g) => PROBLEME.filter((p) => p.gruppe === g).map((p) => ({ value: p.id, label: problemText(p).name, sub: gruppenName(g) })));

/** Alle Probleme zum Nachschlagen (Einstellungen → Hilfe) */
export function FehlerHilfeListe({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [offen, setOffen] = useState<string | null>(null);
  return (
    <Sheet visible={visible} title={tr('Fehlerhilfe', 'Troubleshooting')} onClose={onClose}>
      <View style={{ gap: S.xl }}>
        <Text style={st.text2}>
          {tr(
            'Bekannte Probleme beim 3D-Druck mit Ursachen und Lösungen. Beim Erfassen eines Fehldrucks wählst du die Ursache aus und bekommst dieselbe Hilfe.',
            'Known 3D printing problems with causes and solutions. When recording a failed print you pick the cause and get the same help.',
          )}
        </Text>
        {(Object.keys(GRUPPEN) as Problem['gruppe'][]).map((g) => (
          <Section key={g} title={gruppenName(g)}>
            <Card>
              {PROBLEME.filter((p) => p.gruppe === g).map((p) => (
                <Row key={p.id} label={problemText(p).name} sub={problemText(p).erkennen} chevron onPress={() => setOffen(p.id)} />
              ))}
            </Card>
          </Section>
        ))}
      </View>
      <FehlerHilfeFenster id={offen} onOk={() => setOffen(null)} />
    </Sheet>
  );
}

const st = StyleSheet.create({
  hinten: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: S.lg },
  karte: { width: '100%', maxWidth: 560, maxHeight: '92%', backgroundColor: C.card, borderRadius: R.lg, padding: S.xl, gap: S.md, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  klein: { color: C.accent, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  titel: { color: C.text, fontSize: 22, fontWeight: '800' },
  text2: { color: C.text2, fontSize: 14, lineHeight: 20 },
  inhalt: { flexGrow: 0, maxHeight: 420, backgroundColor: C.bg, borderRadius: R.md, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  ueber: { color: C.text, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  punkt: { color: C.text2, fontSize: 14, lineHeight: 20 },
  hinweis: { color: C.text3, fontSize: 12, lineHeight: 17 },
});
