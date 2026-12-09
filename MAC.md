# Mac version (experimental, not yet tested)

Build on a Mac with [Node.js](https://nodejs.org) 24 or later:

```
npm ci
npm run verify
node scripts/build-desktop.mjs --dist
```

The disk images (Apple Silicon and Intel) end up in `desktop/release-weitergabe`. The app is not signed or notarised: after copying it to *Applications*, macOS blocks the first start. Allow it under *System Settings → Privacy & Security → Open Anyway*.

## Test checklist

- [ ] App starts, the introduction runs through, data survives a restart
- [ ] Bambu Studio / OrcaSlicer are found and start from the button
- [ ] An exported `.gcode.3mf` is offered as a new order
- [ ] *Print* in the slicer is detected
- [ ] Quote and invoice PDF are created, own letterhead works
- [ ] "Start with the slicer" works after logging in again
- [ ] AMS query reaches the printer

Not available on the Mac: updating from inside the program.

## Deutsch

Die Mac-Fassung ist noch ungetestet. Bauen wie oben, die Prüfliste abarbeiten und Fehler als Issue melden, am besten mit dem Fehlerprotokoll (*Einstellungen → Hilfe*).
