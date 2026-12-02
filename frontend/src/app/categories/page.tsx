import { redirect } from 'next/navigation'

// There is no category index: the home page lists the trending categories.
export default function CategoriesPage() {
	redirect('/')
}
