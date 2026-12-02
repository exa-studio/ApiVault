import Link from 'next/link'
import type { ReactNode } from 'react'

import { Logo } from '@/components/layout/logo'
import { MobileMenu } from '@/components/layout/mobile-menu'
import { ThemeToggle } from '@/components/layout/theme-toggle'

type NavbarProps = {
	/** Session-dependent buttons (submit, sign in or user menu), streamed from the server. */
	actions: ReactNode
	siteNav: ReactNode
}

export function Navbar({ actions, siteNav }: NavbarProps) {
	return (
		<header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl">
			<div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-6">
				<Link href="/" title="Go back to the Homepage">
					<Logo width={150} />
				</Link>
				<div className="ml-auto flex items-center gap-2">
					<ThemeToggle />
					<div className="hidden items-center gap-2 md:flex">{actions}</div>
					<div className="md:hidden">
						<MobileMenu actions={actions} siteNav={siteNav} />
					</div>
				</div>
			</div>
		</header>
	)
}
