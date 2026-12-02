import Link from 'next/link'

import { buttonStyles } from '@/components/ui/button-styles'

export default function NotFound() {
	return (
		<div className="flex flex-col items-start gap-4 py-24">
			<h1 className="text-5xl font-semibold">
				Error <span className="text-danger">404</span>
			</h1>
			<p className="text-lg">This page does not exist. Try again, you will be luckier next time.</p>
			<Link href="/" className={buttonStyles()}>
				Go back
			</Link>
		</div>
	)
}
