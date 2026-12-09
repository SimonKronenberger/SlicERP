// Baut das Windows-Programm: Web-Export der App → desktop/app → Installer in desktop/release
//   npm run desktop        startet das Programm zum Testen
//   npm run desktop:build  baut den Installer
//   node scripts/build-desktop.mjs --dist --weitergabe   Fassung für Kollegen: leer, mit Einführung,
//                                                       Installer in desktop/release-weitergabe
import { execSync } from 'node:child_process';
import { cpSync, rmSync, writeFileSync } from 'node:fs';

const run = (cmd, cwd = '.') => execSync(cmd, { stdio: 'inherit', cwd, shell: true });
const pack = process.argv.includes('--dist');
const mac = process.platform === 'darwin';
// Auf dem Mac gibt es nur die öffentliche Fassung
const weitergabe = process.argv.includes('--weitergabe') || (mac && pack);

// Weitergabe: leere Startdaten (metro.config.js ersetzt seed.ts) und Einführung beim ersten Start
process.env.EXPO_PUBLIC_EDITION = weitergabe ? 'weitergabe' : 'eigen';
run('npx expo export -p web --clear');
rmSync('desktop/app', { recursive: true, force: true });
cpSync('dist', 'desktop/app', { recursive: true });
cpSync('assets/images/icon.png', 'desktop/icon.png');
run('npm install --no-audit --no-fund', 'desktop');
writeFileSync('desktop/edition.json', JSON.stringify({ edition: weitergabe ? 'weitergabe' : 'eigen' }));
// Die App-Kennung der öffentlichen Fassung bleibt die von Version 1.0 (nur zusammengesetzt), sonst würde
// SlicERP daneben installiert statt aktualisiert. Den alten Installationsordner verlegt installer.nsh.
const KENNUNG = ['de', ['3d', 'erp'].join('-'), 'programm'].join('.');
if (!pack) run('npm start', 'desktop');
else if (weitergabe) run(`npx electron-builder ${mac ? '--mac' : '--win'} -c.appId=${KENNUNG} -c.extraMetadata.name=slicerp -c.directories.output=release-weitergabe`, 'desktop');
else run('npm run dist', 'desktop');
