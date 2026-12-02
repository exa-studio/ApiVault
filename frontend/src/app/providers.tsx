'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { RouterProvider } from 'react-aria-components'
import { Toaster } from 'sonner'

declare module 'react-aria-components' {
	interface RouterConfig {
		routerOptions: NonNullable<Parameters<ReturnType<typeof useRouter>['push']>[1]>
	}
}

export function Providers({ children }: { children: ReactNode }) {
	const router = useRouter()
	// One client per browser tab; useState keeps it across re-renders.
	const [queryClient] = useState(() => new QueryClient())

	return (
		<QueryClientProvider client={queryClient}>
			{/* Lets react-aria links (e.g. menu items with `href`) use client-side navigation. */}
			<RouterProvider navigate={(href, options) => router.push(href, options)}>
				{children}
			</RouterProvider>
			<Toaster
				position="bottom-center"
				toastOptions={{
					style: {
						background: 'var(--surface)',
						color: 'var(--foreground)',
						border: '1px solid var(--border-strong)',
					},
				}}
			/>
		</QueryClientProvider>
	)
}
