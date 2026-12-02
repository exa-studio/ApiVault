'use client'

import { HandCoins, House, Star, Users } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ComponentType, ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'

import { CodeishotBadge } from '@/components/layout/codeishot-badge'
import { GithubIcon } from '@/components/ui/github-icon'
import { categoryHref, categoryNames, getCategoryIcon } from '@/lib/categories'

const REPOSITORY_URL = 'https://github.com/Exifly/ApiVault'
const SPONSOR_URL = 'https://ko-fi.com/apivault'

type SiteNavProps = {
	/** Streamed from the server: the GitHub star count. */
	repositoryStars: ReactNode
	/** Streamed from the server: the number of APIs in the catalog. */
	apiCount: ReactNode
}

/** Navigation shared by the desktop sidebar and the mobile menu. */
export function SiteNav({ repositoryStars, apiCount }: SiteNavProps) {
	const pathname = usePathname()

	return (
		<nav className="flex flex-col gap-6 text-[15px]">
			<NavSection title="MENU">
				<NavLink href="/" icon={House} isActive={pathname === '/'}>
					Home
				</NavLink>
				<NavLink href={REPOSITORY_URL} icon={Star} isExternal>
					{repositoryStars} Stars
				</NavLink>
				<NavLink href={REPOSITORY_URL} icon={GithubIcon} isExternal>
					Repository
				</NavLink>
				<NavLink href={SPONSOR_URL} icon={HandCoins} isExternal>
					Sponsor
				</NavLink>
				<NavLink href="/contributors" icon={Users} isActive={pathname === '/contributors'}>
					Contributors
				</NavLink>
			</NavSection>

			<NavSection title="FEATURED">
				<CodeishotBadge />
			</NavSection>

			<NavSection title="CATEGORIES">
				{categoryNames.map((categoryName) => {
					const href = categoryHref(categoryName)
					return (
						<NavLink
							key={categoryName}
							href={href}
							icon={getCategoryIcon(categoryName)}
							isActive={pathname === href}
						>
							{categoryName}
						</NavLink>
					)
				})}
			</NavSection>

			<NavSection title="INFO">
				<p className="px-2 py-1.5">
					API Fetched: <b>{apiCount}</b>
				</p>
				<p className="px-2 py-1.5">
					N. Categories: <b>{categoryNames.length}</b>
				</p>
			</NavSection>
		</nav>
	)
}

function NavSection({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex flex-col gap-1">
			<h2 className="mb-1 text-lg font-semibold text-foreground-strong">{title}</h2>
			{children}
		</section>
	)
}

type NavLinkProps = {
	href: string
	icon: ComponentType<{ className?: string }>
	isActive?: boolean
	isExternal?: boolean
	children: ReactNode
}

function NavLink({
	href,
	icon: Icon,
	isActive = false,
	isExternal = false,
	children,
}: NavLinkProps) {
	const className = twMerge(
		'flex items-center gap-2 rounded-md px-2 py-1.5 text-foreground-muted transition-colors hover:bg-surface-hover hover:text-foreground-strong',
		isActive && 'bg-surface-hover text-foreground-strong',
	)
	const content = (
		<>
			<Icon className="size-3.5 shrink-0" />
			<span>{children}</span>
		</>
	)

	if (isExternal) {
		return (
			<a href={href} target="_blank" rel="noopener noreferrer" className={className}>
				{content}
			</a>
		)
	}

	return (
		<Link href={href} className={className} aria-current={isActive ? 'page' : undefined}>
			{content}
		</Link>
	)
}
