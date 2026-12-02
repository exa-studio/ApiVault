import 'server-only'

import { cacheLife } from 'next/cache'
import { cache } from 'react'
import { connection } from 'next/server'

import { BackendError, fetchBackend, fetchBackendAsViewer } from '@/services/api/backend'
import type { ApiItem, PendingApiItem, SessionUser, TrendingCategory } from '@/services/api/types'
import { readAccessToken } from '@/lib/session'

export type CategoryOrder = 'name' | '-likes_count'

/*
 * Public, viewer-independent data is cached on the server. `connection()` runs
 * before the cached read so it happens at request time: the backend is not
 * reachable while `next build` prerenders the static shell.
 */

export async function getTrendingCategories() {
	await connection()
	return getCachedTrendingCategories()
}

async function getCachedTrendingCategories() {
	'use cache'
	cacheLife('hours')
	return fetchBackend<TrendingCategory[]>('categories/trending')
}

export async function getApiCount() {
	await connection()
	return getCachedApiCount()
}

async function getCachedApiCount() {
	'use cache'
	cacheLife('hours')
	const { api_count } = await fetchBackend<{ api_count: number }>('count')
	return api_count
}

/* Lists carry `liked_by_user`, so they are read per viewer and never cached. */

export async function getRandomApis() {
	return fetchBackendAsViewer<ApiItem[]>('random')
}

export async function searchApis(query: string) {
	return fetchBackendAsViewer<ApiItem[]>(`search?query=${encodeURIComponent(query)}`)
}

export async function getCategoryApis(categoryName: string, order: CategoryOrder) {
	return fetchBackendAsViewer<ApiItem[]>(
		`category/${encodeURIComponent(categoryName)}?order=${order}`,
	)
}

/* Owner-only data: callers are behind the session check in `proxy.ts`. */

export async function getMyApis() {
	const accessToken = await readAccessToken()
	return fetchBackend<ApiItem[]>('my_api', { accessToken })
}

export async function getMyPendingApis() {
	const accessToken = await readAccessToken()
	return fetchBackend<PendingApiItem[]>('pending/my_api', { accessToken })
}

/**
 * The signed-in user, or `null` when there is no session or the backend rejects its token.
 * Deduplicated per request: the navbar and the feedback button both ask for it.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
	const accessToken = await readAccessToken()
	if (!accessToken) {
		return null
	}

	try {
		return await fetchBackend<SessionUser>('auth/user/', { accessToken })
	} catch (error) {
		if (error instanceof BackendError && error.status === 401) {
			return null
		}
		throw error
	}
})
