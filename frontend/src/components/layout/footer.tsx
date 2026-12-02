import Image from 'next/image'
import Link from 'next/link'

import { GithubIcon } from '@/components/ui/github-icon'
import packageJson from '../../../package.json'

const linkClassName = 'px-2 text-foreground hover:text-foreground-strong'

export function Footer() {
	return (
		<footer className="mt-12 flex flex-col gap-6 border-t border-border py-6 md:flex-row md:items-center md:justify-between">
			<p>
				2024 &copy; Exifly
				<br />
				Coded by those{' '}
				<Link href="/contributors" className="font-semibold text-link hover:text-[rgb(0,201,232)]">
					wonderful people
				</Link>
			</p>
			<Link href="/" aria-label="Home" className="md:mx-auto">
				<Image
					src="/img/apivault-dark-nobg.png"
					alt=""
					width={30}
					height={30}
					className="light:hidden"
				/>
				<Image
					src="/img/apivault-light-nobg.png"
					alt=""
					width={30}
					height={30}
					className="hidden light:block"
				/>
			</Link>
			<ul className="flex flex-wrap items-center">
				<li>
					<span className={linkClassName}>{packageJson.version}</span>
				</li>
				<li>
					<a
						href="https://github.com/Exifly/ApiVault"
						target="_blank"
						rel="noopener noreferrer"
						title="Check out our github repository"
						className={linkClassName}
					>
						<GithubIcon className="inline size-4" />
					</a>
				</li>
				<li>
					<a href="mailto:info@exifly.it" title="Send us an Email" className={linkClassName}>
						Contact
					</a>
				</li>
				<li>
					<a
						href="https://ko-fi.com/apivault"
						target="_blank"
						rel="noopener noreferrer"
						className={linkClassName}
					>
						Sponsor
					</a>
				</li>
				<li>
					<Link href="/cookie-policy" className={linkClassName}>
						Cookie Policy
					</Link>
				</li>
				<li>
					<Link href="/privacy-policy" className={linkClassName}>
						Privacy Policy
					</Link>
				</li>
			</ul>
		</footer>
	)
}
