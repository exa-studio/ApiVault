'use client'

import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components'
import type { VariantProps } from 'tailwind-variants'

import { buttonStyles } from '@/components/ui/button-styles'

type ButtonProps = Omit<AriaButtonProps, 'className'> &
	VariantProps<typeof buttonStyles> & { className?: string }

export function Button({ variant, className, ...props }: ButtonProps) {
	return <AriaButton {...props} className={buttonStyles({ variant, className })} />
}
