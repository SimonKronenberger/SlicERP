// Kopfzeile für Web und PC-Programm: Buttons sitzen an der Inhaltsbreite statt in den Fensterecken
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C, MaxWidth, S } from '@/constants/theme';
import { tr } from '@/lib/i18n';

type HeaderItem = (p: { tintColor?: string; canGoBack: boolean }) => ReactNode;
type Props = {
  options: { title?: string; headerTitle?: unknown; headerLargeTitle?: boolean; headerLeft?: HeaderItem; headerRight?: HeaderItem };
  back?: { title?: string | undefined };
  navigation: { goBack: () => void };
};

export function WebHeader({ options, back, navigation }: Props) {
  const title = typeof options.headerTitle === 'string' ? options.headerTitle : (options.title ?? '');
  const item = { tintColor: C.accent, canGoBack: !!back };
  const left =
    options.headerLeft?.(item) ??
    (back ? (
      <Pressable
        onPress={navigation.goBack}
        accessibilityRole="button"
        accessibilityLabel={tr('Zurück', 'Back')}
        style={({ pressed, hovered }: any) => [styles.back, hovered && { opacity: 0.85 }, pressed && { opacity: 0.65, transform: [{ scale: 0.97 }] }]}>
        <Text style={styles.backArrow}>‹</Text>
        <Text style={styles.backText} numberOfLines={1}>
          {back.title || tr('Zurück', 'Back')}
        </Text>
      </Pressable>
    ) : null);
  const right = options.headerRight?.(item) ?? null;

  // Übersichtsseiten: großer Titel links, alle Aktionen rechts gebündelt
  if (options.headerLargeTitle) {
    return (
      <View style={styles.bar}>
        <View style={[styles.inner, styles.large]}>
          <Text style={styles.largeTitle} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.actions}>
            {options.headerLeft ? left : null}
            {right}
          </View>
        </View>
      </View>
    );
  }

  // Detailseiten: Zurück/Abbrechen links, Titel mittig, Sichern rechts
  return (
    <View style={styles.bar}>
      <View style={styles.inner}>
        <View style={styles.side}>{left}</View>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <View style={[styles.side, { justifyContent: 'flex-end' }]}>{right}</View>
      </View>
    </View>
  );
}

export const webHeader = (p: Props) => <WebHeader {...p} />;

const styles = StyleSheet.create({
  bar: { width: '100%', backgroundColor: C.bg, paddingHorizontal: S.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  inner: { width: '100%', maxWidth: MaxWidth, alignSelf: 'center', height: 64, flexDirection: 'row', alignItems: 'center', gap: S.md },
  large: { height: 76 },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  title: { flexShrink: 1, color: C.text, fontSize: 17, fontWeight: '700', textAlign: 'center', maxWidth: '50%' },
  largeTitle: { flex: 1, color: C.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.3 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingLeft: S.md, paddingRight: S.lg, borderRadius: 999, maxWidth: 200, backgroundColor: C.cardHigh, borderWidth: 1, borderColor: C.border, cursor: 'pointer' } as any,
  backArrow: { color: C.text, fontSize: 22, lineHeight: 24, marginTop: -3 },
  backText: { color: C.text, fontSize: 14, fontWeight: '600' },
});
