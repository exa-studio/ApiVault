import 'server-only'

import { requireEnv } from '@/lib/env'
import { readAccessToken } from '@/lib/session'

/*
 * The only module that talks to the backend. It runs on the Next.js server, so
 * the JWT never reaches the browser and `API_URL` is read at runtime.
 */

export class BackendError extends Error {
	constructor(
		readonly status: number,
		readonly path: string,
	) {
		super(`Backend request to /api/${path} failed with status ${status}`)
	}
}

type BackendRequest = {
	method?: 'GET' | 'POST' | 'DELETE'
	accessToken?: string
	body?: string
}

function backendUrl(path: string): string {
	const apiUrl = requireEnv('API_URL').replace(/\/+$/, '')
	return `${apiUrl}/api/${path}`
}

/** Sends a request and returns the raw response, whatever its status. */
export async function requestBackend(path: string, request: BackendRequest = {}) {
	const headers = new Headers({ Accept: 'application/json' })
	if (request.body !== undefined) {
		headers.set('Content-Type', 'application/json')
	}
	if (request.accessToken) {
		headers.set('Authorization', `Bearer ${request.accessToken}`)
	}

	return fetch(backendUrl(path), {
		method: request.method ?? 'GET',
		headers,
		body: request.body,
		cache: 'no-store',
	})
}

/** Sends a request and parses the JSON body; throws `BackendError` on a non-2xx status. */
export async function fetchBackend<T>(path: string, request: BackendRequest = {}): Promise<T> {
	const response = await requestBackend(path, request)
	if (!response.ok) {
		throw new BackendError(response.status, path)
	}

	return response.json() as Promise<T>
}

/**
 * Reads public data as the current viewer: authenticated when the session cookie
 * holds a valid token, so `liked_by_user` is filled in, anonymous otherwise.
 */
export async function requestBackendAsViewer(path: string) {
	const accessToken = await readAccessToken()
	const response = await requestBackend(path, { accessToken })

	// The backend rejects an expired or revoked token even on public endpoints.
	// The content is still public, so serve the anonymous view instead of failing.
	if (accessToken && response.status === 401) {
		return requestBackend(path)
	}

	return response
}

export async function fetchBackendAsViewer<T>(path: string): Promise<T> {
	const response = await requestBackendAsViewer(path)
	if (!response.ok) {
		throw new BackendError(response.status, path)
	}

	return response.json() as Promise<T>
}
