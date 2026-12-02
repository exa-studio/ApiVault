'use client'

import { Menu, X } from 'lucide-react'
import { useState, type MouseEvent, type ReactNode } from 'react'
import { Dialog, DialogTrigger, Modal, ModalOverlay } from 'react-aria-components'

import { Button } from '@/components/ui/button'

type MobileMenuProps = {
	actions: ReactNode
	siteNav: ReactNode
}

export function MobileMenu({ actions, siteNav }: MobileMenuProps) {
	const [isOpen, setOpen] = useState(false)

	// Links navigate without unmounting the layout, so close the sheet explicitly.
	function closeOnLinkClick(event: MouseEvent) {
		if (event.target instanceof Element && event.target.closest('a')) {
			setOpen(false)
		}
	}

	return (
		<DialogTrigger isOpen={isOpen} onOpenChange={setOpen}>
			<Button aria-label="Open menu" className="px-2.5">
				<Menu className="size-5" />
			</Button>
			<ModalOverlay isDismissable className="fixed inset-0 z-50 bg-black/60">
				<Modal className="fixed inset-y-0 right-0 w-full max-w-sm bg-background">
					<Dialog aria-label="Menu" className="flex h-full flex-col outline-none">
						<div className="flex justify-end p-4">
							<Button aria-label="Close menu" onPress={() => setOpen(false)} className="px-2.5">
								<X className="size-5" />
							</Button>
						</div>
						<div onClick={closeOnLinkClick} className="flex-1 overflow-y-auto px-4 pb-8">
							<div className="mb-6 flex flex-wrap items-center gap-2">{actions}</div>
							{siteNav}
						</div>
					</Dialog>
				</Modal>
			</ModalOverlay>
		</DialogTrigger>
	)
}
