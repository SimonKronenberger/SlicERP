// Sprungziele für Warnungen: direkt zur passenden Stammdaten-Seite
import { router } from 'expo-router';

import { confirm } from './confirm';
import { tr } from './i18n';
import { fehlendText, type Fehlend } from './stock';

/** withAnchor: die Stammdaten-Übersicht liegt darunter, „Zurück“ landet sinnvoll */
export const zuMaterial = (id: string) => router.push({ pathname: '/stammdaten/material', params: { id } }, { withAnchor: true });
export const zuExtra = (id: string) => router.push({ pathname: '/stammdaten/extra', params: { id } }, { withAnchor: true });
export const zuTeil = (id: string, art: 'duese' | 'platte') => router.push({ pathname: '/stammdaten/teil', params: { id, art } }, { withAnchor: true });
export const zuStammdaten = (tab: 'material' | 'extra' | 'drucker') => router.navigate({ pathname: '/stammdaten', params: { tab } });

/** Ziel einer Fehlmenge */
export const zuFehlend = (f: Fehlend[number]) => (f.art === 'extra' ? zuExtra(f.id) : zuMaterial(f.id));

/** Meldung nach dem Abbuchen: ein Fehlteil → direkt dorthin, mehrere → Übersicht */
export function meldeFehlend(fehlend: Fehlend) {
  if (!fehlend.length) return;
  const nurEins = fehlend.length === 1;
  confirm(
    tr('Bestand reicht nicht', 'Not enough stock'),
    tr(`Es fehlen:\n${fehlendText(fehlend)}\n\nDer Bestand steht jetzt auf 0.`, `Missing:\n${fehlendText(fehlend)}\n\nStock is now at 0.`),
    () => (nurEins ? zuFehlend(fehlend[0]) : zuStammdaten(fehlend.every((f) => f.art === 'extra') ? 'extra' : 'material')),
    nurEins ? tr(`${fehlend[0].name} öffnen`, `Open ${fehlend[0].name}`) : tr('Bestand öffnen', 'Open stock'),
  );
}
