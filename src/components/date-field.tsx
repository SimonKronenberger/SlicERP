import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useNavField } from '@/components/form-nav';
import { styles } from '@/components/ui';
import { C } from '@/constants/theme';
import { date, parseDate } from '@/lib/format';
import { tr, usDatum } from '@/lib/i18n';
import { today } from '@/lib/store';

/** Datum als TT.MM.JJJJ, mit Schnellknopf "Heute" */
export function DateField({ label, value, onChange }: { label: string; value: string | null; onChange: (iso: string | null) => void }) {
  const [text, setText] = useState(date(value));
  const nav = useNavField();
  const invalid = text.trim() !== '' && parseDate(text) === null;
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, styles.fieldLabel]}>{label}</Text>
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          if (t.trim() === '') onChange(null);
          else {
            const iso = parseDate(t);
            if (iso) onChange(iso);
          }
        }}
        placeholder={usDatum() ? 'MM/DD/YYYY' : tr('TT.MM.JJJJ', 'DD/MM/YYYY')}
        placeholderTextColor={C.text3}
        keyboardType="numbers-and-punctuation"
        style={[styles.input, invalid && { color: C.red }]}
        selectionColor={C.accent}
        {...nav}
      />
      <Pressable
        hitSlop={8}
        onPress={() => {
          const t = today();
          setText(date(t));
          onChange(t);
        }}>
        <Text style={{ color: C.accent, fontSize: 14, fontWeight: '600', marginLeft: 10 }}>{tr('Heute', 'Today')}</Text>
      </Pressable>
    </View>
  );
}
