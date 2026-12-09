import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { desktop } from '@/lib/desktop';
import { tr } from '@/lib/i18n';

/** PC und Browser: Seitenleiste links */
export default function AppTabs() {
  const [path, setPath] = useState('');
  useEffect(() => {
    desktop?.dataPath().then(setPath);
  }, []);

  return (
    <Tabs style={{ flex: 1, flexDirection: 'row', backgroundColor: C.bg }}>
      <TabList style={styles.sidebar}>
          <View style={styles.brandRow}>
            <Image source={require('../../assets/images/icon.png')} style={styles.logo} accessibilityLabel="SlicERP Logo" />
            <Text style={styles.brand}>
              Slic<Text style={{ color: C.accent }}>ERP</Text>
            </Text>
          </View>
          <TabTrigger name="(auftraege)" href="/" asChild>
            <Item>{tr('Aufträge', 'Orders')}</Item>
          </TabTrigger>
          <TabTrigger name="auswertung" href="/auswertung" asChild>
            <Item>{tr('Auswertung', 'Reports')}</Item>
          </TabTrigger>
          <TabTrigger name="stammdaten" href="/stammdaten" asChild>
            <Item>{tr('Stammdaten', 'Inventory')}</Item>
          </TabTrigger>
          <TabTrigger name="einstellungen" href="/einstellungen" asChild>
            <Item>{tr('Einstellungen', 'Settings')}</Item>
          </TabTrigger>
          <View style={{ flex: 1 }} />
          {path ? (
            <Pressable onPress={() => desktop?.showInFolder(path)}>
              <Text style={styles.path} numberOfLines={3}>
                {tr('Daten', 'Data')}: {path}
              </Text>
            </Pressable>
          ) : null}
      </TabList>
      <TabSlot style={{ flex: 1 }} />
    </Tabs>
  );
}

function Item({ children, isFocused, ...props }: TabTriggerSlotProps) {
  return (
    <Pressable {...(props as any)} style={[styles.item, isFocused && styles.itemActive]}>
      <Text style={[styles.itemText, isFocused && { color: C.accent }]}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sidebar: { width: 220, flexDirection: 'column', justifyContent: 'flex-start', paddingVertical: S.xl, paddingHorizontal: S.md, gap: 4, borderRightWidth: StyleSheet.hairlineWidth, borderColor: C.border, backgroundColor: '#0E1015' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.sm, marginBottom: S.xl },
  logo: { width: 40, height: 40 },
  brand: { color: C.text, fontSize: 18, fontWeight: '800' },
  item: { flexDirection: 'row', alignSelf: 'stretch', paddingHorizontal: S.md, paddingVertical: 10, borderRadius: R.md },
  itemActive: { backgroundColor: C.accentSoft },
  itemText: { color: C.text2, fontSize: 15, fontWeight: '600' },
  path: { color: C.text3, fontSize: 11, paddingHorizontal: S.md, lineHeight: 15 },
});
