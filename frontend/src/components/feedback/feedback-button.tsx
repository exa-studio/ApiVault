import { FeedbackDialog } from '@/components/feedback/feedback-dialog'
import { getSessionUser } from '@/services/api/vault'

/** Reads the session, so it must be rendered inside a `<Suspense>` boundary. */
export async function FeedbackButton() {
	const user = await getSessionUser()
	return <FeedbackDialog isSignedIn={user !== null} />
}
