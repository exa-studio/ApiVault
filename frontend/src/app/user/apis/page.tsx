import { FolderPlus } from 'lucide-react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'

import { ApiCard } from '@/components/apis/api-card'
import { ApiGrid, ApiGridSkeleton, LikeableApiCard } from '@/components/apis/api-grid'
import { SubmitApiDialog } from '@/components/apis/submit-api-dialog'
import { SectionTitle } from '@/components/page/page-header'
import { getMyApis, getMyPendingApis, getSessionUser } from '@/services/api/vault'

export const metadata: Metadata = {
	title: 'My personal APIs List',
	description: 'A List of my personal APIs!',
	robots: { index: false },
}

export default function UserApisPage() {
	return (
		<Suspense
			fallback={
				<>
					<SectionTitle>PENDING APIs</SectionTitle>
					<ApiGridSkeleton />
				</>
			}
		>
			<UserApis />
		</Suspense>
	)
}

async function UserApis() {
	// proxy.ts only checks that the cookie exists; this checks that the backend accepts it.
	const user = await getSessionUser()
	if (!user) {
		redirect('/')
	}

	const [pendingApis, myApis] = await Promise.all([getMyPendingApis(), getMyApis()])

	return (
		<>
			<SectionTitle>PENDING APIs</SectionTitle>
			{pendingApis.length === 0 ? (
				<AddApiButton />
			) : (
				<ApiGrid>
					{pendingApis.map((api) => (
						<ApiCard key={api.id} api={api} />
					))}
				</ApiGrid>
			)}

			<SectionTitle>MY APIs</SectionTitle>
			{myApis.length === 0 ? (
				<AddApiButton />
			) : (
				<ApiGrid>
					{myApis.map((api) => (
						<LikeableApiCard key={api.id} api={api} />
					))}
				</ApiGrid>
			)}
		</>
	)
}

function AddApiButton() {
	return (
		<SubmitApiDialog isSignedIn>
			<FolderPlus className="size-4" />
			No API found, add new one
		</SubmitApiDialog>
	)
}
