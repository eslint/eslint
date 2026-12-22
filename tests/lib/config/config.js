/**
 * @fileoverview Tests for Config
 * @author Nicholas C. Zakas
 */

/* eslint no-new: "off" -- new is needed to test constructor */

"use strict";

//-----------------------------------------------------------------------------
// Requirements
//-----------------------------------------------------------------------------

const { Config } = require("../../../lib/config/config");
const assert = require("chai").assert;
const sinon = require("sinon");

//-----------------------------------------------------------------------------
// Helper Functions
//-----------------------------------------------------------------------------

/**
 * Creates a mock language object with default properties
 * @param {Object} overrides Properties to override
 * @returns {Object} Mock language object
 */
function createMockLanguage(overrides = {}) {
	return {
		validateLanguageOptions() {},
		normalizeLanguageOptions: options => options,
		meta: {
			name: "testLang",
			version: "1.0.0",
		},
		...overrides,
	};
}

/**
 * Creates a mock plugin object with default properties
 * @param {Object} overrides Properties to override
 * @returns {Object} Mock plugin object
 */
function createMockPlugin(overrides = {}) {
	return {
		meta: {
			name: "testPlugin",
			version: "1.0.0",
		},
		...overrides,
	};
}

/**
 * Creates a mock processor object with default properties
 * @param {Object} overrides Properties to override
 * @returns {Object} Mock processor object
 */
function createMockProcessor(overrides = {}) {
	return {
		meta: {
			name: "testProcessor",
			version: "1.0.0",
		},
		preprocess() {},
		postprocess() {},
		...overrides,
	};
}

/**
 * Creates a basic config structure for testing
 * @param {Object} configOptions Config options to merge
 * @param {Object} mockLanguage Mock language to use
 * @returns {Object} Config options object
 */
function createBasicConfigOptions(configOptions = {}, mockLanguage = null) {
	const language = mockLanguage || createMockLanguage();

	return {
		language: "test/lang",
		plugins: {
			test: {
				languages: {
					lang: language,
				},
			},
		},
		...configOptions,
	};
}

/**
 * Creates a mock rule object with default schema
 * @param {Object} overrides Properties to override
 * @returns {Object} Mock rule object
 */
function createMockRule(overrides = {}) {
	return {
		meta: {
			schema: [
				{
					type: "object",
					properties: {
						option1: { type: "boolean" },
					},
				},
			],
			...overrides.meta,
		},
		...overrides,
	};
}

//-----------------------------------------------------------------------------
// Tests
//-----------------------------------------------------------------------------

describe("Config", () => {
	describe("static getRuleOptionsSchema", () => {
		const noOptionsSchema = {
			type: "array",
			minItems: 0,
			maxItems: 0,
		};

		it("should return schema that doesn't accept options if rule doesn't have `meta`", () => {
			const rule = {};
			const result = Config.getRuleOptionsSchema(rule);

			assert.deepStrictEqual(result, noOptionsSchema);
		});

		it("should return schema that doesn't accept options if rule doesn't have `meta.schema`", () => {
			const rule = { meta: {} };
			const result = Config.getRuleOptionsSchema(rule);

			assert.deepStrictEqual(result, noOptionsSchema);
		});

		it("should return schema that doesn't accept options if `meta.schema` is `undefined`", () => {
			const rule = { meta: { schema: void 0 } };
			const result = Config.getRuleOptionsSchema(rule);

			assert.deepStrictEqual(result, noOptionsSchema);
		});

		it("should return schema that doesn't accept options if `meta.schema` is `[]`", () => {
			const rule = { meta: { schema: [] } };
			const result = Config.getRuleOptionsSchema(rule);

			assert.deepStrictEqual(result, noOptionsSchema);
		});

		it("should return JSON Schema definition object if `meta.schema` is in the array form", () => {
			const firstOption = { enum: ["always", "never"] };
			const rule = { meta: { schema: [firstOption] } };
			const result = Config.getRuleOptionsSchema(rule);

			assert.deepStrictEqual(result, {
				type: "array",
				items: [firstOption],
				minItems: 0,
				maxItems: 1,
			});
		});

		it("should return `meta.schema` as is if `meta.schema` is an object", () => {
			const schema = {
				type: "array",
				items: [
					{
						enum: ["always", "never"],
					},
				],
			};
			const rule = { meta: { schema } };
			const result = Config.getRuleOptionsSchema(rule);

			assert.deepStrictEqual(result, schema);
		});

		it("should return `null` if `meta.schema` is `false`", () => {
			const rule = { meta: { schema: false } };
			const result = Config.getRuleOptionsSchema(rule);

			assert.strictEqual(result, null);
		});

		[null, true, 0, 1, "", "always", () => {}].forEach(schema => {
			it(`should throw an error if \`meta.schema\` is ${typeof schema} ${schema}`, () => {
				const rule = { meta: { schema } };

				assert.throws(() => {
					Config.getRuleOptionsSchema(rule);
				}, "Rule's `meta.schema` must be an array or object");
			});
		});

		it("should ignore top-level `schema` property", () => {
			const rule = { schema: { enum: ["always", "never"] } };
			const result = Config.getRuleOptionsSchema(rule);

			assert.deepStrictEqual(result, noOptionsSchema);
		});
	});

	describe("static getRuleNumericSeverity", () => {
		it("should return 0 for 'off'", () => {
			const result = Config.getRuleNumericSeverity("off");
			assert.strictEqual(result, 0);
		});

		it("should return 1 for 'warn'", () => {
			const result = Config.getRuleNumericSeverity("warn");
			assert.strictEqual(result, 1);
		});

		it("should return 2 for 'error'", () => {
			const result = Config.getRuleNumericSeverity("error");
			assert.strictEqual(result, 2);
		});

		it("should return 0 for 0", () => {
			const result = Config.getRuleNumericSeverity(0);
			assert.strictEqual(result, 0);
		});

		it("should return 1 for 1", () => {
			const result = Config.getRuleNumericSeverity(1);
			assert.strictEqual(result, 1);
		});

		it("should return 2 for 2", () => {
			const result = Config.getRuleNumericSeverity(2);
			assert.strictEqual(result, 2);
		});

		it("should handle rule config arrays", () => {
			const result = Config.getRuleNumericSeverity([
				"error",
				{ option: true },
			]);
			assert.strictEqual(result, 2);
		});

		it("should be case-insensitive for string values", () => {
			const result = Config.getRuleNumericSeverity("ERROR");
			assert.strictEqual(result, 2);
		});

		it("should return 0 for invalid severity strings", () => {
			const result = Config.getRuleNumericSeverity("invalid");
			assert.strictEqual(result, 0);
		});

		it("should return 0 for non-severity values", () => {
			const result = Config.getRuleNumericSeverity(null);
			assert.strictEqual(result, 0);
		});
	});

	describe("constructor", () => {
		let mockLanguage;

		beforeEach(() => {
			mockLanguage = createMockLanguage({
				validateLanguageOptions: sinon.stub(),
				normalizeLanguageOptions: sinon.spy(options => options),
			});
		});

		it("should throw error when language is not provided", () => {
			assert.throws(() => {
				new Config({});
			}, "Key 'language' is required.");
		});

		it("should throw error when language is not found in plugins", () => {
			assert.throws(() => {
				new Config({
					language: "test/lang",
					plugins: {
						test: {
							// No languages
						},
					},
				});
			}, /Could not find "lang" in plugin "test"/u);
		});

		it("should correctly set up language from plugins", () => {
			const config = new Config(
				createBasicConfigOptions({}, mockLanguage),
			);

			assert.strictEqual(config.language, mockLanguage);
			assert.isTrue(mockLanguage.validateLanguageOptions.called);
		});

		it("should correctly merge language options with default language options", () => {
			const languageWithDefaults = createMockLanguage({
				defaultLanguageOptions: { parser: "default" },
			});

			const config = new Config(
				createBasicConfigOptions(
					{
						languageOptions: { ecmaVersion: 2022 },
					},
					languageWithDefaults,
				),
			);

			assert.deepStrictEqual(config.languageOptions, {
				parser: "default",
				ecmaVersion: 2022,
			});
		});

		it("should throw error when processor is not found in plugins", () => {
			assert.throws(() => {
				new Config(
					createBasicConfigOptions(
						{
							processor: "test/proc",
						},
						mockLanguage,
					),
				);
			}, /Could not find "proc" in plugin "test"/u);
		});

		it("should correctly set up processor from plugins", () => {
			const mockProcessor = createMockProcessor();
			const config = new Config(
				createBasicConfigOptions({
					plugins: {
						test: {
							languages: {
								lang: mockLanguage,
							},
							processors: {
								proc: mockProcessor,
							},
						},
					},
					processor: "test/proc",
				}),
			);

			assert.strictEqual(config.processor, mockProcessor);
		});

		it("should accept processor object directly", () => {
			const mockProcessor = createMockProcessor({
				meta: { name: "test-processor" },
			});

			const config = new Config(
				createBasicConfigOptions(
					{
						processor: mockProcessor,
					},
					mockLanguage,
				),
			);

			assert.strictEqual(config.processor, mockProcessor);
		});

		it("should throw error when processor is not string or object", () => {
			assert.throws(() => {
				new Config(
					createBasicConfigOptions(
						{
							processor: 123,
						},
						mockLanguage,
					),
				);
			}, "Expected an object or a string");
		});

		it("should normalize rules configuration", () => {
			const mockRule = { meta: {} };
			const config = new Config(
				createBasicConfigOptions({
					plugins: {
						test: {
							languages: {
								lang: mockLanguage,
							},
							rules: {},
						},
						"@": {
							rules: {
								"test-rule": mockRule,
							},
						},
					},
					rules: {
						"test-rule": "error",
					},
				}),
			);

			assert.deepStrictEqual(config.rules["test-rule"], [2]);
		});

		it("should normalize rules with options", () => {
			const mockRule = createMockRule();
			const config = new Config(
				createBasicConfigOptions({
					plugins: {
						test: {
							languages: {
								lang: mockLanguage,
							},
							rules: {},
						},
						"@": {
							rules: {
								"test-rule": mockRule,
							},
						},
					},
					rules: {
						"test-rule": ["warn", { option1: true }],
					},
				}),
			);

			assert.deepStrictEqual(config.rules["test-rule"], [
				1,
				{ option1: true },
			]);
		});

		it("should apply rule's defaultOptions when present", () => {
			const mockRule = createMockRule({
				meta: {
					schema: [
						{
							type: "object",
							properties: {
								option1: { type: "boolean" },
								defaultOption: { type: "boolean" },
							},
						},
					],
					defaultOptions: [{ defaultOption: true }],
				},
			});

			const config = new Config(
				createBasicConfigOptions({
					plugins: {
						test: {
							languages: {
								lang: mockLanguage,
							},
							rules: {},
						},
						"@": {
							rules: {
								"test-rule": mockRule,
							},
						},
					},
					rules: {
						"test-rule": ["error", { option1: true }],
					},
				}),
			);

			assert.deepStrictEqual(config.rules["test-rule"], [
				2,
				{ defaultOption: true, option1: true },
			]);
		});
	});

	describe("getRuleDefinition", () => {
		it("should retrieve rule definition from plugins", () => {
			const mockRule = { meta: {} };
			const config = new Config(
				createBasicConfigOptions({
					plugins: {
						test: {
							languages: {
								lang: createMockLanguage(),
							},
							rules: {
								"test-rule": mockRule,
							},
						},
					},
				}),
			);

			const rule = config.getRuleDefinition("test/test-rule");
			assert.strictEqual(rule, mockRule);
		});

		it("should retrieve core rule definition", () => {
			const mockRule = { meta: {} };
			const config = new Config(
				createBasicConfigOptions({
					plugins: {
						test: {
							languages: {
								lang: createMockLanguage(),
							},
						},
						"@": {
							rules: {
								"core-rule": mockRule,
							},
						},
					},
				}),
			);

			const rule = config.getRuleDefinition("core-rule");
			assert.strictEqual(rule, mockRule);
		});
	});

	describe("toJSON", () => {
		it("should convert config to JSON representation", () => {
			const mockLanguage = createMockLanguage();
			const mockProcessor = createMockProcessor();
			const mockPlugin = createMockPlugin();

			const config = new Config({
				language: "test/lang",
				plugins: {
					test: {
						...mockPlugin,
						languages: {
							lang: mockLanguage,
						},
					},
				},
				processor: mockProcessor,
				languageOptions: {
					ecmaVersion: 2022,
					sourceType: "module",
					parser: {
						meta: {
							name: "testParser",
						},
						parse() {},
					},
				},
			});

			const json = config.toJSON();
			assert.deepStrictEqual(json, {
				plugins: ["test:testPlugin@1.0.0"],
				language: "test/lang",
				processor: "testProcessor@1.0.0",
				languageOptions: {
					ecmaVersion: 2022,
					sourceType: "module",
					parser: "testParser",
				},
			});
		});

		it("should serialize when a language option has a toJSON() method and a function", () => {
			const mockLanguage = createMockLanguage({
				normalizeLanguageOptions(options) {
					options.syntax.toJSON = () => "syntax";
					return options;
				},
			});

			const mockPlugin = createMockPlugin({
				languages: {
					lang: mockLanguage,
				},
			});

			const config = new Config({
				language: "test/lang",
				plugins: {
					test: mockPlugin,
				},
				languageOptions: {
					syntax: {
						atrule: {
							name() {},
						},
					},
				},
			});
			const json = config.toJSON();
			assert.deepStrictEqual(json, {
				plugins: ["test:testPlugin@1.0.0"],
				processor: void 0,
				language: "test/lang",
				languageOptions: {
					syntax: "syntax",
				},
			});
		});

		it("should pass through the value when toJSON is not a function", () => {
			const mockLanguage = createMockLanguage({
				normalizeLanguageOptions(options) {
					options.syntax.toJSON = "not a function";
					return options;
				},
			});

			const mockPlugin = createMockPlugin({
				languages: {
					lang: mockLanguage,
				},
			});

			const config = new Config({
				language: "test/lang",
				plugins: {
					test: mockPlugin,
				},
				languageOptions: {
					syntax: {
						toJSON: "not a function",
					},
				},
			});
			const json = config.toJSON();
			assert.deepStrictEqual(json, {
				plugins: ["test:testPlugin@1.0.0"],
				processor: void 0,
				language: "test/lang",
				languageOptions: {
					syntax: {
						toJSON: "not a function",
					},
				},
			});
		});

		it("should only call toJSON on a parent and not on a child object", () => {
			const mockLanguage = createMockLanguage({
				normalizeLanguageOptions(options) {
					options.syntax.block.toJSON = () => "block";
					options.syntax.block.selector.toJSON = () => "selector";
					return options;
				},
			});

			const mockPlugin = createMockPlugin({
				languages: {
					lang: mockLanguage,
				},
			});

			const config = new Config({
				language: "test/lang",
				plugins: {
					test: mockPlugin,
				},
				languageOptions: {
					syntax: {
						block: {
							selector: {
								value: "test",
							},
						},
					},
				},
			});
			const json = config.toJSON();
			assert.deepStrictEqual(json, {
				plugins: ["test:testPlugin@1.0.0"],
				processor: void 0,
				language: "test/lang",
				languageOptions: {
					syntax: {
						block: "block",
					},
				},
			});
		});

		it("should call languageOptions.toJSON() when present instead of serializing the object", () => {
			const mockLanguage = createMockLanguage({
				normalizeLanguageOptions(options) {
					options.toJSON = () => "languageOptions";
					return options;
				},
			});

			const mockPlugin = createMockPlugin({
				languages: {
					lang: mockLanguage,
				},
			});

			const config = new Config({
				language: "test/lang",
				plugins: {
					test: mockPlugin,
				},
				languageOptions: {
					syntax: {
						someValue: "string",
					},
				},
			});

			const json = config.toJSON();
			assert.deepStrictEqual(json, {
				plugins: ["test:testPlugin@1.0.0"],
				processor: void 0,
				language: "test/lang",
				languageOptions: "languageOptions",
			});
		});

		it("should call toJSON() on language option even when object has meta information", () => {
			const mockLanguage = createMockLanguage({
				normalizeLanguageOptions(options) {
					options.someObject.toJSON = () => "someObject";
					return options;
				},
			});
			const mockPlugin = createMockPlugin({
				languages: {
					lang: mockLanguage,
				},
			});
			const config = new Config({
				language: "test/lang",
				plugins: {
					test: mockPlugin,
				},
				languageOptions: {
					someObject: {
						meta: {
							name: "testMeta",
						},
					},
				},
			});
			const json = config.toJSON();
			assert.deepStrictEqual(json, {
				plugins: ["test:testPlugin@1.0.0"],
				processor: void 0,
				language: "test/lang",
				languageOptions: {
					someObject: "someObject",
				},
			});
		});

		it("should throw an error when toJSON() returns a function", () => {
			const mockLanguage = createMockLanguage({
				normalizeLanguageOptions(options) {
					options.syntax.toJSON = () => () => "function";
					return options;
				},
			});

			const mockPlugin = createMockPlugin({
				languages: {
					lang: mockLanguage,
				},
			});

			const config = new Config({
				language: "test/lang",
				plugins: {
					test: mockPlugin,
				},
				languageOptions: {
					syntax: {
						someValue: "string",
					},
				},
			});

			assert.throws(() => {
				config.toJSON();
			}, 'Cannot serialize key "syntax" in "languageOptions": Function values are not supported.');
		});

		it("should throw an error when languageOptions.toJSON() returns a function", () => {
			const mockLanguage = createMockLanguage({
				normalizeLanguageOptions(options) {
					options.toJSON = () => () => "function";
					return options;
				},
			});
			const mockPlugin = createMockPlugin({
				languages: {
					lang: mockLanguage,
				},
			});
			const config = new Config({
				language: "test/lang",
				plugins: {
					test: mockPlugin,
				},
				languageOptions: {
					syntax: {
						someValue: "string",
					},
				},
			});
			assert.throws(() => {
				config.toJSON();
			}, 'Cannot serialize key "toJSON" in "languageOptions": Function values are not supported.');
		});

		it("should throw when processor doesn't have meta information", () => {
			const mockLanguage = createMockLanguage({
				meta: {
					name: "testLang",
				},
			});

			const mockProcessor = createMockProcessor({
				meta: void 0, // Missing meta property
			});
			delete mockProcessor.meta; // Completely remove meta

			const config = new Config({
				language: "test/lang",
				plugins: {
					test: {
						languages: {
							lang: mockLanguage,
						},
					},
				},
				processor: mockProcessor,
			});

			assert.throws(() => {
				config.toJSON();
			}, "Could not serialize processor object (missing 'meta' object).");
		});

		it("should preserve arrays and serialize nested values in languageOptions", () => {
			const project = ["./tsconfig.json", "./tsconfig.test.json"];
			const config = new Config(
				createBasicConfigOptions(
					{
						languageOptions: {
							parserOptions: { project },
							empty: [],
							nested: [
								[
									"a",
									{ flag: true },
									{ meta: { name: "named" }, run() {} },
								],
							],
							customList: ["ignored"],
						},
					},
					createMockLanguage({
						normalizeLanguageOptions(options) {
							options.customList.toJSON = () => ["from-toJSON"];
							return options;
						},
					}),
				),
			);

			assert.deepStrictEqual(config.toJSON().languageOptions, {
				parserOptions: { project },
				empty: [],
				nested: [["a", { flag: true }, "named"]],
				customList: ["from-toJSON"],
			});
		});

		it("should throw an error when an array in languageOptions contains a function", () => {
			const config = new Config(
				createBasicConfigOptions({
					languageOptions: { callbacks: [() => {}] },
				}),
			);

			assert.throws(() => {
				config.toJSON();
			}, 'Cannot serialize key "0" in "callbacks": Function values are not supported.');
		});
	});

	describe("validateRulesConfig", () => {
		let config;

		const mockRule = createMockRule({
			meta: {
				schema: {
					type: "array",
					items: [
						{
							type: "object",
							properties: {
								valid: { type: "boolean" },
							},
							additionalProperties: false,
						},
					],
				},
			},
		});

		beforeEach(() => {
			config = new Config(
				createBasicConfigOptions({
					plugins: {
						test: {
							languages: {
								lang: createMockLanguage(),
							},
						},
						"@": {
							rules: {
								"error-rule": {},
								"warn-rule": {},
								"off-rule": {},
								"test-rule": mockRule,
								"test-broken-rule": {
									meta: { schema: 123 }, // Invalid schema
								},
								"test-no-schema": {
									meta: { schema: false }, // No schema
								},
							},
						},
					},
					rules: {
						"error-rule": "error",
						"warn-rule": "warn",
						"off-rule": "off",
					},
				}),
			);
		});

		it("should throw when config is not provided", () => {
			assert.throws(() => {
				config.validateRulesConfig();
			}, "Config is required for validation.");
		});

		it("should not validate disabled rules", () => {
			// This should not throw
			config.validateRulesConfig({
				"error-rule": ["off"],
			});
		});

		it("should throw when rule is not found", () => {
			assert.throws(() => {
				config.validateRulesConfig({
					"test/missing-rule": ["error"],
				});
			}, /Could not find "missing-rule" in plugin "test"/u);
		});

		it("should throw when rule options don't match schema", () => {
			assert.throws(() => {
				config.validateRulesConfig({
					"test-rule": ["error", { invalid: true }],
				});
			}, /Unexpected property "invalid"/u);
		});

		it("should format circular rule options when rule options don't match schema", () => {
			const circularOption = { invalid: true };
			circularOption.self = circularOption;

			assert.throws(() => {
				config.validateRulesConfig({
					"test-rule": ["error", circularOption],
				});
			}, /Value \{"invalid":true,"self":"\[Circular\]"\} should NOT have additional properties\.\n\t\tUnexpected property "invalid"\. Expected properties: "valid"\./u);

			const circularArray = [];
			circularArray.push(circularArray);

			assert.throws(() => {
				config.validateRulesConfig({
					"test-rule": ["error", circularArray],
				});
			}, /Value \["\[Circular\]"\] should be object\./u);
		});

		it("should preserve shared non-circular references when rule options don't match schema", () => {
			const shared = { nested: true };

			assert.throws(() => {
				config.validateRulesConfig({
					"test-rule": ["error", { first: shared, second: shared }],
				});
			}, /Value \{"first":\{"nested":true\},"second":\{"nested":true\}\} should NOT have additional properties\./u);
		});

		it("should throw when rule schema is invalid", () => {
			assert.throws(() => {
				config.validateRulesConfig({
					"test-broken-rule": ["error"],
				});
			}, /Rule's `meta.schema` must be an array or object/u);
		});

		it("should validate rule options successfully", () => {
			config.validateRulesConfig({
				"test-rule": ["error", { valid: true }],
			});
		});

		it("should skip validation when `meta.schema` is false", () => {
			// This should not throw, even with invalid options
			config.validateRulesConfig({
				"test-no-schema": [
					"error",
					"this",
					"would",
					"normally",
					"fail",
				],
			});
		});

		it("should skip __proto__ in rules", () => {
			const rules = { "test-rule": ["error"] };

			/* eslint-disable-next-line no-proto -- Testing __proto__ behavior */
			rules.__proto__ = ["error"];

			config.validateRulesConfig(rules);
		});

		describe("meta.languages validation", () => {
			it("should not throw when rule has no meta.languages (backward compatible)", () => {
				// This should not throw
				config.validateRulesConfig({
					"test-rule": ["error"],
				});
			});

			it("should not throw when rule has meta.languages: ['*']", () => {
				const ruleWithWildcard = {
					meta: { schema: [], languages: ["*"] },
					create() {
						return {};
					},
				};

				const cfg = new Config(
					createBasicConfigOptions({
						plugins: {
							test: {
								languages: {
									lang: createMockLanguage(),
								},
								rules: { "wildcard-rule": ruleWithWildcard },
							},
						},
					}),
				);

				// Should not throw
				cfg.validateRulesConfig({
					"test/wildcard-rule": ["error"],
				});
			});

			it("should not throw when rule has matching language", () => {
				const ruleForTestLang = {
					meta: { schema: [], languages: ["test/lang"] },
					create() {
						return {};
					},
				};

				const cfg = new Config(
					createBasicConfigOptions({
						plugins: {
							test: {
								languages: {
									lang: createMockLanguage(),
								},
								rules: { "test-lang-rule": ruleForTestLang },
							},
						},
					}),
				);

				// Should not throw
				cfg.validateRulesConfig({
					"test/test-lang-rule": ["error"],
				});
			});

			it("should throw when rule languages do not match the config language", () => {
				const ruleForOtherLang = {
					meta: { schema: [], languages: ["other/lang"] },
					create() {
						return {};
					},
				};

				const cfg = new Config(
					createBasicConfigOptions({
						plugins: {
							test: {
								languages: {
									lang: createMockLanguage(),
								},
								rules: {
									"other-lang-rule": ruleForOtherLang,
								},
							},
						},
					}),
				);

				assert.throws(() => {
					cfg.validateRulesConfig({
						"test/other-lang-rule": ["error"],
					});
				}, /do not support the language "test\/lang"/u);
			});

			it("should throw and list all unsupported rules", () => {
				const ruleForOtherLang = {
					meta: { schema: [], languages: ["other/lang"] },
					create() {
						return {};
					},
				};

				const cfg = new Config(
					createBasicConfigOptions({
						plugins: {
							test: {
								languages: {
									lang: createMockLanguage(),
								},
								rules: {
									"rule-a": ruleForOtherLang,
									"rule-b": ruleForOtherLang,
								},
							},
						},
					}),
				);

				assert.throws(() => {
					cfg.validateRulesConfig({
						"test/rule-a": ["error"],
						"test/rule-b": ["error"],
					});
				}, /"test\/rule-a"[\s\S]*"test\/rule-b"/u);
			});

			it("should not throw for disabled rules even if language doesn't match", () => {
				const ruleForOtherLang = {
					meta: { schema: [], languages: ["other/lang"] },
					create() {
						return {};
					},
				};

				const cfg = new Config(
					createBasicConfigOptions({
						plugins: {
							test: {
								languages: {
									lang: createMockLanguage(),
								},
								rules: {
									"other-lang-rule": ruleForOtherLang,
								},
							},
						},
					}),
				);

				// Should not throw because rule is disabled (severity 0)
				cfg.validateRulesConfig({
					"test/other-lang-rule": [0],
				});
			});

			it("should match via plugin/*  wildcard", () => {
				const ruleWithPluginWildcard = {
					meta: { schema: [], languages: ["test/*"] },
					create() {
						return {};
					},
				};

				const cfg = new Config(
					createBasicConfigOptions({
						plugins: {
							test: {
								languages: {
									lang: createMockLanguage(),
								},
								rules: {
									"wildcard-rule": ruleWithPluginWildcard,
								},
							},
						},
					}),
				);

				// Should not throw - "test/*" matches "test/lang"
				cfg.validateRulesConfig({
					"test/wildcard-rule": ["error"],
				});
			});

			it("should match via meta.namespace on plugins", () => {
				const ruleWithNamespaceMatch = {
					meta: { schema: [], languages: ["myns/lang"] },
					create() {
						return {};
					},
				};

				const ruleWithDirectMatch = {
					meta: { schema: [], languages: ["alt/lang"] },
					create() {
						return {};
					},
				};

				const cfg = new Config({
					language: "alt/lang",
					plugins: {
						alt: {
							meta: { namespace: "myns" },
							languages: {
								lang: createMockLanguage(),
							},
							rules: {
								"ns-rule": ruleWithNamespaceMatch,
								"direct-rule": ruleWithDirectMatch,
							},
						},
					},
				});

				/*
				 * Should not throw - "myns/lang" maps to "alt/lang" via namespace
				 * and "alt/lang" matches directly
				 */
				cfg.validateRulesConfig({
					"alt/ns-rule": ["error"],
					"alt/direct-rule": ["error"],
				});
			});

			it("should use normalized language name in error message for '@/js'", () => {
				const nonJsRule = {
					meta: { schema: [], languages: ["other/lang"] },
					create() {
						return {};
					},
				};

				const cfg = new Config({
					language: "@/js",
					plugins: {
						"@": {
							languages: {
								js: createMockLanguage(),
							},
							rules: {
								"non-js-rule": nonJsRule,
							},
						},
					},
				});

				// Should throw with "js/js" in the message, not "@/js"
				assert.throws(() => {
					cfg.validateRulesConfig({
						"non-js-rule": ["error"],
					});
				}, /do not support the language "js\/js"/u);
			});

			it("should match 'js/js' to '@/js' as a special case", () => {
				const jsRule = {
					meta: { schema: [], languages: ["js/js"] },
					create() {
						return {};
					},
				};

				const cfg = new Config({
					language: "@/js",
					plugins: {
						"@": {
							languages: {
								js: createMockLanguage(),
							},
							rules: {
								"js-rule": jsRule,
							},
						},
					},
				});

				// Should not throw - "js/js" should match "@/js"
				cfg.validateRulesConfig({
					"js-rule": ["error"],
				});
			});

			it("should match 'js/*' wildcard to '@/js'", () => {
				const jsRule = {
					meta: { schema: [], languages: ["js/*"] },
					create() {
						return {};
					},
				};

				const cfg = new Config({
					language: "@/js",
					plugins: {
						"@": {
							languages: {
								js: createMockLanguage(),
							},
							rules: {
								"js-rule": jsRule,
							},
						},
					},
				});

				// Should not throw - "js/*" matches any "@" language including "@/js"
				cfg.validateRulesConfig({
					"js-rule": ["error"],
				});
			});

			it("should match via meta.namespace with 'plugin/*' wildcard", () => {
				const ruleWithNamespaceWildcard = {
					meta: { schema: [], languages: ["myns/*"] },
					create() {
						return {};
					},
				};

				const cfg = new Config({
					language: "alt/lang",
					plugins: {
						alt: {
							meta: { namespace: "myns" },
							languages: {
								lang: createMockLanguage(),
							},
							rules: {
								"ns-wildcard-rule": ruleWithNamespaceWildcard,
							},
						},
					},
				});

				// Should not throw - "myns/*" maps to "alt/*" via namespace, matching "alt/lang"
				cfg.validateRulesConfig({
					"alt/ns-wildcard-rule": ["error"],
				});
			});

			it("should throw when meta.languages is not an array", () => {
				const ruleWithInvalidLanguages = {
					meta: { schema: [], languages: "js/js" },
					create() {
						return {};
					},
				};

				const cfg = new Config(
					createBasicConfigOptions({
						plugins: {
							test: {
								languages: {
									lang: createMockLanguage(),
								},
								rules: {
									"invalid-langs-rule":
										ruleWithInvalidLanguages,
								},
							},
						},
					}),
				);

				assert.throws(() => {
					cfg.validateRulesConfig({
						"test/invalid-langs-rule": ["error"],
					});
				}, /Key "meta": Key "languages": Expected an array/u);
			});

			it("should throw when meta.languages contains non-string entries", () => {
				const ruleWithMixedLanguages = {
					meta: { schema: [], languages: [42, null, "test/lang"] },
					create() {
						return {};
					},
				};

				const cfg = new Config(
					createBasicConfigOptions({
						plugins: {
							test: {
								languages: {
									lang: createMockLanguage(),
								},
								rules: {
									"mixed-langs-rule": ruleWithMixedLanguages,
								},
							},
						},
					}),
				);

				assert.throws(() => {
					cfg.validateRulesConfig({
						"test/mixed-langs-rule": ["error"],
					});
				}, /Key "meta": Key "languages": Expected each element to be a string/u);
			});
		});
	});
});
