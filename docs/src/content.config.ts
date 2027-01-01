/**
 * @fileoverview Content collections for the site.
 *
 * - `docs` contains the documentation pages.
 * - `component-library` contains the pages of the component library.
 * @author Nicholas C. Zakas
 */

//-----------------------------------------------------------------------------
// Imports
//-----------------------------------------------------------------------------

import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { docsLoader } from "./lib/docs-loader";

//-----------------------------------------------------------------------------
// Collections
//-----------------------------------------------------------------------------

const docs = defineCollection({
	loader: docsLoader(),
	schema: z.object({
		// a file without a title isn't published; it only adds a link to the index
		title: z.string().optional(),

		// where the page appears in the index of all pages
		navigation: z
			.object({
				key: z.string(),
				parent: z.string().optional(),
				title: z.string().optional(),
				order: z.number().optional(),

				// links to another website instead of to the page
				url: z.url().optional(),
			})
			.optional(),

		// rule pages
		rule_type: z.enum(["problem", "suggestion", "layout"]).optional(),
		related_rules: z.array(z.string()).optional(),
		further_reading: z.array(z.url()).optional(),
		handled_by_typescript: z.boolean().optional(),
		extra_typescript_info: z.string().optional(),

		// the URL for editing pages whose source is in another repository
		edit_link: z.url().optional(),

		// calculated by the loader
		url: z.string(),
		inputPath: z.string(),
	}),
});

const componentLibrary = defineCollection({
	loader: glob({ pattern: "*.mdx", base: "./src/content/component-library" }),
	schema: z.object({
		title: z.string(),
	}),
});

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

export const collections = {
	docs,
	"component-library": componentLibrary,
};
