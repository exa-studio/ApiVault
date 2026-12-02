import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createCookieStore } from '@/test/cookie-store'

let cookieStore = createCookieStore()
vi.mock('next/headers', () => ({ cookies: async () => cookieStore }))

const { signInWithGoogle, signOut } = await import('@/services/auth/actions')

const googleLoginResponse = {
	username: 'ada',
	email: 'ada@example.com',
	picture: '',
	tokens: { access: 'access-jwt', refresh: 'refresh-jwt' },
}

describe('signInWithGoogle', () => {
	beforeEach(() => {
		cookieStore = createCookieStore()
		vi.stubEnv('API_URL', 'http://backend.test')
	})

	it('exchanges the Google credential and keeps the JWT in an httpOnly cookie', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json(googleLoginResponse))
		vi.stubGlobal('fetch', fetchMock)

		const result = await signInWithGoogle('google-id-token')

		expect(result).toEqual({ ok: true })
		const [url, init] = fetchMock.mock.calls[0]
		expect(url).toBe('http://backend.test/api/auth/google/')
		expect(JSON.parse(init?.body as string)).toEqual({ auth_token: 'google-id-token' })
		expect(cookieStore.set).toHaveBeenCalledWith(
			'apivault_access',
			'access-jwt',
			expect.objectContaining({ httpOnly: true, sameSite: 'lax' }),
		)
	})

	it('reports a rejected credential without setting a session', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 400 })))

		const result = await signInWithGoogle('forged-token')

		expect(result.ok).toBe(false)
		expect(cookieStore.set).not.toHaveBeenCalled()
	})

	it('lets backend outages surface as errors instead of a sign-in message', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 502 })))

		await expect(signInWithGoogle('google-id-token')).rejects.toThrow('status 502')
	})

	it('does not call the backend without a credential', async () => {
		const fetchMock = vi.fn()
		vi.stubGlobal('fetch', fetchMock)

		const result = await signInWithGoogle(undefined)

		expect(result.ok).toBe(false)
		expect(fetchMock).not.toHaveBeenCalled()
	})
})

describe('signOut', () => {
	it('removes the session cookie', async () => {
		cookieStore = createCookieStore({ apivault_access: 'access-jwt' })

		await signOut()

		expect(cookieStore.values.has('apivault_access')).toBe(false)
	})
})
