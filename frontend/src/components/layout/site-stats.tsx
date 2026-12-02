import { unstable_rethrow } from 'next/navigation'

import { getRepositoryStars } from '@/services/api/github'
import { getApiCount } from '@/services/api/vault'

/*
 * Counters shown in the navigation. They decorate every page, so a GitHub rate
 * limit or a backend hiccup is logged and shown as "–" instead of taking down the
 * whole layout; the pages that need the backend report its failures themselves.
 */

export async function RepositoryStars() {
	try {
		return await getRepositoryStars()
	} catch (error) {
		// Lets Next.js' own control-flow errors (e.g. the end of prerendering) through.
		unstable_rethrow(error)
		console.error('Could not load the GitHub star count', error)
		return '–'
	}
}

export async function ApiCount() {
	try {
		return await getApiCount()
	} catch (error) {
		unstable_rethrow(error)
		console.error('Could not load the API count', error)
		return '–'
	}
}
