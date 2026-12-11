/**
 * @fileoverview Creates the index of all documentation pages. A page appears
 * in the index when its front matter has a `navigation` object:
 *
 *     navigation:
 *         key: configure eslint    # identifies the page
 *         parent: use eslint       # the `key` of the page it is listed under
 *         title: Configure ESLint  # the text of the link
 *         order: 3                 # its position among its siblings
 *         url: https://example.com # links somewhere else (optional)
 * @author Nicholas C. Zakas
 */

//-----------------------------------------------------------------------------
// Imports
//-----------------------------------------------------------------------------

import { getCollection } from "astro:content";

//-----------------------------------------------------------------------------
// Type Definitions
//-----------------------------------------------------------------------------

export interface NavEntry {
	/** Identifies the page. */
	key: string;

	/** The text of the link. */
	title: string;

	/**
	 * The URL of the page from the root of the site, such as
	 * `/use/getting-started.html`.
	 */
	url: string;

	/** The pages listed under this one. */
	children: NavEntry[];
}

interface NavPage {
	key: string;
	parent?: string;
	title?: string;
	order?: number;
	url: string;
}

//-----------------------------------------------------------------------------
// Data
//-----------------------------------------------------------------------------

// pages in the index that aren't in the `docs` collection
const OTHER_PAGES: NavPage[] = [
	{
		key: "rules",
		parent: "use eslint",
		title: "Rules Reference",
		order: 5,
		url: "/rules/",
	},
];

//-----------------------------------------------------------------------------
// Helpers
//-----------------------------------------------------------------------------

/**
 * Finds the entries that are listed under a page.
 * @param pages All of the pages in the index.
 * @param parent The key of the page, or `undefined` for the top level.
 * @returns The entries, in order.
 */
function findEntries(pages: NavPage[], parent?: string): NavEntry[] {
	return pages
		.filter(page => (parent ? page.parent === parent : !page.parent))
		.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
		.map(page => ({
			key: page.key,
			title: page.title ?? page.key,
			url: page.url,
			children: findEntries(pages, page.key),
		}));
}

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

/**
 * Retrieves the index of all documentation pages.
 * @returns The top-level entries of the index.
 */
export async function getNavigation(): Promise<NavEntry[]> {
	const pages = (await getCollection("docs"))
		.filter(entry => entry.data.navigation)
		.map(entry => ({ url: entry.data.url, ...entry.data.navigation! }))
		.concat(OTHER_PAGES)
		.sort((a, b) => a.url.localeCompare(b.url));

	return findEntries(pages);
}
