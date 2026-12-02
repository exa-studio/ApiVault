'use server'

import { z } from 'zod'

import { BackendError, fetchBackend } from '@/services/api/backend'
import type { GoogleLoginResponse } from '@/services/api/types'
import { clearAccessToken, storeAccessToken } from '@/lib/session'

const googleCredentialSchema = z.string().min(1)

export type SignInResult = { ok: true } | { ok: false; message: string }

/**
 * Exchanges the Google ID token for a backend JWT and keeps the JWT in an
 * httpOnly cookie. The refresh token is discarded: it outlives the access
 * token by a single day, so sessions simply end when the access token expires.
 */
export async function signInWithGoogle(credential: unknown): Promise<SignInResult> {
	const parsedCredential = googleCredentialSchema.safeParse(credential)
	if (!parsedCredential.success) {
		return { ok: false, message: 'Missing Google credential.' }
	}

	try {
		const login = await fetchBackend<GoogleLoginResponse>('auth/google/', {
			method: 'POST',
			body: JSON.stringify({ auth_token: parsedCredential.data }),
		})
		await storeAccessToken(login.tokens.access)
		return { ok: true }
	} catch (error) {
		if (error instanceof BackendError && error.status < 500) {
			return { ok: false, message: 'Google sign-in was rejected. Please try again.' }
		}
		throw error
	}
}

export async function signOut() {
	await clearAccessToken()
}
