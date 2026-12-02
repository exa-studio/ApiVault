import type { Metadata } from 'next'
import { Barlow } from 'next/font/google'
import { Suspense } from 'react'

import { Footer } from '@/components/layout/footer'
import { Navbar } from '@/components/layout/navbar'
import { NavbarActions } from '@/components/layout/navbar-actions'
import { SiteNav } from '@/components/layout/site-nav'
import { ApiCount, RepositoryStars } from '@/components/layout/site-stats'
import { FeedbackButton } from '@/components/feedback/feedback-button'
import { SITE_URL } from '@/lib/site'
import { THEME_STORAGE_KEY } from '@/lib/theme'

import { Providers } from './providers'
import './globals.css'

const barlow = Barlow({
	variable: '--font-barlow',
	subsets: ['latin'],
	weight: ['300', '400', '500', '600', '700'],
})

const siteDescription =
	'ApiVault - The largest collection of free and public APIs, categorized for easy search.'
const socialImageUrl = 'https://raw.githubusercontent.com/Exifly/ApiVault/main/assets/Hero.png'

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title: {
		default: 'Apivault - Your gateway to a world of public APIs.',
		template: '%s | Apivault',
	},
	description: siteDescription,
	keywords: [
		'free api',
		'free api list',
		'apivault',
		'free apis for projects',
		'open-source',
		'public APIs',
		'free apis for learning',
		'free apis to use',
	],
	authors: [{ name: 'exifly' }],
	icons: { icon: '/favicon.ico' },
	openGraph: {
		type: 'website',
		siteName: 'APIVault',
		url: '/',
		title: 'A free API database list for developers',
		description: siteDescription,
		images: [socialImageUrl],
	},
	twitter: {
		card: 'summary_large_image',
		site: 'apivault',
		title: 'A free API database list for developers',
		description: siteDescription,
		images: [socialImageUrl],
	},
}

// Runs before the first paint so the stored theme never flashes the default one.
// Storage can be unavailable (privacy mode); the dark default is then correct.
const applyStoredThemeScript = `try{if(localStorage.getItem('${THEME_STORAGE_KEY}')==='light')document.documentElement.classList.add('light')}catch(e){}`

export default function RootLayout({ children }: LayoutProps<'/'>) {
	const siteNav = (
		<SiteNav
			repositoryStars={
				<Suspense fallback="…">
					<RepositoryStars />
				</Suspense>
			}
			apiCount={
				<Suspense fallback="…">
					<ApiCount />
				</Suspense>
			}
		/>
	)
	const navbarActions = (
		<Suspense fallback={<div className="h-10 w-64" />}>
			<NavbarActions />
		</Suspense>
	)

	return (
		<html lang="en" className={`${barlow.variable} antialiased`} suppressHydrationWarning>
			<head>
				<script dangerouslySetInnerHTML={{ __html: applyStoredThemeScript }} />
			</head>
			<body>
				<Providers>
					<Navbar actions={navbarActions} siteNav={siteNav} />
					<div className="mx-auto flex max-w-[1600px]">
						<aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 [scrollbar-width:none] overflow-y-auto px-6 py-6 md:block">
							{siteNav}
						</aside>
						<main className="min-w-0 flex-1 px-4 pb-16 sm:px-8">
							{children}
							<Footer />
						</main>
					</div>
					<Suspense>
						<FeedbackButton />
					</Suspense>
				</Providers>
			</body>
		</html>
	)
}
