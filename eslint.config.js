// https://docs.expo.dev/guides/using-eslint/ (flat config, SDK 53+)
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['dist/*', '.expo/*', 'node_modules/*', 'example/*']),
  expoConfig,
]);
