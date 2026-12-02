import type { NextRequest } from 'next/server'

import { requestBackend, requestBackendAsViewer } from '@/services/api/backend'
import { readAccessToken } from '@/lib/session'

/*
 * Backend-for-frontend proxy: the browser calls `/api/backend/<path>` and this
 * handler forwards to `<API_URL>/api/<path>`, attaching the JWT from the
 * httpOnly session cookie. Status codes and bodies are passed through unchanged.
 */

type ProxyContext = RouteContext<'/api/backend/[...path]'>

/** `null` for dot segments: the URL would resolve them and escape the backend's `/api/` prefix. */
async function toBackendPath(request: NextRequest, context: ProxyContext) {
	const { path } = await context.params
	if (path.some((segment) => segment === '.' || segment === '..')) {
		return null
	}

	return path.map(encodeURIComponent).join('/') + request.nextUrl.search
}

const invalidPathResponse = () => Response.json({ detail: 'Invalid path.' }, { status: 400 })

function passThrough(response: Response) {
	return new Response(response.body, {
		status: response.status,
		headers: { 'Content-Type': response.headers.get('Content-Type') ?? 'application/json' },
	})
}

export async function GET(request: NextRequest, context: ProxyContext) {
	const backendPath = await toBackendPath(request, context)
	if (backendPath === null) {
		return invalidPathResponse()
	}

	return passThrough(await requestBackendAsViewer(backendPath))
}

async function forwardMutation(request: NextRequest, context: ProxyContext) {
	const backendPath = await toBackendPath(request, context)
	if (backendPath === null) {
		return invalidPathResponse()
	}

	const accessToken = await readAccessToken()
	const body = await request.text()

	const response = await requestBackend(backendPath, {
		method: request.method as 'POST' | 'DELETE',
		accessToken,
		body: body === '' ? undefined : body,
	})
	return passThrough(response)
}

export const POST = forwardMutation
export const DELETE = forwardMutation
