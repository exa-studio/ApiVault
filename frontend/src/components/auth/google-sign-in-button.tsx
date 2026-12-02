'use client'

import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { signInWithGoogle } from '@/services/auth/actions'

/** `clientId` comes from the server at request time, so one build serves every environment. */
export function GoogleSignInButton({ clientId }: { clientId: string }) {
	const router = useRouter()
	const queryClient = useQueryClient()

	async function handleCredential(credential: string | undefined) {
		const result = await signInWithGoogle(credential)
		if (!result.ok) {
			toast.error(result.message)
			return
		}

		// Cached responses were fetched anonymously (e.g. without `liked_by_user`).
		queryClient.clear()
		router.refresh()
	}

	return (
		<GoogleOAuthProvider clientId={clientId}>
			<GoogleLogin
				onSuccess={(response) => handleCredential(response.credential)}
				onError={() => toast.error('Google sign-in failed. Please try again.')}
				theme="filled_black"
				size="large"
				text="signin"
				shape="square"
			/>
		</GoogleOAuthProvider>
	)
}
