import { FolderPlus } from 'lucide-react'

import { SubmitApiDialog } from '@/components/apis/submit-api-dialog'
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button'
import { UserMenu } from '@/components/auth/user-menu'
import { requireEnv } from '@/lib/env'
import { getSessionUser } from '@/services/api/vault'

/** Reads the session, so it must be rendered inside a `<Suspense>` boundary. */
export async function NavbarActions() {
	const user = await getSessionUser()

	return (
		<>
			<SubmitApiDialog isSignedIn={user !== null} triggerVariant="inverted">
				<FolderPlus className="size-4" />
				Submit API
			</SubmitApiDialog>
			{user ? (
				<UserMenu username={user.username} picture={user.picture} />
			) : (
				<GoogleSignInButton clientId={requireEnv('GOOGLE_CLIENT_ID')} />
			)}
		</>
	)
}
