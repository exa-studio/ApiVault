import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
	// The Docker image runs the self-contained server from `.next/standalone`.
	output: 'standalone',
	poweredByHeader: false,
	cacheComponents: true,
	partialPrefetching: true,
	turbopack: {
		rules: {
			'*.css': {
				loaders: ['@tailwindcss/turbopack'],
				as: '*.css',
			},
		},
	},
}

export default nextConfig
