// Shapes returned by the backend HTTP contract (see "HTTP Contract to Preserve" in CLAUDE.md).

export type ApiItem = {
	id: number
	name: string
	/** `'apiKey'`, `'OAuth'` or `''` for new submissions; a few published APIs carry legacy values. */
	auth: string
	/** Category name, not id. */
	category: string
	cors: boolean
	description: string
	https: boolean
	url: string
	likes_count: number
	liked_by_user: boolean
}

/** A submission waiting for moderation: it has no like data. */
export type PendingApiItem = Omit<ApiItem, 'likes_count' | 'liked_by_user'>

export type Category = {
	id: number
	name: string
}

export type TrendingCategory = {
	name: string
	api_count: number
}

export type SessionUser = {
	username: string
	email: string
	picture: string
}

export type GoogleLoginResponse = SessionUser & {
	tokens: { access: string; refresh: string }
}

export type GithubContributor = {
	id: number
	login: string
	avatar_url: string
	html_url: string
}
