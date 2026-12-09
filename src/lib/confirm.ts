import { Alert, Platform } from 'react-native';

import { tr } from './i18n';

/** Sicherheitsabfrage (iOS-Alert, im Browser window.confirm) */
export function confirm(title: string, msg: string, ok: () => void, okText = 'OK') {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${msg}`)) ok();
    return;
  }
  Alert.alert(title, msg, [
    { text: tr('Abbrechen', 'Cancel'), style: 'cancel' },
    { text: okText, style: 'destructive', onPress: ok },
  ]);
}

export function info(title: string, msg: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${msg}`);
  else Alert.alert(title, msg);
}
