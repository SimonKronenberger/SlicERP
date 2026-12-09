// Welche Fassung gebaut wurde: eigene (mit Startdaten aus der Excel) oder Weitergabe an Kollegen (leer, mit Einführung).
// Wird beim Bauen über EXPO_PUBLIC_EDITION festgelegt (scripts/build-desktop.mjs --weitergabe).
import { create } from 'zustand';

export const WEITERGABE = process.env.EXPO_PUBLIC_EDITION === 'weitergabe';

/** Einführung von Hand öffnen (Einstellungen → Einführung starten) */
export const useEinfuehrung = create<{ offen: boolean; setOffen: (v: boolean) => void }>((set) => ({
  offen: false,
  setOffen: (offen) => set({ offen }),
}));
