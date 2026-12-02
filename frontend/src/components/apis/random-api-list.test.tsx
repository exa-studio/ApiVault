// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RandomApiList } from '@/components/apis/random-api-list'
import type { ApiItem } from '@/services/api/types'

afterEach(cleanup)

function apiItem(id: number): ApiItem {
	return {
		id,
		name: `API ${id}`,
		auth: '',
		category: 'Animals',
		cors: true,
		description: 'An API',
		https: true,
		url: `https://api-${id}.example.com`,
		likes_count: 0,
		liked_by_user: false,
	}
}

function renderList(initialApis: ApiItem[]) {
	render(
		<QueryClientProvider client={new QueryClient()}>
			<RandomApiList initialApis={initialApis} />
		</QueryClientProvider>,
	)
}

describe('RandomApiList', () => {
	it('appends new APIs and skips the ones already shown', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([apiItem(2), apiItem(3)])))
		renderList([apiItem(1), apiItem(2)])

		await userEvent.click(screen.getByRole('button', { name: 'Load More' }))

		await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(3))
		expect(screen.getByRole('button', { name: 'Load More' })).toBeDefined()
	})

	it('stops offering more once a sample brings nothing new', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([apiItem(1), apiItem(2)])))
		renderList([apiItem(1), apiItem(2)])

		await userEvent.click(screen.getByRole('button', { name: 'Load More' }))

		await waitFor(() => expect(screen.queryByRole('button', { name: 'Load More' })).toBeNull())
		expect(screen.getAllByRole('article')).toHaveLength(2)
	})
})
