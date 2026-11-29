const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// expo-sqlite en web corre sobre wa-sqlite (WASM) en un Worker.
//
// No se mandan los headers COOP/COEP: la app usa solo la API *Async de SQLite, que
// no los necesita. Solo la API *Sync usa SharedArrayBuffer, que exige esos headers,
// y EAS Hosting (producción) no los manda. Por eso el lint prohíbe la API *Sync
// (eslint.config.js) y el servidor de desarrollo tampoco los pone: si algo los
// necesitara, tiene que fallar acá igual que en producción.
config.resolver.assetExts.push("wasm");

module.exports = withNativeWind(config, { input: "./src/global.css" });
