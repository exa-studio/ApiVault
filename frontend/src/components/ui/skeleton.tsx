import { twMerge } from 'tailwind-merge'

export function Skeleton({ className }: { className?: string }) {
	return (
		<div
			aria-hidden
			className={twMerge(
				'relative overflow-hidden rounded bg-skeleton',
				'after:absolute after:inset-0 after:-translate-x-full after:animate-shimmer after:bg-linear-to-r after:from-transparent after:via-(--skeleton-shine) after:to-transparent',
				className,
			)}
		/>
	)
}
