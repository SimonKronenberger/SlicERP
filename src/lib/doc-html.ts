// Aufbau der PDF-Dokumente als HTML (ohne Expo-Abhängigkeiten, damit testbar)
import { ergebnis, grammGesamt, materialText, mindestpreisGreift, mitMwst, positionen, rabattText } from './calc.ts';
import { addDays, date, eur, hours, num, pct, today } from './format.ts';
import { anzeige, cur, englisch, tr } from './i18n.ts';
import type { Beleg, Data, Order, Settings } from './types.ts';

export type DocType = 'angebot' | 'bestaetigung' | 'rechnung' | 'kalkulation';

interface DocInfo {
  type: DocType;
  label: string;
  prefix: string;
  title: string;
}

// Beschriftungen als Getter, damit sie der eingestellten Sprache folgen
const doc = (type: DocType, de: [string, string, string], en: [string, string, string]): DocInfo => ({
  type,
  get label() {
    return englisch() ? en[0] : de[0];
  },
  get prefix() {
    return englisch() ? en[1] : de[1];
  },
  get title() {
    return englisch() ? en[2] : de[2];
  },
});

export const DOCS: DocInfo[] = [
  doc('angebot', ['Angebot', 'A', 'Angebot'], ['Quote', 'Q', 'Quote']),
  doc('bestaetigung', ['Auftragsbestätigung', 'AB', 'Auftragsbestätigung'], ['Order confirmation', 'OC', 'Order confirmation']),
  doc('rechnung', ['Rechnung', 'R', 'Rechnung'], ['Invoice', 'INV', 'Invoice']),
  doc('kalkulation', ['Kalkulation (intern)', 'K', 'Kalkulation'], ['Calculation (internal)', 'C', 'Calculation']),
];

const n = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const br = (s: string) => esc(s).replace(/\n/g, '<br/>');

const css = `
  @page { size: A4; margin: 18mm 18mm 20mm 18mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #1d2330; font-size: 10.5pt; margin: 0; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #FF9F43; padding-bottom: 14px; }
  .sender { font-size: 13pt; font-weight: 700; }
  .contact { color: #5b6475; font-size: 9.5pt; margin-top: 4px; line-height: 1.45; }
  h1 { font-size: 22pt; margin: 0; font-weight: 700; letter-spacing: -0.3px; text-align: right; }
  .meta { margin-top: 22px; display: flex; justify-content: space-between; gap: 24px; }
  .meta .label { color: #7a8394; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .6px; }
  .meta .value { font-size: 11pt; margin-top: 2px; font-weight: 600; }
  .metabox { display: grid; grid-template-columns: auto auto; column-gap: 18px; row-gap: 6px; }
  table { width: 100%; border-collapse: collapse; margin-top: 28px; }
  th { text-align: left; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .6px; color: #7a8394; font-weight: 600; padding: 8px 6px; border-bottom: 1px solid #d9dde5; }
  td { padding: 10px 6px; border-bottom: 1px solid #eef0f4; vertical-align: top; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  thead { display: table-header-group; }
  td.r, th.r { text-align: right; white-space: nowrap; }
  td .sub { color: #7a8394; font-size: 9pt; margin-top: 2px; }
  .sum td { border-bottom: none; padding: 5px 6px; color: #5b6475; }
  .sum.first td { border-top: 1px solid #d9dde5; padding-top: 10px; }
  .total td { border-bottom: none; border-top: 2px solid #1d2330; font-weight: 700; font-size: 12.5pt; padding-top: 12px; }
  .notes { margin-top: 30px; color: #5b6475; font-size: 9.5pt; line-height: 1.5; }
  .notes p { margin: 0 0 6px 0; }
  .section { margin-top: 24px; font-size: 9pt; text-transform: uppercase; letter-spacing: .6px; color: #7a8394; font-weight: 600; }
  .kv td { padding: 6px; }
  .muted { color: #7a8394; }
`;

/** Briefpapier (Dateiname im Ordner „Vorlagen“) für diese Dokumentart, sonst das für alle; Kalkulation nie */
export function briefpapierFuer(type: DocType, s: Settings): string | undefined {
  if (type === 'kalkulation') return undefined;
  return s.vorlagen?.[type] || s.vorlagen?.alle || undefined;
}

/** Ränder fürs Briefpapier: oben und unten frei für Kopf und Fuß des Designs, Hintergrund durchsichtig */
function briefpapierCss(s: Settings) {
  const oben = n(s.vorlageOben) > 0 ? n(s.vorlageOben) : 45;
  const unten = n(s.vorlageUnten) > 0 ? n(s.vorlageUnten) : 25;
  return `
  @page { size: A4; margin: ${oben}mm 18mm ${unten}mm 18mm; }
  html, body { background: transparent !important; }
  .top.nur-titel { border-bottom: none; padding-bottom: 0; justify-content: flex-end; }`;
}

function header(data: Data, title: string, briefpapier = false) {
  const s = data.settings;
  if (briefpapier && !s.vorlageKopf) return `
  <div class="top nur-titel"><h1>${esc(title)}</h1></div>`;
  return `
  <div class="top">
    <div>
      <div class="sender">${esc(s.absender)}</div>
      ${s.kontakt ? `<div class="contact">${br(s.kontakt)}</div>` : ''}
    </div>
    <h1>${esc(title)}</h1>
  </div>`;
}

export function docNumber(type: DocType, order: Order) {
  const d = DOCS.find((x) => x.type === type)!;
  return `${d.prefix}-${order.nr}`;
}

/** Titel eines Belegs: Rechnung oder Stornorechnung */
export const belegTitel = (b: Pick<Beleg, 'art'>) => (b.art === 'storno' ? tr('Stornorechnung', 'Cancellation invoice') : DOCS.find((d) => d.type === 'rechnung')!.title);

/**
 * Dokument als HTML. Mit beleg (ab 1.4.2, Rechnungsnummern an): Inhalt, Nummer und Datum aus der ausgestellten
 * Rechnung bzw. dem Storno, damit sich eine ausgestellte Rechnung später nicht mehr ändert.
 */
export function buildHtml(type: DocType, order: Order, data: Data, briefpapier = false, beleg?: Beleg | null): string {
  if (type === 'kalkulation') return kalkulationHtml(order, data);
  const s = data.settings;
  const doc = DOCS.find((d) => d.type === type)!;
  const b = type === 'rechnung' ? beleg : null;
  const adresse = b ? b.adresse : (data.kunden?.find((k) => k.id === order.kundeId)?.adresse.trim() ?? '');
  const { lines, total, satz, mwst, brutto } = b ? { lines: b.zeilen, total: b.netto, satz: b.satz, mwst: b.mwst, brutto: b.brutto } : positionen(order, data);
  const datum = b ? b.datum : type === 'angebot' ? order.datum ?? today() : today();
  const storno = b?.art === 'storno';
  const titel = b ? belegTitel(b) : doc.title;

  const meta: [string, string][] = [
    [tr('Nummer', 'Number'), b ? b.nr : docNumber(type, order)],
    [type === 'rechnung' ? tr('Rechnungsdatum', 'Invoice date') : tr('Datum', 'Date'), date(datum)],
  ];
  if (type === 'angebot') meta.push([tr('Gültig bis', 'Valid until'), date(addDays(datum, s.gueltigTage))]);
  if (type === 'bestaetigung' && order.datum) meta.push([tr('Angebot vom', 'Quote dated'), date(order.datum)]);
  if (storno && b?.bezug) meta.push([tr('Zur Rechnung', 'For invoice'), b.bezug]);
  if (type === 'rechnung' && !storno) {
    if (order.datum) meta.push([tr('Auftrag vom', 'Order dated'), date(order.datum)]);
    if (s.zahlungszielTage > 0) meta.push([tr('Zahlbar bis', 'Payable by'), date(addDays(datum, s.zahlungszielTage))]);
  }

  const intro = storno
    ? tr(`Hiermit storniere ich die Rechnung ${esc(b!.bezug ?? '')}.${b!.grund ? ` Grund: ${esc(b!.grund)}` : ''}`, `I hereby cancel invoice ${esc(b!.bezug ?? '')}.${b!.grund ? ` Reason: ${esc(b!.grund)}` : ''}`)
    : type === 'angebot'
      ? tr('Gerne biete ich Ihnen folgende Leistungen an:', 'I am pleased to offer you the following:')
      : type === 'bestaetigung'
        ? tr('Vielen Dank für Ihren Auftrag. Hiermit bestätige ich folgende Leistungen:', 'Thank you for your order. I hereby confirm the following:')
        : tr('Für meine Leistungen erlaube ich mir zu berechnen:', 'For my services I am charging the following:');

  const notes: string[] = [];
  if (type === 'rechnung' && satz > 0 && s.steuernummer?.trim()) notes.push(`<b>${tr('Steuernummer / USt-IdNr.', 'Tax / VAT number')}:</b> ${esc(s.steuernummer.trim())}`);
  if (type === 'rechnung' && s.rechnungHinweis) notes.push(br(s.rechnungHinweis));
  if (type === 'rechnung' && !storno && s.zahlungsInfo) notes.push(`<b>${tr('Zahlung', 'Payment')}:</b> ${br(s.zahlungsInfo)}`);
  if (s.hinweis && !storno) notes.push(br(s.hinweis));

  return `<!DOCTYPE html><html lang="${englisch() ? 'en' : 'de'}"><head><meta charset="utf-8"/><style>${css}${briefpapier ? briefpapierCss(s) : ''}</style></head><body>
  ${header(data, titel, briefpapier)}
  <div class="meta">
    <div>
      <div class="label">${tr('Für', 'For')}</div>
      <div class="value">${esc((b ? b.kunde : order.kunde) || '–')}</div>
      ${adresse ? `<div class="contact">${br(adresse)}</div>` : ''}
    </div>
    <div class="metabox">
      ${meta.map(([k, v]) => `<div class="label">${esc(k)}</div><div class="value" style="margin:0;text-align:right">${esc(v)}</div>`).join('')}
    </div>
  </div>
  <p style="margin-top:26px">${intro}</p>
  <table>
    <thead><tr><th>${tr('Leistung', 'Item')}</th><th class="r">${tr('Menge', 'Qty')}</th><th class="r">${tr('Betrag', 'Amount')}</th></tr></thead>
    <tbody>
      ${lines
        .map(
          (l) => `<tr><td>${esc(l.leistung)}${l.detail ? `<div class="sub">${esc(l.detail)}</div>` : ''}</td>
          <td class="r">${l.menge === null ? '' : num(l.menge)}</td><td class="r">${eur(l.betrag)}</td></tr>`,
        )
        .join('')}
      ${
        satz > 0
          ? `<tr class="sum first"><td>${tr('Summe netto', 'Subtotal (net)')}</td><td></td><td class="r">${eur(total)}</td></tr>
      <tr class="sum"><td>${tr(`zzgl. ${pct(satz)} MwSt.`, `plus ${pct(satz)} VAT`)}</td><td></td><td class="r">${eur(mwst)}</td></tr>
      <tr class="total"><td>${tr('Gesamtbetrag (brutto)', 'Total (gross)')}</td><td></td><td class="r">${eur(brutto)}</td></tr>`
          : `<tr class="total"><td>${tr('Gesamtbetrag', 'Total')}</td><td></td><td class="r">${eur(total)}</td></tr>`
      }
    </tbody>
  </table>
  <div class="notes">${notes.map((n) => `<p>${n}</p>`).join('')}</div>
  </body></html>`;
}

function kalkulationHtml(order: Order, data: Data) {
  const r = ergebnis(order, data);
  const printer = data.printers.find((p) => p.id === order.druckerId)?.name ?? '–';
  const schemaAn = !!data.printers.find((p) => p.id === order.druckerId)?.schema?.aktiv;
  const kv = (rows: [string, string, string?][]) =>
    `<table class="kv">${rows.map(([k, v, sub]) => `<tr><td>${esc(k)}${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</td><td class="r">${esc(v)}</td></tr>`).join('')}</table>`;
  const aufschlagEuro = (r.selbstkosten - r.extrasEK) * r.aufschlag + r.extrasVK - r.extrasEK;
  const stand = date(order.frozen?.am ?? today());
  return `<!DOCTYPE html><html lang="${englisch() ? 'en' : 'de'}"><head><meta charset="utf-8"/><style>${css}</style></head><body>
  ${header(data, tr('Kalkulation', 'Calculation'))}
  <p class="muted" style="margin-top:12px">${tr(
    `Nur für dich, nicht für den Kunden. Auftrag ${order.nr} · Stand ${stand}${order.frozen ? ' (festgeschrieben)' : ''}`,
    `Just for you, not for the customer. Order ${order.nr} · as of ${stand}${order.frozen ? ' (locked)' : ''}`,
  )}</p>
  <div class="section">${tr('Auftrag', 'Order')}</div>
  ${kv([
    [tr('Teil', 'Part'), order.teil || '–'],
    [tr('Kunde', 'Customer'), order.kunde || '–'],
    ['Status', anzeige(order.status)],
    [tr('Drucker', 'Printer'), printer],
    ['Material', materialText(order, data) || '–'],
    ['Filament', `${num(grammGesamt(order.filamente))} g`],
    [tr('Druckzeit', 'Print time'), hours(r.druckH)],
    [tr('Stückzahl', 'Quantity'), num(Math.max(1, order.stueck ?? 1))],
    [tr('Prüfung', 'Check'), r.pruefung],
  ])}
  ${
    r.pruefung === 'OK'
      ? `<div class="section">${tr('Selbstkosten', 'Cost')}</div>
  ${kv([
    ['Material', eur(r.material), n(r.fremdGramm) > 0 ? tr(`Gramm × ${cur()} je kg, ohne ${num(n(r.fremdGramm), 0)} g von fremden Rollen`, `Grams × ${cur()} per kg, without ${num(n(r.fremdGramm), 0)} g from third-party spools`) : tr(`Gramm × ${cur()} je kg`, `Grams × ${cur()} per kg`)],
    [tr('Strom', 'Power'), eur(r.strom), tr('Druckzeit × Leistung × Strompreis', 'Print time × power draw × electricity price')],
    [tr('Maschine', 'Machine'), eur(r.maschine), schemaAn ? tr('Druckzeit × Maschinenstundensatz nach Schema (feste + variable Kosten je Jahr / Laufzeit)', 'Print time × machine hour rate, full method (fixed + variable costs per year / running time)') : tr('Druckzeit × (Anschaffung / Nutzungsdauer + Wartung)', 'Print time × (purchase / service life + maintenance)')],
    [tr('Ausschuss', 'Waste'), eur(r.ausschuss), tr('Zuschlag auf Material, Strom, Maschine', 'Surcharge on material, power, machine')],
    [tr('Arbeit', 'Labour'), eur(r.arbeit), tr('Rüsten, Nacharbeit, Konstruktion', 'Setup, post-processing, design')],
    ['Extras', eur(r.extrasEK)],
    [tr('Selbstkosten', 'Cost'), eur(r.selbstkosten)],
  ])}
  <div class="section">${tr('Preis', 'Price')}</div>
  ${kv([
    [tr('Aufschlag auf den Druck', 'Markup on the print'), pct(r.aufschlag)],
    [tr(`Aufschlag in ${cur()} (Druck + Extras)`, `Markup in ${cur()} (print + extras)`), eur(aufschlagEuro), tr(`davon an Extras: ${eur(r.extrasVK - r.extrasEK)}`, `of which on extras: ${eur(r.extrasVK - r.extrasEK)}`)],
    ...(typeof r.preisBerechnet === 'number'
      ? ([[tr('Berechnet nach Aufschlag', 'Calculated after markup'), eur(r.preisBerechnet), mindestpreisGreift(r) ? tr('liegt unter dem Mindestpreis', 'below the minimum price') : tr('vor dem Aufrunden', 'before rounding up')]] as [string, string, string][])
      : []),
    [
      tr('Preisvorschlag (ohne Versand)', 'Suggested price (without shipping)'),
      eur(r.preisVorschlag),
      mindestpreisGreift(r) ? tr('auf den Mindestpreis angehoben', 'raised to the minimum price') : tr('Gerundet, mindestens Mindestpreis', 'Rounded, at least the minimum price'),
    ],
    ...(n(r.eil) > 0 ? [[tr('davon Eilzuschlag', 'of which rush surcharge'), eur(n(r.eil))] as [string, string]] : []),
    ...(n(r.belegung) > 0 ? [[tr('Belegungskosten', 'Occupancy fee'), eur(n(r.belegung))] as [string, string]] : []),
    ...(typeof r.postenVK === 'number' ? [[tr('Weitere Positionen', 'Further line items'), eur(r.postenVK), tr(`Einkauf ${eur(n(r.postenEK))}`, `purchase ${eur(n(r.postenEK))}`)] as [string, string, string]] : []),
    ...(n(r.staffel) > 0 ? [[tr('Staffelpreis', 'Volume price'), `− ${eur(n(r.staffel))}`] as [string, string]] : []),
    ...(n(r.rabatt) > 0 ? [[rabattText(order.rabatt), `− ${eur(n(r.rabatt))}`] as [string, string]] : []),
    ...(typeof r.sachwert === 'number'
      ? ([
          [tr('Restfilament als Bezahlung (Sachwert)', 'Leftover filament as payment (value)'), eur(r.sachwert), tr('zählt als Einnahme', 'counts as income')],
          [tr('davon mit dem Preis verrechnet', 'of which settled against the price'), `− ${eur(n(r.anrechnung))}`],
        ] as [string, string, string?][])
      : []),
    [tr('Versand', 'Shipping'), eur(order.versand ?? 0)],
    [tr('Preis gültig (inkl. Versand)', 'Valid price (incl. shipping)') + (n(r.mwstSatz) > 0 ? tr(', netto', ', net') : ''), eur(r.preisGueltig)],
    ...(n(r.mwstSatz) > 0
      ? ([
          [tr(`MwSt. ${pct(n(r.mwstSatz))}`, `VAT ${pct(n(r.mwstSatz))}`), eur(mitMwst(r.preisGueltig, r.mwstSatz).mwst)],
          [tr('Preis brutto', 'Gross price'), eur(mitMwst(r.preisGueltig, r.mwstSatz).brutto), tr('zahlt der Kunde', 'paid by the customer')],
        ] as [string, string, string][])
      : []),
    [tr('Preis je Stück', 'Price each'), eur(r.preisStueck)],
  ])}
  <div class="section">${tr('Was bringt der Auftrag?', 'What does the order earn?')}</div>
  ${kv([
    [tr('Gesamtsumme', 'Total'), eur(r.preisGueltig), tr('zahlt der Kunde', 'paid by the customer') + (n(r.mwstSatz) > 0 ? tr(', netto', ', net') : '')],
    [tr('Geldausgaben', 'Cash costs'), eur(r.geldausgaben), tr('Material, Strom (je mit Ausschuss), Extras, Versand', 'Material, power (each with waste), extras, shipping') + (n(r.gebuehr) > 0 ? tr(`, Gebühr ${r.gebuehrName ?? ''} ${eur(n(r.gebuehr))}`, `, fee ${r.gebuehrName ?? ''} ${eur(n(r.gebuehr))}`) : '')],
    [tr('Bleibt in der Kasse', 'Left in the till'), eur(r.kasse)],
    [tr('Gewinn nach Lohn & Maschine', 'Profit after labour & machine'), eur(r.gewinn)],
    [tr('Echter Stundenlohn', 'Real hourly rate'), r.arbeitH > 0 ? eur(r.kasse / r.arbeitH) : '–'],
    [tr('Schmerzgrenze (inkl. Versand)', 'Break-even (incl. shipping)'), eur(r.selbstkosten + (order.versand ?? 0))],
  ])}`
      : ''
  }
  </body></html>`;
}

export function fileName(type: DocType, order: Order, beleg?: Beleg | null) {
  const doc = DOCS.find((d) => d.type === type)!;
  const kunde = order.kunde.replace(/[\\/:*?"<>|]/g, '').trim();
  if (type === 'rechnung' && beleg) return [`${belegTitel(beleg)} ${beleg.nr}`, kunde].filter(Boolean).join(' ') + '.pdf';
  return [`${doc.title} ${docNumber(type, order)}`, kunde].filter(Boolean).join(' ') + ` (${today()}).pdf`;
}
