# Third-party notices

SlicERP is licensed under GPL-3.0. It contains or uses:

## Data

- **Bambu Studio** (https://github.com/bambulab/BambuStudio, AGPL-3.0): manufacturer names, product lines, print parameters, list prices and Bambu Lab colour codes in `src/lib/filament-katalog.json` and `src/lib/filament-parameter.json`, and printer model IDs, were extracted from its profiles. To the extent these extracted values are protected at all, they remain under the AGPL-3.0; combining them with this GPL-3.0 program is permitted by section 13 of both licenses. The scripts `scripts/filament-katalog.mjs` and `scripts/filament-parameter.mjs` show how they were extracted.
- **SpoolmanDB** (https://github.com/Donkie/SpoolmanDB, MIT): filament colours of other manufacturers.
- **Bambu Lab Wiki**: printer power guide values (measured figures only, no text), with source shown in the program.
- **Troubleshooting and wear guide values**: written in our own words. The program links to related pages of the Bambu Lab Wiki, the Prusa Knowledge Base, the Simplify3D Print Quality Troubleshooting Guide and the OrcaSlicer Wiki for further reading; no text or images are copied from them.
Product and brand names belong to their owners. SlicERP is not affiliated with them.

## Software

Main building blocks: Electron (MIT), React and React Native (MIT), Expo (MIT), Zustand (MIT), JSZip (used under MIT), pdf-lib (MIT), MQTT.js (MIT). All further dependencies and their licenses are listed in the lock files; Electron's own notices ship with the installed program.

## SpoolmanDB license

```
MIT License

Copyright (c) 2024 Donkie

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
