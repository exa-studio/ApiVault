/** @type {import('prettier').Config & import('prettier-plugin-tailwindcss').PluginOptions} */
const config = {
	arrowParens: 'always',
	bracketSpacing: true,
	endOfLine: 'lf',
	jsxSingleQuote: false,
	semi: false,
	singleQuote: true,
	trailingComma: 'all',
	tabWidth: 2,
	useTabs: true,
	printWidth: 100,
	plugins: ['prettier-plugin-tailwindcss'],
	// Tailwind v4 has no JS config: the plugin reads the theme from the CSS entry point.
	tailwindStylesheet: './src/app/globals.css',
	tailwindFunctions: ['clsx', 'cva', 'cx', 'tv', 'twMerge'],
}

export default config
