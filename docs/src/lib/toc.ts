/**
 * @fileoverview Creates the table of contents of a page from its headings.
 * @author Nicholas C. Zakas
 */

//-----------------------------------------------------------------------------
// Type Definitions
//-----------------------------------------------------------------------------

interface Item {
	slug?: string;
	text?: string;
	level: number;
	children: Item[];
	parent: Item;
}

//-----------------------------------------------------------------------------
// Helpers
//-----------------------------------------------------------------------------

// the `<h2>`, `<h3>`, and `<h4>` elements that have an ID
const HEADING =
	/<h(?<level>[234])\b(?<attributes>[^>]*)>(?<content>[\s\S]*?)<\/h\k<level>>/gu;
const ID = /\sid="(?<id>[^"]+)"/u;
const TAG = /<[^>]+>/gu;

/**
 * Retrieves the text of a heading, for use in HTML.
 * @param content The HTML inside of the heading.
 * @returns The text, in which characters that are special in HTML are
 *      still escaped.
 */
function getText(content: string): string {
	let text = content;
	let previous;

	// removing a tag can leave another one behind, as in `<scr<b>ipt>`
	do {
		previous = text;
		text = text.replace(TAG, "");
	} while (text !== previous);

	// what is left is text, so it can't contain the start of a tag
	return text.replaceAll("<", "&lt;").replaceAll(">", "&gt;").trim();
}

/**
 * Finds the item that a heading belongs under.
 * @param previous The item for the previous heading.
 * @param current The item for the heading.
 * @returns The parent of the heading.
 */
function getParent(previous: Item, current: Item): Item {
	if (current.level > previous.level) {
		return previous;
	}

	if (current.level === previous.level) {
		return previous.parent;
	}

	return getParent(previous.parent, current);
}

/**
 * Creates the markup for an item and the items below it.
 * @param item The item to render.
 * @returns The HTML.
 */
function renderItem(item: Item): string {
	let markup = "";

	if (item.slug && item.text) {
		markup += `<li><a href="#${item.slug}">${item.text}</a>`;
	}

	if (item.children.length > 0) {
		markup += `<ol>${item.children.map(renderItem).join("")}</ol>`;
	}

	if (item.slug && item.text) {
		markup += "</li>";
	}

	return markup;
}

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

/**
 * Creates a nested list of links to the headings in the content of a page.
 * @param html The content of the page.
 * @returns The HTML of the table of contents, which is an empty string when
 *      the content doesn't have any headings.
 */
export function createToc(html: string): string {
	const root = { level: 0, children: [] } as unknown as Item;
	let previous = root;

	root.parent = root;

	for (const { groups } of html.matchAll(HEADING)) {
		const slug = ID.exec(groups!.attributes)?.groups!.id;

		if (!slug) {
			continue;
		}

		const current = {
			slug,
			text: getText(groups!.content),
			level: Number(groups!.level),
			children: [],
		} as unknown as Item;

		current.parent = getParent(previous, current);
		current.parent.children.push(current);
		previous = current;
	}

	return root.children.length
		? `<nav class="c-toc">${renderItem(root)}</nav>`
		: "";
}
