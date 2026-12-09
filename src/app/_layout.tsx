import { DarkTheme, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useEffect } from 'react';

import AppTabs from '@/components/app-tabs';
import { DatenProblem, NurLesenLeiste } from '@/components/daten-schutz';
import { DesktopBridge } from '@/components/desktop-bridge';
import { Einfuehrung } from '@/components/einfuehrung';
import { UpdateHinweis } from '@/components/update-hinweis';
import { C } from '@/constants/theme';
import { desktop } from '@/lib/desktop';
import { setSprache } from '@/lib/i18n';
import { useStore } from '@/lib/store';

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, primary: C.accent, text: C.text, border: C.border },
};

export default function RootLayout() {
  const sprache = useStore((s) => s.settings.sprache ?? 'de');
  const waehrung = useStore((s) => s.settings.waehrung ?? 'EUR');
  // vor dem Zeichnen setzen, damit alle Texte schon in der richtigen Sprache entstehen
  setSprache(sprache, waehrung);
  useEffect(() => {
    desktop?.setSprache(sprache);
  }, [sprache]);
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      {/* Sprache oder Währung gewechselt: alles neu aufbauen */}
      <Fragment key={`${sprache}-${waehrung}`}>
        <DesktopBridge />
        <AppTabs />
        <Einfuehrung />
        <UpdateHinweis />
        <DatenProblem />
        <NurLesenLeiste />
      </Fragment>
    </ThemeProvider>
  );
}
