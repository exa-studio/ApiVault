import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createCookieStore } from '@/test/cookie-store'

let cookieStore = createCookieStore()
vi.mock('next/headers', () => ({ cookies: async () => cookieStore }))

const { GET, POST } = await import('./route')

function proxyContext(path: string[]) {
	return { params: Promise.resolve({ path }) }
}

describe('backend proxy route', () => {
	beforeEach(() => {
		cookieStore = createCookieStore({ apivault_access: 'access-jwt' })
		vi.stubEnv('API_URL', 'http://backend.test')
	})

	it('forwards a mutation with the session token and passes the status through', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }))
		vi.stubGlobal('fetch', fetchMock)

		const request = new NextRequest('http://app.test/api/backend/interaction/like/7', {
			method: 'POST',
		})
		const response = await POST(request, proxyContext(['interaction', 'like', '7']))

		expect(response.status).toBe(201)
		const [url, init] = fetchMock.mock.calls[0]
		expect(url).toBe('http://backend.test/api/interaction/like/7')
		expect(init?.method).toBe('POST')
		expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer access-jwt')
	})

	it('keeps the query string and encodes path segments', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json([]))
		vi.stubGlobal('fetch', fetchMock)

		const request = new NextRequest('http://app.test/api/backend/category/x?order=-likes_count')
		await GET(request, proxyContext(['category', 'Art & Design']))

		expect(fetchMock.mock.calls[0][0]).toBe(
			'http://backend.test/api/category/Art%20%26%20Design?order=-likes_count',
		)
	})

	it('refuses dot segments that would escape the /api/ prefix', async () => {
		const fetchMock = vi.fn()
		vi.stubGlobal('fetch', fetchMock)

		const request = new NextRequest('http://app.test/api/backend/x')
		const response = await GET(request, proxyContext(['..', 'admin']))

		expect(response.status).toBe(400)
		expect(fetchMock).not.toHaveBeenCalled()
	})
})
