// "Weiter" von Feld zu Feld: Return-Taste und eine Leiste über dem Ziffernblock (iOS).
// Die Reihenfolge ergibt sich aus der Position auf dem Bildschirm, so passen auch ein- und ausgeblendete Felder.
import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef } from 'react';
import { InputAccessoryView, Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { C } from '@/constants/theme';
import { tr } from '@/lib/i18n';

interface Nav {
  accessoryId: string;
  register: (id: string, ref: React.RefObject<any>) => () => void;
  focused: (id: string) => void;
  move: (id: string | null, dir: 1 | -1) => void;
}

const Ctx = createContext<Nav | null>(null);

const measure = (ref: React.RefObject<any>) =>
  new Promise<{ y: number; x: number } | null>((resolve) => {
    const el = ref.current as any;
    if (!el?.measureInWindow) return resolve(null);
    el.measureInWindow((x: number, y: number, w: number, h: number) => resolve(w || h ? { x, y } : null));
  });

export function FormNavProvider({ children }: { children: React.ReactNode }) {
  const fields = useRef(new Map<string, React.RefObject<any>>());
  const current = useRef<string | null>(null);
  const accessoryId = useId().replace(/[^a-zA-Z0-9]/g, '') + 'nav';

  const move = useCallback(async (id: string | null, dir: 1 | -1) => {
    const from = id ?? current.current;
    const list = (await Promise.all([...fields.current.entries()].map(async ([k, ref]) => ({ k, ref, pos: await measure(ref) }))))
      .filter((x) => x.pos)
      .sort((a, b) => a.pos!.y - b.pos!.y || a.pos!.x - b.pos!.x);
    const i = list.findIndex((x) => x.k === from);
    const target = list[i + dir];
    if (target) target.ref.current?.focus();
    else Keyboard.dismiss();
  }, []);

  const nav = useMemo<Nav>(
    () => ({
      accessoryId,
      register: (id, ref) => {
        fields.current.set(id, ref);
        return () => {
          fields.current.delete(id);
        };
      },
      focused: (id) => {
        current.current = id;
      },
      move,
    }),
    [accessoryId, move],
  );

  return (
    <Ctx.Provider value={nav}>
      {children}
      {Platform.OS === 'ios' ? (
        <InputAccessoryView nativeID={accessoryId} backgroundColor={C.cardHigh}>
          <View style={styles.bar}>
            <Pressable hitSlop={8} onPress={() => move(null, -1)} style={styles.arrow}>
              <Text style={styles.arrowText}>‹</Text>
            </Pressable>
            <Pressable hitSlop={8} onPress={() => move(null, 1)} style={styles.arrow}>
              <Text style={styles.arrowText}>›</Text>
            </Pressable>
            <View style={{ flex: 1 }} />
            <Pressable hitSlop={8} onPress={() => move(null, 1)}>
              <Text style={styles.next}>{tr('Weiter', 'Next')}</Text>
            </Pressable>
            <Pressable hitSlop={8} onPress={() => Keyboard.dismiss()}>
              <Text style={styles.done}>{tr('Fertig', 'Done')}</Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      ) : null}
    </Ctx.Provider>
  );
}

/** Für Eingabefelder: Ref und Props, die das Weiterspringen verdrahten */
export function useNavField(opts: { multiline?: boolean } = {}) {
  const nav = useContext(Ctx);
  const ref = useRef<any>(null);
  const id = useId();
  useEffect(() => nav?.register(id, ref), [nav, id]);
  const props = {
    ref,
    onFocus: () => nav?.focused(id),
    inputAccessoryViewID: nav?.accessoryId,
    ...(opts.multiline
      ? {}
      : {
          returnKeyType: 'next' as const,
          submitBehavior: 'submit' as const,
          onSubmitEditing: () => nav?.move(id, 1),
        }),
  };
  return props;
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 46, gap: 18, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  arrow: { paddingHorizontal: 6 },
  arrowText: { color: C.accent, fontSize: 28, marginTop: -4 },
  next: { color: C.accent, fontSize: 16, fontWeight: '600' },
  done: { color: C.text, fontSize: 16, fontWeight: '600' },
});
