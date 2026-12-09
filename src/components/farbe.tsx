// Farbanzeige für Spulen: Farbpunkt, Punktstapel für Materialien und die Farbpalette zum Auswählen
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { palettenVon, STANDARD_FARBEN, type Farbe, type Palette } from '@/lib/filament';
import { tr } from '@/lib/i18n';
import type { Material } from '@/lib/types';

/** Runder Farbpunkt; mehrere Farben als Streifen, ohne Farbe gestrichelt */
export function Swatch({ hex, size = 18 }: { hex?: string[] | null; size?: number }) {
  const base = { width: size, height: size, borderRadius: size / 2 };
  if (!hex?.length) return <View style={[base, styles.leer]} />;
  return (
    <View style={[base, styles.rand, { overflow: 'hidden', flexDirection: 'row' }]}>
      {hex.map((h, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: h }} />
      ))}
    </View>
  );
}

/** Überlappende Farbpunkte, z. B. alle Spulen eines Materials */
export function SwatchStack({ farben, size = 14, max = 6 }: { farben: (string[] | null)[]; size?: number; max?: number }) {
  if (!farben.length) return null;
  const zeig = farben.slice(0, max);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {zeig.map((f, i) => (
        <View key={i} style={{ marginLeft: i ? -size * 0.35 : 0, borderRadius: size, borderWidth: 1.5, borderColor: C.card }}>
          <Swatch hex={f} size={size} />
        </View>
      ))}
      {farben.length > max ? <Text style={{ color: C.text3, fontSize: 11, marginLeft: 4 }}>+{farben.length - max}</Text> : null}
    </View>
  );
}

const gleich = (a?: string[] | null, b?: string[] | null) => !!a && !!b && a.join().toUpperCase() === b.join().toUpperCase();

function Raster({ farben, wert, onPick }: { farben: Farbe[]; wert?: string[] | null; onPick: (f: Farbe) => void }) {
  return (
    <View style={styles.raster}>
      {farben.map((f, i) => {
        const aktiv = gleich(f.hex, wert);
        return (
          <Pressable
            key={`${f.name}-${i}`}
            onPress={() => onPick(f)}
            accessibilityRole="button"
            accessibilityLabel={f.name}
            style={({ pressed }) => [styles.kachel, aktiv && styles.kachelAktiv, pressed && { opacity: 0.6 }]}>
            <Swatch hex={f.hex} size={30} />
            <Text style={[styles.kachelText, aktiv && { color: C.accent }]} numberOfLines={2}>
              {f.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Gruppe({ p, wert, onPick }: { p: Palette; wert?: string[] | null; onPick: (f: Farbe) => void }) {
  return (
    <View style={{ gap: S.sm }}>
      <Text style={styles.titel}>
        {p.titel.toUpperCase()} <Text style={{ color: C.text3, fontWeight: '400' }}>· {p.farben.length}</Text>
      </Text>
      <Raster farben={p.farben} wert={wert} onPick={onPick} />
    </View>
  );
}

/**
 * Farbpalette zum Material: Herstellerfarben der gewählten Sorte zuerst, weitere Linien aufklappbar,
 * dazu Grundfarben und Suche.
 */
export function FarbPalette({ material, wert, onPick }: { material: Pick<Material, 'name' | 'klasse' | 'typ' | 'sorte' | 'hersteller'>; wert?: string[] | null; onPick: (f: Farbe) => void }) {
  const [suche, setSuche] = useState('');
  const [mehr, setMehr] = useState(false);
  const { haupt, weitere } = useMemo(() => palettenVon(material), [material]);
  const grund: Palette = { titel: haupt.length || weitere.length ? tr('Grundfarben', 'Basic colours') : tr('Farben', 'Colours'), farben: STANDARD_FARBEN };

  const q = suche.trim().toLowerCase();
  if (q) {
    const treffer = [...haupt, ...weitere, grund]
      .map((p) => ({ ...p, farben: p.farben.filter((f) => f.name.toLowerCase().includes(q) || p.titel.toLowerCase().includes(q) || f.code === q) }))
      .filter((p) => p.farben.length);
    return (
      <View style={{ gap: S.lg }}>
        <Suche wert={suche} onChange={setSuche} />
        {treffer.length ? treffer.map((p) => <Gruppe key={p.titel} p={p} wert={wert} onPick={onPick} />) : <Text style={styles.hinweis}>{tr('Keine Farbe gefunden', 'No colour found')}</Text>}
      </View>
    );
  }

  return (
    <View style={{ gap: S.lg }}>
      {haupt.length + weitere.length > 0 ? <Suche wert={suche} onChange={setSuche} /> : null}
      {haupt.map((p) => (
        <Gruppe key={p.titel} p={p} wert={wert} onPick={onPick} />
      ))}
      {weitere.length > 0 &&
        (mehr ? (
          weitere.map((p) => <Gruppe key={p.titel} p={p} wert={wert} onPick={onPick} />)
        ) : (
          <Pressable onPress={() => setMehr(true)} style={({ pressed }) => [styles.mehr, pressed && { opacity: 0.6 }]}>
            <Text style={{ color: C.accent, fontSize: 14, fontWeight: '600' }}>
              {tr(`Weitere Linien von ${material.hersteller} (${weitere.length})`, `More ${material.hersteller} lines (${weitere.length})`)}
            </Text>
          </Pressable>
        ))}
      <Gruppe p={grund} wert={wert} onPick={onPick} />
    </View>
  );
}

function Suche({ wert, onChange }: { wert: string; onChange: (v: string) => void }) {
  return (
    <TextInput
      value={wert}
      onChangeText={onChange}
      placeholder={tr('Farbe suchen …', 'Search colour …')}
      placeholderTextColor={C.text3}
      style={styles.suche}
      selectionColor={C.accent}
      autoCorrect={false}
    />
  );
}

const styles = StyleSheet.create({
  leer: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.text3 },
  rand: { borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.35)' },
  raster: { flexDirection: 'row', flexWrap: 'wrap', gap: S.xs },
  kachel: { width: 76, alignItems: 'center', gap: 4, paddingVertical: S.sm, paddingHorizontal: 2, borderRadius: R.md, borderWidth: 1, borderColor: 'transparent' },
  kachelAktiv: { borderColor: C.accent, backgroundColor: C.accentSoft },
  kachelText: { color: C.text2, fontSize: 11, lineHeight: 13, textAlign: 'center' },
  titel: { color: C.text3, fontSize: 12, fontWeight: '600', letterSpacing: 0.8, paddingHorizontal: S.xs },
  hinweis: { color: C.text3, fontSize: 14, textAlign: 'center', paddingVertical: S.lg },
  mehr: { backgroundColor: C.card, borderRadius: R.md, padding: S.md, alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  suche: { backgroundColor: C.card, borderRadius: R.md, paddingHorizontal: S.md, paddingVertical: 10, color: C.text, fontSize: 15, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
});
