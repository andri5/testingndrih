module.exports = {
  root: true,
  env: {
    node: true,
    es2022: true,
  },
  // Playwright evaluate / injected snippets reference browser APIs in Node files.
  globals: {
    document: 'readonly',
    window: 'readonly',
    CSS: 'readonly',
  },
  extends: ['eslint:recommended'],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  rules: {
    // Enforce real defects; legacy noise stays as warnings so CI can stay green.
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    'no-empty': 'warn',
    'no-case-declarations': 'warn',
    'no-useless-escape': 'warn',
    'no-extra-semi': 'warn',
    'no-console': 'off',
  },
  overrides: [
    {
      files: ['**/__tests__/**/*.js', '**/*.{test,spec}.js'],
      env: {
        jest: true,
      },
    },
  ],
  ignorePatterns: ['dist/', 'coverage/', 'node_modules/'],
}
