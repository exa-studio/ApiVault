import Link from 'next/link'

import { Skeleton } from '@/components/ui/skeleton'
import { CategoryIcon } from '@/components/apis/category-icon'
import { categoryHref } from '@/lib/categories'
import { getTrendingCategories } from '@/services/api/vault'

const chipClassName =
	'flex items-center gap-2 rounded border border-border-strong bg-surface px-3 py-1 font-semibold text-foreground-strong transition-colors hover:bg-surface-hover'

export async function TrendingCategories() {
	const trendingCategories = await getTrendingCategories()

	return (
		<ul className="flex flex-wrap gap-2">
			{trendingCategories.map((category) => {
				return (
					<li key={category.name}>
						<Link href={categoryHref(category.name)} className={chipClassName}>
							<CategoryIcon name={category.name} className="size-3.5 text-icon" />
							{category.name}
							<span className="font-normal opacity-40">({category.api_count})</span>
						</Link>
					</li>
				)
			})}
		</ul>
	)
}

export function TrendingCategoriesSkeleton() {
	return (
		<div className="flex flex-wrap gap-2">
			{Array.from({ length: 10 }, (_, i) => (
				<Skeleton key={i} className="h-8 w-48" />
			))}
		</div>
	)
}
