import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'

import { CategoryIcon } from '@/components/apis/category-icon'
import { categoryHref } from '@/lib/categories'
import type { PendingApiItem } from '@/services/api/types'

type ApiCardProps = {
	api: PendingApiItem
	/** Right side of the footer, e.g. the like button. Pending APIs have none. */
	actions?: ReactNode
}

export function ApiCard({ api, actions }: ApiCardProps) {
	const faviconUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(api.url)}&sz=128`

	return (
		// The title link stretches over the whole card (`after:inset-0`); the category
		// link and the actions sit above it, so no interactive element is nested in a link.
		<article className="relative flex h-full flex-col gap-4 rounded-lg border border-border bg-surface p-3 transition-colors hover:border-border-hover">
			<header className="flex justify-between gap-3">
				<div className="flex flex-col items-start gap-2">
					<h3 className="text-lg font-semibold text-foreground-strong">
						<a
							href={api.url}
							target="_blank"
							rel="noopener noreferrer"
							className="after:absolute after:inset-0 after:rounded-lg"
						>
							{api.name}
						</a>
					</h3>
					<Link
						href={categoryHref(api.category)}
						className="relative z-10 flex items-center gap-2 rounded bg-surface-chip px-2 py-1 text-sm font-semibold text-foreground-card transition-colors hover:bg-surface-hover"
					>
						<CategoryIcon name={api.category} className="size-3.5 text-icon" />
						{api.category}
					</Link>
				</div>
				<Image
					src={faviconUrl}
					alt=""
					width={48}
					height={48}
					unoptimized
					className="size-12 shrink-0 rounded border border-border bg-background"
				/>
			</header>

			<p className="flex-1 text-[15px] text-foreground-strong">{api.description}</p>

			<footer className="flex flex-wrap items-center gap-2">
				{api.cors && <ApiAttribute>CORS</ApiAttribute>}
				<ApiAttribute isWarning={!api.https}>{api.https ? 'HTTPS' : 'Not HTTPS'}</ApiAttribute>
				{api.auth !== '' && <ApiAttribute>{api.auth.toUpperCase()}</ApiAttribute>}
				{actions && <div className="relative z-10 ml-auto">{actions}</div>}
			</footer>
		</article>
	)
}

function ApiAttribute({
	isWarning = false,
	children,
}: {
	isWarning?: boolean
	children: ReactNode
}) {
	return (
		<span
			className={twMerge(
				'rounded bg-surface-attribute px-2 py-1 text-xs font-semibold text-attribute',
				isWarning && 'bg-surface-warning text-warning',
			)}
		>
			{children}
		</span>
	)
}
