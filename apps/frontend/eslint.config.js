import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
    globalIgnores(['dist']),
    {
        files: ['**/*.{ts,tsx}'],
        extends: [
            js.configs.recommended,
            tseslint.configs.recommended,
            reactHooks.configs.flat.recommended,
            reactRefresh.configs.vite
        ],
        languageOptions: {
            globals: globals.browser
        },
        rules: {
            'arrow-parens': ['error', 'always'],
            'no-empty': ['error', { allowEmptyCatch: true }],
            'react-hooks/exhaustive-deps': 'off',
            'react-refresh/only-export-components': 'off',
            '@typescript-eslint/no-unused-vars': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/consistent-type-definitions': ['error', 'interface']
        }
    },
    {
        files: ['src/types/i18next.d.ts'],
        rules: { '@typescript-eslint/no-empty-object-type': 'off' }
    }
]);
