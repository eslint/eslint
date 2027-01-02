/**
 * @fileoverview Tests for the documentation page index.
 * @author Nitin Kumar
 */
"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const assert = require("chai").assert;
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {
	docsPageExists,
	normalizeDocsRoute,
} = require("../../docs/src/assets/js/docs-page-index");
const {
	isInternalDocsRoute,
	parseArgs,
	routeForContentFile,
	routesForVersionItem,
	versionBranchForCheckout,
	versionBranchFromEnv,
} = require("../../docs/tools/update-docs-page-index");

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

const pages = {
	"/docs/v8.x/": ["", "rules/no-undef", "use"],
	"/docs/latest/": [
		"",
		"rules/no-undef",
		"rules/preserve-caught-error",
		"use",
	],
};

const directoryPermalinks = {
	"docs/src": "{{ page.filePathStem }}.html",
	"docs/src/library": "/component-library/{{ page.fileSlug }}.html",
};

/**
 * Loads the generated page index the way the browser script does.
 * @returns {Object<string, string[]>} Version path to routes.
 */
function loadGeneratedPages() {
	const source = fs.readFileSync(
		path.join(__dirname, "../../docs/src/assets/js/docs-pages.js"),
		"utf8",
	);
	const context = { window: {} };

	vm.runInNewContext(source, context);
	return context.window.ESLINT_DOCS_PAGES;
}

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

describe("docs page index", () => {
	describe("normalizeDocsRoute()", () => {
		it("strips slashes, index, html, queries, and hashes", () => {
			assert.strictEqual(
				normalizeDocsRoute("/rules/no-undef/"),
				"rules/no-undef",
			);
			assert.strictEqual(normalizeDocsRoute("use/index.html"), "use");
			assert.strictEqual(normalizeDocsRoute("/index.html"), "");
			assert.strictEqual(
				normalizeDocsRoute("rules/no-undef?x=1#rule-details"),
				"rules/no-undef",
			);
			assert.strictEqual(
				normalizeDocsRoute("rules/no%2Dundef?x=1#rule-details"),
				"rules/no-undef",
			);
		});
	});

	describe("docsPageExists()", () => {
		it("matches equivalent spellings of a published route", () => {
			assert.strictEqual(
				docsPageExists(pages, "/docs/v8.x/", "rules/no-undef"),
				true,
			);
			assert.strictEqual(
				docsPageExists(pages, "/docs/v8.x", "/rules/no-undef/"),
				true,
			);
			assert.strictEqual(
				docsPageExists(
					pages,
					"/docs/v8.x/",
					"rules/no-undef.html#rule-details",
				),
				true,
			);
			assert.strictEqual(docsPageExists(pages, "/docs/v8.x/", ""), true);
			assert.strictEqual(
				docsPageExists(pages, "/docs/v8.x/", "use/index"),
				true,
			);
		});

		it("reports pages that are missing from an indexed version", () => {
			assert.strictEqual(
				docsPageExists(
					pages,
					"/docs/v8.x/",
					"rules/preserve-caught-error",
				),
				false,
			);
			assert.strictEqual(
				docsPageExists(
					pages,
					"/docs/latest/",
					"rules/preserve-caught-error#rule-details",
				),
				true,
			);
		});

		it("returns null when that version has no index", () => {
			assert.strictEqual(
				docsPageExists(pages, "/docs/next/", "rules/no-undef"),
				null,
			);
			assert.strictEqual(
				docsPageExists(null, "/docs/v8.x/", "rules/no-undef"),
				null,
			);
		});
	});

	describe("routeForContentFile()", () => {
		it("uses the file path when permalink is the default template", () => {
			assert.strictEqual(
				routeForContentFile({
					file: "docs/src/rules/no-undef.md",
					permalink: null,
					excluded: false,
					directoryPermalinks,
				}),
				"rules/no-undef",
			);
			assert.strictEqual(
				routeForContentFile({
					file: "docs/src/use/index.md",
					permalink: null,
					excluded: false,
					directoryPermalinks,
				}),
				"use",
			);
		});

		it("prefers a literal front matter permalink", () => {
			assert.strictEqual(
				routeForContentFile({
					file: "docs/src/pages/flags.md",
					permalink: "/flags/index.html",
					excluded: false,
					directoryPermalinks,
				}),
				"flags",
			);
			assert.strictEqual(
				routeForContentFile({
					file: "docs/src/pages/index.md",
					permalink: "/index.html",
					excluded: false,
					directoryPermalinks,
				}),
				"",
			);
		});

		it("applies the component library directory permalink", () => {
			assert.strictEqual(
				routeForContentFile({
					file: "docs/src/library/buttons.md",
					permalink: null,
					excluded: false,
					directoryPermalinks,
				}),
				"component-library/buttons",
			);
		});

		it("skips excluded files and non-pages", () => {
			assert.strictEqual(
				routeForContentFile({
					file: "docs/src/pages/404.html",
					permalink: "/404.html",
					excluded: true,
					directoryPermalinks,
				}),
				null,
			);
			assert.strictEqual(
				routeForContentFile({
					file: "docs/src/static/sitemap.njk",
					permalink: "/sitemap.xml",
					excluded: false,
					directoryPermalinks,
				}),
				null,
			);
		});
	});

	describe("versionBranchForCheckout()", () => {
		const branches = ["main", "latest", "v9.x"];

		it("uses the checkout when it is already a version branch", () => {
			assert.strictEqual(
				versionBranchForCheckout("v9.x", branches, {
					main: 500,
					latest: 400,
					"v9.x": 100,
				}),
				"v9.x",
			);
		});

		it("uses the version branch this checkout was cut from", () => {
			assert.strictEqual(
				versionBranchForCheckout("fix-docs", branches, {
					main: 300,
					latest: 200,
					"v9.x": 100,
				}),
				"main",
			);
			assert.strictEqual(
				versionBranchForCheckout("maint", branches, {
					main: 100,
					latest: 150,
					"v9.x": 400,
				}),
				"v9.x",
			);
		});

		it("keeps the earlier version branch when merge-bases tie", () => {
			assert.strictEqual(
				versionBranchForCheckout("fix-docs", branches, {
					main: 200,
					latest: 200,
					"v9.x": 50,
				}),
				"main",
			);
		});

		it("supplies main when history is unavailable", () => {
			assert.strictEqual(
				versionBranchForCheckout("", branches, {
					main: null,
					latest: null,
					"v9.x": null,
				}),
				"main",
			);
			assert.strictEqual(
				versionBranchForCheckout("topic", ["v9.x", "v8.x"], {
					"v9.x": null,
					"v8.x": null,
				}),
				null,
			);
		});
	});

	describe("isInternalDocsRoute()", () => {
		it("matches the component library and its pages", () => {
			assert.strictEqual(isInternalDocsRoute("component-library"), true);
			assert.strictEqual(
				isInternalDocsRoute("component-library/buttons"),
				true,
			);
			assert.strictEqual(isInternalDocsRoute("rules/no-undef"), false);
		});
	});

	describe("versionBranchFromEnv()", () => {
		const branches = ["main", "latest", "v9.x"];

		it("uses a deploy branch only when it is a published version", () => {
			assert.strictEqual(
				versionBranchFromEnv(branches, { BRANCH: "latest" }),
				"latest",
			);
			assert.strictEqual(
				versionBranchFromEnv(branches, { GITHUB_REF_NAME: "main" }),
				"main",
			);
			assert.strictEqual(
				versionBranchFromEnv(branches, {
					BRANCH: "fix-docs-20509",
					GITHUB_REF_NAME: "20671/merge",
				}),
				null,
			);
		});
	});

	describe("routesForVersionItem()", () => {
		const headRoutes = ["", "rules/no-undef"];
		const saved = {
			"/docs/latest/": [
				"",
				"component-library/buttons",
				"rules/no-undef",
			],
			"/docs/v9.x/": ["", "rules/no-undef", "use"],
		};

		it("reads an owned version from the checkout and keeps saved versions", () => {
			assert.deepStrictEqual(
				routesForVersionItem(
					{ branch: "main", path: "/docs/head/" },
					saved,
					["main"],
					headRoutes,
				),
				headRoutes,
			);
			assert.deepStrictEqual(
				routesForVersionItem(
					{ branch: "v9.x", path: "/docs/v9.x/" },
					saved,
					["main"],
					headRoutes,
				),
				["", "rules/no-undef", "use"],
			);
		});

		it("drops internal routes from a saved version", () => {
			assert.deepStrictEqual(
				routesForVersionItem(
					{ branch: "latest", path: "/docs/latest/" },
					saved,
					["main"],
					headRoutes,
				),
				["", "rules/no-undef"],
			);
		});

		it("keeps the previous latest snapshot when that version becomes vN.x", () => {
			assert.deepStrictEqual(
				routesForVersionItem(
					{ branch: "v10.x", path: "/docs/v10.x/" },
					saved,
					["main", "latest"],
					headRoutes,
				),
				["", "rules/no-undef"],
			);
		});

		it("throws when a version has never been indexed", () => {
			assert.throws(() => {
				routesForVersionItem(
					{ branch: "v8.x", path: "/docs/v8.x/" },
					saved,
					["main"],
					headRoutes,
				);
			}, /No saved page index for \/docs\/v8\.x\//u);
		});
	});

	describe("parseArgs()", () => {
		it("reads the check and branch flags", () => {
			assert.deepStrictEqual(parseArgs([]), {
				check: false,
				asBranch: null,
			});
			assert.deepStrictEqual(
				parseArgs(["--check", "--as-branch", "latest"]),
				{
					check: true,
					asBranch: "latest",
				},
			);
		});

		it("rejects incomplete and unknown arguments", () => {
			assert.throws(() => {
				parseArgs(["--as-branch"]);
			}, /Missing branch name after --as-branch/u);
			assert.throws(() => {
				parseArgs(["--nope"]);
			}, /Unknown argument "--nope"/u);
		});
	});

	describe("generated page index", () => {
		const generated = loadGeneratedPages();

		it("includes shared rules and omits pages that do not exist in older versions", () => {
			assert.strictEqual(
				docsPageExists(generated, "/docs/v8.x/", "rules/no-undef"),
				true,
			);
			assert.strictEqual(
				docsPageExists(
					generated,
					"/docs/v8.x/",
					"rules/preserve-caught-error",
				),
				false,
			);
			assert.strictEqual(
				docsPageExists(
					generated,
					"/docs/v8.x/",
					"use/migrate-to-9.0.0",
				),
				false,
			);
			assert.strictEqual(
				docsPageExists(
					generated,
					"/docs/head/",
					"rules/preserve-caught-error",
				),
				true,
			);
			assert.strictEqual(
				docsPageExists(
					generated,
					"/docs/v9.x/",
					"use/migrate-to-10.0.0",
				),
				false,
			);
			assert.strictEqual(
				docsPageExists(generated, "/docs/latest/", "flags"),
				true,
			);
			assert.strictEqual(
				docsPageExists(
					generated,
					"/docs/head/",
					"component-library/buttons",
				),
				false,
			);
			assert.strictEqual(
				docsPageExists(generated, "/docs/v8.x/", "component-library"),
				false,
			);
		});
	});
});
