import type { ReactNode } from 'react'

import { SectionTitle } from '@/components/page/page-header'

/** Typography for the long-form policy pages. */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
	return (
		<article className="max-w-4xl [&_a]:underline [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-medium [&_li]:ml-6 [&_li]:list-disc [&_p]:mb-4 [&_ul]:mb-4">
			<SectionTitle>{title}</SectionTitle>
			{children}
		</article>
	)
}
