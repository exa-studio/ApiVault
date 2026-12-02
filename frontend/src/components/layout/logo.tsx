import Image from 'next/image'

/** The wordmark has a light and a dark variant; CSS shows the one for the current theme. */
export function Logo({ width }: { width: number }) {
	const height = Math.round(width / 5.8)

	return (
		<>
			<Image
				src="/img/apivault-full-dark-nobg.png"
				alt="ApiVault"
				width={width}
				height={height}
				priority
				className="light:hidden"
			/>
			<Image
				src="/img/apivault-full-light-nobg.png"
				alt="ApiVault"
				width={width}
				height={height}
				priority
				className="hidden light:block"
			/>
		</>
	)
}
