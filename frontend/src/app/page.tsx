import { Suspense } from 'react'

import { ApiGridSkeleton } from '@/components/apis/api-grid'
import { RandomApiList } from '@/components/apis/random-api-list'
import { SearchBar, readSearchQuery } from '@/components/apis/search-bar'
import { SearchResults } from '@/components/apis/search-results'
import {
	TrendingCategories,
	TrendingCategoriesSkeleton,
} from '@/components/apis/trending-categories'
import { PageHero, SectionTitle } from '@/components/page/page-header'
import { getRandomApis } from '@/services/api/vault'

export default function HomePage({ searchParams }: PageProps<'/'>) {
	return (
		<>
			<PageHero title="Your Gateway To A World Of Public APIs." />

			<section className="hidden md:block">
				<h2 className="mt-6 mb-4 text-4xl font-medium text-foreground-strong">TRENDING</h2>
				<Suspense fallback={<TrendingCategoriesSkeleton />}>
					<TrendingCategories />
				</Suspense>
			</section>

			<Suspense fallback={<HomeApisFallback />}>
				<HomeApis searchParams={searchParams} />
			</Suspense>
		</>
	)
}

async function HomeApis({ searchParams }: Pick<PageProps<'/'>, 'searchParams'>) {
	const query = readSearchQuery((await searchParams).q)

	return (
		<>
			<div className="mt-6">
				<SearchBar action="/" defaultQuery={query ?? ''} />
			</div>
			<SectionTitle>{query?.toUpperCase() ?? 'RANDOM'}</SectionTitle>
			{/* Keyed on the query so a new search shows the skeleton instead of stale results. */}
			<Suspense key={query} fallback={<ApiGridSkeleton />}>
				{query ? <SearchResults query={query} /> : <RandomApis />}
			</Suspense>
		</>
	)
}

function HomeApisFallback() {
	return (
		<>
			<div className="mt-6">
				<SearchBar action="/" />
			</div>
			<SectionTitle>RANDOM</SectionTitle>
			<ApiGridSkeleton />
		</>
	)
}

async function RandomApis() {
	const randomApis = await getRandomApis()
	return <RandomApiList initialApis={randomApis} />
}
