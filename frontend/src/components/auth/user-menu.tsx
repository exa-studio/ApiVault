'use client'

import { useQueryClient } from '@tanstack/react-query'
import { ChevronsDown, Code, LogOut } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components'

import { Button } from '@/components/ui/button'
import { signOut } from '@/services/auth/actions'

const DEFAULT_PICTURE = '/img/user/user-default-img.png'

const menuItemClassName =
	'flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-foreground-strong outline-none data-focused:bg-surface-hover'

type UserMenuProps = {
	username: string
	picture: string
}

export function UserMenu({ username, picture }: UserMenuProps) {
	const router = useRouter()
	const queryClient = useQueryClient()

	async function handleSignOut() {
		await signOut()
		queryClient.clear()
		router.refresh()
	}

	return (
		<MenuTrigger>
			<Button>
				<Image
					src={picture || DEFAULT_PICTURE}
					alt=""
					width={24}
					height={24}
					unoptimized
					className="rounded-full"
				/>
				{username}
				<ChevronsDown className="size-4" />
			</Button>
			<Popover
				placement="bottom end"
				className="min-w-48 rounded-lg border border-border bg-surface p-1.5 text-[15px] shadow-lg"
			>
				<Menu className="outline-none">
					<MenuItem href="/user/apis" className={menuItemClassName}>
						<Code className="size-4" />
						My APIs
					</MenuItem>
					<MenuItem onAction={handleSignOut} className={menuItemClassName}>
						<LogOut className="size-4" />
						Logout
					</MenuItem>
				</Menu>
			</Popover>
		</MenuTrigger>
	)
}
