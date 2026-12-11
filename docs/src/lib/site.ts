/**
 * @fileoverview Access to the text and settings for the site, and helpers
 * for creating URLs.
 * @author Nicholas C. Zakas
 */

//-----------------------------------------------------------------------------
// Imports
//-----------------------------------------------------------------------------

import GithubSlugger from "github-slugger";
import { load as loadYaml } from "js-yaml";
import markdownIt from "markdown-it";
import config from "../_data/config.json";
import languages from "../_data/languages.json";
import links from "../_data/links.json";
import navigation from "../_data/navigation.json";
import { PATH_PREFIX, SITE_NAME } from "./environment.mjs";

//-----------------------------------------------------------------------------
// Helpers
//-----------------------------------------------------------------------------

const snippetMarkdown = markdownIt({ html: true });

// the contents of the site files, keyed by path
const sites = import.meta.glob<string>("../_data/sites/*.yml", {
	query: "?raw",
	import: "default",
	eager: true,
});

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

export {
	GIT_BRANCH,
	HEAD,
	NOINDEX,
	PATH_PREFIX,
	isNumberVersion,
} from "./environment.mjs";
export { config, languages, links, navigation };

/**
 * The text and settings for the site, from `src/_data/sites/<name>.yml`.
 */
export const site: any = loadYaml(sites[`../_data/sites/${SITE_NAME}.yml`]);

/**
 * Adds the path that the site is published under to a URL of the site.
 * @param path A URL that starts at the root of the site, such as `/rules/`.
 * @returns The URL to link to, such as `/docs/latest/rules/`.
 */
export function url(path: string): string {
	if (!path.startsWith("/") || path.startsWith("//")) {
		return path;
	}

	return PATH_PREFIX + path.slice(1);
}

/**
 * Removes the `.html` suffix from a URL. Pages are published as `.html`
 * files (except for index pages, whose URL ends with a slash), but the
 * server doesn't need the suffix to find them.
 * @param pageUrl The URL of a page.
 * @returns The URL without the suffix.
 */
export function prettyURL(pageUrl: string): string {
	return pageUrl.endsWith(".html")
		? pageUrl.slice(0, -".html".length)
		: pageUrl;
}

/**
 * Replaces each placeholder in a string, such as `CURRENT`, with its value.
 * @param text The text containing placeholders.
 * @param values The values to insert, keyed by placeholder.
 * @returns The text with all placeholders replaced.
 */
export function fill(
	text: string,
	values: Record<string, string | number>,
): string {
	return Object.entries(values).reduce(
		(result, [placeholder, value]) =>
			result.replaceAll(placeholder, String(value)),
		text,
	);
}

/**
 * Creates the ID that a heading with the given text has.
 * @param text The text of the heading.
 * @returns The ID.
 */
export function slugify(text: string | undefined): string {
	return text ? GithubSlugger.slug(text) : "";
}

/**
 * Renders a small piece of Markdown, such as a rule description.
 * @param text The Markdown text.
 * @returns The HTML.
 */
export function markdown(text: string): string {
	return snippetMarkdown.render(text);
}

/**
 * Returns attributes for a link based on whether it points to the current
 * page or to a parent of the current page.
 * @param itemUrl The URL of the link in question.
 * @param pageUrl The URL of the page being rendered.
 * @returns The attributes to spread onto the link.
 */
export function getLinkActiveState(
	itemUrl: string,
	pageUrl: string,
): Record<string, string> {
	const attributes: Record<string, string> = {};

	if (itemUrl === pageUrl) {
		attributes["aria-current"] = "page";
	}

	if (itemUrl.length > 1 && pageUrl.indexOf(itemUrl) === 0) {
		attributes["data-current"] = "true";
	}

	return attributes;
}

/**
 * Renders a piece of Markdown that is part of a line of text, such as the
 * description of a rule in a list.
 * @param text The Markdown text.
 * @returns The HTML, which isn't wrapped in a paragraph.
 */
export function markdownInline(text: string): string {
	return snippetMarkdown.renderInline(text);
}
