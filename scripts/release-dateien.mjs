// Legt neben die Installer in desktop/release-weitergabe die Dateien fürs Release:
//   SHA256SUMS.txt                       Prüfsummen aller Installer (.exe/.dmg)
//   SlicERP-<Version>-sbom-app.cdx.json   Bausteine der Oberfläche (ohne reine Entwicklungswerkzeuge)
//   SlicERP-<Version>-sbom-desktop.cdx.json  Bausteine des Windows-/Mac-Teils (mit Electron)
//   node scripts/release-dateien.mjs   (nach dem Bau, im Projektordner; läuft auch im GitHub-Bauablauf)
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { createHash, verify } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ziel = 'desktop/release-weitergabe';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const sbom = (cwd, ...extra) =>
  execFileSync(npm, ['sbom', '--sbom-format', 'cyclonedx', '--package-lock-only', ...extra], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32' });

writeFileSync(join(ziel, `SlicERP-${version}-sbom-app.cdx.json`), sbom('.', '--omit', 'dev'));
writeFileSync(join(ziel, `SlicERP-${version}-sbom-desktop.cdx.json`), sbom('desktop'));

// Release-Name ohne Leerzeichen (den erwartet die Update-Suche): "SlicERP Setup x.exe" → "SlicERP-Setup-x.exe"
const exe = join(ziel, `SlicERP Setup ${version}.exe`);
const exeRelease = join(ziel, `SlicERP-Setup-${version}.exe`);
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
if (existsSync(exe) && (!existsSync(exeRelease) || (sha(exe) !== sha(exeRelease) && statSync(exe).mtimeMs > statSync(exeRelease).mtimeMs)))
  copyFileSync(exe, exeRelease);
// Passt die Unterschrift noch zum Installer? (Schlüssel: desktop/update-key.pub.pem)
if (existsSync(`${exeRelease}.sig`) && existsSync('desktop/update-key.pub.pem')) {
  const ok = verify(null, readFileSync(exeRelease), readFileSync('desktop/update-key.pub.pem', 'utf8'), Buffer.from(readFileSync(`${exeRelease}.sig`, 'utf8').trim(), 'base64'));
  console.log(ok ? 'Unterschrift passt.' : `Achtung: ${exeRelease}.sig passt nicht, neu signieren (node scripts/update-signieren.mjs).`);
}

const installer = readdirSync(ziel).filter((f) => f.includes(version) && /\.(exe|dmg)$/i.test(f) && !f.includes(' '));
const summen = installer.map((f) => `${sha(join(ziel, f))}  ${f}`);
writeFileSync(join(ziel, 'SHA256SUMS.txt'), summen.join('\n') + '\n');
console.log(`SBOM und Prüfsummen für ${version}:\n${summen.join('\n')}`);
