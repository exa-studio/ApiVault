'use client'

import Link from 'next/link'

import { Button } from '@/components/ui/button'
import { buttonStyles } from '@/components/ui/button-styles'

export default function ErrorPage({
	error,
	reset,
}: {
	error: Error & { digest?: string }
	reset: () => void
}) {
	return (
		<div className="flex flex-col items-start gap-4 py-24">
			<h1 className="text-5xl font-semibold">
				Error <span className="text-danger">500</span>
			</h1>
			<p className="text-lg">
				Something went wrong while loading this page.
				<br />
				Try again later, you will be luckier next time.
			</p>
			{error.digest && <p className="text-sm opacity-60">Reference: {error.digest}</p>}
			<div className="flex gap-2">
				<Button onPress={reset}>Try again</Button>
				<Link href="/" className={buttonStyles()}>
					Go back
				</Link>
			</div>
		</div>
	)
}
