import { Linking, StyleSheet, View } from 'react-native';

import { C } from '@/constants/theme';
import { info } from '@/lib/confirm';
import { tr } from '@/lib/i18n';

/** Produktlink öffnen (https:// wird ergänzt, falls es fehlt) */
export const openLink = async (link: string) => {
  const url = /^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`;
  try {
    await Linking.openURL(url);
  } catch {
    info(tr('Link geht nicht', 'Link does not work'), url);
  }
};

/** Füllstand einer Spule */
export function StockBar({ value, max, warn }: { value: number; max: number; warn?: boolean }) {
  const v = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <View style={styles.barBg}>
      <View style={[styles.bar, { width: `${v * 100}%`, backgroundColor: warn ? C.red : C.accent }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  barBg: { height: 5, borderRadius: 3, backgroundColor: C.cardHigh, overflow: 'hidden' },
  bar: { height: 5, borderRadius: 3 },
});
