// Unterschreibt Update-Installer, damit SlicERP nur echte Updates installiert (Ed25519).
//   node scripts/update-signieren.mjs schluessel          einmalig: Schlüsselpaar erzeugen
//   node scripts/update-signieren.mjs <Installer.exe>     schreibt <Installer.exe>.sig
// Der private Schlüssel liegt außerhalb des Projekts (%USERPROFILE%\.slicerp) und darf nie veröffentlicht werden.
// Geht er verloren, können vorhandene Installationen kein Update mehr aus dem Programm annehmen.
import { generateKeyPairSync, sign } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const dir = join(homedir(), '.slicerp');
const privat = join(dir, 'update-key.pem');
const arg = process.argv[2];
if (arg === 'schluessel') {
  if (existsSync(privat)) throw new Error(`Es gibt schon einen Schlüssel: ${privat}`);
  const k = generateKeyPairSync('ed25519', { publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
  mkdirSync(dir, { recursive: true });
  writeFileSync(privat, k.privateKey, { mode: 0o600 });
  writeFileSync('desktop/update-key.pub.pem', k.publicKey);
  console.log(`Privater Schlüssel: ${privat} (an einem sicheren Ort zusätzlich aufbewahren)\nÖffentlicher Schlüssel: desktop/update-key.pub.pem`);
} else {
  if (!arg || !existsSync(arg)) throw new Error('Installer angeben');
  writeFileSync(`${arg}.sig`, sign(null, readFileSync(arg), readFileSync(privat, 'utf8')).toString('base64'));
  console.log(`${arg}.sig geschrieben`);
}
