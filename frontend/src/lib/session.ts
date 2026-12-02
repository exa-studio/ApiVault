import 'server-only'

import { cookies } from 'next/headers'

export const ACCESS_TOKEN_COOKIE = 'apivault_access'

// Same as ACCESS_TOKEN_LIFETIME in the backend, so the cookie never outlives the token.
const ACCESS_TOKEN_LIFETIME_SECS = 15 * 24 * 60 * 60

export async function readAccessToken(): Promise<string | undefined> {
	const cookieStore = await cookies()
	return cookieStore.get(ACCESS_TOKEN_COOKIE)?.value
}

/**
 * Stores the backend JWT where client-side JavaScript cannot read it.
 * `SameSite=Lax` keeps the cookie off cross-site POSTs, which protects the
 * cookie-authenticated mutations of the backend proxy from CSRF.
 */
export async function storeAccessToken(accessToken: string) {
	const cookieStore = await cookies()
	cookieStore.set(ACCESS_TOKEN_COOKIE, accessToken, {
		httpOnly: true,
		secure: process.env.NODE_ENV === 'production',
		sameSite: 'lax',
		path: '/',
		maxAge: ACCESS_TOKEN_LIFETIME_SECS,
	})
}

export async function clearAccessToken() {
	const cookieStore = await cookies()
	cookieStore.delete(ACCESS_TOKEN_COOKIE)
}
