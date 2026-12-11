/**
 * @fileoverview The sitemap, which is only published when search engines
 * should find the pages of this build (see `HAS_SITEMAP`).
 */

import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { HAS_SITEMAP } from "@/lib/environment.mjs";
import { prettyURL, site, url } from "@/lib/site";

// pages that aren't in a collection
const OTHER_PAGES = [
	"/rules/",
	"/versions/",
	"/languages/",
	"/component-library/",
];

export const GET: APIRoute = async () => {
	if (!HAS_SITEMAP) {
		return new Response(null, { status: 404 });
	}

	const lastmod = new Date().toISOString();
	const pages = [
		...(await getCollection("docs"))
			.filter(entry => entry.data.title)
			.map(entry => entry.data.url),
		...(await getCollection("library")).map(
			entry => `/component-library/${entry.id}.html`,
		),
		...OTHER_PAGES,
	].sort();
	const urls = pages
		.map(
			page => `
	<url>
		<loc>https://${site.hostname}${prettyURL(url(page))}</loc>
		<lastmod>${lastmod}</lastmod>
		<changefreq>weekly</changefreq>
	</url>`,
		)
		.join("");

	return new Response(
		`<?xml version="1.0" encoding="utf-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}
</urlset>
`,
		{ headers: { "Content-Type": "application/xml" } },
	);
};
