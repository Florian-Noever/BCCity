import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier/flat';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import { importX } from 'eslint-plugin-import-x';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const pureLayers = ['./src/domain', './src/contracts'];

export default defineConfig(
    globalIgnores([
        'coverage/',
        'dev/build/',
        'playwright-report/',
        'test-results/',
        'src/assets/generated/',
        'tools/',
    ]),
    {
        files: ['**/*.ts'],
        extends: [
            js.configs.recommended,
            tseslint.configs.strictTypeChecked,
            tseslint.configs.stylisticTypeChecked,
            importX.flatConfigs.recommended,
            importX.flatConfigs.typescript,
        ],
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
        settings: {
            'import-x/resolver-next': [createTypeScriptImportResolver({ project: './tsconfig.json' })],
        },
        rules: {
            curly: ['error', 'all'],
            eqeqeq: ['error', 'always'],
            'no-console': ['error', { allow: ['warn', 'error'] }],
            'object-shorthand': 'error',
            'prefer-template': 'error',
            '@typescript-eslint/consistent-type-exports': 'error',
            '@typescript-eslint/consistent-type-imports': 'error',
            '@typescript-eslint/explicit-module-boundary-types': 'error',
            '@typescript-eslint/no-import-type-side-effects': 'error',
            '@typescript-eslint/prefer-readonly': 'error',
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
            '@typescript-eslint/strict-boolean-expressions': [
                'error',
                { allowString: false, allowNumber: false, allowNullableObject: true },
            ],
            '@typescript-eslint/switch-exhaustiveness-check': [
                'error',
                { considerDefaultExhaustiveForUnions: true, requireDefaultForNonUnion: true },
            ],
            'import-x/no-cycle': 'error',
            'import-x/no-duplicates': 'error',
            'import-x/no-self-import': 'error',
            'import-x/no-useless-path-segments': 'error',
            'import-x/no-restricted-paths': [
                'error',
                {
                    zones: [
                        ...pureLayers.map(target => ({
                            target,
                            from: ['./src/render', './src/ui', './src/host', './src/app', './src/sources'],
                            message: 'domain and contracts must stay free of rendering, UI and host code.',
                        })),
                        {
                            target: './src/render',
                            from: ['./src/host', './src/ui', './src/app', './src/sources'],
                            message: 'render must not depend on host, UI, app or sources.',
                        },
                    ],
                },
            ],
            'no-restricted-imports': 'off',
            '@typescript-eslint/no-restricted-imports': [
                'error',
                {
                    patterns: [
                        {
                            group: ['three', 'three/*'],
                            message: 'three.js belongs to src/render only.',
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ['src/render/**/*.ts', 'test/render/**/*.ts'],
        rules: {
            '@typescript-eslint/no-restricted-imports': 'off',
        },
    },
    {
        files: ['src/**/*.ts', 'dev/**/*.ts'],
        languageOptions: {
            globals: globals.browser,
        },
    },
    {
        files: ['scripts/**/*.ts', 'e2e/**/*.ts', 'test/**/*.ts', '*.config.ts'],
        languageOptions: {
            globals: globals.node,
        },
        rules: {
            'no-console': 'off',
            'import-x/no-nodejs-modules': 'off',
        },
    },
    {
        files: ['test/**/*.ts'],
        extends: [vitest.configs.recommended],
        rules: {
            'vitest/consistent-test-it': ['error', { fn: 'it' }],
            'vitest/no-conditional-tests': 'error',
            'vitest/prefer-strict-equal': 'error',
            'vitest/prefer-to-be': 'error',
            'vitest/require-to-throw-message': 'error',
        },
    },
    {
        files: ['*.config.ts'],
        rules: {
            'import-x/no-default-export': 'off',
            'import-x/no-named-as-default-member': 'off',
        },
    },
    prettier,
);
