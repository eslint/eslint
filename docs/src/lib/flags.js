/**
 * @fileoverview The feature flags of this version of ESLint.
 * @author Nicholas C. Zakas
 */

//-----------------------------------------------------------------------------
// Imports
//-----------------------------------------------------------------------------

import { createRequire } from "node:module";

//-----------------------------------------------------------------------------
// Helpers
//-----------------------------------------------------------------------------

const require = createRequire(import.meta.url);
const {
	activeFlags,
	inactiveFlags,
	getInactivityReasonMessage,
} = require("../../../lib/shared/flags");

/**
 * Determines whether the flag is used for test purposes only.
 * @param {string} name The flag name to check.
 * @returns {boolean} `true` if the flag is used for test purposes only.
 */
function isTestOnlyFlag(name) {
	return name.startsWith("test_only");
}

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

/**
 * The flags, without the ones that only exist for tests.
 * @type {{
 *      active: Record<string, string>,
 *      inactive: Record<string, { description: string, inactivityReason: string }>
 * }}
 */
export const flags = {
	active: Object.fromEntries(
		[...activeFlags].filter(([name]) => !isTestOnlyFlag(name)),
	),
	inactive: Object.fromEntries(
		[...inactiveFlags]
			.filter(([name]) => !isTestOnlyFlag(name))
			.map(([name, inactiveFlagData]) => [
				name,
				{
					...inactiveFlagData,
					inactivityReason:
						getInactivityReasonMessage(inactiveFlagData),
				},
			]),
	),
};
