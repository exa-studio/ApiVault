import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { ApiGrid, ApiGridSkeleton, LikeableApiCard } from '@/components/apis/api-grid'
import { CategoryOrderSelect } from '@/components/apis/category-order-select'
import { SearchBar, readSearchQuery } from '@/components/apis/search-bar'
import { SearchResults } from '@/components/apis/search-results'
import { PageHero, SectionTitle } from '@/components/page/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { categoryHref, categoryNames, isKnownCategory } from '@/lib/categories'
import { getCategoryApis, type CategoryOrder } from '@/services/api/vault'

type CategoryPageProps = PageProps<'/categories/[category]'>

// Every known category is prerendered. Unknown ones become a 404 in `readCategoryName`
// instead of reaching the backend, which answers 500 for them.
export function generateStaticParams() {
	return categoryNames.map((categoryName) => ({ category: categoryName }))
}

async function readCategoryName(params: CategoryPageProps['params']) {
	// Next.js hands over the segment already URL-decoded ("Art & Design").
	const { category: categoryName } = await params
	if (!isKnownCategory(categoryName)) {
		notFound()
	}

	return categoryName
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
	const categoryName = await readCategoryName(params)
	return {
		title: `${categoryName} APIs List`,
		description: `A List of your favourite ${categoryName} APIs. For Free!`,
		alternates: { canonical: categoryHref(categoryName) },
	}
}

export default function CategoryPage({ params, searchParams }: CategoryPageProps) {
	// The params read sits inside the boundary so client navigations show the
	// fallback at once; known categories still prerender with the full header.
	return (
		<Suspense fallback={<CategoryPageFallback />}>
			<CategoryContent params={params} searchParams={searchParams} />
		</Suspense>
	)
}

async function CategoryContent({ params, searchParams }: CategoryPageProps) {
	const categoryName = await readCategoryName(params)

	return (
		<>
			<PageHero title={`Your Free and Public ${categoryName} API List`} />
			<Suspense fallback={<CategoryApisFallback categoryName={categoryName} />}>
				<CategoryApis categoryName={categoryName} searchParams={searchParams} />
			</Suspense>
		</>
	)
}

function CategoryPageFallback() {
	return (
		<>
			<div className="flex flex-col gap-3 pt-8 pb-4">
				<Skeleton className="h-10 w-2/3" />
				<Skeleton className="h-6 w-80" />
			</div>
			<Skeleton className="h-12 w-full rounded-lg" />
			<div className="mt-8 mb-6 border-b border-foreground/40 pb-3">
				<Skeleton className="h-10 w-48" />
			</div>
			<ApiGridSkeleton />
		</>
	)
}

type CategoryApisProps = {
	categoryName: string
	searchParams: CategoryPageProps['searchParams']
}

async function CategoryApis({ categoryName, searchParams }: CategoryApisProps) {
	const { q, order } = await searchParams
	const query = readSearchQuery(q)
	const categoryOrder: CategoryOrder = order === '-likes_count' ? '-likes_count' : 'name'

	return (
		<>
			<SearchBar action={categoryHref(categoryName)} defaultQuery={query ?? ''} />
			{query ? (
				<>
					<SectionTitle>{query.toUpperCase()}</SectionTitle>
					<Suspense key={query} fallback={<ApiGridSkeleton />}>
						<SearchResults query={query} />
					</Suspense>
				</>
			) : (
				<>
					<SectionTitle aside={<CategoryOrderSelect order={categoryOrder} />}>
						{categoryName.toUpperCase()}
					</SectionTitle>
					<Suspense key={categoryOrder} fallback={<ApiGridSkeleton />}>
						<CategoryApiGrid categoryName={categoryName} order={categoryOrder} />
					</Suspense>
				</>
			)}
		</>
	)
}

function CategoryApisFallback({ categoryName }: { categoryName: string }) {
	return (
		<>
			<SearchBar action={categoryHref(categoryName)} />
			<SectionTitle>{categoryName.toUpperCase()}</SectionTitle>
			<ApiGridSkeleton />
		</>
	)
}

async function CategoryApiGrid({
	categoryName,
	order,
}: {
	categoryName: string
	order: CategoryOrder
}) {
	const apis = await getCategoryApis(categoryName, order)
	if (apis.length === 0) {
		return <p className="text-lg">No APIs found for this category... Sorry!</p>
	}

	return (
		<ApiGrid>
			{apis.map((api) => (
				<LikeableApiCard key={api.id} api={api} />
			))}
		</ApiGrid>
	)
}
