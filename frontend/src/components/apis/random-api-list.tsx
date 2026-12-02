'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ApiGrid, LikeableApiCard } from '@/components/apis/api-grid'
import { Button } from '@/components/ui/button'
import { callBackend } from '@/services/api/client'
import type { ApiItem } from '@/services/api/types'

/**
 * Random APIs with "Load More". The backend has no pagination: every request
 * returns a new random sample, so duplicates are dropped and loading stops once
 * a sample brings nothing new.
 */
export function RandomApiList({ initialApis }: { initialApis: ApiItem[] }) {
	const randomApis = useInfiniteQuery({
		queryKey: ['random-apis'],
		queryFn: () => callBackend<ApiItem[]>('random'),
		initialPageParam: 0,
		initialData: { pages: [initialApis], pageParams: [0] },
		getNextPageParam: (lastPage, allPages, lastPageParam) => {
			const isFirstPage = allPages.length === 1
			const seenIds = new Set(
				allPages
					.slice(0, -1)
					.flat()
					.map((api) => api.id),
			)
			const hasNewApis = lastPage.some((api) => !seenIds.has(api.id))
			return isFirstPage || hasNewApis ? lastPageParam + 1 : undefined
		},
		// Dropped when the list unmounts, so coming back starts from the server's new sample.
		gcTime: 0,
		staleTime: Infinity,
	})

	const uniqueApis = [...new Map(randomApis.data.pages.flat().map((api) => [api.id, api])).values()]

	async function loadMore() {
		const result = await randomApis.fetchNextPage()
		if (result.isError) {
			console.error(result.error)
			toast.error('Could not load more APIs. Please try again.')
		}
	}

	return (
		<>
			<ApiGrid>
				{uniqueApis.map((api) => (
					<LikeableApiCard key={api.id} api={api} />
				))}
			</ApiGrid>
			{randomApis.hasNextPage && (
				<div className="mt-8 flex justify-center">
					<Button
						onPress={loadMore}
						isDisabled={randomApis.isFetchingNextPage}
						className="min-w-36 font-semibold"
					>
						{randomApis.isFetchingNextPage ? 'Loading…' : 'Load More'}
					</Button>
				</div>
			)}
		</>
	)
}
