import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import tseslint from 'typescript-eslint'

const eslintConfig = defineConfig([
	...nextVitals,
	...nextTs,
	...tseslint.configs.recommended,
	{
		files: ['**/*.{js,jsx,ts,tsx}'],
		rules: {
			'no-multiple-empty-lines': ['warn', { max: 1 }],
			'@typescript-eslint/no-unused-vars': [
				'warn',
				{ varsIgnorePattern: '^_', argsIgnorePattern: '^_' },
			],
		},
	},
	globalIgnores(['.next/**', 'out/**', 'build/**', 'public/**', 'next-env.d.ts']),
])

export default eslintConfig
