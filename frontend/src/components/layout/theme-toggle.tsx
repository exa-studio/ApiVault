'use client'

import { Moon, Sun } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { THEME_STORAGE_KEY } from '@/lib/theme'

export function ThemeToggle() {
	function toggleTheme() {
		const isLight = document.documentElement.classList.toggle('light')
		localStorage.setItem(THEME_STORAGE_KEY, isLight ? 'light' : 'dark')
	}

	// Both icons are rendered and CSS picks one: the theme is only known after the
	// inline script runs, so rendering from state would mismatch during hydration.
	return (
		<Button aria-label="Toggle dark mode" onPress={toggleTheme} className="px-2.5">
			<Moon className="size-4 light:hidden" />
			<Sun className="hidden size-4 light:block" />
		</Button>
	)
}
