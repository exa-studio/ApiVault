import { createElement } from 'react'

import { getCategoryIcon } from '@/lib/categories'

/**
 * `getCategoryIcon` returns module-level lucide components, never new ones, so
 * creating the element from the lookup is safe across renders.
 */
export function CategoryIcon({ name, className }: { name: string; className?: string }) {
	return createElement(getCategoryIcon(name), { className })
}
