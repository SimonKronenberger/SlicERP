import { Stack } from 'expo-router';

import { largeTitle, sheet, stackOptions } from '@/constants/nav';
import { tr } from '@/lib/i18n';

// Übersicht liegt immer unter Detailseiten, auch beim Sprung aus einer Warnung
export const unstable_settings = { initialRouteName: 'index' };

export default function Layout() {
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ title: tr('Stammdaten', 'Inventory'), ...largeTitle }} />
      <Stack.Screen name="material" options={{ title: 'Material', ...sheet }} />
      <Stack.Screen name="extra" options={{ title: 'Extra', ...sheet }} />
      <Stack.Screen name="drucker" options={{ title: tr('Drucker', 'Printer'), ...sheet }} />
      <Stack.Screen name="teil" options={{ title: tr('Teil', 'Part'), ...sheet }} />
      <Stack.Screen name="kunde" options={{ title: tr('Kunde', 'Customer') }} />
    </Stack>
  );
}
