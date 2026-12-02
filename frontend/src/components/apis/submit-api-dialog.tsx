'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CircleCheck } from 'lucide-react'
import Link from 'next/link'
import { useContext, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { DialogTrigger, OverlayTriggerStateContext } from 'react-aria-components'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { buttonStyles } from '@/components/ui/button-styles'
import { FormField, fieldControlClassName } from '@/components/ui/form-field'
import { Modal } from '@/components/ui/modal'
import { ApiRequestError, callBackend } from '@/services/api/client'
import type { Category } from '@/services/api/types'

// Mirrors the backend `APICreateSerializer`: `name` is a 100-char field, `url` a URLField.
const submitApiSchema = z.object({
	name: z.string().trim().min(1, 'Enter the API name.').max(100, 'Use at most 100 characters.'),
	auth: z.enum(['', 'apiKey', 'OAuth']),
	category: z.string().min(1, 'Choose a category.'),
	url: z.url({ protocol: /^https?$/, error: 'Enter a valid URL, e.g. https://example.com/docs.' }),
	description: z.string().trim().min(1, 'Describe the API.'),
	cors: z.enum(['true', 'false'], { error: 'Choose an option.' }),
	https: z.enum(['true', 'false'], { error: 'Choose an option.' }),
})

type SubmitApiFormValues = z.infer<typeof submitApiSchema>

type SubmitApiDialogProps = {
	isSignedIn: boolean
	triggerVariant?: 'default' | 'inverted'
	/** Content of the button that opens the dialog. */
	children: ReactNode
}

export function SubmitApiDialog({ isSignedIn, triggerVariant, children }: SubmitApiDialogProps) {
	// Controlled so the form is mounted only while open: DialogTrigger keeps its children
	// mounted when closed, and the form state (or "submitted") would survive a close.
	const [isOpen, setOpen] = useState(false)

	return (
		<DialogTrigger isOpen={isOpen} onOpenChange={setOpen}>
			<Button variant={triggerVariant}>{children}</Button>
			{isSignedIn && isOpen && <SubmitApiModal />}
			{!isSignedIn && (
				<Modal title="Submit your API">
					<p className="text-lg">Please login to submit a new API.</p>
				</Modal>
			)}
		</DialogTrigger>
	)
}

function SubmitApiModal() {
	const [isSubmitted, setSubmitted] = useState(false)

	const categoriesQuery = useQuery({
		queryKey: ['categories'],
		queryFn: () => callBackend<Category[]>('categories'),
		staleTime: Infinity,
	})

	const form = useForm<SubmitApiFormValues>({
		resolver: zodResolver(submitApiSchema),
		defaultValues: { name: '', auth: '', category: '', url: '', description: '' },
	})
	const { errors } = form.formState

	const submitApi = useMutation({
		mutationFn: (values: SubmitApiFormValues) =>
			callBackend('create', {
				method: 'POST',
				body: {
					...values,
					category: Number(values.category),
					cors: values.cors === 'true',
					https: values.https === 'true',
				},
			}),
		onSuccess: () => setSubmitted(true),
		onError: (error) => {
			if (error instanceof ApiRequestError && error.status === 401) {
				toast.error('Your session has expired. Please sign in again.')
				return
			}
			if (error instanceof ApiRequestError && error.status === 400) {
				toast.error('The API was rejected: check the fields and try again.')
				return
			}
			console.error(error)
			toast.error('Something went wrong while submitting the API.')
		},
	})

	if (isSubmitted) {
		return (
			<Modal
				title="API Submitted"
				footer={
					// Keys match the form footer: React keeps the focused button's DOM node,
					// so keyboard users stay inside the dialog after submitting.
					<>
						<p key="hint" className="mr-auto opacity-70">
							Your API will be reviewed soon!
						</p>
						<CheckApisLink key="check" />
						<Button key="primary" slot="close">
							Close
						</Button>
					</>
				}
			>
				<CircleCheck className="mx-auto my-6 size-20 text-attribute" />
			</Modal>
		)
	}

	return (
		<Modal
			title="Submit your API"
			footer={
				<>
					<p key="hint" className="mr-auto opacity-70">
						All fields are mandatory!
					</p>
					{/* `isPending` (not `isDisabled`) keeps focus on the button while sending. */}
					<Button
						key="primary"
						type="submit"
						form="submit-api-form"
						variant="inverted"
						isPending={submitApi.isPending}
					>
						Submit your API
					</Button>
				</>
			}
		>
			<form
				id="submit-api-form"
				noValidate
				onSubmit={form.handleSubmit((values) => submitApi.mutate(values))}
				className="grid gap-4 sm:grid-cols-2"
			>
				<FormField label="Name" htmlFor="api-name" error={errors.name?.message}>
					<input
						id="api-name"
						placeholder="Your API name"
						aria-invalid={errors.name !== undefined}
						className={fieldControlClassName}
						{...form.register('name')}
					/>
				</FormField>
				<FormField label="Auth" htmlFor="api-auth">
					<select id="api-auth" className={fieldControlClassName} {...form.register('auth')}>
						<option value="">None</option>
						<option value="apiKey">API Key</option>
						<option value="OAuth">OAuth</option>
					</select>
				</FormField>
				<FormField
					label="Category"
					htmlFor="api-category"
					error={errors.category?.message}
					className="sm:col-span-2"
				>
					<select
						id="api-category"
						aria-invalid={errors.category !== undefined}
						className={fieldControlClassName}
						{...form.register('category')}
					>
						<option value="" disabled>
							{categoriesQuery.isError ? 'Could not load the categories' : 'Select category'}
						</option>
						{categoriesQuery.data?.map((category) => (
							<option key={category.id} value={category.id}>
								{category.name}
							</option>
						))}
					</select>
				</FormField>
				<FormField
					label="URL"
					htmlFor="api-url"
					error={errors.url?.message}
					className="sm:col-span-2"
				>
					<input
						id="api-url"
						type="url"
						placeholder="Documentation URL"
						aria-invalid={errors.url !== undefined}
						className={fieldControlClassName}
						{...form.register('url')}
					/>
				</FormField>
				<FormField
					label="Description"
					htmlFor="api-description"
					error={errors.description?.message}
					className="sm:col-span-2"
				>
					<input
						id="api-description"
						placeholder="Describe your API"
						aria-invalid={errors.description !== undefined}
						className={fieldControlClassName}
						{...form.register('description')}
					/>
				</FormField>
				<FormField label="Does your API use CORS?" htmlFor="api-cors" error={errors.cors?.message}>
					<YesNoSelect
						id="api-cors"
						isInvalid={errors.cors !== undefined}
						{...form.register('cors')}
					/>
				</FormField>
				<FormField label="Is your API HTTPS?" htmlFor="api-https" error={errors.https?.message}>
					<YesNoSelect
						id="api-https"
						isInvalid={errors.https !== undefined}
						{...form.register('https')}
					/>
				</FormField>
			</form>
		</Modal>
	)
}

// The dialog lives in the layout and survives navigation, so close it explicitly.
function CheckApisLink() {
	const dialogState = useContext(OverlayTriggerStateContext)

	return (
		<Link href="/user/apis" onClick={() => dialogState?.close()} className={buttonStyles()}>
			Check APIs
		</Link>
	)
}

type YesNoSelectProps = React.ComponentProps<'select'> & { isInvalid: boolean }

function YesNoSelect({ isInvalid, ...props }: YesNoSelectProps) {
	return (
		<select defaultValue="" aria-invalid={isInvalid} className={fieldControlClassName} {...props}>
			<option value="" disabled>
				Choose an option
			</option>
			<option value="true">Yes</option>
			<option value="false">No</option>
		</select>
	)
}
