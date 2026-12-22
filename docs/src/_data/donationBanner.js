/**
 * @fileoverview Data for the fundraising banner shown at the top of every
 * page. The current monthly donations, usage stats, and budget come from the
 * data files that eslint.org refreshes every day; the goal and other campaign
 * settings come from `campaign.json`.
 * @author Nicholas C. Zakas
 */

"use strict";

//-----------------------------------------------------------------------------
// Requirements
//-----------------------------------------------------------------------------

const eleventyFetch = require("@11ty/eleventy-fetch");
const campaign = require("./campaign.json");

//-----------------------------------------------------------------------------
// Helpers
//-----------------------------------------------------------------------------

const DATA_URL =
	"https://raw.githubusercontent.com/eslint/eslint.org/main/src/data";
const FIRST_RELEASE_YEAR = 2013;
const LOCALE = "en-US";

// a stalled request shouldn't hold up the build, so give up after this long
const FETCH_TIMEOUT = 10_000;

/**
 * Fetches one of eslint.org's data files.
 * @param {string} name The file name without the `.json` extension.
 * @returns {Promise<Object>} The parsed JSON.
 */
function fetchSiteData(name) {
	return eleventyFetch(`${DATA_URL}/${name}.json`, {
		duration: "1d", // Cache for local development. Netlify does not keep this cache and will therefore always fetch from GitHub.
		type: "json",
		fetchOptions: {
			// covers reading the body as well as waiting for the response
			signal: AbortSignal.timeout(FETCH_TIMEOUT),
		},
	});
}

/**
 * Formats a large number in words, such as "27.7 million".
 * @param {number} number The number to format.
 * @returns {string} The formatted number.
 */
function formatLargeNumber(number) {
	return new Intl.NumberFormat(LOCALE, {
		notation: "compact",
		compactDisplay: "long",
		maximumFractionDigits: 1,
		roundingMode: "trunc",
	}).format(number);
}

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

module.exports = async function () {
	if (!campaign.enabled) {
		return { enabled: false };
	}

	let sponsors, stats, budget;

	try {
		[sponsors, stats, budget] = await Promise.all([
			fetchSiteData("sponsors"),
			fetchSiteData("stats"),
			fetchSiteData("budget"),
		]);
	} catch (error) {
		// without the current numbers the banner would be wrong, so leave it out
		// eslint-disable-next-line no-console -- tell whoever runs the build
		console.warn(
			`Donation banner disabled: could not fetch eslint.org data (${error.message})`,
		);
		return { enabled: false };
	}

	const money = new Intl.NumberFormat(LOCALE, {
		style: "currency",
		currency: "USD",
		maximumFractionDigits: 0,
	});
	const current = sponsors.totals.monthlyDonations;
	const goal = campaign.monthlyGoal;

	return {
		enabled: true,
		id: campaign.id,
		dismissDays: campaign.dismissDays,
		percent: Math.min(100, Math.floor((current / goal) * 100)),
		values: {
			CURRENT: money.format(current),
			GOAL: money.format(goal),
			WEEKLY_DOWNLOADS: formatLargeNumber(stats.weeklyDownloads),
			PROJECT_DEPENDENTS: formatLargeNumber(stats.projectDependents),
			YEARS: new Date().getFullYear() - FIRST_RELEASE_YEAR,
			DEPENDENCIES_PERCENTAGE: budget.dependenciesPercentage,
			COMMUNITY_PERCENTAGE: budget.communityPercentage,
		},
	};
};
