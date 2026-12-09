import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { desktop } from './desktop';
import { briefpapierFuer, buildHtml, fileName, type DocType } from './doc-html';
import type { Beleg, Data, Order } from './types';

export { DOCS, docNumber, type DocType } from './doc-html';

/** PDF erzeugen und über das Teilen-Menü anbieten (Dateien, Mail, WhatsApp …) */
export async function exportPdf(type: DocType, order: Order, data: Data, beleg?: Beleg | null, anhang?: { name: string; text: string; ablage?: string }) {
  if (desktop) {
    // Windows-Programm: direkt in den PDF-Ordner speichern und öffnen, auf Wunsch auf eigenem Briefpapier
    const vorlage = briefpapierFuer(type, data.settings);
    return desktop.savePdf(buildHtml(type, order, data, !!vorlage, beleg), fileName(type, order, beleg), vorlage, anhang);
  }
  const html = buildHtml(type, order, data, false, beleg);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  // iOS setzt die Ränder selbst, deshalb hier keine @page-Ränder (sonst doppelt)
  const { uri } = await Print.printToFileAsync({
    html: html.replace(/@page \{[^}]*\}/, '@page { margin: 0; }'),
    width: 595,
    height: 842,
    margins: { top: 50, right: 50, bottom: 56, left: 50 },
  });
  const target = new File(Paths.cache, fileName(type, order, beleg));
  if (target.exists) target.delete();
  await new File(uri).move(target);
  await Sharing.shareAsync(target.uri, { UTI: 'com.adobe.pdf', mimeType: 'application/pdf', dialogTitle: target.name });
}
