import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createCookieStore } from '@/test/cookie-store'

let cookieStore = createCookieStore()
vi.mock('next/headers', () => ({ cookies: async () => cookieStore }))

const { requestBackendAsViewer } = await import('@/services/api/backend')

function stubFetch(...responses: Response[]) {
	const fetchMock = vi.fn<typeof fetch>()
	for (const response of responses) {
		fetchMock.mockResolvedValueOnce(response)
	}
	vi.stubGlobal('fetch', fetchMock)
	return fetchMock
}

function sentAuthorization(fetchMock: ReturnType<typeof stubFetch>, call: number) {
	const init = fetchMock.mock.calls[call][1]
	return new Headers(init?.headers).get('Authorization')
}

describe('requestBackendAsViewer', () => {
	beforeEach(() => {
		vi.stubEnv('API_URL', 'http://backend.test/')
	})

	it('sends the session token to the path under /api/', async () => {
		cookieStore = createCookieStore({ apivault_access: 'valid-token' })
		const fetchMock = stubFetch(Response.json([]))

		await requestBackendAsViewer('random')

		expect(fetchMock.mock.calls[0][0]).toBe('http://backend.test/api/random')
		expect(sentAuthorization(fetchMock, 0)).toBe('Bearer valid-token')
	})

	it('serves the anonymous view when the backend rejects the session token', async () => {
		cookieStore = createCookieStore({ apivault_access: 'expired-token' })
		const fetchMock = stubFetch(new Response(null, { status: 401 }), Response.json([{ id: 1 }]))

		const response = await requestBackendAsViewer('random')

		expect(response.status).toBe(200)
		expect(await response.json()).toEqual([{ id: 1 }])
		expect(fetchMock).toHaveBeenCalledTimes(2)
		expect(sentAuthorization(fetchMock, 1)).toBeNull()
	})

	it('does not retry an anonymous request that fails', async () => {
		cookieStore = createCookieStore()
		const fetchMock = stubFetch(new Response(null, { status: 401 }))

		const response = await requestBackendAsViewer('random')

		expect(response.status).toBe(401)
		expect(fetchMock).toHaveBeenCalledTimes(1)
	})
})
