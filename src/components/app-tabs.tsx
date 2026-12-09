import { NativeTabs } from 'expo-router/native-tabs';

import { C } from '@/constants/theme';
import { tr } from '@/lib/i18n';

/** iPhone: native Tab-Leiste unten */
export default function AppTabs() {
  return (
    <NativeTabs tintColor={C.accent} backgroundColor={C.bg} labelStyle={{ color: C.text2 }}>
      <NativeTabs.Trigger name="(auftraege)">
        <NativeTabs.Trigger.Label>{tr('Aufträge', 'Orders')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'doc.text', selected: 'doc.text.fill' }} md="receipt_long" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="auswertung">
        <NativeTabs.Trigger.Label>{tr('Auswertung', 'Reports')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.bar.xaxis" md="bar_chart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="stammdaten">
        <NativeTabs.Trigger.Label>{tr('Stammdaten', 'Inventory')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'shippingbox', selected: 'shippingbox.fill' }} md="inventory_2" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="einstellungen">
        <NativeTabs.Trigger.Label>{tr('Einstellungen', 'Settings')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
