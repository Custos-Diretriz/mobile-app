// Learn more: https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Privy pulls in `jose`, whose package "exports" offer a node build (needs
// `buffer`/`node:crypto`) and a browser build (Web Crypto + Uint8Array). Prefer
// the browser build under React Native so we don't drag in Node core modules.
config.resolver.unstable_conditionNames = ["react-native", "browser", "require"];

// Backstop: map the bare `buffer` specifier (used by some deep deps) to the
// npm polyfill so resolution never falls through to a missing Node core module.
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  buffer: require.resolve("buffer"),
};

module.exports = config;
