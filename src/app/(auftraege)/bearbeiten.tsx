import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import { slotText } from "@/components/bambu-ams";
import { DateField } from "@/components/date-field";
import { Swatch } from "@/components/farbe";
import { gebuehrText, useFunktion } from "@/components/gewerbe";
import { openLink } from "@/components/stock";
import {
  Banner,
  Button,
  Card,
  HeaderButton,
  NumField,
  PctField,
  Row,
  Screen,
  Section,
  SelectField,
  Sheet,
  TextField,
} from "@/components/ui";
import { C, R, S } from "@/constants/theme";
import { amsAbgleich, slotName, spuleNachFarbe, trefferText } from "@/lib/ams";
import {
  berechne,
  druckDaten,
  kgPreis,
  extraEinkaufStueck,
  genutzt,
  mindestpreisGreift,
  mitMwst,
  n,
  rabattText,
  rolleInfo,
  slots,
  werkzeuge,
} from "@/lib/calc";
import { confirm, info } from "@/lib/confirm";
import { desktop } from "@/lib/desktop";
import { slotSpule, spulenHex } from "@/lib/filament";
import { date, eur, hours, num, pct } from "@/lib/format";
import { meldeFehlend, zuExtra, zuMaterial } from "@/lib/goto";
import { anzeige, cur, tr } from "@/lib/i18n";
import { amsVon } from "@/lib/import-slicer";
import { filamenteAus, readSlicedFile } from "@/lib/slicer";
import { auftragsWarnungen, type AuftragsWarnung } from "@/lib/stock";
import {
  gueltigeRechnung,
  newOrder,
  uid,
  useData,
  useStore,
  type Fehlend,
} from "@/lib/store";
import {
  STATUS,
  type AmsSlot,
  type FilamentPos,
  type Order,
  type OrderExtra,
  type Posten,
  type Rabatt,
} from "@/lib/types";
import {
  duesenPlaetze,
  laufzeit,
  passend,
  teilName,
  vorschlag,
} from "@/lib/wear";

const FREI = "__frei__";
const NEU_SAMMEL = "__neu_sammel__";

const Schalter = ({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
}) => (
  <Switch
    value={value}
    onValueChange={onChange}
    trackColor={{ true: C.accent, false: C.border }}
    thumbColor={C.text}
    {...({ activeThumbColor: C.text } as object)}
  />
);

export default function Bearbeiten() {
  const { id, hinweis } = useLocalSearchParams<{
    id: string;
    hinweis?: string;
  }>();
  const data = useData();
  const saveOrder = useStore((s) => s.saveOrder);
  const saveMaterial = useStore((s) => s.saveMaterial);
  const isNew = id === "neu";
  const [draft, setDraft] = useState<Order>(() =>
    isNew
      ? newOrder(data)
      : (data.orders.find((o) => o.id === id) ?? newOrder(data)),
  );
  const [extraIdx, setExtraIdx] = useState<number | null>(null);
  const [neueRolle, setNeueRolle] = useState<{
    materialId: string;
    farbe: string;
    gramm: number | null;
    wert: number | null;
  } | null>(null);
  const [amsStand, setAmsStand] = useState<{
    laeuft?: boolean;
    slots?: AmsSlot[];
    fehler?: string;
  } | null>(null);

  const set = <K extends keyof Order>(k: K, v: Order[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));
  // ab 1.4.2: einzeln schaltbare Funktionen
  const fEil = useFunktion("eil");
  const fGebuehren = useFunktion("gebuehren");
  const fPosten = useFunktion("positionen");
  const fSammel = useFunktion("sammeldruck");
  const saveSammeldruck = useStore((s) => s.saveSammeldruck);
  const favoriten = data.settings.favoriten ?? [];
  const istFavorit = (h: string) =>
    !!h && favoriten.some((f) => f.toLowerCase() === h.trim().toLowerCase());
  const r = berechne(draft, data);
  const ok = r.pruefung === "OK";

  const speichern = (): Fehlend => {
    const orig = data.orders.find((o) => o.id === draft.id);
    if (
      draft.status !== (orig?.status ?? "Angebot") ||
      (draft.status === "Bezahlt" && !orig?.frozen)
    ) {
      // Statuswechsel über den Store, damit "Bezahlt" festgeschrieben und Filament abgebucht wird
      saveOrder({ ...draft, status: orig?.status ?? "Angebot", frozen: null });
      return useStore
        .getState()
        .setStatus(draft.id, draft.status, draft.bezahltAm ?? undefined);
    }
    return saveOrder(draft);
  };
  const save = () => {
    const fehlend = speichern();
    if (isNew)
      router.replace({ pathname: "/auftrag/[id]", params: { id: draft.id } });
    else router.back();
    meldeFehlend(fehlend);
  };
  // Warnung antippen: Auftrag sichern, dann direkt zum fehlenden Material oder Extra
  const oeffne = (w: AuftragsWarnung) =>
    confirm(
      tr(`${w.name} öffnen?`, `Open ${w.name}?`),
      tr(
        "Der Auftrag wird vorher gesichert.",
        "The order will be saved first.",
      ),
      () => {
        speichern();
        router.back();
        if (w.art === "extra") zuExtra(w.id);
        else zuMaterial(w.id);
      },
      tr("Sichern und öffnen", "Save and open"),
    );

  // Favoriten-Hersteller zuerst und mit Stern
  const matOptions = [...data.materials]
    .sort(
      (a, b) => Number(istFavorit(b.hersteller)) - Number(istFavorit(a.hersteller)),
    )
    .map((m) => ({
      value: m.id,
      label: `${istFavorit(m.hersteller) ? "★ " : ""}${m.name}`,
      sub: [m.klasse, m.hersteller].filter(Boolean).join(" · "),
    }));
  // Spulenwahl und Bestandswarnung je Material
  const spoolOptions = (matId: string, current: string) => {
    const m = data.materials.find((x) => x.id === matId);
    return (m?.spools ?? [])
      .filter((sp) => sp.restGramm > 0 || sp.id === current)
      .map((sp) => ({
        value: sp.id,
        label: sp.farbe || tr("Ohne Farbe", "No colour"),
        sub: tr(
          `${num(sp.restGramm, 0)} g übrig`,
          `${num(sp.restGramm, 0)} g left`,
        ),
        swatch: spulenHex(m, sp),
      }));
  };
  // Warnungen je Material (gleiches Material in mehreren Slots wird addiert)
  const warnungen = auftragsWarnungen(draft, data);

  const printer = data.printers.find((p) => p.id === draft.druckerId);
  const maxSlots = slots(printer);
  // verkaufte Drucker stehen beim Planen nicht mehr zur Wahl (alte Aufträge behalten ihren)
  const printerOptions = data.printers
    .filter((p) => p.verkauftFuer === null || p.id === draft.druckerId)
    .map((p) => ({
      value: p.id,
      label: p.name,
      sub:
        p.verkauftFuer !== null
          ? tr("verkauft", "sold")
          : tr(
              `${slots(p)} Filamente gleichzeitig`,
              `${slots(p)} filaments at once`,
            ),
    }));
  const setFil = (i: number, patch: Partial<FilamentPos>) =>
    setDraft((d) => ({
      ...d,
      filamente: d.filamente.map((f, j) => (j === i ? { ...f, ...patch } : f)),
    }));
  const addFil = () =>
    setDraft((d) => ({
      ...d,
      filamente: [...d.filamente, { materialId: "", spoolId: "", gramm: null }],
    }));
  const removeFil = (i: number) =>
    setDraft((d) => ({
      ...d,
      filamente:
        d.filamente.length > 1
          ? d.filamente.filter((_, j) => j !== i)
          : [{ materialId: "", spoolId: "", gramm: null }],
    }));

  // Filamente aus einer geslicten Datei dazunehmen (z. B. zweite Platte); Rollen werden nur gewählt, nie angelegt
  const ausDatei = async () => {
    try {
      let bytes: Uint8Array | ArrayBuffer;
      let name: string;
      if (desktop) {
        const p = await desktop.pickSlicedFile();
        if (!p) return;
        bytes = await desktop.readFile(p);
        name = p.split(/[\\/]/).pop() ?? p;
      } else {
        const res = await DocumentPicker.getDocumentAsync({
          type: "*/*",
          copyToCacheDirectory: true,
        });
        if (res.canceled) return;
        const asset = res.assets[0];
        bytes =
          Platform.OS === "web" && asset.file
            ? await asset.file.arrayBuffer()
            : await new File(asset.uri).bytes();
        name = asset.name;
      }
      const info0 = await readSlicedFile(bytes, name);
      const ams = await amsVon(draft.druckerId);
      const { filamente, notes } = filamenteAus(info0, data, 16, ams);
      setDraft((d) => {
        const list = d.filamente
          .filter((x) => x.materialId || n(x.gramm) > 0)
          .map((x) => ({ ...x }));
        for (const neu of filamente) {
          const gleich = list.find(
            (x) =>
              neu.materialId &&
              x.materialId === neu.materialId &&
              (x.spoolId === neu.spoolId || !neu.spoolId || !x.spoolId),
          );
          if (gleich) {
            gleich.gramm =
              Math.round((n(gleich.gramm) + n(neu.gramm)) * 100) / 100;
            if (!gleich.spoolId && neu.spoolId) gleich.spoolId = neu.spoolId;
            if (!gleich.ams && neu.ams) gleich.ams = neu.ams;
          } else list.push(neu);
        }
        return {
          ...d,
          filamente: list.length
            ? list
            : [{ materialId: "", spoolId: "", gramm: null }],
        };
      });
      const min = Math.round(info0.seconds / 60);
      const gramm = filamente.reduce((a, x) => a + n(x.gramm), 0);
      confirm(
        tr("Druckzeit auch dazurechnen?", "Add print time as well?"),
        tr(
          `${info0.name}: ${num(gramm, 1)} g Filament übernommen.\n\nSoll auch die Druckzeit (+${hours(min / 60)}) und ${info0.plates} Druckplatte(n) dazukommen?${notes.length ? `\n\nBitte prüfen:\n${notes.join("\n")}` : ""}`,
          `${info0.name}: ${num(gramm, 1)} g filament added.\n\nAdd the print time (+${hours(min / 60)}) and ${info0.plates} plate(s) as well?${notes.length ? `\n\nPlease check:\n${notes.join("\n")}` : ""}`,
        ),
        () =>
          setDraft((d) => {
            const ges = n(d.stunden) * 60 + n(d.minuten) + min;
            return {
              ...d,
              stunden: Math.floor(ges / 60),
              minuten: ges % 60,
              platten: (d.platten ?? 1) + info0.plates,
            };
          }),
        tr("Dazurechnen", "Add"),
      );
    } catch (e: any) {
      info(
        tr("Datei nicht lesbar", "File not readable"),
        e?.message ?? String(e),
      );
    }
  };

  // AMS des Druckers abfragen und mit den Filamenten vergleichen
  const amsAbfragen = async () => {
    setAmsStand({ laeuft: true });
    const r = await desktop
      ?.ams?.(draft.druckerId)
      .catch((e: any) => ({
        ok: false as const,
        fehler: e?.message ?? String(e),
      }));
    if (!r) return setAmsStand(null);
    setAmsStand(r.ok ? { slots: r.slots } : { fehler: r.fehler });
  };
  const abgleich = amsStand?.slots
    ? amsAbgleich(draft.filamente, data, amsStand.slots)
    : null;
  const amsUebernehmen = () => {
    if (!abgleich) return;
    setDraft((d) => ({
      ...d,
      filamente: d.filamente.map((f, i) => {
        const t = abgleich.treffer[i];
        if (!t?.slot) return { ...f, ams: undefined };
        const m = data.materials.find((x) => x.id === f.materialId);
        // Rolle passend zur Farbe im AMS wählen, wenn es eine gibt (keine neue anlegen)
        const sp = spuleNachFarbe(m, t.slot.hex);
        return {
          ...f,
          ams: slotName(t.slot),
          ...(sp ? { spoolId: sp.id } : {}),
        };
      }),
    }));
    setAmsStand(null);
  };
  // Bezahlung mit Filamentrolle: Rolle wählen, die Filamentzeile dieses Materials nimmt sie dann
  const NEU = "__neu__";
  const rolle = rolleInfo(draft, data);
  const rollenOptionen = [
    ...data.materials.flatMap((m) =>
      m.spools
        .filter((sp) => sp.restGramm > 0 || sp.id === draft.rolle?.spoolId)
        .map((sp) => ({
          value: sp.id,
          label: `${m.name} · ${sp.farbe || tr("ohne Farbe", "no colour")}`,
          sub: `${num(sp.restGramm, 0)} g${sp.fremd ? tr(" · fremd", " · third-party") : ""}`,
          swatch: spulenHex(m, sp),
        })),
    ),
    {
      value: NEU,
      label: tr(
        "+ Neue Rolle des Kunden anlegen …",
        "+ Add the customer’s spool …",
      ),
    },
  ];
  const rolleWaehlen = (spoolId: string) => {
    if (spoolId === NEU)
      return setNeueRolle({
        materialId:
          draft.filamente.find((f) => f.materialId)?.materialId ??
          data.materials[0]?.id ??
          "",
        farbe: "",
        gramm: 1000,
        wert: null,
      });
    const m = data.materials.find((x) =>
      x.spools.some((sp) => sp.id === spoolId),
    );
    if (!m) return;
    setDraft((d) => {
      let filamente = d.filamente.map((f) =>
        f.materialId === m.id && (!f.spoolId || f.spoolId === d.rolle?.spoolId)
          ? { ...f, spoolId }
          : f,
      );
      // noch keine Zeile mit diesem Material: leere erste Zeile nutzen
      if (!filamente.some((f) => f.spoolId === spoolId)) {
        const leer = filamente.findIndex((f) => !f.materialId);
        if (leer >= 0)
          filamente = filamente.map((f, i) =>
            i === leer ? { ...f, materialId: m.id, spoolId } : f,
          );
      }
      return {
        ...d,
        rolle: {
          materialId: m.id,
          spoolId,
          wert: d.rolle?.spoolId === spoolId ? d.rolle.wert : null,
        },
        filamente,
      };
    });
  };
  const rolleAnlegen = () => {
    if (!neueRolle) return;
    const m = data.materials.find((x) => x.id === neueRolle.materialId);
    if (!m || !(n(neueRolle.gramm) > 0))
      return info(
        tr("Angaben fehlen", "Details missing"),
        tr(
          "Bitte Material und Gramm auf der Rolle angeben.",
          "Please enter material and grams on the spool.",
        ),
      );
    const id = uid();
    // ausdrücklich vom Nutzer angelegt: fremde Rolle (gehört dem Kunden, bis der Auftrag bezahlt ist)
    saveMaterial({
      ...m,
      spools: [
        ...m.spools,
        {
          id,
          farbe: neueRolle.farbe.trim(),
          startGramm: n(neueRolle.gramm),
          restGramm: n(neueRolle.gramm),
          notiz: tr(
            `Rolle von ${draft.kunde || "Kunde"} als Bezahlung für Nr. ${draft.nr}`,
            `Spool from ${draft.kunde || "customer"} as payment for no. ${draft.nr}`,
          ),
          fremd: true,
        },
      ],
    });
    setNeueRolle(null);
    // nach dem Speichern steht die Rolle in data; Auswahl direkt setzen
    setDraft((d) => {
      let filamente = d.filamente.map((f) =>
        f.materialId === m.id && !f.spoolId ? { ...f, spoolId: id } : f,
      );
      if (!filamente.some((f) => f.spoolId === id)) {
        const leer = filamente.findIndex((f) => !f.materialId);
        if (leer >= 0)
          filamente = filamente.map((f, i) =>
            i === leer ? { ...f, materialId: m.id, spoolId: id } : f,
          );
      }
      return {
        ...d,
        rolle: { materialId: m.id, spoolId: id, wert: neueRolle.wert },
        filamente,
      };
    });
  };
  const setRabatt = (r: Partial<Rabatt> | null) =>
    setDraft((d) => ({
      ...d,
      rabatt:
        r === null
          ? null
          : ({ art: "prozent", wert: 0, ...(d.rabatt ?? {}), ...r } as Rabatt),
    }));

  // Düsen und Platte
  const teilOption = (t: (typeof data.teile)[number]) => {
    const l = laufzeit(t, data);
    const von = t.grenzeStunden
      ? tr(` von ${num(t.grenzeStunden)} h`, ` of ${num(t.grenzeStunden)} h`)
      : "";
    return {
      value: t.id,
      label: teilName(t),
      sub: `${num(l.stunden, 1)} h${von}${l.faellig ? tr(" · Wechsel fällig", " · replacement due") : ""}`,
    };
  };
  const duesenOpt = passend(data, "duese", draft.druckerId).map(teilOption);
  const plattenOpt = passend(data, "platte", draft.druckerId).map(teilOption);
  // Werkzeugwechsler: je benutztem Filament ein Werkzeug mit eigener Düse (Werkzeug 1 = Slot 1 …)
  const wz = werkzeuge(printer);
  const wzZeigen = Math.min(
    wz,
    Math.max(
      1,
      genutzt(draft.filamente).length,
      draft.duesen.filter(Boolean).length,
    ),
  );
  const duesenLabels = wz
    ? Array.from({ length: wzZeigen }, (_, i) =>
        tr(`Werkzeug ${i + 1}`, `Tool ${i + 1}`),
      )
    : duesenPlaetze(printer) === 2
      ? [tr("Hauptdüse", "Main nozzle"), tr("Nebendüse", "Second nozzle")]
      : [tr("Düse", "Nozzle")];
  const setDuese = (i: number, v: string) =>
    setDraft((d) => {
      const list = [...d.duesen];
      list[i] = v;
      return { ...d, duesen: list.filter((x, j) => x || j < i) };
    });
  const changePrinter = (id: string) =>
    setDraft((d) => ({ ...d, druckerId: id, ...vorschlag(data, id) }));

  // Kundenvorschläge
  const q = draft.kunde.trim().toLowerCase();
  const kundenTreffer = q
    ? data.kunden
        .filter(
          (k) => k.name.toLowerCase().includes(q) && k.name.toLowerCase() !== q,
        )
        .slice(0, 6)
    : [];
  const bekannt = data.kunden.find(
    (k) => k.id === draft.kundeId || k.name.toLowerCase() === q,
  );

  const setExtra = (i: number, patch: Partial<OrderExtra>) =>
    setDraft((d) => ({
      ...d,
      extras: d.extras.map((e, j) => (j === i ? { ...e, ...patch } : e)),
    }));
  const addExtra = () => {
    setDraft((d) => ({
      ...d,
      extras: [
        ...d.extras,
        {
          id: uid(),
          name: data.extraItems[0]?.name ?? "",
          menge: 1,
          preisAbweichend: null,
        },
      ],
    }));
    setExtraIdx(draft.extras.length);
  };
  const editing = extraIdx !== null ? draft.extras[extraIdx] : null;
  const editingKnown = editing
    ? data.extraItems.some((x) => x.name === editing.name)
    : false;
  const amsText = printer?.amsAnzahl
    ? tr(
        `${printer.amsAnzahl} AMS à 4 Slots`,
        `${printer.amsAnzahl} AMS with 4 slots each`,
      )
    : tr("ohne AMS", "no AMS");
  const neben = wz
    ? tr(
        ` · Werkzeugwechsler mit ${wz} Werkzeugen`,
        ` · toolchanger with ${wz} tools`,
      )
    : printer?.doppelDuese
      ? tr(" + Nebendüse", " + second nozzle")
      : "";
  const waehlen = tr("Wählen", "Choose");

  // Sammeldruck: mehrere Aufträge zusammen auf einer Platte
  const dd = druckDaten(draft, data);
  const gruppe = dd.gruppe;
  const sammelOptionen = [
    ...(data.sammeldrucke ?? []).map((g) => {
      const n0 = data.orders.filter(
        (o) => o.sammelId === g.id && o.id !== draft.id,
      ).length;
      return {
        value: g.id,
        label: g.name || tr("Sammeldruck", "Batch"),
        sub: tr(`${n0} weitere Aufträge`, `${n0} other orders`),
      };
    }),
    {
      value: NEU_SAMMEL,
      label: tr("+ Neuer Sammeldruck …", "+ New batch …"),
    },
  ];
  const sammelWaehlen = (v: string) => {
    if (v === NEU_SAMMEL) {
      const g = {
        id: uid(),
        name: tr(`Sammeldruck ab Nr. ${draft.nr}`, `Batch from no. ${draft.nr}`),
        stunden: draft.stunden,
        minuten: draft.minuten,
        platten: draft.platten,
      };
      saveSammeldruck(g);
      return set("sammelId", g.id);
    }
    set("sammelId", v || undefined);
  };
  const setGruppe = (patch: Partial<NonNullable<typeof gruppe>>) =>
    gruppe && saveSammeldruck({ ...gruppe, ...patch });
  // offene Aufträge mit demselben Material, die noch in keinem Sammeldruck sind
  const eigeneMat = new Set(
    genutzt(draft.filamente).map((f) => f.materialId),
  );
  const passendZumZusammenlegen = data.orders.filter(
    (o) =>
      o.id !== draft.id &&
      !o.archiv &&
      (o.status === "Angebot" || o.status === "Auftrag") &&
      o.sammelId !== draft.sammelId &&
      !o.frozen &&
      genutzt(o.filamente).some((f) => eigeneMat.has(f.materialId)),
  );

  // weitere Positionen
  const setPosten = (i: number, patch: Partial<Posten>) =>
    setDraft((d) => ({
      ...d,
      posten: (d.posten ?? []).map((p, j) => (j === i ? { ...p, ...patch } : p)),
    }));
  const rechnung = gueltigeRechnung(draft);
  const gebuehren = data.settings.gebuehren ?? [];

  return (
    <>
      <Stack.Screen
        options={{
          title: isNew
            ? tr("Neuer Auftrag", "New order")
            : tr(`Auftrag ${draft.nr}`, `Order ${draft.nr}`),
          headerLeft: () => (
            <HeaderButton
              title={tr("Abbrechen", "Cancel")}
              onPress={() => router.back()}
            />
          ),
          headerRight: () => (
            <HeaderButton title={tr("Sichern", "Save")} onPress={save} />
          ),
        }}
      />
      <Screen>
        {hinweis ? (
          <Banner
            tone="info"
            text={`${tr("Aus dem Slicer übernommen. Bitte prüfen:", "Imported from the slicer. Please check:")}\n${hinweis}`}
          />
        ) : null}

        {rechnung ? (
          <Banner
            tone="info"
            text={tr(
              `Rechnung ${rechnung.nr} vom ${date(rechnung.datum)} ist ausgestellt und bleibt so, wie sie ist. Änderungen hier landen erst auf einer neuen Rechnung, dafür die alte im Auftrag stornieren.`,
              `Invoice ${rechnung.nr} of ${date(rechnung.datum)} is issued and stays as it is. Changes here only appear on a new invoice; cancel the old one in the order first.`,
            )}
          />
        ) : null}

        {/* Live-Vorschau */}
        <View style={styles.preview}>
          <View>
            <Text style={styles.previewLabel}>
              {tr("Preisvorschlag", "Suggested price")}
            </Text>
            <Text style={[styles.previewValue, !ok && { color: C.text3 }]}>
              {ok ? eur(r.preisVorschlag) : "–"}
            </Text>
            {ok && mindestpreisGreift(r) ? (
              <Text style={styles.previewHint}>
                {tr(
                  `berechnet ${eur(r.preisBerechnet!)} · auf Mindestpreis angehoben`,
                  `calculated ${eur(r.preisBerechnet!)} · raised to the minimum price`,
                )}
              </Text>
            ) : null}
            {ok && n(r.rabatt) > 0 ? (
              <Text style={styles.previewHint}>
                {tr(
                  `${rabattText(draft.rabatt)}: −${eur(n(r.rabatt))} → ${eur(r.preisVorschlag - n(r.rabatt))}`,
                  `${rabattText(draft.rabatt)}: −${eur(n(r.rabatt))} → ${eur(r.preisVorschlag - n(r.rabatt))}`,
                )}
              </Text>
            ) : null}
            {ok && n(r.anrechnung) > 0 ? (
              <Text style={styles.previewHint}>
                {tr(
                  `Rolle verrechnet: −${eur(n(r.anrechnung))} → Kunde zahlt ${eur(r.preisGueltig)}`,
                  `Spool settled: −${eur(n(r.anrechnung))} → customer pays ${eur(r.preisGueltig)}`,
                )}
              </Text>
            ) : null}
            {ok && n(r.staffel) > 0 ? (
              <Text style={styles.previewHint}>
                {tr(
                  `Staffelpreis ${pct(n(r.staffelAnteil))}: −${eur(n(r.staffel))}`,
                  `Volume price ${pct(n(r.staffelAnteil))}: −${eur(n(r.staffel))}`,
                )}
              </Text>
            ) : null}
            {ok && n(r.gebuehr) > 0 ? (
              <Text style={styles.previewHint}>
                {tr(
                  `Gebühr ${r.gebuehrName ?? ""}: ${eur(n(r.gebuehr))} (Geldausgabe)`,
                  `Fee ${r.gebuehrName ?? ""}: ${eur(n(r.gebuehr))} (cash cost)`,
                )}
              </Text>
            ) : null}
            {ok && n(r.mwstSatz) > 0 ? (
              <Text style={styles.previewHint}>
                {tr(
                  `netto · ${eur(mitMwst(r.preisVorschlag, r.mwstSatz).brutto)} brutto`,
                  `net · ${eur(mitMwst(r.preisVorschlag, r.mwstSatz).brutto)} gross`,
                )}
              </Text>
            ) : null}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.previewLabel}>
              {ok ? tr("Selbstkosten", "Cost") : tr("Prüfung", "Check")}
            </Text>
            <Text style={[styles.previewSmall, !ok && { color: C.yellow }]}>
              {ok ? eur(r.selbstkosten) : r.pruefung}
            </Text>
          </View>
        </View>

        <Section title={tr("Allgemein", "General")}>
          <Card>
            <TextField
              label={tr("Teil / Auftrag", "Part / job")}
              value={draft.teil}
              onChange={(v) => set("teil", v)}
              placeholder={tr("z. B. Handyhalter", "e.g. phone stand")}
            />
            <TextField
              label={tr("Kunde", "Customer")}
              value={draft.kunde}
              onChange={(v) =>
                setDraft((d) => ({ ...d, kunde: v, kundeId: "" }))
              }
              placeholder={tr("Name", "Name")}
            />
            <DateField
              label={tr("Datum", "Date")}
              value={draft.datum}
              onChange={(v) => set("datum", v)}
            />
            <SelectField
              label={tr("Status", "Status")}
              value={draft.status}
              options={STATUS.map((s) => ({ value: s, label: anzeige(s) }))}
              onChange={(v) => set("status", v as Order["status"])}
            />
            {draft.status === "Bezahlt" ? (
              <DateField
                label={tr("Bezahlt am", "Paid on")}
                value={draft.bezahltAm}
                onChange={(v) => set("bezahltAm", v)}
              />
            ) : null}
          </Card>
        </Section>

        {kundenTreffer.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: -S.md }}
            contentContainerStyle={{ gap: S.sm }}
          >
            {kundenTreffer.map((k) => (
              <Pressable
                key={k.id}
                onPress={() =>
                  setDraft((d) => ({ ...d, kunde: k.name, kundeId: k.id }))
                }
                style={styles.chip}
              >
                <Text style={styles.chipText}>{k.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : q && !bekannt ? (
          <Text style={[styles.hint, { marginTop: -S.md }]}>
            {tr(
              "Neuer Kunde, wird beim Sichern im Kundenstamm angelegt.",
              "New customer, will be added to your customers when you save.",
            )}
          </Text>
        ) : null}

        <Section title={tr("Drucker", "Printer")}>
          <Card>
            <SelectField
              label={tr("Drucker", "Printer")}
              value={draft.druckerId}
              options={printerOptions}
              onChange={changePrinter}
            />
            {duesenLabels.map((l, i) => (
              <SelectField
                key={l}
                label={l}
                value={draft.duesen[i] ?? ""}
                options={duesenOpt}
                onChange={(v) => setDuese(i, v)}
                allowEmpty={tr("Keine Angabe", "Not specified")}
                placeholder={
                  duesenOpt.length
                    ? waehlen
                    : tr("Keine Düse angelegt", "No nozzle set up")
                }
              />
            ))}
            <SelectField
              label={tr("Druckplatte", "Build plate")}
              value={draft.platteId}
              options={plattenOpt}
              onChange={(v) => set("platteId", v)}
              allowEmpty={tr("Keine Angabe", "Not specified")}
              placeholder={
                plattenOpt.length
                  ? waehlen
                  : tr("Keine Platte angelegt", "No plate set up")
              }
            />
          </Card>
        </Section>

        <Section
          title={tr(
            `Filament · ${draft.filamente.length} von ${maxSlots}`,
            `Filament · ${draft.filamente.length} of ${maxSlots}`,
          )}
          right={
            <View style={{ flexDirection: "row", gap: S.sm }}>
              <Button
                title={tr("+ Aus Datei", "+ From file")}
                kind="ghost"
                small
                onPress={ausDatei}
              />
              {draft.filamente.length < maxSlots ? (
                <Button
                  title="+ Filament"
                  kind="ghost"
                  small
                  onPress={addFil}
                />
              ) : null}
            </View>
          }
          footer={tr(
            `${printer?.name ?? "Drucker"}: ${maxSlots} Filamente gleichzeitig (${amsText}${neben}). Gramm aus dem Slicer, inkl. Spülverlust und Stützen. „+ Aus Datei“ nimmt die Filamente einer geslicten Datei dazu und wählt vorhandene Rollen nach Farbe, neue Rollen werden dabei nie angelegt.`,
            `${printer?.name ?? "Printer"}: ${maxSlots} filaments at once (${amsText}${neben}). Grams from the slicer, including purge and supports. “+ From file” adds the filaments of a sliced file and picks existing spools by colour, it never creates new spools.`,
          )}
        >
          {draft.filamente.map((f, i) => {
            const sp = spoolOptions(f.materialId, f.spoolId);
            const mat = data.materials.find((x) => x.id === f.materialId);
            return (
              <Card key={i}>
                <SelectField
                  label={`Slot ${i + 1}`}
                  value={f.materialId}
                  swatch={
                    mat ? spulenHex(mat, slotSpule(mat, f.spoolId)) : undefined
                  }
                  options={matOptions}
                  onChange={(v) =>
                    v ? setFil(i, { materialId: v, spoolId: "" }) : removeFil(i)
                  }
                  allowEmpty={
                    draft.filamente.length > 1
                      ? tr("Slot entfernen", "Remove slot")
                      : undefined
                  }
                  placeholder={tr("Material wählen", "Choose material")}
                />
                {sp.length ? (
                  <SelectField
                    label={tr("Spule", "Spool")}
                    value={f.spoolId}
                    options={sp}
                    onChange={(v) => setFil(i, { spoolId: v })}
                    allowEmpty={tr("Automatisch", "Automatic")}
                    placeholder={tr("Automatisch", "Automatic")}
                  />
                ) : null}
                <NumField
                  label={tr("Gramm", "Grams")}
                  value={f.gramm}
                  onChange={(v) => setFil(i, { gramm: v })}
                  unit="g"
                />
                {f.ams ? <Row label="AMS" value={f.ams} tone="muted" /> : null}
                {f.materialId ||
                n(f.gramm) > 0 ||
                draft.filamente.length > 1 ? (
                  <View style={{ padding: S.sm, alignItems: "flex-end" }}>
                    <Button
                      title={tr("Filament entfernen", "Remove filament")}
                      kind="ghost"
                      small
                      onPress={() => removeFil(i)}
                    />
                  </View>
                ) : null}
              </Card>
            );
          })}
          {desktop?.ams && draft.druckerId ? (
            <Button
              title={tr("Mit AMS abgleichen", "Compare with AMS")}
              kind="secondary"
              small
              onPress={amsAbfragen}
            />
          ) : null}
          {draft.filamente.length > maxSlots ? (
            <Banner
              text={tr(
                `Mehr Filamente als der Drucker gleichzeitig kann (${maxSlots}).`,
                `More filaments than the printer can handle at once (${maxSlots}).`,
              )}
            />
          ) : null}
        </Section>

        <Section
          title={tr("Druck", "Print")}
          footer={
            gruppe
              ? tr(
                  "Druckzeit und Platten kommen aus dem Sammeldruck unten.",
                  "Print time and plates come from the batch below.",
                )
              : tr(
                  "Zeit ist die Summe über alle Platten (aus dem Slicer).",
                  "Time is the total for all plates (from the slicer).",
                )
          }
        >
          <Card>
            {gruppe ? null : (
              <NumField
                label={tr("Druckzeit Stunden", "Print time hours")}
                value={draft.stunden}
                onChange={(v) => set("stunden", v)}
                unit="h"
              />
            )}
            {gruppe ? null : (
              <NumField
                label={tr("Druckzeit Minuten", "Print time minutes")}
                value={draft.minuten}
                onChange={(v) => set("minuten", v)}
                unit="min"
              />
            )}
            <NumField
              label={tr("Stück", "Quantity")}
              value={draft.stueck}
              onChange={(v) => set("stueck", v)}
              placeholder="1"
            />
            {gruppe ? null : (
              <NumField
                label={tr("Druckplatten", "Plates")}
                value={draft.platten}
                onChange={(v) => set("platten", v)}
                placeholder="1"
              />
            )}
          </Card>
        </Section>

        {fSammel ? (
          <Section
            title={tr("Sammeldruck", "Batch print")}
            footer={tr(
              "Mehrere Aufträge zusammen auf einer Platte (bauraumorientiert). Die Rüstzeit wird gleichmäßig verteilt, die Druckzeit nach dem Gewicht der Teile. Zeit und Platten gelten für den ganzen Sammeldruck und werden sofort für alle Aufträge darin übernommen.",
              "Several orders together on one plate. Setup time is split evenly, print time by the weight of the parts. Time and plates apply to the whole batch and are saved for all its orders right away.",
            )}
          >
            <Card>
              <SelectField
                label={tr("Sammeldruck", "Batch")}
                value={draft.sammelId ?? ""}
                options={sammelOptionen}
                onChange={sammelWaehlen}
                allowEmpty={tr("Einzeln drucken", "Print on its own")}
                placeholder={tr("Einzeln drucken", "Print on its own")}
              />
              {gruppe ? (
                <TextField
                  label="Name"
                  value={gruppe.name}
                  onChange={(v) => setGruppe({ name: v })}
                />
              ) : null}
              {gruppe ? (
                <NumField
                  key={`gs${gruppe.id}`}
                  label={tr("Druckzeit gesamt Stunden", "Total print time hours")}
                  value={gruppe.stunden}
                  onChange={(v) => setGruppe({ stunden: v })}
                  unit="h"
                />
              ) : null}
              {gruppe ? (
                <NumField
                  key={`gm${gruppe.id}`}
                  label={tr("Druckzeit gesamt Minuten", "Total print time minutes")}
                  value={gruppe.minuten}
                  onChange={(v) => setGruppe({ minuten: v })}
                  unit="min"
                />
              ) : null}
              {gruppe ? (
                <NumField
                  key={`gp${gruppe.id}`}
                  label={tr("Druckplatten gesamt", "Total plates")}
                  value={gruppe.platten}
                  onChange={(v) => setGruppe({ platten: v })}
                  placeholder="1"
                />
              ) : null}
              {gruppe ? (
                <Row
                  label={tr(
                    `Anteil dieses Auftrags: ${pct(dd.anteil ?? 1)}`,
                    `Share of this order: ${pct(dd.anteil ?? 1)}`,
                  )}
                  sub={tr(
                    `${hours(dd.druckH)} Druckzeit nach Gewicht · Rüsten 1/${dd.mitglieder} · ${dd.mitglieder} Aufträge`,
                    `${hours(dd.druckH)} print time by weight · setup 1/${dd.mitglieder} · ${dd.mitglieder} orders`,
                  )}
                  tone="muted"
                />
              ) : null}
            </Card>
            {passendZumZusammenlegen.length ? (
              <Card>
                <Row
                  label={tr(
                    "Offene Aufträge mit gleichem Material",
                    "Open orders with the same material",
                  )}
                  sub={
                    gruppe
                      ? tr(
                          "Antippen nimmt den Auftrag in diesen Sammeldruck",
                          "Tap to add the order to this batch",
                        )
                      : tr(
                          "Erst oben einen Sammeldruck wählen oder anlegen",
                          "First choose or create a batch above",
                        )
                  }
                  tone="muted"
                />
                {passendZumZusammenlegen.slice(0, 8).map((o) => (
                  <Row
                    key={o.id}
                    label={tr(`Nr. ${o.nr} · ${o.teil || "ohne Bezeichnung"}`, `No. ${o.nr} · ${o.teil || "untitled"}`)}
                    sub={[o.kunde, o.sammelId ? tr("in anderem Sammeldruck", "in another batch") : ""].filter(Boolean).join(" · ") || undefined}
                    value={gruppe ? tr("+ dazu", "+ add") : ""}
                    tone="accent"
                    onPress={
                      gruppe
                        ? () => saveOrder({ ...o, sammelId: gruppe.id })
                        : undefined
                    }
                  />
                ))}
              </Card>
            ) : null}
          </Section>
        ) : null}

        {warnungen.map((w, i) => (
          <View key={i} style={{ gap: S.sm, marginTop: -S.md }}>
            <Banner
              tone={w.soft ? "info" : "warn"}
              text={w.text}
              onPress={() => oeffne(w)}
              hint={tr(`Öffnet ${w.name}`, `Opens ${w.name}`)}
            />
            {!w.soft && w.link ? (
              <Button
                title={tr("Nachkaufen ↗", "Buy more ↗")}
                kind="secondary"
                small
                onPress={() => openLink(w.link!)}
              />
            ) : null}
          </View>
        ))}

        <Section title={tr("Arbeit", "Labour")}>
          <Card>
            <NumField
              label={tr("Nacharbeit", "Post-processing")}
              value={draft.nacharbeitMin}
              onChange={(v) => set("nacharbeitMin", v)}
              unit="min"
            />
            <NumField
              label={tr("Konstruktion", "Design (CAD)")}
              value={draft.konstruktionH}
              onChange={(v) => set("konstruktionH", v)}
              unit="h"
            />
          </Card>
        </Section>

        <Section
          title="Extras"
          right={
            <Button title="+ Extra" kind="ghost" small onPress={addExtra} />
          }
        >
          <Card>
            {draft.extras.length === 0 ? (
              <Row
                label={tr("Keine Extras", "No extras")}
                sub={tr(
                  "Zukaufteile wie Gewindeeinsätze, Magnete, Verpackung",
                  "Bought-in parts like threaded inserts, magnets, packaging",
                )}
                tone="muted"
              />
            ) : null}
            {draft.extras.map((e, i) => {
              const line = r.extras[i];
              return (
                <Row
                  key={e.id}
                  label={e.name || tr("Ohne Namen", "Unnamed")}
                  sub={
                    line?.ok
                      ? tr(
                          `${num(line.menge)} × ${eur(line.einkaufStueck)} Einkauf`,
                          `${num(line.menge)} × ${eur(line.einkaufStueck)} purchase`,
                        )
                      : tr("Preis fehlt", "Price missing")
                  }
                  value={line?.ok ? eur(line.verkaufSumme) : ""}
                  chevron
                  onPress={() => setExtraIdx(i)}
                />
              );
            })}
          </Card>
        </Section>

        <Section
          title={tr("Preis", "Price")}
          footer={tr(
            "Aufschlag leer = Standard aus den Einstellungen. Rabatt gilt auf den Preisvorschlag (nicht auf den Versand) und steht als eigene Zeile auf Angebot und Rechnung. Vereinbarter Preis überschreibt den Vorschlag (inkl. Versand), ein Rabatt zählt dann nicht.",
            "Empty markup = default from settings. The discount applies to the suggested price (not to shipping) and appears as its own line on quote and invoice. Agreed price overrides the suggestion (including shipping), a discount is then ignored.",
          )}
        >
          <Card>
            <NumField
              label={tr("Versand", "Shipping")}
              value={draft.versand}
              onChange={(v) => set("versand", v)}
              unit={cur()}
            />
            <PctField
              label={tr("Aufschlag", "Markup")}
              value={draft.aufschlag}
              onChange={(v) => set("aufschlag", v)}
              placeholder={num(data.settings.aufschlag * 100)}
            />
            <SelectField
              label={tr("Rabatt", "Discount")}
              value={draft.rabatt?.art ?? ""}
              options={[
                { value: "prozent", label: tr("Prozent", "Percent") },
                { value: "betrag", label: tr("Betrag", "Amount") },
              ]}
              onChange={(v) =>
                setRabatt(v ? { art: v as Rabatt["art"], wert: 0 } : null)
              }
              allowEmpty={tr("Kein Rabatt", "No discount")}
              placeholder={tr("Kein Rabatt", "No discount")}
            />
            {draft.rabatt?.art === "prozent" ? (
              <PctField
                key="rp"
                label={tr("Rabatt in Prozent", "Discount percent")}
                value={draft.rabatt.wert || null}
                onChange={(v) => setRabatt({ wert: v ?? 0 })}
              />
            ) : null}
            {draft.rabatt?.art === "betrag" ? (
              <NumField
                key="rb"
                label={tr("Rabatt als Betrag", "Discount amount")}
                value={draft.rabatt.wert || null}
                onChange={(v) => setRabatt({ wert: v ?? 0 })}
                unit={cur()}
              />
            ) : null}
            {draft.rabatt && typeof draft.vereinbart === "number" ? (
              <Row
                label={tr(
                  "Rabatt zählt nicht, weil ein Preis vereinbart ist",
                  "Discount ignored because a price is agreed",
                )}
                tone="muted"
              />
            ) : null}
            {fEil ? (
              <Row
                label={tr("Eilauftrag", "Rush order")}
                sub={
                  typeof draft.eilZuschlag === "number"
                    ? tr(
                        `Zuschlag ${pct(draft.eilZuschlag)} auf den Druck`,
                        `Surcharge ${pct(draft.eilZuschlag)} on the print`,
                      )
                    : undefined
                }
                value={
                  <Schalter
                    value={typeof draft.eilZuschlag === "number"}
                    onChange={(v) =>
                      set(
                        "eilZuschlag",
                        v ? (data.settings.eilZuschlag ?? 0.25) : null,
                      )
                    }
                  />
                }
              />
            ) : null}
            {fEil && typeof draft.eilZuschlag === "number" ? (
              <PctField
                key="eil"
                label={tr("Dringlichkeitszuschlag", "Rush surcharge")}
                value={draft.eilZuschlag}
                onChange={(v) => set("eilZuschlag", v ?? 0)}
              />
            ) : null}
            {fEil ? (
              <Row
                label={tr("Belegungskosten", "Occupancy fee")}
                sub={tr(
                  "fester Betrag fürs Belegen des Druckers",
                  "fixed amount for occupying the printer",
                )}
                value={
                  <Schalter
                    value={typeof draft.belegung === "number"}
                    onChange={(v) =>
                      set("belegung", v ? (data.settings.belegung ?? 0) : null)
                    }
                  />
                }
              />
            ) : null}
            {fEil && typeof draft.belegung === "number" ? (
              <NumField
                key="bel"
                label={tr("Betrag Belegung", "Occupancy amount")}
                value={draft.belegung}
                onChange={(v) => set("belegung", v ?? 0)}
                unit={cur()}
              />
            ) : null}
            {fGebuehren ? (
              <SelectField
                label={tr("Verkauf über", "Sold via")}
                value={draft.gebuehrId ?? ""}
                options={gebuehren.map((g) => ({
                  value: g.id,
                  label: g.name || tr("Ohne Namen", "Unnamed"),
                  sub: gebuehrText(g),
                }))}
                onChange={(v) => set("gebuehrId", v || undefined)}
                allowEmpty={tr("Direkt, ohne Gebühr", "Direct, no fee")}
                placeholder={
                  gebuehren.length
                    ? tr("Direkt, ohne Gebühr", "Direct, no fee")
                    : tr("Gebühren in den Einstellungen", "Fees in settings")
                }
              />
            ) : null}
            <NumField
              label={tr("Vereinbarter Preis", "Agreed price")}
              value={draft.vereinbart}
              onChange={(v) => set("vereinbart", v)}
              unit={cur()}
              placeholder={
                ok
                  ? num(r.preisVorschlag - n(r.rabatt) + (draft.versand ?? 0))
                  : "–"
              }
            />
          </Card>
        </Section>

        {fPosten || draft.posten?.length ? (
          <Section
            title={tr("Weitere Positionen", "Further line items")}
            right={
              <Button
                title={tr("+ Position", "+ Line item")}
                kind="ghost"
                small
                onPress={() =>
                  setDraft((d) => ({
                    ...d,
                    posten: [
                      ...(d.posten ?? []),
                      { id: uid(), text: "", menge: 1, preis: null, einkauf: null },
                    ],
                  }))
                }
              />
            }
            footer={tr(
              "Eigene Zeilen auf Angebot und Rechnung, z. B. Montage, Konstruktion pauschal oder ein zugekauftes Teil. Preis netto je Stück, ohne Aufschlag. Einkauf zählt als Geldausgabe.",
              "Own lines on quote and invoice, e.g. assembly, a design flat fee or a bought-in part. Net price per piece, no markup. Purchase counts as a cash cost.",
            )}
          >
            {(draft.posten ?? []).length === 0 ? (
              <Card>
                <Row
                  label={tr("Keine weiteren Positionen", "No further line items")}
                  tone="muted"
                />
              </Card>
            ) : null}
            {(draft.posten ?? []).map((p, i) => (
              <Card key={p.id}>
                <TextField
                  label={tr("Bezeichnung", "Description")}
                  value={p.text}
                  onChange={(v) => setPosten(i, { text: v })}
                  placeholder={tr("z. B. Montage", "e.g. assembly")}
                />
                <NumField
                  key={`pm${p.id}`}
                  label={tr("Menge", "Quantity")}
                  value={p.menge}
                  onChange={(v) => setPosten(i, { menge: v })}
                  placeholder="1"
                />
                <NumField
                  key={`pp${p.id}`}
                  label={tr("Preis je Stück", "Price each")}
                  value={p.preis}
                  onChange={(v) => setPosten(i, { preis: v })}
                  unit={cur()}
                />
                <NumField
                  key={`pe${p.id}`}
                  label={tr("Einkauf je Stück", "Purchase each")}
                  sub={tr("optional", "optional")}
                  value={p.einkauf}
                  onChange={(v) => setPosten(i, { einkauf: v })}
                  unit={cur()}
                />
                <Row
                  label={tr("Position entfernen", "Remove line item")}
                  tone="red"
                  onPress={() =>
                    setDraft((d) => ({
                      ...d,
                      posten: (d.posten ?? []).filter((_, j) => j !== i),
                    }))
                  }
                />
              </Card>
            ))}
          </Section>
        ) : null}

        {data.settings.rollenBezahlung || draft.rolle ? (
          <Section
            title={tr("Bezahlung", "Payment")}
            footer={tr(
              "Mit Filamentrolle: Der Kunde bestellt bzw. stellt eine Rolle, du druckst damit und behältst den Rest. Das Filament von der Rolle kostet dich nichts, der Wert des Rests wird mit dem Preis verrechnet und zählt als Einnahme. Bis „Bezahlt“ ist die Rolle eine fremde, danach deine.",
              "With a filament spool: the customer orders or supplies a spool, you print with it and keep the rest. The filament from the spool costs you nothing, the value of the rest is settled against the price and counts as income. Until “Paid” the spool is third-party, afterwards it is yours.",
            )}
          >
            <Card>
              <SelectField
                label={tr("Bezahlung", "Payment")}
                value={draft.rolle ? "rolle" : "geld"}
                options={[
                  { value: "geld", label: tr("Geld", "Money") },
                  {
                    value: "rolle",
                    label: tr(
                      "Filamentrolle (Rest bleibt bei mir)",
                      "Filament spool (I keep the rest)",
                    ),
                  },
                ]}
                onChange={(v) =>
                  v === "rolle"
                    ? set(
                        "rolle",
                        draft.rolle ?? {
                          materialId: "",
                          spoolId: "",
                          wert: null,
                        },
                      )
                    : set("rolle", null)
                }
              />
              {draft.rolle ? (
                <SelectField
                  label={tr("Rolle", "Spool")}
                  value={draft.rolle.spoolId}
                  options={rollenOptionen}
                  onChange={rolleWaehlen}
                  placeholder={tr("Rolle wählen", "Choose spool")}
                />
              ) : null}
              {draft.rolle && rolle ? (
                <NumField
                  key={`rw${draft.rolle.spoolId}`}
                  label={tr("Kaufpreis der Rolle", "Price of the spool")}
                  sub={tr(
                    `für ${num(rolle.start, 0)} g, leer = Materialpreis`,
                    `for ${num(rolle.start, 0)} g, empty = material price`,
                  )}
                  value={draft.rolle.wert}
                  onChange={(v) =>
                    setDraft((d) =>
                      d.rolle ? { ...d, rolle: { ...d.rolle, wert: v } } : d,
                    )
                  }
                  unit={cur()}
                  placeholder={
                    kgPreis(rolle.m) !== null
                      ? num((kgPreis(rolle.m)! * rolle.start) / 1000, 2)
                      : "–"
                  }
                />
              ) : null}
              {draft.rolle && rolle ? (
                <Row
                  label={tr(
                    `Rest nach dem Druck ca. ${num(rolle.rest, 0)} g`,
                    `Left after printing approx. ${num(rolle.rest, 0)} g`,
                  )}
                  sub={
                    rolle.verbraucht > 0
                      ? typeof draft.vereinbart === "number"
                        ? tr(
                            `${num(rolle.verbraucht, 0)} g für diesen Auftrag, Preis vereinbart: Rest zählt zusätzlich als Einnahme`,
                            `${num(rolle.verbraucht, 0)} g for this order, agreed price: the rest counts as extra income`,
                          )
                        : tr(
                            `${num(rolle.verbraucht, 0)} g für diesen Auftrag${ok ? `, verrechnet ${eur(n(r.anrechnung))}` : ""}`,
                            `${num(rolle.verbraucht, 0)} g for this order${ok ? `, settled ${eur(n(r.anrechnung))}` : ""}`,
                          )
                      : tr(
                          "Diese Rolle ist noch in keiner Filamentzeile gewählt",
                          "This spool is not chosen in any filament row yet",
                        )
                  }
                  value={ok ? eur(n(r.sachwert)) : "–"}
                  tone={rolle.verbraucht > 0 ? "green" : "red"}
                />
              ) : null}
            </Card>
          </Section>
        ) : null}

        <Section title={tr("Notiz", "Note")}>
          <Card>
            <TextField
              label=""
              value={draft.notiz}
              onChange={(v) => set("notiz", v)}
              placeholder={tr("Notiz", "Note")}
              multiline
            />
          </Card>
        </Section>

        <Button title={tr("Sichern", "Save")} onPress={save} />
      </Screen>

      <Sheet
        visible={editing !== null}
        title="Extra"
        onClose={() => setExtraIdx(null)}
      >
        {editing && extraIdx !== null ? (
          <View style={{ gap: S.xl }}>
            <Card>
              <SelectField
                label="Extra"
                value={editingKnown ? editing.name : FREI}
                options={[
                  ...data.extraItems.map((x) => {
                    const ek = extraEinkaufStueck(x);
                    return {
                      value: x.name,
                      label: x.name,
                      sub:
                        ek === null
                          ? tr("kein Preis hinterlegt", "no price set")
                          : tr(`${eur(ek, 4)} je Stück`, `${eur(ek, 4)} each`),
                    };
                  }),
                  {
                    value: FREI,
                    label: tr("Frei eingeben …", "Enter manually …"),
                  },
                ]}
                onChange={(v) =>
                  setExtra(extraIdx, { name: v === FREI ? "" : v })
                }
              />
              {!editingKnown ? (
                <TextField
                  label={tr("Bezeichnung", "Name")}
                  value={editing.name}
                  onChange={(v) => setExtra(extraIdx, { name: v })}
                  placeholder={tr("z. B. LED-Streifen", "e.g. LED strip")}
                />
              ) : null}
              <NumField
                key={`m${editing.id}`}
                label={tr("Menge", "Quantity")}
                value={editing.menge}
                onChange={(v) => setExtra(extraIdx, { menge: v })}
                placeholder="1"
              />
              <NumField
                key={`p${editing.id}`}
                label={tr("Einkauf je Stück", "Purchase price each")}
                sub={
                  editingKnown
                    ? tr(
                        "leer = Preis aus Extraliste",
                        "empty = price from extras list",
                      )
                    : tr(
                        "Pflicht bei freien Extras",
                        "required for manual extras",
                      )
                }
                value={editing.preisAbweichend}
                onChange={(v) => setExtra(extraIdx, { preisAbweichend: v })}
                unit={cur()}
              />
            </Card>
            <Button
              title={tr("Extra entfernen", "Remove extra")}
              kind="danger"
              onPress={() => {
                const i = extraIdx;
                setExtraIdx(null);
                setDraft((d) => ({
                  ...d,
                  extras: d.extras.filter((_, j) => j !== i),
                }));
              }}
            />
          </View>
        ) : null}
      </Sheet>

      <Sheet
        visible={neueRolle !== null}
        title={tr("Rolle des Kunden", "Customer’s spool")}
        onClose={() => setNeueRolle(null)}
      >
        {neueRolle ? (
          <View style={{ gap: S.xl }}>
            <Card>
              <SelectField
                label="Material"
                value={neueRolle.materialId}
                options={matOptions}
                onChange={(v) => setNeueRolle({ ...neueRolle, materialId: v })}
                placeholder={tr("Material wählen", "Choose material")}
              />
              <TextField
                label={tr("Farbe", "Colour")}
                value={neueRolle.farbe}
                onChange={(v) => setNeueRolle({ ...neueRolle, farbe: v })}
                placeholder={tr("z. B. Schwarz", "e.g. Black")}
              />
              <NumField
                label={tr("Filament auf der Rolle", "Filament on the spool")}
                value={neueRolle.gramm}
                onChange={(v) => setNeueRolle({ ...neueRolle, gramm: v })}
                unit="g"
              />
              <NumField
                label={tr("Kaufpreis der Rolle", "Price of the spool")}
                sub={tr("leer = Materialpreis", "empty = material price")}
                value={neueRolle.wert}
                onChange={(v) => setNeueRolle({ ...neueRolle, wert: v })}
                unit={cur()}
              />
            </Card>
            <Button
              title={tr("Rolle anlegen", "Add spool")}
              onPress={rolleAnlegen}
            />
            <Text style={styles.hint}>
              {tr(
                "Die Rolle steht danach beim Material als fremde Rolle, zählt nicht zu deinem Bestand und wird mit „Bezahlt“ zu deiner eigenen.",
                "The spool then appears under the material as a third-party spool, does not count towards your stock and becomes yours with “Paid”.",
              )}
            </Text>
          </View>
        ) : null}
      </Sheet>

      <Sheet
        visible={amsStand !== null}
        title={tr("Abgleich mit dem AMS", "Compare with the AMS")}
        onClose={() => setAmsStand(null)}
      >
        <View style={{ gap: S.xl }}>
          {amsStand?.laeuft ? (
            <Banner
              tone="info"
              text={tr("Frage den Drucker …", "Asking the printer …")}
            />
          ) : null}
          {amsStand?.fehler ? (
            <Banner
              text={`${amsStand.fehler}\n${tr("Verbindung einrichten: Stammdaten → Drucker → Bambu-Drucker im Netz.", "Set up the connection: Master data → Printer → Bambu printer on the network.")}`}
            />
          ) : null}
          {abgleich ? (
            <>
              <Card>
                {abgleich.treffer.map((t) => {
                  const f = draft.filamente[t.index];
                  const m = data.materials.find((x) => x.id === f?.materialId);
                  if (!m) return null;
                  const tx = trefferText(t);
                  return (
                    <Row
                      key={t.index}
                      left={<Swatch hex={t.hex ? [t.hex] : null} />}
                      label={`Slot ${t.index + 1} · ${m.name}`}
                      sub={tx.text}
                      value={
                        t.slot ? (
                          <Swatch hex={t.slot.hex ? [t.slot.hex] : null} />
                        ) : undefined
                      }
                      tone={tx.ok ? "green" : "red"}
                    />
                  );
                })}
              </Card>
              {abgleich.frei.length ? (
                <Section
                  title={tr(
                    "Geladen, aber nicht im Auftrag",
                    "Loaded but not in the order",
                  )}
                >
                  <Card>
                    {abgleich.frei.map((x) => (
                      <Row
                        key={`${x.ams}-${x.slot}`}
                        left={<Swatch hex={x.hex ? [x.hex] : null} />}
                        label={slotName(x)}
                        sub={slotText(x)}
                        tone="muted"
                      />
                    ))}
                  </Card>
                </Section>
              ) : null}
              <Button
                title={tr("AMS-Plätze übernehmen", "Apply AMS slots")}
                onPress={amsUebernehmen}
              />
              <Text style={styles.hint}>
                {tr(
                  "Merkt sich den AMS-Platz je Filament und wählt, falls vorhanden, deine Rolle in der Farbe, die im AMS steckt. Es wird keine Rolle angelegt.",
                  "Remembers the AMS slot per filament and, if available, picks your spool in the colour loaded in the AMS. No spool is created.",
                )}
              </Text>
            </>
          ) : null}
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  preview: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    backgroundColor: C.card,
    borderRadius: R.lg,
    padding: S.lg,
    borderWidth: 1,
    borderColor: C.accentSoft,
  },
  previewLabel: { color: C.text3, fontSize: 12 },
  previewHint: { color: C.text3, fontSize: 12, marginTop: 2 },
  previewValue: {
    color: C.accent,
    fontSize: 28,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  chip: {
    paddingHorizontal: S.md,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  chipText: { color: C.text, fontSize: 14 },
  hint: { color: C.text3, fontSize: 13, paddingHorizontal: S.xs },
  previewSmall: {
    color: C.text,
    fontSize: 16,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    marginTop: 2,
  },
});
