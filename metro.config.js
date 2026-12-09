// Weitergabe-Fassung (EXPO_PUBLIC_EDITION=weitergabe): die Startdaten aus seed.ts werden durch leere ersetzt,
// damit keine persönlichen Daten (Aufträge, Kunden, Absender) im weitergegebenen Programm stecken.
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (process.env.EXPO_PUBLIC_EDITION === 'weitergabe') {
  const seed = path.join(__dirname, 'src', 'lib', 'seed.ts');
  const leer = path.join(__dirname, 'src', 'lib', 'seed-leer.ts');
  const before = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const r = (before ?? context.resolveRequest)(context, moduleName, platform);
    if (r.type === 'sourceFile' && path.resolve(r.filePath) === seed) return { type: 'sourceFile', filePath: leer };
    return r;
  };
}

module.exports = config;
