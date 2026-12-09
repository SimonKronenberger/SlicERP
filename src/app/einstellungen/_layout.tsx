import { Stack } from 'expo-router';

import { largeTitle, stackOptions } from '@/constants/nav';
import { tr } from '@/lib/i18n';

export default function Layout() {
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ title: tr('Einstellungen', 'Settings'), ...largeTitle }} />
    </Stack>
  );
}
