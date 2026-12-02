'use client'

import { useMutation } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { useState } from 'react'
import { twMerge } from 'tailwind-merge'
import { toast } from 'sonner'

import { ApiRequestError, callBackend } from '@/services/api/client'

type LikeButtonProps = {
	apiId: number
	initialLikesCount: number
	initiallyLiked: boolean
}

type LikeState = { isLiked: boolean; likesCount: number }

/** Optimistic like toggle: the UI flips immediately and rolls back if the backend refuses. */
export function LikeButton({ apiId, initialLikesCount, initiallyLiked }: LikeButtonProps) {
	const [like, setLike] = useState<LikeState>({
		isLiked: initiallyLiked,
		likesCount: initialLikesCount,
	})

	const toggleLike = useMutation({
		mutationFn: (previous: LikeState) =>
			callBackend(`interaction/like/${apiId}`, { method: previous.isLiked ? 'DELETE' : 'POST' }),
		onMutate: (previous) => {
			setLike({
				isLiked: !previous.isLiked,
				likesCount: previous.likesCount + (previous.isLiked ? -1 : 1),
			})
		},
		onError: (error, previous) => {
			setLike(previous)

			if (error instanceof ApiRequestError && error.status === 401) {
				toast.error('You are not authorized to perform this action. Please signin!')
				return
			}
			console.error(error)
			toast.error('Could not update the like. Please try again.')
		},
	})

	return (
		<button
			type="button"
			aria-pressed={like.isLiked}
			aria-label={like.isLiked ? 'Remove like' : 'Like'}
			disabled={toggleLike.isPending}
			onClick={() => toggleLike.mutate(like)}
			className="flex cursor-pointer items-center gap-1.5 p-1 text-foreground"
		>
			<Heart
				className={twMerge(
					'size-5 transition-transform hover:scale-110',
					like.isLiked && 'animate-heart-beat fill-danger text-danger',
				)}
			/>
			<span>{like.likesCount}</span>
		</button>
	)
}
