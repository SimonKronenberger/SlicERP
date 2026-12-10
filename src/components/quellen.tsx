// Liste von Quellen mit Links (öffnen im Browser)
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { openLink } from '@/components/stock';
import { C } from '@/constants/theme';
import { tr } from '@/lib/i18n';
import { QUELLEN_STAND, type Quelle } from '@/lib/quellen';

export function QuellenListe({ quellen, titel }: { quellen: Quelle[] | undefined; titel?: string }) {
  if (!quellen?.length) return null;
  return (
    <View style={st.box}>
      <Text style={st.titel}>{titel ?? tr('Quellen zum Nachlesen', 'Sources for further reading')}</Text>
      {quellen.map((q) => (
        <Pressable key={q.url} onPress={() => openLink(q.url)} accessibilityRole="link" accessibilityHint={q.url} style={({ pressed }) => pressed && { opacity: 0.6 }}>
          <Text style={st.link}>↗  {q.name}</Text>
        </Pressable>
      ))}
      <Text style={st.stand}>{tr(`Englischsprachig, Stand ${QUELLEN_STAND}. Öffnet im Browser.`, `In English, as of ${QUELLEN_STAND}. Opens in the browser.`)}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  box: { gap: 6 },
  titel: { color: C.text3, fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  link: { color: C.accent, fontSize: 13, lineHeight: 18 },
  stand: { color: C.text3, fontSize: 11, lineHeight: 15 },
});
