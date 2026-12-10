// Einführung: führt beim ersten Start durch alle Einstellungen, legt Drucker, Düsen, Filament und Extras an
// und erklärt danach den Ablauf im Programm. Weitergabe-Fassung: startet automatisch, bis sie abgeschlossen ist.
// Jede Eingabe wird sofort gespeichert, die Einführung lässt sich jederzeit unter Einstellungen erneut öffnen.
// Alle Texte zweisprachig über tr(deutsch, englisch).
import { router } from 'expo-router';
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Image, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BambuBegleiter } from '@/components/bambu-begleiter';
import { DruckkopfFelder, druckkopfHinweis } from '@/components/druckkopf';
import { FormNavProvider } from '@/components/form-nav';
import { MwstFelder, mwstHinweis } from '@/components/mwst-abschnitt';
import { SlicerOrdner } from '@/components/slicer-ordner';
import { EINFUEHRUNG_SCHRITT, Speicherort } from '@/components/speicherort';
import { richtwertSub, stromFooter, stromKurz, StromQuelle } from '@/components/strom-richtwerte';
import { Banner, Button, Card, NumField, PctField, Row, Section, SelectField, TextField } from '@/components/ui';
import { C, MaxWidth, S } from '@/constants/theme';
import { euroJeKg, maschinensatz, slots } from '@/lib/calc';
import { desktop } from '@/lib/desktop';
import { DRUCKER_VORLAGEN, mitVorlage, vorlageVon } from '@/lib/drucker-vorlagen';
import { useEinfuehrung, WEITERGABE } from '@/lib/edition';
import { eur, num } from '@/lib/format';
import { anzeige, cur, SPRACHEN, tr, waehrungOptionen, type Sprache } from '@/lib/i18n';
import { uid, useStore } from '@/lib/store';
import { ABBUCHEN_BEI, DUESEN, KLASSEN, PLATTEN_TYPEN, SLICER, SLICER_NAME, type AbbuchenBei, type Klasse, type Printer, type Settings, type Slicer } from '@/lib/types';
import { teilName } from '@/lib/wear';

/* ---------- Ein- und Ausblenden ---------- */

// Einmal geladen bleibt geladen: liest das Programm die Datei später neu ein (OneDrive-Sync),
// darf die Einführung nicht kurz verschwinden und wieder bei Schritt 1 anfangen
let einmalGeladen = false;
const useGeladen = () =>
  useSyncExternalStore(
    (cb) => useStore.persist.onFinishHydration(cb),
    () => (einmalGeladen ||= useStore.persist.hasHydrated()),
    () => false,
  );

/** Beim Verlassen eines Schritts (Weiter, Zurück, Später) noch einmal ausführen, z. B. ein ausgefülltes, nicht gesichertes Formular speichern */
function useBeimVerlassen(fn: () => void) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => () => ref.current(), []);
}

/** Nach dem Neustart wegen eines neuen Speicherorts an derselben Stelle weitermachen */
const fortsetzenBei = () => {
  try {
    const k = localStorage.getItem(EINFUEHRUNG_SCHRITT);
    localStorage.removeItem(EINFUEHRUNG_SCHRITT);
    return k;
  } catch {
    return null;
  }
};

export function Einfuehrung() {
  const offen = useEinfuehrung((s) => s.offen);
  const setOffen = useEinfuehrung((s) => s.setOffen);
  const eingerichtet = useStore((s) => s.settings.eingerichtet);
  const geladen = useGeladen();
  const [spaeter, setSpaeter] = useState(false);
  const [weiter] = useState(fortsetzenBei);
  const auto = geladen && !spaeter && (!!weiter || (WEITERGABE && !eingerichtet));
  if (!offen && !auto) return null;
  const schliessen = () => {
    setOffen(false);
    setSpaeter(true);
  };
  return <Assistent erstmals={!eingerichtet} onClose={schliessen} start={weiter} />;
}

/* ---------- Bausteine ---------- */

function P({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[st.p, style]}>{children}</Text>;
}
function B({ children }: { children: React.ReactNode }) {
  return <Text style={{ color: C.text, fontWeight: '700' }}>{children}</Text>;
}
/** Begriff mit Erklärung, als Liste */
function Punkte({ items }: { items: [string, string][] }) {
  return (
    <Card>
      {items.map(([k, v]) => (
        <View key={k} style={st.punkt}>
          <Text style={st.punktTitel}>{k}</Text>
          <Text style={st.punktText}>{v}</Text>
        </View>
      ))}
    </Card>
  );
}
/** Ein Eingabefeld mit eigener Erklärung darunter */
function Feld({ children, info }: { children: React.ReactNode; info: string }) {
  return (
    <Section footer={info}>
      <Card>{children}</Card>
    </Section>
  );
}
const leer = (v: number) => (v ? v : null);
/** Beispielzahl in der eingestellten Sprache, z. B. 0,30 bzw. 0.30 */
const bsp = (zahl: number, stellen = 2) => tr(`z. B. ${num(zahl, stellen)}`, `e.g. ${num(zahl, stellen)}`);

/* ---------- Schritte ---------- */

interface Schritt {
  key: string;
  titel: () => string;
  nurPc?: boolean;
  Inhalt: () => React.ReactNode;
}

const SCHRITTE: Schritt[] = [
  { key: 'willkommen', titel: () => tr('Willkommen bei SlicERP', 'Welcome to SlicERP'), Inhalt: Willkommen },
  { key: 'speicherort', titel: () => tr('Wo deine Daten liegen', 'Where your data lives'), nurPc: true, Inhalt: SpeicherortSchritt },
  { key: 'aufbau', titel: () => tr('So ist das Programm aufgebaut', 'How the program is organised'), Inhalt: Aufbau },
  { key: 'absender', titel: () => tr('Du auf Angeboten und Rechnungen', 'You on quotes and invoices'), Inhalt: Absender },
  { key: 'zahlung', titel: () => tr('Fristen und Zahlung', 'Deadlines and payment'), Inhalt: Zahlung },
  { key: 'kosten', titel: () => tr('Was eine Stunde kostet', 'What an hour costs'), Inhalt: Kosten },
  { key: 'preis', titel: () => tr('Wie der Preis entsteht', 'How the price is made'), Inhalt: Preis },
  { key: 'ausschuss', titel: () => tr('Puffer für Fehldrucke', 'Buffer for failed prints'), Inhalt: Ausschuss },
  { key: 'bestand', titel: () => tr('Lager und Warnungen', 'Stock and warnings'), Inhalt: Bestand },
  { key: 'drucker', titel: () => tr('Dein Drucker', 'Your printer'), Inhalt: Drucker },
  { key: 'teile', titel: () => tr('Düsen und Druckplatten', 'Nozzles and build plates'), Inhalt: Teile },
  { key: 'material', titel: () => tr('Dein Filament', 'Your filament'), Inhalt: Filament },
  { key: 'extras', titel: () => tr('Zukaufteile (Extras)', 'Bought-in parts (extras)'), Inhalt: Extras },
  { key: 'slicer', titel: () => tr('Bambu Studio und OrcaSlicer', 'Bambu Studio and OrcaSlicer'), nurPc: true, Inhalt: SlicerSchritt },
  { key: 'auftrag', titel: () => tr('Einen Auftrag anlegen', 'Creating an order'), Inhalt: AuftragAnlegen },
  { key: 'ablauf', titel: () => tr('Vom Angebot bis zur Rechnung', 'From quote to invoice'), Inhalt: Ablauf },
  { key: 'pflege', titel: () => tr('Auswertung, Kunden und Pflege', 'Reports, customers and upkeep'), Inhalt: Pflege },
  { key: 'fertig', titel: () => tr('Fertig eingerichtet', 'All set up'), Inhalt: () => null },
];

function Assistent({ erstmals, onClose, start }: { erstmals: boolean; onClose: () => void; start?: string | null }) {
  const insets = useSafeAreaInsets();
  const schritte = SCHRITTE.filter((s) => !s.nurPc || desktop);
  const [i, setI] = useState(() => Math.max(0, schritte.findIndex((x) => x.key === start)));
  const s = schritte[i];
  const letzter = i === schritte.length - 1;
  const [scrollKey, setScrollKey] = useState(0);
  const gehe = (n: number) => {
    setI(Math.max(0, Math.min(schritte.length - 1, n)));
    setScrollKey((k) => k + 1);
  };
  const abschliessen = (neuerAuftrag: boolean) => {
    useStore.getState().setSettings({ eingerichtet: true });
    onClose();
    if (neuerAuftrag) router.push({ pathname: '/bearbeiten', params: { id: 'neu' } });
  };

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[st.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        {/* Kopf: Fortschritt */}
        <View style={st.kopf}>
          <View style={st.kopfInnen}>
            <View style={{ flex: 1 }}>
              <Text style={st.schrittNr}>{tr(`Einführung · Schritt ${i + 1} von ${schritte.length}`, `Introduction · step ${i + 1} of ${schritte.length}`)}</Text>
              <Text style={st.titel} numberOfLines={2}>
                {s.titel()}
              </Text>
            </View>
            <Button title={erstmals && i < schritte.length - 1 ? tr('Später', 'Later') : tr('Schließen', 'Close')} kind="ghost" small onPress={onClose} />
          </View>
          <View style={st.balken}>
            <View style={[st.balkenFill, { width: `${((i + 1) / schritte.length) * 100}%` }]} />
          </View>
        </View>

        {/* Inhalt */}
        <ScrollView key={scrollKey} style={{ flex: 1 }} contentContainerStyle={st.scroll} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <FormNavProvider>
            <View style={st.inhalt}>{s.key === 'fertig' ? <Fertig onFertig={abschliessen} /> : <s.Inhalt />}</View>
          </FormNavProvider>
        </ScrollView>

        {/* Fuß: Navigation */}
        <View style={st.fuss}>
          <View style={st.fussInnen}>
            {i > 0 ? <Button title={tr('Zurück', 'Back')} kind="secondary" onPress={() => gehe(i - 1)} /> : <View />}
            {!letzter ? <Button title={i === 0 ? tr('Los geht’s', 'Let’s go') : tr('Weiter', 'Next')} onPress={() => gehe(i + 1)} /> : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* ---------- 1. Willkommen ---------- */

/* ---------- Speicherort (nur PC) ---------- */

function SpeicherortSchritt() {
  return (
    <>
      <P>
        {tr(
          'SlicERP speichert alles in einer Datei: Aufträge, Kunden, Filament, Drucker und Einstellungen. Daneben liegen die PDFs, die Sicherungen und dein Briefpapier. Den Ort bestimmst du selbst.',
          'SlicERP stores everything in one file: orders, customers, filament, printers and settings. Next to it are the PDFs, the backups and your letterhead. You decide where.',
        )}
      </P>
      <Punkte
        items={[
          [
            tr('Nur dieser PC', 'This PC only'),
            tr('Lass den Standardort, wenn du nur an diesem Rechner arbeitest.', 'Keep the default location if you only work on this computer.'),
          ],
          [
            tr('Mehrere PCs über die Cloud', 'Several PCs via the cloud'),
            tr(
              'Wähle einen Ordner in OneDrive, Dropbox, Google Drive oder Nextcloud (oder ein Netzlaufwerk). Auf dem zweiten PC SlicERP installieren und dort denselben Ordner wählen: SlicERP erkennt die vorhandenen Daten und nutzt sie.',
              'Pick a folder in OneDrive, Dropbox, Google Drive or Nextcloud (or a network drive). On the second PC install SlicERP and pick the same folder there: SlicERP finds the existing data and uses it.',
            ),
          ],
          [
            tr('Später ändern', 'Change later'),
            tr('Jederzeit unter Einstellungen → Speicherort, deine Daten werden dabei mitgenommen.', 'Any time under Settings → Storage location, your data moves along.'),
          ],
        ]}
      />
      <Speicherort einfuehrung />
    </>
  );
}

function Willkommen() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  return (
    <>
      <Image source={require('../../assets/images/icon.png')} style={{ width: 140, height: 140, alignSelf: 'center' }} accessibilityLabel="SlicERP Logo" />
      <Feld
        info={tr(
          'Sprache des Programms und der PDFs. Die Währung ist nur das Zeichen bei allen Beträgen, es wird nichts umgerechnet. Beides lässt sich später unter Einstellungen ändern.',
          'Language of the program and the PDFs. The currency is only the symbol shown with all amounts, nothing is converted. Both can be changed later under Settings.',
        )}>
        <SelectField label={tr('Sprache', 'Language')} value={s.sprache ?? 'de'} options={SPRACHEN.map((x) => ({ value: x.value, label: x.label }))} onChange={(v) => set({ sprache: v as Sprache })} />
        <SelectField label={tr('Währung', 'Currency')} value={s.waehrung ?? 'EUR'} options={waehrungOptionen()} onChange={(v) => set({ waehrung: v })} />
      </Feld>
      <P>
        {tr(
          'SlicERP rechnet für jeden 3D-Druck-Auftrag aus, was er dich kostet und was du verlangen solltest. Es schreibt Angebote, Auftragsbestätigungen und Rechnungen als PDF, führt dein Filament- und Teilelager, zählt die Stunden von Düsen und Druckplatten, merkt sich deine Kunden und zeigt dir, was am Ende übrig bleibt.',
          'SlicERP works out for every 3D printing order what it costs you and what you should charge. It writes quotes, order confirmations and invoices as PDF, keeps track of your filament and parts stock, counts the hours on nozzles and build plates, remembers your customers and shows you what is left at the end.',
        )}
      </P>
      <P>
        {tr('Diese Einführung dauert etwa ', 'This introduction takes about ')}
        <B>{tr('10 bis 15 Minuten', '10 to 15 minutes')}</B>
        {tr(
          '. Sie geht jede Einstellung mit dir durch und erklärt, wofür sie gut ist. Am Ende ist das Programm einsatzbereit.',
          '. It goes through every setting with you and explains what it is for. At the end the program is ready to use.',
        )}
      </P>
      <Punkte
        items={[
          [
            tr('Alles wird sofort gespeichert', 'Everything is saved immediately'),
            tr(
              'Was du hier einträgst, gilt direkt. Du kannst jederzeit „Zurück“ gehen oder die Einführung mit „Später“ unterbrechen und beim nächsten Start weitermachen.',
              'What you enter here applies right away. You can go “Back” at any time or pause the introduction with “Later” and continue at the next start.',
            ),
          ],
          [
            tr('Nichts ist endgültig', 'Nothing is final'),
            tr(
              'Alle Werte findest du später unter Einstellungen und Stammdaten wieder. Die Einführung selbst startest du jederzeit neu unter Einstellungen → Einführung starten.',
              'You will find all values later under Settings and Inventory. You can restart the introduction at any time under Settings → Start introduction.',
            ),
          ],
          [
            tr('Leere Felder sind erlaubt', 'Empty fields are fine'),
            tr(
              'Was du noch nicht weißt, lässt du leer. Die grauen Beispielwerte in den Feldern sind nur Vorschläge und werden nicht übernommen.',
              'Leave empty what you do not know yet. The grey example values in the fields are only suggestions and are not used.',
            ),
          ],
          [
            tr('Wo deine Daten liegen', 'Where your data lives'),
            desktop
              ? tr(
                  'Auf diesem PC im Ordner Dokumente\\SlicERP. Das Programm legt jeden Tag automatisch eine Sicherung an (die letzten 30 bleiben). Der Pfad steht auch unten links in der Seitenleiste.',
                  'On this PC in the folder Documents\\SlicERP. The program automatically makes a backup every day (the last 30 are kept). The path is also shown at the bottom left of the sidebar.',
                )
              : tr(
                  'Nur auf diesem Gerät. Unter Einstellungen → Sicherung exportieren kannst du eine Sicherungsdatei speichern.',
                  'Only on this device. Under Settings → Export backup you can save a backup file.',
                ),
          ],
        ]}
      />
    </>
  );
}

/* ---------- 2. Aufbau ---------- */

function Aufbau() {
  const abbuchenBei = useStore((s) => s.settings.abbuchenBei);
  return (
    <>
      <P>
        {Platform.OS === 'web'
          ? tr('Links in der Seitenleiste findest du vier Bereiche:', 'In the sidebar on the left you find four areas:')
          : tr('Unten in der Leiste findest du vier Bereiche:', 'In the bar at the bottom you find four areas:')}
      </P>
      <Punkte
        items={[
          [
            tr('Aufträge', 'Orders'),
            tr(
              'Alle Angebote und Aufträge mit Suche und Filtern. Oben siehst du Warnungen, wenn Filament oder Teile knapp werden. Hier legst du neue Aufträge an.',
              'All quotes and orders with search and filters. At the top you see warnings when filament or parts are running low. This is where you create new orders.',
            ),
          ],
          [
            tr('Auswertung', 'Reports'),
            tr(
              'Umsatz, Kosten, was in der Kasse bleibt, dein echter Stundenlohn, Fehldrucke, Verschleiß und ob sich dein Drucker schon bezahlt gemacht hat.',
              'Revenue, costs, what is left in the till, your real hourly rate, failed prints, wear and whether your printer has already paid for itself.',
            ),
          ],
          [
            tr('Stammdaten', 'Inventory'),
            tr(
              'Deine Grundlagen: Filament mit Spulen, Extras (Zukaufteile), Drucker mit Düsen und Druckplatten, Kunden.',
              'Your basics: filament with spools, extras (bought-in parts), printers with nozzles and build plates, customers.',
            ),
          ],
          [
            tr('Einstellungen', 'Settings'),
            tr(
              'Sprache, Preise, Löhne, Aufschläge, Texte für die PDFs, Lagerregeln, Jahresabschluss und Sicherung.',
              'Language, prices, wages, markups, texts for the PDFs, stock rules, year-end closing and backup.',
            ),
          ],
        ]}
      />
      <Section title={tr('Der Weg eines Auftrags', 'The life of an order')}>
        <Punkte
          items={[
            [anzeige('Angebot'), tr('Nur gerechnet. Nichts wird reserviert oder abgebucht. Du kannst ein Angebot als PDF erstellen.', 'Just calculated. Nothing is reserved or booked out. You can create a quote as PDF.')],
            [
              anzeige('Auftrag'),
              tr(
                `Der Kunde hat zugesagt. Filament und Extras werden für ihn reserviert, zählen also bei „frei“ schon mit.${abbuchenBei === 'Auftrag' ? ' Mit deiner Einstellung wird ab hier auch abgebucht.' : ''}`,
                `The customer has accepted. Filament and extras are reserved for them, so they already count against “free”.${abbuchenBei === 'Auftrag' ? ' With your setting, stock is also booked out from here.' : ''}`,
              ),
            ],
            [
              anzeige('Bezahlt'),
              tr(
                'Das Geld ist da. Filament und Extras werden vom Lager abgebucht, Düse und Druckplatte bekommen die Druckstunden, und alle Zahlen werden festgeschrieben, damit spätere Preisänderungen alte Aufträge nicht verändern.',
                'The money has arrived. Filament and extras are booked out of stock, nozzle and build plate get the print hours, and all figures are locked so later price changes do not alter old orders.',
              ),
            ],
            [anzeige('Abgelehnt'), tr('Zählt nirgends mit. Reserviertes wird wieder frei.', 'Does not count anywhere. Reserved stock becomes free again.')],
            [
              anzeige('Eigenbedarf'),
              tr('Für dich selbst gedruckt: wird abgebucht und zählt bei den Stunden, aber nicht beim Umsatz.', 'Printed for yourself: booked out and counted in the hours, but not in revenue.'),
            ],
          ]}
        />
      </Section>
      <Banner
        tone="info"
        text={tr(
          'Gelbe Warnungen kannst du überall antippen. Sie bringen dich direkt zu der Stelle, an der du etwas tun musst, zum Beispiel zur Filamentsorte, die nachgekauft werden sollte.',
          'You can tap yellow warnings anywhere. They take you straight to where you need to act, for example to the filament that should be restocked.',
        )}
      />
    </>
  );
}

/* ---------- 3. Absender ---------- */

function Absender() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  return (
    <>
      <P>{tr('Diese Angaben erscheinen oben auf jedem Angebot, jeder Auftragsbestätigung und jeder Rechnung.', 'These details appear at the top of every quote, order confirmation and invoice.')}</P>
      <Feld info={tr('Dein Name oder der Name deiner Firma. Steht groß oben links auf jedem PDF, darunter dein Kontakt.', 'Your name or your business name. Shown large at the top left of every PDF, with your contact details below.')}>
        <TextField label={tr('Absender', 'Sender')} value={s.absender} onChange={(v) => set({ absender: v })} placeholder={tr('z. B. Max Mustermann 3D-Druck', 'e.g. Jane Doe 3D Printing')} />
      </Feld>
      <Feld
        info={tr(
          'Anschrift, Telefon, E-Mail, mehrere Zeilen möglich. Steht klein unter dem Absender. Auf Rechnungen solltest du mindestens deine Anschrift angeben.',
          'Address, phone, email, several lines possible. Shown small below the sender. Invoices should at least include your address.',
        )}>
        <TextField
          label={tr('Kontakt', 'Contact')}
          value={s.kontakt}
          onChange={(v) => set({ kontakt: v })}
          placeholder={tr('Musterstraße 1\n12345 Musterstadt\nmax@beispiel.de', '1 Example Street\nExampletown AB1 2CD\njane@example.com')}
          multiline
        />
      </Feld>
      <Feld
        info={tr(
          'Freier Text, der unten auf allen Dokumenten steht. Zum Beispiel ein Hinweis zu typischen Druckmerkmalen oder ein Dank. Kann leer bleiben.',
          'Free text shown at the bottom of all documents. For example a note on typical print characteristics or a thank-you. Can stay empty.',
        )}>
        <TextField
          label={tr('Hinweistext', 'Footer note')}
          value={s.hinweis}
          onChange={(v) => set({ hinweis: v })}
          placeholder={tr('z. B. Leichte Schichtlinien sind verfahrensbedingt.', 'e.g. Slight layer lines are part of the process.')}
          multiline
        />
      </Feld>
    </>
  );
}

/* ---------- 4. Zahlung ---------- */

function Zahlung() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  const tage = tr('Tage', 'days');
  return (
    <>
      <P>{tr('Fristen und Zahlungsangaben für deine Dokumente.', 'Deadlines and payment details for your documents.')}</P>
      <Feld
        info={tr(
          'So viele Tage nach dem Angebotsdatum gilt dein Angebot. Das Programm schreibt „Gültig bis …“ ins Angebot. Leer oder 0 = keine Angabe.',
          'Your quote is valid for this many days after its date. The program writes “Valid until …” on the quote. Empty or 0 = not shown.',
        )}>
        <NumField label={tr('Angebot gültig', 'Quote valid for')} value={leer(s.gueltigTage)} onChange={(v) => set({ gueltigTage: v ?? 0 })} unit={tage} placeholder={bsp(14, 0)} />
      </Feld>
      <Feld
        info={tr(
          'So viele Tage hat dein Kunde zum Bezahlen. Auf der Rechnung steht dann „Zahlbar bis …“. Leer oder 0 = keine Frist.',
          'Your customer has this many days to pay. The invoice then says “Payable by …”. Empty or 0 = no deadline.',
        )}>
        <NumField label={tr('Zahlungsziel', 'Payment term')} value={leer(s.zahlungszielTage)} onChange={(v) => set({ zahlungszielTage: v ?? 0 })} unit={tage} placeholder={bsp(14, 0)} />
      </Feld>
      <Feld
        info={tr(
          'Wie der Kunde bezahlen soll, z. B. PayPal-Adresse oder Bankverbindung. Erscheint nur auf Rechnungen.',
          'How the customer should pay, e.g. PayPal address or bank details. Only shown on invoices.',
        )}>
        <TextField
          label={tr('Zahlungsinfo', 'Payment details')}
          value={s.zahlungsInfo}
          onChange={(v) => set({ zahlungsInfo: v })}
          placeholder={tr('z. B. PayPal: max@beispiel.de', 'e.g. PayPal: jane@example.com')}
          multiline
        />
      </Feld>
      <Feld
        info={tr(
          'Ein steuerlicher Hinweis für Rechnungen, zum Beispiel für Kleinunternehmer. Trag hier nur etwas ein, wenn es für dich wirklich gilt. Im Zweifel bei der Steuerberatung nachfragen.',
          'A tax note for invoices, for example a small business VAT exemption. Only enter something if it really applies to you. If in doubt, ask a tax adviser.',
        )}>
        <TextField label={tr('Steuerhinweis', 'Tax note')} value={s.rechnungHinweis} onChange={(v) => set({ rechnungHinweis: v })} placeholder={tr('nur wenn zutreffend', 'only if applicable')} multiline />
      </Feld>
      <Feld info={mwstHinweis()}>
        <MwstFelder />
      </Feld>
    </>
  );
}

/* ---------- 5. Kosten ---------- */

function Kosten() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  return (
    <>
      <P>
        {tr(
          'Aus diesen Werten rechnet das Programm die Kosten jedes Auftrags. Material und Maschine kommen später beim Filament und beim Drucker dazu.',
          'The program calculates the cost of every order from these values. Material and machine are added later with the filament and the printer.',
        )}
      </P>
      <Feld
        info={tr(
          'Was du je Kilowattstunde zahlst (steht auf deiner Stromrechnung). Strom eines Auftrags = Druckzeit × Leistung des Druckers × Strompreis.',
          'What you pay per kilowatt hour (see your electricity bill). Power cost of an order = print time × printer power draw × electricity price.',
        )}>
        <NumField label={tr('Strompreis', 'Electricity price')} value={leer(s.strompreis)} onChange={(v) => set({ strompreis: v ?? 0 })} unit={`${cur()}/kWh`} placeholder={bsp(0.3)} />
      </Feld>
      <Feld
        info={tr(
          'Was dir eine Stunde Handarbeit wert ist: Drucker vorbereiten, Teile abnehmen, Stützen entfernen, entgraten, verpacken. Gilt für Rüstzeit und Nacharbeit.',
          'What an hour of manual work is worth to you: preparing the printer, removing parts and supports, deburring, packing. Applies to setup and post-processing.',
        )}>
        <NumField label={tr('Stundenlohn Rüsten / Nacharbeit', 'Hourly wage setup / post-processing')} value={leer(s.lohnRuesten)} onChange={(v) => set({ lohnRuesten: v ?? 0 })} unit={`${cur()}/h`} placeholder={bsp(30, 0)} />
      </Feld>
      <Feld
        info={tr(
          'Wie lange du je Druckplatte zum Vorbereiten und Abräumen brauchst (Platte reinigen, Druck starten, Teile abnehmen). Wird je Auftrag mit der Anzahl Druckplatten multipliziert.',
          'How long you need per build plate to prepare and clear it (clean the plate, start the print, remove parts). Multiplied by the number of plates per order.',
        )}>
        <NumField label={tr('Rüstzeit je Druckplatte', 'Setup time per plate')} value={leer(s.ruestMin)} onChange={(v) => set({ ruestMin: v ?? 0 })} unit="min" placeholder={bsp(5, 0)} />
      </Feld>
      <Feld
        info={tr(
          'Stundensatz, wenn du für einen Kunden etwas konstruierst oder ein Modell anpasst. Die Stunden trägst du je Auftrag ein.',
          'Hourly rate when you design something for a customer or adapt a model. You enter the hours per order.',
        )}>
        <NumField label={tr('Stundensatz Konstruktion', 'Hourly rate design')} value={leer(s.lohnCAD)} onChange={(v) => set({ lohnCAD: v ?? 0 })} unit={`${cur()}/h`} placeholder={bsp(30, 0)} />
      </Feld>
    </>
  );
}

/* ---------- 6. Preis ---------- */

const aufrunden = (v: number, schritt: number) => (schritt > 0 ? Math.ceil(Math.round((v / schritt) * 1e6) / 1e6) * schritt : Math.round(v * 100) / 100);

function Preis() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  const roh = 10 * (1 + s.aufschlag);
  const vorschlag = Math.max(s.mindestpreis, aufrunden(roh, s.rundung));
  return (
    <>
      <P>
        {tr('Der ', 'The ')}
        <B>{tr('Preisvorschlag', 'suggested price')}</B>
        {tr(
          ' entsteht so: Selbstkosten (Material, Strom, Maschine, Ausschuss, Arbeit) plus Aufschlag, Extras mit eigenem Aufschlag dazu, dann aufgerundet und mindestens der Mindestpreis. Den Preis kannst du je Auftrag trotzdem frei vereinbaren.',
          ' is made like this: cost (material, power, machine, waste, labour) plus markup, extras added with their own markup, then rounded up and at least the minimum price. You can still agree any price per order.',
        )}
      </P>
      <Feld
        info={tr(
          `Dein Gewinnaufschlag auf die Selbstkosten. 30 % heißt: Kostet dich ein Auftrag ${eur(10)}, schlägt das Programm ${eur(13)} vor. Je Auftrag änderbar.`,
          `Your profit markup on cost. 30 % means: if an order costs you ${eur(10)}, the program suggests ${eur(13)}. Can be changed per order.`,
        )}>
        <PctField label={tr('Standard-Aufschlag', 'Standard markup')} value={s.aufschlag || null} onChange={(v) => set({ aufschlag: v ?? 0 })} placeholder={bsp(30, 0)} />
      </Feld>
      <Feld
        info={tr(
          'Aufschlag auf Zukaufteile wie Magnete oder Gewindeeinsätze. Er gilt je Stück anstelle des Standard-Aufschlags, weil kleine Teile oft Aufwand beim Einkauf und Einbau machen.',
          'Markup on bought-in parts such as magnets or threaded inserts. It applies per piece instead of the standard markup, because small parts often take effort to buy and fit.',
        )}>
        <PctField label={tr('Aufschlag auf Extras', 'Markup on extras')} value={s.aufschlagExtras || null} onChange={(v) => set({ aufschlagExtras: v ?? 0 })} placeholder={bsp(50, 0)} />
      </Feld>
      <Feld
        info={tr(
          'Darunter geht kein Auftrag raus, egal wie klein das Teil ist (ohne Versand). Deckt den Aufwand für Anfrage, Angebot und Übergabe.',
          'No order goes out below this, however small the part (without shipping). Covers the effort for enquiry, quote and handover.',
        )}>
        <NumField label={tr('Mindestpreis je Auftrag', 'Minimum price per order')} value={leer(s.mindestpreis)} onChange={(v) => set({ mindestpreis: v ?? 0 })} unit={cur()} placeholder={bsp(5, 0)} />
      </Feld>
      <Feld
        info={tr(
          `Der Vorschlag wird auf glatte Beträge aufgerundet, z. B. bei ${eur(0.5)} auf ${eur(13.5)} statt ${eur(13.12)}. Leer oder 0 = auf den Cent genau.`,
          `The suggestion is rounded up to round amounts, e.g. with ${eur(0.5)} to ${eur(13.5)} instead of ${eur(13.12)}. Empty or 0 = exact to the cent.`,
        )}>
        <NumField label={tr('Aufrunden auf Schritte von', 'Round up to steps of')} value={leer(s.rundung)} onChange={(v) => set({ rundung: v ?? 0 })} unit={cur()} placeholder={bsp(0.5)} />
      </Feld>
      <Banner
        tone="info"
        text={tr(
          `Beispiel mit deinen Werten: Selbstkosten ${eur(10)} → mit Aufschlag ${eur(roh)} → Preisvorschlag ${eur(vorschlag)}.`,
          `Example with your values: cost ${eur(10)} → with markup ${eur(roh)} → suggested price ${eur(vorschlag)}.`,
        )}
      />
    </>
  );
}

/* ---------- 7. Ausschuss ---------- */

const RICHTWERT: Record<Klasse, number> = { PLA: 5, PETG: 8, 'ASA/ABS': 12, TPU: 10 };

function Ausschuss() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  return (
    <>
      <P>
        {tr(
          'Nicht jeder Druck gelingt. Damit Fehldrucke nicht von deinem Gewinn bezahlt werden, kommt je Materialklasse ein Zuschlag auf Material, Strom und Maschine. Schwierige Materialien wie ASA/ABS bekommen mehr als PLA. Bei mehreren Materialien in einem Auftrag gilt der höchste Wert.',
          'Not every print succeeds. So that failed prints are not paid for from your profit, a surcharge per material class is added to material, power and machine. Difficult materials like ASA/ABS get more than PLA. With several materials in one order, the highest value applies.',
        )}
      </P>
      <Section
        footer={tr(
          'Richtwerte zum Start: PLA 5 %, PETG 8 %, ASA/ABS 12 %, TPU 10 %. Später zeigt dir die Auswertung, was deine Fehldrucke wirklich kosten, dann passt du die Werte an.',
          'Starting guide values: PLA 5 %, PETG 8 %, ASA/ABS 12 %, TPU 10 %. Later the reports show what your failed prints really cost, then you adjust the values.',
        )}>
        <Card>
          {KLASSEN.map((k) => (
            <PctField key={k} label={k} value={s.ausschuss[k] || null} onChange={(v) => set({ ausschuss: { ...s.ausschuss, [k]: v ?? 0 } })} placeholder={bsp(RICHTWERT[k], 0)} />
          ))}
        </Card>
      </Section>
    </>
  );
}

/* ---------- 8. Bestand ---------- */

function Bestand() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  return (
    <>
      <P>
        {tr(
          'SlicERP führt dein Lager selbst: Es reserviert Filament und Extras für zugesagte Aufträge und bucht sie ab, wenn gedruckt ist. Du musst nur ab und zu nachwiegen.',
          'SlicERP keeps your stock itself: it reserves filament and extras for accepted orders and books them out once printed. You only need to weigh now and then.',
        )}
      </P>
      <Feld
        info={tr(
          '„Bezahlt“: abgebucht wird erst, wenn der Kunde bezahlt hat. „Auftrag“: abgebucht wird schon bei der Zusage, praktisch wenn du sofort druckst. Eigenbedarf wird immer abgebucht. Setzt du einen Auftrag zurück auf Angebot oder Abgelehnt, wird alles zurückgebucht. Fehldrucke werden sofort abgebucht. Ab demselben Status zählen auch die Stunden auf Düse und Druckplatte.',
          '“Paid”: stock is booked out only once the customer has paid. “Order”: booked out on acceptance, handy if you print right away. Own use is always booked out. If you set an order back to Quote or Declined, everything is booked back. Failed prints are booked out immediately. From the same status on, hours count on nozzle and build plate.',
        )}>
        <SelectField
          label={tr('Abbuchen ab Status', 'Book out from status')}
          value={s.abbuchenBei}
          options={ABBUCHEN_BEI.map((v) => ({ value: v, label: anzeige(v) }))}
          onChange={(v) => set({ abbuchenBei: v as AbbuchenBei })}
        />
      </Feld>
      <Feld
        info={tr(
          'Fällt der freie Bestand einer Filamentsorte darunter, erscheint sie unter „Nachkaufen“ und als Warnung. „Frei“ heißt: was nach allen zugesagten Aufträgen übrig bleibt. Je Sorte kannst du später einen eigenen Wert eintragen. Leer = keine Warnung.',
          'If the free stock of a filament drops below this, it appears under “Restock” and as a warning. “Free” means what is left after all accepted orders. You can set your own value per filament later. Empty = no warning.',
        )}>
        <NumField label={tr('Mindestbestand', 'Minimum stock')} value={leer(s.warnGramm)} onChange={(v) => set({ warnGramm: v ?? 0 })} unit="g" placeholder={bsp(200, 0)} />
      </Feld>
    </>
  );
}

/* ---------- 9. Drucker ---------- */

const neuerDrucker = (): Printer => ({
  id: uid(),
  name: '',
  anschaffung: 0,
  zubehoer: 0,
  nutzungsdauer: 0,
  wartung: 0,
  kw: { PLA: 0, PETG: 0, 'ASA/ABS': 0, TPU: 0 },
  verkauftFuer: null,
  bambuKennung: '',
  amsAnzahl: 0,
  doppelDuese: false,
});

function Drucker() {
  const printers = useStore((x) => x.printers);
  const savePrinter = useStore((x) => x.savePrinter);
  const [id, setId] = useState<string>(() => printers[0]?.id ?? '');
  const gespeichert = printers.find((p) => p.id === id);
  const [p, setP] = useState<Printer>(() => gespeichert ?? neuerDrucker());
  const uebernehmen = (next: Printer) => {
    setP(next);
    if (next.name.trim() || gespeichert) {
      savePrinter(next);
      setId(next.id);
    }
  };
  const set = (patch: Partial<Printer>) => uebernehmen({ ...p, ...patch });
  const weiterer = () => {
    const n = neuerDrucker();
    setP(n);
    setId(n.id);
  };
  const andere = printers.filter((x) => x.id !== p.id);
  const vorlage = vorlageVon(p);
  return (
    <>
      <P>
        {tr(
          'Der Drucker bringt zwei Kostenarten mit: die Maschine selbst (sie nutzt sich ab und soll sich bezahlt machen) und den Strom. Beides rechnet das Programm je Druckstunde.',
          'The printer brings two kinds of cost: the machine itself (it wears out and should pay for itself) and power. The program calculates both per print hour.',
        )}
      </P>
      {andere.length ? (
        <Section title={tr('Schon angelegt', 'Already added')}>
          <Card>
            {andere.map((x) => (
              <Row
                key={x.id}
                label={x.name || tr('Ohne Namen', 'Unnamed')}
                sub={tr(`${eur(maschinensatz(x))} je Stunde · ${slots(x)} Filamente gleichzeitig`, `${eur(maschinensatz(x))} per hour · ${slots(x)} filaments at once`)}
                chevron
                onPress={() => (setP(x), setId(x.id))}
              />
            ))}
          </Card>
        </Section>
      ) : null}
      <Feld
        info={tr(
          'Hast du einen Bambu-Lab-Drucker, wähl ihn aus: Name, Slicer-Kennung, Doppeldüse und Richtwerte für den Stromverbrauch werden eingetragen. Die Kennung brauchst du, damit Importe aus Bambu Studio und OrcaSlicer den Drucker erkennen. Bei anderen Druckern „Anderer Drucker“ wählen und selbst ausfüllen.',
          'If you have a Bambu Lab printer, pick it: name, slicer ID, dual nozzle and guide values for power draw are filled in. The ID lets imports from Bambu Studio and OrcaSlicer recognise the printer. For other printers choose “Other printer” and fill it in yourself.',
        )}>
        <SelectField
          label={tr('Modell', 'Model')}
          value={vorlage?.id ?? 'andere'}
          options={[...DRUCKER_VORLAGEN.map((v) => ({ value: v.id, label: v.name, sub: stromKurz(v) })), { value: 'andere', label: tr('Anderer Drucker', 'Other printer') }]}
          onChange={(v) => {
            const neu = DRUCKER_VORLAGEN.find((x) => x.id === v);
            uebernehmen(neu ? mitVorlage(p, neu) : { ...p, bambuKennung: '' });
          }}
        />
        <TextField label="Name" value={p.name} onChange={(v) => set({ name: v })} placeholder={tr('z. B. Bambu P1S', 'e.g. Bambu P1S')} />
      </Feld>
      <Section
        title={tr('Filamente gleichzeitig', 'Filaments at once')}
        footer={tr(
          'Ein AMS (automatisches Materialsystem) hat 4 Plätze, bis zu 4 AMS sind möglich. Ohne AMS rechnet das Programm mit einer Spule. ',
          'An AMS (automatic material system) has 4 slots, up to 4 AMS are possible. Without AMS the program assumes one spool. ',
        ) +
          druckkopfHinweis() +
          tr(' Davon hängt ab, wie viele Filamente du in einem Auftrag eintragen kannst.', ' This decides how many filaments you can enter in an order.')}>
        <Card>
          <SelectField
            label="AMS"
            value={String(p.amsAnzahl)}
            options={[0, 1, 2, 3, 4].map((n) => ({ value: String(n), label: n ? tr(`${n} AMS (${n * 4} Plätze)`, `${n} AMS (${n * 4} slots)`) : tr('kein AMS', 'no AMS') }))}
            onChange={(v) => set({ amsAnzahl: Number(v) })}
          />
          <DruckkopfFelder p={p} onChange={set} />
          <Row label={tr('Filamente gleichzeitig', 'Filaments at once')} value={String(slots(p))} />
        </Card>
      </Section>
      <Section
        title={tr('Maschinenkosten', 'Machine costs')}
        footer={tr(
          `Maschinensatz je Stunde = (Anschaffung + Zubehör) ÷ Nutzungsdauer + Wartung. Nutzungsdauer: wie viele Druckstunden du dem Drucker zutraust, z. B. 5000. Wartung: Verschleiß wie Riemen, Kleber, Schmiermittel je Stunde, z. B. ${eur(0.1)}. Düsen und Platten zählt das Programm separat mit Stundenzähler.`,
          `Machine rate per hour = (purchase + accessories) ÷ service life + maintenance. Service life: how many print hours you expect from the printer, e.g. 5000. Maintenance: wear such as belts, glue, lubricant per hour, e.g. ${eur(0.1)}. Nozzles and plates are counted separately with hour counters.`,
        )}>
        <Card>
          <NumField label={tr('Anschaffung', 'Purchase price')} value={leer(p.anschaffung)} onChange={(v) => set({ anschaffung: v ?? 0 })} unit={cur()} placeholder={tr('Kaufpreis', 'price paid')} />
          <NumField label={tr('Zubehör', 'Accessories')} sub={tr('Ersatzdüsen, Platten …', 'spare nozzles, plates …')} value={leer(p.zubehoer)} onChange={(v) => set({ zubehoer: v ?? 0 })} unit={cur()} placeholder="0" />
          <NumField label={tr('Nutzungsdauer', 'Service life')} value={leer(p.nutzungsdauer)} onChange={(v) => set({ nutzungsdauer: v ?? 0 })} unit="h" placeholder={bsp(5000, 0)} />
          <NumField label={tr('Wartung & Verschleiß', 'Maintenance & wear')} value={leer(p.wartung)} onChange={(v) => set({ wartung: v ?? 0 })} unit={`${cur()}/h`} placeholder={bsp(0.1)} />
          <Row label={tr('Maschinensatz', 'Machine rate')} value={tr(`${eur(maschinensatz(p))} je Stunde`, `${eur(maschinensatz(p))} per hour`)} tone="accent" bold />
        </Card>
      </Section>
      <Section
        title={tr('Strom je Materialklasse', 'Power per material class')}
        footer={`${tr('Heiße Materialien wie ASA/ABS brauchen mehr Strom, weil Bett und Düse heißer laufen.', 'Hot materials like ASA/ABS need more power because bed and nozzle run hotter.')} ${stromFooter(vorlage)}`}>
        <Card>
          {KLASSEN.map((k: Klasse) => (
            <NumField key={k} label={k} sub={richtwertSub(vorlage, k)} value={leer(p.kw[k])} onChange={(v) => set({ kw: { ...p.kw, [k]: v ?? 0 } })} unit="kW" placeholder={bsp(0.15)} />
          ))}
        </Card>
        <StromQuelle vorlage={vorlage} kw={p.kw} onUebernehmen={(kw) => set({ kw })} />
      </Section>
      <Feld
        info={tr(
          'Daran erkennt das Programm beim Übernehmen aus Bambu Studio oder OrcaSlicer, welcher Drucker gemeint ist. Mit einem Modell oben ist sie schon gesetzt. Leer lassen: Beim ersten Import ordnet das Programm ihn deinem einzigen Drucker zu und merkt sich die Kennung automatisch.',
          'This is how the program knows which printer is meant when importing from Bambu Studio or OrcaSlicer. With a model picked above it is already set. Leave empty: on the first import the program assigns it to your only printer and remembers the ID automatically.',
        )}>
        <TextField label={tr('Slicer-Kennung', 'Slicer ID')} value={p.bambuKennung} onChange={(v) => set({ bambuKennung: v.trim() })} placeholder={tr('wird automatisch gelernt', 'learned automatically')} />
      </Feld>
      {gespeichert ? <Button title={tr('+ Weiteren Drucker anlegen', '+ Add another printer')} kind="secondary" onPress={weiterer} /> : null}
    </>
  );
}

/* ---------- 10. Düsen und Druckplatten ---------- */

function Teile() {
  const printers = useStore((x) => x.printers);
  const teile = useStore((x) => x.teile);
  const saveTeil = useStore((x) => x.saveTeil);
  const [druckerId, setDruckerId] = useState(printers[0]?.id ?? '');
  const [d, setD] = useState({ name: '', durchmesser: '0.4', typ: 'Gehärtet', start: null as number | null, grenze: null as number | null });
  const [pl, setPl] = useState({ typ: 'Textured PEI', start: null as number | null, grenze: null as number | null });
  const [n, setN] = useState(0); // Felder nach dem Hinzufügen leeren
  const drucker = printers.find((x) => x.id === druckerId);
  const duese = () => {
    saveTeil({ id: uid(), art: 'duese', name: d.name.trim(), durchmesser: Number(d.durchmesser), typ: d.typ, druckerId, startStunden: d.start, grenzeStunden: d.grenze, aktiv: true, notiz: '' });
    setD({ ...d, name: '', start: null, grenze: null });
    setN((x) => x + 1);
  };
  const platte = () => {
    saveTeil({ id: uid(), art: 'platte', name: '', durchmesser: null, typ: pl.typ, druckerId: '', startStunden: pl.start, grenzeStunden: pl.grenze, aktiv: true, notiz: '' });
    setPl({ ...pl, start: null, grenze: null });
    setN((x) => x + 1);
  };
  const keineGrenze = tr('keine Grenze', 'no limit');
  return (
    <>
      <P>
        {tr(
          'Düsen und Druckplatten nutzen sich ab. Das Programm zählt für jedes Teil die Druckstunden mit, warnt ab 90 % der Grenze und meldet „Wechsel fällig“, wenn sie erreicht ist. Im Auftrag wählst du, welche Düse und welche Platte du benutzt. Dieser Schritt ist freiwillig, du kannst Teile auch später unter Stammdaten → Drucker anlegen.',
          'Nozzles and build plates wear out. The program counts the print hours for every part, warns from 90 % of the limit and reports “Replacement due” when it is reached. In the order you choose which nozzle and plate you use. This step is optional, you can also add parts later under Inventory → Printers.',
        )}
      </P>
      {teile.length ? (
        <Section title={tr('Schon angelegt', 'Already added')}>
          <Card>
            {teile.map((t) => (
              <Row
                key={t.id}
                label={teilName(t)}
                sub={
                  t.art === 'duese'
                    ? `${tr('Düse', 'Nozzle')} · ${printers.find((x) => x.id === t.druckerId)?.name ?? tr('alle Drucker', 'all printers')}`
                    : tr('Druckplatte · passt in alle Drucker', 'Build plate · fits all printers')
                }
              />
            ))}
          </Card>
        </Section>
      ) : null}

      <Section
        title={tr('Düse hinzufügen', 'Add nozzle')}
        footer={tr(
          `Startwert: Stunden, die die Düse schon gelaufen ist (leer bei neuen Düsen). Wechsel nach: ab wie vielen Stunden du tauschen willst, leer = keine Warnung. Gehärtete Düsen halten deutlich länger als Messing, vor allem bei Filament mit Fasern.${drucker?.doppelDuese ? ' Dein Drucker hat Haupt- und Nebendüse: leg beide einzeln an, z. B. mit Bezeichnung „0,4 Hauptdüse“ und „0,4 Nebendüse“.' : ''}`,
          `Starting value: hours the nozzle has already run (empty for new nozzles). Replace after: after how many hours you want to swap it, empty = no warning. Hardened nozzles last much longer than brass, especially with fibre-filled filament.${drucker?.doppelDuese ? ' Your printer has a main and a second nozzle: add both separately, e.g. labelled “0.4 main” and “0.4 second”.' : ''}`,
        )}>
        <Card key={`d${n}`}>
          {printers.length > 1 ? (
            <SelectField label={tr('Drucker', 'Printer')} value={druckerId} options={printers.filter((x) => x.verkauftFuer === null || x.id === druckerId).map((x) => ({ value: x.id, label: x.name || tr('Ohne Namen', 'Unnamed') }))} onChange={setDruckerId} />
          ) : null}
          <SelectField label={tr('Durchmesser', 'Diameter')} value={d.durchmesser} options={DUESEN.map((x) => ({ value: String(x), label: `${num(x)} mm` }))} onChange={(v) => setD({ ...d, durchmesser: v })} />
          <SelectField label={tr('Ausführung', 'Type')} value={d.typ} options={['Gehärtet', 'Edelstahl', 'Messing'].map((x) => ({ value: x, label: anzeige(x) }))} onChange={(v) => setD({ ...d, typ: v })} />
          <TextField label={tr('Bezeichnung', 'Label')} value={d.name} onChange={(v) => setD({ ...d, name: v })} placeholder={tr('optional, z. B. 0,4 Hauptdüse', 'optional, e.g. 0.4 main nozzle')} />
          <NumField label={tr('Startwert', 'Starting value')} value={d.start} onChange={(v) => setD({ ...d, start: v })} unit="h" placeholder="0" />
          <NumField label={tr('Wechsel nach', 'Replace after')} value={d.grenze} onChange={(v) => setD({ ...d, grenze: v })} unit="h" placeholder={keineGrenze} />
        </Card>
      </Section>
      <Button title={tr('Düse hinzufügen', 'Add nozzle')} kind="secondary" onPress={duese} disabled={!printers.length} />
      {!printers.length ? <Banner text={tr('Leg zuerst im Schritt davor einen Drucker an, dann kannst du ihm Düsen zuordnen.', 'First add a printer in the previous step, then you can assign nozzles to it.')} /> : null}

      <Section
        title={tr('Druckplatte hinzufügen', 'Add build plate')}
        footer={tr(
          'Druckplatten passen meist in mehrere Drucker, deshalb gelten sie für alle. Hast du mehrere gleiche Platten, leg jede einzeln an, damit jede ihren eigenen Zähler hat.',
          'Build plates usually fit several printers, so they apply to all. If you have several identical plates, add each one separately so each has its own counter.',
        )}>
        <Card key={`p${n}`}>
          <SelectField label={tr('Plattentyp', 'Plate type')} value={pl.typ} options={PLATTEN_TYPEN.map((x) => ({ value: x, label: x }))} onChange={(v) => setPl({ ...pl, typ: v })} />
          <NumField label={tr('Startwert', 'Starting value')} value={pl.start} onChange={(v) => setPl({ ...pl, start: v })} unit="h" placeholder="0" />
          <NumField label={tr('Wechsel nach', 'Replace after')} value={pl.grenze} onChange={(v) => setPl({ ...pl, grenze: v })} unit="h" placeholder={keineGrenze} />
        </Card>
      </Section>
      <Button title={tr('Druckplatte hinzufügen', 'Add build plate')} kind="secondary" onPress={platte} />
    </>
  );
}

/* ---------- 11. Filament ---------- */

function Filament() {
  const materials = useStore((x) => x.materials);
  const saveMaterial = useStore((x) => x.saveMaterial);
  const leerForm = { name: '', hersteller: '', klasse: 'PLA' as Klasse, preis: null as number | null, gramm: null as number | null, link: '', voll: null as number | null, spulen: [{ farbe: '', rest: null as number | null }] };
  const [f, setF] = useState(leerForm);
  const [n, setN] = useState(0);
  const speichern = () => {
    if (!f.name.trim()) return;
    saveMaterial({
      id: uid(),
      name: f.name.trim(),
      hersteller: f.hersteller.trim(),
      klasse: f.klasse,
      preisSpule: f.preis,
      grammSpule: f.gramm,
      link: f.link.trim(),
      mindestGramm: null,
      spools: f.spulen.filter((s) => s.farbe.trim() || s.rest !== null).map((s) => ({ id: uid(), farbe: s.farbe.trim(), startGramm: f.voll, restGramm: s.rest ?? f.voll ?? 0, notiz: '' })),
      notiz: '',
    });
    setF(leerForm);
    setN((x) => x + 1);
  };
  useBeimVerlassen(speichern);
  const setSpule =(i: number, patch: Partial<(typeof f.spulen)[number]>) => setF({ ...f, spulen: f.spulen.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  return (
    <>
      <P>
        {tr('Jede ', 'You add every ')}
        <B>{tr('Filamentsorte', 'filament type')}</B>
        {tr(' (z. B. „SUNLU PLA+“) legst du einmal an, mit Preis und Klasse. Darunter hängen die ', ' (e.g. “SUNLU PLA+”) once, with price and class. Below it hang the ')}
        <B>{tr('Spulen', 'spools')}</B>
        {tr(
          ', die du im Regal hast, mit Farbe und Restgewicht. Daraus rechnet das Programm den Materialpreis je Auftrag und führt deinen Bestand. Leg jetzt deine wichtigsten Sorten an, den Rest jederzeit unter Stammdaten → Material.',
          ' you have on the shelf, with colour and remaining weight. From this the program calculates the material cost per order and keeps your stock. Add your main types now, the rest any time under Inventory → Material.',
        )}
      </P>
      {materials.length ? (
        <Section title={tr('Schon angelegt', 'Already added')}>
          <Card>
            {materials.map((m) => (
              <Row
                key={m.id}
                label={m.name}
                sub={`${m.klasse || tr('ohne Klasse', 'no class')} · ${m.spools.length} ${m.spools.length === 1 ? tr('Spule', 'spool') : tr('Spulen', 'spools')} · ${
                  euroJeKg(m) ? tr(`${eur(euroJeKg(m)!)} je kg`, `${eur(euroJeKg(m)!)} per kg`) : tr('Preis fehlt', 'No price')
                }`}
                value={`${num(m.spools.reduce((a, s) => a + s.restGramm, 0), 0)} g`}
              />
            ))}
          </Card>
        </Section>
      ) : null}

      <Section
        title={tr('Neue Sorte', 'New filament')}
        footer={tr(
          `Klasse: bestimmt Ausschuss-Zuschlag und Stromverbrauch. Preis und Gewicht je Kauf: so wie du kaufst, z. B. 4er-Pack für ${eur(60, 0)} mit 4000 g. Gewicht immer ohne Leerspule. Daraus wird der Preis je kg. Produktlink: Seite zum Nachkaufen, öffnet sich aus Warnungen mit „Nachkaufen“.`,
          `Class: sets waste surcharge and power draw. Price and weight per purchase: as you buy, e.g. pack of 4 for ${eur(60, 0)} with 4000 g. Weight always without the empty spool. This gives the price per kg. Product link: page to reorder from, opened from warnings via “Restock”.`,
        )}>
        <Card key={`m${n}`}>
          <TextField label="Name" value={f.name} onChange={(v) => setF({ ...f, name: v })} placeholder={tr('z. B. SUNLU PLA+', 'e.g. SUNLU PLA+')} />
          <TextField label={tr('Hersteller', 'Brand')} value={f.hersteller} onChange={(v) => setF({ ...f, hersteller: v })} placeholder="optional" />
          <SelectField label={tr('Klasse', 'Class')} value={f.klasse} options={KLASSEN.map((k) => ({ value: k, label: k }))} onChange={(v) => setF({ ...f, klasse: v as Klasse })} />
          <NumField label={tr('Preis je Kauf', 'Price per purchase')} value={f.preis} onChange={(v) => setF({ ...f, preis: v })} unit={cur()} placeholder={bsp(20, 0)} />
          <NumField label={tr('Filament je Kauf', 'Filament per purchase')} value={f.gramm} onChange={(v) => setF({ ...f, gramm: v })} unit="g" placeholder={bsp(1000, 0)} />
          <TextField label={tr('Produktlink', 'Product link')} value={f.link} onChange={(v) => setF({ ...f, link: v })} placeholder="https://…" autoCapitalize="none" />
        </Card>
      </Section>

      <Section
        title={tr('Spulen im Regal', 'Spools on the shelf')}
        footer={tr(
          'Je Spule die Farbe und was noch drauf ist (wiegen und das Gewicht der leeren Spule abziehen). Volle Spule: Filament einer neuen Spule, für den Füllstandsbalken. Leer lassen, wenn du gerade keine Spule dieser Sorte hast.',
          'For each spool the colour and what is left on it (weigh it and subtract the empty spool). Full spool: filament on a new spool, for the fill bar. Leave empty if you have no spool of this type right now.',
        )}>
        <Card key={`s${n}`}>
          <NumField label={tr('Volle Spule', 'Full spool')} value={f.voll} onChange={(v) => setF({ ...f, voll: v })} unit="g" placeholder={bsp(1000, 0)} />
          {f.spulen.map((s, i) => (
            <View key={i}>
              <TextField label={tr(`Spule ${i + 1}: Farbe`, `Spool ${i + 1}: colour`)} value={s.farbe} onChange={(v) => setSpule(i, { farbe: v })} placeholder={tr('z. B. Schwarz', 'e.g. Black')} />
              <NumField label={tr(`Spule ${i + 1}: Rest`, `Spool ${i + 1}: remaining`)} value={s.rest} onChange={(v) => setSpule(i, { rest: v })} unit="g" placeholder={f.voll ? num(f.voll, 0) : bsp(1000, 0)} />
            </View>
          ))}
        </Card>
      </Section>
      <View style={{ flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' }}>
        <Button title={tr('+ Weitere Spule', '+ Another spool')} kind="ghost" small onPress={() => setF({ ...f, spulen: [...f.spulen, { farbe: '', rest: null }] })} />
      </View>
      <Button title={tr('Sorte speichern', 'Save filament')} onPress={speichern} disabled={!f.name.trim()} />
    </>
  );
}

/* ---------- 12. Extras ---------- */

function Extras() {
  const items = useStore((x) => x.extraItems);
  const save = useStore((x) => x.saveExtraItem);
  const aufschlag = useStore((x) => x.settings.aufschlagExtras);
  const leerForm = { name: '', preis: null as number | null, stueck: null as number | null, bestand: null as number | null, mindest: null as number | null };
  const [f, setF] = useState(leerForm);
  const [n, setN] = useState(0);
  const speichern = () => {
    if (!f.name.trim()) return;
    save({ id: uid(), name: f.name.trim(), packungspreis: f.preis, stueckJePackung: f.stueck, notiz: '', bestand: f.bestand, mindestBestand: f.mindest, link: '' });
    setF(leerForm);
    setN((x) => x + 1);
  };
  useBeimVerlassen(speichern);
  const stk = tr('Stk', 'pcs');
  return (
    <>
      <P>
        {tr(
          `Extras sind Teile, die du zukaufst und mit einbaust oder beilegst: Gewindeeinsätze, Magnete, Schrauben, LEDs, Verpackung. Im Auftrag wählst du sie aus der Liste, das Programm rechnet Einkauf und Verkauf mit ${aufschlag ? `${num(aufschlag * 100)} %` : 'deinem'} Aufschlag. Freiwillig, du kannst auch später unter Stammdaten → Extras anlegen.`,
          `Extras are parts you buy in and fit or include: threaded inserts, magnets, screws, LEDs, packaging. In the order you pick them from the list, the program calculates purchase and sale with ${aufschlag ? `${num(aufschlag * 100)} %` : 'your'} markup. Optional, you can also add them later under Inventory → Extras.`,
        )}
      </P>
      {items.length ? (
        <Section title={tr('Schon angelegt', 'Already added')}>
          <Card>
            {items.map((e) => (
              <Row key={e.id} label={e.name} sub={e.bestand !== null ? tr(`${num(e.bestand)} Stück im Lager`, `${num(e.bestand)} pcs in stock`) : tr('Bestand wird nicht geführt', 'Stock not tracked')} />
            ))}
          </Card>
        </Section>
      ) : null}
      <Section
        title={tr('Neues Extra', 'New extra')}
        footer={tr(
          'Packungspreis und Stück je Packung so eintragen, wie du kaufst, der Stückpreis rechnet sich. Bestand: wie viele Stück du hast. Leer = das Programm führt für dieses Teil kein Lager. Mit Bestand wird es wie Filament reserviert und abgebucht. Warnung darunter: ab dieser Stückzahl erscheint es unter „Nachkaufen“.',
          'Enter pack price and pieces per pack as you buy them, the unit price is calculated. Stock: how many pieces you have. Empty = the program keeps no stock for this part. With stock it is reserved and booked out like filament. Warning below: from this quantity it appears under “Restock”.',
        )}>
        <Card key={`e${n}`}>
          <TextField label="Name" value={f.name} onChange={(v) => setF({ ...f, name: v })} placeholder={tr('z. B. Magnet 6x3', 'e.g. magnet 6x3')} />
          <NumField label={tr('Packungspreis', 'Pack price')} value={f.preis} onChange={(v) => setF({ ...f, preis: v })} unit={cur()} placeholder={bsp(8.99)} />
          <NumField label={tr('Stück je Packung', 'Pieces per pack')} value={f.stueck} onChange={(v) => setF({ ...f, stueck: v })} placeholder={bsp(100, 0)} />
          <NumField label={tr('Bestand', 'Stock')} value={f.bestand} onChange={(v) => setF({ ...f, bestand: v })} unit={stk} placeholder={tr('nicht führen', 'do not track')} />
          <NumField label={tr('Warnung darunter', 'Warn below')} value={f.mindest} onChange={(v) => setF({ ...f, mindest: v })} unit={stk} placeholder="optional" />
        </Card>
      </Section>
      <Button title={tr('Extra speichern', 'Save extra')} onPress={speichern} disabled={!f.name.trim()} />
    </>
  );
}

/* ---------- 13. Slicer (nur PC) ---------- */

function SlicerSchritt() {
  const slicer = useStore((x) => x.settings.slicer ?? 'bambu');
  const set = useStore((x) => x.setSettings);
  const [installiert, setInstalliert] = useState<Slicer[] | null>(null);
  useEffect(() => {
    desktop?.slicers().then((liste) => {
      setInstalliert(liste);
      // Nur OrcaSlicer installiert: gleich vorauswählen
      if (liste.length === 1 && liste[0] !== useStore.getState().settings.slicer) useStore.getState().setSettings({ slicer: liste[0] });
    });
  }, []);
  const name = SLICER_NAME[slicer];
  return (
    <>
      <P>
        {tr(
          'Arbeitest du mit Bambu Studio oder OrcaSlicer, spart dir SlicERP das Abtippen. Beide werden gleich unterstützt, auch gleichzeitig. Ohne diese Slicer kannst du den Schritt einfach überspringen.',
          'If you work with Bambu Studio or OrcaSlicer, SlicERP saves you the typing. Both are supported the same way, even side by side. Without these slicers you can simply skip this step.',
        )}
      </P>
      <Feld
        info={
          installiert && installiert.length === 0
            ? tr(
                'Auf diesem PC wurde weder Bambu Studio noch OrcaSlicer gefunden. Erkennung und Import funktionieren trotzdem, sobald einer installiert ist.',
                'Neither Bambu Studio nor OrcaSlicer was found on this PC. Detection and import still work as soon as one is installed.',
              )
            : tr(
                'Dieser Slicer startet über den Knopf oben in der Auftragsliste und öffnet Projekte aus dem Auftrag. Erkannt werden Exporte und Drucke aus beiden.',
                'This slicer is started by the button at the top of the order list and opens projects from the order. Exports and prints from both are detected.',
              )
        }>
        <SelectField
          label={tr('Mein Slicer', 'My slicer')}
          value={slicer}
          options={SLICER.map((x) => ({ value: x, label: installiert && !installiert.includes(x) ? `${SLICER_NAME[x]} ${tr('(nicht gefunden)', '(not found)')}` : SLICER_NAME[x] }))}
          onChange={(v) => set({ slicer: v as Slicer })}
        />
      </Feld>
      <Punkte
        items={[
          [
            tr('„Drucken“ wird erkannt', '“Print” is detected'),
            tr(
              'Schickst du im Slicer eine Platte zum Drucker, fragt SlicERP: „Als neuen Auftrag übernehmen?“. Übernommen werden Name, Drucker, Filamente mit Gramm, Druckzeit und Anzahl Platten. Danach prüfst du den Auftrag nur noch und trägst Kunde und Preisdetails ein.',
              'When you send a plate to the printer from the slicer, SlicERP asks: “Create a new order?”. It takes over name, printer, filaments with grams, print time and number of plates. You then just check the order and add customer and price details.',
            ),
          ],
          [
            tr('Exporte werden erkannt', 'Exports are detected'),
            tr(
              'Exportierst du eine geslicte Datei (.gcode.3mf oder .gcode) in deinen Download-Ordner, den Exportordner des Slicers oder einen der Ordner unten, fragt SlicERP genauso.',
              'If you export a sliced file (.gcode.3mf or .gcode) to your Downloads folder, the slicer’s export folder or one of the folders below, SlicERP asks the same way.',
            ),
          ],
          [tr('Datei von Hand übernehmen', 'Import a file by hand'), tr('Aufträge → Import: eine geslicte Datei auswählen.', 'Orders → Import: pick a sliced file.')],
          [
            tr(`${name} starten und öffnen`, `Start and open ${name}`),
            tr(
              `Knopf „${name}“ in der Auftragsliste. Am Auftrag öffnet „In ${name} öffnen“ das zugehörige Projekt.`,
              `Button “${name}” in the order list. On the order, “Open in ${name}” opens the matching project.`,
            ),
          ],
        ]}
      />
      <SlicerOrdner />
      <BambuBegleiter
        footer={tr(
          'Erkannt wird nur, solange SlicERP läuft. Mit diesem Schalter startet es mit Windows unsichtbar (Symbol unten rechts neben der Uhr) und geht automatisch auf, sobald du Bambu Studio oder OrcaSlicer startest. Das X am Fenster versteckt es dann nur, ganz beenden über Rechtsklick auf das Symbol → Beenden.',
          'Detection only works while SlicERP is running. With this switch it starts invisibly with Windows (icon at the bottom right next to the clock) and opens automatically as soon as you start Bambu Studio or OrcaSlicer. The X on the window then only hides it; to quit completely right-click the icon → Quit.',
        )}
      />
    </>
  );
}

/* ---------- 14. Auftrag anlegen ---------- */

function AuftragAnlegen() {
  return (
    <>
      <P>
        {tr('Unter ', 'Under ')}
        <B>{tr('Aufträge → Neu', 'Orders → New')}</B>
        {tr(
          ' legst du einen Auftrag an (oder er kommt aus dem Slicer). Oben siehst du während des Tippens den Preisvorschlag und die Selbstkosten. Mit der Eingabetaste springst du ins nächste Feld.',
          ' you create an order (or it comes from the slicer). While typing you see the suggested price and the cost at the top. Press Enter to jump to the next field.',
        )}
      </P>
      <Punkte
        items={[
          [
            tr('Allgemein', 'General'),
            tr(
              'Teil, Kunde, Datum, Status. Beim Kunden schlägt das Programm bekannte Namen vor. Ein neuer Name landet beim Sichern automatisch im Kundenstamm.',
              'Part, customer, date, status. For the customer the program suggests known names. A new name is added to your customers automatically when saving.',
            ),
          ],
          [
            tr('Drucker', 'Printer'),
            tr(
              'Drucker, Düse und Druckplatte. Beim Drucker-Wechsel werden passende Teile vorgeschlagen. Daran hängen Maschinen- und Stromkosten und die Stundenzähler.',
              'Printer, nozzle and build plate. When you change the printer, matching parts are suggested. Machine and power costs and the hour counters depend on this.',
            ),
          ],
          [
            'Filament',
            tr(
              'Je Platz eine Sorte, auf Wunsch eine bestimmte Spule, und die Gramm laut Slicer (mit Stützen und Spülmenge). So viele Plätze, wie dein Drucker gleichzeitig kann.',
              'One type per slot, optionally a specific spool, and the grams from the slicer (including supports and purge). As many slots as your printer handles at once.',
            ),
          ],
          [
            tr('Druck', 'Print'),
            tr(
              'Druckzeit in Stunden und Minuten (alle Platten zusammen), Stückzahl und Anzahl Druckplatten (für die Rüstzeit).',
              'Print time in hours and minutes (all plates together), quantity and number of plates (for setup time).',
            ),
          ],
          [tr('Arbeit', 'Labour'), tr('Nacharbeit in Minuten (Stützen entfernen, entgraten …) und Konstruktion in Stunden.', 'Post-processing in minutes (removing supports, deburring …) and design in hours.')],
          ['Extras', tr('Zukaufteile aus deiner Liste mit Menge, oder frei eingegeben mit Einkaufspreis.', 'Bought-in parts from your list with quantity, or entered freely with purchase price.')],
          [
            tr('Preis', 'Price'),
            tr(
              'Versand, ein eigener Aufschlag nur für diesen Auftrag und der vereinbarte Preis, falls du vom Vorschlag abweichst (inklusive Versand).',
              'Shipping, a markup just for this order and the agreed price if you deviate from the suggestion (including shipping).',
            ),
          ],
        ]}
      />
      <Banner
        text={tr(
          'Reicht das Lager nicht, erscheint im Auftrag eine gelbe Warnung. Antippen sichert den Auftrag und öffnet die betroffene Filamentsorte oder das Extra.',
          'If stock is not enough, a yellow warning appears in the order. Tapping it saves the order and opens the affected filament or extra.',
        )}
      />
    </>
  );
}

/* ---------- 15. Ablauf ---------- */

function Ablauf() {
  return (
    <>
      <P>{tr('Tippst du einen Auftrag in der Liste an, öffnet sich die Auftragsansicht mit drei Reitern.', 'Tap an order in the list to open the order view with three tabs.')}</P>
      <Punkte
        items={[
          [
            tr('Übersicht', 'Overview'),
            tr(
              'Status per Knopf wechseln, Fehldrucke erfassen, Dokumente als PDF erstellen, Aktionen wie Duplizieren, Archivieren oder Löschen.',
              'Change the status with a button, record failed prints, create documents as PDF, actions like duplicate, archive or delete.',
            ),
          ],
          [
            tr('Rechenweg', 'Breakdown'),
            tr(
              'Jeder Rechenschritt mit Erklärung: Material, Strom, Maschine, Ausschuss, Arbeit, Extras. Dazu „Was bringt der Auftrag?“: was in der Kasse bleibt, Gewinn nach Lohn und Maschine, echter Stundenlohn und die Schmerzgrenze, unter der du draufzahlst.',
              'Every calculation step explained: material, power, machine, waste, labour, extras. Plus “What does the order earn?”: what is left in the till, profit after wage and machine, real hourly rate and the break-even below which you lose money.',
            ),
          ],
          [tr('Daten', 'Data'), tr('Alle Eingaben auf einen Blick, dazu was vom Lager abgebucht wurde.', 'All inputs at a glance, plus what was booked out of stock.')],
        ]}
      />
      <Section title={tr('Dokumente', 'Documents')}>
        <Punkte
          items={[
            [tr('Angebot', 'Quote'), tr('Mit Nummer (A-Auftragsnummer) und „Gültig bis“.', 'With number (Q-order number) and “Valid until”.')],
            [tr('Auftragsbestätigung', 'Order confirmation'), tr('Wenn der Kunde zugesagt hat (AB-…).', 'When the customer has accepted (OC-…).')],
            [tr('Rechnung', 'Invoice'), tr('Mit Zahlungsziel, Zahlungsinfo und Steuerhinweis aus deinen Einstellungen (R-…).', 'With payment term, payment details and tax note from your settings (INV-…).')],
            [tr('Kalkulation', 'Calculation'), tr('Nur für dich: der komplette Rechenweg als PDF (K-…).', 'Just for you: the complete breakdown as PDF (C-…).')],
          ]}
        />
      </Section>
      <P>
        {desktop
          ? WEITERGABE
            ? tr('PDFs landen im Ordner Dokumente\\SlicERP\\PDF und öffnen sich sofort.', 'PDFs are saved to Documents\\SlicERP\\PDF and open immediately.')
            : 'PDFs landen im Ordner Angebote und öffnen sich sofort.'
          : tr('PDFs gehen über das Teilen-Menü an Mail, Nachrichten oder Dateien.', 'PDFs go via the share menu to mail, messages or files.')}{' '}
        {tr(
          'Die Kundenadresse kommt aus dem Kundenstamm (Stammdaten → Kunden). Ist ein Auftrag unvollständig, sagt dir das Programm, was fehlt.',
          'The customer address comes from your customers (Inventory → Customers). If an order is incomplete, the program tells you what is missing.',
        )}
      </P>
      <Section title={tr('Fehldrucke', 'Failed prints')}>
        <Punkte
          items={[
            [
              tr('+ Fehldruck', '+ Failed print'),
              tr(
                'In der Auftragsansicht: Datum, verbrauchtes Filament je Sorte, gedruckte Minuten bis zum Abbruch und die Ursache.',
                'In the order view: date, filament used per type, minutes printed until it was stopped, and the cause.',
              ),
            ],
            [
              tr('Was passiert', 'What happens'),
              tr(
                'Das Filament wird sofort vom Lager abgebucht, die Minuten zählen auf Düse und Druckplatte. Antippen eines Fehldrucks löscht ihn und bucht zurück.',
                'The filament is booked out of stock immediately, the minutes count on nozzle and build plate. Tapping a failed print deletes it and books it back.',
              ),
            ],
          ]}
        />
      </Section>
    </>
  );
}

/* ---------- 16. Pflege ---------- */

function Pflege() {
  return (
    <>
      <Punkte
        items={[
          [
            tr('Auswertung', 'Reports'),
            tr(
              'Wähle oben „Gesamt“ oder ein Jahr. Du siehst Umsatz, Kosten, was in der Kasse bleibt, Gewinn nach Lohn und Maschine, Arbeitsstunden, echten Stundenlohn, offene Angebote und Aufträge, Fehldruckkosten, Verschleiß von Düsen und Platten und ob sich jeder Drucker schon bezahlt gemacht hat.',
              'Choose “All time” or a year at the top. You see revenue, costs, what is left in the till, profit after wage and machine, working hours, real hourly rate, open quotes and orders, failed print costs, wear of nozzles and plates and whether each printer has paid for itself.',
            ),
          ],
          [
            tr('Kunden', 'Customers'),
            tr(
              'Stammdaten → Kunden. Entstehen automatisch aus den Aufträgen. Trag Adresse, E-Mail und Telefon nach, dann steht die Adresse auf den PDFs. Je Kunde siehst du Aufträge und bezahlten Umsatz.',
              'Inventory → Customers. Created automatically from orders. Add address, email and phone, then the address appears on the PDFs. Per customer you see orders and paid revenue.',
            ),
          ],
          [
            tr('Nachkaufen', 'Restock'),
            tr('Stammdaten zeigt oben, welche Filamente und Extras unter dem Mindestbestand liegen, mit Link zum Nachkaufen.', 'Inventory shows at the top which filaments and extras are below minimum stock, with a link to reorder.'),
          ],
          [
            tr('Spulen nachwiegen', 'Weigh spools'),
            tr('Ab und zu eine Spule wiegen, Leerspule abziehen und den Rest eintragen. Dann stimmen Bestand und Warnungen.', 'Weigh a spool now and then, subtract the empty spool and enter the rest. Then stock and warnings stay correct.'),
          ],
          [
            tr('Teile tauschen', 'Replacing parts'),
            tr(
              'Wird eine Düse oder Platte getauscht: das alte Teil ausmustern (nicht löschen, damit alte Aufträge stimmen) und ein neues anlegen.',
              'When a nozzle or plate is replaced: retire the old part (do not delete it, so old orders stay correct) and add a new one.',
            ),
          ],
          [
            tr('Jahresabschluss', 'Year-end closing'),
            tr(
              'Einstellungen → Jahresabschluss schiebt erledigte Aufträge (Bezahlt, Abgelehnt, Eigenbedarf) eines Jahres ins Archiv. Die Liste bleibt übersichtlich, die Auswertung rechnet weiter mit ihnen.',
              'Settings → Year-end closing moves completed orders (Paid, Declined, Own use) of a year to the archive. The list stays tidy, the reports still include them.',
            ),
          ],
          [
            tr('Sicherung', 'Backup'),
            desktop
              ? tr(
                  'Das Programm sichert jeden Tag automatisch. Zusätzlich kannst du unter Einstellungen eine Sicherungsdatei exportieren und wieder laden.',
                  'The program backs up automatically every day. You can also export a backup file under Settings and load it again.',
                )
              : tr('Einstellungen → Sicherung exportieren, regelmäßig in Dateien oder einer Cloud ablegen.', 'Settings → Export backup, save it regularly to Files or a cloud.'),
          ],
        ]}
      />
    </>
  );
}

/* ---------- 17. Fertig ---------- */

function Fertig({ onFertig }: { onFertig: (neuerAuftrag: boolean) => void }) {
  const s: Settings = useStore((x) => x.settings);
  const printers = useStore((x) => x.printers);
  const materials = useStore((x) => x.materials);
  const p = printers[0];
  const kalk = tr('Einstellungen → Kalkulation', 'Settings → Calculation');
  const stDrucker = tr('Stammdaten → Drucker', 'Inventory → Printers');
  const checks: [boolean, string, string][] = [
    [!!s.absender.trim(), tr('Absender für die Dokumente', 'Sender for the documents'), tr('Einstellungen → Dokumente', 'Settings → Documents')],
    [s.strompreis > 0, tr('Strompreis', 'Electricity price'), kalk],
    [s.lohnRuesten > 0, tr('Stundenlohn für Rüsten und Nacharbeit', 'Hourly wage for setup and post-processing'), kalk],
    [s.aufschlag > 0, tr('Aufschlag', 'Markup'), tr('Einstellungen → Preis', 'Settings → Price')],
    [!!p && maschinensatz(p) > 0, tr('Drucker mit Maschinenkosten', 'Printer with machine costs'), stDrucker],
    [!!p && Object.values(p.kw).some((v) => v > 0), tr('Stromverbrauch des Druckers', 'Printer power draw'), stDrucker],
    [materials.some((m) => euroJeKg(m) !== null), tr('Mindestens eine Filamentsorte mit Preis', 'At least one filament with a price'), tr('Stammdaten → Material', 'Inventory → Material')],
  ];
  const offen = checks.filter((c) => !c[0]);
  return (
    <>
      <P>{offen.length ? tr('Fast geschafft. So sieht deine Einrichtung aus:', 'Nearly done. This is how your setup looks:') : tr('Alles Wichtige ist eingerichtet. SlicERP ist einsatzbereit.', 'Everything important is set up. SlicERP is ready to use.')}</P>
      <Card>
        {checks.map(([ok, label, wo]) => (
          <Row key={label} label={`${ok ? '✓' : '○'}  ${label}`} sub={ok ? undefined : tr(`fehlt noch · ${wo}`, `still missing · ${wo}`)} tone={ok ? 'green' : 'muted'} />
        ))}
      </Card>
      {offen.length ? (
        <Banner
          text={tr(
            'Ohne diese Angaben rechnet das Programm mit 0 und der Preisvorschlag fällt zu niedrig aus. Du kannst sie mit „Zurück“ jetzt oder später an der genannten Stelle nachtragen.',
            'Without these values the program calculates with 0 and the suggested price is too low. You can add them now with “Back” or later at the place named.',
          )}
        />
      ) : null}
      <View style={{ gap: S.sm }}>
        <Button title={tr('Ersten Auftrag anlegen', 'Create first order')} onPress={() => onFertig(true)} />
        <Button title={tr('Fertig, zum Programm', 'Done, go to the program')} kind="secondary" onPress={() => onFertig(false)} />
      </View>
      <P style={{ fontSize: 13, color: C.text3 }}>{tr('Die Einführung findest du jederzeit wieder unter Einstellungen → Einführung starten.', 'You can find the introduction again any time under Settings → Start introduction.')}</P>
    </>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  kopf: { paddingHorizontal: S.lg, paddingTop: S.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  kopfInnen: { width: '100%', maxWidth: MaxWidth, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: S.md, paddingBottom: S.md },
  schrittNr: { color: C.accent, fontSize: 13, fontWeight: '600', marginBottom: 2 },
  titel: { color: C.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.3 },
  balken: { width: '100%', maxWidth: MaxWidth, alignSelf: 'center', height: 4, borderRadius: 2, backgroundColor: C.cardHigh, marginBottom: S.md, overflow: 'hidden' },
  balkenFill: { height: 4, backgroundColor: C.accent, borderRadius: 2 },
  scroll: { padding: S.lg, paddingBottom: S.xxl * 2 },
  inhalt: { width: '100%', maxWidth: MaxWidth, alignSelf: 'center', gap: S.xl },
  fuss: { paddingHorizontal: S.lg, paddingVertical: S.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  fussInnen: { width: '100%', maxWidth: MaxWidth, alignSelf: 'center', flexDirection: 'row', justifyContent: 'space-between', gap: S.md },
  p: { color: C.text2, fontSize: 15, lineHeight: 23 },
  punkt: { paddingHorizontal: S.lg, paddingVertical: S.md, gap: 3, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  punktTitel: { color: C.text, fontSize: 15, fontWeight: '700' },
  punktText: { color: C.text2, fontSize: 14, lineHeight: 21 },
});
