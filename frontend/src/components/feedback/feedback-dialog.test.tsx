// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FeedbackDialog } from '@/components/feedback/feedback-dialog'

afterEach(cleanup)

describe('FeedbackDialog', () => {
	it('starts from an empty form when reopened after sending feedback', async () => {
		vi.stubGlobal(
			'fetch',
			vi
				.fn<typeof fetch>()
				.mockResolvedValue(
					Response.json({ name: '', email: '', message: 'Great site!' }, { status: 201 }),
				),
		)
		render(
			<QueryClientProvider client={new QueryClient()}>
				<FeedbackDialog isSignedIn />
			</QueryClientProvider>,
		)

		await userEvent.click(screen.getByRole('button', { name: 'Feedback' }))
		await userEvent.type(screen.getByLabelText(/^Message/), 'Great site!')
		await userEvent.click(screen.getByRole('button', { name: 'Send feedback' }))
		await screen.findByRole('heading', { name: 'Feedback Submitted' })
		await userEvent.keyboard('{Escape}')

		await userEvent.click(screen.getByRole('button', { name: 'Feedback' }))

		expect(screen.getByRole('button', { name: 'Send feedback' })).toBeTruthy()
		expect(screen.getByLabelText(/^Message/)).toHaveProperty('value', '')
	})
})
