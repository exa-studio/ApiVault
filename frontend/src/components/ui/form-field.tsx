import type { ReactNode } from 'react'

/** Input and select styling shared by the submit and feedback forms. */
export const fieldControlClassName =
	'w-full rounded-md border border-border bg-surface px-3 py-2 text-foreground placeholder:text-foreground/50 hover:border-border-hover focus:border-border-hover focus:outline-none aria-invalid:border-danger'

type FormFieldProps = {
	label: string
	htmlFor: string
	error?: string
	className?: string
	children: ReactNode
}

export function FormField({ label, htmlFor, error, className, children }: FormFieldProps) {
	return (
		<div className={className}>
			<label htmlFor={htmlFor} className="mb-1 block">
				{label}
			</label>
			{children}
			{error && <p className="mt-1 text-sm text-danger">{error}</p>}
		</div>
	)
}
