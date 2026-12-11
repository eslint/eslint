/**
 * @fileoverview Details about where the site is being built, taken from the
 * environment variables that Netlify sets. Shared by `astro.config.mjs` and
 * the site itself.
 * @author Nicholas C. Zakas
 */

//-----------------------------------------------------------------------------
// Helpers
//-----------------------------------------------------------------------------

/*
 * The docs stored in the eslint repo are loaded through eslint.org at
 * /docs/head to show the most recent version of the documentation
 * based on the HEAD commit. This gives users a preview of what's coming
 * in the next release. This is the way that the site works locally so
 * it's easier to see if URLs are broken.
 *
 * When a release is published, HEAD is pushed to the "latest" branch.
 * When a pre-release is published, HEAD is pushed to the "next" branch.
 * Netlify deploys those branches as well, and in that case, we want the
 * docs to be loaded from /docs/latest or /docs/next on eslint.org.
 *
 * The path prefix is turned off for deploy previews so we can properly
 * see changes before deployed.
 */

/**
 * Determines the path that the site is published under.
 * @param {string|undefined} branch The branch being built.
 * @param {string|undefined} context The Netlify deploy context.
 * @param {boolean} isNumberVersion Whether the branch is a version branch.
 * @returns {string} The path prefix, which starts and ends with a slash.
 */
function getPathPrefix(branch, context, isNumberVersion) {
	if (context === "deploy-preview") {
		return "/";
	}

	if (branch === "latest") {
		return "/docs/latest/";
	}

	if (branch === "next") {
		return "/docs/next/";
	}

	if (isNumberVersion) {
		return `/docs/${branch}/`; // `/docs/v8.x/`, `/docs/v9.x/`, `/docs/v10.x/` ...
	}

	return "/docs/head/";
}

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

/** The branch being built. Only set on Netlify. */
export const GIT_BRANCH = process.env.BRANCH;

/**
 * The Netlify deploy context, such as "production" or "deploy-preview".
 * Netlify always sets it, so when it's missing this is a local build.
 */
export const CONTEXT = process.env.CONTEXT;

/** Whether this is a version branch, such as `v9.x`. */
export const isNumberVersion = Boolean(
	GIT_BRANCH && /^v\d+\.x$/u.test(GIT_BRANCH),
);

/** Whether this is the documentation for the `main` branch. */
export const HEAD = GIT_BRANCH === "main";

/** Whether search engines should be asked not to index the pages. */
export const NOINDEX = GIT_BRANCH !== "latest";

/** The path that the site is published under, such as `/docs/latest/`. */
export const PATH_PREFIX = getPathPrefix(GIT_BRANCH, CONTEXT, isNumberVersion);

/** The name of the site file in `src/_data/sites` to use. */
export const SITE_NAME = process.env.ESLINT_SITE_NAME || "en";

/*
 * Generate the sitemap only in certain contexts to prevent unwanted discovery of sitemaps that
 * contain URLs we'd prefer not to appear in search results (URLs in sitemaps are considered important).
 * In particular, we don't want to deploy https://eslint.org/docs/head/sitemap.xml
 * We want to generate the sitemap for:
 *   - Local previews
 *   - Netlify deploy previews
 *   - Netlify production deploy of the `latest` branch (https://eslint.org/docs/latest/sitemap.xml)
 */
export const HAS_SITEMAP =
	!CONTEXT || CONTEXT === "deploy-preview" || GIT_BRANCH === "latest";
