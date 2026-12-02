import { ApiGrid, LikeableApiCard } from '@/components/apis/api-grid'
import { searchApis } from '@/services/api/vault'

export async function SearchResults({ query }: { query: string }) {
	const apis = await searchApis(query)
	if (apis.length === 0) {
		return <p className="text-lg">No APIs found for &ldquo;{query}&rdquo;.</p>
	}

	return (
		<ApiGrid>
			{apis.map((api) => (
				<LikeableApiCard key={api.id} api={api} />
			))}
		</ApiGrid>
	)
}
