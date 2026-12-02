import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'

import { proxy } from './proxy'

function requestTo(path: string, cookie?: string) {
	const headers = new Headers()
	if (cookie) {
		headers.set('cookie', cookie)
	}
	return new NextRequest(new URL(path, 'http://localhost:3000'), { headers })
}

function rewriteTarget(response: Response) {
	const rewrite = response.headers.get('x-middleware-rewrite')
	return rewrite ? new URL(rewrite).pathname : null
}

describe('proxy', () => {
	it('serves the not-found page for unknown or malformed categories', () => {
		expect(rewriteTarget(proxy(requestTo('/categories/Nope')))).toBe('/_not-found')
		expect(rewriteTarget(proxy(requestTo('/categories/%')))).toBe('/_not-found')
	})

	it('lets known categories through, including encoded names', () => {
		const response = proxy(requestTo('/categories/Art%20%26%20Design'))

		expect(rewriteTarget(response)).toBeNull()
		expect(response.headers.get('location')).toBeNull()
	})

	it('sends visitors without a session away from owner-only pages', () => {
		const signedOut = proxy(requestTo('/user/apis'))
		const signedIn = proxy(requestTo('/user/apis', 'apivault_access=token'))

		expect(signedOut.status).toBe(307)
		expect(new URL(signedOut.headers.get('location') ?? '').pathname).toBe('/')
		expect(signedIn.headers.get('location')).toBeNull()
	})
})
