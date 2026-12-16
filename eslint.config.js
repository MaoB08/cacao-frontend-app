// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', 'coverage/*', 'node_modules/*'],
  },
  {
    rules: {
      // Reglas de hooks: una llamada condicional rompe React; las dependencias
      // faltantes producen closures obsoletos.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // Listas: claves por índice provocan estado cruzado al reordenar.
      'react/no-array-index-key': 'warn',
      // Logs solo para avisos/errores; console.log no debe llegar a producción.
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['src/__tests__/**', '**/*.test.ts', '**/*.test.tsx'],
    languageOptions: {
      globals: { jest: 'readonly', describe: 'readonly', it: 'readonly', expect: 'readonly', beforeEach: 'readonly', afterEach: 'readonly', beforeAll: 'readonly', afterAll: 'readonly', test: 'readonly' },
    },
    rules: {
      'no-console': 'off',
    },
  },
]);
