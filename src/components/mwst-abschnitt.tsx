// Mehrwertsteuer für gewerbliche Nutzung: zuschaltbar, Satz und Steuernummer (Einstellungen und Einführung)
import { PctField, Section, Card, SelectField, TextField } from '@/components/ui';
import { tr } from '@/lib/i18n';
import { useStore } from '@/lib/store';

export const MWST_STANDARD = 0.19;

export function MwstFelder() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  return (
    <>
      <SelectField
        label={tr('Mehrwertsteuer', 'VAT')}
        value={s.mwstAktiv ? 'an' : 'aus'}
        options={[
          { value: 'aus', label: tr('keine (privat, Kleinunternehmer)', 'none (private, small business)') },
          { value: 'an', label: tr('ausweisen (gewerblich)', 'show on documents (business)') },
        ]}
        onChange={(v) => set(v === 'an' ? { mwstAktiv: true, mwst: typeof s.mwst === 'number' && s.mwst > 0 ? s.mwst : MWST_STANDARD } : { mwstAktiv: false })}
      />
      {s.mwstAktiv ? (
        <>
          <PctField label={tr('Steuersatz', 'VAT rate')} value={s.mwst ?? MWST_STANDARD} onChange={(v) => set({ mwst: v ?? 0 })} />
          <TextField label={tr('Steuernummer / USt-IdNr.', 'Tax / VAT number')} value={s.steuernummer ?? ''} onChange={(v) => set({ steuernummer: v })} placeholder={tr('erscheint auf der Rechnung', 'shown on invoices')} />
        </>
      ) : null}
    </>
  );
}

export const mwstHinweis = () =>
  tr(
    'Für gewerbliche Nutzung: Alle Preise im Programm sind dann netto. Angebot, Auftragsbestätigung und Rechnung zeigen Summe netto, die MwSt und den Gesamtbetrag brutto. Die Auswertung rechnet weiter mit netto, denn die MwSt gehört dem Finanzamt. Als Kleinunternehmer oder privat bleibt es aus. Im Zweifel bei der Steuerberatung nachfragen.',
    'For business use: all prices in the program are then net. Quote, order confirmation and invoice show the net subtotal, the VAT and the gross total. Reports keep using net amounts, as the VAT belongs to the tax office. Leave it off for private use or a small business exemption. If in doubt, ask a tax adviser.',
  );

export function MwstAbschnitt() {
  return (
    <Section title={tr('Mehrwertsteuer', 'VAT')} footer={mwstHinweis()}>
      <Card>
        <MwstFelder />
      </Card>
    </Section>
  );
}
