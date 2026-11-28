import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'database/**',
      'package-lock.json',
    ],
  },
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.node },
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
      'no-console': 'off',
    },
  },
  {
    files: ['src/renderer/**/*.ts'],
    languageOptions: {
      globals: { ...globals.browser },
    },
  },
  {
    files: ['src/main/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'electron',
              message:
                'O domínio não pode depender do Electron. Declare uma interface e implemente na infraestrutura (ADR-001).',
            },
            {
              name: 'mysql2',
              message:
                'O domínio não pode depender do MySQL. Declare um repositório e implemente na infraestrutura (ADR-001).',
            },
            {
              name: 'mysql2/promise',
              message:
                'O domínio não pode depender do MySQL. Declare um repositório e implemente na infraestrutura (ADR-001).',
            },
          ],
          patterns: [
            {
              group: ['node:http', 'node:https', 'node:net', 'node:fs', 'node:fs/promises'],
              message:
                'O domínio não pode usar recursos de sistema. Isole atrás de um gateway na infraestrutura (ADR-001).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },
);
