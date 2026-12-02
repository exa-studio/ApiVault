import type { ReactNode } from 'react'

import { ApiCard } from '@/components/apis/api-card'
import { LikeButton } from '@/components/apis/like-button'
import { Skeleton } from '@/components/ui/skeleton'
import type { ApiItem } from '@/services/api/types'

export function ApiGrid({ children }: { children: ReactNode }) {
	return <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{children}</div>
}

export function LikeableApiCard({ api }: { api: ApiItem }) {
	return (
		<ApiCard
			api={api}
			actions={
				// Keyed on the server values: after sign-in or sign-out the page re-renders with
				// the viewer's `liked_by_user`, and the button's local state must start over.
				<LikeButton
					key={`${api.liked_by_user}-${api.likes_count}`}
					apiId={api.id}
					initialLikesCount={api.likes_count}
					initiallyLiked={api.liked_by_user}
				/>
			}
		/>
	)
}

export function ApiGridSkeleton() {
	return (
		<ApiGrid>
			{Array.from({ length: 9 }, (_, i) => (
				<div
					key={i}
					className="flex h-44 flex-col gap-3 rounded-lg border border-border bg-surface p-3"
				>
					<div className="flex justify-between">
						<div className="flex flex-col gap-2">
							<Skeleton className="h-4 w-28" />
							<Skeleton className="h-4 w-36" />
						</div>
						<Skeleton className="size-12" />
					</div>
					<Skeleton className="mt-auto h-3 w-3/4" />
					<Skeleton className="h-3 w-full" />
					<Skeleton className="h-3 w-1/2" />
				</div>
			))}
		</ApiGrid>
	)
}
