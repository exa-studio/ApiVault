import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { ApiGridSkeleton } from '@/components/apis/api-grid'
import { ModerationQueue } from '@/components/admin/moderation-queue'
import { SectionTitle } from '@/components/page/page-header'
import { getModerationQueue } from '@/services/api/moderation'

export const metadata: Metadata = {
	title: 'Moderation',
	robots: { index: false },
}

/** Internal panel where admins publish or reject the APIs submitted by users. */
export default function AdminPage() {
	return (
		<Suspense
			fallback={
				<>
					<SectionTitle>PENDING SUBMISSIONS</SectionTitle>
					<ApiGridSkeleton />
				</>
			}
		>
			<Moderation />
		</Suspense>
	)
}

async function Moderation() {
	const queue = await getModerationQueue()
	// Non-admins get the generic 404: the panel does not advertise that it exists.
	if (queue === null) {
		notFound()
	}

	return (
		<>
			<SectionTitle>PENDING SUBMISSIONS</SectionTitle>
			<ModerationQueue initialQueue={queue} />
		</>
	)
}
