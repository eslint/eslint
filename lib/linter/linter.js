/**
 * @fileoverview Main Linter Class
 * @author Gyandeep Singh
 * @author aladdin-add
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const path = require("node:path"),
	eslintScope = require("eslint-scope"),
	evk = require("eslint-visitor-keys"),
	pkg = require("../../package.json"),
	Traverser = require("../shared/traverser"),
	{ SourceCode } = require("../languages/js/source-code"),
	applyDisableDirectives = require("./apply-disable-directives"),
	{ ConfigCommentParser } = require("@eslint/plugin-kit"),
	SourceCodeFixer = require("./source-code-fixer"),
	{
		SourceCodeVisitor,
		getListenerRuleId,
		setListenerRuleId,
		attachRuleId,
	} = require("./source-code-visitor"),
	timing = require("./timing");
const { FlatConfigArray } = require("../config/flat-config-array");
const { startTime, endTime } = require("../shared/stats");
const { assertIsRuleSeverity } = require("../config/flat-config-schema");
const {
	normalizeSeverityToString,
	normalizeSeverityToNumber,
} = require("../shared/severity");
const { deepMergeArrays } = require("../shared/deep-merge-arrays");
const {
	activeFlags,
	inactiveFlags,
	getInactivityReasonMessage,
} = require("../shared/flags");
const debug = require("debug")("eslint:linter");
const MAX_AUTOFIX_PASSES = 10;
const DEFAULT_ECMA_VERSION = 5;
const commentParser = new ConfigCommentParser();
const { VFile } = require("./vfile");
const { ParserService } = require("../services/parser-service");
const { FileContext } = require("./file-context");
const { ProcessorService } = require("../services/processor-service");
const { containsDifferentProperty } = require("../shared/option-utils");
const { Config } = require("../config/config");
const { WarningService } = require("../services/warning-service");
const { SourceCodeTraverser } = require("./source-code-traverser");
const { FileReport, updateLocationInformation } = require("./file-report");

//------------------------------------------------------------------------------
// Typedefs
//------------------------------------------------------------------------------

/** @import { Language, LanguageOptions, RuleConfig, RuleDefinition } from "@eslint/core" */

/** @typedef {import("../types").Linter.Config} ConfigObject */
/** @typedef {import("../types").Linter.LanguageOptions} JSLanguageOptions */
/** @typedef {import("../types").Linter.LintMessage} LintMessage */
/** @typedef {import("../types").Linter.Parser} Parser */
/** @typedef {import("../types").Linter.ParserOptions} ParserOptions */
/** @typedef {import("../types").Linter.Processor} Processor */
/** @typedef {import("../types").Rule.RuleModule} Rule */
/** @typedef {import("../types").Linter.StringSeverity} StringSeverity */
/** @typedef {import("../types").Linter.SuppressedLintMessage} SuppressedLintMessage */
/** @typedef {import("../types").Linter.TimePass} TimePass */

/* eslint-disable jsdoc/valid-types -- https://github.com/jsdoc-type-pratt-parser/jsdoc-type-pratt-parser/issues/4#issuecomment-778805577 */
/**
 * @template T
 * @typedef {{ [P in keyof T]-?: T[P] }} Required
 */
/* eslint-enable jsdoc/valid-types -- https://github.com/jsdoc-type-pratt-parser/jsdoc-type-pratt-parser/issues/4#issuecomment-778805577 */

/**
 * @typedef {Object} DisableDirective
 * @property {("disable"|"enable"|"disable-line"|"disable-next-line")} type Type of directive
 * @property {number} line The line number
 * @property {number} column The column number
 * @property {(string|null)} ruleId The rule ID
 * @property {string} justification The justification of directive
 */

/**
 * The private data for `Linter` instance.
 * @typedef {Object} LinterInternalSlots
 * @property {FlatConfigArray|null} lastConfigArray The `ConfigArray` instance that the last `verify()` call used.
 * @property {SourceCode|null} lastSourceCode The `SourceCode` instance that the last `verify()` call used.
 * @property {SuppressedLintMessage[]} lastSuppressedMessages The `SuppressedLintMessage[]` instance that the last `verify()` call produced.
 * @property {{ passes: TimePass[]; }} times The times spent on applying a rule to a file (see `stats` option).
 * @property {WarningService} warningService The warning service.
 */

/**
 * @typedef {Object} VerifyOptions
 * @property {boolean} [allowInlineConfig] Allow/disallow inline comments' ability
 *      to change config once it is set. Defaults to true if not supplied.
 *      Useful if you want to validate JS without comments overriding rules.
 * @property {boolean} [disableFixes] if `true` then the linter doesn't make `fix`
 *      properties into the lint result.
 * @property {string} [filename] the filename of the source code.
 * @property {boolean | "off" | "warn" | "error"} [reportUnusedDisableDirectives] Adds reported errors for
 *      unused `eslint-disable` directives.
 * @property {Function} [ruleFilter] A predicate function that determines whether a given rule should run.
 */

/**
 * @typedef {Object} ProcessorOptions
 * @property {(filename:string, text:string) => boolean} [filterCodeBlock] the
 *      predicate function that selects adopt code blocks.
 * @property {Processor.postprocess} [postprocess] postprocessor for report
 *      messages. If provided, this should accept an array of the message lists
 *      for each code block returned from the preprocessor, apply a mapping to
 *      the messages as appropriate, and return a one-dimensional array of
 *      messages.
 * @property {Processor.preprocess} [preprocess] preprocessor for source text.
 *      If provided, this should accept a string of source text, and return an
 *      array of code blocks to lint.
 */

/**
 * @typedef {Object} FixOptions
 * @property {boolean | ((message: LintMessage) => boolean)} [fix] Determines
 *      whether fixes should be applied.
 */

/**
 * The visitor containing the listeners of all configured rules, and the steps
 * to traverse the source code with.
 * @typedef {Object} RuleVisitorSetup
 * @property {SourceCodeVisitor} visitor The visitor.
 * @property {ReturnType<SourceCode["traverse"]>} steps The traversal steps.
 */

/**
 * The state of a file that has been parsed and prepared for running rules.
 * @typedef {Object} LintState
 * @property {Config} config The config for the file.
 * @property {Required<VerifyOptions> & InternalOptions} options The normalized verify options.
 * @property {SourceCode} sourceCode The source code being linted.
 * @property {FileReport} report The report that problems are added to.
 * @property {DisableDirective[]} commentDirectives The disable directives found in comments.
 * @property {Object} configuredRules The rule configuration, including inline configuration.
 */

/**
 * @typedef {Object} InternalOptions
 * @property {string | null} warnInlineConfig The config name what `noInlineConfig` setting came from. If `noInlineConfig` setting didn't exist, this is null. If this is a config name, then the linter warns directive comments.
 * @property {StringSeverity} reportUnusedDisableDirectives Severity to report unused disable directives, if not "off" (boolean values were normalized).
 * @property {StringSeverity} reportUnusedInlineConfigs Severity to report unused inline configs, if not "off".
 */

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

/**
 * Wraps the value in an Array if it isn't already one.
 * @template T
 * @param {T|T[]} value Value to be wrapped.
 * @returns {Array} The value as an array.
 */
function asArray(value) {
	return Array.isArray(value) ? value : [value];
}

/**
 * Pushes a problem to inlineConfigProblems if ruleOptions are redundant.
 * @param {Config} config Provided config.
 * @param {Object} loc A line/column location
 * @param {FileReport} report Report that may be added to.
 * @param {string} ruleId The rule ID.
 * @param {Array} ruleOptions The rule options, merged with the config's.
 * @param {Array} ruleOptionsInline The rule options from the comment.
 * @param {"error"|"warn"} severity The severity to report.
 * @returns {void}
 */
function addProblemIfSameSeverityAndOptions(
	config,
	loc,
	report,
	ruleId,
	ruleOptions,
	ruleOptionsInline,
	severity,
) {
	const existingConfigRaw = config.rules?.[ruleId];
	const existingConfig = existingConfigRaw
		? asArray(existingConfigRaw)
		: ["off"];
	const existingSeverity = normalizeSeverityToString(existingConfig[0]);
	const inlineSeverity = normalizeSeverityToString(ruleOptions[0]);
	const sameSeverity = existingSeverity === inlineSeverity;

	if (!sameSeverity) {
		return;
	}

	const alreadyConfigured = existingConfigRaw
		? `is already configured to '${existingSeverity}'`
		: "is not enabled so can't be turned off";
	let message;

	if (
		(existingConfig.length === 1 && ruleOptions.length === 1) ||
		existingSeverity === "off"
	) {
		message = `Unused inline config ('${ruleId}' ${alreadyConfigured}).`;
	} else if (
		!containsDifferentProperty(
			ruleOptions.slice(1),
			existingConfig.slice(1),
		)
	) {
		message =
			ruleOptionsInline.length === 1
				? `Unused inline config ('${ruleId}' ${alreadyConfigured}).`
				: `Unused inline config ('${ruleId}' ${alreadyConfigured} with the same options).`;
	}

	if (message) {
		const numericSeverity = normalizeSeverityToNumber(severity);
		const descriptor = {
			message,
			loc,
		};

		if (numericSeverity === 1) {
			report.addWarning(descriptor);
		} else if (numericSeverity === 2) {
			report.addError(descriptor);
		}
	}
}

/**
 * Creates a collection of disable directives from a comment
 * @param {Object} options to create disable directives
 * @param {("disable"|"enable"|"disable-line"|"disable-next-line")} options.type The type of directive comment
 * @param {string} options.value The value after the directive in the comment
 * comment specified no specific rules, so it applies to all rules (e.g. `eslint-disable`)
 * @param {string} options.justification The justification of the directive
 * @param {ASTNode|token} options.node The Comment node/token.
 * @param {function(string): {create: Function}} ruleMapper A map from rule IDs to defined rules
 * @param {Language} language The language to use to adjust the location information.
 * @param {SourceCode} sourceCode The SourceCode object to get comments from.
 * @param {FileReport} report The report to add problems to.
 * @returns {Object[]} Directives from the comment
 */
function createDisableDirectives(
	{ type, value, justification, node },
	ruleMapper,
	language,
	sourceCode,
	report,
) {
	const ruleIds = Object.keys(commentParser.parseListConfig(value));
	const directiveRules = ruleIds.length ? ruleIds : [null];
	const directives = []; // valid disable directives
	const parentDirective = { node, value, ruleIds };

	for (const ruleId of directiveRules) {
		const loc = sourceCode.getLoc(node);

		// push to directives, if the rule is defined(including null, e.g. /*eslint enable*/)
		if (ruleId === null || !!ruleMapper(ruleId)) {
			if (type === "disable-next-line") {
				const { line, column } = updateLocationInformation(
					loc.end,
					language,
				);

				directives.push({
					parentDirective,
					type,
					line,
					column,
					ruleId,
					justification,
				});
			} else {
				const { line, column } = updateLocationInformation(
					loc.start,
					language,
				);

				directives.push({
					parentDirective,
					type,
					line,
					column,
					ruleId,
					justification,
				});
			}
		} else {
			report.addError({ ruleId, loc });
		}
	}

	return directives;
}

/**
 * Parses comments in file to extract disable directives.
 * @param {SourceCode} sourceCode The SourceCode object to get comments from.
 * @param {function(string): {create: Function}} ruleMapper A map from rule IDs to defined rules
 * @param {Language} language The language to use to adjust the location information
 * @param {FileReport} report The report to add problems to.
 * @returns {DisableDirective[]}
 * A collection of the directive comments that were found, along with any problems that occurred when parsing
 */
function getDirectiveCommentsForFlatConfig(
	sourceCode,
	ruleMapper,
	language,
	report,
) {
	const disableDirectives = [];

	if (sourceCode.getDisableDirectives) {
		const { directives: directivesSources, problems: directivesProblems } =
			sourceCode.getDisableDirectives();

		if (Array.isArray(directivesProblems)) {
			directivesProblems.forEach(problem => report.addError(problem));
		}

		directivesSources.forEach(directive => {
			const directives = createDisableDirectives(
				directive,
				ruleMapper,
				language,
				sourceCode,
				report,
			);

			disableDirectives.push(...directives);
		});
	}

	return disableDirectives;
}

/**
 * Convert "/path/to/<text>" to "<text>".
 * `CLIEngine#executeOnText()` method gives "/path/to/<text>" if the filename
 * was omitted because `configArray.extractConfig()` requires an absolute path.
 * But the linter should pass `<text>` to `RuleContext#filename` in that
 * case.
 * Also, code blocks can have their virtual filename. If the parent filename was
 * `<text>`, the virtual filename is `<text>/0_foo.js` or something like (i.e.,
 * it's not an absolute path).
 * @param {string} filename The filename to normalize.
 * @returns {string} The normalized filename.
 */
function normalizeFilename(filename) {
	const parts = filename.split(path.sep);
	const index = parts.lastIndexOf("<text>");

	return index === -1 ? filename : parts.slice(index).join(path.sep);
}

/**
 * Normalizes the possible options for `linter.verify` and `linter.verifyAndFix` to a
 * consistent shape.
 * @param {VerifyOptions} providedOptions Options
 * @param {Config} config Config.
 * @returns {Required<VerifyOptions> & InternalOptions} Normalized options
 */
function normalizeVerifyOptions(providedOptions, config) {
	const linterOptions = config.linterOptions || config;
	const disableInlineConfig = linterOptions.noInlineConfig === true;
	const ignoreInlineConfig = providedOptions.allowInlineConfig === false;
	const configNameOfNoInlineConfig = config.configNameOfNoInlineConfig
		? ` (${config.configNameOfNoInlineConfig})`
		: "";

	let reportUnusedDisableDirectives =
		providedOptions.reportUnusedDisableDirectives;

	if (typeof reportUnusedDisableDirectives === "boolean") {
		reportUnusedDisableDirectives = reportUnusedDisableDirectives
			? "error"
			: "off";
	}
	if (typeof reportUnusedDisableDirectives !== "string") {
		if (typeof linterOptions.reportUnusedDisableDirectives === "boolean") {
			reportUnusedDisableDirectives =
				linterOptions.reportUnusedDisableDirectives ? "warn" : "off";
		} else {
			reportUnusedDisableDirectives =
				linterOptions.reportUnusedDisableDirectives === void 0
					? "off"
					: normalizeSeverityToString(
							linterOptions.reportUnusedDisableDirectives,
						);
		}
	}

	const reportUnusedInlineConfigs =
		linterOptions.reportUnusedInlineConfigs === void 0
			? "off"
			: normalizeSeverityToString(
					linterOptions.reportUnusedInlineConfigs,
				);

	let ruleFilter = providedOptions.ruleFilter;

	if (typeof ruleFilter !== "function") {
		ruleFilter = () => true;
	}

	return {
		filename: normalizeFilename(providedOptions.filename || "<input>"),
		allowInlineConfig: !ignoreInlineConfig,
		warnInlineConfig:
			disableInlineConfig && !ignoreInlineConfig
				? `your config${configNameOfNoInlineConfig}`
				: null,
		reportUnusedDisableDirectives,
		reportUnusedInlineConfigs,
		disableFixes: Boolean(providedOptions.disableFixes),
		stats: providedOptions.stats,
		ruleFilter,
	};
}

/**
 * Store time measurements in map
 * @param {number} time Time measurement
 * @param {Object} timeOpts Options relating which time was measured
 * @param {WeakMap<Linter, LinterInternalSlots>} slots Linter internal slots map
 * @returns {void}
 */
function storeTime(time, timeOpts, slots) {
	const { type, key } = timeOpts;

	if (!slots.times) {
		slots.times = { passes: [{}] };
	}

	const passIndex = slots.fixPasses;

	if (passIndex > slots.times.passes.length - 1) {
		slots.times.passes.push({});
	}

	if (key) {
		slots.times.passes[passIndex][type] ??= {};
		slots.times.passes[passIndex][type][key] ??= { total: 0 };
		slots.times.passes[passIndex][type][key].total += time;
	} else {
		slots.times.passes[passIndex][type] ??= { total: 0 };
		slots.times.passes[passIndex][type].total += time;
	}
}

/**
 * Get the options for a rule (not including severity), if any
 * @param {RuleConfig} ruleConfig rule configuration
 * @param {Object|undefined} defaultOptions rule.meta.defaultOptions
 * @returns {Array} of rule options, empty Array if none
 */
function getRuleOptions(ruleConfig, defaultOptions) {
	if (Array.isArray(ruleConfig)) {
		return deepMergeArrays(defaultOptions, ruleConfig.slice(1));
	}
	return defaultOptions ?? [];
}

/**
 * Analyze scope of the given AST.
 * @param {ASTNode} ast The `Program` node to analyze.
 * @param {JSLanguageOptions} languageOptions The language options.
 * @param {Record<string, string[]>} visitorKeys The visitor keys.
 * @returns {ScopeManager} The analysis result.
 */
function analyzeScope(ast, languageOptions, visitorKeys) {
	const parserOptions = languageOptions.parserOptions;
	const ecmaFeatures = parserOptions.ecmaFeatures || {};
	const ecmaVersion = languageOptions.ecmaVersion || DEFAULT_ECMA_VERSION;

	return eslintScope.analyze(ast, {
		ignoreEval: true,
		nodejsScope: ecmaFeatures.globalReturn,
		impliedStrict: ecmaFeatures.impliedStrict,
		ecmaVersion: typeof ecmaVersion === "number" ? ecmaVersion : 6,
		sourceType: languageOptions.sourceType || "script",
		childVisitorKeys: visitorKeys || evk.KEYS,
		fallback: Traverser.getKeys,
		jsx: ecmaFeatures.jsx,
	});
}

/**
 * Determines if a value is thenable.
 * @param {any} value The value to check.
 * @returns {boolean} `true` if the value has a `then()` method.
 */
function isThenable(value) {
	return Boolean(value) && typeof value.then === "function";
}

/**
 * Adds the ID of the rule that failed to load to an error's message.
 * @param {any} error The error thrown or rejected by the rule's `create()` function.
 * @param {string} ruleId The ID of the rule.
 * @returns {any} The same error.
 */
function addRuleLoadingContext(error, ruleId) {
	if (error && typeof error === "object") {
		error.message = `Error while loading rule '${ruleId}': ${error.message}`;
	}

	return error;
}

/**
 * Runs a rule, and gets its listeners
 * @param {RuleDefinition} rule A rule object
 * @param {Context} ruleContext The context that should be passed to the rule
 * @param {boolean} isAsync If true, the rule's `create()` function may return a promise.
 * @throws {TypeError} If `rule` is not an object with a `create` method
 * @throws {Error} If `create()` returns a promise and `isAsync` is false
 * @throws {any} Any error during the rule's `create`
 * @returns {Object|Promise<Object>} A map of selector listeners provided by the rule,
 *      or a promise for one if the rule's `create()` function is asynchronous.
 */
function createRuleListeners(rule, ruleContext, isAsync) {
	if (
		!rule ||
		typeof rule !== "object" ||
		typeof rule.create !== "function"
	) {
		throw new TypeError(
			`Error while loading rule '${ruleContext.id}': Rule must be an object with a \`create\` method`,
		);
	}

	let ruleListeners;

	try {
		ruleListeners = rule.create(ruleContext);
	} catch (ex) {
		throw addRuleLoadingContext(ex, ruleContext.id);
	}

	if (!isThenable(ruleListeners)) {
		return ruleListeners;
	}

	/*
	 * Convert to a native promise so thenables that aren't native promises
	 * don't need to handle a missing `onFulfilled` callback.
	 */
	const ruleListenersPromise = Promise.resolve(ruleListeners);

	if (!isAsync) {
		// The promise is never used, so make sure a rejection isn't reported as unhandled.
		ruleListenersPromise.catch(() => {});

		throw new Error(
			`Error while loading rule '${ruleContext.id}': The create() function returned a promise. Use an asynchronous method such as \`Linter#verifyAsync()\` instead.`,
		);
	}

	return ruleListenersPromise.catch(ex => {
		throw addRuleLoadingContext(ex, ruleContext.id);
	});
}

/**
 * Creates the rules for the given SourceCode object and collects their
 * listeners into a visitor that can be used to traverse the source code.
 * @param {SourceCode} sourceCode A SourceCode object for the given text
 * @param {Object} configuredRules The rules configuration
 * @param {function(string): RuleDefinition} ruleMapper A mapper function from rule names to rules
 * @param {Language} language The language object used for parsing.
 * @param {LanguageOptions} languageOptions The options for parsing the code.
 * @param {Object} settings The settings that were enabled in the config
 * @param {string} filename The reported filename of the code
 * @param {boolean} applyDefaultOptions If true, apply rules' meta.defaultOptions in computing their config options.
 * @param {string | undefined} cwd cwd of the cli
 * @param {string} physicalFilename The full path of the file on disk without any code block information
 * @param {Function} ruleFilter A predicate function to filter which rules should be executed.
 * @param {boolean} stats If true, stats are collected appended to the result
 * @param {WeakMap<Linter, LinterInternalSlots>} slots InternalSlotsMap of linter
 * @param {FileReport} report The report to add problems to
 * @param {boolean} isAsync If true, rules' `create()` functions and listeners may return promises that will be waited on.
 * @returns {RuleVisitorSetup|Promise<RuleVisitorSetup>} The visitor and the traversal steps,
 *      or a promise for them if a rule's `create()` function returned a promise.
 * @throws {Error} If a rule cannot be created.
 */
function createRuleVisitor(
	sourceCode,
	configuredRules,
	ruleMapper,
	language,
	languageOptions,
	settings,
	filename,
	applyDefaultOptions,
	cwd,
	physicalFilename,
	ruleFilter,
	stats,
	slots,
	report,
	isAsync,
) {
	const visitor = new SourceCodeVisitor();
	const time = isAsync ? timing.timeAsync : timing.time;

	/*
	 * Create a frozen object with the ruleContext properties and methods that are shared by all rules.
	 * All rule contexts will inherit from this object. This avoids the performance penalty of copying all the
	 * properties once for each rule.
	 */
	const fileContext = new FileContext({
		cwd,
		filename,
		physicalFilename: physicalFilename || filename,
		sourceCode,
		languageOptions,
		settings,
	});

	const steps = sourceCode.traverse();
	const ruleIds = Object.keys(configuredRules);

	/**
	 * Creates a rule and adds its listeners to the visitor.
	 * @param {string} ruleId The ID of the rule.
	 * @returns {Promise<void>|undefined} A promise if the rule's `create()`
	 *      function returned one, otherwise `undefined`.
	 */
	function setUpRule(ruleId) {
		const severity = Config.getRuleNumericSeverity(configuredRules[ruleId]);

		// not load disabled rules
		if (severity === 0) {
			return void 0;
		}

		if (ruleFilter && !ruleFilter({ ruleId, severity })) {
			return void 0;
		}

		const rule = ruleMapper(ruleId);

		if (!rule) {
			report.addError({ ruleId });
			return void 0;
		}

		const ruleContext = fileContext.extend({
			id: ruleId,
			options: getRuleOptions(
				configuredRules[ruleId],
				applyDefaultOptions ? rule.meta?.defaultOptions : void 0,
			),
			report(...args) {
				const problem = report.addRuleMessage(
					ruleId,
					severity,
					...args,
				);

				if (problem.fix && !(rule.meta && rule.meta.fixable)) {
					throw new Error(
						'Fixable rules must set the `meta.fixable` property to "code" or "whitespace".',
					);
				}

				if (
					problem.suggestions &&
					!(rule.meta && rule.meta.hasSuggestions === true)
				) {
					if (
						rule.meta &&
						rule.meta.docs &&
						typeof rule.meta.docs.suggestion !== "undefined"
					) {
						// Encourage migration from the former property name.
						throw new Error(
							"Rules with suggestions must set the `meta.hasSuggestions` property to `true`. `meta.docs.suggestion` is ignored by ESLint.",
						);
					}
					throw new Error(
						"Rules with suggestions must set the `meta.hasSuggestions` property to `true`.",
					);
				}
			},
		});

		/**
		 * Include `ruleId` in error logs
		 * @param {Function} ruleListener A rule method that listens for a node.
		 * @returns {Function} ruleListener wrapped in error handler
		 */
		function addRuleErrorHandler(ruleListener) {
			/**
			 * Records stats for a completed listener call.
			 * @param {any} ruleListenerReturn The value returned from the (possibly timed) listener.
			 * @returns {any} The listener's own return value.
			 */
			function handleListenerReturn(ruleListenerReturn) {
				if (stats) {
					storeTime(
						ruleListenerReturn.tdiff,
						{ type: "rules", key: ruleId },
						slots,
					);

					return ruleListenerReturn.result;
				}

				return ruleListenerReturn;
			}

			return function ruleErrorHandler(...listenerArgs) {
				try {
					const ruleListenerReturn = ruleListener(...listenerArgs);

					if (isAsync && isThenable(ruleListenerReturn)) {
						return ruleListenerReturn.then(
							handleListenerReturn,
							e => {
								attachRuleId(e, ruleId);
								throw e;
							},
						);
					}

					return handleListenerReturn(ruleListenerReturn);
				} catch (e) {
					attachRuleId(e, ruleId);
					throw e;
				}
			};
		}

		/**
		 * Adds one of the rule's listeners to the visitor.
		 * @param {string} selector The selector the listener is for.
		 * @param {Function} rawListener The listener returned by the rule.
		 * @returns {void}
		 */
		function addRuleListener(selector, rawListener) {
			/*
			 * When neither timing nor stats collection is enabled, register the
			 * listener directly and tag it with the rule ID so that errors
			 * thrown from it can still be attributed to the rule. This avoids
			 * allocating a wrapper closure and rest arguments for every
			 * listener invocation, which is a hot path.
			 *
			 * A listener is keyed by its function object, so this can only be
			 * used when that object isn't already associated with a different
			 * rule. Rules that return the same function object (for example, a
			 * shared visitor from a helper) fall back to the wrapper below so
			 * that each registration keeps its own rule ID.
			 */
			const listenerRuleId = getListenerRuleId(rawListener);

			if (
				!timing.enabled &&
				!stats &&
				typeof rawListener === "function" &&
				(listenerRuleId === void 0 || listenerRuleId === ruleId)
			) {
				setListenerRuleId(rawListener, ruleId);
				visitor.add(selector, rawListener);
				return;
			}

			const ruleListener =
				timing.enabled || stats
					? time(ruleId, rawListener, stats)
					: rawListener;

			visitor.add(selector, addRuleErrorHandler(ruleListener));
		}

		/**
		 * Adds the listeners returned by the rule's `create()` function to the visitor.
		 * @param {Object} createResult The (possibly timed) return value of `create()`.
		 * @returns {void}
		 * @throws {Error} If `create()` did not return an object.
		 */
		function addRuleListeners(createResult) {
			const ruleListeners = stats ? createResult.result : createResult;

			if (stats) {
				storeTime(
					createResult.tdiff,
					{ type: "rules", key: ruleId },
					slots,
				);
			}

			if (
				typeof ruleListeners === "undefined" ||
				ruleListeners === null
			) {
				throw new Error(
					`The create() function for rule '${ruleId}' did not return an object.`,
				);
			}

			// add all the selectors from the rule as listeners
			Object.keys(ruleListeners).forEach(selector => {
				addRuleListener(selector, ruleListeners[selector]);
			});
		}

		const ruleListenersReturn =
			timing.enabled || stats
				? time(ruleId, createRuleListeners, stats)(
						rule,
						ruleContext,
						isAsync,
					)
				: createRuleListeners(rule, ruleContext, isAsync);

		if (isThenable(ruleListenersReturn)) {
			return ruleListenersReturn.then(addRuleListeners);
		}

		addRuleListeners(ruleListenersReturn);
		return void 0;
	}

	/**
	 * Finishes setting up rules after a rule's `create()` function returned
	 * a promise. Rules are still created one at a time and in order, so their
	 * listeners are registered in the same order as in synchronous linting.
	 * @param {Promise<void>} pending The pending setup of the rule before `startIndex`.
	 * @param {number} startIndex The index of the next rule to set up.
	 * @returns {Promise<RuleVisitorSetup>} The visitor and the traversal steps.
	 */
	async function finishSetUp(pending, startIndex) {
		await pending;

		for (let i = startIndex; i < ruleIds.length; i++) {
			const nextPending = setUpRule(ruleIds[i]);

			if (nextPending) {
				await nextPending;
			}
		}

		return { visitor, steps };
	}

	for (let i = 0; i < ruleIds.length; i++) {
		const pending = setUpRule(ruleIds[i]);

		if (pending) {
			return finishSetUp(pending, i + 1);
		}
	}

	return { visitor, steps };
}

/**
 * Ensure the source code to be a string.
 * @param {string|SourceCode} textOrSourceCode The text or source code object.
 * @returns {string} The source code text.
 */
function ensureText(textOrSourceCode) {
	if (typeof textOrSourceCode === "object") {
		const { hasBOM, text } = textOrSourceCode;
		const bom = hasBOM ? "\uFEFF" : "";

		return bom + text;
	}

	return String(textOrSourceCode);
}

/**
 * Normalize the value of the cwd
 * @param {string | undefined} cwd raw value of the cwd, path to a directory that should be considered as the current working directory, can be undefined.
 * @returns {string | undefined} normalized cwd
 */
function normalizeCwd(cwd) {
	if (cwd) {
		return cwd;
	}
	if (typeof process === "object") {
		return process.cwd();
	}

	// It's more explicit to assign the undefined
	// eslint-disable-next-line no-undefined -- Consistently returning a value
	return undefined;
}

/**
 * Applies the preprocessor from the given options to the source code.
 * @param {string|SourceCode} textOrSourceCode The source code.
 * @param {VerifyOptions&ProcessorOptions} options The options.
 * @returns {Object} The result of preprocessing. When `ok` is `false`, it has
 * the preprocessing `errors`. Otherwise, it has the code blocks as `files`
 * along with the state needed to plan and postprocess them.
 */
function preprocessCodeBlocks(textOrSourceCode, options) {
	const filename = options.filename || "<input>";
	const filenameToExpose = normalizeFilename(filename);
	const physicalFilename = options.physicalFilename || filenameToExpose;
	const text = ensureText(textOrSourceCode);
	const file = new VFile(filenameToExpose, text, {
		physicalPath: physicalFilename,
	});

	const processor = {
		preprocess: options.preprocess || (rawText => [rawText]),
		postprocess:
			options.postprocess || (messagesList => messagesList.flat()),
	};

	const processorService = new ProcessorService();
	const preprocessResult = processorService.preprocessSync(file, {
		processor,
	});

	if (!preprocessResult.ok) {
		return preprocessResult;
	}

	return {
		ok: true,
		files: preprocessResult.files,
		file,
		text,
		originalExtname: path.extname(filename),
		processor,
		processorService,
	};
}

/**
 * Determines how a code block returned from a preprocessor should be linted.
 * @param {string|VFile} block The code block.
 * @param {Object} preprocessed The successful result of `preprocessCodeBlocks()`.
 * @param {VerifyOptions&ProcessorOptions} options The options.
 * @param {FlatConfigArray} [configForRecursive] The `ConfigArray` object to apply multiple processors recursively.
 * @returns {{kind: "legacy"|"skip"|"recursive"|"block", options?: VerifyOptions&ProcessorOptions}}
 * How to lint the block: `"legacy"` for string blocks, `"skip"` for blocks
 * that are filtered out, `"recursive"` for blocks whose config must be
 * resolved again, and `"block"` for blocks to lint with the current config.
 */
function planCodeBlock(block, preprocessed, options, configForRecursive) {
	debug("A code block was found: %o", block.path || "(unnamed)");

	// Keep the legacy behavior.
	if (typeof block === "string") {
		return { kind: "legacy" };
	}

	const filterCodeBlock =
		options.filterCodeBlock ||
		(blockFilename => blockFilename.endsWith(".js"));

	// Skip this block if filtered.
	if (!filterCodeBlock(block.path, block.body)) {
		debug("This code block was skipped.");
		return { kind: "skip" };
	}

	const blockOptions = {
		...options,
		filename: block.path,
		physicalFilename: block.physicalPath,
	};

	// Resolve configuration again if the file content or extension was changed.
	if (
		configForRecursive &&
		(preprocessed.text !== block.rawBody ||
			path.extname(block.path) !== preprocessed.originalExtname)
	) {
		debug(
			"Resolving configuration again because the file content or extension was changed.",
		);
		return { kind: "recursive", options: blockOptions };
	}

	return { kind: "block", options: blockOptions };
}

/**
 * Applies the postprocessor to the messages from each code block.
 * @param {Object} preprocessed The successful result of `preprocessCodeBlocks()`.
 * @param {LintMessage[][]} messageLists The messages from each code block.
 * @returns {LintMessage[]} The postprocessed messages.
 */
function postprocessMessages(preprocessed, messageLists) {
	return preprocessed.processorService.postprocessSync(
		preprocessed.file,
		messageLists,
		{ processor: preprocessed.processor },
	);
}

/**
 * Adds information about the file being linted to an error thrown while
 * running rules.
 * @param {any} err The error that was thrown.
 * @param {LintState} lint The state from `Linter#prepareLint()`.
 * @returns {any} The same error, with additional information in its message.
 */
function addLintErrorContext(err, lint) {
	const { options, sourceCode, config } = lint;

	err.message += `\nOccurred while linting ${options.filename}`;
	debug("An error occurred while traversing");
	debug("Filename:", options.filename);
	if (err.currentNode) {
		const { line } = sourceCode.getLoc(err.currentNode).start;

		debug("Line:", line);
		err.message += `:${line}`;
	}
	debug("Parser Options:", config.languageOptions.parserOptions);
	debug("Settings:", config.settings ?? {});

	if (err.ruleId) {
		err.message += `\nRule: "${err.ruleId}"`;
	}

	return err;
}

/**
 * Applies disable directives to the problems found while linting.
 * @param {LintState} lint The state from `Linter#prepareLint()`.
 * @returns {(LintMessage|SuppressedLintMessage)[]} The final problems.
 */
function finishLint(lint) {
	const {
		config,
		options,
		sourceCode,
		report,
		commentDirectives,
		configuredRules,
	} = lint;

	return applyDisableDirectives({
		language: config.language,
		sourceCode,
		directives: commentDirectives,
		disableFixes: options.disableFixes,
		problems: report.messages.sort(
			(problemA, problemB) =>
				problemA.line - problemB.line ||
				problemA.column - problemB.column,
		),
		reportUnusedDisableDirectives: options.reportUnusedDisableDirectives,
		ruleFilter: options.ruleFilter,
		configuredRules,
	});
}

/**
 * The map to store private data.
 * @type {WeakMap<Linter, LinterInternalSlots>}
 */
const internalSlotsMap = new WeakMap();

//------------------------------------------------------------------------------
// Public Interface
//------------------------------------------------------------------------------

/**
 * Object that is responsible for verifying JavaScript text
 * @name Linter
 */
class Linter {
	/**
	 * Initialize the Linter.
	 * @param {Object} [config] the config object
	 * @param {string} [config.cwd] path to a directory that should be considered as the current working directory, can be undefined.
	 * @param {Array<string>} [config.flags] the feature flags to enable.
	 * @param {"flat"} [config.configType="flat"] the type of config used. Retrained for backwards compatibility, will be removed in future.
	 * @param {WarningService} [config.warningService] The warning service to use.
	 * @throws {TypeError} If the `configType` is not supported.
	 * @throws {Error} If a feature flag is unknown or abandoned.
	 */
	constructor({
		cwd,
		configType = "flat",
		flags = [],
		warningService = new WarningService(),
	} = {}) {
		const processedFlags = [];

		if (configType !== "flat") {
			throw new TypeError(
				`The 'configType' option value must be 'flat'. The value '${configType}' is not supported.`,
			);
		}

		flags.forEach(flag => {
			if (inactiveFlags.has(flag)) {
				const inactiveFlagData = inactiveFlags.get(flag);
				const inactivityReason =
					getInactivityReasonMessage(inactiveFlagData);
				const message = `The flag '${flag}' is inactive: ${inactivityReason}`;

				if (typeof inactiveFlagData.replacedBy === "undefined") {
					throw new Error(message);
				}

				// if there's a replacement, enable it instead of original
				if (typeof inactiveFlagData.replacedBy === "string") {
					processedFlags.push(inactiveFlagData.replacedBy);
				}

				warningService.emitInactiveFlagWarning(flag, message);

				return;
			}

			if (!activeFlags.has(flag)) {
				throw new Error(`Unknown flag '${flag}'.`);
			}

			processedFlags.push(flag);
		});

		internalSlotsMap.set(this, {
			cwd: normalizeCwd(cwd),
			flags: processedFlags,
			lastConfigArray: null,
			lastSourceCode: null,
			lastSuppressedMessages: [],
			asyncVerificationInProgress: false,
			warningService,
		});

		this.version = pkg.version;
	}

	/**
	 * Getter for package version.
	 * @static
	 * @returns {string} The version from package.json.
	 */
	static get version() {
		return pkg.version;
	}

	/**
	 * Indicates if the given feature flag is enabled for this instance.
	 * @param {string} flag The feature flag to check.
	 * @returns {boolean} `true` if the feature flag is enabled, `false` if not.
	 */
	hasFlag(flag) {
		return internalSlotsMap.get(this).flags.includes(flag);
	}

	/**
	 * Verifies the text against the rules specified by the second argument.
	 * @param {string|SourceCode} textOrSourceCode The text to parse or a SourceCode object.
	 * @param {ConfigObject|ConfigObject[]} config The ESLint config object or array to use.
	 * @param {(string|(VerifyOptions&ProcessorOptions))} [filenameOrOptions] The optional filename of the file being checked.
	 *      If this is not set, the filename will default to '<input>' in the rule context. If
	 *      an object, then it has "filename", "allowInlineConfig", and some properties.
	 * @returns {LintMessage[]} The results as an array of messages or an empty array if no messages.
	 * @throws {Error} If an asynchronous verification is in progress.
	 */
	verify(textOrSourceCode, config, filenameOrOptions) {
		debug("Verify");

		this.#assertNoAsyncVerificationInProgress();

		const { configArray, options } = this.#normalizeVerifyArguments(
			config,
			filenameOrOptions,
		);

		return this._distinguishSuppressedMessages(
			this._verifyWithFlatConfigArray(
				textOrSourceCode,
				configArray,
				options,
				true,
			),
		);
	}

	/**
	 * Verifies the text against the rules specified by the second argument,
	 * allowing for languages whose `parse()` method returns a promise and for
	 * rules whose listeners return promises. Rule listeners are always called
	 * one at a time and in the same order as with `verify()`: if a listener
	 * returns a promise, traversal waits for it to settle before calling the
	 * next listener.
	 *
	 * Only one verification may run at a time on a `Linter` instance, so this
	 * method rejects if it is called while another `verifyAsync()` or
	 * `verifyAndFixAsync()` call on the same instance is still in progress.
	 * @param {string|SourceCode} textOrSourceCode The text to parse or a SourceCode object.
	 * @param {ConfigObject|ConfigObject[]} config The ESLint config object or array to use.
	 * @param {(string|(VerifyOptions&ProcessorOptions))} [filenameOrOptions] The optional filename of the file being checked.
	 *      If this is not set, the filename will default to '<input>' in the rule context. If
	 *      an object, then it has "filename", "allowInlineConfig", and some properties.
	 * @returns {Promise<LintMessage[]>} The results as an array of messages or an empty array if no messages.
	 */
	async verifyAsync(textOrSourceCode, config, filenameOrOptions) {
		debug("Verify async");

		return this.#runAsyncVerification(() =>
			this.#verifyAsync(textOrSourceCode, config, filenameOrOptions),
		);
	}

	/**
	 * Implementation of `verifyAsync()` that doesn't check whether another
	 * asynchronous verification is in progress.
	 * @param {string|SourceCode} textOrSourceCode The text to parse or a SourceCode object.
	 * @param {ConfigObject|ConfigObject[]} config The ESLint config object or array to use.
	 * @param {(string|(VerifyOptions&ProcessorOptions))} [filenameOrOptions] The filename or options.
	 * @returns {Promise<LintMessage[]>} The results as an array of messages or an empty array if no messages.
	 */
	async #verifyAsync(textOrSourceCode, config, filenameOrOptions) {
		const { configArray, options } = this.#normalizeVerifyArguments(
			config,
			filenameOrOptions,
		);

		return this._distinguishSuppressedMessages(
			await this.#verifyWithFlatConfigArrayAsync(
				textOrSourceCode,
				configArray,
				options,
				true,
			),
		);
	}

	/**
	 * Throws if an asynchronous verification is in progress on this instance.
	 * Running verifications concurrently isn't supported because they share
	 * this instance's state, such as the last source code.
	 * @returns {void}
	 * @throws {Error} If an asynchronous verification is in progress.
	 */
	#assertNoAsyncVerificationInProgress() {
		if (internalSlotsMap.get(this).asyncVerificationInProgress) {
			throw new Error(
				"Cannot start a new verification while an asynchronous verification is in progress on the same Linter instance. Wait for the pending verifyAsync() or verifyAndFixAsync() call to complete, or use a separate Linter instance.",
			);
		}
	}

	/**
	 * Runs an asynchronous verification, marking this instance as busy until it
	 * settles.
	 * @template T
	 * @param {() => Promise<T>} verification The verification to run.
	 * @returns {Promise<T>} The result of the verification.
	 * @throws {Error} If an asynchronous verification is in progress.
	 */
	async #runAsyncVerification(verification) {
		this.#assertNoAsyncVerificationInProgress();

		const slots = internalSlotsMap.get(this);

		slots.asyncVerificationInProgress = true;

		try {
			return await verification();
		} finally {
			slots.asyncVerificationInProgress = false;
		}
	}

	/**
	 * Normalizes the config and options arguments of `verify()` and `verifyAsync()`.
	 * @param {ConfigObject|ConfigObject[]} config The ESLint config object or array to use.
	 * @param {(string|(VerifyOptions&ProcessorOptions))} [filenameOrOptions] The filename or options.
	 * @returns {{configArray: FlatConfigArray, options: VerifyOptions&ProcessorOptions}} The normalized arguments.
	 */
	#normalizeVerifyArguments(config, filenameOrOptions) {
		const { cwd } = internalSlotsMap.get(this);

		const options =
			typeof filenameOrOptions === "string"
				? { filename: filenameOrOptions }
				: filenameOrOptions || {};

		const configToUse = config ?? {};

		/*
		 * Because of how Webpack packages up the files, we can't
		 * compare directly to `FlatConfigArray` using `instanceof`
		 * because it's not the same `FlatConfigArray` as in the tests.
		 * So, we work around it by assuming an array is, in fact, a
		 * `FlatConfigArray` if it has a `getConfig()` method.
		 */
		let configArray = configToUse;

		if (
			!Array.isArray(configToUse) ||
			typeof configToUse.getConfig !== "function"
		) {
			configArray = new FlatConfigArray(configToUse, {
				basePath: cwd,
			});
			configArray.normalizeSync();
		}

		return { configArray, options };
	}

	/**
	 * Verify with a processor.
	 * @param {string|SourceCode} textOrSourceCode The source code.
	 * @param {Config} config The config array.
	 * @param {VerifyOptions&ProcessorOptions} options The options.
	 * @param {FlatConfigArray} [configForRecursive] The `ConfigArray` object to apply multiple processors recursively.
	 * @returns {(LintMessage|SuppressedLintMessage)[]} The found problems.
	 */
	_verifyWithFlatConfigArrayAndProcessor(
		textOrSourceCode,
		config,
		options,
		configForRecursive,
	) {
		const slots = internalSlotsMap.get(this);
		const preprocessed = preprocessCodeBlocks(textOrSourceCode, options);

		if (!preprocessed.ok) {
			return preprocessed.errors;
		}

		const messageLists = preprocessed.files.map(block => {
			const plan = planCodeBlock(
				block,
				preprocessed,
				options,
				configForRecursive,
			);

			switch (plan.kind) {
				case "legacy":
					return this._verifyWithFlatConfigArrayAndWithoutProcessors(
						block,
						config,
						options,
					);

				case "skip":
					return [];

				case "recursive":
					return this._verifyWithFlatConfigArray(
						block.rawBody,
						configForRecursive,
						plan.options,
					);

				default:
					slots.lastSourceCode = null;

					return this.#flatVerifyWithoutProcessors(
						block,
						config,
						plan.options,
					);
			}
		});

		return postprocessMessages(preprocessed, messageLists);
	}

	/**
	 * Verify with a processor, allowing for asynchronous parsers and rules.
	 * Code blocks are linted one at a time.
	 * @param {string|SourceCode} textOrSourceCode The source code.
	 * @param {Config} config The config array.
	 * @param {VerifyOptions&ProcessorOptions} options The options.
	 * @param {FlatConfigArray} [configForRecursive] The `ConfigArray` object to apply multiple processors recursively.
	 * @returns {Promise<(LintMessage|SuppressedLintMessage)[]>} The found problems.
	 */
	async #verifyWithFlatConfigArrayAndProcessorAsync(
		textOrSourceCode,
		config,
		options,
		configForRecursive,
	) {
		const slots = internalSlotsMap.get(this);
		const preprocessed = preprocessCodeBlocks(textOrSourceCode, options);

		if (!preprocessed.ok) {
			return preprocessed.errors;
		}

		const messageLists = [];

		for (const block of preprocessed.files) {
			const plan = planCodeBlock(
				block,
				preprocessed,
				options,
				configForRecursive,
			);

			switch (plan.kind) {
				case "legacy":
					messageLists.push(
						await this.#verifyWithFlatConfigArrayAndWithoutProcessorsAsync(
							block,
							config,
							options,
						),
					);
					break;

				case "skip":
					messageLists.push([]);
					break;

				case "recursive":
					messageLists.push(
						await this.#verifyWithFlatConfigArrayAsync(
							block.rawBody,
							configForRecursive,
							plan.options,
						),
					);
					break;

				default:
					slots.lastSourceCode = null;

					messageLists.push(
						await this.#flatVerifyWithoutProcessorsAsync(
							block,
							config,
							plan.options,
						),
					);
			}
		}

		return postprocessMessages(preprocessed, messageLists);
	}

	/**
	 * Verify using flat config and without any processors.
	 * @param {VFile} file The file to lint.
	 * @param {Config} providedConfig An ESLintConfig instance to configure everything.
	 * @param {VerifyOptions} [providedOptions] The optional filename of the file being checked.
	 * @throws {Error} If during rule execution.
	 * @returns {(LintMessage|SuppressedLintMessage)[]} The results as an array of messages or an empty array if no messages.
	 */
	#flatVerifyWithoutProcessors(file, providedConfig, providedOptions) {
		const slots = internalSlotsMap.get(this);
		const config = providedConfig || {};
		const options = normalizeVerifyOptions(providedOptions, config);

		if (!slots.lastSourceCode) {
			const t = options.stats ? startTime() : void 0;
			const parseResult = new ParserService().parseSync(file, config);
			const parseErrors = this.#storeParseResult(parseResult, options, t);

			if (parseErrors) {
				return parseErrors;
			}
		} else {
			this.#ensureLastSourceCodeHasScope(config.languageOptions);
		}

		const lint = this.#prepareLint(config, options);

		try {
			const { visitor, steps } = this.#createRuleVisitor(
				lint,
				providedOptions,
				false,
			);

			SourceCodeTraverser.getInstance(config.language).traverseSync(
				lint.sourceCode,
				visitor,
				{ steps },
			);
		} catch (err) {
			throw addLintErrorContext(err, lint);
		}

		return finishLint(lint);
	}

	/**
	 * Verify using flat config and without any processors, allowing the
	 * language's parser and rule listeners to be asynchronous.
	 * @param {VFile} file The file to lint.
	 * @param {Config} providedConfig An ESLintConfig instance to configure everything.
	 * @param {VerifyOptions} [providedOptions] The optional filename of the file being checked.
	 * @throws {Error} If during rule execution.
	 * @returns {Promise<(LintMessage|SuppressedLintMessage)[]>} The results as an array of messages or an empty array if no messages.
	 */
	async #flatVerifyWithoutProcessorsAsync(
		file,
		providedConfig,
		providedOptions,
	) {
		const slots = internalSlotsMap.get(this);
		const config = providedConfig || {};
		const options = normalizeVerifyOptions(providedOptions, config);

		if (!slots.lastSourceCode) {
			const t = options.stats ? startTime() : void 0;
			const parseResult = await new ParserService().parse(file, config);
			const parseErrors = this.#storeParseResult(parseResult, options, t);

			if (parseErrors) {
				return parseErrors;
			}
		} else {
			this.#ensureLastSourceCodeHasScope(config.languageOptions);
		}

		const lint = this.#prepareLint(config, options);

		try {
			let setup = this.#createRuleVisitor(lint, providedOptions, true);

			// only wait if a rule's create() function returned a promise
			if (isThenable(setup)) {
				setup = await setup;
			}

			const { visitor, steps } = setup;

			await SourceCodeTraverser.getInstance(config.language).traverse(
				lint.sourceCode,
				visitor,
				{ steps },
			);
		} catch (err) {
			throw addLintErrorContext(err, lint);
		}

		return finishLint(lint);
	}

	/**
	 * Records the result of parsing a file. On success, the source code is
	 * stored as the last source code.
	 * @param {{ok:boolean, sourceCode?:SourceCode, errors?:LintMessage[]}} parseResult The result from the parser service.
	 * @param {Required<VerifyOptions>} options The normalized verify options.
	 * @param {[number, number]|undefined} t The time parsing started, if stats are enabled.
	 * @returns {LintMessage[]|null} The parsing errors, or `null` if parsing succeeded.
	 */
	#storeParseResult(parseResult, options, t) {
		const slots = internalSlotsMap.get(this);

		if (options.stats) {
			const time = endTime(t);

			storeTime(time, { type: "parse" }, slots);
		}

		if (!parseResult.ok) {
			return parseResult.errors;
		}

		slots.lastSourceCode = parseResult.sourceCode;
		return null;
	}

	/**
	 * Ensures that a `SourceCode` object passed in by the caller has a scope manager.
	 * @param {JSLanguageOptions} languageOptions The language options.
	 * @returns {void}
	 */
	#ensureLastSourceCodeHasScope(languageOptions) {
		const slots = internalSlotsMap.get(this);

		/*
		 * If the given source code object as the first argument does not have scopeManager, analyze the scope.
		 * This is for backward compatibility (SourceCode is frozen so it cannot rebind).
		 *
		 * We check explicitly for `null` to ensure that this is a JS-flavored language.
		 * For non-JS languages we don't want to do this.
		 *
		 * TODO: Remove this check when we stop exporting the `SourceCode` object.
		 */
		if (slots.lastSourceCode.scopeManager === null) {
			slots.lastSourceCode = new SourceCode({
				text: slots.lastSourceCode.text,
				ast: slots.lastSourceCode.ast,
				hasBOM: slots.lastSourceCode.hasBOM,
				parserServices: slots.lastSourceCode.parserServices,
				visitorKeys: slots.lastSourceCode.visitorKeys,
				scopeManager: analyzeScope(
					slots.lastSourceCode.ast,
					languageOptions,
				),
			});
		}
	}

	/**
	 * Creates the visitor containing the listeners of all configured rules.
	 * @param {LintState} lint The state from `#prepareLint()`.
	 * @param {VerifyOptions} providedOptions The options passed in by the caller.
	 * @param {boolean} isAsync If true, rules' `create()` functions and listeners may return promises that will be waited on.
	 * @returns {RuleVisitorSetup|Promise<RuleVisitorSetup>} The visitor and the traversal steps,
	 *      or a promise for them if a rule's `create()` function returned a promise.
	 */
	#createRuleVisitor(lint, providedOptions, isAsync) {
		const slots = internalSlotsMap.get(this);
		const { config, options } = lint;

		return createRuleVisitor(
			lint.sourceCode,
			lint.configuredRules,
			ruleId => config.getRuleDefinition(ruleId),
			config.language,
			config.languageOptions,
			config.settings ?? {},
			options.filename,
			false,
			slots.cwd,
			providedOptions.physicalFilename,
			options.ruleFilter,
			options.stats,
			slots,
			lint.report,
			isAsync,
		);
	}

	/**
	 * Prepares a parsed file for linting: applies language options and inline
	 * configuration and collects disable directives.
	 * @param {Config} config The config for the file.
	 * @param {Required<VerifyOptions> & InternalOptions} options The normalized verify options.
	 * @returns {LintState} The state needed to run rules and finish linting.
	 * @throws {Error} If a rule has an invalid schema.
	 */
	#prepareLint(config, options) {
		const slots = internalSlotsMap.get(this);
		const { languageOptions } = config;
		const sourceCode = slots.lastSourceCode;
		const report = new FileReport({
			ruleMapper: ruleId => config.getRuleDefinition(ruleId),
			language: config.language,
			sourceCode,
			disableFixes: options.disableFixes,
		});

		/*
		 * Make adjustments based on the language options. For JavaScript,
		 * this is primarily about adding variables into the global scope
		 * to account for ecmaVersion and configured globals.
		 */
		sourceCode.applyLanguageOptions?.(languageOptions);

		const mergedInlineConfig = {
			rules: {},
		};

		/*
		 * Inline config can be either enabled or disabled. If disabled, it's possible
		 * to detect the inline config and emit a warning (though this is not required).
		 * So we first check to see if inline config is allowed at all, and if so, we
		 * need to check if it's a warning or not.
		 */
		if (options.allowInlineConfig) {
			// if inline config should warn then add the warnings
			if (options.warnInlineConfig) {
				if (sourceCode.getInlineConfigNodes) {
					sourceCode.getInlineConfigNodes().forEach(node => {
						const loc = sourceCode.getLoc(node);
						const range = sourceCode.getRange(node);

						report.addWarning({
							message: `'${sourceCode.text.slice(range[0], range[1])}' has no effect because you have 'noInlineConfig' setting in ${options.warnInlineConfig}.`,
							loc,
						});
					});
				}
			} else {
				const inlineConfigResult = sourceCode.applyInlineConfig?.();

				if (inlineConfigResult) {
					inlineConfigResult.problems.forEach(problem => {
						report.addFatal(problem);
					});

					for (const {
						config: inlineConfig,
						loc,
					} of inlineConfigResult.configs) {
						Object.keys(inlineConfig.rules).forEach(ruleId => {
							const rule = config.getRuleDefinition(ruleId);
							const ruleValue = inlineConfig.rules[ruleId];

							if (!rule) {
								report.addError({
									ruleId,
									loc,
								});
								return;
							}

							if (
								Object.hasOwn(mergedInlineConfig.rules, ruleId)
							) {
								report.addError({
									message: `Rule "${ruleId}" is already configured by another configuration comment in the preceding code. This configuration is ignored.`,
									loc,
								});
								return;
							}

							try {
								const ruleOptionsInline = asArray(ruleValue);

								assertIsRuleSeverity(
									ruleId,
									ruleOptionsInline[0],
								);

								let ruleOptions = [
									normalizeSeverityToNumber(
										ruleOptionsInline[0],
									),
									...ruleOptionsInline.slice(1),
								];

								/*
								 * If the rule was already configured, inline rule configuration that
								 * only has severity should retain options from the config and just override the severity.
								 *
								 * Example:
								 *
								 *   {
								 *       rules: {
								 *           curly: ["error", "multi"]
								 *       }
								 *   }
								 *
								 *   /* eslint curly: ["warn"] * /
								 *
								 *   Results in:
								 *
								 *   curly: ["warn", "multi"]
								 */

								let shouldValidateOptions = true;

								if (
									/*
									 * If inline config for the rule has only severity
									 */
									ruleOptions.length === 1 &&
									/*
									 * And the rule was already configured
									 */
									config.rules &&
									Object.hasOwn(config.rules, ruleId)
								) {
									/*
									 * Then use severity from the inline config and options from the provided config
									 */
									ruleOptions = [
										ruleOptions[0], // severity from the inline config
										...config.rules[ruleId].slice(1), // options from the provided config
									];

									// if the rule was enabled, the options have already been validated
									if (config.rules[ruleId][0] > 0) {
										shouldValidateOptions = false;
									}
								} else {
									/**
									 * Since we know the user provided options, apply defaults on top of them
									 */
									const slicedOptions = ruleOptions.slice(1);
									const mergedOptions = deepMergeArrays(
										rule.meta?.defaultOptions,
										slicedOptions,
									);

									if (mergedOptions.length) {
										ruleOptions = [
											ruleOptions[0],
											...mergedOptions,
										];
									}
								}

								if (
									options.reportUnusedInlineConfigs !== "off"
								) {
									addProblemIfSameSeverityAndOptions(
										config,
										loc,
										report,
										ruleId,
										ruleOptions,
										ruleOptionsInline,
										options.reportUnusedInlineConfigs,
									);
								}

								if (shouldValidateOptions) {
									config.validateRulesConfig({
										[ruleId]: ruleOptions,
									});
								}

								mergedInlineConfig.rules[ruleId] = ruleOptions;
							} catch (err) {
								/*
								 * If the rule has invalid `meta.schema`, throw the error because
								 * this is not an invalid inline configuration but an invalid rule.
								 */
								if (
									err.code ===
									"ESLINT_INVALID_RULE_OPTIONS_SCHEMA"
								) {
									throw err;
								}

								/*
								 * If the rule does not support the current language, report a
								 * specific, actionable error message.
								 */
								if (
									err.messageTemplate ===
									"rule-unsupported-language"
								) {
									report.addError({
										ruleId,
										message: `Inline configuration for rule "${ruleId}" is invalid:\n\tRule does not support the language "${err.messageData.language}". Use a config block with "files" to apply the rule only to supported files, or disable it.\n`,
										loc,
									});
									return;
								}

								let baseMessage = err.message
									.slice(
										err.message.startsWith('Key "rules":')
											? err.message.indexOf(":", 12) + 1
											: err.message.indexOf(":") + 1,
									)
									.trim();

								if (err.messageTemplate) {
									baseMessage += ` You passed "${ruleValue}".`;
								}

								report.addError({
									ruleId,
									message: `Inline configuration for rule "${ruleId}" is invalid:\n\t${baseMessage}\n`,
									loc,
								});
							}
						});
					}
				}
			}
		}

		const commentDirectives =
			options.allowInlineConfig && !options.warnInlineConfig
				? getDirectiveCommentsForFlatConfig(
						sourceCode,
						ruleId => config.getRuleDefinition(ruleId),
						config.language,
						report,
					)
				: [];

		const configuredRules = Object.assign(
			{},
			config.rules,
			mergedInlineConfig.rules,
		);

		sourceCode.finalize?.();

		return {
			config,
			options,
			sourceCode,
			report,
			commentDirectives,
			configuredRules,
		};
	}

	/**
	 * Same as linter.verify, except without support for processors.
	 * @param {string|SourceCode} textOrSourceCode The text to parse or a SourceCode object.
	 * @param {Config} providedConfig An ESLintConfig instance to configure everything.
	 * @param {VerifyOptions} [providedOptions] The optional filename of the file being checked.
	 * @throws {Error} If during rule execution.
	 * @returns {(LintMessage|SuppressedLintMessage)[]} The results as an array of messages or an empty array if no messages.
	 */
	_verifyWithFlatConfigArrayAndWithoutProcessors(
		textOrSourceCode,
		providedConfig,
		providedOptions,
	) {
		return this.#flatVerifyWithoutProcessors(
			this.#createFileToVerify(textOrSourceCode, providedOptions),
			providedConfig,
			providedOptions,
		);
	}

	/**
	 * Same as `#verifyWithFlatConfigArrayAsync()`, except without support for processors.
	 * @param {string|SourceCode} textOrSourceCode The text to parse or a SourceCode object.
	 * @param {Config} providedConfig An ESLintConfig instance to configure everything.
	 * @param {VerifyOptions} [providedOptions] The optional filename of the file being checked.
	 * @throws {Error} If during rule execution.
	 * @returns {Promise<(LintMessage|SuppressedLintMessage)[]>} The results as an array of messages or an empty array if no messages.
	 */
	#verifyWithFlatConfigArrayAndWithoutProcessorsAsync(
		textOrSourceCode,
		providedConfig,
		providedOptions,
	) {
		return this.#flatVerifyWithoutProcessorsAsync(
			this.#createFileToVerify(textOrSourceCode, providedOptions),
			providedConfig,
			providedOptions,
		);
	}

	/**
	 * Creates the file to verify and stores the source code passed in, if any,
	 * as the last source code so that it won't be parsed again.
	 * @param {string|SourceCode} textOrSourceCode The text to parse or a SourceCode object.
	 * @param {VerifyOptions} providedOptions The options passed in by the caller.
	 * @returns {VFile} The file to verify.
	 */
	#createFileToVerify(textOrSourceCode, providedOptions) {
		const slots = internalSlotsMap.get(this);
		const filename = normalizeFilename(
			providedOptions.filename || "<input>",
		);
		let text;

		// evaluate arguments
		if (typeof textOrSourceCode === "string") {
			slots.lastSourceCode = null;
			text = textOrSourceCode;
		} else {
			slots.lastSourceCode = textOrSourceCode;
			text = textOrSourceCode.text;
		}

		return new VFile(filename, text, {
			physicalPath: providedOptions.physicalFilename,
		});
	}

	/**
	 * Verify a given code with a flat config.
	 * @param {string|SourceCode} textOrSourceCode The source code.
	 * @param {FlatConfigArray} configArray The config array.
	 * @param {VerifyOptions&ProcessorOptions} options The options.
	 * @param {boolean} firstCall Indicates if this is the first call in `verify()`
	 *   to determine processor behavior.
	 * @returns {(LintMessage|SuppressedLintMessage)[]} The found problems.
	 */
	_verifyWithFlatConfigArray(
		textOrSourceCode,
		configArray,
		options,
		firstCall = false,
	) {
		const plan = this.#planVerification(configArray, options, firstCall);

		switch (plan.kind) {
			case "no-config":
				return plan.problems;

			case "processor":
				return this._verifyWithFlatConfigArrayAndProcessor(
					textOrSourceCode,
					plan.config,
					plan.options,
					plan.configForRecursive,
				);

			default:
				return this._verifyWithFlatConfigArrayAndWithoutProcessors(
					textOrSourceCode,
					plan.config,
					plan.options,
				);
		}
	}

	/**
	 * Verify a given code with a flat config, allowing for asynchronous parsers and rules.
	 * @param {string|SourceCode} textOrSourceCode The source code.
	 * @param {FlatConfigArray} configArray The config array.
	 * @param {VerifyOptions&ProcessorOptions} options The options.
	 * @param {boolean} firstCall Indicates if this is the first call in `verifyAsync()`
	 *   to determine processor behavior.
	 * @returns {Promise<(LintMessage|SuppressedLintMessage)[]>} The found problems.
	 */
	async #verifyWithFlatConfigArrayAsync(
		textOrSourceCode,
		configArray,
		options,
		firstCall = false,
	) {
		const plan = this.#planVerification(configArray, options, firstCall);

		switch (plan.kind) {
			case "no-config":
				return plan.problems;

			case "processor":
				return this.#verifyWithFlatConfigArrayAndProcessorAsync(
					textOrSourceCode,
					plan.config,
					plan.options,
					plan.configForRecursive,
				);

			default:
				return this.#verifyWithFlatConfigArrayAndWithoutProcessorsAsync(
					textOrSourceCode,
					plan.config,
					plan.options,
				);
		}
	}

	/**
	 * Resolves the config for a file and determines whether a processor applies.
	 * @param {FlatConfigArray} configArray The config array.
	 * @param {VerifyOptions&ProcessorOptions} options The options.
	 * @param {boolean} firstCall Indicates if this is the first call in `verify()`
	 *   or `verifyAsync()` to determine processor behavior.
	 * @returns {Object} The plan: `kind` is `"no-config"` (with `problems`) if
	 * no config matches, otherwise `"processor"` or `"no-processor"` with the
	 * `config` and `options` to use, and `configForRecursive` for processors.
	 */
	#planVerification(configArray, options, firstCall) {
		debug("With flat config: %s", options.filename);

		// we need a filename to match configs against
		const filename = options.filename || "__placeholder__.js";

		// Store the config array in order to get plugin envs and rules later.
		internalSlotsMap.get(this).lastConfigArray = configArray;
		const config = configArray.getConfig(filename);

		if (!config) {
			return {
				kind: "no-config",
				problems: [
					{
						ruleId: null,
						severity: 1,
						message: `No matching configuration found for ${filename}.`,
						line: 0,
						column: 0,
					},
				],
			};
		}

		// Verify.
		if (config.processor) {
			debug("Apply the processor: %o", config.processor);
			const { preprocess, postprocess, supportsAutofix } =
				config.processor;
			const disableFixes = options.disableFixes || !supportsAutofix;

			return {
				kind: "processor",
				config,
				options: {
					...options,
					filename,
					disableFixes,
					postprocess,
					preprocess,
				},
				configForRecursive: configArray,
			};
		}

		// check for options-based processing
		if (firstCall && (options.preprocess || options.postprocess)) {
			return { kind: "processor", config, options };
		}

		return { kind: "no-processor", config, options };
	}

	/**
	 * Given a list of reported problems, distinguish problems between normal messages and suppressed messages.
	 * The normal messages will be returned and the suppressed messages will be stored as lastSuppressedMessages.
	 * @param {Array<LintMessage|SuppressedLintMessage>} problems A list of reported problems.
	 * @returns {LintMessage[]} A list of LintMessage.
	 */
	_distinguishSuppressedMessages(problems) {
		const messages = [];
		const suppressedMessages = [];
		const slots = internalSlotsMap.get(this);

		for (const problem of problems) {
			if (problem.suppressions) {
				suppressedMessages.push(problem);
			} else {
				messages.push(problem);
			}
		}

		slots.lastSuppressedMessages = suppressedMessages;

		return messages;
	}

	/**
	 * Gets the SourceCode object representing the parsed source.
	 * @returns {SourceCode} The SourceCode object.
	 */
	getSourceCode() {
		return internalSlotsMap.get(this).lastSourceCode;
	}

	/**
	 * Gets the times spent on (parsing, fixing, linting) a file.
	 * @returns {{ passes: TimePass[]; }} The times.
	 */
	getTimes() {
		return internalSlotsMap.get(this).times ?? { passes: [] };
	}

	/**
	 * Gets the number of autofix passes that were made in the last run.
	 * @returns {number} The number of autofix passes.
	 */
	getFixPassCount() {
		return internalSlotsMap.get(this).fixPasses ?? 0;
	}

	/**
	 * Gets the list of SuppressedLintMessage produced in the last running.
	 * @returns {SuppressedLintMessage[]} The list of SuppressedLintMessage
	 */
	getSuppressedMessages() {
		return internalSlotsMap.get(this).lastSuppressedMessages;
	}

	/**
	 * Performs multiple autofix passes over the text until as many fixes as possible
	 * have been applied.
	 * @param {string} text The source text to apply fixes to.
	 * @param {ConfigObject|ConfigObject[]} config The ESLint config object or array to use.
	 * @param {string|(VerifyOptions&ProcessorOptions&FixOptions)} [filenameOrOptions] The filename or ESLint options object to use.
	 * @returns {{fixed:boolean,messages:LintMessage[],output:string}} The result of the fix operation as returned from the
	 *      SourceCodeFixer.
	 * @throws {Error} If an asynchronous verification is in progress.
	 */
	verifyAndFix(text, config, filenameOrOptions) {
		// check before the first pass resets the stats of the verification in progress
		this.#assertNoAsyncVerificationInProgress();

		const options =
			typeof filenameOrOptions === "string"
				? { filename: filenameOrOptions }
				: filenameOrOptions || {};
		const fixPasses = this.#fixPasses(text, options);
		let pass = fixPasses.next();

		while (!pass.done) {
			pass = fixPasses.next(this.verify(pass.value, config, options));
		}

		return pass.value;
	}

	/**
	 * Performs multiple autofix passes over the text until as many fixes as possible
	 * have been applied, allowing for languages whose `parse()` method returns a
	 * promise and for rules whose listeners return promises. See `verifyAsync()`
	 * for details.
	 * @param {string} text The source text to apply fixes to.
	 * @param {ConfigObject|ConfigObject[]} config The ESLint config object or array to use.
	 * @param {string|(VerifyOptions&ProcessorOptions&FixOptions)} [filenameOrOptions] The filename or ESLint options object to use.
	 * @returns {Promise<{fixed:boolean,messages:LintMessage[],output:string}>} The result of the fix operation as returned from the
	 *      SourceCodeFixer.
	 */
	async verifyAndFixAsync(text, config, filenameOrOptions) {
		return this.#runAsyncVerification(async () => {
			const options =
				typeof filenameOrOptions === "string"
					? { filename: filenameOrOptions }
					: filenameOrOptions || {};
			const fixPasses = this.#fixPasses(text, options);
			let pass = fixPasses.next();

			while (!pass.done) {
				pass = fixPasses.next(
					await this.#verifyAsync(pass.value, config, options),
				);
			}

			return pass.value;
		});
	}

	/**
	 * Applies autofix passes to the text. This generator contains the logic
	 * shared by `verifyAndFix()` and `verifyAndFixAsync()`: each time it needs
	 * the text to be linted, it yields the text and expects the resulting
	 * messages to be passed back into `next()`.
	 * @param {string} text The source text to apply fixes to.
	 * @param {VerifyOptions&ProcessorOptions&FixOptions} options The options.
	 * @returns {Generator<string, {fixed:boolean,messages:LintMessage[],output:string}, LintMessage[]>}
	 *      A generator that yields text to lint and returns the result of the fix operation.
	 */
	*#fixPasses(text, options) {
		let messages,
			fixedResult,
			fixed = false,
			passNumber = 0,
			currentText = text,
			secondPreviousText,
			previousText;
		const debugTextDescription =
			options.filename || `${text.slice(0, 10)}...`;
		const shouldFix =
			typeof options.fix !== "undefined" ? options.fix : true;
		const stats = options?.stats;

		const slots = internalSlotsMap.get(this);

		// Remove lint times from the last run.
		if (stats) {
			delete slots.times;
			slots.fixPasses = 0;
		}

		/**
		 * This loop continues until one of the following is true:
		 *
		 * 1. No more fixes have been applied.
		 * 2. Ten passes have been made.
		 *
		 * That means anytime a fix is successfully applied, there will be another pass.
		 * Essentially, guaranteeing a minimum of two passes.
		 */
		do {
			passNumber++;
			let tTotal;

			if (stats) {
				tTotal = startTime();
			}

			debug(
				"Linting code for %s (pass %d)",
				debugTextDescription,
				passNumber,
			);
			messages = yield currentText;

			debug(
				"Generating fixed text for %s (pass %d)",
				debugTextDescription,
				passNumber,
			);
			let t;

			if (stats) {
				t = startTime();
			}

			fixedResult = SourceCodeFixer.applyFixes(
				currentText,
				messages,
				shouldFix,
			);

			if (stats) {
				if (fixedResult.fixed) {
					const time = endTime(t);

					storeTime(time, { type: "fix" }, slots);
					slots.fixPasses++;
				} else {
					storeTime(0, { type: "fix" }, slots);
				}
			}

			/*
			 * stop if there are any syntax errors.
			 * 'fixedResult.output' is a empty string.
			 */
			if (messages.length === 1 && messages[0].fatal) {
				break;
			}

			// keep track if any fixes were ever applied - important for return value
			fixed = fixed || fixedResult.fixed;

			// update to use the fixed output instead of the original text
			secondPreviousText = previousText;
			previousText = currentText;
			currentText = fixedResult.output;

			if (stats) {
				tTotal = endTime(tTotal);
				const passIndex = slots.times.passes.length - 1;

				slots.times.passes[passIndex].total = tTotal;
			}

			// Stop if we've made a circular fix
			if (
				passNumber > 1 &&
				currentText.length === secondPreviousText.length &&
				currentText === secondPreviousText
			) {
				debug(
					"Circular fixes detected after pass %d. Exiting fix loop.",
					passNumber,
				);
				slots.warningService.emitCircularFixesWarning(
					options.filename ?? "text",
				);
				break;
			}
		} while (fixedResult.fixed && passNumber < MAX_AUTOFIX_PASSES);

		/*
		 * If the last result had fixes, we need to lint again to be sure we have
		 * the most up-to-date information.
		 */
		if (fixedResult.fixed) {
			let tTotal;

			if (stats) {
				tTotal = startTime();
			}

			fixedResult.messages = yield currentText;

			if (stats) {
				storeTime(0, { type: "fix" }, slots);
				slots.times.passes.at(-1).total = endTime(tTotal);
			}
		}

		// ensure the last result properly reflects if fixes were done
		fixedResult.fixed = fixed;
		fixedResult.output = currentText;

		return fixedResult;
	}
}

module.exports = {
	Linter,
};
