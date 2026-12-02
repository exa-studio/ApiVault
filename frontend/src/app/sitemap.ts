import type { MetadataRoute } from 'next'

import { categoryHref, categoryNames } from '@/lib/categories'
import { SITE_URL } from '@/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
	const staticPages: MetadataRoute.Sitemap = [
		'/',
		'/contributors',
		'/privacy-policy',
		'/cookie-policy',
	].map((path) => ({
		url: `${SITE_URL}${path}`,
		changeFrequency: 'daily',
		priority: path === '/' ? 1 : 0.5,
	}))
	const categoryPages: MetadataRoute.Sitemap = categoryNames.map((categoryName) => ({
		url: `${SITE_URL}${categoryHref(categoryName)}`,
		changeFrequency: 'daily',
		priority: 0.7,
	}))

	return [...staticPages, ...categoryPages]
}
