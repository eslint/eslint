import type { ESLint } from "eslint";

import test from "./rule.js";

export default {
	meta: {
		name: "test",
		version: "1.0.0",
	},
	rules: {
		test,
	},
} satisfies ESLint.Plugin;
