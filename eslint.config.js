import js from '@eslint/js';
import globals from 'globals';
import eslintConfigPrettier from 'eslint-config-prettier';

export default [
  {
    ignores: ['node_modules/**', 'coverage/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    ignores: ['public/js/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ['public/js/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...globals.jquery,
        google: 'readonly',
        FullCalendar: 'readonly',
        L: 'readonly',
      },
    },
  },
  {
    // validators.js is loaded by a script tag, so its functions are globals for the page scripts.
    files: ['public/js/register.js', 'public/js/signin.js'],
    languageOptions: {
      globals: {
        validateNonEmptyString: 'readonly',
        validateNonEmptyStringRaw: 'readonly',
        checkUsername: 'readonly',
        checkPassword: 'readonly',
      },
    },
  },
  {
    rules: {
      'no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },
  {
    files: ['public/js/validators.js'],
    rules: { 'no-unused-vars': 'off' },
  },
  eslintConfigPrettier,
];
