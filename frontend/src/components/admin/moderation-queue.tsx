'use client'

import { useMutation } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ApiCard } from '@/components/apis/api-card'
import { ApiGrid } from '@/components/apis/api-grid'
import { Button } from '@/components/ui/button'
import { ApiRequestError, callBackend } from '@/services/api/client'
import type { QueuedSubmission } from '@/services/api/moderation'

/** The review queue. A submission leaves the list once it is approved or rejected. */
export function ModerationQueue({ initialQueue }: { initialQueue: QueuedSubmission[] }) {
	const [queue, setQueue] = useState(initialQueue)

	if (queue.length === 0) {
		return <p className="text-foreground">No submissions are waiting for review.</p>
	}

	return (
		<ApiGrid>
			{queue.map((submission) => (
				<QueuedSubmissionCard
					key={submission.id}
					submission={submission}
					onResolved={() =>
						setQueue((current) => current.filter((queued) => queued.id !== submission.id))
					}
				/>
			))}
		</ApiGrid>
	)
}

type Decision = 'approve' | 'reject'

function QueuedSubmissionCard({
	submission,
	onResolved,
}: {
	submission: QueuedSubmission
	onResolved: () => void
}) {
	const decide = useMutation({
		mutationFn: (decision: Decision) =>
			decision === 'approve'
				? callBackend(`admin/pending/${submission.id}/approve`, { method: 'POST' })
				: callBackend(`admin/pending/${submission.id}`, { method: 'DELETE' }),
		onSuccess: (_, decision) => {
			toast.success(
				decision === 'approve'
					? `${submission.name} is now published.`
					: `${submission.name} was rejected.`,
			)
			onResolved()
		},
		onError: (error) => {
			// Another admin already handled it: the submission no longer exists.
			if (error instanceof ApiRequestError && error.status === 404) {
				toast.info(`${submission.name} was already reviewed.`)
				onResolved()
				return
			}
			console.error(error)
			toast.error(`Could not update ${submission.name}. Please try again.`)
		},
	})

	function reject() {
		// Rejecting deletes the submission for good, so it asks first.
		if (window.confirm(`Reject and delete "${submission.name}"?`)) {
			decide.mutate('reject')
		}
	}

	const submittedBy = submission.owner_email ?? 'an unknown user'

	return (
		<div className="flex flex-col gap-2">
			<ApiCard
				api={submission}
				actions={
					<div className="flex gap-2">
						<Button isDisabled={decide.isPending} onPress={reject}>
							<X className="size-4" />
							Reject
						</Button>
						<Button
							variant="inverted"
							isDisabled={decide.isPending}
							onPress={() => decide.mutate('approve')}
						>
							<Check className="size-4" />
							Approve
						</Button>
					</div>
				}
			/>
			<p className="px-1 text-sm break-all text-foreground">
				Submitted by {submittedBy} · {submission.url}
			</p>
		</div>
	)
}
