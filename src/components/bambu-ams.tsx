// PC: Verbindung zu einem Bambu-Lab-Drucker im Heimnetz, um abzufragen, was gerade im AMS geladen ist (nur lesend)
import { useEffect, useRef, useState } from 'react';

import { Swatch } from '@/components/farbe';
import { Button, ButtonRow, Card, Row, Section, TextField } from '@/components/ui';
import { slotName } from '@/lib/ams';
import { desktop } from '@/lib/desktop';
import { tr } from '@/lib/i18n';
import type { AmsSlot, Printer } from '@/lib/types';

export { slotName };

export function slotText(s: AmsSlot) {
  if (s.leer) return tr('leer', 'empty');
  const rest = s.restProzent != null ? ` · ${s.restProzent} %` : '';
  return `${s.marke || s.typ}${s.hex ? ` · ${s.hex}` : ''}${rest}`;
}

/** Liste der gemeldeten Plätze */
export function AmsSlots({ slots }: { slots: AmsSlot[] }) {
  return (
    <Card>
      {slots.length ? (
        slots.map((s) => <Row key={`${s.ams}-${s.slot}`} label={slotName(s)} left={<Swatch hex={s.hex ? [s.hex] : null} />} value={s.leer ? tr('leer', 'empty') : s.typ} sub={s.leer ? undefined : slotText(s)} tone={s.leer ? 'muted' : 'default'} />)
      ) : (
        <Row label={tr('Kein AMS gemeldet', 'No AMS reported')} tone="muted" />
      )}
    </Card>
  );
}

export function BambuVerbindungAbschnitt({ printer }: { printer: Printer }) {
  const [ip, setIp] = useState('');
  const [sn, setSn] = useState('');
  const [code, setCode] = useState('');
  const [hatCode, setHatCode] = useState(false);
  const [geaendert, setGeaendert] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [ergebnis, setErgebnis] = useState<{ slots?: AmsSlot[]; fehler?: string } | null>(null);

  useEffect(() => {
    let aus = false;
    desktop?.bambuGet?.(printer.id).then((v) => {
      if (aus) return;
      setIp(v?.ip ?? '');
      setSn(v?.seriennummer ?? '');
      setHatCode(!!v?.hatCode);
      setCode('');
      setGeaendert(false);
      setErgebnis(null);
    });
    return () => {
      aus = true;
    };
  }, [printer.id]);

  // Eingaben speichern sich selbst (kurz nach dem Tippen und beim Verlassen der Seite), unabhängig von „Sichern“
  const stand = useRef({ ip, sn, code, geaendert, id: printer.id });
  useEffect(() => {
    stand.current = { ip, sn, code, geaendert, id: printer.id };
  });
  const speichern = async () => {
    const x = stand.current;
    if (!x.geaendert || !desktop?.bambuSet) return;
    setGeaendert(false);
    const v = await desktop.bambuSet(x.id, x.ip || x.sn ? { ip: x.ip, seriennummer: x.sn, ...(x.code ? { zugangscode: x.code } : {}) } : null);
    setHatCode(!!v?.hatCode);
  };
  useEffect(() => {
    if (!geaendert) return;
    const t = setTimeout(speichern, 1500);
    return () => clearTimeout(t);
  }, [ip, sn, code, geaendert]);
  useEffect(
    () => () => {
      speichern();
    },
    [],
  );

  if (!desktop?.bambuSet || !desktop.ams) return null;

  const abfragen = async () => {
    setLaeuft(true);
    setErgebnis(null);
    try {
      if (geaendert) await speichern();
      const r = await desktop!.ams!(printer.id);
      setErgebnis(r.ok ? { slots: r.slots } : { fehler: r.fehler });
    } finally {
      setLaeuft(false);
    }
  };

  const aendern = (f: (v: string) => void) => (v: string) => {
    f(v);
    setGeaendert(true);
  };

  return (
    <Section
      title={tr('Bambu-Drucker im Netz (AMS)', 'Bambu printer on the network (AMS)')}
      footer={tr(
        'Optional, nur Bambu Lab, speichert sich selbst: SlicERP fragt den Drucker im Heimnetz, welche Spulen gerade im AMS stecken, und gleicht sie mit dem Auftrag ab. Es wird nur gelesen, nichts gesteuert. IP-Adresse und Zugangscode findest du am Drucker unter Einstellungen → Netzwerk/WLAN (bzw. „LAN-Modus“), die Seriennummer unter Einstellungen → Gerät oder in Bambu Studio/Handy-App. Der Zugangscode liegt verschlüsselt nur auf diesem PC. Ändert der Drucker seinen Zugangscode, hier neu eintragen.',
        'Optional, Bambu Lab only, saves itself: SlicERP asks the printer on your home network which spools are loaded in the AMS and compares them with the order. It only reads, it controls nothing. You find the IP address and access code on the printer under Settings → Network/WLAN (or “LAN mode”), the serial number under Settings → Device or in Bambu Studio/the phone app. The access code is stored encrypted on this PC only. If the printer changes its access code, enter it here again.',
      )}>
      <Card>
        <TextField label={tr('IP-Adresse', 'IP address')} value={ip} onChange={aendern(setIp)} placeholder="192.168.1.50" autoCapitalize="none" autoCorrect={false} />
        <TextField label={tr('Seriennummer', 'Serial number')} value={sn} onChange={aendern((v) => setSn(v.toUpperCase()))} placeholder="01P00A123456789" autoCapitalize="characters" autoCorrect={false} />
        <TextField
          label={tr('Zugangscode', 'Access code')}
          value={code}
          onChange={aendern(setCode)}
          placeholder={hatCode ? tr('gespeichert, zum Ändern neu eingeben', 'saved, type to change') : tr('8 Zeichen vom Drucker', '8 characters from the printer')}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
      </Card>
      <ButtonRow>
        <Button title={laeuft ? tr('Frage Drucker …', 'Asking printer …') : tr('AMS abfragen', 'Query AMS')} kind="secondary" onPress={abfragen} disabled={laeuft || !ip || !sn || (!hatCode && !code)} />
      </ButtonRow>
      {ergebnis?.fehler ? (
        <Card>
          <Row label={tr('Keine Verbindung', 'No connection')} sub={ergebnis.fehler} tone="red" />
        </Card>
      ) : null}
      {ergebnis?.slots ? <AmsSlots slots={ergebnis.slots} /> : null}
    </Section>
  );
}
