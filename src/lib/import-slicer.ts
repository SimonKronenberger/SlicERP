import { router } from 'expo-router';

import { desktop } from './desktop';
import { readSlicedFile, toOrderPatch } from './slicer';
import { dataOf, newOrder, useStore } from './store';
import type { AmsSlot } from './types';

/** PC: was steckt gerade im AMS dieses Druckers? Höchstens ein paar Sekunden warten, sonst ohne Abgleich weiter. */
export async function amsVon(druckerId: string | undefined, warteMs = 5000): Promise<AmsSlot[] | null> {
  if (!druckerId || !desktop?.ams || !desktop.bambuGet) return null;
  const v = await desktop.bambuGet(druckerId).catch(() => null);
  if (!v?.ip || !v.hatCode) return null;
  const zeit = new Promise<null>((r) => setTimeout(() => r(null), warteMs));
  const r = await Promise.race([desktop.ams(druckerId).catch(() => null), zeit]);
  return r && r.ok ? r.slots : null;
}

/** Liest eine geslicte Datei, legt einen Auftrag an und öffnet ihn zum Prüfen */
export async function importSliced(bytes: Uint8Array | ArrayBuffer, name: string, path?: string) {
  const info = await readSlicedFile(bytes, name);
  const s = useStore.getState();
  // Bambu-Kennung lernen: unbekannte Kennung und genau ein Drucker ohne Kennung → diesem zuordnen und merken
  if (info.printerId && !s.printers.some((p) => p.bambuKennung === info.printerId)) {
    const ohne = s.printers.filter((p) => p.verkauftFuer === null && !p.bambuKennung);
    if (ohne.length === 1) s.savePrinter({ ...ohne[0], bambuKennung: info.printerId });
  }
  const data = dataOf(useStore.getState());
  const passend = data.printers.filter((p) => p.bambuKennung && p.bambuKennung === info.printerId);
  const drucker = passend.find((p) => p.verkauftFuer === null) ?? passend[0];
  const ams = await amsVon(drucker?.id);
  const { patch, notes } = toOrderPatch(info, data, ams);
  const o = newOrder(data, { ...patch, ...(path ? { datei: path } : {}) });
  useStore.getState().saveOrder(o);
  router.push({ pathname: '/bearbeiten', params: { id: o.id, hinweis: notes.join('\n') } });
}
