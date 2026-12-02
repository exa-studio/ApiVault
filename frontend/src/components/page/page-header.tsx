import type { ReactNode } from 'react'

export function PageHero({ title }: { title: string }) {
	return (
		<div className="pt-6 pb-4">
			<h1 className="text-[calc(1.375rem+1vw)] leading-tight font-medium text-foreground-strong capitalize">
				{title}
			</h1>
			<p className="text-xl font-medium text-foreground-strong">
				This tool is completely free and Open-Source!
			</p>
		</div>
	)
}

/** Large section title with a rule underneath. */
export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
	return (
		<div className="mt-8 mb-6 flex items-end justify-between gap-4 border-b border-foreground/40 pb-3">
			<h2 className="text-4xl font-medium break-all text-foreground-strong">{children}</h2>
			{aside}
		</div>
	)
}
