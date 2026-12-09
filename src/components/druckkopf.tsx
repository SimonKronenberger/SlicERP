// Druckkopf eines Druckers: eine Düse, Haupt- und Nebendüse oder Werkzeugwechsler (Drucker-Formular und Einführung)
import { SelectField } from '@/components/ui';
import { werkzeuge } from '@/lib/calc';
import { tr } from '@/lib/i18n';
import type { Printer } from '@/lib/types';

type Patch = Partial<Pick<Printer, 'doppelDuese' | 'werkzeuge'>>;

export const druckkopfHinweis = () =>
  tr(
    'Drucker mit Haupt- und Nebendüse (z. B. X2D, H2D) schaffen eine Spule mehr. Werkzeugwechsler (z. B. P3C mit 7, H3C mit 9 Werkzeugen) haben je Werkzeug eine eigene Düse und ein eigenes Filament.',
    'Printers with a main and second nozzle (e.g. X2D, H2D) handle one more spool. Toolchangers (e.g. P3C with 7, H3C with 9 tools) have their own nozzle and filament per tool.',
  );

export function DruckkopfFelder({ p, onChange }: { p: Printer; onChange: (patch: Patch) => void }) {
  const art = werkzeuge(p) ? 'wechsler' : p.doppelDuese ? 'doppel' : 'eine';
  return (
    <>
      <SelectField
        label={tr('Druckkopf', 'Print head')}
        value={art}
        options={[
          { value: 'eine', label: tr('Eine Düse', 'One nozzle') },
          { value: 'doppel', label: tr('Haupt- und Nebendüse', 'Main and second nozzle'), sub: 'X2D, H2D, H2C' },
          { value: 'wechsler', label: tr('Werkzeugwechsler', 'Toolchanger'), sub: 'P3C, H3C' },
        ]}
        onChange={(v) => onChange(v === 'wechsler' ? { doppelDuese: false, werkzeuge: werkzeuge(p) || 7 } : { doppelDuese: v === 'doppel', werkzeuge: 0 })}
      />
      {art === 'wechsler' ? (
        <SelectField
          label={tr('Werkzeuge', 'Tools')}
          value={String(werkzeuge(p))}
          options={Array.from({ length: 11 }, (_, i) => i + 2).map((n) => ({ value: String(n), label: tr(`${n} Werkzeuge`, `${n} tools`) }))}
          onChange={(v) => onChange({ werkzeuge: Number(v) })}
        />
      ) : null}
    </>
  );
}
