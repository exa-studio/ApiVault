/*
 * Browser-side access to the backend, through the `/api/backend` proxy route,
 * which attaches the session token. Used by TanStack Query hooks and mutations.
 */

export class ApiRequestError extends Error {
	constructor(
		readonly status: number,
		readonly path: string,
	) {
		super(`Request to ${path} failed with status ${status}`)
	}
}

type ClientRequest = {
	method?: 'GET' | 'POST' | 'DELETE'
	body?: unknown
}

/** Returns the parsed JSON body, or `undefined` for empty responses (201/204 on likes). */
export async function callBackend<T>(path: string, request: ClientRequest = {}): Promise<T> {
	const response = await fetch(`/api/backend/${path}`, {
		method: request.method ?? 'GET',
		headers: request.body === undefined ? undefined : { 'Content-Type': 'application/json' },
		body: request.body === undefined ? undefined : JSON.stringify(request.body),
	})
	if (!response.ok) {
		throw new ApiRequestError(response.status, path)
	}

	const text = await response.text()
	return (text === '' ? undefined : JSON.parse(text)) as T
}
