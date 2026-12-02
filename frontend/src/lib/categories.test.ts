import { describe, expect, it } from 'vitest'

import { resolveCategoryName } from './categories'

describe('resolveCategoryName', () => {
	it('accepts a category name whether Next.js passes it decoded or still encoded', () => {
		expect(resolveCategoryName('Art & Design')).toBe('Art & Design')
		expect(resolveCategoryName('Art%20%26%20Design')).toBe('Art & Design')
		expect(resolveCategoryName('Continuous%20Integration')).toBe('Continuous Integration')
	})

	it('rejects unknown and malformed segments', () => {
		expect(resolveCategoryName('Nope')).toBeNull()
		expect(resolveCategoryName('%')).toBeNull()
	})
})
