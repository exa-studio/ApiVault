import { Search } from 'lucide-react'
import Form from 'next/form'

// Same minimum as the old Nuxt frontend: shorter queries match too much to be useful.
export const SEARCH_MIN_LENGTH = 3

type SearchBarProps = {
	/** The page that renders the results; the query travels as `?q=`. */
	action: string
	defaultQuery?: string
}

export function SearchBar({ action, defaultQuery = '' }: SearchBarProps) {
	return (
		<Form action={action} role="search">
			<label className="flex h-12 cursor-text items-center gap-3 rounded-lg border border-border-strong bg-surface px-4 text-icon transition-colors focus-within:border-border-hover focus-within:bg-surface-input">
				<Search className="size-4 shrink-0" />
				<span className="sr-only">Search APIs</span>
				<input
					name="q"
					type="search"
					placeholder="Search"
					defaultValue={defaultQuery}
					minLength={SEARCH_MIN_LENGTH}
					required
					className="h-full flex-1 bg-transparent text-foreground outline-none placeholder:text-foreground/50"
				/>
			</label>
		</Form>
	)
}

/** The query to run, or `null` when the URL has none or it is too short. */
export function readSearchQuery(searchParam: string | string[] | undefined): string | null {
	const query = typeof searchParam === 'string' ? searchParam.trim() : ''
	if (query.length < SEARCH_MIN_LENGTH) {
		return null
	}

	return query
}
