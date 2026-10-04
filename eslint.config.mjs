import js from '@eslint/js';
import angular from 'angular-eslint';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-plugin-prettier';
import importPlugin from 'eslint-plugin-import';
import promise from 'eslint-plugin-promise';
import antiTrojanSource from 'eslint-plugin-anti-trojan-source';
import globals from 'globals'

export default tseslint.config(
  {
    ignores: [
      'projects/**/*',
      'node_modules/**/*',
      'dist/**/*',
      'coverage/**/*',
    ],
  },

  // JavaScript
  {
    files: ['**/*.js'],
    extends: [
      js.configs.recommended,
    ],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: 'commonjs',
      globals: {
        ...globals.node
      }
    },
    plugins: {
      prettier,
    },
    rules: {
      'prettier/prettier': [
        'error',
        {
          semi: false,
        },
      ],
    },
  },

  // TypeScript / Angular
  {
    files: ['**/*.ts'],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      ...angular.configs.tsRecommended,
    ],

    processor: angular.processInlineTemplates,

    languageOptions: {
      parserOptions: {
        project: './tsconfig.eslint.json',
        ecmaVersion: 2021,
      },
    },

    plugins: {
      '@typescript-eslint': tseslint.plugin,
      '@angular-eslint': angular.tsPlugin,
      import: importPlugin,
      promise,
      'anti-trojan-source': antiTrojanSource,
      prettier,
    },

    rules: {
      // Prettier
      'prettier/prettier': [
        'error',
        {
          semi: false,
        },
      ],

      // General
      'linebreak-style': ['error', 'unix'],
      'class-methods-use-this': 'off',
      'comma-dangle': 'off',
      'no-duplicate-imports': 'error',
      'no-redeclare': 'error',
      'space-before-blocks': 'error',
      'space-infix-ops': 'error',
      'eol-last': ['error', 'always'],
      'newline-before-return': 'error',
      'no-cond-assign': ['error', 'always'],
      'no-console': 'error',
      'lines-between-class-members': 'off',
      'consistent-return': 'off',

      // Imports
      'import/prefer-default-export': 'off',
      'import/no-extraneous-dependencies': 'off',
      'import/no-default-export': 'error',
      'import/no-relative-parent-imports': 'error',
      'import/no-relative-packages': 'error',
      'import/newline-after-import': 'error',

      'import/order': [
        'error',
        {
          pathGroups: [
            {
              pattern: '@angular/**',
              group: 'internal',
              position: 'before',
            },
            {
              pattern: 'src/**',
              group: 'internal',
              position: 'before',
            },
          ],
          pathGroupsExcludedImportTypes: [],
          'newlines-between': 'always',
          alphabetize: {
            order: 'asc',
            caseInsensitive: true,
          },
        },
      ],

      // TypeScript
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        {
          assertionStyle: 'angle-bracket',
        },
      ],

      '@typescript-eslint/typedef': 'off',

      '@typescript-eslint/explicit-function-return-type': 'error',

      '@typescript-eslint/return-await': [
        'error',
        'always',
      ],

      '@typescript-eslint/array-type': 'error',

      '@typescript-eslint/explicit-member-accessibility': [
        'error',
        {
          accessibility: 'no-public',
        },
      ],

      '@typescript-eslint/no-inferrable-types': 'error',

      // Style
      'curly': ['error', 'all'],
      'eqeqeq': ['error', 'always'],
      'spaced-comment': ['error', 'always'],

      'no-underscore-dangle': [
        'error',
        {
          allow: ['_id'],
        },
      ],

      'sort-imports': [
        'error',
        {
          allowSeparatedGroups: true,
          ignoreDeclarationSort: true,
        },
      ],

      // Angular
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'app',
          style: 'kebab-case',
        },
      ],

      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],

      '@angular-eslint/template/prefer-control-flow': 'off',

      // Padding
      'padding-line-between-statements': [
        'error',
        {
          blankLine: 'always',
          prev: '*',
          next: 'return',
        },
        {
          blankLine: 'always',
          prev: ['const', 'let'],
          next: '*',
        },
        {
          blankLine: 'any',
          prev: ['const', 'let'],
          next: 'block-like',
        },
        {
          blankLine: 'any',
          prev: ['const', 'let'],
          next: ['const', 'let'],
        },
        {
          blankLine: 'always',
          prev: 'block-like',
          next: '*',
        },
        {
          blankLine: 'never',
          prev: 'case',
          next: '*',
        },
        {
          blankLine: 'always',
          prev: '*',
          next: 'export',
        },
      ],

      'object-curly-newline': 'off',
      'no-return-await': 'off',
    },
  },

  // Angular HTML templates
  {
    files: ['**/*.html'],
    extends: [
      ...angular.configs.templateRecommended,
    ],

    plugins: {
      '@angular-eslint/template': angular.templatePlugin,
      prettier,
    },

    rules: {
      '@angular-eslint/template/prefer-control-flow': 'off',

      'prettier/prettier': [
        'error',
        {
          semi: false,
        },
      ],
    },
  },
);