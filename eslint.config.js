const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['coverage/**', 'uploads/**', 'node_modules/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: { sourceType: 'commonjs', ecmaVersion: 2023, globals: globals.node },
    // "next" precisa existir na assinatura do tratador de erros do Express.
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^(next|res|req)$' }] },
  },
  { files: ['tests/**/*.js'], languageOptions: { globals: globals.jest } },
];
