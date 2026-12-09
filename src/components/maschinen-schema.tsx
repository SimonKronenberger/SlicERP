// Maschinenstundensatz nach Schema (Technikerschule, Modul 11): feste + variable Maschinenkosten je Jahr / Maschinenlaufzeit
import { Switch } from 'react-native';

import { Card, NumField, PctField, Row, Section } from '@/components/ui';
import { C } from '@/constants/theme';
import { schemaRechnung, schemaVorlage } from '@/lib/calc';
import { eur, num } from '@/lib/format';
import { cur, tr } from '@/lib/i18n';
import type { MaschinenSchema, Printer } from '@/lib/types';

export function MaschinenSchemaAbschnitt({ p, onChange }: { p: Printer; onChange: (schema: MaschinenSchema) => void }) {
  const s = p.schema;
  const aktiv = !!s?.aktiv;
  const set = <K extends keyof MaschinenSchema>(k: K, v: MaschinenSchema[K]) => onChange({ ...(s ?? schemaVorlage(p)), [k]: v });
  const r = schemaRechnung(p);
  const jahr = tr(`${cur()}/Jahr`, `${cur()}/year`);
  return (
    <>
      <Section
        title={tr('Maschinenstundensatz nach Schema', 'Machine hour rate (full method)')}
        footer={tr(
          'Ausführlich wie in der Kostenrechnung: Abschreibung vom Wiederbeschaffungswert, Zinsen, Miete und Grundgebühr als feste Kosten, Instandhaltung, Werkzeug und Hilfsstoffe als variable Kosten, alles je Jahr geteilt durch die Maschinenlaufzeit. Ersetzt Nutzungsdauer und Wartung oben. Strom bleibt je Auftrag nach Materialklasse. Festgeschriebene Aufträge ändern sich nicht.',
          'Detailed as in cost accounting: depreciation from replacement value, interest, rent and base electricity fee as fixed costs, maintenance, tools and consumables as variable costs, all per year divided by the machine running time. Replaces service life and maintenance above. Power stays per order by material class. Locked orders do not change.',
        )}>
        <Card>
          <Row
            label={tr('Nach Schema rechnen', 'Use full method')}
            sub={aktiv ? tr(`${eur(r.satz, 4)}/h statt einfacher Rechnung`, `${eur(r.satz, 4)}/h instead of simple method`) : tr('aus: einfache Rechnung', 'off: simple method')}
            value={
              <Switch
                value={aktiv}
                onValueChange={(v) => onChange({ ...(s ?? schemaVorlage(p)), aktiv: v })}
                trackColor={{ true: C.accent, false: C.border }}
                thumbColor={C.text}
                {...({ activeThumbColor: C.text } as object)}
              />
            }
          />
        </Card>
      </Section>
      {aktiv && s ? (
        <>
          <Section
            title={tr('Feste Maschinenkosten', 'Fixed machine costs')}
            footer={tr(
              `WBW = AW · (1 + IR)ⁿ, AW = Anschaffung + Zubehör (${eur(r.aw)}). Abschreibung = (WBW − RW) / n. Zinsen = (AW + RW) / 2 · z. Miete = Mietfaktor · 12 · Platzbedarf.`,
              `RV = PV · (1 + IR)ⁿ, PV = purchase + accessories (${eur(r.aw)}). Depreciation = (RV − SV) / n. Interest = (PV + SV) / 2 · z. Rent = rate · 12 · floor space.`,
            )}>
            <Card>
              <NumField label={tr('Nutzungsdauer n', 'Service life n')} value={s.jahre} onChange={(v) => set('jahre', v)} unit={tr('Jahre', 'years')} />
              <PctField label={tr('Teuerung IR', 'Price increase IR')} sub={tr('je Jahr', 'per year')} value={s.teuerung} onChange={(v) => set('teuerung', v)} />
              <NumField label={tr('Restwert RW', 'Salvage value SV')} value={s.restwert} onChange={(v) => set('restwert', v)} unit={cur()} />
              <PctField label={tr('Kalk. Zinssatz z', 'Interest rate z')} value={s.zins} onChange={(v) => set('zins', v)} />
              <NumField label={tr('Platzbedarf', 'Floor space')} value={s.flaeche} onChange={(v) => set('flaeche', v)} unit="m²" />
              <NumField label={tr('Mietfaktor', 'Rent rate')} sub={tr('je m² und Monat, zu Hause meist 0', 'per m² and month, usually 0 at home')} value={s.miete} onChange={(v) => set('miete', v)} unit={cur()} />
              <NumField label={tr('Grundgebühr Strom', 'Base electricity fee')} sub={tr('Anteil für den Drucker', 'share for the printer')} value={s.grundgebuehr} onChange={(v) => set('grundgebuehr', v)} unit={jahr} />
              <Row label={tr('Wiederbeschaffungswert', 'Replacement value')} value={eur(r.wbw)} tone="muted" />
              <Row label={tr('Kalk. Abschreibung', 'Depreciation')} value={eur(r.abschreibung)} tone="muted" />
              <Row label={tr('Kalk. Zinsen', 'Interest')} value={eur(r.zinsen)} tone="muted" />
              <Row label={tr('Kalk. Miete', 'Rent')} value={eur(r.miete)} tone="muted" />
              <Row label={tr('Fixe Maschinenkosten', 'Fixed machine costs')} value={tr(`${eur(r.fix)}/Jahr`, `${eur(r.fix)}/year`)} tone="accent" bold />
            </Card>
          </Section>
          <Section
            title={tr('Variable Maschinenkosten', 'Variable machine costs')}
            footer={tr(
              'Stromkosten stehen hier nicht: sie werden je Auftrag aus Druckzeit × Leistung der Materialklasse × Strompreis gerechnet (entspricht Nennleistung × Belastungsfaktor).',
              'Power is not included here: it is calculated per order from print time × power draw of the material class × electricity price (equals rated power × load factor).',
            )}>
            <Card>
              <NumField label={tr('Instandhaltung', 'Maintenance')} value={s.instandhaltung} onChange={(v) => set('instandhaltung', v)} unit={jahr} />
              <NumField label={tr('Werkzeugkosten', 'Tool costs')} sub={tr('Düsen, Druckplatten', 'nozzles, build plates')} value={s.werkzeug} onChange={(v) => set('werkzeug', v)} unit={jahr} />
              <NumField label={tr('Hilfs- und Betriebsstoffe', 'Consumables')} sub={tr('Kleber, Reiniger, Fett', 'glue, cleaner, grease')} value={s.hilfsstoffe} onChange={(v) => set('hilfsstoffe', v)} unit={jahr} />
              <Row label={tr('Variable Maschinenkosten', 'Variable machine costs')} value={tr(`${eur(r.variabel)}/Jahr`, `${eur(r.variabel)}/year`)} tone="accent" bold />
            </Card>
          </Section>
          <Section
            title={tr('Maschinenlaufzeit', 'Machine running time')}
            footer={tr('Laufzeit = Stunden/Tag · Schichten · Tage/Woche · Wochen/Jahr · Auslastung.', 'Running time = hours/day · shifts · days/week · weeks/year · utilisation.')}>
            <Card>
              <NumField label={tr('Stunden je Tag', 'Hours per day')} value={s.stundenTag} onChange={(v) => set('stundenTag', v)} unit="h" />
              <NumField label={tr('Schichten', 'Shifts')} value={s.schichten} onChange={(v) => set('schichten', v)} placeholder="1" />
              <NumField label={tr('Tage je Woche', 'Days per week')} value={s.tageWoche} onChange={(v) => set('tageWoche', v)} />
              <NumField label={tr('Wochen je Jahr', 'Weeks per year')} value={s.wochenJahr} onChange={(v) => set('wochenJahr', v)} />
              <PctField label={tr('Auslastung', 'Utilisation')} value={s.auslastung} onChange={(v) => set('auslastung', v)} />
              <Row label={tr('Maschinenlaufzeit', 'Running time')} value={tr(`${num(r.laufzeit, 0)} h/Jahr`, `${num(r.laufzeit, 0)} h/year`)} />
              <Row label={tr('Gesamte Maschinenkosten', 'Total machine costs')} value={tr(`${eur(r.gesamt)}/Jahr`, `${eur(r.gesamt)}/year`)} />
              <Row label={tr('Maschinenstundensatz', 'Machine hour rate')} value={`${eur(r.satz, 4)}/h`} tone="accent" bold />
            </Card>
          </Section>
        </>
      ) : null}
    </>
  );
}
