import 'server-only'

/** Reads a variable the server cannot run without; set it in `.env.local` or the container. */
export function requireEnv(name: 'API_URL' | 'GOOGLE_CLIENT_ID'): string {
	const value = process.env[name]
	if (!value) {
		throw new Error(`${name} is not set. See frontend/.env.example.`)
	}

	return value
}
