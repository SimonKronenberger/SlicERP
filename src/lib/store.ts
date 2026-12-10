import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist, type PersistStorage } from 'zustand/middleware';

import { berechne, positionen } from './calc';
import { desktop } from './desktop';
import { DOCS } from './doc-html';
import { mitUvpWert } from './filament';
import { today } from './format';
import { an } from './funktionen';
import { tr } from './i18n';
import { abschliessen, auftragsJahr, erledigt, migrateData, mitKunde, uid } from './migrate';
import { seedData } from './seed';
import { abbuchen, extrasZurueck, syncBestand, zurueckbuchen, type Fehlend } from './stock';
import type { Beleg, Data, ExtraItem, Fehldruck, Kunde, Material, Order, Printer, ProtokollEintrag, Sammeldruck, Settings, Status, Verschleissteil } from './types';
import { vorschlag } from './wear';

export { auftragsJahr, erledigt, migrateData, today, uid };
export type { Fehlend };

export const newOrder = (data: Data, patch: Partial<Order> = {}): Order => {
  const aktiv = data.printers.find((p) => p.verkauftFuer === null) ?? data.printers[0];
  const druckerId = patch.druckerId ?? aktiv?.id ?? '';
  return {
    id: uid(),
    nr: data.orders.reduce((m, o) => Math.max(m, o.nr), 0) + 1,
    datum: today(),
    kunde: '',
    kundeId: '',
    teil: '',
    status: 'Angebot',
    druckerId,
    filamente: [{ materialId: '', spoolId: '', gramm: null }],
    ...vorschlag(data, druckerId),
    stunden: null,
    minuten: null,
    stueck: 1,
    platten: 1,
    nacharbeitMin: null,
    konstruktionH: null,
    versand: null,
    aufschlag: null,
    vereinbart: null,
    notiz: '',
    extras: [],
    bezahltAm: null,
    frozen: null,
    abgebucht: null,
    extrasAbgebucht: null,
    fehldrucke: [],
    archiv: null,
    ...patch,
  };
};

interface Store extends Data {
  saveOrder: (o: Order) => Fehlend;
  deleteOrder: (id: string) => void;
  setStatus: (id: string, status: Status, bezahltAm?: string | null) => Fehlend;
  freeze: (id: string) => void;
  unfreeze: (id: string) => void;
  addFehldruck: (orderId: string, f: Omit<Fehldruck, 'abgebucht'>) => Fehlend;
  deleteFehldruck: (orderId: string, id: string) => void;
  saveMaterial: (m: Material) => void;
  deleteMaterial: (id: string) => void;
  saveExtraItem: (e: ExtraItem) => void;
  deleteExtraItem: (id: string) => void;
  savePrinter: (p: Printer) => void;
  deletePrinter: (id: string) => void;
  saveKunde: (k: Kunde) => void;
  deleteKunde: (id: string) => void;
  saveTeil: (t: Verschleissteil) => void;
  deleteTeil: (id: string) => void;
  /** Erledigte Aufträge eines Jahres ins Archiv. Gibt die Anzahl zurück. */
  jahresabschluss: (jahr: number) => number;
  setArchiv: (id: string, jahr: number | null) => void;
  setSettings: (patch: Partial<Settings>) => void;
  replaceAll: (d: Data) => void;
  // ---------- ab 1.4.2 ----------
  saveSammeldruck: (g: Sammeldruck) => void;
  deleteSammeldruck: (id: string) => void;
  /** Rechnung mit fortlaufender Nummer ausstellen (oder die gültige zurückgeben) */
  rechnungAusstellen: (orderId: string) => Beleg | null;
  /** Gültige Rechnung stornieren: Storno mit eigener Nummer, danach kann neu ausgestellt werden */
  stornieren: (orderId: string, grund: string) => Beleg | null;
}

/** Gültige (nicht stornierte) Rechnung eines Auftrags */
export const gueltigeRechnung = (o: Pick<Order, 'belege'>) => [...(o.belege ?? [])].reverse().find((b) => b.art === 'rechnung' && !b.storniert) ?? null;

/** Nächste Belegnummer: R-2026-001, je Jahr fortlaufend über Rechnungen und Stornos aller Aufträge */
export function naechsteNummer(orders: Order[], jahr: string) {
  const prefix = DOCS.find((d) => d.type === 'rechnung')!.prefix;
  let max = 0;
  for (const o of orders)
    for (const b of o.belege ?? []) {
      const m = b.nr.match(/-(\d{4})-(\d+)$/);
      if (m && m[1] === jahr) max = Math.max(max, Number(m[2]));
    }
  return `${prefix}-${jahr}-${String(max + 1).padStart(3, '0')}`;
}

// ---------- Änderungsprotokoll (ab 1.4.2) ----------
let pcName = desktop ? 'PC' : 'iPhone';
desktop?.pcName?.().then((n) => (pcName = n || pcName)).catch(() => {});
const jetztIso = () => new Date().toISOString();

/** Welche Felder sich geändert haben, lesbar */
const FELDER: [keyof Order, string, string][] = [
  ['teil', 'Teil', 'part'],
  ['kunde', 'Kunde', 'customer'],
  ['datum', 'Datum', 'date'],
  ['druckerId', 'Drucker', 'printer'],
  ['filamente', 'Filament', 'filament'],
  ['stunden', 'Druckzeit', 'print time'],
  ['minuten', 'Druckzeit', 'print time'],
  ['stueck', 'Stück', 'quantity'],
  ['platten', 'Platten', 'plates'],
  ['nacharbeitMin', 'Nacharbeit', 'post-processing'],
  ['konstruktionH', 'Konstruktion', 'design'],
  ['versand', 'Versand', 'shipping'],
  ['aufschlag', 'Aufschlag', 'markup'],
  ['vereinbart', 'vereinbarter Preis', 'agreed price'],
  ['rabatt', 'Rabatt', 'discount'],
  ['extras', 'Extras', 'extras'],
  ['posten', 'Positionen', 'line items'],
  ['eilZuschlag', 'Eilzuschlag', 'rush surcharge'],
  ['belegung', 'Belegungskosten', 'occupancy fee'],
  ['gebuehrId', 'Gebühr', 'fee'],
  ['sammelId', 'Sammeldruck', 'batch'],
  ['rolle', 'Bezahlung mit Rolle', 'spool payment'],
  ['notiz', 'Notiz', 'note'],
];
function aenderungen(prev: Order | undefined, next: Order): string {
  if (!prev) return tr('angelegt', 'created');
  const namen = new Set<string>();
  for (const [k, de, en] of FELDER) if (JSON.stringify(prev[k] ?? null) !== JSON.stringify(next[k] ?? null)) namen.add(tr(de, en));
  return [...namen].join(', ');
}

/** Protokolleintrag anhängen, wenn die Funktion an ist */
const protokolliert = (s: Data, e: Omit<ProtokollEintrag, 'am' | 'pc'>): Partial<Data> =>
  an(s.settings, 'protokoll') && e.text ? { protokoll: [...(s.protokoll ?? []), { am: jetztIso(), pc: pcName, ...e }] } : {};

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

/**
 * Bezahlung mit Filamentrolle: Solange der Auftrag nicht bezahlt ist, ist die Rolle eine fremde (gehört dem Kunden).
 * Mit „Bezahlt“ gehört der Rest dir, die Rolle wird eine eigene. Wird die Rolle im Auftrag gewechselt oder die
 * Zahlung zurückgenommen, wird die alte wieder fremd.
 */
function rolleUebernehmen(materials: Material[], prev: Order | undefined, next: Order): Material[] {
  const setze = (mats: Material[], spoolId: string | undefined, fremd: boolean) =>
    !spoolId
      ? mats
      : mats.map((m) => (m.spools.some((x) => x.id === spoolId) ? { ...m, spools: m.spools.map((x) => (x.id === spoolId ? { ...x, fremd: fremd || undefined } : x)) } : m));
  let mats = materials;
  if (prev?.rolle?.spoolId && prev.rolle.spoolId !== next.rolle?.spoolId) mats = setze(mats, prev.rolle.spoolId, true);
  if (next.rolle?.spoolId) mats = setze(mats, next.rolle.spoolId, next.status !== 'Bezahlt');
  return mats;
}

export const dataOf = (s: Data): Data => ({
  version: 3,
  settings: s.settings,
  printers: s.printers,
  materials: s.materials,
  extraItems: s.extraItems,
  orders: s.orders,
  kunden: s.kunden,
  teile: s.teile,
  sammeldrucke: s.sammeldrucke ?? [],
  protokoll: s.protokoll ?? [],
});

/**
 * Zustand der Datendatei (ab 1.4.2): Konnte sie beim Start nicht gelesen werden, zeigt das Programm statt der Daten eine
 * Meldung mit den Sicherungen und speichert nichts, damit die echte Datei nie mit Startdaten überschrieben wird.
 */
export const useDatenStatus = create<{ geladen: boolean; problem: { fehler: string; pfad: string } | null; speicherFehler: string | null; konflikt: string | null; nurLesen: string | null }>(() => ({
  geladen: false,
  problem: null,
  speicherFehler: null,
  konflikt: null,
  nurLesen: null,
}));

/** Windows-Programm: Daten als lesbare JSON-Datei im OneDrive-Ordner, Schreiben leicht verzögert */
let writeTimer: ReturnType<typeof setTimeout> | null = null;
let wartend: string | null = null;
let gesperrt = false;
let ersterStart = false;
let zuruecksetzen: ReturnType<typeof setTimeout> | null = null;
const schreiben = async (text: string) => {
  try {
    await desktop!.writeData(text);
    if (useDatenStatus.getState().speicherFehler) useDatenStatus.setState({ speicherFehler: null });
  } catch (e: any) {
    useDatenStatus.setState({ speicherFehler: String(e?.message ?? e) });
  }
};
/** Noch nicht geschriebene Änderung sofort speichern (beim Schließen des Fensters) */
export async function jetztSpeichern() {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = null;
  const text = wartend;
  wartend = null;
  if (text && !gesperrt) await schreiben(text);
}
const fileStorage: PersistStorage<any> = {
  getItem: async () => {
    const info = desktop!.readDataInfo ? await desktop!.readDataInfo() : ((t) => (t ? { status: 'ok' as const, text: t } : { status: 'fehlt' as const }))(await desktop!.readData());
    if (info.status === 'fehler') {
      gesperrt = true;
      useDatenStatus.setState({ problem: { fehler: info.fehler, pfad: info.pfad }, geladen: true });
      return null;
    }
    gesperrt = false;
    useDatenStatus.setState({ nurLesen: (await desktop!.sperre?.()) ?? null });
    if (useDatenStatus.getState().problem) useDatenStatus.setState({ problem: null });
    if (info.status === 'fehlt') {
      ersterStart = true;
      useDatenStatus.setState({ geladen: true });
      return null;
    }
    const d = JSON.parse(info.text);
    useDatenStatus.setState({ geladen: true });
    return { state: d, version: d.version ?? 1 };
  },
  setItem: (_name, value) => {
    if (gesperrt) return; // Datei beim Start nicht lesbar: nichts überschreiben
    if (useDatenStatus.getState().nurLesen) {
      // Nur lesen: nichts speichern und die Anzeige wieder auf den Stand der Datei setzen
      if (!zuruecksetzen)
        zuruecksetzen = setTimeout(async () => {
          zuruecksetzen = null;
          await useStore.persist.rehydrate();
        }, 50);
      return;
    }
    wartend = JSON.stringify(value.state, null, 2);
    if (writeTimer) clearTimeout(writeTimer);
    writeTimer = setTimeout(jetztSpeichern, 400);
  },
  removeItem: () => {},
};
desktop?.onFlush?.(jetztSpeichern);
desktop?.onKonflikt?.((name) => useDatenStatus.setState({ konflikt: name }));
desktop?.onSperre?.((pc) => useDatenStatus.setState({ nurLesen: pc }));

export const useStore = create<Store>()(
  persist(
    (set, get) => {
      /** Auftrag speichern und Filamentbestand nachziehen */
      const commit = (prev: Order | undefined, next: Order, log?: Omit<ProtokollEintrag, 'am' | 'pc'>): Fehlend => {
        const s = get();
        const k = mitKunde(s.kunden, next);
        const res = syncBestand(s, prev, k.order);
        set({
          materials: rolleUebernehmen(res.materials, prev, res.order),
          extraItems: res.extraItems,
          kunden: k.kunden,
          orders: upsert(s.orders, res.order),
          // leere Sammeldrucke aufräumen (z. B. nachdem der letzte Auftrag herausgenommen wurde)
          ...(prev?.sammelId && prev.sammelId !== next.sammelId && !s.orders.some((o) => o.id !== next.id && o.sammelId === prev.sammelId)
            ? { sammeldrucke: (s.sammeldrucke ?? []).filter((g) => g.id !== prev.sammelId) }
            : {}),
          ...protokolliert(s, log ?? { art: 'auftrag', nr: next.nr, text: aenderungen(prev, next) }),
        });
        return res.fehlend;
      };

      return {
        ...seedData(),
        saveOrder: (o) => commit(get().orders.find((x) => x.id === o.id), o),
        deleteOrder: (id) =>
          set((s) => {
            const o = s.orders.find((x) => x.id === id);
            // Ausgestellte Rechnungen bleiben (Aufbewahrungspflicht, sonst würde ihre Nummer erneut vergeben)
            if (o?.belege?.length) return {};
            const back = [...(o?.abgebucht ?? []), ...(o?.fehldrucke ?? []).flatMap((f) => f.abgebucht)];
            return {
              orders: s.orders.filter((x) => x.id !== id),
              materials: back.length ? zurueckbuchen(s.materials, back) : s.materials,
              extraItems: o?.extrasAbgebucht ? extrasZurueck(s.extraItems, o.extrasAbgebucht) : s.extraItems,
              ...protokolliert(s, { art: 'loeschen', nr: o?.nr ?? null, text: tr(`gelöscht: ${o?.teil ?? ''}`, `deleted: ${o?.teil ?? ''}`) }),
            };
          }),
        setStatus: (id, status, bezahltAm) => {
          const o = get().orders.find((x) => x.id === id);
          if (!o) return [];
          let next: Order;
          if (status === 'Bezahlt') {
            // Bezahlt = festschreiben, wie "Bezahlte festschreiben.cmd"
            const r = berechne(o, dataOf(get()));
            next = {
              ...o,
              status,
              bezahltAm: bezahltAm === undefined ? (o.bezahltAm ?? today()) : bezahltAm,
              frozen: r.pruefung === 'OK' ? { am: today(), result: r } : null,
            };
          } else next = { ...o, status, bezahltAm: null, frozen: null };
          return commit(o, next, { art: 'status', nr: o.nr, text: `${o.status} → ${status}` });
        },
        freeze: (id) =>
          set((s) => ({
            orders: s.orders.map((o) => {
              if (o.id !== id) return o;
              const r = berechne(o, dataOf(get()));
              return r.pruefung === 'OK' ? { ...o, frozen: { am: today(), result: r } } : o;
            }),
          })),
        addFehldruck: (orderId, f) => {
          const s = get();
          const res = abbuchen(s.materials, f.filamente);
          const fd: Fehldruck = { ...f, abgebucht: res.buchungen };
          set({ materials: res.materials, orders: s.orders.map((o) => (o.id === orderId ? { ...o, fehldrucke: [...(o.fehldrucke ?? []), fd] } : o)) });
          return res.fehlend;
        },
        deleteFehldruck: (orderId, id) =>
          set((s) => {
            const fd = s.orders.find((o) => o.id === orderId)?.fehldrucke.find((f) => f.id === id);
            return {
              materials: fd ? zurueckbuchen(s.materials, fd.abgebucht) : s.materials,
              orders: s.orders.map((o) => (o.id === orderId ? { ...o, fehldrucke: o.fehldrucke.filter((f) => f.id !== id) } : o)),
            };
          }),
        unfreeze: (id) => set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, frozen: null } : o)) })),
        saveMaterial: (m) => set((s) => ({ materials: upsert(s.materials, mitUvpWert(m)) })),
        deleteMaterial: (id) => set((s) => ({ materials: s.materials.filter((m) => m.id !== id) })),
        saveExtraItem: (e) => set((s) => ({ extraItems: upsert(s.extraItems, e) })),
        deleteExtraItem: (id) => set((s) => ({ extraItems: s.extraItems.filter((e) => e.id !== id) })),
        savePrinter: (p) => set((s) => ({ printers: upsert(s.printers, p) })),
        deletePrinter: (id) => set((s) => ({ printers: s.printers.filter((p) => p.id !== id) })),
        saveKunde: (k) =>
          set((s) => ({
            kunden: upsert(s.kunden, k),
            // Name geändert: Aufträge mitziehen
            orders: s.orders.map((o) => (o.kundeId === k.id && o.kunde !== k.name ? { ...o, kunde: k.name } : o)),
          })),
        deleteKunde: (id) => set((s) => ({ kunden: s.kunden.filter((k) => k.id !== id), orders: s.orders.map((o) => (o.kundeId === id ? { ...o, kundeId: '' } : o)) })),
        saveTeil: (t) => set((s) => ({ teile: upsert(s.teile, t) })),
        deleteTeil: (id) =>
          set((s) => ({
            teile: s.teile.filter((t) => t.id !== id),
            orders: s.orders.map((o) => (o.platteId === id || o.duesen.includes(id) ? { ...o, platteId: o.platteId === id ? '' : o.platteId, duesen: o.duesen.filter((x) => x !== id) } : o)),
          })),
        jahresabschluss: (jahr) => {
          const res = abschliessen(get().orders, jahr);
          set({ orders: res.orders });
          return res.anzahl;
        },
        setArchiv: (id, jahr) => set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, archiv: jahr } : o)) })),
        setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
        replaceAll: (d) => set(() => ({ ...migrateData(d), materials: migrateData(d).materials.map(mitUvpWert) })),
        saveSammeldruck: (g) => set((s) => ({ sammeldrucke: upsert(s.sammeldrucke ?? [], g) })),
        deleteSammeldruck: (id) =>
          set((s) => ({
            sammeldrucke: (s.sammeldrucke ?? []).filter((g) => g.id !== id),
            // Aufträge behalten ihre eigene Druckzeit, falls eingetragen
            orders: s.orders.map((o) => (o.sammelId === id ? { ...o, sammelId: undefined } : o)),
          })),
        rechnungAusstellen: (orderId) => {
          const s = get();
          const o = s.orders.find((x) => x.id === orderId);
          if (!o) return null;
          const alt = gueltigeRechnung(o);
          if (alt) return alt;
          // Nur lesen: keine Nummer vergeben, sie ginge verloren und käme doppelt vor
          if (useDatenStatus.getState().nurLesen) return null;
          const p = positionen(o, dataOf(s));
          if (!p.lines.length) return null;
          const datum = today();
          const beleg: Beleg = {
            art: 'rechnung',
            nr: naechsteNummer(s.orders, datum.slice(0, 4)),
            datum,
            zeilen: p.lines,
            netto: p.total,
            satz: p.satz,
            mwst: p.mwst,
            brutto: p.brutto,
            kunde: o.kunde,
            adresse: s.kunden.find((k) => k.id === o.kundeId)?.adresse.trim() ?? '',
          };
          set({ orders: s.orders.map((x) => (x.id === orderId ? { ...x, belege: [...(x.belege ?? []), beleg] } : x)), ...protokolliert(s, { art: 'rechnung', nr: o.nr, text: tr(`Rechnung ${beleg.nr} ausgestellt`, `Invoice ${beleg.nr} issued`) }) });
          return beleg;
        },
        stornieren: (orderId, grund) => {
          const s = get();
          const o = s.orders.find((x) => x.id === orderId);
          const r = o && gueltigeRechnung(o);
          if (!o || !r || useDatenStatus.getState().nurLesen) return null;
          const datum = today();
          const storno: Beleg = {
            ...r,
            art: 'storno',
            nr: naechsteNummer(s.orders, datum.slice(0, 4)),
            datum,
            zeilen: r.zeilen.map((z) => ({ ...z, betrag: -z.betrag })),
            netto: -r.netto,
            mwst: -r.mwst,
            brutto: -r.brutto,
            bezug: r.nr,
            grund: grund.trim(),
            storniert: undefined,
          };
          const belege = (o.belege ?? []).map((b) => (b === r ? { ...b, storniert: true } : b));
          set({
            orders: s.orders.map((x) => (x.id === orderId ? { ...x, belege: [...belege, storno] } : x)),
            ...protokolliert(s, { art: 'storno', nr: o.nr, text: tr(`Rechnung ${r.nr} storniert mit ${storno.nr}${storno.grund ? `: ${storno.grund}` : ''}`, `Invoice ${r.nr} cancelled with ${storno.nr}${storno.grund ? `: ${storno.grund}` : ''}`) }),
          });
          return storno;
        },
      };
    },
    {
      name: 'druck-kalkulator',
      version: 3,
      storage: desktop ? fileStorage : createJSONStorage(() => AsyncStorage),
      partialize: (s) => dataOf(s),
      migrate: (persisted) => migrateData({ version: 1, ...(persisted as object) }),
      // PC: beim ersten Start die Datendatei gleich anlegen
      onRehydrateStorage: () => (state) => {
        // UVP aus dem Katalog nachziehen (z. B. nach einem Update mit neuen Herstellerpreisen)
        if (state && state.materials.some((m) => mitUvpWert(m) !== m)) useStore.setState({ materials: state.materials.map(mitUvpWert) });
        if (!ersterStart || !state) return;
        ersterStart = false;
        fileStorage.setItem('druck-kalkulator', { state: dataOf(state), version: 3 });
      },
    },
  ),
);

/** Aktuelle Daten als reines Objekt (für Berechnung) */
export const useData = (): Data => {
  const settings = useStore((s) => s.settings);
  const printers = useStore((s) => s.printers);
  const materials = useStore((s) => s.materials);
  const extraItems = useStore((s) => s.extraItems);
  const orders = useStore((s) => s.orders);
  const kunden = useStore((s) => s.kunden);
  const teile = useStore((s) => s.teile);
  const sammeldrucke = useStore((s) => s.sammeldrucke);
  const protokoll = useStore((s) => s.protokoll);
  return { version: 3, settings, printers, materials, extraItems, orders, kunden, teile, sammeldrucke, protokoll };
};

// Datei wurde von außen geändert (OneDrive-Sync, anderes Gerät): neu einlesen
desktop?.onDataChanged(() => {
  useStore.persist.rehydrate();
});
