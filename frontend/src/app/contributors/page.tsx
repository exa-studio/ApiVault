import type { Metadata } from 'next'
import Image from 'next/image'
import { Suspense } from 'react'

import { SectionTitle } from '@/components/page/page-header'
import { buttonStyles } from '@/components/ui/button-styles'
import { GithubIcon } from '@/components/ui/github-icon'
import { Skeleton } from '@/components/ui/skeleton'
import { getContributors } from '@/services/api/github'

export const metadata: Metadata = {
	title: 'APIVault contributors',
}

const avatarGridClassName =
	'grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-6 sm:grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]'

export default function ContributorsPage() {
	return (
		<>
			<SectionTitle>WONDERFUL PEOPLE</SectionTitle>
			<Suspense
				fallback={
					<div className={avatarGridClassName}>
						{Array.from({ length: 12 }, (_, i) => (
							<Skeleton key={i} className="aspect-square rounded-xl" />
						))}
					</div>
				}
			>
				<ContributorAvatars />
			</Suspense>
			<div className="mt-10 flex justify-center">
				<a
					href="https://github.com/Exifly/ApiVault/graphs/contributors"
					target="_blank"
					rel="noopener noreferrer"
					className={buttonStyles({ className: 'w-full max-w-xl' })}
				>
					<GithubIcon className="size-4" />
					Become a contributor
				</a>
			</div>
		</>
	)
}

async function ContributorAvatars() {
	const contributors = await getContributors()

	return (
		<ul className={avatarGridClassName}>
			{contributors.map((contributor) => (
				<li key={contributor.id}>
					<a
						href={contributor.html_url}
						target="_blank"
						rel="noopener noreferrer"
						title={contributor.login}
					>
						<Image
							src={contributor.avatar_url}
							alt={contributor.login}
							width={88}
							height={88}
							unoptimized
							className="aspect-square w-full rounded-xl border border-border shadow-lg transition-transform duration-700 hover:-scale-x-100"
						/>
					</a>
				</li>
			))}
		</ul>
	)
}
