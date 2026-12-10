// E-Rechnung (ab 1.4.2): Rechnungsdaten als XML im Format UN/CEFACT CII, Profil EN 16931 (wie in ZUGFeRD 2 / Factur-X).
// Grundlage ist immer der ausgestellte Beleg, damit XML und PDF dieselben Zahlen haben.
// Ohne Expo-Abhängigkeiten, damit testbar.
import { addDays } from './format.ts';
import type { Beleg, BelegZeile, Data } from './types';

const n = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
// Steuerzeichen sind in XML 1.0 nicht erlaubt (außer Tab und Zeilenumbruch) und würden die Datei unlesbar machen
const x = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const betrag = (v: number) => (Math.round((v + Number.EPSILON) * 100) / 100).toFixed(2);
const tag = (iso: string) => iso.replace(/-/g, '').slice(0, 8);

/** Adresse aus dem Freitext: Zeile mit PLZ und Ort, die Zeile davor als Straße */
export function adresseTeile(text: string): { strasse: string; plz: string; ort: string } {
  const zeilen = text
    .split(/\n/)
    .map((z) => z.trim())
    .filter(Boolean);
  const i = zeilen.findIndex((z) => /^\d{4,5}\s+\S/.test(z));
  if (i < 0) return { strasse: zeilen[0] ?? '', plz: '', ort: zeilen[1] ?? '' };
  const m = zeilen[i].match(/^(\d{4,5})\s+(.+)$/)!;
  return { strasse: i > 0 ? zeilen[i - 1] : '', plz: m[1], ort: m[2] };
}

/** Was für eine gültige E-Rechnung noch fehlt (leer = alles da) */
export function eRechnungFehlt(data: Data): string[] {
  const s = data.settings;
  const v = s.verkaeufer;
  const fehlt: string[] = [];
  if (!s.absender.trim()) fehlt.push('Absender');
  if (!v?.strasse.trim()) fehlt.push('Straße');
  if (!v?.plz.trim()) fehlt.push('PLZ');
  if (!v?.ort.trim()) fehlt.push('Ort');
  if (!v?.ustId.trim() && !s.steuernummer?.trim()) fehlt.push('USt-IdNr. oder Steuernummer');
  return fehlt;
}

/**
 * Zeilen für die E-Rechnung: Preise dürfen nicht negativ sein, Abzüge (Rabatt, Verrechnung) laufen deshalb mit Menge −1.
 * Lässt sich der Betrag nicht glatt auf die Menge verteilen, steht die Zeile mit Menge 1 und dem Gesamtbetrag.
 */
function zeilenFuerXml(zeilen: BelegZeile[]) {
  return zeilen.map((z) => {
    const menge = n(z.menge) > 0 ? z.menge! : 1;
    if (z.betrag < 0) return { text: z.leistung, detail: z.detail, menge: -1, preis: -z.betrag, summe: z.betrag };
    const preis = z.betrag / menge;
    const glatt = Math.abs(Math.round(preis * 100) / 100 - preis) < 1e-9;
    return glatt ? { text: z.leistung, detail: z.detail, menge, preis, summe: z.betrag } : { text: z.leistung, detail: z.detail, menge: 1, preis: z.betrag, summe: z.betrag };
  });
}

export function eRechnungXml(beleg: Beleg, data: Data, waehrung = 'EUR'): string {
  const s = data.settings;
  const v = s.verkaeufer ?? { strasse: '', plz: '', ort: '', land: 'DE', email: '', ustId: '', iban: '' };
  const storno = beleg.art === 'storno';
  // Storno als Gutschrift (381): Beträge positiv wie in der stornierten Rechnung
  const zeilen = zeilenFuerXml(storno ? beleg.zeilen.map((z) => ({ ...z, betrag: -z.betrag })) : beleg.zeilen);
  const netto = storno ? -beleg.netto : beleg.netto;
  const mwst = storno ? -beleg.mwst : beleg.mwst;
  const brutto = storno ? -beleg.brutto : beleg.brutto;
  const satz = Math.round(beleg.satz * 10000) / 100;
  const kategorie = beleg.satz > 0 ? 'S' : 'E';
  const befreiung = kategorie === 'E' ? `<ram:ExemptionReason>${x(s.rechnungHinweis?.trim() || 'Kein Ausweis von Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG')}</ram:ExemptionReason>` : '';
  const steuer = (basis: number, betragSteuer?: number) =>
    `<ram:ApplicableTradeTax>${betragSteuer !== undefined ? `<ram:CalculatedAmount>${betrag(betragSteuer)}</ram:CalculatedAmount>` : ''}<ram:TypeCode>VAT</ram:TypeCode>${betragSteuer !== undefined ? befreiung : ''}${betragSteuer !== undefined ? `<ram:BasisAmount>${betrag(basis)}</ram:BasisAmount>` : ''}<ram:CategoryCode>${kategorie}</ram:CategoryCode><ram:RateApplicablePercent>${satz}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`;
  const kaeufer = adresseTeile(beleg.adresse);
  const ustId = v.ustId.trim();
  const steuernr = s.steuernummer?.trim() ?? '';
  const registrierung = /^[A-Z]{2}/.test(ustId)
    ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${x(ustId.replace(/\s/g, ''))}</ram:ID></ram:SpecifiedTaxRegistration>`
    : steuernr || ustId
      ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="FC">${x(steuernr || ustId)}</ram:ID></ram:SpecifiedTaxRegistration>`
      : '';
  const faellig = !storno && s.zahlungszielTage > 0 ? addDays(beleg.datum, s.zahlungszielTage) : null;
  const zahlung = v.iban.trim()
    ? `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>58</ram:TypeCode><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${x(v.iban.replace(/\s/g, ''))}</ram:IBANID></ram:PayeePartyCreditorFinancialAccount></ram:SpecifiedTradeSettlementPaymentMeans>`
    : `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>1</ram:TypeCode></ram:SpecifiedTradeSettlementPaymentMeans>`;
  const posten = zeilen
    .map(
      (z, i) => `
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>${i + 1}</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>${x(z.text || '-')}</ram:Name>${z.detail ? `<ram:Description>${x(z.detail)}</ram:Description>` : ''}</ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>${betrag(z.preis)}</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="C62">${z.menge}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>${steuer(0)}<ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${betrag(z.summe)}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>`,
    )
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:cen.eu:en16931:2017</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>${x(beleg.nr)}</ram:ID>
    <ram:TypeCode>${storno ? 381 : 380}</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">${tag(beleg.datum)}</udt:DateTimeString></ram:IssueDateTime>${
      storno && beleg.grund ? `\n    <ram:IncludedNote><ram:Content>${x(beleg.grund)}</ram:Content></ram:IncludedNote>` : ''
    }
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>${posten}
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>${x(beleg.kunde || beleg.nr)}</ram:BuyerReference>
      <ram:SellerTradeParty>
        <ram:Name>${x(s.absender.trim() || '-')}</ram:Name>${v.email.trim() ? `\n        <ram:DefinedTradeContact><ram:EmailURIUniversalCommunication><ram:URIID>${x(v.email.trim())}</ram:URIID></ram:EmailURIUniversalCommunication></ram:DefinedTradeContact>` : ''}
        <ram:PostalTradeAddress><ram:PostcodeCode>${x(v.plz.trim())}</ram:PostcodeCode><ram:LineOne>${x(v.strasse.trim())}</ram:LineOne><ram:CityName>${x(v.ort.trim())}</ram:CityName><ram:CountryID>${x(v.land.trim() || 'DE')}</ram:CountryID></ram:PostalTradeAddress>${
          v.email.trim() ? `\n        <ram:URIUniversalCommunication><ram:URIID schemeID="EM">${x(v.email.trim())}</ram:URIID></ram:URIUniversalCommunication>` : ''
        }
        ${registrierung}
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>${x(beleg.kunde || '-')}</ram:Name>
        <ram:PostalTradeAddress>${kaeufer.plz ? `<ram:PostcodeCode>${x(kaeufer.plz)}</ram:PostcodeCode>` : ''}${kaeufer.strasse ? `<ram:LineOne>${x(kaeufer.strasse)}</ram:LineOne>` : ''}${kaeufer.ort ? `<ram:CityName>${x(kaeufer.ort)}</ram:CityName>` : ''}<ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery>
      <ram:ActualDeliverySupplyChainEvent><ram:OccurrenceDateTime><udt:DateTimeString format="102">${tag(beleg.datum)}</udt:DateTimeString></ram:OccurrenceDateTime></ram:ActualDeliverySupplyChainEvent>
    </ram:ApplicableHeaderTradeDelivery>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>${x(waehrung)}</ram:InvoiceCurrencyCode>
      ${zahlung}
      ${steuer(netto, mwst)}
      ${
        // EN 16931 (BR-CO-25): bei offenem Betrag Fälligkeitsdatum oder Zahlungsbedingungen angeben
        faellig
          ? `<ram:SpecifiedTradePaymentTerms><ram:DueDateDateTime><udt:DateTimeString format="102">${tag(faellig)}</udt:DateTimeString></ram:DueDateDateTime></ram:SpecifiedTradePaymentTerms>`
          : `<ram:SpecifiedTradePaymentTerms><ram:Description>${storno ? 'Gutschrift zur Rechnung' + (beleg.bezug ? ` ${x(beleg.bezug)}` : '') : 'Zahlbar sofort ohne Abzug'}</ram:Description></ram:SpecifiedTradePaymentTerms>`
      }
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>${betrag(netto)}</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>${betrag(netto)}</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="${x(waehrung)}">${betrag(mwst)}</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>${betrag(brutto)}</ram:GrandTotalAmount>
        <ram:DuePayableAmount>${betrag(brutto)}</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>${
        storno && beleg.bezug ? `\n      <ram:InvoiceReferencedDocument><ram:IssuerAssignedID>${x(beleg.bezug)}</ram:IssuerAssignedID></ram:InvoiceReferencedDocument>` : ''
      }
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
`;
}
