import { Stack } from 'expo-router';

import { largeTitle, sheet, stackOptions } from '@/constants/nav';
import { tr } from '@/lib/i18n';

export default function Layout() {
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ title: tr('Aufträge', 'Orders'), ...largeTitle }} />
      <Stack.Screen name="auftrag/[id]" options={{ title: tr('Auftrag', 'Order') }} />
      <Stack.Screen name="bearbeiten" options={{ title: tr('Auftrag bearbeiten', 'Edit order'), ...sheet }} />
    </Stack>
  );
}
