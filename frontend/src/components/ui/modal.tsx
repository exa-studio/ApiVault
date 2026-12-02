'use client'

import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Dialog, Heading, Modal as AriaModal, ModalOverlay } from 'react-aria-components'

import { Button } from '@/components/ui/button'

type ModalProps = {
	title: ReactNode
	children: ReactNode
	/** Rendered under the body, right-aligned. */
	footer?: ReactNode
}

/** Must be rendered inside a react-aria `DialogTrigger`, which owns the open state. */
export function Modal({ title, children, footer }: ModalProps) {
	return (
		<ModalOverlay
			isDismissable
			className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
		>
			<AriaModal className="w-full max-w-lg">
				<Dialog className="flex max-h-[90dvh] flex-col overflow-hidden rounded-xl border border-border bg-surface text-foreground outline-none">
					{({ close }) => (
						<>
							<header className="flex items-center justify-between border-b border-border px-6 py-3">
								<Heading slot="title" className="text-xl font-medium">
									{title}
								</Heading>
								<Button aria-label="Close" onPress={close}>
									<X className="size-4" />
								</Button>
							</header>
							<div className="overflow-y-auto px-6 py-4">{children}</div>
							{footer && (
								<footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-6 py-3">
									{footer}
								</footer>
							)}
						</>
					)}
				</Dialog>
			</AriaModal>
		</ModalOverlay>
	)
}
