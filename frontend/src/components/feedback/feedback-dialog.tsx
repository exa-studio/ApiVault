'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { CircleCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { DialogTrigger } from 'react-aria-components'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { FormField, fieldControlClassName } from '@/components/ui/form-field'
import { Modal } from '@/components/ui/modal'
import { ApiRequestError, callBackend } from '@/services/api/client'

const MESSAGE_MAX_LENGTH = 150

// Mirrors the backend `Feedback` model: name ≤ 30 chars, message ≤ 150 chars.
const feedbackSchema = z.object({
	name: z.string().trim().max(30, 'Use at most 30 characters.'),
	email: z.union([z.literal(''), z.email('Enter a valid email or leave it empty.')]),
	message: z
		.string()
		.trim()
		.min(1, 'Write a message.')
		.max(MESSAGE_MAX_LENGTH, `Use at most ${MESSAGE_MAX_LENGTH} characters.`),
})

type FeedbackFormValues = z.infer<typeof feedbackSchema>

/** Floating "Feedback" button, bottom right on every page. */
export function FeedbackDialog({ isSignedIn }: { isSignedIn: boolean }) {
	// Controlled so the form is mounted only while open: DialogTrigger keeps its children
	// mounted when closed, and the form state (or "submitted") would survive a close.
	const [isOpen, setOpen] = useState(false)

	return (
		<DialogTrigger isOpen={isOpen} onOpenChange={setOpen}>
			<Button variant="inverted" className="fixed right-3 bottom-3 z-30 text-[13px]">
				Feedback
			</Button>
			{isSignedIn && isOpen && <FeedbackModal />}
			{!isSignedIn && (
				<Modal title="FEEDBACK">
					<p className="text-lg">Please login to send us your feedback.</p>
				</Modal>
			)}
		</DialogTrigger>
	)
}

function FeedbackModal() {
	const [isSubmitted, setSubmitted] = useState(false)

	const form = useForm<FeedbackFormValues>({
		resolver: zodResolver(feedbackSchema),
		defaultValues: { name: '', email: '', message: '' },
	})
	const { errors } = form.formState
	const messageLength = useWatch({ control: form.control, name: 'message' }).length

	const sendFeedback = useMutation({
		mutationFn: (values: FeedbackFormValues) =>
			callBackend('interaction/feedback', { method: 'POST', body: values }),
		onSuccess: () => setSubmitted(true),
		onError: (error) => {
			if (error instanceof ApiRequestError && error.status === 401) {
				toast.error('Your session has expired. Please sign in again.')
				return
			}
			console.error(error)
			toast.error('Something went wrong while sending your feedback.')
		},
	})

	if (isSubmitted) {
		return (
			<Modal
				title="Feedback Submitted"
				footer={
					// Same key as the submit button: React keeps the focused DOM node, so
					// keyboard users stay inside the dialog and can close it.
					<Button key="primary" slot="close">
						Close
					</Button>
				}
			>
				<CircleCheck className="mx-auto my-6 size-20 text-attribute" />
				<p className="text-center">Thank you for helping us improve ApiVault!</p>
			</Modal>
		)
	}

	return (
		<Modal
			title="FEEDBACK"
			footer={
				// `isPending` (not `isDisabled`) keeps focus on the button while sending.
				<Button
					key="primary"
					type="submit"
					form="feedback-form"
					variant="inverted"
					isPending={sendFeedback.isPending}
				>
					Send feedback
				</Button>
			}
		>
			<form
				id="feedback-form"
				noValidate
				onSubmit={form.handleSubmit((values) => sendFeedback.mutate(values))}
				className="flex flex-col gap-4"
			>
				<FormField label="Name (optional)" htmlFor="feedback-name" error={errors.name?.message}>
					<input
						id="feedback-name"
						placeholder="Your name"
						aria-invalid={errors.name !== undefined}
						className={fieldControlClassName}
						{...form.register('name')}
					/>
				</FormField>
				<FormField label="Email (optional)" htmlFor="feedback-email" error={errors.email?.message}>
					<input
						id="feedback-email"
						type="email"
						placeholder="Your email"
						aria-invalid={errors.email !== undefined}
						className={fieldControlClassName}
						{...form.register('email')}
					/>
				</FormField>
				<FormField
					label={`Message (${messageLength}/${MESSAGE_MAX_LENGTH})`}
					htmlFor="feedback-message"
					error={errors.message?.message}
				>
					<textarea
						id="feedback-message"
						rows={4}
						placeholder="Your message"
						aria-invalid={errors.message !== undefined}
						className={fieldControlClassName}
						{...form.register('message')}
					/>
				</FormField>
			</form>
		</Modal>
	)
}
