import {
	AtSign,
	Banknote,
	BanknoteArrowUp,
	Bitcoin,
	Book,
	Bot,
	Box,
	Brain,
	BriefcaseBusiness,
	BriefcaseMedical,
	Calendar,
	CalendarCheck,
	Camera,
	Car,
	ChartGantt,
	CircleUser,
	Cloud,
	CloudSunRain,
	Code,
	Coins,
	Database,
	Dumbbell,
	Earth,
	Film,
	Folder,
	FolderOpen,
	Gamepad2,
	Gem,
	GitFork,
	IdCard,
	Landmark,
	Laugh,
	Link,
	LockKeyholeOpen,
	Music,
	Newspaper,
	Paintbrush,
	PawPrint,
	Pizza,
	Rocket,
	SearchCode,
	ShieldHalf,
	ShoppingBag,
	Smartphone,
	SpellCheck,
	SquareCheck,
	Sprout,
	Terminal,
	Users,
	Video,
	VirusOff,
	Wrench,
	type LucideIcon,
} from 'lucide-react'

/*
 * The categories seeded in the backend (`backend/fixtures/categories.json`), in
 * the order the sidebar lists them. They drive navigation, static params, and the
 * sitemap, so the category pages exist even before the backend is reachable.
 */
const categoryIcons: Record<string, LucideIcon> = {
	Animals: PawPrint,
	Anime: Film,
	'Anti-Malware': VirusOff,
	'Art & Design': Paintbrush,
	'Authentication & Authorization': LockKeyholeOpen,
	Blockchain: Bitcoin,
	Books: Book,
	Business: Banknote,
	Calendar: Calendar,
	'Cloud Storage & File Sharing': Cloud,
	'Continuous Integration': Wrench,
	Cryptocurrency: Gem,
	'Currency Exchange': BanknoteArrowUp,
	'Data Validation': SquareCheck,
	Development: Code,
	Dictionaries: SpellCheck,
	'Documents & Productivity': FolderOpen,
	Email: AtSign,
	Entertainment: Laugh,
	Environment: Sprout,
	Events: CalendarCheck,
	Finance: Coins,
	'Food & Drink': Pizza,
	'Games & Comics': Gamepad2,
	Geocoding: Earth,
	Government: Landmark,
	Health: BriefcaseMedical,
	Jobs: BriefcaseBusiness,
	'Machine Learning': Bot,
	Music: Music,
	News: Newspaper,
	'Open Data': Database,
	'Open Source Projects': GitFork,
	Patent: IdCard,
	Personality: CircleUser,
	Phone: Smartphone,
	Photography: Camera,
	Programming: Terminal,
	'Science & Math': Brain,
	Security: ShieldHalf,
	Shopping: ShoppingBag,
	Social: Users,
	'Sports & Fitness': Dumbbell,
	'Test Data': Box,
	'Text Analysis': SearchCode,
	Tracking: ChartGantt,
	Transportation: Rocket,
	'URL Shorteners': Link,
	Vehicle: Car,
	Video: Video,
	Weather: CloudSunRain,
}

export const categoryNames = Object.keys(categoryIcons)

/**
 * The known category a `/categories/{segment}` URL names, or null.
 * Both forms of the segment are accepted because Next.js hands it to the page
 * sometimes URL-decoded ("Art & Design") and sometimes still encoded
 * ("Art%20%26%20Design"), and the proxy always sees it encoded.
 */
export function resolveCategoryName(segment: string): string | null {
	if (Object.hasOwn(categoryIcons, segment)) {
		return segment
	}

	let decodedSegment: string
	try {
		decodedSegment = decodeURIComponent(segment)
	} catch {
		// A malformed escape such as "%" names no category.
		return null
	}

	return Object.hasOwn(categoryIcons, decodedSegment) ? decodedSegment : null
}

/** Categories added to the backend after this list fall back to a generic folder icon. */
export function getCategoryIcon(name: string): LucideIcon {
	return categoryIcons[name] ?? Folder
}

export function categoryHref(name: string) {
	return `/categories/${encodeURIComponent(name)}`
}
