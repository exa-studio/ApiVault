import { describe, expect, it } from 'vitest'

import { readSearchQuery } from '@/components/apis/search-bar'

describe('readSearchQuery', () => {
	it('ignores queries shorter than three characters once trimmed', () => {
		expect(readSearchQuery('  ab  ')).toBeNull()
		expect(readSearchQuery('abc')).toBe('abc')
	})

	it('ignores a missing or repeated ?q= parameter', () => {
		expect(readSearchQuery(undefined)).toBeNull()
		expect(readSearchQuery(['weather', 'maps'])).toBeNull()
	})
})
