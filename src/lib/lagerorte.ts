// Lagerorte mit Unterordnung. Der Name eines Orts ist sein ganzer Pfad ("Regal › Fach 1"):
// so bleibt das Datenformat gleich und "Fach 1" darf es in jedem Regal geben.

export const TRENNER = ' › ';

export const teile = (ort: string) => ort.split(TRENNER);
export const kurzName = (ort: string) => teile(ort).pop()!;
export const elternOrt = (ort: string) => teile(ort).slice(0, -1).join(TRENNER);
export const ortName = (eltern: string, name: string) => (eltern ? `${eltern}${TRENNER}${name}` : name);
/** Liegt `ort` im Ort `in_` (oder ist er es selbst)? */
export const liegtIn = (ort: string, in_: string) => ort === in_ || ort.startsWith(in_ + TRENNER);

/** In Baumreihenfolge: jeder Unterort direkt nach seinem übergeordneten Ort, Geschwister in Anlage-Reihenfolge */
export function sortiert(orte: string[]): string[] {
  const rang = (ort: string) => teile(ort).map((_, i, t) => orte.indexOf(t.slice(0, i + 1).join(TRENNER)));
  return [...orte].sort((a, b) => {
    const x = rang(a);
    const y = rang(b);
    for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i];
    return x.length - y.length;
  });
}

/** Neuer Name eines Orts, wenn `alt` (samt Unterorten) zu `neu` wird */
export const umbenannt = (ort: string, alt: string, neu: string) => (liegtIn(ort, alt) ? neu + ort.slice(alt.length) : ort);

/** Neuer Name, wenn `weg` gelöscht wird: Unterorte und Inhalt rücken eine Ebene hoch ('' = ohne Lagerort) */
export function nachLoeschen(ort: string, weg: string): string {
  if (ort === weg) return elternOrt(weg);
  return liegtIn(ort, weg) ? ortName(elternOrt(weg), ort.slice(weg.length + TRENNER.length)) : ort;
}
