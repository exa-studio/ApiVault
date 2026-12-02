'use client'

import { usePathname, useRouter } from 'next/navigation'

import type { CategoryOrder } from '@/services/api/vault'

export function CategoryOrderSelect({ order }: { order: CategoryOrder }) {
	const router = useRouter()
	const pathname = usePathname()

	return (
		<select
			aria-label="Order APIs by"
			value={order}
			onChange={(event) =>
				router.replace(`${pathname}?order=${event.target.value}`, { scroll: false })
			}
			className="h-9 rounded-md border border-border bg-surface px-3 text-base text-foreground hover:border-border-hover"
		>
			<option value="name">Alphabetical</option>
			<option value="-likes_count">Likes</option>
		</select>
	)
}
