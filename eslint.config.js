// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'public/@powersync/*', 'supabase/functions/**', 'scripts/*', 'e2e/**', '.expo/*'],
  },
  {
    rules: {
      // Screens must not query Supabase tables directly (offline-first rule).
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='from'][callee.object.name='supabase']",
          message: 'Read and write through the local PowerSync database (src/db). Direct table access is only allowed in src/db/connector.ts and auth gating.',
        },
      ],
    },
  },
  {
    files: ['src/db/connector.ts', 'src/features/invites/join.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
]);
