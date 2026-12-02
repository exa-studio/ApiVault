import type { Metadata } from 'next'

import { LegalPage } from '@/components/page/legal-page'

export const metadata: Metadata = {
	title: 'Cookie Policy',
}

export default function CookiePolicyPage() {
	return (
		<LegalPage title="COOKIE POLICY">
			<p>
				This is the Cookie Policy for APIVault, accessible from{' '}
				<a href="https://apivault.dev">https://apivault.dev</a>
			</p>
			<h2>What Are Cookies?</h2>
			<p>
				As is common practice with almost all professional websites this site uses cookies, which
				are tiny files that are downloaded to your computer, to improve your experience. This page
				describes what information they gather, how we use it and why we sometimes need to store
				these cookies. We will also share how you can prevent these cookies from being stored
				however this may downgrade or &apos;break&apos; certain elements of the sites functionality.
			</p>
			<h2>How We Use Cookies</h2>
			<p>
				We use cookies for a variety of reasons detailed below. Unfortunately in most cases there
				are no industry standard options for disabling cookies without completely disabling the
				functionality and features they add to this site. It is recommended that you leave on all
				cookies if you are not sure whether you need them or not in case they are used to provide a
				service that you use.
			</p>
			<h2>Disabling Cookies</h2>
			<p>
				You can prevent the setting of cookies by adjusting the settings on your browser (see your
				browser Help for how to do this). Be aware that disabling cookies will affect the
				functionality of this and many other websites that you visit. Disabling cookies will usually
				result in also disabling certain functionality and features of the this site. Therefore it
				is recommended that you do not disable cookies. This Cookies Policy was created with the
				help of the{' '}
				<a
					href="https://www.cookiepolicygenerator.com/cookie-policy-generator/"
					target="_blank"
					rel="noopener noreferrer"
				>
					Cookies Policy Generator
				</a>
				.
			</p>
			<h2>The Cookies We Set</h2>
			<p>
				When you sign in, we set a cookie that keeps you signed in for up to 15 days. Your theme
				preference (dark or light) is stored in your browser&apos;s local storage so that it is
				remembered on your next visit.
			</p>
			<h2>Third Party Cookies</h2>
			<p>
				In some special cases we also use cookies provided by trusted third parties. Signing in uses
				Google Sign-In, which may set its own cookies to authenticate you with your Google account.
				For more information, see the Google Privacy Policy.
			</p>
			<h2>More Information</h2>
			<p>
				Hopefully that has clarified things for you and as was previously mentioned if there is
				something that you aren&apos;t sure whether you need or not it&apos;s usually safer to leave
				cookies enabled in case it does interact with one of the features you use on our site.
			</p>
			<p>
				For more general information on cookies, please read{' '}
				<a
					href="https://www.cookiepolicygenerator.com/sample-cookies-policy/"
					target="_blank"
					rel="noopener noreferrer"
				>
					the Cookies Policy
				</a>{' '}
				article.
			</p>
			<p>
				However if you are still looking for more information then you can contact us through one of
				our preferred contact methods:
				<br />
				email: <a href="mailto:info@exifly.it">info@exifly.it</a>
			</p>
		</LegalPage>
	)
}
