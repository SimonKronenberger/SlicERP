import { Platform } from 'react-native';

import { webHeader } from '@/components/web-header';

import { C } from './theme';

/** Gemeinsame Optionen für alle Stacks */
export const stackOptions = {
  headerStyle: { backgroundColor: C.bg },
  headerTintColor: C.accent,
  headerTitleStyle: { color: C.text },
  headerLargeTitleStyle: { color: C.text },
  headerShadowVisible: false,
  headerLargeTitleShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal' as const,
  contentStyle: { backgroundColor: C.bg },
  // PC/Web: eigene Kopfzeile, ausgerichtet an der Inhaltsbreite; iPhone behält die Systemkopfzeile
  ...(Platform.OS === 'web' ? { header: webHeader } : {}),
};

export const largeTitle = { headerLargeTitle: true };
export const sheet = { presentation: 'modal' as const };
