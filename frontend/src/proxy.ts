import { NextResponse, type NextRequest } from 'next/server'

import { ACCESS_TOKEN_COOKIE } from '@/lib/session'

/*
 * Optimistic session check for owner-only pages: without the session cookie the
 * visitor is sent home before anything renders. The backend still authorizes
 * every request, so an invalid token only gets as far as an empty page.
 */
export function proxy(request: NextRequest) {
	if (!request.cookies.has(ACCESS_TOKEN_COOKIE)) {
		return NextResponse.redirect(new URL('/', request.url))
	}

	return NextResponse.next()
}

export const config = {
	matcher: '/user/:path*',
}
