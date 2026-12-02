import { tv } from 'tailwind-variants'

/**
 * Kept out of `button.tsx` (a client module) so Server Components can style
 * links as buttons: `<Link className={buttonStyles()}>`.
 */
export const buttonStyles = tv({
	base: 'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-[15px] transition-colors disabled:cursor-not-allowed disabled:opacity-60',
	variants: {
		variant: {
			default: 'border-border bg-surface text-foreground hover:border-border-hover',
			inverted:
				'border-transparent bg-surface-inverted text-foreground-inverted hover:border-background',
		},
	},
	defaultVariants: {
		variant: 'default',
	},
})
