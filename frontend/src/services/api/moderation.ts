import 'server-only'

import { BackendError, requestBackend } from '@/services/api/backend'
import type { PendingApiItem } from '@/services/api/types'
import { readAccessToken } from '@/lib/session'

/** A pending submission as the moderation endpoints return it, with who proposed it. */
export type QueuedSubmission = PendingApiItem & {
	/** Missing when the submission has no owner (allowed by the old Django backend). */
	owner_username: string | null
	owner_email: string | null
}

/**
 * The submissions waiting for review, oldest first, or `null` when the viewer is
 * not an admin (no session, invalid token, or a non-admin account).
 */
export async function getModerationQueue(): Promise<QueuedSubmission[] | null> {
	const accessToken = await readAccessToken()
	if (!accessToken) {
		return null
	}

	const response = await requestBackend('admin/pending', { accessToken })
	if (response.status === 401 || response.status === 403) {
		return null
	}
	if (!response.ok) {
		throw new BackendError(response.status, 'admin/pending')
	}

	return response.json() as Promise<QueuedSubmission[]>
}
