import { NextResponse, type NextRequest } from 'next/server'

import { isKnownCategory } from '@/lib/categories'
import { ACCESS_TOKEN_COOKIE } from '@/lib/session'

const CATEGORY_PATH_PREFIX = '/categories/'

/*
 * These checks run here because only the proxy can still choose the status code:
 * with Cache Components a page starts streaming its prerendered shell as a 200
 * before `notFound()` or `redirect()` in the page can run.
 */
export function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl

	if (pathname.startsWith(CATEGORY_PATH_PREFIX)) {
		// The categories are a fixed list: an unknown one is a real 404 for crawlers,
		// not a 200 page showing the not-found UI.
		const categoryName = decodeCategoryName(pathname)
		if (categoryName === null || !isKnownCategory(categoryName)) {
			return NextResponse.rewrite(new URL('/_not-found', request.url))
		}

		return NextResponse.next()
	}

	// Optimistic session check for owner-only pages: without the session cookie the
	// visitor is sent home before anything renders. The backend still authorizes
	// every request, so an invalid token only gets as far as an empty page.
	if (!request.cookies.has(ACCESS_TOKEN_COOKIE)) {
		return NextResponse.redirect(new URL('/', request.url))
	}

	return NextResponse.next()
}

/** Returns null for a malformed escape (`/categories/%`), which is no category either. */
function decodeCategoryName(pathname: string) {
	try {
		return decodeURIComponent(pathname.slice(CATEGORY_PATH_PREFIX.length))
	} catch {
		return null
	}
}

export const config = {
	matcher: ['/user/:path*', '/categories/:category'],
}
