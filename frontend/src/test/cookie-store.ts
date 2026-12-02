import { vi } from 'vitest'

/** In-memory stand-in for the `cookies()` store of `next/headers`. */
export function createCookieStore(initialCookies: Record<string, string> = {}) {
	const values = new Map(Object.entries(initialCookies))

	return {
		values,
		get: (name: string) => (values.has(name) ? { name, value: values.get(name)! } : undefined),
		set: vi.fn((name: string, value: string) => {
			values.set(name, value)
		}),
		delete: vi.fn((name: string) => {
			values.delete(name)
		}),
	}
}
