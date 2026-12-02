// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LikeButton } from '@/components/apis/like-button'

const toastError = vi.hoisted(() => vi.fn())
vi.mock('sonner', () => ({ toast: { error: toastError } }))

afterEach(cleanup)

function renderLikeButton() {
	render(
		<QueryClientProvider client={new QueryClient()}>
			<LikeButton apiId={7} initialLikesCount={3} initiallyLiked={false} />
		</QueryClientProvider>,
	)
	return screen.getByRole('button')
}

describe('LikeButton', () => {
	it('likes the API through the proxy and counts the like', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }))
		vi.stubGlobal('fetch', fetchMock)
		const button = renderLikeButton()

		await userEvent.click(button)

		await waitFor(() => expect(button).toHaveProperty('disabled', false))
		expect(button.getAttribute('aria-pressed')).toBe('true')
		expect(button.textContent).toBe('4')
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/backend/interaction/like/7',
			expect.objectContaining({ method: 'POST' }),
		)
	})

	it('rolls back and asks to sign in when the visitor is anonymous', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
		const button = renderLikeButton()

		await userEvent.click(button)

		await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringContaining('signin')))
		expect(button.getAttribute('aria-pressed')).toBe('false')
		expect(button.textContent).toBe('3')
	})
})
