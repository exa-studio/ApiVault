import 'server-only'

import { cacheLife } from 'next/cache'
import { connection } from 'next/server'

import type { GithubContributor } from '@/services/api/types'

const REPOSITORY_API_URL = 'https://api.github.com/repos/exifly/apivault'

/*
 * Cached for hours: GitHub allows 60 unauthenticated requests per hour per IP.
 * `connection()` keeps the first read at request time instead of during `next build`.
 */

export async function getRepositoryStars() {
	await connection()
	return getCachedRepositoryStars()
}

async function getCachedRepositoryStars() {
	'use cache'
	cacheLife('hours')
	const repository = await fetchGithub<{ stargazers_count: number }>(REPOSITORY_API_URL)
	return repository.stargazers_count
}

export async function getContributors() {
	await connection()
	return getCachedContributors()
}

async function getCachedContributors() {
	'use cache'
	cacheLife('hours')
	return fetchGithub<GithubContributor[]>(`${REPOSITORY_API_URL}/contributors`)
}

async function fetchGithub<T>(url: string): Promise<T> {
	const response = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } })
	if (!response.ok) {
		throw new Error(`GitHub request to ${url} failed with status ${response.status}`)
	}

	return response.json() as Promise<T>
}
