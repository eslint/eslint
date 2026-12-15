/**
 * @fileoverview Astro configuration file
 * @author Nicholas C. Zakas
 */

//-----------------------------------------------------------------------------
// Imports
//-----------------------------------------------------------------------------

import fs from "node:fs";
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import { load as loadYaml } from "js-yaml";
import staticFiles from "./src/integrations/static-files.mjs";
import { PATH_PREFIX, SITE_NAME } from "./src/lib/environment.mjs";

//-----------------------------------------------------------------------------
// Site Data
//-----------------------------------------------------------------------------

const site = loadYaml(
	fs.readFileSync(
		new URL(`./src/_data/sites/${SITE_NAME}.yml`, import.meta.url),
		"utf8",
	),
);

//-----------------------------------------------------------------------------
// Config
//-----------------------------------------------------------------------------

export default defineConfig({
	site: `https://${site.hostname}`,
	output: "static",

	// eslint.org serves the site from this path, such as `/docs/latest/`
	base: PATH_PREFIX,

	build: {
		// `src/pages/rules/[name].astro` is published as `rules/<name>.html`
		format: "preserve",

		// every page uses the same stylesheet, so let the browser cache it
		inlineStylesheets: "never",
	},

	// keep the generated markup readable and whitespace-faithful
	compressHTML: false,

	server: {
		port: 2023,
	},

	integrations: [mdx(), staticFiles()],

	markdown: {
		// the site ships its own Prism theme in syntax-highlighter.scss
		syntaxHighlight: "prism",
	},

	vite: {
		css: {
			preprocessorOptions: {
				scss: {
					quietDeps: true,
				},
			},
		},
	},
});
