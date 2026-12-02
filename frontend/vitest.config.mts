import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
	resolve: {
		alias: {
			'@': fileURLToPath(new URL('./src', import.meta.url)),
			// `server-only` throws outside the React Server bundler; tests import server modules directly.
			'server-only': fileURLToPath(new URL('./src/test/server-only-stub.ts', import.meta.url)),
		},
	},
	test: {
		include: ['src/**/*.test.{ts,tsx}'],
		environment: 'node',
		restoreMocks: true,
		unstubEnvs: true,
		unstubGlobals: true,
	},
})
