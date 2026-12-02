import { SquareArrowOutUpRight } from 'lucide-react'

/** Sponsored badge: keeps Codeishot's own colors in both themes. */
export function CodeishotBadge() {
	return (
		<a
			href="https://codeishot.com"
			target="_blank"
			rel="noopener"
			className="flex flex-col gap-1.5 rounded-lg border border-[#434c57] bg-[#1c242e] p-2.5 font-mono text-white"
		>
			<span className="flex items-center gap-1 font-bold">
				C0DE
				<span className="rounded-md bg-linear-to-bl from-[#0d9488] via-[#0891b2] to-[#2563eb] px-1 shadow-sm">
					ISH0T
				</span>
				<SquareArrowOutUpRight className="ml-auto size-4 text-[rgb(200,200,200)]" />
			</span>
			<span className="text-sm">Paste, store and share your code</span>
		</a>
	)
}
