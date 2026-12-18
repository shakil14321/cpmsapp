/**
 * Jest config for pure-logic and component tests.
 *
 * `jest-expo` supplies the SDK-matched Babel transform and the React Native
 * environment mocks; do not override `transformIgnorePatterns` here.
 *
 * `lucide-react-native` exposes a `react-native` export condition that points
 * at an ESM `.mjs` bundle, which Jest cannot require. The package also ships a
 * CommonJS build, so tests resolve that one instead of adding the whole icon
 * library to the Babel transform path. Metro still uses the ESM build in the
 * app, so this affects tests only.
 */
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest/setup-i18n.ts'],
  testMatch: ['**/__tests__/**/*.test.ts?(x)'],
  moduleNameMapper: {
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
    // Web-only stylesheet import in the theme shim; Jest needs a stub.
    '\\.css$': '<rootDir>/jest/style-mock.js',
  },
};
