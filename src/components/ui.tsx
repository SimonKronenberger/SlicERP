import React, { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Swatch } from '@/components/farbe';
import { FormNavProvider, useNavField } from '@/components/form-nav';
import { C, MaxWidth, R, S, statusColor } from '@/constants/theme';
import { numText, parseNum } from '@/lib/format';
import { anzeige, cur, symbolVorne, tr } from '@/lib/i18n';
import type { Status } from '@/lib/types';

/* ---------- Layout ---------- */

export function Screen({ children, ...props }: ScrollViewProps & { children: React.ReactNode }) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      {...props}>
      <FormNavProvider>
        <View style={styles.inner}>{children}</View>
      </FormNavProvider>
    </ScrollView>
  );
}

export function Section({ title, right, footer, children }: { title?: string; right?: React.ReactNode; footer?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      {(title || right) && (
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>{title?.toUpperCase()}</Text>
          {right}
        </View>
      )}
      {children}
      {footer ? <Text style={styles.footer}>{footer}</Text> : null}
    </View>
  );
}

/** Karte mit Trennlinien zwischen den Kindern */
export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.card, style]}>
      {items.map((child, i) => (
        <React.Fragment key={i}>
          {i > 0 && <View style={styles.sep} />}
          {child}
        </React.Fragment>
      ))}
    </View>
  );
}

/* ---------- Zeilen ---------- */

type Tone = 'default' | 'muted' | 'accent' | 'green' | 'red';
const toneColor = (t: Tone) => ({ default: C.text, muted: C.text2, accent: C.accent, green: C.green, red: C.red })[t];

export function Row({
  label,
  value,
  sub,
  onPress,
  tone = 'default',
  bold,
  chevron,
  left,
  extra,
}: {
  label: string;
  left?: React.ReactNode; // vor der Beschriftung, z. B. Farbpunkt
  extra?: React.ReactNode; // vor dem Wert, z. B. Farbpunkte der Spulen
  value?: React.ReactNode;
  sub?: string;
  onPress?: () => void;
  tone?: Tone;
  bold?: boolean;
  chevron?: boolean;
}) {
  const content = (
    <View style={styles.row}>
      {left ? <View style={{ marginRight: S.md }}>{left}</View> : null}
      <View style={{ flex: 1, paddingRight: S.md }}>
        <Text style={[styles.rowLabel, bold && { fontWeight: '600' }]}>{label}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      {extra ? <View style={{ marginRight: S.md }}>{extra}</View> : null}
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text style={[styles.rowValue, { color: toneColor(tone) }, bold && { fontWeight: '700' }]} numberOfLines={2}>
          {value}
        </Text>
      ) : (
        value
      )}
      {chevron ? <Text style={styles.chevron}>›</Text> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => pressed && { backgroundColor: C.cardHigh }}>
      {content}
    </Pressable>
  );
}

/* ---------- Eingaben ---------- */

export function TextField({ label, value, onChange, placeholder, multiline, ...rest }: { label: string; value: string; onChange: (v: string) => void } & Omit<TextInputProps, 'value' | 'onChange'>) {
  const nav = useNavField({ multiline });
  // mehrzeilig: Beschriftung oben, Eingabe über die volle Breite
  return (
    <View style={[styles.row, multiline && { flexDirection: 'column', alignItems: 'stretch', gap: 6 }]}>
      {label ? <Text style={[multiline ? styles.rowSub : styles.rowLabel, !multiline && styles.fieldLabel, multiline && { marginTop: 0, fontSize: 13 }]}>{label}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder ?? '–'}
        placeholderTextColor={C.text3}
        style={[styles.input, multiline && { textAlign: 'left', minHeight: 44, textAlignVertical: 'top', flex: 0 }]}
        multiline={multiline}
        selectionColor={C.accent}
        {...nav}
        {...rest}
      />
    </View>
  );
}

export function NumField({
  label,
  value,
  onChange,
  unit,
  placeholder,
  sub,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  unit?: string;
  placeholder?: string;
  sub?: string;
}) {
  const [text, setText] = useState(numText(value));
  // Wert von außen geändert (z. B. Drucker-Vorlage): Feld nachziehen, eigene Eingaben aber nicht umformatieren
  const [zuletzt, setZuletzt] = useState(value);
  if (value !== zuletzt) {
    setZuletzt(value);
    const eigen = parseNum(text);
    // Manche Felder zeigen 0 als leer an (Einführung): eine getippte „0“ (z. B. für 0,15) dann nicht wieder löschen.
    // Andere speichern leer als 0 (Rest einer Spule): ein beim Tippen geleertes Feld nicht sofort mit „0“ füllen.
    if (eigen !== value && !(value === null && eigen === 0) && !(value === 0 && eigen === null)) setText(numText(value));
  }
  const nav = useNavField();
  // Englisch mit Währung vorne ($, £, €): Zeichen vor die Zahl, Rest (z. B. „/h“) dahinter, wie bei den Beträgen
  const vorne = !!unit && symbolVorne() && unit.startsWith(cur());
  const nachher = vorne ? unit!.slice(cur().length) : unit;
  return (
    <View style={styles.row}>
      <View style={styles.fieldLabel}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      {vorne ? <Text style={[styles.unit, { marginLeft: 0, marginRight: 4 }]}>{cur()}</Text> : null}
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          setZuletzt(parseNum(t));
          onChange(parseNum(t));
        }}
        // leer verlassen, gespeichert ist aber eine Zahl (z. B. 0): die wieder zeigen
        onBlur={() => {
          if (!text.trim() && value !== null) setText(numText(value));
        }}
        keyboardType="decimal-pad"
        placeholder={placeholder ?? '–'}
        placeholderTextColor={C.text3}
        style={[styles.input, { flex: 0, width: 100 }]}
        selectionColor={C.accent}
        selectTextOnFocus
        {...nav}
      />
      {nachher ? <Text style={styles.unit}>{nachher}</Text> : null}
    </View>
  );
}

/** Prozent-Eingabe: speichert Anteil (0,3), zeigt 30 */
export function PctField({ label, value, onChange, placeholder, sub }: { label: string; value: number | null; onChange: (v: number | null) => void; placeholder?: string; sub?: string }) {
  return (
    <NumField
      label={label}
      sub={sub}
      value={value === null ? null : Math.round(value * 100000) / 1000}
      onChange={(v) => onChange(v === null ? null : v / 100)}
      unit="%"
      placeholder={placeholder}
    />
  );
}

export interface Option {
  value: string;
  label: string;
  sub?: string;
  swatch?: string[] | null; // Farbpunkt (Spulen); undefined = keiner
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder,
  allowEmpty,
  swatch,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  placeholder?: string;
  allowEmpty?: string;
  swatch?: string[] | null; // Farbpunkt neben dem gewählten Wert (z. B. Spule im Slot)
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  const punkt = swatch !== undefined && current ? swatch : current?.swatch;
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={({ pressed }) => pressed && { backgroundColor: C.cardHigh }}>
        <View style={styles.row}>
          <Text style={[styles.rowLabel, styles.fieldLabel]}>{label}</Text>
          {current && punkt !== undefined ? (
            <View style={{ marginRight: S.sm }}>
              <Swatch hex={punkt} size={16} />
            </View>
          ) : null}
          <Text style={[styles.input, !current && { color: C.text3 }, current && punkt !== undefined && { flexGrow: 0, flexShrink: 1, flexBasis: 'auto' }]} numberOfLines={1}>
            {current?.label ?? placeholder ?? tr('Wählen', 'Choose')}
          </Text>
          <Text style={styles.chevron}>›</Text>
        </View>
      </Pressable>
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        <Card>
          {allowEmpty ? (
            <Row
              label={allowEmpty}
              tone="muted"
              value={value === '' ? '✓' : ''}
              onPress={() => {
                onChange('');
                setOpen(false);
              }}
            />
          ) : null}
          {options.map((o) => (
            <Row
              key={o.value}
              label={o.label}
              sub={o.sub}
              left={o.swatch !== undefined ? <Swatch hex={o.swatch} size={22} /> : undefined}
              value={o.value === value ? '✓' : ''}
              tone="accent"
              onPress={() => {
                onChange(o.value);
                setOpen(false);
              }}
            />
          ))}
        </Card>
      </Sheet>
    </>
  );
}

export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} transparent={false}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: C.accent, fontSize: 17, fontWeight: '600' }}>{tr('Fertig', 'Done')}</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: insets.bottom + S.xl }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <FormNavProvider>{children}</FormNavProvider>
        </ScrollView>
      </View>
    </Modal>
  );
}

/* ---------- Buttons, Badges, Kacheln ---------- */

export function Button({ title, onPress, kind = 'primary', small, disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'ghost'; small?: boolean; disabled?: boolean }) {
  const bg = { primary: C.accent, secondary: C.cardHigh, danger: C.redSoft, ghost: 'transparent' }[kind];
  const fg = { primary: '#1A1206', secondary: C.text, danger: C.red, ghost: C.accent }[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.button, small && styles.buttonSmall, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }]}>
      <Text style={[styles.buttonText, small && { fontSize: 14 }, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

type HeaderKind = 'primary' | 'tonal' | 'plain';
/** Standard je Beschriftung: Sichern = Hauptaktion, Abbrechen = zurückhaltend, Rest = getönt */
const headerKind = (title: string): HeaderKind =>
  title === 'Sichern' || title === 'Save' ? 'primary' : title === 'Abbrechen' || title === 'Cancel' ? 'plain' : 'tonal';

export function HeaderButton({ title, onPress, kind = headerKind(title) }: { title: string; onPress: () => void; kind?: HeaderKind }) {
  if (Platform.OS !== 'web') {
    // iPhone: Systemkopfzeile, Text-Buttons im iOS-Stil
    return (
      <Pressable onPress={onPress} hitSlop={10} style={{ paddingHorizontal: 6 }}>
        <Text style={{ color: kind === 'plain' ? C.text2 : C.accent, fontSize: 17, fontWeight: kind === 'primary' ? '700' : '500' }}>{title}</Text>
      </Pressable>
    );
  }
  const k = { primary: [C.accent, C.bg, C.accent], tonal: [C.accentSoft, C.accent, 'transparent'], plain: [C.cardHigh, C.text, C.border] }[kind];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed, hovered }: any) => [styles.headerBtn, { backgroundColor: k[0], borderColor: k[2] }, hovered && { opacity: 0.85 }, pressed && { opacity: 0.65, transform: [{ scale: 0.97 }] }]}>
      <Text style={[styles.headerBtnText, { color: k[1] }]}>{title}</Text>
    </Pressable>
  );
}

export function Badge({ status }: { status: Status }) {
  const c = statusColor[status];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{anzeige(status)}</Text>
    </View>
  );
}

export function Pill({ text, color, bg }: { text: string; color: string; bg: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

export function Stat({ label, value, tone = 'default', sub }: { label: string; value: string; tone?: Tone; sub?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color: toneColor(tone) }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
    </View>
  );
}

export function StatGrid({ children }: { children: React.ReactNode }) {
  return <View style={styles.statGrid}>{children}</View>;
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.segItem, active && styles.segActive]}>
            <Text style={[styles.segText, active && { color: C.text }]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chips<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm, paddingVertical: 2 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.chip, active && { backgroundColor: C.accentSoft, borderColor: C.accent }]}>
            <Text style={[styles.chipText, active && { color: C.accent }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Banner({ text, tone = 'warn', onPress, hint }: { text: string; tone?: 'warn' | 'info' | 'ok'; onPress?: () => void; hint?: string }) {
  const c = { warn: [C.yellow, C.yellowSoft], info: [C.blue, C.blueSoft], ok: [C.green, C.greenSoft] }[tone];
  const inner = (
    <>
      <Text style={{ color: c[0], fontSize: 14, lineHeight: 20, flex: 1 }}>{text}</Text>
      {onPress ? <Text style={{ color: c[0], fontSize: 20, fontWeight: '600', opacity: 0.8 }}>›</Text> : null}
    </>
  );
  if (!onPress) return <View style={[styles.banner, styles.bannerRow, { backgroundColor: c[1] }]}>{inner}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityHint={hint} style={({ pressed }) => [styles.banner, styles.bannerRow, { backgroundColor: c[1] }, pressed && { opacity: 0.6 }]}>
      {inner}
    </Pressable>
  );
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: S.xxl * 2, gap: S.sm }}>
      <Text style={{ color: C.text, fontSize: 17, fontWeight: '600' }}>{title}</Text>
      {text ? <Text style={{ color: C.text2, fontSize: 14, textAlign: 'center' }}>{text}</Text> : null}
    </View>
  );
}

export function ButtonRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' }}>{children}</View>;
}

export const styles = StyleSheet.create({
  screen: { padding: S.lg, paddingBottom: 120 },
  inner: { width: '100%', maxWidth: MaxWidth, alignSelf: 'center', gap: S.xl },
  section: { gap: S.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: S.xs },
  sectionTitle: { color: C.text3, fontSize: 12, fontWeight: '600', letterSpacing: 0.8 },
  footer: { color: C.text3, fontSize: 12, lineHeight: 17, paddingHorizontal: S.xs },
  card: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border, overflow: 'hidden' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginLeft: S.lg },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.lg, paddingVertical: 13, minHeight: 48 },
  rowLabel: { color: C.text, fontSize: 16 },
  rowSub: { color: C.text3, fontSize: 12, marginTop: 2, lineHeight: 16 },
  rowValue: { fontSize: 16, fontVariant: ['tabular-nums'], textAlign: 'right', flexShrink: 1 },
  chevron: { color: C.text3, fontSize: 22, marginLeft: S.sm, marginTop: -2 },
  fieldLabel: { flex: 1, paddingRight: S.md },
  input: { flex: 1.2, color: C.text, fontSize: 16, textAlign: 'right', padding: 0, fontVariant: ['tabular-nums'] },
  unit: { color: C.text2, fontSize: 15, marginLeft: 6, minWidth: 18 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: S.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  sheetTitle: { color: C.text, fontSize: 17, fontWeight: '600' },
  button: { flexGrow: 1, borderRadius: R.md, paddingVertical: 14, paddingHorizontal: S.lg, alignItems: 'center' },
  buttonSmall: { paddingVertical: 9, paddingHorizontal: S.md, flexGrow: 0 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  badge: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '600' },
  stat: { flexBasis: '47%', flexGrow: 1, backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border, gap: 4 },
  statLabel: { color: C.text2, fontSize: 13 },
  statValue: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  segment: { flexDirection: 'row', backgroundColor: C.card, borderRadius: R.md, padding: 3, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  segItem: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: R.sm },
  segActive: { backgroundColor: C.cardHigh },
  segText: { color: C.text2, fontSize: 14, fontWeight: '600' },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  chipText: { color: C.text2, fontSize: 14, fontWeight: '500' },
  banner: { borderRadius: R.md, padding: S.md },
  bannerRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  headerBtn: { height: 36, paddingHorizontal: S.lg, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' } as ViewStyle,
  headerBtnText: { fontSize: 14, fontWeight: '600', letterSpacing: 0.2 },
});
