/**
 * @fileoverview Tests for eslint object.
 * @author Nicholas C. Zakas
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const { assert } = require("chai"),
	sinon = require("sinon"),
	espree = require("espree"),
	esprima = require("esprima"),
	testParsers = require("../../fixtures/parsers/linter-test-parsers");

const { Linter } = require("../../../lib/linter");
const { FlatConfigArray } = require("../../../lib/config/flat-config-array");
const { SourceCode } = require("../../../lib/languages/js/source-code");
const jslang = require("../../../lib/languages/js");
const Traverser = require("../../../lib/shared/traverser");
const { WarningService } = require("../../../lib/services/warning-service");
const { LATEST_ECMA_VERSION } = require("../../../conf/ecma-version");

// In Node.js, `jsonPluginPackage.default` is the plugin. In the browser test, `jsonPluginPackage` is the plugin.
const jsonPluginPackage = require("@eslint/json");
const jsonPlugin = jsonPluginPackage.default || jsonPluginPackage;

//------------------------------------------------------------------------------
// Constants
//------------------------------------------------------------------------------

const TEST_CODE = "var answer = 6 * 7;",
	BROKEN_TEST_CODE = "var;";

/*
 * The `stats` option measures time with `process.hrtime()`, which isn't
 * available in the browser test environment.
 */
const itWithStats = typeof process.hrtime === "function" ? it : it.skip;

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

/**
 * Get variables in the current scope
 * @param {Object} scope current scope
 * @param {string} name name of the variable to look for
 * @returns {ASTNode|null} The variable object
 * @private
 */
function getVariable(scope, name) {
	return scope.variables.find(v => v.name === name) || null;
}

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

describe("Linter with FlatConfigArray", () => {
	let linter;
	let warningService;
	const filename = "filename.js";

	/**
	 * Creates a config array with some default properties.
	 * @param {FlatConfig|FlatConfig[]} value The value to base the
	 *      config array on.
	 * @param {{basePath: string, shouldIgnore: boolean, baseConfig: FlatConfig}} [options]
	 *      The options to use for the config array instance.
	 * @returns {FlatConfigArray} The created config array.
	 */
	function createFlatConfigArray(value, options) {
		return new FlatConfigArray(value, options);
	}

	beforeEach(() => {
		warningService = sinon.stub(new WarningService());
		linter = new Linter({ configType: "flat", warningService });
	});

	describe("Static Members", () => {
		describe("version", () => {
			it("should return same version as instance property", () => {
				assert.strictEqual(Linter.version, linter.version);
			});
		});
	});

	describe("hasFlag()", () => {
		it("should return true if an active flag is present", () => {
			assert.strictEqual(
				new Linter({
					configType: "flat",
					flags: ["test_only"],
				}).hasFlag("test_only"),
				true,
			);
		});

		it("should return true for the replacement flag if an inactive flag that has been replaced is used", () => {
			assert.strictEqual(
				new Linter({
					configType: "flat",
					flags: ["test_only_replaced"],
					warningService,
				}).hasFlag("test_only"),
				true,
			);

			assert(
				warningService.emitInactiveFlagWarning.calledOnceWithExactly(
					"test_only_replaced",
					"The flag 'test_only_replaced' is inactive: This flag has been renamed 'test_only' to reflect its stabilization. Please use 'test_only' instead.",
				),
				"calls `warningService.emitInactiveFlagWarning()` once with the correct arguments",
			);
		});

		it("should return false if an inactive flag whose feature is enabled by default is used", () => {
			assert.strictEqual(
				new Linter({
					configType: "flat",
					flags: ["test_only_enabled_by_default"],
					warningService,
				}).hasFlag("test_only_enabled_by_default"),
				false,
			);

			assert(
				warningService.emitInactiveFlagWarning.calledOnceWithExactly(
					"test_only_enabled_by_default",
					"The flag 'test_only_enabled_by_default' is inactive: This feature is now enabled by default.",
				),
				"calls `warningService.emitInactiveFlagWarning()` once with the correct arguments",
			);
		});

		it("should throw an error if an inactive flag whose feature has been abandoned is used", () => {
			assert.throws(() => {
				// eslint-disable-next-line no-new -- needed for test
				new Linter({
					configType: "flat",
					flags: ["test_only_abandoned"],
				});
			}, /The flag 'test_only_abandoned' is inactive: This feature has been abandoned/u);
		});

		it("should throw an error if an unknown flag is present", () => {
			assert.throws(() => {
				// eslint-disable-next-line no-new -- needed for test
				new Linter({ configType: "flat", flags: ["x_unknown"] });
			}, /Unknown flag 'x_unknown'/u);
		});

		it("should return false if the flag is not present", () => {
			assert.strictEqual(
				new Linter({ configType: "flat" }).hasFlag("x_feature"),
				false,
			);
		});
	});

	describe("Config Options", () => {
		describe("languageOptions", () => {
			describe("ecmaVersion", () => {
				it("should error when accessing a global that isn't available in ecmaVersion 5", () => {
					const messages = linter.verify("new Map()", {
						languageOptions: {
							ecmaVersion: 5,
							sourceType: "script",
						},
						rules: {
							"no-undef": "error",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(
						messages.length,
						1,
						"There should be one linting error.",
					);
					assert.strictEqual(
						messages[0].ruleId,
						"no-undef",
						"The linting error should be no-undef.",
					);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should error when accessing a global that isn't available in ecmaVersion 3", () => {
					const messages = linter.verify("JSON.stringify({})", {
						languageOptions: {
							ecmaVersion: 3,
							sourceType: "script",
						},
						rules: {
							"no-undef": "error",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(
						messages.length,
						1,
						"There should be one linting error.",
					);
					assert.strictEqual(
						messages[0].ruleId,
						"no-undef",
						"The linting error should be no-undef.",
					);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should add globals for ES6 when ecmaVersion is 6", () => {
					const messages = linter.verify("new Map()", {
						languageOptions: {
							ecmaVersion: 6,
						},
						rules: {
							"no-undef": "error",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(
						messages.length,
						0,
						"There should be no linting errors.",
					);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should allow destructuring when ecmaVersion is 6", () => {
					const messages = linter.verify("let {a} = b", {
						languageOptions: {
							ecmaVersion: 6,
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(
						messages.length,
						0,
						"There should be no linting errors.",
					);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("ecmaVersion should be normalized to year name for ES 6", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: context => ({
											Program() {
												assert.strictEqual(
													context.languageOptions
														.ecmaVersion,
													2015,
												);
											},
										}),
									},
								},
							},
						},
						languageOptions: {
							ecmaVersion: 6,
						},
						rules: { "test/checker": "error" },
					};

					linter.verify("foo", config, filename);
				});

				it("ecmaVersion should be 'latest' by default", () => {
					const messages = linter.verify("{ using x = foo(); }"); // ECMAScript 2026 syntax
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0); // No parsing errors
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("ecmaVersion should be normalized to latest year by default", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: context => ({
											Program() {
												assert.strictEqual(
													context.languageOptions
														.ecmaVersion,
													LATEST_ECMA_VERSION,
												);
											},
										}),
									},
								},
							},
						},
						rules: { "test/checker": "error" },
					};

					linter.verify("foo", config, filename);
				});

				it("ecmaVersion should not be normalized to year name for ES 5", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: context => ({
											Program() {
												assert.strictEqual(
													context.languageOptions
														.ecmaVersion,
													5,
												);
											},
										}),
									},
								},
							},
						},
						languageOptions: {
							ecmaVersion: 5,
						},
						rules: { "test/checker": "error" },
					};

					linter.verify("foo", config, filename);
				});

				it("ecmaVersion should be normalized to year name for 'latest'", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: context => ({
											Program() {
												assert.strictEqual(
													context.languageOptions
														.ecmaVersion,
													LATEST_ECMA_VERSION,
												);
											},
										}),
									},
								},
							},
						},
						languageOptions: {
							ecmaVersion: "latest",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify("foo", config, filename);
				});
			});

			describe("sourceType", () => {
				it("should be module by default", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: context => ({
											Program() {
												assert.strictEqual(
													context.languageOptions
														.sourceType,
													"module",
												);
											},
										}),
									},
								},
							},
						},
						rules: { "test/checker": "error" },
					};

					linter.verify("import foo from 'bar'", config, filename);
				});

				it("should default to commonjs when passed a .cjs filename", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: context => ({
											Program() {
												assert.strictEqual(
													context.languageOptions
														.sourceType,
													"commonjs",
												);
											},
										}),
									},
								},
							},
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(
						"import foo from 'bar'",
						config,
						`${filename}.cjs`,
					);
				});

				it("should error when import is used in a script", () => {
					const messages = linter.verify("import foo from 'bar';", {
						languageOptions: {
							ecmaVersion: 6,
							sourceType: "script",
						},
					});

					assert.strictEqual(
						messages.length,
						1,
						"There should be one parsing error.",
					);
					assert.strictEqual(
						messages[0].message,
						"Parsing error: 'import' and 'export' may appear only with 'sourceType: module'",
					);
				});

				it("should not error when import is used in a module", () => {
					const messages = linter.verify("import foo from 'bar';", {
						languageOptions: {
							ecmaVersion: 6,
							sourceType: "module",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(
						messages.length,
						0,
						"There should no linting errors.",
					);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should error when return is used at the top-level outside of commonjs", () => {
					const messages = linter.verify("return", {
						languageOptions: {
							ecmaVersion: 6,
							sourceType: "script",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(
						messages.length,
						1,
						"There should be one parsing error.",
					);
					assert.strictEqual(
						messages[0].message,
						"Parsing error: 'return' outside of function",
					);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should not error when top-level return is used in commonjs", () => {
					const messages = linter.verify("return", {
						languageOptions: {
							ecmaVersion: 6,
							sourceType: "commonjs",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(
						messages.length,
						0,
						"There should no linting errors.",
					);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should error when accessing a Node.js global outside of commonjs", () => {
					const messages = linter.verify("require()", {
						languageOptions: {
							ecmaVersion: 6,
						},
						rules: {
							"no-undef": "error",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(
						messages.length,
						1,
						"There should be one linting error.",
					);
					assert.strictEqual(
						messages[0].ruleId,
						"no-undef",
						"The linting error should be no-undef.",
					);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should add globals for Node.js when sourceType is commonjs", () => {
					const messages = linter.verify("require()", {
						languageOptions: {
							ecmaVersion: 6,
							sourceType: "commonjs",
						},
						rules: {
							"no-undef": "error",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(
						messages.length,
						0,
						"There should be no linting errors.",
					);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should allow 'await' as a property name in modules", () => {
					const result = linter.verify("obj.await", {
						languageOptions: {
							ecmaVersion: 6,
							sourceType: "module",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert(result.length === 0);
					assert.strictEqual(suppressedMessages.length, 0);
				});
			});

			describe("parser", () => {
				it("should be able to define a custom parser", () => {
					const parser = {
						parseForESLint: function parse(code, options) {
							return {
								ast: esprima.parse(code, options),
								services: {
									test: {
										getMessage() {
											return "Hi!";
										},
									},
								},
							};
						},
					};

					const config = {
						languageOptions: {
							parser,
						},
					};

					const messages = linter.verify("0", config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should pass parser as context.languageOptions.parser to all rules when provided on config", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									"test-rule": {
										create: sinon
											.mock()
											.withArgs(
												sinon.match({
													languageOptions: {
														parser: esprima,
													},
												}),
											)
											.returns({}),
									},
								},
							},
						},
						languageOptions: {
							parser: esprima,
						},
						rules: {
							"test/test-rule": 2,
						},
					};

					linter.verify("0", config, filename);
				});

				it("should use parseForESLint() in custom parser when custom parser is specified", () => {
					const config = {
						languageOptions: {
							parser: testParsers.enhancedParser,
						},
					};

					const messages = linter.verify("0", config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should expose parser services when using parseForESLint() and services are specified", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									"test-service-rule": {
										create: context => ({
											Literal(node) {
												context.report({
													node,
													message:
														context.sourceCode.parserServices.test.getMessage(),
												});
											},
										}),
									},
								},
							},
						},
						languageOptions: {
							parser: testParsers.enhancedParser,
						},
						rules: {
							"test/test-service-rule": 2,
						},
					};

					const messages = linter.verify("0", config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].message, "Hi!");

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should use the same parserServices if source code object is reused", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									"test-service-rule": {
										create: context => ({
											Literal(node) {
												context.report({
													node,
													message:
														context.sourceCode.parserServices.test.getMessage(),
												});
											},
										}),
									},
								},
							},
						},
						languageOptions: {
							parser: testParsers.enhancedParser,
						},
						rules: {
							"test/test-service-rule": 2,
						},
					};

					const messages = linter.verify("0", config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].message, "Hi!");
					assert.strictEqual(suppressedMessages.length, 0);

					const messages2 = linter.verify(
						linter.getSourceCode(),
						config,
						filename,
					);
					const suppressedMessages2 = linter.getSuppressedMessages();

					assert.strictEqual(messages2.length, 1);
					assert.strictEqual(messages2[0].message, "Hi!");
					assert.strictEqual(suppressedMessages2.length, 0);
				});

				it("should pass parser as context.languageOptions.parser to all rules when default parser is used", () => {
					// references to Espree get messed up in a browser context, so wrap it
					const fakeParser = {
						parse: espree.parse,
					};

					const spy = sinon.spy(context => {
						assert.strictEqual(
							context.languageOptions.parser,
							fakeParser,
						);
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									"test-rule": { create: spy },
								},
							},
						},
						languageOptions: {
							parser: fakeParser,
						},
						rules: {
							"test/test-rule": 2,
						},
					};

					linter.verify("0", config, filename);
					assert.isTrue(spy.calledOnce);
				});

				describe("Custom Parsers", () => {
					const errorPrefix = "Parsing error: ";

					it("should have file path passed to it", () => {
						const code = "/* this is code */";
						const parseSpy = { parse: sinon.spy(espree.parse) };
						const config = {
							languageOptions: {
								parser: parseSpy,
							},
						};

						linter.verify(code, config, filename);

						sinon.assert.calledWithMatch(parseSpy.parse, "", {
							filePath: filename,
						});
					});

					it("should not report an error when JSX code contains a spread operator and JSX is enabled", () => {
						const code =
							"var myDivElement = <div {...this.props} />;";
						const config = {
							languageOptions: {
								parser: esprima,
								parserOptions: {
									jsx: true,
								},
							},
						};

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should not throw or report errors when the custom parser returns unrecognized operators (https://github.com/eslint/eslint/issues/10475)", () => {
						const code = "null %% 'foo'";
						const config = {
							languageOptions: {
								parser: testParsers.unknownLogicalOperator,
							},
						};

						// This shouldn't throw
						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should not throw or report errors when the custom parser returns nested unrecognized operators (https://github.com/eslint/eslint/issues/10560)", () => {
						const code = "foo && bar %% baz";
						const config = {
							languageOptions: {
								parser: testParsers.unknownLogicalOperatorNested,
							},
						};

						// This shouldn't throw
						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should not throw or return errors when the custom parser returns unknown AST nodes", () => {
						const code = "foo && bar %% baz";
						const nodes = [];
						const config = {
							plugins: {
								test: {
									rules: {
										"collect-node-types": {
											create: () => ({
												"*"(node) {
													nodes.push(node.type);
												},
											}),
										},
									},
								},
							},
							languageOptions: {
								parser: testParsers.nonJSParser,
							},
							rules: {
								"test/collect-node-types": "error",
							},
						};

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.isTrue(nodes.length > 0);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should strip leading line: prefix from parser error", () => {
						const messages = linter.verify(
							";",
							{
								languageOptions: {
									parser: testParsers.lineError,
								},
							},
							filename,
						);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(messages[0].severity, 2);
						assert.strictEqual(
							messages[0].message,
							errorPrefix + testParsers.lineError.expectedError,
						);

						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should not modify a parser error message without a leading line: prefix", () => {
						const messages = linter.verify(
							";",
							{
								languageOptions: {
									parser: testParsers.noLineError,
								},
							},
							filename,
						);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(messages[0].severity, 2);
						assert.strictEqual(
							messages[0].message,
							errorPrefix + testParsers.noLineError.expectedError,
						);

						assert.strictEqual(suppressedMessages.length, 0);
					});

					describe("if a parser provides 'visitorKeys'", () => {
						let types = [];
						let sourceCode;
						let scopeManager;
						let firstChildNodes = [];

						beforeEach(() => {
							types = [];
							firstChildNodes = [];
							const config = {
								plugins: {
									test: {
										rules: {
											"collect-node-types": {
												create: () => ({
													"*"(node) {
														types.push(node.type);
													},
												}),
											},
											"save-scope-manager": {
												create(context) {
													scopeManager =
														context.sourceCode
															.scopeManager;

													return {};
												},
											},
											"esquery-option": {
												create: () => ({
													":first-child"(node) {
														firstChildNodes.push(
															node,
														);
													},
												}),
											},
										},
									},
								},
								languageOptions: {
									parser: testParsers.enhancedParser2,
								},
								rules: {
									"test/collect-node-types": "error",
									"test/save-scope-manager": "error",
									"test/esquery-option": "error",
								},
							};

							linter.verify("@foo class A {}", config);

							sourceCode = linter.getSourceCode();
						});

						it("Traverser should use the visitorKeys (so 'types' includes 'Decorator')", () => {
							assert.deepStrictEqual(types, [
								"Program",
								"ClassDeclaration",
								"Decorator",
								"Identifier",
								"Identifier",
								"ClassBody",
							]);
						});

						it("eslint-scope should use the visitorKeys (so 'childVisitorKeys.ClassDeclaration' includes 'experimentalDecorators')", () => {
							assert.deepStrictEqual(
								// eslint-disable-next-line no-underscore-dangle -- ScopeManager API
								scopeManager.__options.childVisitorKeys
									.ClassDeclaration,
								[
									"experimentalDecorators",
									"id",
									"superClass",
									"body",
								],
							);
						});

						it("should use the same visitorKeys if the source code object is reused", () => {
							const types2 = [];
							const config = {
								plugins: {
									test: {
										rules: {
											"collect-node-types": {
												create: () => ({
													"*"(node) {
														types2.push(node.type);
													},
												}),
											},
										},
									},
								},
								rules: {
									"test/collect-node-types": "error",
								},
							};

							linter.verify(sourceCode, config);

							assert.deepStrictEqual(types2, [
								"Program",
								"ClassDeclaration",
								"Decorator",
								"Identifier",
								"Identifier",
								"ClassBody",
							]);
						});

						it("esquery should use the visitorKeys (so 'visitorKeys.ClassDeclaration' includes 'experimentalDecorators')", () => {
							assert.deepStrictEqual(firstChildNodes, [
								sourceCode.ast.body[0],
								sourceCode.ast.body[0]
									.experimentalDecorators[0],
							]);
						});
					});

					describe("if a parser provides 'scope'", () => {
						let scope = null;
						let sourceCode = null;

						beforeEach(() => {
							const config = {
								plugins: {
									test: {
										rules: {
											"save-scope1": {
												create: context => ({
													Program(node) {
														scope =
															context.sourceCode.getScope(
																node,
															);
													},
												}),
											},
										},
									},
								},
								languageOptions: {
									parser: testParsers.enhancedParser3,
								},
								rules: {
									"test/save-scope1": "error",
								},
							};

							linter.verify("@foo class A {}", config);

							sourceCode = linter.getSourceCode();
						});

						it("should use the scope (so the global scope has the reference of '@foo')", () => {
							assert.strictEqual(scope.references.length, 1);
							assert.deepStrictEqual(
								scope.references[0].identifier.name,
								"foo",
							);
						});

						it("should use the same scope if the source code object is reused", () => {
							let scope2 = null;
							const config = {
								plugins: {
									test: {
										rules: {
											"save-scope2": {
												create: context => ({
													Program(node) {
														scope2 =
															context.sourceCode.getScope(
																node,
															);
													},
												}),
											},
										},
									},
								},
								rules: {
									"test/save-scope2": "error",
								},
							};

							linter.verify(sourceCode, config, "test.js");

							assert(scope2 !== null);
							assert(scope2 === scope);
						});
					});

					it("should pass default languageOptions to the parser", () => {
						const spy = sinon.spy((code, options) =>
							espree.parse(code, options),
						);

						linter.verify(
							";",
							{
								languageOptions: {
									parser: {
										parse: spy,
									},
								},
							},
							"filename.js",
						);

						assert(
							spy.calledWithMatch(";", {
								ecmaVersion: LATEST_ECMA_VERSION,
								sourceType: "module",
							}),
						);
					});
				});
			});

			describe("parseOptions", () => {
				it("should pass ecmaFeatures to all rules when provided on config", () => {
					const parserOptions = {
						ecmaFeatures: {
							jsx: true,
						},
					};

					const config = {
						plugins: {
							test: {
								rules: {
									"test-rule": {
										create: sinon
											.mock()
											.withArgs(
												sinon.match({
													languageOptions: {
														parserOptions,
													},
												}),
											)
											.returns({}),
									},
								},
							},
						},
						languageOptions: {
							parserOptions,
						},
						rules: {
							"test/test-rule": 2,
						},
					};

					linter.verify("0", config, filename);
				});

				it("should switch globalReturn to false if sourceType is module", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									"test-rule": {
										create: sinon
											.mock()
											.withArgs(
												sinon.match({
													languageOptions: {
														parserOptions: {
															ecmaFeatures: {
																globalReturn: false,
															},
														},
													},
												}),
											)
											.returns({}),
									},
								},
							},
						},
						languageOptions: {
							sourceType: "module",
							parserOptions: {
								ecmaFeatures: {
									globalReturn: true,
								},
							},
						},
						rules: {
							"test/test-rule": 2,
						},
					};

					linter.verify("0", config, filename);
				});

				it("should not parse sloppy-mode code when impliedStrict is true", () => {
					const messages = linter.verify(
						"var private;",
						{
							languageOptions: {
								parserOptions: {
									ecmaFeatures: {
										impliedStrict: true,
									},
								},
							},
						},
						filename,
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(
						messages[0].message,
						"Parsing error: The keyword 'private' is reserved",
					);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should properly parse valid code when impliedStrict is true", () => {
					const messages = linter.verify(
						"var foo;",
						{
							languageOptions: {
								parserOptions: {
									ecmaFeatures: {
										impliedStrict: true,
									},
								},
							},
						},
						filename,
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should properly parse JSX when passed ecmaFeatures", () => {
					const messages = linter.verify(
						"var x = <div/>;",
						{
							languageOptions: {
								parserOptions: {
									ecmaFeatures: {
										jsx: true,
									},
								},
							},
						},
						filename,
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should report an error when JSX code is encountered and JSX is not enabled", () => {
					const code = 'var myDivElement = <div className="foo" />;';
					const messages = linter.verify(code, {}, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].line, 1);
					assert.strictEqual(messages[0].column, 20);
					assert.strictEqual(
						messages[0].message,
						"Parsing error: Unexpected token <",
					);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should not report an error when JSX code is encountered and JSX is enabled", () => {
					const code = 'var myDivElement = <div className="foo" />;';
					const messages = linter.verify(
						code,
						{
							languageOptions: {
								parserOptions: {
									ecmaFeatures: {
										jsx: true,
									},
								},
							},
						},
						filename,
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should not report an error when JSX code contains a spread operator and JSX is enabled", () => {
					const code = "var myDivElement = <div {...this.props} />;";
					const messages = linter.verify(
						code,
						{
							languageOptions: {
								ecmaVersion: 6,
								parserOptions: {
									ecmaFeatures: {
										jsx: true,
									},
								},
							},
						},
						"filename.js",
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should not allow the use of reserved words as variable names in ES3", () => {
					const code = "var char;";
					const messages = linter.verify(
						code,
						{
							languageOptions: {
								ecmaVersion: 3,
								sourceType: "script",
							},
						},
						filename,
					);

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].severity, 2);
					assert.isTrue(messages[0].fatal);
					assert.match(
						messages[0].message,
						/^Parsing error:.*'char'/u,
					);
				});

				it("should not allow the use of reserved words as property names in member expressions in ES3", () => {
					const code = "obj.char;";
					const messages = linter.verify(
						code,
						{
							languageOptions: {
								ecmaVersion: 3,
								sourceType: "script",
							},
						},
						filename,
					);

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].severity, 2);
					assert.isTrue(messages[0].fatal);
					assert.match(
						messages[0].message,
						/^Parsing error:.*'char'/u,
					);
				});

				it("should not allow the use of reserved words as property names in object literals in ES3", () => {
					const code = "var obj = { char: 1 };";
					const messages = linter.verify(
						code,
						{
							languageOptions: {
								ecmaVersion: 3,
								sourceType: "script",
							},
						},
						filename,
					);

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].severity, 2);
					assert.isTrue(messages[0].fatal);
					assert.match(
						messages[0].message,
						/^Parsing error:.*'char'/u,
					);
				});

				it("should allow the use of reserved words as variable and property names in ES3 when allowReserved is true", () => {
					const code = "var char; obj.char; var obj = { char: 1 };";
					const messages = linter.verify(
						code,
						{
							languageOptions: {
								ecmaVersion: 3,
								sourceType: "script",
								parserOptions: {
									allowReserved: true,
								},
							},
						},
						filename,
					);

					assert.strictEqual(messages.length, 0);
				});

				it("should not allow the use of reserved words as variable names in ES > 3", () => {
					const ecmaVersions = [
						void 0,
						...espree.supportedEcmaVersions.filter(
							ecmaVersion => ecmaVersion > 3,
						),
					];

					ecmaVersions.forEach(ecmaVersion => {
						const code = "var enum;";
						const messages = linter.verify(
							code,
							{
								languageOptions: {
									...(ecmaVersion ? { ecmaVersion } : {}),
									sourceType: "script",
								},
							},
							filename,
						);

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(messages[0].severity, 2);
						assert.isTrue(messages[0].fatal);
						assert.match(
							messages[0].message,
							/^Parsing error:.*'enum'/u,
						);
					});
				});

				it("should allow the use of reserved words as property names in ES > 3", () => {
					const ecmaVersions = [
						void 0,
						...espree.supportedEcmaVersions.filter(
							ecmaVersion => ecmaVersion > 3,
						),
					];

					ecmaVersions.forEach(ecmaVersion => {
						const code =
							"obj.enum; obj.function; var obj = { enum: 1, function: 2 };";
						const messages = linter.verify(
							code,
							{
								languageOptions: {
									...(ecmaVersion ? { ecmaVersion } : {}),
									sourceType: "script",
								},
							},
							filename,
						);

						assert.strictEqual(messages.length, 0);
					});
				});

				it("should not allow `allowReserved: true` in ES > 3", () => {
					const ecmaVersions = [
						void 0,
						...espree.supportedEcmaVersions.filter(
							ecmaVersion => ecmaVersion > 3,
						),
					];

					ecmaVersions.forEach(ecmaVersion => {
						const code = "";
						const messages = linter.verify(
							code,
							{
								languageOptions: {
									...(ecmaVersion ? { ecmaVersion } : {}),
									sourceType: "script",
									parserOptions: {
										allowReserved: true,
									},
								},
							},
							filename,
						);

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(messages[0].severity, 2);
						assert.isTrue(messages[0].fatal);
						assert.match(
							messages[0].message,
							/^Parsing error:.*allowReserved/u,
						);
					});
				});
			});
		});

		describe("settings", () => {
			const ruleId = "test-rule";

			it("should pass settings to all rules", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								[ruleId]: {
									create: context => ({
										Literal(node) {
											context.report(
												node,
												context.settings.info,
											);
										},
									}),
								},
							},
						},
					},
					settings: {
						info: "Hello",
					},
					rules: {
						[`test/${ruleId}`]: 1,
					},
				};

				const messages = linter.verify("0", config, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].message, "Hello");

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should not have any settings if they were not passed in", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								[ruleId]: {
									create: context => ({
										Literal(node) {
											if (
												Object.getOwnPropertyNames(
													context.settings,
												).length !== 0
											) {
												context.report(
													node,
													"Settings should be empty",
												);
											}
										},
									}),
								},
							},
						},
					},
					settings: {},
					rules: {
						[`test/${ruleId}`]: 1,
					},
				};

				const messages = linter.verify("0", config, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 0);
				assert.strictEqual(suppressedMessages.length, 0);
			});
		});

		describe("rules", () => {
			const code = "var answer = 6 * 7";

			it("should be configurable by only setting the integer value", () => {
				const rule = "no-var",
					config = { rules: {} };

				config.rules[rule] = 1;

				const messages = linter.verify(code, config, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].ruleId, rule);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should be configurable by only setting the string value", () => {
				const rule = "no-var",
					config = { rules: {} };

				config.rules[rule] = "warn";

				const messages = linter.verify(code, config, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].severity, 1);
				assert.strictEqual(messages[0].ruleId, rule);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should be configurable by passing in values as an array", () => {
				const rule = "no-var",
					config = { rules: {} };

				config.rules[rule] = [1];

				const messages = linter.verify(code, config, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].ruleId, rule);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should be configurable by passing in string value as an array", () => {
				const rule = "no-var",
					config = { rules: {} };

				config.rules[rule] = ["warn"];

				const messages = linter.verify(code, config, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].severity, 1);
				assert.strictEqual(messages[0].ruleId, rule);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should not be configurable by setting other value", () => {
				const rule = "no-var",
					config = { rules: {} };

				config.rules[rule] = "1";

				assert.throws(() => {
					linter.verify(code, config, filename);
				}, /Key "rules": Key "no-var": Expected severity/u);
			});

			it("should process empty config", () => {
				const config = {};
				const messages = linter.verify(code, config, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 0);
				assert.strictEqual(suppressedMessages.length, 0);
			});
		});
	});

	describe("verify()", () => {
		it("should report warnings in order by line and column when called", () => {
			const code = "var foo\n    alert('t\\est')";
			const config = {
				rules: {
					"no-var": 1,
					"no-alert": 1,
					"no-useless-escape": 1,
				},
			};

			const messages = linter.verify(code, config, filename);
			const suppressedMessages = linter.getSuppressedMessages();

			assert.strictEqual(messages.length, 3);
			assert.strictEqual(messages[0].line, 1);
			assert.strictEqual(messages[0].column, 1);
			assert.strictEqual(messages[1].line, 2);
			assert.strictEqual(messages[1].column, 5);
			assert.strictEqual(messages[2].line, 2);
			assert.strictEqual(messages[2].column, 13);

			assert.strictEqual(suppressedMessages.length, 0);
		});

		it("should report ignored file when filename isn't matched in the config array", () => {
			const code = "var foo\n    alert('t\\est')";
			const config = {
				rules: {
					"no-var": 1,
					"no-alert": 1,
					"no-useless-escape": 1,
				},
			};

			const messages = linter.verify(code, config, "filename.ts");

			assert.strictEqual(messages.length, 1);
			assert.deepStrictEqual(messages[0], {
				ruleId: null,
				severity: 1,
				message: "No matching configuration found for filename.ts.",
				line: 0,
				column: 0,
			});
		});

		// https://github.com/eslint/eslint/issues/17669
		it("should use `cwd` constructor option as config `basePath` when config is not an instance of FlatConfigArray with Posix paths", () => {
			const rule = {
				create(context) {
					return {
						Program(node) {
							context.report({ node, message: "Bad program." });
						},
					};
				},
			};

			const code = "foo";
			const config = [
				{
					plugins: {
						test: {
							rules: {
								"test-rule-1": rule,
								"test-rule-2": rule,
								"test-rule-3": rule,
							},
						},
					},
				},
				{
					rules: {
						"test/test-rule-1": 2,
					},
				},
				{
					files: ["**/*.ts"],
					rules: {
						"test/test-rule-2": 2,
					},
				},
				{
					files: ["bar/file.ts"],
					rules: {
						"test/test-rule-3": 2,
					},
				},
			];

			const linterWithOptions = new Linter({
				configType: "flat",
				cwd: "/foo",
			});

			let messages;

			messages = linterWithOptions.verify(code, config, "/file.js");
			assert.strictEqual(messages.length, 1);
			assert.deepStrictEqual(messages[0], {
				ruleId: null,
				severity: 1,
				message: "No matching configuration found for /file.js.",
				line: 0,
				column: 0,
			});

			messages = linterWithOptions.verify(code, config, "/file.ts");
			assert.strictEqual(messages.length, 1);
			assert.deepStrictEqual(messages[0], {
				ruleId: null,
				severity: 1,
				message: "No matching configuration found for /file.ts.",
				line: 0,
				column: 0,
			});

			messages = linterWithOptions.verify(
				code,
				config,
				"/bar/foo/file.js",
			);
			assert.strictEqual(messages.length, 1);
			assert.deepStrictEqual(messages[0], {
				ruleId: null,
				severity: 1,
				message:
					"No matching configuration found for /bar/foo/file.js.",
				line: 0,
				column: 0,
			});

			messages = linterWithOptions.verify(
				code,
				config,
				"/bar/foo/file.ts",
			);
			assert.strictEqual(messages.length, 1);
			assert.deepStrictEqual(messages[0], {
				ruleId: null,
				severity: 1,
				message:
					"No matching configuration found for /bar/foo/file.ts.",
				line: 0,
				column: 0,
			});

			messages = linterWithOptions.verify(code, config, "/foo/file.js");
			assert.strictEqual(messages.length, 1);
			assert.strictEqual(messages[0].ruleId, "test/test-rule-1");

			messages = linterWithOptions.verify(code, config, "/foo/file.ts");
			assert.strictEqual(messages.length, 2);
			assert.strictEqual(messages[0].ruleId, "test/test-rule-1");
			assert.strictEqual(messages[1].ruleId, "test/test-rule-2");

			messages = linterWithOptions.verify(
				code,
				config,
				"/foo/bar/file.ts",
			);
			assert.strictEqual(messages.length, 3);
			assert.strictEqual(messages[0].ruleId, "test/test-rule-1");
			assert.strictEqual(messages[1].ruleId, "test/test-rule-2");
			assert.strictEqual(messages[2].ruleId, "test/test-rule-3");
		});

		// https://github.com/eslint/eslint/issues/18575
		it("should use `cwd` constructor option as config `basePath` when config is not an instance of FlatConfigArray with Windows paths", () => {
			const rule = {
				create(context) {
					return {
						Program(node) {
							context.report({ node, message: "Bad program." });
						},
					};
				},
			};

			const code = "foo";
			const config = [
				{
					plugins: {
						test: {
							rules: {
								"test-rule-1": rule,
								"test-rule-2": rule,
								"test-rule-3": rule,
							},
						},
					},
				},
				{
					rules: {
						"test/test-rule-1": 2,
					},
				},
				{
					files: ["**/*.ts"],
					rules: {
						"test/test-rule-2": 2,
					},
				},
				{
					files: ["bar/file.ts"],
					rules: {
						"test/test-rule-3": 2,
					},
				},
			];

			const linterWithOptions = new Linter({
				configType: "flat",
				cwd: "C:\\foo",
			});

			let messages;

			messages = linterWithOptions.verify(code, config, "C:\\file.js");
			assert.strictEqual(messages.length, 1);
			assert.deepStrictEqual(messages[0], {
				ruleId: null,
				severity: 1,
				message: "No matching configuration found for C:\\file.js.",
				line: 0,
				column: 0,
			});

			messages = linterWithOptions.verify(code, config, "C:\\file.ts");
			assert.strictEqual(messages.length, 1);
			assert.deepStrictEqual(messages[0], {
				ruleId: null,
				severity: 1,
				message: "No matching configuration found for C:\\file.ts.",
				line: 0,
				column: 0,
			});

			messages = linterWithOptions.verify(
				code,
				config,
				"D:\\foo\\file.js",
			);
			assert.strictEqual(messages.length, 1);
			assert.deepStrictEqual(messages[0], {
				ruleId: null,
				severity: 1,
				message:
					"No matching configuration found for D:\\foo\\file.js.",
				line: 0,
				column: 0,
			});

			messages = linterWithOptions.verify(
				code,
				config,
				"D:\\foo\\file.ts",
			);
			assert.strictEqual(messages.length, 1);
			assert.deepStrictEqual(messages[0], {
				ruleId: null,
				severity: 1,
				message:
					"No matching configuration found for D:\\foo\\file.ts.",
				line: 0,
				column: 0,
			});

			messages = linterWithOptions.verify(
				code,
				config,
				"C:\\foo\\file.js",
			);
			assert.strictEqual(messages.length, 1);
			assert.strictEqual(messages[0].ruleId, "test/test-rule-1");

			messages = linterWithOptions.verify(
				code,
				config,
				"C:\\foo\\file.ts",
			);
			assert.strictEqual(messages.length, 2);
			assert.strictEqual(messages[0].ruleId, "test/test-rule-1");
			assert.strictEqual(messages[1].ruleId, "test/test-rule-2");

			messages = linterWithOptions.verify(
				code,
				config,
				"C:\\foo\\bar\\file.ts",
			);
			assert.strictEqual(messages.length, 3);
			assert.strictEqual(messages[0].ruleId, "test/test-rule-1");
			assert.strictEqual(messages[1].ruleId, "test/test-rule-2");
			assert.strictEqual(messages[2].ruleId, "test/test-rule-3");
		});

		it("should ignore external files with Posix paths", () => {
			const configs = createFlatConfigArray(
				{ files: ["**/*.js"] },
				{ basePath: "/foo" },
			);

			configs.normalizeSync();
			const messages1 = linter.verify("foo", configs, "/foo/bar.js");
			const messages2 = linter.verify("foo", configs, "/bar.js");

			assert.strictEqual(messages1.length, 0);
			assert.strictEqual(messages2.length, 1);
			assert.strictEqual(
				messages2[0].message,
				"No matching configuration found for /bar.js.",
			);
		});

		it("should ignore external files with Windows paths", () => {
			const configs = createFlatConfigArray(
				{ files: ["**/*.js"] },
				{ basePath: "C:\\foo" },
			);

			configs.normalizeSync();
			const messages1 = linter.verify("foo", configs, "C:\\foo\\bar.js");
			const messages2 = linter.verify("foo", configs, "D:\\foo\\bar.js");

			assert.strictEqual(messages1.length, 0);
			assert.strictEqual(messages2.length, 1);
			assert.strictEqual(
				messages2[0].message,
				"No matching configuration found for D:\\foo\\bar.js.",
			);
		});

		describe("Plugins", () => {
			it("should not load rule definition when rule isn't used", () => {
				const spy = sinon.spy();

				const config = {
					plugins: {
						test: {
							rules: {
								checker: { create: spy },
							},
						},
					},
				};

				linter.verify("code", config, filename);
				assert.isTrue(
					spy.notCalled,
					"Rule should not have been called",
				);
			});
		});

		describe("Rule Internals", () => {
			const code = TEST_CODE;

			it("should throw an error when an error occurs inside of a rule visitor", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								checker: {
									create: () => ({
										Program() {
											throw new Error(
												"Intentional error.",
											);
										},
									}),
								},
							},
						},
					},
					rules: { "test/checker": "error" },
				};

				assert.throws(() => {
					linter.verify(code, config, filename);
				}, `Intentional error.\nOccurred while linting ${filename}:1\nRule: "test/checker"`);
			});

			it("should attribute an error to the correct rule when two rules share the same listener function object", () => {
				/**
				 * A single listener function object shared by two rules.
				 * @returns {void}
				 * @throws {Error} Always.
				 */
				function sharedListener() {
					throw new Error("Intentional error.");
				}

				const plugin = {
					rules: {
						"rule-a": {
							create: () => ({ Program: sharedListener }),
						},
						"rule-b": {
							create: () => ({ Program: sharedListener }),
						},
					},
				};
				const config = {
					plugins: { test: plugin },
					rules: {
						"test/rule-a": "error",
						"test/rule-b": "error",
					},
				};

				assert.throws(() => {
					linter.verify(code, config, filename);
				}, `Intentional error.\nOccurred while linting ${filename}:1\nRule: "test/rule-a"`);
			});

			it("should attribute an error to the correct rule when the listener is a frozen function", () => {
				const frozenListener = Object.freeze(() => {
					throw new Error("Intentional error.");
				});
				const config = {
					plugins: {
						test: {
							rules: {
								checker: {
									create: () => ({
										Program: frozenListener,
									}),
								},
							},
						},
					},
					rules: { "test/checker": "error" },
				};

				assert.throws(() => {
					linter.verify(code, config, filename);
				}, `Intentional error.\nOccurred while linting ${filename}:1\nRule: "test/checker"`);
			});

			it("should attribute an error to the correct rule when the listener is not a function", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								checker: {
									create: () => ({ Program: null }),
								},
							},
						},
					},
					rules: { "test/checker": "error" },
				};

				assert.throws(() => {
					linter.verify(code, config, filename);
				}, /Rule: "test\/checker"$/u);
			});

			it("should overwrite an existing `ruleId` on a thrown error with the rule that threw it", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								checker: {
									create: () => ({
										Program() {
											const error = new Error(
												"Intentional error.",
											);

											error.ruleId = "some/other-rule";
											throw error;
										},
									}),
								},
							},
						},
					},
					rules: { "test/checker": "error" },
				};

				assert.throws(() => {
					linter.verify(code, config, filename);
				}, `Intentional error.\nOccurred while linting ${filename}:1\nRule: "test/checker"`);
			});

			it("should not call rule visitor with a `this` value", () => {
				const spy = sinon.spy();
				const config = {
					plugins: {
						test: {
							rules: {
								checker: {
									create: () => ({
										Program: spy,
									}),
								},
							},
						},
					},
					rules: { "test/checker": "error" },
				};

				linter.verify("foo", config);
				assert(spy.calledOnce);
				assert.strictEqual(spy.firstCall.thisValue, void 0);
			});

			it("should not call unrecognized rule visitor when present in a rule", () => {
				const spy = sinon.spy();
				const config = {
					plugins: {
						test: {
							rules: {
								checker: {
									create: () => ({
										newListener: spy,
									}),
								},
							},
						},
					},
					rules: {
						"test/checker": "error",
						"no-undef": "error",
					},
				};

				linter.verify("foo", config);
				assert(spy.notCalled);
			});

			it("should have all the `parent` properties on nodes when the rule visitors are created", () => {
				const spy = sinon.spy(context => {
					const ast = context.sourceCode.ast;

					assert.strictEqual(ast.body[0].parent, ast);
					assert.strictEqual(
						ast.body[0].expression.parent,
						ast.body[0],
					);
					assert.strictEqual(
						ast.body[0].expression.left.parent,
						ast.body[0].expression,
					);
					assert.strictEqual(
						ast.body[0].expression.right.parent,
						ast.body[0].expression,
					);

					return {};
				});

				const config = {
					plugins: {
						test: {
							rules: {
								checker: { create: spy },
							},
						},
					},
					rules: { "test/checker": "error" },
				};

				linter.verify("foo + bar", config);
				assert(spy.calledOnce);
			});

			it("events for each node type should fire", () => {
				// spies for various AST node types
				const spyLiteral = sinon.spy(),
					spyVariableDeclarator = sinon.spy(),
					spyVariableDeclaration = sinon.spy(),
					spyIdentifier = sinon.spy(),
					spyBinaryExpression = sinon.spy();

				const config = {
					plugins: {
						test: {
							rules: {
								checker: {
									create() {
										return {
											Literal: spyLiteral,
											VariableDeclarator:
												spyVariableDeclarator,
											VariableDeclaration:
												spyVariableDeclaration,
											Identifier: spyIdentifier,
											BinaryExpression:
												spyBinaryExpression,
										};
									},
								},
							},
						},
					},
					rules: { "test/checker": "error" },
				};

				const messages = linter.verify(code, config, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 0);
				sinon.assert.calledOnce(spyVariableDeclaration);
				sinon.assert.calledOnce(spyVariableDeclarator);
				sinon.assert.calledOnce(spyIdentifier);
				sinon.assert.calledTwice(spyLiteral);
				sinon.assert.calledOnce(spyBinaryExpression);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should throw an error if a rule is a function", () => {
				/**
				 * Legacy-format rule (a function instead of an object with `create` method).
				 * @param {RuleContext} context The ESLint rule context object.
				 * @returns {Object} Listeners.
				 */
				function functionStyleRule(context) {
					return {
						Program(node) {
							context.report({ node, message: "bad" });
						},
					};
				}

				const config = {
					plugins: {
						test: {
							rules: {
								"function-style-rule": functionStyleRule,
							},
						},
					},
					rules: { "test/function-style-rule": "error" },
				};

				assert.throws(
					() => linter.verify("foo", config),
					TypeError,
					"Error while loading rule 'test/function-style-rule': Rule must be an object with a `create` method",
				);
			});

			it("should throw an error if a rule is an object without 'create' method", () => {
				const rule = {
					create_(context) {
						return {
							Program(node) {
								context.report({ node, message: "bad" });
							},
						};
					},
				};

				const config = {
					plugins: {
						test: {
							rules: {
								"object-rule-without-create": rule,
							},
						},
					},
					rules: { "test/object-rule-without-create": "error" },
				};

				assert.throws(
					() => linter.verify("foo", config),
					TypeError,
					"Error while loading rule 'test/object-rule-without-create': Rule must be an object with a `create` method",
				);
			});

			it("should throw an error if a rule with invalid `meta.schema` is enabled in the configuration", () => {
				const config = [
					{
						plugins: {
							test: {
								rules: {
									"rule-with-invalid-schema": {
										meta: {
											schema: true,
										},
										create() {
											return {};
										},
									},
								},
							},
						},
					},
					{
						rules: { "test/rule-with-invalid-schema": "error" },
					},
				];

				assert.throws(
					() => linter.verify("foo", config),
					"Error while processing options validation schema of rule 'test/rule-with-invalid-schema': Rule's `meta.schema` must be an array or object",
				);
			});

			it("should throw an error if a rule with invalid `meta.schema` is enabled in a configuration comment", () => {
				const config = [
					{
						plugins: {
							test: {
								rules: {
									"rule-with-invalid-schema": {
										meta: {
											schema: true,
										},
										create() {
											return {};
										},
									},
								},
							},
						},
					},
				];

				assert.throws(
					() =>
						linter.verify(
							"/* eslint test/rule-with-invalid-schema: 2 */",
							config,
						),
					"Error while processing options validation schema of rule 'test/rule-with-invalid-schema': Rule's `meta.schema` must be an array or object",
				);
			});

			it("should throw an error if a rule reports a problem without a message", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								"invalid-report": {
									create: context => ({
										Program(node) {
											context.report({ node });
										},
									}),
								},
							},
						},
					},
					rules: { "test/invalid-report": "error" },
				};

				assert.throws(
					() => linter.verify("foo", config),
					TypeError,
					"Missing `message` property in report() call; add a message that describes the linting problem.",
				);
			});
		});

		describe("Rule Context", () => {
			describe("context.filename", () => {
				const ruleId = "filename-rule";

				it("has access to the filename", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									[ruleId]: {
										create: context => ({
											Literal(node) {
												context.report(
													node,
													context.filename,
												);
											},
										}),
									},
								},
							},
						},
						rules: {
							[`test/${ruleId}`]: 1,
						},
					};

					const messages = linter.verify("0", config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages[0].message, filename);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("defaults filename to '<input>'", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									[ruleId]: {
										create: context => ({
											Literal(node) {
												context.report(
													node,
													context.filename,
												);
											},
										}),
									},
								},
							},
						},
						rules: {
							[`test/${ruleId}`]: 1,
						},
					};

					const messages = linter.verify("0", config);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages[0].message, "<input>");
					assert.strictEqual(suppressedMessages.length, 0);
				});
			});

			describe("context.physicalFilename", () => {
				const ruleId = "filename-rule";

				it("has access to the physicalFilename", () => {
					const config = {
						plugins: {
							test: {
								rules: {
									[ruleId]: {
										create: context => ({
											Literal(node) {
												context.report(
													node,
													context.physicalFilename,
												);
											},
										}),
									},
								},
							},
						},
						rules: {
							[`test/${ruleId}`]: 1,
						},
					};

					const messages = linter.verify("0", config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages[0].message, filename);
					assert.strictEqual(suppressedMessages.length, 0);
				});
			});

			describe("context.cwd", () => {
				const code = "a;\nb;";
				const baseConfig = { rules: { "test/checker": "error" } };

				it("should get cwd correctly in the context", () => {
					const cwd = "/cwd";
					const linterWithOption = new Linter({
						cwd,
						configType: "flat",
					});
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(() => {
												assert.strictEqual(
													context.cwd,
													cwd,
												);
											});
											return { Program: spy };
										},
									},
								},
							},
						},
						...baseConfig,
					};

					linterWithOption.verify(code, config, `${cwd}/file.js`);
					assert(spy && spy.calledOnce);
				});

				it("should assign process.cwd() to it if cwd is undefined", () => {
					const linterWithOption = new Linter({ configType: "flat" });
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(() => {
												assert.strictEqual(
													context.cwd,
													process.cwd(),
												);
											});
											return { Program: spy };
										},
									},
								},
							},
						},
						...baseConfig,
					};

					linterWithOption.verify(code, config);
					assert(spy && spy.calledOnce);
				});

				it("should assign process.cwd() to it if the option is undefined", () => {
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(() => {
												assert.strictEqual(
													context.cwd,
													process.cwd(),
												);
											});
											return { Program: spy };
										},
									},
								},
							},
						},
						...baseConfig,
					};

					linter.verify(code, config);
					assert(spy && spy.calledOnce);
				});
			});
		});

		describe("Rule Severity", () => {
			it("rule should run as warning when set to 1 with a config array", () => {
				const ruleId = "no-var",
					configs = createFlatConfigArray({
						files: ["**/*.js"],
						rules: {
							[ruleId]: 1,
						},
					});

				configs.normalizeSync();
				const messages = linter.verify("var foo", configs, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(
					messages.length,
					1,
					"Message length is wrong",
				);
				assert.strictEqual(messages[0].ruleId, ruleId);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("rule should run as warning when set to 1 with a plain array", () => {
				const ruleId = "no-var",
					configs = [
						{
							files: ["**/*.js"],
							rules: {
								[ruleId]: 1,
							},
						},
					];

				const messages = linter.verify("var foo", configs, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(
					messages.length,
					1,
					"Message length is wrong",
				);
				assert.strictEqual(messages[0].ruleId, ruleId);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("rule should run as warning when set to 1 with an object", () => {
				const ruleId = "no-var",
					config = {
						files: ["**/*.js"],
						rules: {
							[ruleId]: 1,
						},
					};

				const messages = linter.verify("var foo", config, filename);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(
					messages.length,
					1,
					"Message length is wrong",
				);
				assert.strictEqual(messages[0].ruleId, ruleId);

				assert.strictEqual(suppressedMessages.length, 0);
			});
		});

		describe("Code with a hashbang comment", () => {
			const code = "#!bin/program\n\nvar foo;";

			it("should preserve line numbers", () => {
				const config = { rules: { "no-var": 1 } };
				const messages = linter.verify(code, config);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].ruleId, "no-var");
				assert.strictEqual(messages[0].line, 3);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should have a comment with the hashbang in it", () => {
				const spy = sinon.spy(context => {
					const comments = context.sourceCode.getAllComments();

					assert.strictEqual(comments.length, 1);
					assert.strictEqual(comments[0].type, "Shebang");
					return {};
				});

				const config = {
					plugins: {
						test: {
							rules: {
								checker: { create: spy },
							},
						},
					},
					rules: {
						"test/checker": "error",
					},
				};

				linter.verify(code, config);
				assert(spy.calledOnce);
			});
		});

		describe("Options", () => {
			describe("filename", () => {
				it("should allow filename to be passed on options object", () => {
					const filenameChecker = sinon.spy(context => {
						assert.strictEqual(context.filename, "foo.js");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: { create: filenameChecker },
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verify("foo;", config, { filename: "foo.js" });
					assert(filenameChecker.calledOnce);
				});

				it("should allow filename to be passed as third argument", () => {
					const filenameChecker = sinon.spy(context => {
						assert.strictEqual(context.filename, "bar.js");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: { create: filenameChecker },
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verify("foo;", config, "bar.js");
					assert(filenameChecker.calledOnce);
				});

				it("should default filename to <input> when options object doesn't have filename", () => {
					const filenameChecker = sinon.spy(context => {
						assert.strictEqual(context.filename, "<input>");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: { create: filenameChecker },
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verify("foo;", config, {});
					assert(filenameChecker.calledOnce);
				});

				it("should default filename to <input> when only two arguments are passed", () => {
					const filenameChecker = sinon.spy(context => {
						assert.strictEqual(context.filename, "<input>");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: { create: filenameChecker },
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verify("foo;", config);
					assert(filenameChecker.calledOnce);
				});
			});

			describe("physicalFilename", () => {
				it("should be same as `filename` passed on options object, if no processors are used", () => {
					const physicalFilenameChecker = sinon.spy(context => {
						assert.strictEqual(context.physicalFilename, "foo.js");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: physicalFilenameChecker,
									},
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verify("foo;", config, { filename: "foo.js" });
					assert(physicalFilenameChecker.calledOnce);
				});

				it("should default physicalFilename to <input> when options object doesn't have filename", () => {
					const physicalFilenameChecker = sinon.spy(context => {
						assert.strictEqual(context.physicalFilename, "<input>");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: physicalFilenameChecker,
									},
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verify("foo;", config, {});
					assert(physicalFilenameChecker.calledOnce);
				});

				it("should default physicalFilename to <input> when only two arguments are passed", () => {
					const physicalFilenameChecker = sinon.spy(context => {
						assert.strictEqual(context.physicalFilename, "<input>");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: physicalFilenameChecker,
									},
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verify("foo;", config);
					assert(physicalFilenameChecker.calledOnce);
				});
			});

			describe("ruleFilter", () => {
				it("should not run rules that are filtered out", () => {
					const code = ['alert("test");'].join("\n");
					const config = {
						rules: { "no-alert": 1 },
					};

					const messages = linter.verify(code, config, {
						ruleFilter: ({ ruleId }) => ruleId !== "no-alert",
					});

					assert.strictEqual(messages.length, 0);
				});

				it("should run rules that are not filtered out", () => {
					const code = ['alert("test");'].join("\n");
					const config = {
						rules: { "no-alert": 1 },
					};

					const messages = linter.verify(code, config, {
						ruleFilter: ({ ruleId }) => ruleId === "no-alert",
					});

					assert.strictEqual(messages.length, 1);
				});

				it("should run rules that are not filtered out but not run rules that are filtered out", () => {
					const code = ['alert("test");', "fakeVar.run();"].join(
						"\n",
					);
					const config = {
						rules: { "no-alert": 1, "no-undef": 1 },
					};

					const messages = linter.verify(code, config, {
						ruleFilter: ({ ruleId }) => ruleId === "no-alert",
					});

					assert.strictEqual(messages.length, 1);
				});

				it("should filter rules by severity", () => {
					const code = ['alert("t\\est")'].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-useless-escape": 2 },
					};

					const messages = linter.verify(code, config, {
						ruleFilter: ({ severity }) => severity === 2,
					});

					assert.strictEqual(messages.length, 1);
				});

				it("should ignore disable directives in filtered rules", () => {
					const code = [
						"// eslint-disable-next-line no-alert",
						'alert("t\\est")',
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-useless-escape": 2 },
					};

					const messages = linter.verify(code, config, {
						ruleFilter: ({ severity }) => severity === 2,
						reportUnusedDisableDirectives: "error",
					});

					assert.strictEqual(messages.length, 1);
				});

				it("should ignore disable directives in filtered rules even when unused", () => {
					const code = [
						"// eslint-disable-next-line no-alert",
						'notAnAlert("t\\est")',
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-useless-escape": 2 },
					};

					const messages = linter.verify(code, config, {
						ruleFilter: ({ severity }) => severity === 2,
						reportUnusedDisableDirectives: "error",
					});

					assert.strictEqual(messages.length, 1);
				});

				it("should not ignore disable directives in non-filtered rules", () => {
					const code = [
						"// eslint-disable-next-line no-useless-escape",
						'alert("t\\est")',
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-useless-escape": 2 },
					};

					const messages = linter.verify(code, config, {
						ruleFilter: ({ severity }) => severity === 2,
						reportUnusedDisableDirectives: "error",
					});

					assert.strictEqual(messages.length, 0);
				});

				it("should report disable directives in non-filtered rules when unused", () => {
					const code = [
						"// eslint-disable-next-line no-useless-escape",
						'alert("test")',
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-useless-escape": 2 },
					};

					const messages = linter.verify(code, config, {
						ruleFilter: ({ severity }) => severity === 2,
						reportUnusedDisableDirectives: "error",
					});

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(
						messages[0].message,
						"Unused eslint-disable directive (no problems were reported from 'no-useless-escape').",
					);
				});
			});
		});

		describe("Inline Directives", () => {
			describe("/*global*/ Comments", () => {
				describe("when evaluating code containing /*global */ and /*globals */ blocks", () => {
					/**
					 * Asserts the global variables in the provided code using the specified language options and data.
					 * @param {string} code The code to verify.
					 * @param {Object} languageOptions The language options to use.
					 * @param {Object} [data={}] Additional data for the assertion.
					 * @returns {void}
					 */
					function assertGlobalVariable(
						code,
						languageOptions,
						data = {},
					) {
						let spy;

						const config = {
							plugins: {
								test: {
									rules: {
										checker: {
											create(context) {
												spy = sinon.spy(node => {
													const scope =
														context.sourceCode.getScope(
															node,
														);
													const g = getVariable(
														scope,
														data.name,
													);

													assert.strictEqual(
														g.name,
														data.name,
													);
													assert.strictEqual(
														g.writeable,
														data.writeable,
													);
												});

												return { Program: spy };
											},
										},
									},
								},
							},
							rules: { "test/checker": "error" },
						};

						if (languageOptions !== void 0) {
							config.languageOptions = languageOptions;
						}

						linter.verify(code, config);
						assert(spy && spy.calledOnce);
					}

					it("variables should be available in global scope", () => {
						const code = `
                        /*global a b:true c:false d:readable e:writeable Math:off */
                        function foo() {}
                        /*globals f:true*/
                        /* global ConfigGlobal : readable */
                        `;
						let spy;

						const config = {
							plugins: {
								test: {
									rules: {
										checker: {
											create(context) {
												spy = sinon.spy(node => {
													const scope =
														context.sourceCode.getScope(
															node,
														);
													const a = getVariable(
															scope,
															"a",
														),
														b = getVariable(
															scope,
															"b",
														),
														c = getVariable(
															scope,
															"c",
														),
														d = getVariable(
															scope,
															"d",
														),
														e = getVariable(
															scope,
															"e",
														),
														f = getVariable(
															scope,
															"f",
														),
														mathGlobal =
															getVariable(
																scope,
																"Math",
															),
														arrayGlobal =
															getVariable(
																scope,
																"Array",
															),
														configGlobal =
															getVariable(
																scope,
																"ConfigGlobal",
															);

													assert.strictEqual(
														a.name,
														"a",
													);
													assert.strictEqual(
														a.writeable,
														false,
													);
													assert.strictEqual(
														b.name,
														"b",
													);
													assert.strictEqual(
														b.writeable,
														true,
													);
													assert.strictEqual(
														c.name,
														"c",
													);
													assert.strictEqual(
														c.writeable,
														false,
													);
													assert.strictEqual(
														d.name,
														"d",
													);
													assert.strictEqual(
														d.writeable,
														false,
													);
													assert.strictEqual(
														e.name,
														"e",
													);
													assert.strictEqual(
														e.writeable,
														true,
													);
													assert.strictEqual(
														f.name,
														"f",
													);
													assert.strictEqual(
														f.writeable,
														true,
													);
													assert.strictEqual(
														mathGlobal,
														null,
													);
													assert.strictEqual(
														arrayGlobal,
														null,
													);
													assert.strictEqual(
														configGlobal.name,
														"ConfigGlobal",
													);
													assert.strictEqual(
														configGlobal.writeable,
														false,
													);
												});

												return { Program: spy };
											},
										},
									},
								},
							},
							rules: { "test/checker": "error" },
							languageOptions: {
								globals: {
									Array: "off",
									ConfigGlobal: "writeable",
								},
							},
						};

						linter.verify(code, config);
						assert(spy && spy.calledOnce);
					});

					// https://github.com/eslint/eslint/issues/18363
					it("not throw when defining a global named __defineSetter__", () => {
						assertGlobalVariable(
							"/*global __defineSetter__ */",
							{},
							{ name: "__defineSetter__", writeable: false },
						);
						assertGlobalVariable(
							"/*global __defineSetter__ */",
							void 0,
							{ name: "__defineSetter__", writeable: false },
						);
						assertGlobalVariable(
							"/*global __defineSetter__ */",
							{ globals: { __defineSetter__: "off" } },
							{ name: "__defineSetter__", writeable: false },
						);
						assertGlobalVariable(
							"/*global __defineSetter__ */",
							{ globals: { __defineSetter__: "writeable" } },
							{ name: "__defineSetter__", writeable: false },
						);
						assertGlobalVariable(
							"/*global __defineSetter__:writeable */",
							{},
							{ name: "__defineSetter__", writeable: true },
						);
					});

					it("should define a global named __proto__", () => {
						assertGlobalVariable(
							"/*global __proto__ */",
							{},
							{ name: "__proto__", writeable: false },
						);
						assertGlobalVariable(
							"/*global __proto__:writeable */",
							{},
							{ name: "__proto__", writeable: true },
						);
					});
				});

				describe("when evaluating multiple files that share a config", () => {
					it("should not leak inline globals into later files", () => {
						const configs = createFlatConfigArray({
							files: ["**/*.js"],
							rules: { "no-undef": "error" },
						});

						configs.normalizeSync();

						const first = linter.verify(
							"/* global foo */ foo;",
							configs,
							"a.js",
						);
						const second = linter.verify("foo;", configs, "b.js");

						assert.strictEqual(first.length, 0);
						assert.strictEqual(second.length, 1);
						assert.strictEqual(second[0].ruleId, "no-undef");
					});

					it("should not let an inline global change a configured global in later files", () => {
						const configs = createFlatConfigArray({
							files: ["**/*.js"],
							languageOptions: { globals: { foo: "writable" } },
							rules: { "no-global-assign": "error" },
						});

						configs.normalizeSync();

						const readonlyInline =
							"/* global foo:readonly */ foo = 1;";
						const first = linter.verify(
							readonlyInline,
							configs,
							"a.js",
						);
						const second = linter.verify(
							"foo = 1;",
							configs,
							"b.js",
						);
						const third = linter.verify(
							readonlyInline,
							configs,
							"c.js",
						);

						assert.strictEqual(first.length, 1);
						assert.strictEqual(first[0].ruleId, "no-global-assign");
						assert.strictEqual(second.length, 0);
						assert.strictEqual(third.length, 1);
					});

					it("should keep configured globals that are off excluded in every file", () => {
						const configs = createFlatConfigArray({
							files: ["**/*.js"],
							languageOptions: {
								globals: { foo: "readonly", bar: "off" },
							},
							rules: { "no-undef": "error" },
						});

						configs.normalizeSync();

						for (const [code, file] of [
							["foo; bar;", "a.js"],
							["/* global baz */ foo; bar; baz;", "b.js"],
							["foo; bar;", "c.js"],
						]) {
							const messages = linter.verify(code, configs, file);

							assert.strictEqual(messages.length, 1, file);
							assert.strictEqual(
								messages[0].message,
								"'bar' is not defined.",
							);
						}
					});

					it("should give files matching different configs their own globals", () => {
						const configs = createFlatConfigArray([
							{
								files: ["**/*.cjs"],
								languageOptions: { sourceType: "commonjs" },
							},
							{
								files: ["**/*.js", "**/*.cjs"],
								rules: { "no-undef": "error" },
							},
						]);

						configs.normalizeSync();

						const code = "module.exports = {};";

						assert.strictEqual(
							linter.verify(code, configs, "a.cjs").length,
							0,
						);
						assert.strictEqual(
							linter.verify(code, configs, "b.js").length,
							1,
						);
						assert.strictEqual(
							linter.verify(code, configs, "c.cjs").length,
							0,
						);
					});
				});

				describe("when evaluating code containing a /*global */ block with sloppy whitespace", () => {
					const code = "/* global  a b  : true   c:  false*/";

					it("variables should be available in global scope", () => {
						let spy;
						const config = {
							plugins: {
								test: {
									rules: {
										checker: {
											create(context) {
												spy = sinon.spy(node => {
													const scope =
															context.sourceCode.getScope(
																node,
															),
														a = getVariable(
															scope,
															"a",
														),
														b = getVariable(
															scope,
															"b",
														),
														c = getVariable(
															scope,
															"c",
														);

													assert.strictEqual(
														a.name,
														"a",
													);
													assert.strictEqual(
														a.writeable,
														false,
													);
													assert.strictEqual(
														b.name,
														"b",
													);
													assert.strictEqual(
														b.writeable,
														true,
													);
													assert.strictEqual(
														c.name,
														"c",
													);
													assert.strictEqual(
														c.writeable,
														false,
													);
												});

												return { Program: spy };
											},
										},
									},
								},
							},
							rules: { "test/checker": "error" },
						};

						linter.verify(code, config);
						assert(spy && spy.calledOnce);
					});
				});

				describe("when evaluating code containing a line comment", () => {
					const code = "//global a \n function f() {}";

					it("should not introduce a global variable", () => {
						let spy;

						const config = {
							plugins: {
								test: {
									rules: {
										checker: {
											create(context) {
												spy = sinon.spy(node => {
													const scope =
														context.sourceCode.getScope(
															node,
														);

													assert.strictEqual(
														getVariable(scope, "a"),
														null,
													);
												});

												return { Program: spy };
											},
										},
									},
								},
							},
							rules: { "test/checker": "error" },
						};

						linter.verify(code, config);
						assert(spy && spy.calledOnce);
					});
				});

				describe("when evaluating code containing normal block comments", () => {
					const code = "/**/  /*a*/  /*b:true*/  /*foo c:false*/";

					it("should not introduce a global variable", () => {
						let spy;

						const config = {
							plugins: {
								test: {
									rules: {
										checker: {
											create(context) {
												spy = sinon.spy(node => {
													const scope =
														context.sourceCode.getScope(
															node,
														);

													assert.strictEqual(
														getVariable(scope, "a"),
														null,
													);
													assert.strictEqual(
														getVariable(scope, "b"),
														null,
													);
													assert.strictEqual(
														getVariable(
															scope,
															"foo",
														),
														null,
													);
													assert.strictEqual(
														getVariable(scope, "c"),
														null,
													);
												});

												return { Program: spy };
											},
										},
									},
								},
							},
							rules: { "test/checker": "error" },
						};

						linter.verify(code, config);
						assert(spy && spy.calledOnce);
					});
				});

				it('should attach a "/*global" comment node to declared variables', () => {
					const code = "/* global foo */\n/* global bar, baz */";
					let ok = false;
					const config = {
						plugins: {
							test: {
								rules: {
									test: {
										create: context => ({
											Program(node) {
												const scope =
													context.sourceCode.getScope(
														node,
													);
												const sourceCode =
													context.sourceCode;
												const comments =
													sourceCode.getAllComments();

												assert.strictEqual(
													2,
													comments.length,
												);

												const foo = getVariable(
													scope,
													"foo",
												);

												assert.strictEqual(
													foo.eslintExplicitGlobal,
													true,
												);
												assert.strictEqual(
													foo
														.eslintExplicitGlobalComments[0],
													comments[0],
												);

												const bar = getVariable(
													scope,
													"bar",
												);

												assert.strictEqual(
													bar.eslintExplicitGlobal,
													true,
												);
												assert.strictEqual(
													bar
														.eslintExplicitGlobalComments[0],
													comments[1],
												);

												const baz = getVariable(
													scope,
													"baz",
												);

												assert.strictEqual(
													baz.eslintExplicitGlobal,
													true,
												);
												assert.strictEqual(
													baz
														.eslintExplicitGlobalComments[0],
													comments[1],
												);

												ok = true;
											},
										}),
									},
								},
							},
						},
						rules: { "test/test": "error" },
					};

					linter.verify(code, config);
					assert(ok);
				});

				it("should report a linting error when a global is set to an invalid value", () => {
					const results = linter.verify(
						"/* global foo: AAAAA, bar: readonly */\nfoo;\nbar;",
						{ rules: { "no-undef": "error" } },
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(results, [
						{
							ruleId: null,
							severity: 2,
							message:
								"'AAAAA' is not a valid configuration for a global (use 'readonly', 'writable', or 'off')",
							line: 1,
							column: 1,
							endLine: 1,
							endColumn: 39,
							fatal: true,
						},
						{
							ruleId: "no-undef",
							messageId: "undef",
							severity: 2,
							message: "'foo' is not defined.",
							line: 2,
							column: 1,
							endLine: 2,
							endColumn: 4,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});
			});

			describe("/*exported*/ Comments", () => {
				it("we should behave nicely when no matching variable is found", () => {
					const code = "/* exported horse */";
					const config = { rules: {} };

					linter.verify(code, config, filename);
				});

				it("variable should be exported", () => {
					const code = "/* exported horse */\n\nvar horse;";
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(node => {
												const scope =
														context.sourceCode.getScope(
															node,
														),
													horse = getVariable(
														scope,
														"horse",
													);

												assert.isTrue(horse.eslintUsed);
											});

											return { Program: spy };
										},
									},
								},
							},
						},
						languageOptions: {
							sourceType: "script",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(code, config);
					assert(spy && spy.calledOnce);
				});

				it("`key: value` pair variable should not be exported", () => {
					const code = "/* exported horse: true */\n\nvar horse;";
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(node => {
												const scope =
														context.sourceCode.getScope(
															node,
														),
													horse = getVariable(
														scope,
														"horse",
													);

												assert.notOk(horse.eslintUsed);
											});

											return { Program: spy };
										},
									},
								},
							},
						},
						languageOptions: {
							sourceType: "script",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(code, config);
					assert(spy && spy.calledOnce);
				});

				it("variables with comma should be exported", () => {
					const code = "/* exported horse, dog */\n\nvar horse, dog;";
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(node => {
												const scope =
													context.sourceCode.getScope(
														node,
													);

												["horse", "dog"].forEach(
													name => {
														assert.isTrue(
															getVariable(
																scope,
																name,
															).eslintUsed,
														);
													},
												);
											});

											return { Program: spy };
										},
									},
								},
							},
						},
						languageOptions: {
							sourceType: "script",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(code, config);
					assert(spy && spy.calledOnce);
				});

				it("variables without comma should not be exported", () => {
					const code = "/* exported horse dog */\n\nvar horse, dog;";
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(node => {
												const scope =
													context.sourceCode.getScope(
														node,
													);

												["horse", "dog"].forEach(
													name => {
														assert.notOk(
															getVariable(
																scope,
																name,
															).eslintUsed,
														);
													},
												);
											});

											return { Program: spy };
										},
									},
								},
							},
						},
						languageOptions: {
							sourceType: "script",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(code, config);
					assert(spy && spy.calledOnce);
				});

				it("variables should be exported", () => {
					const code = "/* exported horse */\n\nvar horse = 'circus'";
					let spy;

					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(node => {
												const scope =
														context.sourceCode.getScope(
															node,
														),
													horse = getVariable(
														scope,
														"horse",
													);

												assert.strictEqual(
													horse.eslintUsed,
													true,
												);
											});

											return { Program: spy };
										},
									},
								},
							},
						},
						languageOptions: {
							sourceType: "script",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(code, config);
					assert(spy && spy.calledOnce);
				});

				it("undefined variables should not be exported", () => {
					const code = "/* exported horse */\n\nhorse = 'circus'";
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(node => {
												const scope =
														context.sourceCode.getScope(
															node,
														),
													horse = getVariable(
														scope,
														"horse",
													);

												assert.strictEqual(horse, null);
											});

											return { Program: spy };
										},
									},
								},
							},
						},
						languageOptions: {
							sourceType: "script",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(code, config);
					assert(spy && spy.calledOnce);
				});

				it("variables should be exported in strict mode", () => {
					const code =
						"/* exported horse */\n'use strict';\nvar horse = 'circus'";
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(node => {
												const scope =
														context.sourceCode.getScope(
															node,
														),
													horse = getVariable(
														scope,
														"horse",
													);

												assert.strictEqual(
													horse.eslintUsed,
													true,
												);
											});

											return { Program: spy };
										},
									},
								},
							},
						},
						languageOptions: {
							sourceType: "script",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(code, config);
					assert(spy && spy.calledOnce);
				});

				it("variables should not be exported in the es6 module environment", () => {
					const code = "/* exported horse */\nvar horse = 'circus'";
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(node => {
												const scope =
														context.sourceCode.getScope(
															node,
														),
													horse = getVariable(
														scope,
														"horse",
													);

												assert.strictEqual(horse, null); // there is no global scope at all
											});

											return { Program: spy };
										},
									},
								},
							},
						},
						languageOptions: {
							ecmaVersion: 6,
							sourceType: "module",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(code, config);
					assert(spy && spy.calledOnce);
				});

				it("variables should not be exported when in a commonjs file", () => {
					const code = "/* exported horse */\nvar horse = 'circus'";
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(node => {
												const scope =
														context.sourceCode.getScope(
															node,
														),
													horse = getVariable(
														scope,
														"horse",
													);

												assert.strictEqual(horse, null); // there is no global scope at all
											});

											return { Program: spy };
										},
									},
								},
							},
						},
						languageOptions: {
							sourceType: "commonjs",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(code, config);
					assert(spy && spy.calledOnce);
				});

				it("variable named __proto__ should be exported", () => {
					const code = "/* exported __proto__ */\nvar __proto__;";
					let spy;
					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create(context) {
											spy = sinon.spy(node => {
												const scope =
														context.sourceCode.getScope(
															node,
														),
													proto = getVariable(
														scope,
														"__proto__",
													);

												assert.isTrue(proto.eslintUsed);
												assert.isTrue(
													proto.eslintExported,
												);
											});

											return { Program: spy };
										},
									},
								},
							},
						},
						languageOptions: {
							sourceType: "script",
						},
						rules: { "test/checker": "error" },
					};

					linter.verify(code, config);
					assert(spy.calledOnce);
				});
			});

			describe("/*eslint*/ Comments", () => {
				describe("when evaluating code with comments to enable rules", () => {
					it("should report a violation", () => {
						const code = "/*eslint no-alert:1*/ alert('test');";
						const config = { rules: {} };

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(
							messages.length,
							1,
							"Incorrect message length",
						);
						assert.strictEqual(messages[0].ruleId, "no-alert");
						assert.strictEqual(
							messages[0].message,
							"Unexpected alert.",
						);

						assert.strictEqual(
							suppressedMessages.length,
							0,
							"Incorrect suppressed message length",
						);
					});

					it("rules should not change initial config", () => {
						const config = {
							languageOptions: {
								sourceType: "script",
							},
							rules: { strict: 2 },
						};
						const codeA =
							"/*eslint strict: 0*/ function bar() { return 2; }";
						const codeB = "function foo() { return 1; }";
						let messages = linter.verify(codeA, config, filename);
						let suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);

						messages = linter.verify(codeB, config, filename);
						suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("rules should not change initial config", () => {
						const config = {
							languageOptions: {
								sourceType: "script",
							},
							rules: {
								"no-useless-escape": [
									2,
									{ allowRegexCharacters: ["-"] },
								],
							},
						};
						const codeA =
							"/*eslint no-useless-escape: 0*/ function bar() { return '\\a'; }";
						const codeB = "function foo() { return '\\a'; }";
						let messages = linter.verify(codeA, config, filename);
						let suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);

						messages = linter.verify(codeB, config, filename);
						suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("rules should not change initial config", () => {
						const config = {
							rules: {
								"no-useless-escape": [
									2,
									{ allowRegexCharacters: ["-"] },
								],
							},
						};
						const codeA =
							"/*eslint no-useless-escape: [0, { allowRegexCharacters: ['a'] }]*/ function bar() { return '\\a'; }";
						const codeB = "function foo() { return '\\a'; }";
						let messages = linter.verify(codeA, config, filename);
						let suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);

						messages = linter.verify(codeB, config, filename);
						suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("rules should not change initial config", () => {
						const config = {
							languageOptions: {
								sourceType: "script",
							},
							rules: { "no-unused-vars": [2, { vars: "all" }] },
						};
						const codeA =
							'/*eslint no-unused-vars: [0, {"vars": "local"}]*/ var a = 44;';
						const codeB = "var b = 55;";
						let messages = linter.verify(codeA, config, filename);
						let suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);

						messages = linter.verify(codeB, config, filename);
						suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					describe("when the rule was already configured", () => {
						const plugin = {
							rules: {
								"has-default-options": {
									meta: {
										schema: [
											{
												type: "string",
											},
										],
										defaultOptions: ["option not provided"],
									},
									create(context) {
										const message = context.options[0];

										return {
											Identifier(node) {
												context.report({
													node,
													message,
												});
											},
										};
									},
								},
								"my-rule": {
									meta: {
										schema: [
											{
												type: "string",
											},
										],
									},
									create(context) {
										const message =
											context.options[0] ??
											"option not provided";

										return {
											Program(node) {
												context.report({
													node,
													message,
												});
											},
										};
									},
								},
								"requires-option": {
									meta: {
										schema: {
											type: "array",
											items: [
												{
													type: "string",
												},
											],
											minItems: 1,
										},
									},
									create(context) {
										const message = context.options[0];

										return {
											Identifier(node) {
												context.report({
													node,
													message,
												});
											},
										};
									},
								},
							},
						};

						[
							"off",
							"error",
							["off"],
							["error"],
							["off", "bar"],
							["error", "bar"],
						].forEach(ruleConfig => {
							const config = {
								plugins: {
									test: plugin,
								},
								rules: {
									"test/has-default-options": ruleConfig,
									"test/my-rule": ruleConfig,
								},
							};

							it(`severity from the /*eslint*/ comment and options from the config should apply when the comment has only severity (original config: ${JSON.stringify(ruleConfig)})`, () => {
								const code =
									"/*eslint test/my-rule: 'warn', test/has-default-options: 'warn' */ id";
								const messages = linter.verify(code, config);
								const suppressedMessages =
									linter.getSuppressedMessages();

								const expectedMessage =
									Array.isArray(ruleConfig) &&
									ruleConfig.length > 1
										? ruleConfig[1]
										: "option not provided";

								assert.strictEqual(messages.length, 2);
								assert.strictEqual(
									messages[0].ruleId,
									"test/my-rule",
								);
								assert.strictEqual(messages[0].severity, 1);
								assert.strictEqual(
									messages[0].message,
									expectedMessage,
								);
								assert.strictEqual(
									messages[1].ruleId,
									"test/has-default-options",
								);
								assert.strictEqual(messages[1].severity, 1);
								assert.strictEqual(
									messages[1].message,
									expectedMessage,
								);
								assert.strictEqual(
									suppressedMessages.length,
									0,
								);
							});

							it(`severity from the /*eslint*/ comment and options from the config should apply when the comment has array with only severity (original config: ${JSON.stringify(ruleConfig)})`, () => {
								const code =
									"/*eslint test/my-rule: ['warn'], test/has-default-options: ['warn'] */ id";
								const messages = linter.verify(code, config);
								const suppressedMessages =
									linter.getSuppressedMessages();

								const expectedMessage =
									Array.isArray(ruleConfig) &&
									ruleConfig.length > 1
										? ruleConfig[1]
										: "option not provided";

								assert.strictEqual(messages.length, 2);
								assert.strictEqual(
									messages[0].ruleId,
									"test/my-rule",
								);
								assert.strictEqual(messages[0].severity, 1);
								assert.strictEqual(
									messages[0].message,
									expectedMessage,
								);
								assert.strictEqual(
									messages[1].ruleId,
									"test/has-default-options",
								);
								assert.strictEqual(messages[1].severity, 1);
								assert.strictEqual(
									messages[1].message,
									expectedMessage,
								);
								assert.strictEqual(
									suppressedMessages.length,
									0,
								);
							});

							it(`severity and options from the /*eslint*/ comment should apply when the comment includes options (original config: ${JSON.stringify(ruleConfig)})`, () => {
								const code =
									"/*eslint test/my-rule: ['warn', 'foo'], test/has-default-options: ['warn', 'foo'] */ id";
								const messages = linter.verify(code, config);
								const suppressedMessages =
									linter.getSuppressedMessages();

								assert.strictEqual(messages.length, 2);
								assert.strictEqual(
									messages[0].ruleId,
									"test/my-rule",
								);
								assert.strictEqual(messages[0].severity, 1);
								assert.strictEqual(messages[0].message, "foo");
								assert.strictEqual(
									messages[1].ruleId,
									"test/has-default-options",
								);
								assert.strictEqual(messages[1].severity, 1);
								assert.strictEqual(messages[1].message, "foo");
								assert.strictEqual(
									suppressedMessages.length,
									0,
								);
							});
						});

						it("reports an unnecessary inline config from the /*eslint*/ comment when the comment disables a rule that is not enabled so can't be turned off", () => {
							const code = "/*eslint test/my-rule: 'off' */";
							const config = {
								linterOptions: {
									reportUnusedInlineConfigs: "error",
								},
								plugins: {
									test: plugin,
								},
							};
							const messages = linter.verify(code, config);
							const suppressedMessages =
								linter.getSuppressedMessages();

							assert.strictEqual(messages.length, 1);
							assert.strictEqual(messages[0].ruleId, null);
							assert.strictEqual(messages[0].severity, 2);
							assert.strictEqual(
								messages[0].message,
								"Unused inline config ('test/my-rule' is not enabled so can't be turned off).",
							);
							assert.strictEqual(suppressedMessages.length, 0);
						});

						it("doesn't report an inline config from the /*eslint*/ comment when the comment enables a rule that is not enabled so can't be turned off", () => {
							const code = "/*eslint test/my-rule: 'error' */";
							const config = {
								linterOptions: {
									reportUnusedInlineConfigs: "error",
								},
								plugins: {
									test: plugin,
								},
							};
							const messages = linter.verify(code, config);
							const suppressedMessages =
								linter.getSuppressedMessages();

							assert.strictEqual(messages.length, 1);
							assert.strictEqual(
								messages[0].ruleId,
								"test/my-rule",
							);
							assert.strictEqual(messages[0].severity, 2);
							assert.strictEqual(
								messages[0].message,
								"option not provided",
							);
							assert.strictEqual(suppressedMessages.length, 0);
						});

						["warn", ["warn"], ["warn", "bar"]].forEach(
							ruleConfig => {
								const config = {
									plugins: {
										test: plugin,
									},
									rules: {
										"test/my-rule": ruleConfig,
									},
								};
								const configWithLinterOptions = {
									...config,
									linterOptions: {
										reportUnusedInlineConfigs: "error",
									},
								};

								it(`does not report an unnecessary inline config from the /*eslint*/ comment when the comment has only severity and reportUnusedInlineConfigs is disabled (original config: ${JSON.stringify(ruleConfig)})`, () => {
									const code =
										"/*eslint test/my-rule: 'warn' */";
									const messages = linter.verify(
										code,
										config,
									);
									const suppressedMessages =
										linter.getSuppressedMessages();

									const expectedMessage =
										Array.isArray(ruleConfig) &&
										ruleConfig.length > 1
											? ruleConfig[1]
											: "option not provided";

									assert.strictEqual(messages.length, 1);
									assert.strictEqual(
										messages[0].ruleId,
										"test/my-rule",
									);
									assert.strictEqual(messages[0].severity, 1);
									assert.strictEqual(
										messages[0].message,
										expectedMessage,
									);
									assert.strictEqual(
										suppressedMessages.length,
										0,
									);
								});

								it(`reports an unnecessary inline config from the /*eslint*/ comment when the comment has array with only severity and reportUnusedInlineConfigs is enabled (original config: ${JSON.stringify(ruleConfig)})`, () => {
									const code =
										"/*eslint test/my-rule: ['warn'] */";
									const messages = linter.verify(
										code,
										configWithLinterOptions,
									);
									const suppressedMessages =
										linter.getSuppressedMessages();

									const expectedRuleMessage =
										Array.isArray(ruleConfig) &&
										ruleConfig.length > 1
											? ruleConfig[1]
											: "option not provided";

									assert.strictEqual(messages.length, 2);
									assert.strictEqual(
										messages[0].ruleId,
										null,
									);
									assert.strictEqual(messages[0].severity, 2);
									assert.strictEqual(
										messages[0].message,
										"Unused inline config ('test/my-rule' is already configured to 'warn').",
									);

									assert.strictEqual(
										messages[1].ruleId,
										"test/my-rule",
									);
									assert.strictEqual(messages[1].severity, 1);
									assert.strictEqual(
										messages[1].message,
										expectedRuleMessage,
									);
									assert.strictEqual(
										suppressedMessages.length,
										0,
									);
								});

								it(`does not report options or severity from the /*eslint*/ comment when the comment includes new options and reportUnusedInlineConfigs is enabled (original config: ${JSON.stringify(ruleConfig)})`, () => {
									const code =
										"/*eslint test/my-rule: ['warn', 'foo'] */";
									const messages = linter.verify(
										code,
										configWithLinterOptions,
									);
									const suppressedMessages =
										linter.getSuppressedMessages();

									assert.strictEqual(messages.length, 1);
									assert.strictEqual(
										messages[0].ruleId,
										"test/my-rule",
									);
									assert.strictEqual(messages[0].severity, 1);
									assert.strictEqual(
										messages[0].message,
										"foo",
									);
									assert.strictEqual(
										suppressedMessages.length,
										0,
									);
								});
							},
						);

						[
							["error", 2],
							["warn", 1],
						].forEach(([severity, severityCode]) => {
							it(`reports an unnecessary inline config from the /*eslint*/ comment and options from the config when the comment has array with options and reportUnusedInlineConfigs is enabled (severity: ${severity})`, () => {
								const code = `/*eslint test/my-rule: ['${severity}', 'bar'] */`;
								const config = {
									plugins: {
										test: plugin,
									},
									rules: {
										"test/my-rule": [`${severity}`, "bar"],
									},
								};
								const messages = linter.verify(code, {
									...config,
									linterOptions: {
										reportUnusedInlineConfigs: "error",
									},
								});
								const suppressedMessages =
									linter.getSuppressedMessages();

								assert.strictEqual(messages.length, 2);
								assert.strictEqual(messages[0].ruleId, null);
								assert.strictEqual(messages[0].severity, 2);
								assert.strictEqual(
									messages[0].message,
									`Unused inline config ('test/my-rule' is already configured to '${severity}' with the same options).`,
								);

								assert.strictEqual(
									messages[1].ruleId,
									"test/my-rule",
								);
								assert.strictEqual(
									messages[1].severity,
									severityCode,
								);
								assert.strictEqual(messages[1].message, "bar");
								assert.strictEqual(
									suppressedMessages.length,
									0,
								);
							});
						});

						it("should validate and use originally configured options when /*eslint*/ comment enables rule that was set to 'off' in the configuration", () => {
							const code =
								"/*eslint test/my-rule: ['warn'], test/requires-option: 'warn' */ foo;";
							const config = {
								plugins: {
									test: plugin,
								},
								rules: {
									"test/my-rule": ["off", true], // invalid options for this rule
									"test/requires-option": [
										"off",
										"Don't use identifier",
									], // valid options for this rule
								},
							};
							const messages = linter.verify(code, config);
							const suppressedMessages =
								linter.getSuppressedMessages();

							assert.strictEqual(messages.length, 2);
							assert.strictEqual(
								messages[0].ruleId,
								"test/my-rule",
							);
							assert.strictEqual(messages[0].severity, 2);
							assert.strictEqual(
								messages[0].message,
								'Inline configuration for rule "test/my-rule" is invalid:\n\tValue true should be string.\n',
							);
							assert.strictEqual(
								messages[1].ruleId,
								"test/requires-option",
							);
							assert.strictEqual(messages[1].severity, 1);
							assert.strictEqual(
								messages[1].message,
								"Don't use identifier",
							);
							assert.strictEqual(suppressedMessages.length, 0);
						});
					});
				});

				describe("when evaluating code with invalid comments to enable rules", () => {
					it("should report a violation when the config is not a valid rule configuration", () => {
						const messages = linter.verify(
							"/*eslint no-alert:true*/ alert('test');",
						);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.deepStrictEqual(messages, [
							{
								severity: 2,
								ruleId: "no-alert",
								message:
									'Inline configuration for rule "no-alert" is invalid:\n\tExpected severity of "off", 0, "warn", 1, "error", or 2. You passed "true".\n',
								line: 1,
								column: 1,
								endLine: 1,
								endColumn: 25,
							},
						]);

						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should report a violation when a rule is configured using a string severity that contains uppercase letters", () => {
						const messages = linter.verify(
							"/*eslint no-alert: \"Error\"*/ alert('test');",
						);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.deepStrictEqual(messages, [
							{
								severity: 2,
								ruleId: "no-alert",
								message:
									'Inline configuration for rule "no-alert" is invalid:\n\tExpected severity of "off", 0, "warn", 1, "error", or 2. You passed "Error".\n',
								line: 1,
								column: 1,
								endLine: 1,
								endColumn: 29,
							},
						]);

						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should report a violation when the config violates a rule's schema", () => {
						const messages = linter.verify(
							"/* eslint no-alert: [error, {nonExistentPropertyName: true}]*/",
						);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.deepStrictEqual(messages, [
							{
								severity: 2,
								ruleId: "no-alert",
								message:
									'Inline configuration for rule "no-alert" is invalid:\n\tValue [{"nonExistentPropertyName":true}] should NOT have more than 0 items.\n',
								line: 1,
								column: 1,
								endLine: 1,
								endColumn: 63,
							},
						]);

						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should apply valid configuration even if there is an invalid configuration present", () => {
						const code = [
							"/* eslint no-unused-vars: [ */ // <-- this one is invalid JSON",
							'/* eslint no-undef: ["error"] */ // <-- this one is fine, and thus should apply',
							"foo(); // <-- expected no-undef error here",
						].join("\n");

						const messages = linter.verify(code);
						const suppressedMessages =
							linter.getSuppressedMessages();

						// different engines have different JSON parsing error messages
						assert.match(
							messages[0].message,
							/Failed to parse JSON from '"no-unused-vars": \['/u,
						);
						assert.strictEqual(messages[0].severity, 2);
						assert.isTrue(messages[0].fatal);
						assert.isNull(messages[0].ruleId);
						assert.strictEqual(messages[0].line, 1);
						assert.strictEqual(messages[0].column, 1);

						assert.deepStrictEqual(messages[1], {
							severity: 2,
							ruleId: "no-undef",
							message: "'foo' is not defined.",
							messageId: "undef",
							line: 3,
							column: 1,
							endLine: 3,
							endColumn: 4,
						});

						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with comments to disable rules", () => {
					it("should not report a violation", () => {
						const config = { rules: { "no-alert": 1 } };
						const messages = linter.verify(
							"/*eslint no-alert:0*/ alert('test');",
							config,
							filename,
						);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should not validate options when disabling a rule with 'off' or 0", () => {
						const config = {
							rules: {
								"no-console": ["off", { invalid: true }],
							},
						};

						assert.deepStrictEqual(
							linter.verify(
								'/* eslint no-alert: ["off", { "invalid": true }], no-console: "off" */ alert("test");',
								config,
								filename,
							),
							[],
						);
						assert.deepStrictEqual(
							linter.verify(
								'/* eslint no-alert: [0, { "invalid": true }], no-console: 0 */ alert("test");',
								config,
								filename,
							),
							[],
						);
					});

					it("should report an error when disabling a non-existent rule in inline comment", () => {
						let code = "/*eslint foo:0*/ ;";
						let messages = linter.verify(code, {}, filename);
						let suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(
							messages.length,
							1,
							"/*eslint*/ comment should report problem.",
						);
						assert.strictEqual(
							messages[0].message,
							"Definition for rule 'foo' was not found.",
						);
						assert.strictEqual(suppressedMessages.length, 0);

						code = "/*eslint-disable foo*/ ;";
						messages = linter.verify(code, {}, filename);
						suppressedMessages = linter.getSuppressedMessages();
						assert.strictEqual(
							messages.length,
							1,
							"/*eslint-disable*/ comment should report problem.",
						);
						assert.strictEqual(
							messages[0].message,
							"Definition for rule 'foo' was not found.",
						);
						assert.strictEqual(suppressedMessages.length, 0);

						code = "/*eslint-disable-line foo*/ ;";
						messages = linter.verify(code, {}, filename);
						suppressedMessages = linter.getSuppressedMessages();
						assert.strictEqual(
							messages.length,
							1,
							"/*eslint-disable-line*/ comment should report problem.",
						);
						assert.strictEqual(
							messages[0].message,
							"Definition for rule 'foo' was not found.",
						);
						assert.strictEqual(suppressedMessages.length, 0);

						code = "/*eslint-disable-next-line foo*/ ;";
						messages = linter.verify(code, {}, filename);
						suppressedMessages = linter.getSuppressedMessages();
						assert.strictEqual(
							messages.length,
							1,
							"/*eslint-disable-next-line*/ comment should report problem.",
						);
						assert.strictEqual(
							messages[0].message,
							"Definition for rule 'foo' was not found.",
						);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should not report an error, when disabling a non-existent rule in config", () => {
						const messages = linter.verify(
							"",
							{ rules: { foo: 0 } },
							filename,
						);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should throw an error when a non-existent rule in config", () => {
						assert.throws(() => {
							linter.verify("", { rules: { foo: 1 } }, filename);
						}, /Key "rules": Key "foo":/u);

						assert.throws(() => {
							linter.verify("", { rules: { foo: 2 } }, filename);
						}, /Key "rules": Key "foo":/u);
					});
				});

				describe("when evaluating code with comments to enable multiple rules", () => {
					const code =
						"/*eslint no-alert:1 no-console:1*/ alert('test'); console.log('test');";

					it("should report a violation", () => {
						const config = { rules: {} };

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 2);
						assert.strictEqual(messages[0].ruleId, "no-alert");
						assert.strictEqual(
							messages[0].message,
							"Unexpected alert.",
						);
						assert.strictEqual(messages[1].ruleId, "no-console");

						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with comments to enable and disable multiple rules", () => {
					const code =
						"/*eslint no-alert:1 no-console:0*/ alert('test'); console.log('test');";

					it("should report a violation", () => {
						const config = {
							rules: { "no-console": 1, "no-alert": 0 },
						};

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(messages[0].ruleId, "no-alert");
						assert.strictEqual(
							messages[0].message,
							"Unexpected alert.",
						);

						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with comments to disable and enable configurable rule as part of plugin", () => {
					let baseConfig;

					beforeEach(() => {
						baseConfig = {
							plugins: {
								"test-plugin": {
									rules: {
										"test-rule": {
											create: context => ({
												Literal(node) {
													if (
														node.value ===
														"trigger violation"
													) {
														context.report(
															node,
															"Reporting violation.",
														);
													}
												},
											}),
										},
									},
								},
							},
						};
					});

					it("should not report a violation when inline comment enables plugin rule and there's no violation", () => {
						const config = { ...baseConfig, rules: {} };
						const code =
							'/*eslint test-plugin/test-rule: 2*/ var a = "no violation";';

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should not report a violation when inline comment disables plugin rule", () => {
						const code =
							'/*eslint test-plugin/test-rule:0*/ var a = "trigger violation"';
						const config = {
							...baseConfig,
							rules: { "test-plugin/test-rule": 1 },
						};

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should report a violation when the report is right before the comment", () => {
						const code = " /* eslint-disable */ ";

						const config = {
							plugins: {
								test: {
									rules: {
										checker: {
											create: context => ({
												Program() {
													context.report({
														loc: {
															line: 1,
															column: 0,
														},
														message: "foo",
													});
												},
											}),
										},
									},
								},
							},
							rules: {
								"test/checker": "error",
							},
							linterOptions: { reportUnusedDisableDirectives: 0 },
						};

						const problems = linter.verify(code, config);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(problems.length, 1);
						assert.strictEqual(problems[0].message, "foo");

						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should not report a violation when the report is right at the start of the comment", () => {
						const code = " /* eslint-disable */ ";

						const config = {
							plugins: {
								test: {
									rules: {
										checker: {
											create: context => ({
												Program() {
													context.report({
														loc: {
															line: 1,
															column: 1,
														},
														message: "foo",
													});
												},
											}),
										},
									},
								},
							},
							rules: {
								"test/checker": "error",
							},
						};

						const problems = linter.verify(code, config);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(problems.length, 0);

						assert.strictEqual(suppressedMessages.length, 1);
						assert.strictEqual(
							suppressedMessages[0].message,
							"foo",
						);
						assert.deepStrictEqual(
							suppressedMessages[0].suppressions,
							[{ kind: "directive", justification: "" }],
						);
					});

					it("rules should not change initial config", () => {
						const config = {
							...baseConfig,
							rules: { "test-plugin/test-rule": 2 },
						};
						const codeA =
							'/*eslint test-plugin/test-rule: 0*/ var a = "trigger violation";';
						const codeB = 'var a = "trigger violation";';
						let messages = linter.verify(codeA, config, filename);
						let suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);

						messages = linter.verify(codeB, config, filename);
						suppressedMessages = linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with multiple configuration comments for same rule", () => {
					let baseConfig;

					beforeEach(() => {
						baseConfig = {
							plugins: {
								"test-plugin": {
									rules: {
										"no-foo": {
											meta: {
												schema: [
													{
														enum: [
															"bar",
															"baz",
															"qux",
														],
													},
												],
											},
											create(context) {
												const replacement =
													context.options[0] ??
													"default";

												return {
													"Identifier[name='foo']"(
														node,
													) {
														context.report(
															node,
															`Replace 'foo' with '${replacement}'.`,
														);
													},
												};
											},
										},
									},
								},
							},
						};
					});

					it("should apply the first and report an error for the second when there are two", () => {
						const code =
							"/*eslint test-plugin/no-foo: ['error', 'bar']*/ /*eslint test-plugin/no-foo: ['error', 'baz']*/ foo;";

						const messages = linter.verify(code, baseConfig);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.deepStrictEqual(messages, [
							{
								ruleId: null,
								severity: 2,
								message:
									'Rule "test-plugin/no-foo" is already configured by another configuration comment in the preceding code. This configuration is ignored.',
								line: 1,
								column: 49,
								endLine: 1,
								endColumn: 96,
							},
							{
								ruleId: "test-plugin/no-foo",
								severity: 2,
								message: "Replace 'foo' with 'bar'.",
								line: 1,
								column: 97,
								endLine: 1,
								endColumn: 100,
							},
						]);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should apply the first and report an error for each other when there are more than two", () => {
						const code =
							"/*eslint test-plugin/no-foo: ['error', 'bar']*/ /*eslint test-plugin/no-foo: ['error', 'baz']*/ /*eslint test-plugin/no-foo: ['error', 'qux']*/ foo;";

						const messages = linter.verify(code, baseConfig);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.deepStrictEqual(messages, [
							{
								ruleId: null,
								severity: 2,
								message:
									'Rule "test-plugin/no-foo" is already configured by another configuration comment in the preceding code. This configuration is ignored.',
								line: 1,
								column: 49,
								endLine: 1,
								endColumn: 96,
							},
							{
								ruleId: null,
								severity: 2,
								message:
									'Rule "test-plugin/no-foo" is already configured by another configuration comment in the preceding code. This configuration is ignored.',
								line: 1,
								column: 97,
								endLine: 1,
								endColumn: 144,
							},
							{
								ruleId: "test-plugin/no-foo",
								severity: 2,
								message: "Replace 'foo' with 'bar'.",
								line: 1,
								column: 145,
								endLine: 1,
								endColumn: 148,
							},
						]);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should apply the first and report an error for the second when both just override severity", () => {
						const code =
							"/*eslint test-plugin/no-foo: 'warn'*/ /*eslint test-plugin/no-foo: 'error'*/ foo;";

						const messages = linter.verify(code, {
							...baseConfig,
							rules: { "test-plugin/no-foo": ["error", "bar"] },
						});
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.deepStrictEqual(messages, [
							{
								ruleId: null,
								severity: 2,
								message:
									'Rule "test-plugin/no-foo" is already configured by another configuration comment in the preceding code. This configuration is ignored.',
								line: 1,
								column: 39,
								endLine: 1,
								endColumn: 77,
							},
							{
								ruleId: "test-plugin/no-foo",
								severity: 1,
								message: "Replace 'foo' with 'bar'.",
								line: 1,
								column: 78,
								endLine: 1,
								endColumn: 81,
							},
						]);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should apply the second if the first has an invalid configuration", () => {
						const code =
							"/*eslint test-plugin/no-foo: ['error', 'quux']*/ /*eslint test-plugin/no-foo: ['error', 'bar']*/ foo;";

						const messages = linter.verify(code, baseConfig);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 2);
						assert.include(
							messages[0].message,
							'Inline configuration for rule "test-plugin/no-foo" is invalid',
						);
						assert.strictEqual(
							messages[1].message,
							"Replace 'foo' with 'bar'.",
						);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should apply configurations for other rules that are in the same comment as the duplicate", () => {
						const code =
							"/*eslint test-plugin/no-foo: ['error', 'bar']*/ /*eslint test-plugin/no-foo: ['error', 'baz'], no-alert: ['error']*/ foo; alert();";

						const messages = linter.verify(code, baseConfig);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 3);
						assert.strictEqual(
							messages[0].message,
							'Rule "test-plugin/no-foo" is already configured by another configuration comment in the preceding code. This configuration is ignored.',
						);
						assert.strictEqual(
							messages[1].message,
							"Replace 'foo' with 'bar'.",
						);
						assert.strictEqual(messages[2].ruleId, "no-alert");
						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with comments to enable and disable all reporting", () => {
					it("should report a violation", () => {
						const code = [
							"/*eslint-disable */",
							"alert('test');",
							"/*eslint-enable */",
							"alert('test');",
						].join("\n");
						const config = { rules: { "no-alert": 1 } };

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(messages[0].ruleId, "no-alert");
						assert.strictEqual(
							messages[0].message,
							"Unexpected alert.",
						);
						assert.strictEqual(messages[0].line, 4);

						assert.strictEqual(suppressedMessages.length, 1);
						assert.strictEqual(
							suppressedMessages[0].ruleId,
							"no-alert",
						);
						assert.strictEqual(suppressedMessages[0].line, 2);
					});

					it("should not report a violation", () => {
						const code = [
							"/*eslint-disable */",
							"alert('test');",
							"alert('test');",
						].join("\n");
						const config = { rules: { "no-alert": 1 } };

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 2);
					});

					it("should not report a violation", () => {
						const code = [
							"                    alert('test1');/*eslint-disable */\n",
							"alert('test');",
							"                                         alert('test');\n",
							"/*eslint-enable */alert('test2');",
						].join("");
						const config = { rules: { "no-alert": 1 } };

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 2);
						assert.strictEqual(messages[0].column, 21);
						assert.strictEqual(messages[1].column, 19);

						assert.strictEqual(suppressedMessages.length, 2);
						assert.strictEqual(suppressedMessages[0].column, 1);
						assert.strictEqual(suppressedMessages[1].column, 56);
					});

					it("should report a violation", () => {
						const code = [
							"/*eslint-disable */",
							"alert('test');",
							"/*eslint-disable */",
							"alert('test');",
							"/*eslint-enable*/",
							"alert('test');",
							"/*eslint-enable*/",
						].join("\n");

						const config = {
							rules: { "no-alert": 1 },
							linterOptions: { reportUnusedDisableDirectives: 0 },
						};

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(suppressedMessages.length, 2);
					});

					it("should not report a violation", () => {
						const code = [
							"/*eslint-disable */",
							"(function(){ var b = 44;})()",
							"/*eslint-enable */;any();",
						].join("\n");

						const config = { rules: { "no-unused-vars": 1 } };

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);

						assert.strictEqual(suppressedMessages.length, 1);
						assert.strictEqual(
							suppressedMessages[0].ruleId,
							"no-unused-vars",
						);
					});

					it("should not report a violation", () => {
						const code = [
							"(function(){ /*eslint-disable */ var b = 44;})()",
							"/*eslint-enable */;any();",
						].join("\n");

						const config = { rules: { "no-unused-vars": 1 } };

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);

						assert.strictEqual(suppressedMessages.length, 1);
						assert.strictEqual(
							suppressedMessages[0].ruleId,
							"no-unused-vars",
						);
					});
				});

				describe("when evaluating code with comments to enable and disable multiple comma separated rules", () => {
					const code =
						"/*eslint no-alert:1, no-console:0*/ alert('test'); console.log('test');";

					it("should report a violation", () => {
						const config = {
							rules: { "no-console": 1, "no-alert": 0 },
						};

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(messages[0].ruleId, "no-alert");
						assert.strictEqual(
							messages[0].message,
							"Unexpected alert.",
						);

						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with comments to enable configurable rule", () => {
					const code =
						"/*eslint no-useless-escape:[2, { allowRegexCharacters: ['-'] }]*/ alert('t\\est');";

					it("should report a violation", () => {
						const config = {
							rules: {
								"no-useless-escape": [
									2,
									{ allowRegexCharacters: ["e"] },
								],
							},
						};

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(
							messages[0].ruleId,
							"no-useless-escape",
						);
						assert.strictEqual(
							messages[0].message,
							"Unnecessary escape character: \\e.",
						);

						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with comments to enable configurable rule using string severity", () => {
					const code =
						'/*eslint no-useless-escape:["error", {allowRegexCharacters: ["-"]}]*/ alert(\'t\\est\');';

					it("should report a violation", () => {
						const config = {
							rules: {
								"no-useless-escape": [
									2,
									{ allowRegexCharacters: ["e"] },
								],
							},
						};

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(
							messages[0].ruleId,
							"no-useless-escape",
						);
						assert.strictEqual(
							messages[0].message,
							"Unnecessary escape character: \\e.",
						);

						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with incorrectly formatted comments to disable rule", () => {
					it("should report a violation", () => {
						const code = "/*eslint no-alert:'1'*/ alert('test');";

						const config = { rules: { "no-alert": 1 } };

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 2);

						/*
						 * Incorrectly formatted comment threw error;
						 * message from caught exception
						 * may differ amongst UAs, so verifying
						 * first part only as defined in the
						 * parseJsonConfig function in lib/eslint.js
						 */
						assert.match(
							messages[0].message,
							/^Failed to parse JSON from '"no-alert":'1'':/u,
						);
						assert.strictEqual(messages[0].line, 1);
						assert.strictEqual(messages[0].column, 1);
						assert.strictEqual(messages[0].endLine, 1);
						assert.strictEqual(messages[0].endColumn, 24);
						assert.strictEqual(messages[0].ruleId, null);
						assert.strictEqual(messages[0].fatal, true);
						assert.strictEqual(messages[0].severity, 2);

						assert.strictEqual(messages[1].ruleId, "no-alert");
						assert.strictEqual(
							messages[1].message,
							"Unexpected alert.",
						);

						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should report a violation", () => {
						const code = "/*eslint no-alert:abc*/ alert('test');";

						const config = { rules: { "no-alert": 1 } };

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 2);

						/*
						 * Incorrectly formatted comment threw error;
						 * message from caught exception
						 * may differ amongst UAs, so verifying
						 * first part only as defined in the
						 * parseJsonConfig function in lib/eslint.js
						 */
						assert.match(
							messages[0].message,
							/^Failed to parse JSON from '"no-alert":abc':/u,
						);
						assert.strictEqual(messages[0].line, 1);
						assert.strictEqual(messages[0].column, 1);
						assert.strictEqual(messages[0].endLine, 1);
						assert.strictEqual(messages[0].endColumn, 24);
						assert.strictEqual(messages[0].ruleId, null);
						assert.strictEqual(messages[0].fatal, true);
						assert.strictEqual(messages[0].severity, 2);

						assert.strictEqual(messages[1].ruleId, "no-alert");
						assert.strictEqual(
							messages[1].message,
							"Unexpected alert.",
						);

						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should report a violation", () => {
						const code =
							"\n\n\n    /*eslint no-alert:0 2*/ alert('test');";

						const config = { rules: { "no-alert": 1 } };

						const messages = linter.verify(code, config, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 2);

						/*
						 * Incorrectly formatted comment threw error;
						 * message from caught exception
						 * may differ amongst UAs, so verifying
						 * first part only as defined in the
						 * parseJsonConfig function in lib/eslint.js
						 */
						assert.match(
							messages[0].message,
							/^Failed to parse JSON from '"no-alert":0 2':/u,
						);
						assert.strictEqual(messages[0].line, 4);
						assert.strictEqual(messages[0].column, 5);
						assert.strictEqual(messages[0].endLine, 4);
						assert.strictEqual(messages[0].endColumn, 28);
						assert.strictEqual(messages[0].ruleId, null);
						assert.strictEqual(messages[0].fatal, true);
						assert.strictEqual(messages[0].severity, 2);

						assert.strictEqual(messages[1].ruleId, "no-alert");
						assert.strictEqual(
							messages[1].message,
							"Unexpected alert.",
						);

						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with comments which have colon in its value", () => {
					const code = String.raw`
/* eslint no-inline-comments: [2, {ignorePattern: "data:image\\/|\\s*require\\s*\\(|^\\s*loader\\.lazy|-\\*-"}] */
alert('test'); // Inline comment
`;

					it("should not parse errors, should report a violation", () => {
						const messages = linter.verify(code, {}, filename);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(
							messages[0].ruleId,
							"no-inline-comments",
						);
						assert.strictEqual(
							messages[0].message,
							"Unexpected comment inline with code.",
						);

						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with comments that contain escape sequences", () => {
					const code = String.raw`
/* eslint no-inline-comments: ["error", { ignorePattern: "console\\.log\\(" }] */
let a; // console.log("test");
let b; // consolexlog("test2");
let c; // var a = "test2";
`;

					it("should validate correctly", () => {
						const config = { rules: {} };
						const messages = linter.verify(code, config, filename);
						const [message1, message2] = messages;
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 2);
						assert.strictEqual(
							message1.ruleId,
							"no-inline-comments",
						);
						assert.strictEqual(
							message1.message,
							"Unexpected comment inline with code.",
						);
						assert.strictEqual(message1.line, 4);
						assert.strictEqual(message1.column, 8);
						assert.strictEqual(
							message2.ruleId,
							"no-inline-comments",
						);
						assert.strictEqual(
							message2.message,
							"Unexpected comment inline with code.",
						);
						assert.strictEqual(message2.line, 5);
						assert.strictEqual(message2.column, 8);

						assert.strictEqual(suppressedMessages.length, 0);
					});
				});
			});

			describe("/*eslint-disable*/ and /*eslint-enable*/", () => {
				it("should report a violation", () => {
					const code = [
						"/*eslint-disable no-alert */",
						"alert('test');",
						"console.log('test');", // here
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-console": 1 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
				});

				it("should report no violation", () => {
					const code = [
						"/* eslint-disable no-useless-escape */",
						'console.log("foo");',
						"/* eslint-enable no-useless-escape */",
					].join("\n");
					const config = {
						rules: { "no-useless-escape": 2 },
						linterOptions: { reportUnusedDisableDirectives: 0 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should report a violation", () => {
					const code = [
						"/*eslint-disable no-alert, no-console */",
						"alert('test');",
						"console.log('test');",
						"/*eslint-enable*/",

						"alert('test');", // here
						"console.log('test');", // here
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-console": 1 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[0].line, 5);
					assert.strictEqual(messages[1].ruleId, "no-console");
					assert.strictEqual(messages[1].line, 6);

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[0].line, 2);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[1].line, 3);
				});

				it("should report a violation", () => {
					const code = [
						"/*eslint-disable no-alert */",
						"alert('test');",
						"console.log('test');", // here
						"/*eslint-enable no-console */",
						"alert('test');",
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-console": 1 },
						linterOptions: { reportUnusedDisableDirectives: 0 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[0].line, 2);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[1].line, 5);
				});

				it("should report a violation", () => {
					const code = [
						"/*eslint-disable no-alert, no-console */",
						"alert('test');",
						"console.log('test');",
						"/*eslint-enable no-alert*/",

						"alert('test');", // here
						"console.log('test');",
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-console": 1 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[0].line, 5);

					assert.strictEqual(suppressedMessages.length, 3);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[0].line, 2);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[1].line, 3);
					assert.strictEqual(
						suppressedMessages[2].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[2].line, 6);
				});

				it("should report a violation", () => {
					const code = [
						"/*eslint-disable no-alert */",

						"/*eslint-disable no-console */",
						"alert('test');",
						"console.log('test');",
						"/*eslint-enable */",

						"alert('test');", // here
						"console.log('test');", // here

						"/*eslint-enable */",

						"alert('test');", // here
						"console.log('test');", // here

						"/*eslint-enable*/",
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-console": 1 },
						linterOptions: { reportUnusedDisableDirectives: 0 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 4);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[0].line, 6);
					assert.strictEqual(messages[1].ruleId, "no-console");
					assert.strictEqual(messages[1].line, 7);
					assert.strictEqual(messages[2].ruleId, "no-alert");
					assert.strictEqual(messages[2].line, 9);
					assert.strictEqual(messages[3].ruleId, "no-console");
					assert.strictEqual(messages[3].line, 10);

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[0].line, 3);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[1].line, 4);
				});

				it("should report a violation", () => {
					const code = [
						"/*eslint-disable no-alert, no-console */",
						"alert('test');",
						"console.log('test');",

						"/*eslint-enable no-alert */",

						"alert('test');", // here
						"console.log('test');",

						"/*eslint-enable no-console */",

						"alert('test');", // here
						"console.log('test');", // here
						"/*eslint-enable no-console */",
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-console": 1 },
						linterOptions: { reportUnusedDisableDirectives: 0 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 3);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[0].line, 5);
					assert.strictEqual(messages[1].ruleId, "no-alert");
					assert.strictEqual(messages[1].line, 8);
					assert.strictEqual(messages[2].ruleId, "no-console");
					assert.strictEqual(messages[2].line, 9);

					assert.strictEqual(suppressedMessages.length, 3);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[0].line, 2);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[1].line, 3);
					assert.strictEqual(
						suppressedMessages[2].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[2].line, 6);
				});

				it("should report a violation when severity is warn", () => {
					const code = [
						"/*eslint-disable no-alert, no-console */",
						"alert('test');",
						"console.log('test');",

						"/*eslint-enable no-alert */",

						"alert('test');", // here
						"console.log('test');",

						"/*eslint-enable no-console */",

						"alert('test');", // here
						"console.log('test');", // here
						"/*eslint-enable no-console */",
					].join("\n");
					const config = {
						rules: { "no-alert": "warn", "no-console": "warn" },
						linterOptions: { reportUnusedDisableDirectives: 0 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 3);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[0].line, 5);
					assert.strictEqual(messages[1].ruleId, "no-alert");
					assert.strictEqual(messages[1].line, 8);
					assert.strictEqual(messages[2].ruleId, "no-console");
					assert.strictEqual(messages[2].line, 9);

					assert.strictEqual(suppressedMessages.length, 3);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[0].line, 2);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[1].line, 3);
					assert.strictEqual(
						suppressedMessages[2].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[2].line, 6);
				});

				it("should report no violation", () => {
					const code = [
						"/*eslint-disable no-unused-vars */",
						"var foo; // eslint-disable-line no-unused-vars",
						"var bar;",
						"/* eslint-enable no-unused-vars */", // here
					].join("\n");
					const config = {
						rules: { "no-unused-vars": 2 },
						linterOptions: { reportUnusedDisableDirectives: 0 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-unused-vars",
					);
					assert.strictEqual(suppressedMessages[0].line, 2);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-unused-vars",
					);
					assert.strictEqual(suppressedMessages[1].line, 3);
				});

				it("should report a violation with quoted rule names in eslint-disable", () => {
					const code = [
						"/*eslint-disable 'no-alert' */",
						"alert('test');",
						"console.log('test');", // here
						"/*eslint-enable */",
						'/*eslint-disable "no-console" */',
						"alert('test');", // here
						"console.log('test');",
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-console": 1 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].ruleId, "no-console");
					assert.strictEqual(messages[1].ruleId, "no-alert");

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-console",
					);
				});

				it("should report a violation with quoted rule names in eslint-enable", () => {
					const code = [
						"/*eslint-disable no-alert, no-console */",
						"alert('test');",
						"console.log('test');",
						"/*eslint-enable 'no-alert'*/",
						"alert('test');", // here
						"console.log('test');",
						'/*eslint-enable "no-console"*/',
						"console.log('test');", // here
					].join("\n");
					const config = {
						rules: { "no-alert": 1, "no-console": 1 },
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[0].line, 5);
					assert.strictEqual(messages[1].ruleId, "no-console");
					assert.strictEqual(messages[1].line, 8);

					assert.strictEqual(suppressedMessages.length, 3);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[0].line, 2);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[1].line, 3);
					assert.strictEqual(
						suppressedMessages[2].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[2].line, 6);
				});
			});

			describe("/*eslint-disable-line*/", () => {
				it("should report a violation", () => {
					const code = [
						"alert('test'); // eslint-disable-line no-alert",
						"console.log('test');", // here
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-console");
					assert.strictEqual(messages[0].line, 2);

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[0].line, 1);
				});

				it("should report a violation", () => {
					const code = [
						"alert('test'); // eslint-disable-line no-alert",
						"console.log('test'); // eslint-disable-line no-console",
						"alert('test');", // here
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[0].line, 3);

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[0].line, 1);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-console",
					);
					assert.strictEqual(suppressedMessages[1].line, 2);
				});

				it("should report a violation if eslint-disable-line in a block comment is not on a single line", () => {
					const code = [
						"/* eslint-disable-line",
						"*",
						"*/ console.log('test');", // here
					].join("\n");
					const config = {
						rules: {
							"no-console": 1,
						},
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[1].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should not disable rule and add an extra report if eslint-disable-line in a block comment is not on a single line", () => {
					const code = [
						"alert('test'); /* eslint-disable-line ",
						"no-alert */",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
						},
					};

					const messages = linter.verify(code, config);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: "no-alert",
							severity: 1,
							line: 1,
							column: 1,
							endLine: 1,
							endColumn: 14,
							message: "Unexpected alert.",
							messageId: "unexpected",
						},
						{
							ruleId: null,
							severity: 2,
							message:
								"eslint-disable-line comment should not span multiple lines.",
							line: 1,
							column: 16,
							endLine: 2,
							endColumn: 12,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should not report a violation for eslint-disable-line in block comment", () => {
					const code = [
						"alert('test'); // eslint-disable-line no-alert",
						"alert('test'); /*eslint-disable-line no-alert*/",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
						},
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 2);
				});

				it("should not report a violation", () => {
					const code = [
						"alert('test'); // eslint-disable-line no-alert",
						"console.log('test'); // eslint-disable-line no-console",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 2);
				});

				it("should not report a violation", () => {
					const code = [
						"alert('t\\est' == 'a') // eslint-disable-line no-alert, no-useless-escape, eqeqeq",
						"console.log('t\\est'); // eslint-disable-line",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-useless-escape": 1,
							eqeqeq: 1,
							"no-console": 1,
						},
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 5);
				});

				it("should not report a violation", () => {
					const code = [
						"alert('t\\est' == 'a') /* eslint-disable-line no-alert, no-useless-escape, eqeqeq */",
						"console.log('t\\est'); /* eslint-disable-line */",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-useless-escape": 1,
							eqeqeq: 1,
							"no-console": 1,
						},
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 5);
				});

				it("should ignore violations of multiple rules when specified in mixed comments", () => {
					const code = [
						' alert("t\\est"); /* eslint-disable-line no-alert */ // eslint-disable-line no-useless-escape',
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-useless-escape": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-useless-escape",
					);
				});

				it("should report no violation", () => {
					const code = [
						"var foo1; // eslint-disable-line no-unused-vars",
						"var foo2; // eslint-disable-line no-unused-vars",
						"var foo3; // eslint-disable-line no-unused-vars",
						"var foo4; // eslint-disable-line no-unused-vars",
						"var foo5; // eslint-disable-line no-unused-vars",
					].join("\n");
					const config = { rules: { "no-unused-vars": 2 } };

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 5);
				});

				it("should report a violation with quoted rule names in eslint-disable-line", () => {
					const code = [
						"alert('test'); // eslint-disable-line 'no-alert'",
						"console.log('test');", // here
						"alert('test'); // eslint-disable-line \"no-alert\"",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-console");
					assert.strictEqual(messages[0].line, 2);

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[0].line, 1);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-alert",
					);
					assert.strictEqual(suppressedMessages[1].line, 3);
				});
			});

			describe("/*eslint-disable-next-line*/", () => {
				it("should ignore violation of specified rule on next line", () => {
					const code = [
						"// eslint-disable-next-line no-alert",
						"alert('test');",
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
				});

				it("should ignore violation of specified rule if eslint-disable-next-line is a block comment", () => {
					const code = [
						"/* eslint-disable-next-line no-alert */",
						"alert('test');",
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
				});
				it("should ignore violation of specified rule if eslint-disable-next-line is a block comment", () => {
					const code = [
						"/* eslint-disable-next-line no-alert */",
						"alert('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
				});

				it("should not ignore violation if code is not on next line", () => {
					const code = [
						"/* eslint-disable-next-line",
						"no-alert */alert('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
						},
						linterOptions: { reportUnusedDisableDirectives: 0 },
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-alert");

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should ignore violation if block comment span multiple lines", () => {
					const code = [
						"/* eslint-disable-next-line",
						"no-alert */",
						"alert('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
				});

				// For https://github.com/eslint/eslint/issues/14284
				it("should ignore violation if block comment span multiple lines with description", () => {
					const code = `
                    /* eslint-disable-next-line no-alert --
                        description on why this exception is seen as appropriate but past a
                        comfortable reading line length
                    */
                    alert("buzz");
                    `;
					const config = {
						rules: {
							"no-alert": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
				});

				it("should ignore violations only of specified rule", () => {
					const code = [
						"// eslint-disable-next-line no-console",
						"alert('test');",
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
						linterOptions: { reportUnusedDisableDirectives: 0 },
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[1].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should ignore violations only of specified rule when block comment span multiple lines", () => {
					const code = [
						"/* eslint-disable-next-line",
						"no-console */",
						"alert('test');",
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
						linterOptions: { reportUnusedDisableDirectives: 0 },
					};
					const messages = linter.verify(code, config, filename);

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[1].ruleId, "no-console");
				});

				it("should ignore violations of multiple rules when specified", () => {
					const code = [
						"// eslint-disable-next-line no-alert, no-useless-escape",
						'alert("t\\est");',
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-useless-escape": 1,
							"no-console": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-useless-escape",
					);
				});

				it("should ignore violations of multiple rules when specified in multiple lines", () => {
					const code = [
						"/* eslint-disable-next-line",
						"no-alert,",
						"no-useless-escape",
						"*/",
						'alert("t\\est");',
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-useless-escape": 1,
							"no-console": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-useless-escape",
					);
				});

				it("should ignore violations of multiple rules when specified in mixed comments", () => {
					const code = [
						"/* eslint-disable-next-line no-alert */ // eslint-disable-next-line no-useless-escape",
						'alert("t\\est");',
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-useless-escape": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-useless-escape",
					);
				});

				it("should ignore violations of multiple rules when specified in mixed single line and multi line comments", () => {
					const code = [
						"/* eslint-disable-next-line",
						"no-alert",
						"*/ // eslint-disable-next-line no-useless-escape",
						'alert("t\\est");',
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-useless-escape": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-useless-escape",
					);
				});

				it("should ignore violations of only the specified rule on next line", () => {
					const code = [
						"// eslint-disable-next-line no-useless-escape",
						'alert("t\\est");',
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-useless-escape": 1,
							"no-console": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[1].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-useless-escape",
					);
				});

				it("should ignore violations of specified rule on next line only", () => {
					const code = [
						"alert('test');",
						"// eslint-disable-next-line no-alert",
						"alert('test');",
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[1].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
				});

				it("should ignore all rule violations on next line if none specified", () => {
					const code = [
						"// eslint-disable-next-line",
						'alert("t\\est" == "a");',
						"console.log('test')",
					].join("\n");
					const config = {
						rules: {
							eqeqeq: 1,
							"no-useless-escape": 1,
							"no-alert": 1,
							"no-console": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 3);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-useless-escape",
					);
					assert.strictEqual(suppressedMessages[2].ruleId, "eqeqeq");
				});

				it("should ignore violations if eslint-disable-next-line is a block comment", () => {
					const code = [
						"alert('test');",
						"/* eslint-disable-next-line no-alert */",
						"alert('test');",
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[1].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
				});

				it("should report a violation", () => {
					const code = [
						"/* eslint-disable-next-line",
						"*",
						"*/",
						"console.log('test');", // here
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};

					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[1].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should not ignore violations if comment is of the type hashbang", () => {
					const code = [
						"#! eslint-disable-next-line no-alert",
						"alert('test');",
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].ruleId, "no-alert");
					assert.strictEqual(messages[1].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should ignore violation of specified rule on next line with quoted rule names", () => {
					const code = [
						"// eslint-disable-next-line 'no-alert'",
						"alert('test');",
						'// eslint-disable-next-line "no-alert"',
						"alert('test');",
						"console.log('test');",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 1,
							"no-console": 1,
						},
					};
					const messages = linter.verify(code, config, filename);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].ruleId, "no-console");

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
					assert.strictEqual(
						suppressedMessages[1].ruleId,
						"no-alert",
					);
				});
			});

			describe("descriptions in directive comments", () => {
				it("should ignore the part preceded by '--' in '/*eslint*/'.", () => {
					const aaa = sinon.stub().returns({});
					const bbb = sinon.stub().returns({});
					const config = {
						plugins: {
							test: {
								rules: {
									aaa: { create: aaa },
									bbb: { create: bbb },
								},
							},
						},
					};

					const messages = linter.verify(
						`
                    /*eslint test/aaa:error -- test/bbb:error */
                    console.log("hello")
                `,
						config,
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Don't include syntax error of the comment.
					assert.deepStrictEqual(messages, []);

					// Use only `aaa`.
					assert.strictEqual(aaa.callCount, 1);
					assert.strictEqual(bbb.callCount, 0);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should ignore the part preceded by '--' in '/*globals*/'.", () => {
					const messages = linter.verify(
						`
                    /*globals aaa -- bbb */
                    var aaa = {}
                    var bbb = {}
                `,
						{
							languageOptions: {
								sourceType: "script",
							},
							rules: { "no-redeclare": "error" },
						},
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Don't include `bbb`
					assert.deepStrictEqual(messages, [
						{
							column: 31,
							endColumn: 34,
							line: 2,
							endLine: 2,
							message:
								"'aaa' is already defined by a variable declaration.",
							messageId: "redeclaredBySyntax",
							ruleId: "no-redeclare",
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should ignore the part preceded by '--' in '/*exported*/'.", () => {
					const messages = linter.verify(
						`
                    /*exported aaa -- bbb */
                    var aaa = {}
                    var bbb = {}
                `,
						{
							languageOptions: {
								sourceType: "script",
							},
							rules: { "no-unused-vars": "error" },
						},
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Don't include `aaa`
					assert.deepStrictEqual(messages, [
						{
							column: 25,
							endColumn: 28,
							endLine: 4,
							line: 4,
							message:
								"'bbb' is assigned a value but never used.",
							messageId: "unusedVar",
							ruleId: "no-unused-vars",
							severity: 2,
							suggestions: [
								{
									data: {
										varName: "bbb",
									},
									desc: "Remove unused variable 'bbb'.",
									fix: {
										range: [99, 111],
										text: "",
									},
									messageId: "removeVar",
								},
							],
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should ignore the part preceded by '--' in '/*eslint-disable*/'.", () => {
					const messages = linter.verify(
						`
                    /*eslint-disable no-redeclare -- no-unused-vars */
                    var aaa = {}
                    var aaa = {}
                `,
						{
							rules: {
								"no-redeclare": "error",
								"no-unused-vars": "error",
							},
						},
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Do include `no-unused-vars` but not `no-redeclare`
					assert.deepStrictEqual(messages, [
						{
							column: 25,
							endLine: 4,
							endColumn: 28,
							line: 4,
							message:
								"'aaa' is assigned a value but never used.",
							messageId: "unusedVar",
							ruleId: "no-unused-vars",
							severity: 2,
						},
					]);

					assert.deepStrictEqual(suppressedMessages, [
						{
							column: 25,
							endColumn: 28,
							endLine: 4,
							line: 4,
							message: "'aaa' is already defined.",
							messageId: "redeclared",
							ruleId: "no-redeclare",
							severity: 2,
							suppressions: [
								{
									kind: "directive",
									justification: "no-unused-vars",
								},
							],
						},
					]);
				});

				it("should ignore the part preceded by '--' in '/*eslint-enable*/'.", () => {
					const messages = linter.verify(
						`
                    /*eslint-disable no-redeclare, no-unused-vars */
                    /*eslint-enable no-redeclare -- no-unused-vars */
                    var aaa = {}
                    var aaa = {}
                `,
						{
							rules: {
								"no-redeclare": "error",
								"no-unused-vars": "error",
							},
							linterOptions: { reportUnusedDisableDirectives: 0 },
						},
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Do include `no-redeclare` but not `no-unused-vars`
					assert.deepStrictEqual(messages, [
						{
							column: 25,
							endLine: 5,
							endColumn: 28,
							line: 5,
							message: "'aaa' is already defined.",
							messageId: "redeclared",
							ruleId: "no-redeclare",
							severity: 2,
						},
					]);

					assert.deepStrictEqual(suppressedMessages, [
						{
							column: 25,
							endLine: 5,
							endColumn: 28,
							line: 5,
							message:
								"'aaa' is assigned a value but never used.",
							messageId: "unusedVar",
							ruleId: "no-unused-vars",
							severity: 2,
							suppressions: [
								{ kind: "directive", justification: "" },
							],
						},
					]);
				});

				it("should ignore the part preceded by '--' in '//eslint-disable-line'.", () => {
					const messages = linter.verify(
						`
                    var aaa = {} //eslint-disable-line no-redeclare -- no-unused-vars
                    var aaa = {} //eslint-disable-line no-redeclare -- no-unused-vars
                `,
						{
							rules: {
								"no-redeclare": "error",
								"no-unused-vars": "error",
							},
							linterOptions: { reportUnusedDisableDirectives: 0 },
						},
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Do include `no-unused-vars` but not `no-redeclare`
					assert.deepStrictEqual(messages, [
						{
							column: 25,
							endLine: 3,
							endColumn: 28,
							line: 3,
							message:
								"'aaa' is assigned a value but never used.",
							messageId: "unusedVar",
							ruleId: "no-unused-vars",
							severity: 2,
						},
					]);

					assert.deepStrictEqual(suppressedMessages, [
						{
							column: 25,
							endLine: 3,
							endColumn: 28,
							line: 3,
							message: "'aaa' is already defined.",
							messageId: "redeclared",
							ruleId: "no-redeclare",
							severity: 2,
							suppressions: [
								{
									kind: "directive",
									justification: "no-unused-vars",
								},
							],
						},
					]);
				});

				it("should ignore the part preceded by '--' in '/*eslint-disable-line*/'.", () => {
					const messages = linter.verify(
						`
                    var aaa = {} /*eslint-disable-line no-redeclare -- no-unused-vars */
                    var aaa = {} /*eslint-disable-line no-redeclare -- no-unused-vars */
                `,
						{
							rules: {
								"no-redeclare": "error",
								"no-unused-vars": "error",
							},
							linterOptions: { reportUnusedDisableDirectives: 0 },
						},
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Do include `no-unused-vars` but not `no-redeclare`
					assert.deepStrictEqual(messages, [
						{
							column: 25,
							endLine: 3,
							endColumn: 28,
							line: 3,
							message:
								"'aaa' is assigned a value but never used.",
							messageId: "unusedVar",
							ruleId: "no-unused-vars",
							severity: 2,
						},
					]);

					assert.deepStrictEqual(suppressedMessages, [
						{
							column: 25,
							endLine: 3,
							endColumn: 28,
							line: 3,
							message: "'aaa' is already defined.",
							messageId: "redeclared",
							ruleId: "no-redeclare",
							severity: 2,
							suppressions: [
								{
									kind: "directive",
									justification: "no-unused-vars",
								},
							],
						},
					]);
				});

				it("should ignore the part preceded by '--' in '//eslint-disable-next-line'.", () => {
					const messages = linter.verify(
						`
                    //eslint-disable-next-line no-redeclare -- no-unused-vars
                    var aaa = {}
                    //eslint-disable-next-line no-redeclare -- no-unused-vars
                    var aaa = {}
                `,
						{
							rules: {
								"no-redeclare": "error",
								"no-unused-vars": "error",
							},
							linterOptions: { reportUnusedDisableDirectives: 0 },
						},
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Do include `no-unused-vars` but not `no-redeclare`
					assert.deepStrictEqual(messages, [
						{
							column: 25,
							endLine: 5,
							endColumn: 28,
							line: 5,
							message:
								"'aaa' is assigned a value but never used.",
							messageId: "unusedVar",
							ruleId: "no-unused-vars",
							severity: 2,
						},
					]);

					assert.deepStrictEqual(suppressedMessages, [
						{
							column: 25,
							endLine: 5,
							endColumn: 28,
							line: 5,
							message: "'aaa' is already defined.",
							messageId: "redeclared",
							ruleId: "no-redeclare",
							severity: 2,
							suppressions: [
								{
									kind: "directive",
									justification: "no-unused-vars",
								},
							],
						},
					]);
				});

				it("should ignore the part preceded by '--' in '/*eslint-disable-next-line*/'.", () => {
					const messages = linter.verify(
						`
                    /*eslint-disable-next-line no-redeclare -- no-unused-vars */
                    var aaa = {}
                    /*eslint-disable-next-line no-redeclare -- no-unused-vars */
                    var aaa = {}
                `,
						{
							rules: {
								"no-redeclare": "error",
								"no-unused-vars": "error",
							},
							linterOptions: { reportUnusedDisableDirectives: 0 },
						},
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Do include `no-unused-vars` but not `no-redeclare`
					assert.deepStrictEqual(messages, [
						{
							column: 25,
							endLine: 5,
							endColumn: 28,
							line: 5,
							message:
								"'aaa' is assigned a value but never used.",
							messageId: "unusedVar",
							ruleId: "no-unused-vars",
							severity: 2,
						},
					]);

					assert.deepStrictEqual(suppressedMessages, [
						{
							column: 25,
							endLine: 5,
							endColumn: 28,
							line: 5,
							message: "'aaa' is already defined.",
							messageId: "redeclared",
							ruleId: "no-redeclare",
							severity: 2,
							suppressions: [
								{
									kind: "directive",
									justification: "no-unused-vars",
								},
							],
						},
					]);
				});

				it("should not ignore the part preceded by '--' if the '--' is not surrounded by whitespaces.", () => {
					const rule = sinon.stub().returns({});
					const config = {
						plugins: {
							test: {
								rules: {
									"a--rule": { create: rule },
								},
							},
						},
					};

					const messages = linter.verify(
						`
                    /*eslint test/a--rule:error */
                    console.log("hello")
                `,
						config,
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Don't include syntax error of the comment.
					assert.deepStrictEqual(messages, []);

					// Use `a--rule`.
					assert.strictEqual(rule.callCount, 1);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should ignore the part preceded by '--' even if the '--' is longer than 2.", () => {
					const aaa = sinon.stub().returns({});
					const bbb = sinon.stub().returns({});
					const config = {
						plugins: {
							test: {
								rules: {
									aaa: { create: aaa },
									bbb: { create: bbb },
								},
							},
						},
					};

					const messages = linter.verify(
						`
                    /*eslint test/aaa:error -------- test/bbb:error */
                    console.log("hello")
                `,
						config,
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Don't include syntax error of the comment.
					assert.deepStrictEqual(messages, []);

					// Use only `aaa`.
					assert.strictEqual(aaa.callCount, 1);
					assert.strictEqual(bbb.callCount, 0);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should ignore the part preceded by '--' with line breaks.", () => {
					const aaa = sinon.stub().returns({});
					const bbb = sinon.stub().returns({});
					const config = {
						plugins: {
							test: {
								rules: {
									aaa: { create: aaa },
									bbb: { create: bbb },
								},
							},
						},
					};

					const messages = linter.verify(
						`
                    /*eslint test/aaa:error
                        --------
                        test/bbb:error */
                    console.log("hello")
                `,
						config,
					);
					const suppressedMessages = linter.getSuppressedMessages();

					// Don't include syntax error of the comment.
					assert.deepStrictEqual(messages, []);

					// Use only `aaa`.
					assert.strictEqual(aaa.callCount, 1);
					assert.strictEqual(bbb.callCount, 0);

					assert.strictEqual(suppressedMessages.length, 0);
				});
			});

			describe("allowInlineConfig option", () => {
				describe("when evaluating code with comments to change config when allowInlineConfig is enabled", () => {
					it("should report a violation for disabling rules", () => {
						const code = [
							"alert('test'); // eslint-disable-line no-alert",
						].join("\n");
						const config = {
							rules: {
								"no-alert": 1,
							},
						};

						const messages = linter.verify(code, config, {
							filename,
							allowInlineConfig: false,
						});
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(messages[0].ruleId, "no-alert");

						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should report a violation for global variable declarations", () => {
						let ok = false;
						const code = ["/* global foo */"].join("\n");
						const config = {
							plugins: {
								test: {
									rules: {
										test: {
											create: context => ({
												Program(node) {
													const scope =
														context.sourceCode.getScope(
															node,
														);
													const sourceCode =
														context.sourceCode;
													const comments =
														sourceCode.getAllComments();

													assert.strictEqual(
														1,
														comments.length,
													);

													const foo = getVariable(
														scope,
														"foo",
													);

													assert.notOk(foo);

													ok = true;
												},
											}),
										},
									},
								},
							},
							rules: {
								"test/test": 2,
							},
						};

						linter.verify(code, config, {
							allowInlineConfig: false,
						});
						assert(ok);
					});

					it("should report a violation for eslint-disable", () => {
						const code = [
							"/* eslint-disable */",
							"alert('test');",
						].join("\n");
						const config = {
							rules: {
								"no-alert": 1,
							},
						};

						const messages = linter.verify(code, config, {
							filename,
							allowInlineConfig: false,
						});
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(messages[0].ruleId, "no-alert");

						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should not report a violation for rule changes", () => {
						const code = [
							"/*eslint no-alert:2*/",
							"alert('test');",
						].join("\n");
						const config = {
							rules: {
								"no-alert": 0,
							},
						};

						const messages = linter.verify(code, config, {
							filename,
							allowInlineConfig: false,
						});
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);
					});

					it("should report a violation for disable-line", () => {
						const code = [
							"alert('test'); // eslint-disable-line",
						].join("\n");
						const config = {
							rules: {
								"no-alert": 2,
							},
						};

						const messages = linter.verify(code, config, {
							filename,
							allowInlineConfig: false,
						});
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 1);
						assert.strictEqual(messages[0].ruleId, "no-alert");

						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with 'noInlineConfig'", () => {
					for (const directive of [
						"globals foo",
						"global foo",
						"exported foo",
						"eslint eqeqeq: error",
						"eslint-disable eqeqeq",
						"eslint-disable-line eqeqeq",
						"eslint-disable-next-line eqeqeq",
						"eslint-enable eqeqeq",
					]) {
						// eslint-disable-next-line no-loop-func -- No closures
						it(`should warn '/* ${directive} */' if 'noInlineConfig' was given.`, () => {
							const messages = linter.verify(
								`/* ${directive} */`,
								{
									linterOptions: {
										noInlineConfig: true,
									},
								},
							);
							const suppressedMessages =
								linter.getSuppressedMessages();

							assert.deepStrictEqual(messages.length, 1);
							assert.deepStrictEqual(messages[0].fatal, void 0);
							assert.deepStrictEqual(messages[0].ruleId, null);
							assert.deepStrictEqual(messages[0].severity, 1);
							assert.deepStrictEqual(
								messages[0].message,
								`'/* ${directive} */' has no effect because you have 'noInlineConfig' setting in your config.`,
							);

							assert.strictEqual(suppressedMessages.length, 0);
						});
					}

					for (const directive of [
						"eslint-disable-line eqeqeq",
						"eslint-disable-next-line eqeqeq",
					]) {
						// eslint-disable-next-line no-loop-func -- No closures
						it(`should warn '// ${directive}' if 'noInlineConfig' was given.`, () => {
							const messages = linter.verify(`// ${directive}`, {
								linterOptions: {
									noInlineConfig: true,
								},
							});
							const suppressedMessages =
								linter.getSuppressedMessages();

							assert.deepStrictEqual(messages.length, 1);
							assert.deepStrictEqual(messages[0].fatal, void 0);
							assert.deepStrictEqual(messages[0].ruleId, null);
							assert.deepStrictEqual(messages[0].severity, 1);
							assert.deepStrictEqual(
								messages[0].message,
								`'// ${directive}' has no effect because you have 'noInlineConfig' setting in your config.`,
							);

							assert.strictEqual(suppressedMessages.length, 0);
						});
					}

					it("should not warn if 'noInlineConfig' and '--no-inline-config' were given.", () => {
						const messages = linter.verify(
							"/* globals foo */",
							{
								linterOptions: {
									noInlineConfig: true,
								},
							},
							{ allowInlineConfig: false },
						);
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.deepStrictEqual(messages.length, 0);
						assert.strictEqual(suppressedMessages.length, 0);
					});
				});

				describe("when evaluating code with comments to change config when allowInlineConfig is disabled", () => {
					it("should not report a violation", () => {
						const code = [
							"alert('test'); // eslint-disable-line no-alert",
						].join("\n");
						const config = {
							rules: {
								"no-alert": 1,
							},
						};

						const messages = linter.verify(code, config, {
							filename,
							allowInlineConfig: true,
						});
						const suppressedMessages =
							linter.getSuppressedMessages();

						assert.strictEqual(messages.length, 0);

						assert.strictEqual(suppressedMessages.length, 1);
						assert.strictEqual(
							suppressedMessages[0].ruleId,
							"no-alert",
						);
					});
				});
			});

			describe("config.noInlineConfig + options.allowInlineConfig", () => {
				it("should report both a rule violation and a warning about inline config", () => {
					const code = [
						"/* eslint-disable */ // <-- this should be inline config warning",
						"foo(); // <-- this should be no-undef error",
					].join("\n");
					const config = {
						rules: {
							"no-undef": 2,
						},
						linterOptions: {
							noInlineConfig: true,
						},
					};

					const messages = linter.verify(code, config, {
						filename,
						allowInlineConfig: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"'/* eslint-disable */' has no effect because you have 'noInlineConfig' setting in your config.",
							line: 1,
							column: 1,
							endLine: 1,
							endColumn: 21,
							severity: 1,
						},
						{
							ruleId: "no-undef",
							messageId: "undef",
							message: "'foo' is not defined.",
							line: 2,
							endLine: 2,
							column: 1,
							endColumn: 4,
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should report both a rule violation without warning about inline config when noInlineConfig is true and allowInlineConfig is false", () => {
					const code = [
						"/* eslint-disable */ // <-- this should be inline config warning",
						"foo(); // <-- this should be no-undef error",
					].join("\n");
					const config = {
						rules: {
							"no-undef": 2,
						},
						linterOptions: {
							noInlineConfig: true,
						},
					};

					const messages = linter.verify(code, config, {
						filename,
						allowInlineConfig: false,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.deepStrictEqual(messages, [
						{
							ruleId: "no-undef",
							messageId: "undef",
							message: "'foo' is not defined.",
							line: 2,
							endLine: 2,
							column: 1,
							endColumn: 4,
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should report both a rule violation without warning about inline config when both are false", () => {
					const code = [
						"/* eslint-disable */ // <-- this should be inline config warning",
						"foo(); // <-- this should be no-undef error",
					].join("\n");
					const config = {
						rules: {
							"no-undef": 2,
						},
						linterOptions: {
							noInlineConfig: false,
						},
					};

					const messages = linter.verify(code, config, {
						filename,
						allowInlineConfig: false,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.deepStrictEqual(messages, [
						{
							ruleId: "no-undef",
							messageId: "undef",
							message: "'foo' is not defined.",
							line: 2,
							endLine: 2,
							column: 1,
							endColumn: 4,
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should report one suppressed problem when noInlineConfig is false and allowInlineConfig is true", () => {
					const code = [
						"/* eslint-disable */ // <-- this should be inline config warning",
						"foo(); // <-- this should be no-undef error",
					].join("\n");
					const config = {
						rules: {
							"no-undef": 2,
						},
						linterOptions: {
							noInlineConfig: false,
						},
					};

					const messages = linter.verify(code, config, {
						filename,
						allowInlineConfig: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 1);
					assert.deepStrictEqual(suppressedMessages, [
						{
							ruleId: "no-undef",
							messageId: "undef",
							message: "'foo' is not defined.",
							line: 2,
							endLine: 2,
							column: 1,
							endColumn: 4,
							severity: 2,
							suppressions: [
								{
									justification: "",
									kind: "directive",
								},
							],
						},
					]);
				});
			});

			describe("reportUnusedDisableDirectives option", () => {
				it("reports problems for unused eslint-disable comments", () => {
					const messages = linter.verify(
						"/* eslint-disable */",
						{},
						{ reportUnusedDisableDirectives: true },
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-disable directive (no problems were reported).",
							line: 1,
							column: 1,
							fix: {
								range: [0, 20],
								text: " ",
							},
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("reports problems for unused eslint-disable comments (error)", () => {
					const messages = linter.verify(
						"/* eslint-disable */",
						{},
						{ reportUnusedDisableDirectives: "error" },
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-disable directive (no problems were reported).",
							line: 1,
							column: 1,
							fix: {
								range: [0, 20],
								text: " ",
							},
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("reports problems for unused eslint-disable comments (warn)", () => {
					const messages = linter.verify(
						"/* eslint-disable */",
						{},
						{ reportUnusedDisableDirectives: "warn" },
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-disable directive (no problems were reported).",
							line: 1,
							column: 1,
							fix: {
								range: [0, 20],
								text: " ",
							},
							severity: 1,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("reports problems for unused eslint-disable comments (in config) (boolean value, true)", () => {
					const messages = linter.verify("/* eslint-disable */", {
						linterOptions: {
							reportUnusedDisableDirectives: true,
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-disable directive (no problems were reported).",
							line: 1,
							column: 1,
							fix: {
								range: [0, 20],
								text: " ",
							},
							severity: 1,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("does not report problems for unused eslint-disable comments (in config) (boolean value, false)", () => {
					const messages = linter.verify("/* eslint-disable */", {
						linterOptions: {
							reportUnusedDisableDirectives: false,
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, []);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("does not report problems for unused eslint-disable comments (in config) (string value, off)", () => {
					const messages = linter.verify("/* eslint-disable */", {
						linterOptions: {
							reportUnusedDisableDirectives: "off",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, []);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("reports problems for unused eslint-disable comments (in config) (string value, error)", () => {
					const messages = linter.verify("/* eslint-disable */", {
						linterOptions: {
							reportUnusedDisableDirectives: "error",
						},
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-disable directive (no problems were reported).",
							line: 1,
							column: 1,
							fix: {
								range: [0, 20],
								text: " ",
							},
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("throws with invalid string for reportUnusedDisableDirectives in config", () => {
					assert.throws(
						() =>
							linter.verify("/* eslint-disable */", {
								linterOptions: {
									reportUnusedDisableDirectives: "foo",
								},
							}),
						'Key "linterOptions": Key "reportUnusedDisableDirectives": Expected one of: "error", "warn", "off", 0, 1, 2, or a boolean.',
					);
				});

				it("throws with invalid type for reportUnusedDisableDirectives in config", () => {
					assert.throws(
						() =>
							linter.verify("/* eslint-disable */", {
								linterOptions: {
									reportUnusedDisableDirectives: {},
								},
							}),
						'Key "linterOptions": Key "reportUnusedDisableDirectives": Expected one of: "error", "warn", "off", 0, 1, 2, or a boolean.',
					);
				});

				it("reports problems for partially unused eslint-disable comments (in config)", () => {
					const code =
						"alert('test'); // eslint-disable-line no-alert, no-redeclare";
					const config = {
						linterOptions: {
							reportUnusedDisableDirectives: "warn",
						},
						rules: {
							"no-alert": 1,
							"no-redeclare": 1,
						},
					};

					const messages = linter.verify(code, config, {
						filename,
						allowInlineConfig: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-disable directive (no problems were reported from 'no-redeclare').",
							line: 1,
							column: 16,
							fix: {
								range: [46, 60],
								text: "",
							},
							severity: 1,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-alert",
					);
				});

				it("reports problems for unused eslint-disable-next-line comments (in config)", () => {
					assert.deepStrictEqual(
						linter.verify("// eslint-disable-next-line", {
							linterOptions: {
								reportUnusedDisableDirectives: "warn",
							},
						}),
						[
							{
								ruleId: null,
								message:
									"Unused eslint-disable directive (no problems were reported).",
								line: 1,
								column: 1,
								fix: {
									range: [0, 27],
									text: " ",
								},
								severity: 1,
							},
						],
					);
				});

				it("reports problems for unused multiline eslint-disable-next-line comments (in config)", () => {
					assert.deepStrictEqual(
						linter.verify("/* \neslint-disable-next-line\n */", {
							linterOptions: {
								reportUnusedDisableDirectives: "warn",
							},
						}),
						[
							{
								ruleId: null,
								message:
									"Unused eslint-disable directive (no problems were reported).",
								line: 1,
								column: 1,
								fix: {
									range: [0, 32],
									text: " ",
								},
								severity: 1,
							},
						],
					);
				});

				it("reports problems for partially unused eslint-disable-next-line comments (in config)", () => {
					const code =
						"// eslint-disable-next-line no-alert, no-redeclare \nalert('test');";
					const config = {
						linterOptions: {
							reportUnusedDisableDirectives: "warn",
						},
						rules: {
							"no-alert": 1,
							"no-redeclare": 1,
						},
					};

					const messages = linter.verify(code, config, {
						filename,
						allowInlineConfig: true,
					});

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-disable directive (no problems were reported from 'no-redeclare').",
							line: 1,
							column: 1,
							fix: {
								range: [36, 50],
								text: "",
							},
							severity: 1,
						},
					]);
				});

				it("reports problems for partially unused multiline eslint-disable-next-line comments (in config)", () => {
					const code = `
                    /* eslint-disable-next-line no-alert, no-redeclare --
                     * Here's a very long description about why this configuration is necessary
                     * along with some additional information
                    **/
                    alert('test');
                    `;
					const config = {
						linterOptions: {
							reportUnusedDisableDirectives: "warn",
						},
						rules: {
							"no-alert": 1,
							"no-redeclare": 1,
						},
					};

					const messages = linter.verify(code, config, {
						filename,
						allowInlineConfig: true,
					});

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-disable directive (no problems were reported from 'no-redeclare').",
							line: 2,
							column: 21,
							fix: {
								range: [57, 71],
								text: "",
							},
							severity: 1,
						},
					]);
				});

				it("reports problems for unused eslint-enable comments", () => {
					const messages = linter.verify(
						"/* eslint-enable */",
						{},
						{ reportUnusedDisableDirectives: true },
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-enable directive (no matching eslint-disable directives were found).",
							line: 1,
							column: 1,
							fix: {
								range: [0, 19],
								text: " ",
							},
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("reports problems for unused eslint-enable comments with ruleId", () => {
					const messages = linter.verify(
						"/* eslint-enable no-alert */",
						{},
						{ reportUnusedDisableDirectives: true },
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-enable directive (no matching eslint-disable directives were found for 'no-alert').",
							line: 1,
							column: 1,
							fix: {
								range: [0, 28],
								text: " ",
							},
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("reports problems for unused eslint-enable comments with mismatch ruleId", () => {
					const code = [
						"/* eslint-disable no-alert */",
						'alert("test");',
						"/* eslint-enable no-console */",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 2,
						},
					};
					const messages = linter.verify(code, config, {
						reportUnusedDisableDirectives: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-enable directive (no matching eslint-disable directives were found for 'no-console').",
							line: 3,
							column: 1,
							fix: {
								range: [45, 75],
								text: " ",
							},
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 1);
				});

				it("reports problems for unused eslint-enable comments with used eslint-enable comments", () => {
					const code = [
						"/* eslint-disable no-alert -- j1 */",
						'alert("test");',
						"/* eslint-disable no-alert -- j2 */",
						'alert("test");',
						"/* eslint-enable no-alert -- j3 */",
						"/* eslint-enable -- j4 */",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 2,
						},
					};
					const messages = linter.verify(code, config, {
						reportUnusedDisableDirectives: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-enable directive (no matching eslint-disable directives were found).",
							line: 6,
							column: 1,
							fix: {
								range: [137, 162],
								text: " ",
							},
							severity: 2,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].suppressions.length,
						1,
					);
					assert.strictEqual(
						suppressedMessages[1].suppressions.length,
						2,
					);
				});

				it("reports problems for multiple eslint-enable comments with same ruleId", () => {
					const code = [
						"/* eslint-disable no-alert -- j1 */",
						'alert("test"); //',
						"/* eslint-enable no-alert -- j2 */",
						"/* eslint-enable no-alert -- j3 */",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 2,
						},
					};
					const messages = linter.verify(code, config, {
						reportUnusedDisableDirectives: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].line, 4);
					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].suppressions.length,
						1,
					);
				});

				it("reports problems for multiple eslint-enable comments without ruleId (Rule is already enabled)", () => {
					const code = [
						"/* eslint-disable no-alert -- j1 */",
						'alert("test"); //',
						"/* eslint-enable no-alert -- j2 */",
						"/* eslint-enable -- j3 */",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 2,
						},
					};
					const messages = linter.verify(code, config, {
						reportUnusedDisableDirectives: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].line, 4);
					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].suppressions.length,
						1,
					);
				});

				it("reports problems for multiple eslint-enable comments with ruleId (Rule is already enabled by eslint-enable comments without ruleId)", () => {
					const code = [
						"/* eslint-disable no-alert -- j1 */",
						'alert("test"); //',
						"/* eslint-enable -- j3 */",
						"/* eslint-enable no-alert -- j2 */",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 2,
						},
					};
					const messages = linter.verify(code, config, {
						reportUnusedDisableDirectives: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].line, 4);
					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].suppressions.length,
						1,
					);
				});

				it("reports problems for eslint-enable comments without ruleId (Two rules are already enabled)", () => {
					const code = [
						"/* eslint-disable no-alert, no-console -- j1 */",
						'alert("test"); //',
						'console.log("test"); //',
						"/* eslint-enable no-alert -- j2 */",
						"/* eslint-enable no-console -- j3 */",
						"/* eslint-enable -- j4 */",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 2,
							"no-console": 2,
						},
					};
					const messages = linter.verify(code, config, {
						reportUnusedDisableDirectives: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].line, 6);
					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].suppressions.length,
						1,
					);
					assert.strictEqual(
						suppressedMessages[1].suppressions.length,
						1,
					);
				});

				it("reports problems for multiple eslint-enable comments with ruleId (Two rules are already enabled by eslint-enable comments without ruleId)", () => {
					const code = [
						"/* eslint-disable no-alert, no-console -- j1 */",
						'alert("test"); //',
						'console.log("test"); //',
						"/* eslint-enable -- j2 */",
						"/* eslint-enable no-console -- j3 */",
						"/* eslint-enable no-alert -- j4 */",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 2,
							"no-console": 2,
						},
					};
					const messages = linter.verify(code, config, {
						reportUnusedDisableDirectives: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].line, 5);
					assert.strictEqual(messages[1].line, 6);
					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].suppressions.length,
						1,
					);
					assert.strictEqual(
						suppressedMessages[1].suppressions.length,
						1,
					);
				});

				it("reports problems for multiple eslint-enable comments", () => {
					const code = [
						"/* eslint-disable no-alert, no-console -- j1 */",
						'alert("test"); //',
						'console.log("test"); //',
						"/* eslint-enable no-console -- j2 */",
						"/* eslint-enable -- j3 */",
						"/* eslint-enable no-alert -- j4 */",
						"/* eslint-enable -- j5 */",
					].join("\n");
					const config = {
						rules: {
							"no-alert": 2,
							"no-console": 2,
						},
					};
					const messages = linter.verify(code, config, {
						reportUnusedDisableDirectives: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].line, 6);
					assert.strictEqual(messages[1].line, 7);
					assert.strictEqual(suppressedMessages.length, 2);
					assert.strictEqual(
						suppressedMessages[0].suppressions.length,
						1,
					);
					assert.strictEqual(
						suppressedMessages[1].suppressions.length,
						1,
					);
				});

				it("reports problems for unused eslint-disable comments (warn, explicitly set)", () => {
					const messages = linter.verify(
						"/* eslint-disable */",
						{},
						{ reportUnusedDisableDirectives: "warn" },
					);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-disable directive (no problems were reported).",
							line: 1,
							column: 1,
							fix: {
								range: [0, 20],
								text: " ",
							},
							severity: 1,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("reports problems for unused eslint-disable comments (warn by default)", () => {
					const messages = linter.verify("/* eslint-disable */", {});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.deepStrictEqual(messages, [
						{
							ruleId: null,
							message:
								"Unused eslint-disable directive (no problems were reported).",
							line: 1,
							column: 1,
							fix: {
								range: [0, 20],
								text: " ",
							},
							severity: 1,
						},
					]);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("reports no problems for no-fallthrough despite comment pattern match", () => {
					const code =
						"switch (foo) { case 0: a(); \n// eslint-disable-next-line no-fallthrough\n case 1: }";
					const config = {
						linterOptions: {
							reportUnusedDisableDirectives: true,
						},
						rules: {
							"no-fallthrough": 2,
						},
					};

					const messages = linter.verify(code, config, {
						filename,
						allowInlineConfig: true,
					});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);

					assert.strictEqual(suppressedMessages.length, 1);
					assert.strictEqual(
						suppressedMessages[0].ruleId,
						"no-fallthrough",
					);
				});

				describe("autofix", () => {
					const alwaysReportsRule = {
						create(context) {
							return {
								Program(node) {
									context.report({
										message: "bad code",
										loc: node.loc.end,
									});
								},
								"Identifier[name=bad]"(node) {
									context.report({
										message: "bad id",
										loc: node.loc,
									});
								},
							};
						},
					};

					const neverReportsRule = {
						create() {
							return {};
						},
					};

					const ruleCount = 3;
					const usedRules = Array.from(
						{ length: ruleCount },
						(_, index) => `used${index ? `-${index}` : ""}`, // "used", "used-1", "used-2"
					);
					const unusedRules = usedRules.map(name => `un${name}`); // "unused", "unused-1", "unused-2"

					const config = {
						plugins: {
							test: {
								rules: {},
							},
						},
						linterOptions: {
							reportUnusedDisableDirectives: "warn",
						},
						rules: {
							...Object.fromEntries(
								usedRules.map(name => [
									`test/${name}`,
									"error",
								]),
							),
							...Object.fromEntries(
								unusedRules.map(name => [
									`test/${name}`,
									"error",
								]),
							),
						},
					};

					beforeEach(() => {
						config.plugins.test.rules = {
							...Object.fromEntries(
								usedRules.map(name => [
									name,
									alwaysReportsRule,
								]),
							),
							...Object.fromEntries(
								unusedRules.map(name => [
									name,
									neverReportsRule,
								]),
							),
						};
					});

					const tests = [
						//-----------------------------------------------
						// Removing the entire comment
						//-----------------------------------------------

						{
							code: "// eslint-disable-line test/unused",
							output: " ",
						},
						{
							code: "foo// eslint-disable-line test/unused",
							output: "foo ",
						},
						{
							code: "// eslint-disable-line ,test/unused,",
							output: " ",
						},
						{
							code: "// eslint-disable-line test/unused-1, test/unused-2",
							output: " ",
						},
						{
							code: "// eslint-disable-line ,test/unused-1,, test/unused-2,, -- comment",
							output: " ",
						},
						{
							code: "// eslint-disable-next-line test/unused\n",
							output: " \n",
						},
						{
							code: "// eslint-disable-next-line test/unused\nfoo",
							output: " \nfoo",
						},
						{
							code: "/* eslint-disable \ntest/unused\n*/",
							output: " ",
						},
						{
							code: "/* eslint-enable \ntest/unused\n*/",
							output: " ",
						},

						//-----------------------------------------------
						// Removing only individual rules
						//-----------------------------------------------

						// content before the first rule should not be changed
						{
							code: "//eslint-disable-line test/unused, test/used",
							output: "//eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/unused, test/used",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "//  eslint-disable-line test/unused, test/used",
							output: "//  eslint-disable-line test/used",
						},
						{
							code: "/*\neslint-disable test/unused, test/used*/",
							output: "/*\neslint-disable test/used*/",
						},
						{
							code: "/*\n eslint-disable test/unused, test/used*/",
							output: "/*\n eslint-disable test/used*/",
						},
						{
							code: "/*\r\neslint-disable test/unused, test/used*/",
							output: "/*\r\neslint-disable test/used*/",
						},
						{
							code: "/*\u2028eslint-disable test/unused, test/used*/",
							output: "/*\u2028eslint-disable test/used*/",
						},
						{
							code: "/*\u00A0eslint-disable test/unused, test/used*/",
							output: "/*\u00A0eslint-disable test/used*/",
						},
						{
							code: "/* eslint-disable test/used */ bad /*\neslint-enable test/unused, test/used*/",
							output: "/* eslint-disable test/used */ bad /*\neslint-enable test/used*/",
						},
						{
							code: "/* eslint-disable test/used */ bad /*\n eslint-enable test/unused, test/used*/",
							output: "/* eslint-disable test/used */ bad /*\n eslint-enable test/used*/",
						},
						{
							code: "/* eslint-disable test/used */ bad /*\r\neslint-enable test/unused, test/used*/",
							output: "/* eslint-disable test/used */ bad /*\r\neslint-enable test/used*/",
						},
						{
							code: "/* eslint-disable test/used */ bad /*\u2028eslint-enable test/unused, test/used*/",
							output: "/* eslint-disable test/used */ bad /*\u2028eslint-enable test/used*/",
						},
						{
							code: "/* eslint-disable test/used */ bad /*\u00A0eslint-enable test/unused, test/used*/",
							output: "/* eslint-disable test/used */ bad /*\u00A0eslint-enable test/used*/",
						},
						{
							code: "// eslint-disable-line  test/unused, test/used",
							output: "// eslint-disable-line  test/used",
						},
						{
							code: "/* eslint-disable\ntest/unused, test/used*/",
							output: "/* eslint-disable\ntest/used*/",
						},
						{
							code: "/* eslint-disable\n test/unused, test/used*/",
							output: "/* eslint-disable\n test/used*/",
						},
						{
							code: "/* eslint-disable\r\ntest/unused, test/used*/",
							output: "/* eslint-disable\r\ntest/used*/",
						},
						{
							code: "/* eslint-disable\u2028test/unused, test/used*/",
							output: "/* eslint-disable\u2028test/used*/",
						},
						{
							code: "/* eslint-disable\u00A0test/unused, test/used*/",
							output: "/* eslint-disable\u00A0test/used*/",
						},

						// when removing the first rule, the comma and all whitespace up to the next rule (or next lone comma) should also be removed
						{
							code: "// eslint-disable-line test/unused,test/used",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/unused, test/used",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/unused , test/used",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/unused,  test/used",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/unused  ,test/used",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "/* eslint-disable test/unused\n,\ntest/used */",
							output: "/* eslint-disable test/used */",
						},
						{
							code: "/* eslint-disable test/unused \n \n,\n\n test/used */",
							output: "/* eslint-disable test/used */",
						},
						{
							code: "/* eslint-disable test/unused\u2028,\u2028test/used */",
							output: "/* eslint-disable test/used */",
						},
						{
							code: "/* eslint-disable test/used */ bad /* eslint-enable test/unused\n,\ntest/used */",
							output: "/* eslint-disable test/used */ bad /* eslint-enable test/used */",
						},
						{
							code: "/* eslint-disable test/used */ bad /* eslint-enable test/unused \n \n,\n\n test/used */",
							output: "/* eslint-disable test/used */ bad /* eslint-enable test/used */",
						},
						{
							code: "/* eslint-disable test/used */ bad /* eslint-enable test/unused\u2028,\u2028test/used */",
							output: "/* eslint-disable test/used */ bad /* eslint-enable test/used */",
						},
						{
							code: "// eslint-disable-line test/unused\u00A0,\u00A0test/used",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/unused,,test/used",
							output: "// eslint-disable-line ,test/used",
						},
						{
							code: "// eslint-disable-line test/unused, ,test/used",
							output: "// eslint-disable-line ,test/used",
						},
						{
							code: "// eslint-disable-line test/unused,, test/used",
							output: "// eslint-disable-line , test/used",
						},
						{
							code: "// eslint-disable-line test/unused,test/used ",
							output: "// eslint-disable-line test/used ",
						},
						{
							code: "// eslint-disable-next-line test/unused,test/used\n",
							output: "// eslint-disable-next-line test/used\n",
						},

						// when removing a rule in the middle, one comma and all whitespace between commas should also be removed
						{
							code: "// eslint-disable-line test/used-1,test/unused,test/used-2",
							output: "// eslint-disable-line test/used-1,test/used-2",
						},
						{
							code: "// eslint-disable-line test/used-1, test/unused,test/used-2",
							output: "// eslint-disable-line test/used-1,test/used-2",
						},
						{
							code: "// eslint-disable-line test/used-1,test/unused ,test/used-2",
							output: "// eslint-disable-line test/used-1,test/used-2",
						},
						{
							code: "// eslint-disable-line test/used-1,  test/unused  ,test/used-2",
							output: "// eslint-disable-line test/used-1,test/used-2",
						},
						{
							code: "/* eslint-disable test/used-1,\ntest/unused\n,test/used-2 */",
							output: "/* eslint-disable test/used-1,test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1,\n\n test/unused \n \n ,test/used-2 */",
							output: "/* eslint-disable test/used-1,test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1,\u2028test/unused\u2028,test/used-2 */",
							output: "/* eslint-disable test/used-1,test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,\ntest/unused\n,test/used-2 */",
							output: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,\n\n test/unused \n \n ,test/used-2 */",
							output: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,\u2028test/unused\u2028,test/used-2 */",
							output: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,test/used-2 */",
						},
						{
							code: "// eslint-disable-line test/used-1,\u00A0test/unused\u00A0,test/used-2",
							output: "// eslint-disable-line test/used-1,test/used-2",
						},

						// when removing a rule in the middle, content around commas should not be changed
						{
							code: "// eslint-disable-line test/used-1, test/unused ,test/used-2",
							output: "// eslint-disable-line test/used-1,test/used-2",
						},
						{
							code: "// eslint-disable-line test/used-1,test/unused, test/used-2",
							output: "// eslint-disable-line test/used-1, test/used-2",
						},
						{
							code: "// eslint-disable-line test/used-1 ,test/unused,test/used-2",
							output: "// eslint-disable-line test/used-1 ,test/used-2",
						},
						{
							code: "// eslint-disable-line test/used-1 ,test/unused, test/used-2",
							output: "// eslint-disable-line test/used-1 , test/used-2",
						},
						{
							code: "// eslint-disable-line test/used-1  , test/unused ,  test/used-2",
							output: "// eslint-disable-line test/used-1  ,  test/used-2",
						},
						{
							code: "/* eslint-disable test/used-1\n,test/unused,\ntest/used-2 */",
							output: "/* eslint-disable test/used-1\n,\ntest/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1\u2028,test/unused,\u2028test/used-2 */",
							output: "/* eslint-disable test/used-1\u2028,\u2028test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1\n,test/unused,\ntest/used-2 */",
							output: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1\n,\ntest/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1\u2028,test/unused,\u2028test/used-2 */",
							output: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1\u2028,\u2028test/used-2 */",
						},
						{
							code: "// eslint-disable-line test/used-1\u00A0,test/unused,\u00A0test/used-2",
							output: "// eslint-disable-line test/used-1\u00A0,\u00A0test/used-2",
						},
						{
							code: "// eslint-disable-line , test/unused ,test/used",
							output: "// eslint-disable-line ,test/used",
						},
						{
							code: "/* eslint-disable\n, test/unused ,test/used */",
							output: "/* eslint-disable\n,test/used */",
						},
						{
							code: "/* eslint-disable test/used-1,\n,test/unused,test/used-2 */",
							output: "/* eslint-disable test/used-1,\n,test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1,test/unused,\n,test/used-2 */",
							output: "/* eslint-disable test/used-1,\n,test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1,\n,test/unused,\n,test/used-2 */",
							output: "/* eslint-disable test/used-1,\n,\n,test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,\n,test/unused,test/used-2 */",
							output: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,\n,test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,test/unused,\n,test/used-2 */",
							output: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,\n,test/used-2 */",
						},
						{
							code: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,\n,test/unused,\n,test/used-2 */",
							output: "/* eslint-disable test/used-1, test/used-2 */ bad /* eslint-enable test/used-1,\n,\n,test/used-2 */",
						},
						{
							code: "// eslint-disable-line test/used, test/unused,",
							output: "// eslint-disable-line test/used,",
						},
						{
							code: "// eslint-disable-next-line test/used, test/unused,\n",
							output: "// eslint-disable-next-line test/used,\n",
						},
						{
							code: "// eslint-disable-line test/used, test/unused, ",
							output: "// eslint-disable-line test/used, ",
						},
						{
							code: "// eslint-disable-line test/used, test/unused, -- comment",
							output: "// eslint-disable-line test/used, -- comment",
						},
						{
							code: "/* eslint-disable test/used, test/unused,\n*/",
							output: "/* eslint-disable test/used,\n*/",
						},
						{
							code: "/* eslint-disable test/used */ bad /* eslint-enable test/used, test/unused,\n*/",
							output: "/* eslint-disable test/used */ bad /* eslint-enable test/used,\n*/",
						},

						// when removing the last rule, the comma and all whitespace up to the previous rule (or previous lone comma) should also be removed
						{
							code: "// eslint-disable-line test/used,test/unused",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/used, test/unused",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/used ,test/unused",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/used , test/unused",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/used,  test/unused",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/used  ,test/unused",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "/* eslint-disable test/used\n,\ntest/unused */",
							output: "/* eslint-disable test/used */",
						},
						{
							code: "/* eslint-disable test/used \n \n,\n\n test/unused */",
							output: "/* eslint-disable test/used */",
						},
						{
							code: "/* eslint-disable test/used\u2028,\u2028test/unused */",
							output: "/* eslint-disable test/used */",
						},
						{
							code: "/* eslint-disable test/used */ bad /* eslint-enable test/used\n,\ntest/unused */",
							output: "/* eslint-disable test/used */ bad /* eslint-enable test/used */",
						},
						{
							code: "/* eslint-disable test/used */ bad /* eslint-enable test/used \n \n,\n\n test/unused */",
							output: "/* eslint-disable test/used */ bad /* eslint-enable test/used */",
						},
						{
							code: "/* eslint-disable test/used */ bad /* eslint-enable test/used\u2028,\u2028test/unused */",
							output: "/* eslint-disable test/used */ bad /* eslint-enable test/used */",
						},
						{
							code: "// eslint-disable-line test/used\u00A0,\u00A0test/unused",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/used,,test/unused",
							output: "// eslint-disable-line test/used,",
						},
						{
							code: "// eslint-disable-line test/used, ,test/unused",
							output: "// eslint-disable-line test/used,",
						},
						{
							code: "/* eslint-disable test/used,\n,test/unused */",
							output: "/* eslint-disable test/used, */",
						},
						{
							code: "/* eslint-disable test/used\n, ,test/unused */",
							output: "/* eslint-disable test/used\n, */",
						},
						{
							code: "/* eslint-disable test/used */ bad /* eslint-enable test/used,\n,test/unused */",
							output: "/* eslint-disable test/used */ bad /* eslint-enable test/used, */",
						},
						{
							code: "/* eslint-disable test/used */ bad /* eslint-enable test/used\n, ,test/unused */",
							output: "/* eslint-disable test/used */ bad /* eslint-enable test/used\n, */",
						},

						// content after the last rule should not be changed
						{
							code: "// eslint-disable-line test/used,test/unused",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/used,test/unused ",
							output: "// eslint-disable-line test/used ",
						},
						{
							code: "// eslint-disable-line test/used,test/unused  ",
							output: "// eslint-disable-line test/used  ",
						},
						{
							code: "// eslint-disable-line test/used,test/unused -- comment",
							output: "// eslint-disable-line test/used -- comment",
						},
						{
							code: "// eslint-disable-next-line test/used,test/unused\n",
							output: "// eslint-disable-next-line test/used\n",
						},
						{
							code: "// eslint-disable-next-line test/used,test/unused \n",
							output: "// eslint-disable-next-line test/used \n",
						},
						{
							code: "/* eslint-disable test/used,test/unused\u2028*/",
							output: "/* eslint-disable test/used\u2028*/",
						},
						{
							code: "/* eslint-disable test/used */ bad /* eslint-enable test/used,test/unused\u2028*/",
							output: "/* eslint-disable test/used */ bad /* eslint-enable test/used\u2028*/",
						},
						{
							code: "// eslint-disable-line test/used,test/unused\u00A0",
							output: "// eslint-disable-line test/used\u00A0",
						},

						// multiply rules to remove
						{
							code: "// eslint-disable-line test/used, test/unused-1, test/unused-2",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/unused-1, test/used, test/unused-2",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/unused-1, test/unused-2, test/used",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/used-1, test/unused-1, test/used-2, test/unused-2",
							output: "// eslint-disable-line test/used-1, test/used-2",
						},
						{
							code: "// eslint-disable-line test/unused-1, test/used-1, test/unused-2, test/used-2",
							output: "// eslint-disable-line test/used-1, test/used-2",
						},
						{
							code: `
                        /* eslint-disable test/unused-1,
                           test/used-1,
                           test/unused-2,
                           test/used-2
                        */
                    `,
							output: `
                        /* eslint-disable test/used-1,
                           test/used-2
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable
                               test/unused-1,
                               test/used-1,
                               test/unused-2,
                               test/used-2
                        */
                    `,
							output: `
                        /* eslint-disable
                               test/used-1,
                               test/used-2
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable
                               test/used-1,
                               test/unused-1,
                               test/used-2,
                               test/unused-2
                        */
                    `,
							output: `
                        /* eslint-disable
                               test/used-1,
                               test/used-2
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable
                               test/used-1,
                               test/unused-1,
                               test/used-2,
                               test/unused-2,
                        */
                    `,
							output: `
                        /* eslint-disable
                               test/used-1,
                               test/used-2,
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable
                               ,test/unused-1
                               ,test/used-1
                               ,test/unused-2
                               ,test/used-2
                        */
                    `,
							output: `
                        /* eslint-disable
                               ,test/used-1
                               ,test/used-2
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable
                               ,test/used-1
                               ,test/unused-1
                               ,test/used-2
                               ,test/unused-2
                        */
                    `,
							output: `
                        /* eslint-disable
                               ,test/used-1
                               ,test/used-2
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable
                               test/used-1,
                               test/unused-1,
                               test/used-2,
                               test/unused-2

                               -- comment
                        */
                    `,
							output: `
                        /* eslint-disable
                               test/used-1,
                               test/used-2

                               -- comment
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable test/unused-1,
                           test/used-1,
                           test/unused-2,
                           test/used-2
                        */
                    `,
							output: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable test/used-1,
                           test/used-2
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               test/unused-1,
                               test/used-1,
                               test/unused-2,
                               test/used-2
                        */
                    `,
							output: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               test/used-1,
                               test/used-2
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               test/used-1,
                               test/unused-1,
                               test/used-2,
                               test/unused-2
                        */
                    `,
							output: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               test/used-1,
                               test/used-2
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               test/used-1,
                               test/unused-1,
                               test/used-2,
                               test/unused-2,
                        */
                    `,
							output: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               test/used-1,
                               test/used-2,
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               ,test/unused-1
                               ,test/used-1
                               ,test/unused-2
                               ,test/used-2
                        */
                    `,
							output: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               ,test/used-1
                               ,test/used-2
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               ,test/used-1
                               ,test/unused-1
                               ,test/used-2
                               ,test/unused-2
                        */
                    `,
							output: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               ,test/used-1
                               ,test/used-2
                        */
                    `,
						},
						{
							code: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               test/used-1,
                               test/unused-1,
                               test/used-2,
                               test/unused-2

                               -- comment
                        */
                    `,
							output: `
                        /* eslint-disable test/used-1, test/used-2 */
                        bad
                        /* eslint-enable
                               test/used-1,
                               test/used-2

                               -- comment
                        */
                    `,
						},

						// duplicates in the list
						{
							code: "// eslint-disable-line test/unused, test/unused, test/used",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/unused, test/used, test/unused",
							output: "// eslint-disable-line test/used",
						},
						{
							code: "// eslint-disable-line test/used, test/unused, test/unused, test/used",
							output: "// eslint-disable-line test/used, test/used",
						},
					];

					for (const { code, output } of tests) {
						// eslint-disable-next-line no-loop-func -- `linter` is getting updated in beforeEach()
						it(code, () => {
							assert.strictEqual(
								linter.verifyAndFix(code, config).output,
								output,
							);
						});

						// Test for quoted rule names
						for (const testcaseForLiteral of [
							{
								code: code.replace(/(test\/[\w-]+)/gu, '"$1"'),
								output: output.replace(
									/(test\/[\w-]+)/gu,
									'"$1"',
								),
							},
							{
								code: code.replace(/(test\/[\w-]+)/gu, "'$1'"),
								output: output.replace(
									/(test\/[\w-]+)/gu,
									"'$1'",
								),
							},
						]) {
							// eslint-disable-next-line no-loop-func -- `linter` is getting updated in beforeEach()
							it(testcaseForLiteral.code, () => {
								assert.strictEqual(
									linter.verifyAndFix(
										testcaseForLiteral.code,
										config,
									).output,
									testcaseForLiteral.output,
								);
							});
						}
					}
				});
			});

			describe("eslint-env comments", () => {
				it("should produce an error", () => {
					const code =
						"/* eslint-env\nes6 */\nfoo/*eslint-env node -- TEST eslint-env*/,bar";
					const messages = linter.verify(code);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 2);
					assert.strictEqual(messages[0].ruleId, null);
					assert.strictEqual(messages[0].severity, 2);
					assert.strictEqual(messages[0].fatal, true);
					assert.strictEqual(messages[0].line, 1);
					assert.strictEqual(messages[0].column, 1);
					assert.strictEqual(messages[0].endLine, 2);
					assert.strictEqual(messages[0].endColumn, 7);
					assert.strictEqual(messages[1].ruleId, null);
					assert.strictEqual(messages[1].severity, 2);
					assert.strictEqual(messages[1].fatal, true);
					assert.strictEqual(messages[1].line, 3);
					assert.strictEqual(messages[1].column, 4);
					assert.strictEqual(messages[1].endLine, 3);
					assert.strictEqual(messages[1].endColumn, 42);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should be ignored in inline comments", () => {
					const code = "it('Test', () => {}); // eslint-env mocha";
					const messages = linter.verify(code);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 0);
					assert.strictEqual(suppressedMessages.length, 0);
				});
			});
		});

		describe("Default Global Variables", () => {
			const code = "x";

			it("builtin global variables should be available in the global scope", () => {
				let spy;
				const config = {
					plugins: {
						test: {
							rules: {
								checker: {
									create(context) {
										spy = sinon.spy(node => {
											const scope =
												context.sourceCode.getScope(
													node,
												);

											assert.notStrictEqual(
												getVariable(scope, "Object"),
												null,
											);
											assert.notStrictEqual(
												getVariable(scope, "Array"),
												null,
											);
											assert.notStrictEqual(
												getVariable(scope, "undefined"),
												null,
											);
										});

										return { Program: spy };
									},
								},
							},
						},
					},
					languageOptions: {
						ecmaVersion: 5,
						sourceType: "script",
					},
					rules: {
						"test/checker": "error",
					},
				};

				linter.verify(code, config);
				assert(spy && spy.calledOnce, "Rule should have been called.");
			});

			it("ES6 global variables should be available by default", () => {
				let spy;
				const config = {
					plugins: {
						test: {
							rules: {
								checker: {
									create(context) {
										spy = sinon.spy(node => {
											const scope =
												context.sourceCode.getScope(
													node,
												);

											assert.notStrictEqual(
												getVariable(scope, "Promise"),
												null,
											);
											assert.notStrictEqual(
												getVariable(scope, "Symbol"),
												null,
											);
											assert.notStrictEqual(
												getVariable(scope, "WeakMap"),
												null,
											);
										});

										return { Program: spy };
									},
								},
							},
						},
					},
					languageOptions: {
						sourceType: "script",
					},
					rules: {
						"test/checker": "error",
					},
				};

				linter.verify(code, config);
				assert(spy && spy.calledOnce);
			});
		});

		describe("Suggestions", () => {
			it("provides suggestion information for tools to use", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								"rule-with-suggestions": {
									meta: { hasSuggestions: true },
									create: context => ({
										Program(node) {
											context.report({
												node,
												message: "Incorrect spacing",
												suggest: [
													{
														desc: "Insert space at the beginning",
														fix: fixer =>
															fixer.insertTextBefore(
																node,
																" ",
															),
													},
													{
														desc: "Insert space at the end",
														fix: fixer =>
															fixer.insertTextAfter(
																node,
																" ",
															),
													},
												],
											});
										},
									}),
								},
							},
						},
					},
					rules: {
						"test/rule-with-suggestions": "error",
					},
				};

				const messages = linter.verify("var a = 1;", config);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.deepStrictEqual(messages[0].suggestions, [
					{
						desc: "Insert space at the beginning",
						fix: {
							range: [0, 0],
							text: " ",
						},
					},
					{
						desc: "Insert space at the end",
						fix: {
							range: [10, 10],
							text: " ",
						},
					},
				]);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("supports messageIds for suggestions", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								"rule-with-suggestions": {
									meta: {
										messages: {
											suggestion1:
												"Insert space at the beginning",
											suggestion2:
												"Insert space at the end",
										},
										hasSuggestions: true,
									},
									create: context => ({
										Program(node) {
											context.report({
												node,
												message: "Incorrect spacing",
												suggest: [
													{
														messageId:
															"suggestion1",
														fix: fixer =>
															fixer.insertTextBefore(
																node,
																" ",
															),
													},
													{
														messageId:
															"suggestion2",
														fix: fixer =>
															fixer.insertTextAfter(
																node,
																" ",
															),
													},
												],
											});
										},
									}),
								},
							},
						},
					},
					rules: {
						"test/rule-with-suggestions": "error",
					},
				};

				const messages = linter.verify("var a = 1;", config);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.deepStrictEqual(messages[0].suggestions, [
					{
						messageId: "suggestion1",
						desc: "Insert space at the beginning",
						fix: {
							range: [0, 0],
							text: " ",
						},
					},
					{
						messageId: "suggestion2",
						desc: "Insert space at the end",
						fix: {
							range: [10, 10],
							text: " ",
						},
					},
				]);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should throw an error if suggestion is passed but `meta.hasSuggestions` property is not enabled", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								"rule-with-suggestions": {
									meta: { docs: {}, schema: [] },
									create: context => ({
										Program(node) {
											context.report({
												node,
												message: "hello world",
												suggest: [
													{
														desc: "convert to foo",
														fix: fixer =>
															fixer.insertTextBefore(
																node,
																" ",
															),
													},
												],
											});
										},
									}),
								},
							},
						},
					},
					rules: {
						"test/rule-with-suggestions": "error",
					},
				};

				assert.throws(() => {
					linter.verify("0", config);
				}, "Rules with suggestions must set the `meta.hasSuggestions` property to `true`.");
			});

			it("should throw an error if suggestion is passed but `meta.hasSuggestions` property is not enabled and the rule has the obsolete `meta.docs.suggestion` property", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								"rule-with-meta-docs-suggestion": {
									meta: {
										docs: { suggestion: true },
										schema: [],
									},
									create: context => ({
										Program(node) {
											context.report({
												node,
												message: "hello world",
												suggest: [
													{
														desc: "convert to foo",
														fix: fixer =>
															fixer.insertTextBefore(
																node,
																" ",
															),
													},
												],
											});
										},
									}),
								},
							},
						},
					},
					rules: {
						"test/rule-with-meta-docs-suggestion": "error",
					},
				};

				assert.throws(() => {
					linter.verify("0", config);
				}, "Rules with suggestions must set the `meta.hasSuggestions` property to `true`. `meta.docs.suggestion` is ignored by ESLint.");
			});
		});

		describe("Error Conditions", () => {
			describe("when evaluating broken code", () => {
				const code = BROKEN_TEST_CODE;

				it("should report a violation with a useful parse error prefix", () => {
					const messages = linter.verify(code);
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].severity, 2);
					assert.isNull(messages[0].ruleId);
					assert.strictEqual(messages[0].line, 1);
					assert.strictEqual(messages[0].column, 4);
					assert.isTrue(messages[0].fatal);
					assert.match(messages[0].message, /^Parsing error:/u);

					assert.strictEqual(suppressedMessages.length, 0);
				});

				it("should report source code where the issue is present", () => {
					const inValidCode = [
						"var x = 20;",
						"if (x ==4 {",
						"    x++;",
						"}",
					];
					const messages = linter.verify(inValidCode.join("\n"), {});
					const suppressedMessages = linter.getSuppressedMessages();

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].severity, 2);
					assert.isTrue(messages[0].fatal);
					assert.match(messages[0].message, /^Parsing error:/u);

					assert.strictEqual(suppressedMessages.length, 0);
				});
			});

			describe("when using a rule which has been replaced", () => {
				const code = TEST_CODE;

				it("should report the new rule", () => {
					assert.throws(() => {
						linter.verify(code, {
							rules: { "no-comma-dangle": 2 },
						});
					}, /Key "rules": Key "no-comma-dangle": Rule "no-comma-dangle" was removed and replaced by "comma-dangle"/u);
				});
			});
		});

		it("should default to flat config mode when a config isn't passed", () => {
			// eslint-env should not be honored and should produce an error
			const messages = linter.verify(
				"/*eslint no-undef:error*//*eslint-env browser*/\nwindow;",
			);
			const suppressedMessages = linter.getSuppressedMessages();

			assert.strictEqual(messages.length, 2);
			assert.strictEqual(messages[0].ruleId, null);
			assert.strictEqual(messages[0].severity, 2);
			assert.strictEqual(messages[0].fatal, true);
			assert.strictEqual(messages[0].line, 1);
			assert.strictEqual(messages[0].column, 26);
			assert.strictEqual(messages[1].ruleId, "no-undef");
			assert.strictEqual(messages[1].severity, 2);
			assert.strictEqual(messages[1].line, 2);
			assert.strictEqual(messages[1].column, 1);

			assert.strictEqual(suppressedMessages.length, 0);
		});

		describe("Passing SourceCode", () => {
			it("should verify a SourceCode object created with the constructor", () => {
				const text = "var foo = bar;";
				const sourceCode = new SourceCode({
					text,
					ast: espree.parse(text, {
						loc: true,
						range: true,
						tokens: true,
						comment: true,
					}),
				});
				const messages = linter.verify(sourceCode, {
					rules: { "no-undef": "error" },
				});
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(
					messages[0].message,
					"'bar' is not defined.",
				);
				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should ensure that SourceCode properties are copied over during linting", () => {
				const text = "var foo = bar;";
				const sourceCode = new SourceCode({
					text,
					ast: espree.parse(text, {
						loc: true,
						range: true,
						tokens: true,
						comment: true,
					}),
					hasBOM: true,
				});

				linter.verify(sourceCode, { rules: { "no-undef": "error" } });
				const resultSourceCode = linter.getSourceCode();

				assert.strictEqual(resultSourceCode.text, text);
				assert.strictEqual(resultSourceCode.ast, sourceCode.ast);
				assert.strictEqual(resultSourceCode.hasBOM, true);
			});
		});
	});

	describe("getSourceCode()", () => {
		const code = TEST_CODE;

		it("should retrieve SourceCode object after reset", () => {
			linter.verify(code, {}, filename);

			const sourceCode = linter.getSourceCode();

			assert.isObject(sourceCode);
			assert.strictEqual(sourceCode.text, code);
			assert.isObject(sourceCode.ast);
		});

		it("should retrieve SourceCode object without reset", () => {
			linter.verify(code, {}, filename);

			const sourceCode = linter.getSourceCode();

			assert.isObject(sourceCode);
			assert.strictEqual(sourceCode.text, code);
			assert.isObject(sourceCode.ast);
		});
	});

	describe("getSuppressedMessages()", () => {
		it("should have no suppressed messages", () => {
			const suppressedMessages = linter.getSuppressedMessages();

			assert.strictEqual(suppressedMessages.length, 0);
		});

		it("should have a suppressed message", () => {
			const code =
				'/* eslint-disable no-alert -- justification */\nalert("test");';
			const config = {
				rules: { "no-alert": 1 },
			};
			const messages = linter.verify(code, config);
			const suppressedMessages = linter.getSuppressedMessages();

			assert.strictEqual(messages.length, 0);

			assert.strictEqual(suppressedMessages.length, 1);
			assert.strictEqual(suppressedMessages[0].ruleId, "no-alert");
			assert.deepStrictEqual(suppressedMessages[0].suppressions, [
				{ kind: "directive", justification: "justification" },
			]);
		});

		it("should have a suppressed message", () => {
			const code = [
				"/* eslint-disable no-alert -- j1",
				" * j2",
				" */",
				'alert("test");',
			].join("\n");
			const config = {
				rules: { "no-alert": 1 },
			};
			const messages = linter.verify(code, config);
			const suppressedMessages = linter.getSuppressedMessages();

			assert.strictEqual(messages.length, 0);

			assert.strictEqual(suppressedMessages.length, 1);
			assert.strictEqual(suppressedMessages[0].ruleId, "no-alert");
			assert.deepStrictEqual(suppressedMessages[0].suppressions, [
				{ kind: "directive", justification: "j1\n * j2" },
			]);
		});
	});

	describe("version", () => {
		it("should return current version number", () => {
			const version = linter.version;

			assert.isString(version);

			const majorVersion = version.slice(0, version.indexOf("."));
			assert.isTrue(parseInt(majorVersion, 10) >= 9);
		});
	});

	describe("verifyAndFix()", () => {
		it("Fixes the code", () => {
			const messages = linter.verifyAndFix(
				"var a",
				{
					rules: {
						"no-var": 2,
					},
				},
				{ filename: "test.js" },
			);
			const suppressedMessages = linter.getSuppressedMessages();

			assert.strictEqual(
				messages.output,
				"let a",
				"Fixes were applied correctly",
			);
			assert.isTrue(messages.fixed);

			assert.strictEqual(suppressedMessages.length, 0);
		});

		it("does not require a third argument", () => {
			const fixResult = linter.verifyAndFix("var a", {
				rules: {
					"no-var": 2,
				},
			});
			const suppressedMessages = linter.getSuppressedMessages();

			assert.deepStrictEqual(fixResult, {
				fixed: true,
				messages: [],
				output: "let a",
			});

			assert.strictEqual(suppressedMessages.length, 0);
		});

		it("does not include suggestions in autofix results", () => {
			const fixResult = linter.verifyAndFix("var foo = /\\#/", {
				rules: {
					"no-var": 2,
					"no-useless-escape": 2,
				},
			});
			const suppressedMessages = linter.getSuppressedMessages();

			assert.strictEqual(fixResult.output, "let foo = /\\#/");
			assert.strictEqual(fixResult.fixed, true);
			assert.strictEqual(
				fixResult.messages[0].suggestions.length > 0,
				true,
			);

			assert.strictEqual(suppressedMessages.length, 0);
		});

		it("does not apply autofixes when fix argument is `false`", () => {
			const fixResult = linter.verifyAndFix(
				"var a",
				{
					rules: {
						"no-var": 2,
					},
				},
				{ fix: false },
			);
			const suppressedMessages = linter.getSuppressedMessages();

			assert.strictEqual(fixResult.fixed, false);
			assert.strictEqual(suppressedMessages.length, 0);
		});

		it("stops fixing after 10 passes", () => {
			const config = {
				plugins: {
					test: {
						rules: {
							"add-spaces": {
								meta: {
									fixable: "whitespace",
								},
								create(context) {
									return {
										Program(node) {
											context.report({
												node,
												message:
													"Add a space before this node.",
												fix: fixer =>
													fixer.insertTextBefore(
														node,
														" ",
													),
											});
										},
									};
								},
							},
						},
					},
				},
				rules: {
					"test/add-spaces": "error",
				},
			};

			const fixResult = linter.verifyAndFix("a", config);
			const suppressedMessages = linter.getSuppressedMessages();

			assert.strictEqual(fixResult.fixed, true);
			assert.strictEqual(fixResult.output, `${" ".repeat(10)}a`);
			assert.strictEqual(fixResult.messages.length, 1);

			assert.strictEqual(suppressedMessages.length, 0);
		});

		it("should throw an error if fix is passed but meta has no `fixable` property", () => {
			const config = {
				plugins: {
					test: {
						rules: {
							"test-rule": {
								meta: {
									docs: {},
									schema: [],
								},
								create: context => ({
									Program(node) {
										context.report(
											node,
											"hello world",
											{},
											() => ({ range: [1, 1], text: "" }),
										);
									},
								}),
							},
						},
					},
				},
				rules: {
					"test/test-rule": "error",
				},
			};

			assert.throws(() => {
				linter.verify("0", config);
			}, /Fixable rules must set the `meta\.fixable` property to "code" or "whitespace".\nOccurred while linting <input>:1\nRule: "test\/test-rule"$/u);
		});

		it("should throw an error if fix is passed and there is no metadata", () => {
			const config = {
				plugins: {
					test: {
						rules: {
							"test-rule": {
								create: context => ({
									Program(node) {
										context.report(
											node,
											"hello world",
											{},
											() => ({ range: [1, 1], text: "" }),
										);
									},
								}),
							},
						},
					},
				},
				rules: {
					"test/test-rule": "error",
				},
			};

			assert.throws(() => {
				linter.verify("0", config);
			}, /Fixable rules must set the `meta\.fixable` property/u);
		});

		it("should throw an error if fix is passed from a legacy-format rule", () => {
			const config = {
				plugins: {
					test: {
						rules: {
							"test-rule": {
								create: context => ({
									Program(node) {
										context.report(
											node,
											"hello world",
											{},
											() => ({ range: [1, 1], text: "" }),
										);
									},
								}),
							},
						},
					},
				},
				rules: {
					"test/test-rule": "error",
				},
			};

			assert.throws(() => {
				linter.verify("0", config);
			}, /Fixable rules must set the `meta\.fixable` property/u);
		});

		describe("Options", () => {
			describe("filename", () => {
				it("should allow filename to be passed on options object", () => {
					const filenameChecker = sinon.spy(context => {
						assert.strictEqual(context.filename, "foo.js");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: filenameChecker,
									},
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verifyAndFix("foo;", config, {
						filename: "foo.js",
					});
					assert(filenameChecker.calledOnce);
				});

				it("should allow filename to be passed as third argument", () => {
					const filenameChecker = sinon.spy(context => {
						assert.strictEqual(context.filename, "bar.js");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: filenameChecker,
									},
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verifyAndFix("foo;", config, "bar.js");
					assert(filenameChecker.calledOnce);
				});

				it("should default filename to <input> when options object doesn't have filename", () => {
					const filenameChecker = sinon.spy(context => {
						assert.strictEqual(context.filename, "<input>");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: filenameChecker,
									},
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verifyAndFix("foo;", config, {});
					assert(filenameChecker.calledOnce);
				});

				it("should default filename to <input> when only two arguments are passed", () => {
					const filenameChecker = sinon.spy(context => {
						assert.strictEqual(context.filename, "<input>");
						return {};
					});

					const config = {
						plugins: {
							test: {
								rules: {
									checker: {
										create: filenameChecker,
									},
								},
							},
						},
						rules: {
							"test/checker": "error",
						},
					};

					linter.verifyAndFix("foo;", config);
					assert(filenameChecker.calledOnce);
				});
			});
		});

		describe("Circular autofixes", () => {
			it("should stop fixing if a circular fix is detected", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								"add-leading-hyphen": {
									meta: {
										fixable: "whitespace",
									},
									create(context) {
										return {
											Program(node) {
												const sourceCode =
													context.sourceCode;
												const hasLeadingHyphen =
													sourceCode
														.getText(node)
														.startsWith("-");

												if (!hasLeadingHyphen) {
													context.report({
														node,
														message:
															"Add leading hyphen.",
														fix(fixer) {
															return fixer.insertTextBefore(
																node,
																"-",
															);
														},
													});
												}
											},
										};
									},
								},
								"remove-leading-hyphen": {
									meta: {
										fixable: "whitespace",
									},
									create(context) {
										return {
											Program(node) {
												const sourceCode =
													context.sourceCode;
												const hasLeadingHyphen =
													sourceCode
														.getText(node)
														.startsWith("-");

												if (hasLeadingHyphen) {
													context.report({
														node,
														message:
															"Remove leading hyphen.",
														fix(fixer) {
															return fixer.removeRange(
																[0, 1],
															);
														},
													});
												}
											},
										};
									},
								},
							},
						},
					},
					rules: {
						"test/add-leading-hyphen": "error",
						"test/remove-leading-hyphen": "error",
					},
				};

				const initialCode = "-a";
				const fixResult = linter.verifyAndFix(initialCode, config, {
					filename: "test.js",
				});

				assert.strictEqual(
					fixResult.fixed,
					true,
					"Fixing was applied.",
				);
				assert.strictEqual(
					fixResult.output,
					"-a",
					"Output should match the original input due to circular fixes.",
				);
				assert.strictEqual(
					fixResult.messages.length,
					1,
					"There should be one remaining lint message after detecting circular fixes.",
				);
				assert.strictEqual(
					fixResult.messages[0].ruleId,
					"test/remove-leading-hyphen",
				);

				// Verify the warning was emitted
				assert(
					warningService.emitCircularFixesWarning.calledOnceWithExactly(
						"test.js",
					),
					"calls `warningService.emitCircularFixesWarning()` once with the correct argument",
				);

				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(
					suppressedMessages.length,
					0,
					"No suppressed messages should exist.",
				);
			});

			it("should stop fixing if a circular fix is detected when filename is passed as third argument", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								"add-leading-hyphen": {
									meta: {
										fixable: "whitespace",
									},
									create(context) {
										return {
											Program(node) {
												const sourceCode =
													context.sourceCode;
												const hasLeadingHyphen =
													sourceCode
														.getText(node)
														.startsWith("-");

												if (!hasLeadingHyphen) {
													context.report({
														node,
														message:
															"Add leading hyphen.",
														fix(fixer) {
															return fixer.insertTextBefore(
																node,
																"-",
															);
														},
													});
												}
											},
										};
									},
								},
								"remove-leading-hyphen": {
									meta: {
										fixable: "whitespace",
									},
									create(context) {
										return {
											Program(node) {
												const sourceCode =
													context.sourceCode;
												const hasLeadingHyphen =
													sourceCode
														.getText(node)
														.startsWith("-");

												if (hasLeadingHyphen) {
													context.report({
														node,
														message:
															"Remove leading hyphen.",
														fix(fixer) {
															return fixer.removeRange(
																[0, 1],
															);
														},
													});
												}
											},
										};
									},
								},
							},
						},
					},
					rules: {
						"test/add-leading-hyphen": "error",
						"test/remove-leading-hyphen": "error",
					},
				};

				const initialCode = "-a";
				const fixResult = linter.verifyAndFix(
					initialCode,
					config,
					"test.js",
				);

				assert.strictEqual(
					fixResult.fixed,
					true,
					"Fixing was applied.",
				);
				assert.strictEqual(
					fixResult.output,
					"-a",
					"Output should match the original input due to circular fixes.",
				);
				assert.strictEqual(
					fixResult.messages.length,
					1,
					"There should be one remaining lint message after detecting circular fixes.",
				);
				assert.strictEqual(
					fixResult.messages[0].ruleId,
					"test/remove-leading-hyphen",
				);

				// Verify the warning was emitted
				assert(
					warningService.emitCircularFixesWarning.calledOnceWithExactly(
						"test.js",
					),
					"calls `warningService.emitCircularFixesWarning()` once with the correct argument",
				);

				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(
					suppressedMessages.length,
					0,
					"No suppressed messages should exist.",
				);
			});
		});
	});

	describe("options", () => {
		it("rules should apply meta.defaultOptions on top of schema defaults", () => {
			const config = {
				plugins: {
					test: {
						rules: {
							checker: {
								meta: {
									defaultOptions: [
										{
											inBoth: "from-default-options",
											inDefaultOptions:
												"from-default-options",
										},
									],
									schema: [
										{
											type: "object",
											properties: {
												inBoth: {
													default: "from-schema",
													type: "string",
												},
												inDefaultOptions: {
													type: "string",
												},
												inSchema: {
													default: "from-schema",
													type: "string",
												},
											},
											additionalProperties: false,
										},
									],
								},
								create(context) {
									return {
										Program(node) {
											context.report({
												message: JSON.stringify(
													context.options[0],
												),
												node,
											});
										},
									};
								},
							},
						},
					},
				},
				rules: {
					"test/checker": "error",
				},
			};

			const messages = linter.verify("foo", config, filename);

			assert.deepStrictEqual(JSON.parse(messages[0].message), {
				inBoth: "from-default-options",
				inDefaultOptions: "from-default-options",
				inSchema: "from-schema",
			});
		});

		it("meta.defaultOptions should be applied even if rule has schema:false", () => {
			const config = {
				plugins: {
					test: {
						rules: {
							checker: {
								meta: {
									defaultOptions: ["foo"],
									schema: false,
								},
								create(context) {
									return {
										Program(node) {
											context.report({
												message: context.options[0],
												node,
											});
										},
									};
								},
							},
						},
					},
				},
				rules: {
					"test/checker": "error",
				},
			};
			const messages = linter.verify("", config, filename);

			assert.strictEqual(messages[0].message, "foo");
		});
	});

	describe("processors", () => {
		let receivedFilenames = [];
		let receivedPhysicalFilenames = [];
		const extraConfig = {
			plugins: {
				test: {
					rules: {
						"report-original-text": {
							meta: {},
							create(context) {
								return {
									Program(ast) {
										receivedFilenames.push(
											context.filename,
										);
										receivedPhysicalFilenames.push(
											context.physicalFilename,
										);

										context.report({
											node: ast,
											message: context.sourceCode.text,
										});
									},
								};
							},
						},
					},
				},
			},
		};

		beforeEach(() => {
			receivedFilenames = [];
			receivedPhysicalFilenames = [];
		});

		describe("preprocessors", () => {
			it("should receive text and filename.", () => {
				const code = "foo bar baz";
				const preprocess = sinon.spy(text => text.split(" "));
				const configs = createFlatConfigArray({});

				configs.normalizeSync();

				linter.verify(code, configs, { filename, preprocess });

				assert.strictEqual(
					preprocess.calledOnce,
					true,
					"preprocess wasn't called",
				);
				assert.deepStrictEqual(
					preprocess.args[0],
					[code, filename],
					"preprocess was called with the wrong arguments",
				);
			});

			it("should run preprocess only once", () => {
				const logs = [];
				const config = {
					files: ["*.md"],
					processor: {
						preprocess(text, filenameForText) {
							logs.push({
								text,
								filename: filenameForText,
							});

							return [{ text: "bar", filename: "0.js" }];
						},
						postprocess() {
							return [];
						},
					},
				};

				linter.verify("foo", config, "a.md");
				assert.strictEqual(
					logs.length,
					1,
					"preprocess() should only be called once.",
				);
			});

			it("should pass the BOM to preprocess", () => {
				const logs = [];
				const code = "\uFEFFfoo";
				const config = {
					files: ["**/*.myjs"],
					processor: {
						preprocess(text, filenameForText) {
							logs.push({
								text,
								filename: filenameForText,
							});

							return [{ text, filename: filenameForText }];
						},
						postprocess(messages) {
							return messages.flat();
						},
					},
					rules: {
						"unicode-bom": ["error", "never"],
					},
				};

				const results = linter.verify(code, config, {
					filename: "a.myjs",
					filterCodeBlock() {
						return true;
					},
				});

				assert.deepStrictEqual(logs, [
					{
						text: code,
						filename: "a.myjs",
					},
				]);

				assert.strictEqual(results.length, 1);
				assert.strictEqual(results[0].ruleId, "unicode-bom");
			});

			it("should apply a preprocessor to the code, and lint each code sample separately", () => {
				const code = "foo bar baz";
				const configs = createFlatConfigArray([
					extraConfig,
					{ rules: { "test/report-original-text": "error" } },
				]);

				configs.normalizeSync();

				const problems = linter.verify(code, configs, {
					filename,

					// Apply a preprocessor that splits the source text into spaces and lints each word individually
					preprocess(input) {
						return input.split(" ");
					},
				});
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(problems.length, 3);
				assert.deepStrictEqual(
					problems.map(problem => problem.message),
					["foo", "bar", "baz"],
				);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should apply a preprocessor to the code even if the preprocessor returned code block objects.", () => {
				const code = "foo bar baz";
				const configs = createFlatConfigArray([
					extraConfig,
					{ rules: { "test/report-original-text": "error" } },
				]);

				configs.normalizeSync();

				const problems = linter.verify(code, configs, {
					filename,

					// Apply a preprocessor that splits the source text into spaces and lints each word individually
					preprocess(input) {
						return input.split(" ").map(text => ({
							filename: "block.js",
							text,
						}));
					},
				});
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(problems.length, 3);
				assert.deepStrictEqual(
					problems.map(problem => problem.message),
					["foo", "bar", "baz"],
				);

				assert.strictEqual(suppressedMessages.length, 0);

				// filename
				assert.strictEqual(receivedFilenames.length, 3);
				assert(
					/^filename\.js[/\\]0_block\.js/u.test(receivedFilenames[0]),
				);
				assert(
					/^filename\.js[/\\]1_block\.js/u.test(receivedFilenames[1]),
				);
				assert(
					/^filename\.js[/\\]2_block\.js/u.test(receivedFilenames[2]),
				);

				// physical filename
				assert.strictEqual(receivedPhysicalFilenames.length, 3);
				assert.strictEqual(
					receivedPhysicalFilenames.every(name => name === filename),
					true,
				);
			});

			it("should receive text even if a SourceCode object was given.", () => {
				const code = "foo";
				const preprocess = sinon.spy(text => text.split(" "));
				const configs = createFlatConfigArray([extraConfig]);

				configs.normalizeSync();

				linter.verify(code, configs);
				const sourceCode = linter.getSourceCode();

				linter.verify(sourceCode, configs, { filename, preprocess });

				assert.strictEqual(preprocess.calledOnce, true);
				assert.deepStrictEqual(preprocess.args[0], [code, filename]);
			});

			it("should receive text even if a SourceCode object was given (with BOM).", () => {
				const code = "\uFEFFfoo";
				const preprocess = sinon.spy(text => text.split(" "));
				const configs = createFlatConfigArray([extraConfig]);

				configs.normalizeSync();

				linter.verify(code, configs);
				const sourceCode = linter.getSourceCode();

				linter.verify(sourceCode, configs, { filename, preprocess });

				assert.strictEqual(preprocess.calledOnce, true);
				assert.deepStrictEqual(preprocess.args[0], [code, filename]);
			});

			it("should catch preprocess error.", () => {
				const code = "foo";
				const preprocess = sinon.spy(() => {
					throw Object.assign(new SyntaxError("Invalid syntax"), {
						lineNumber: 1,
						column: 1,
					});
				});

				const configs = createFlatConfigArray([extraConfig]);

				configs.normalizeSync();

				const messages = linter.verify(code, configs, {
					filename,
					preprocess,
				});

				assert.strictEqual(preprocess.calledOnce, true);
				assert.deepStrictEqual(preprocess.args[0], [code, filename]);
				assert.deepStrictEqual(messages, [
					{
						ruleId: null,
						fatal: true,
						severity: 2,
						message: "Preprocessing error: Invalid syntax",
						line: 1,
						column: 1,
					},
				]);
			});

			// https://github.com/eslint/markdown/blob/main/rfcs/configure-file-name-from-block-meta.md#name-uniqueness
			it("should allow preprocessor to return filenames with a slash and treat them as subpaths.", () => {
				const problems = linter.verify(
					"foo bar baz",
					[
						{
							files: [filename],
							processor: {
								preprocess(input) {
									return input.split(" ").map(text => ({
										filename: "example/block.js",
										text,
									}));
								},
								postprocess(messagesList) {
									return messagesList.flat();
								},
							},
						},
						extraConfig,
						{
							files: ["**/block.js"],
							rules: {
								"test/report-original-text": "error",
							},
						},
					],
					{
						filename,
					},
				);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(problems.length, 3);
				assert.deepStrictEqual(
					problems.map(problem => problem.message),
					["foo", "bar", "baz"],
				);

				assert.strictEqual(suppressedMessages.length, 0);

				// filename
				assert.strictEqual(receivedFilenames.length, 3);
				assert.match(
					receivedFilenames[0],
					/^filename\.js[/\\]0_example[/\\]block\.js/u,
				);
				assert.match(
					receivedFilenames[1],
					/^filename\.js[/\\]1_example[/\\]block\.js/u,
				);
				assert.match(
					receivedFilenames[2],
					/^filename\.js[/\\]2_example[/\\]block\.js/u,
				);

				// physical filename
				assert.strictEqual(receivedPhysicalFilenames.length, 3);
				assert.strictEqual(
					receivedPhysicalFilenames.every(name => name === filename),
					true,
				);
			});
		});

		describe("postprocessors", () => {
			it("should receive result and filename.", () => {
				const code = "foo bar baz";
				const preprocess = sinon.spy(text => text.split(" "));
				const postprocess = sinon.spy(text => [text]);
				const configs = createFlatConfigArray([extraConfig]);

				configs.normalizeSync();

				linter.verify(code, configs, {
					filename,
					postprocess,
					preprocess,
				});

				assert.strictEqual(postprocess.calledOnce, true);
				assert.deepStrictEqual(postprocess.args[0], [
					[[], [], []],
					filename,
				]);
			});

			it("should apply a postprocessor to the reported messages", () => {
				const code = "foo bar baz";
				const configs = createFlatConfigArray([
					extraConfig,
					{ rules: { "test/report-original-text": "error" } },
				]);

				configs.normalizeSync();

				const problems = linter.verify(code, configs, {
					preprocess: input => input.split(" "),

					/*
					 * Apply a postprocessor that updates the locations of the reported problems
					 * to make sure they correspond to the locations in the original text.
					 */
					postprocess(problemLists) {
						problemLists.forEach(problemList =>
							assert.strictEqual(problemList.length, 1),
						);
						return problemLists.reduce(
							(combinedList, problemList, index) =>
								combinedList.concat(
									problemList.map(problem =>
										Object.assign({}, problem, {
											message:
												problem.message.toUpperCase(),
											column: problem.column + index * 4,
										}),
									),
								),
							[],
						);
					},
				});
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(problems.length, 3);
				assert.deepStrictEqual(
					problems.map(problem => problem.message),
					["FOO", "BAR", "BAZ"],
				);
				assert.deepStrictEqual(
					problems.map(problem => problem.column),
					[1, 5, 9],
				);

				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should use postprocessed problem ranges when applying autofixes", () => {
				const code = "foo bar baz";
				const configs = createFlatConfigArray([
					extraConfig,
					{
						plugins: {
							test2: {
								rules: {
									"capitalize-identifiers": {
										meta: {
											fixable: "code",
										},
										create(context) {
											return {
												Identifier(node) {
													if (
														node.name !==
														node.name.toUpperCase()
													) {
														context.report({
															node,
															message:
																"Capitalize this identifier",
															fix: fixer =>
																fixer.replaceText(
																	node,
																	node.name.toUpperCase(),
																),
														});
													}
												},
											};
										},
									},
								},
							},
						},
					},
					{ rules: { "test2/capitalize-identifiers": "error" } },
				]);

				configs.normalizeSync();

				const fixResult = linter.verifyAndFix(code, configs, {
					/*
					 * Apply a postprocessor that updates the locations of autofixes
					 * to make sure they correspond to locations in the original text.
					 */
					preprocess: input => input.split(" "),
					postprocess(problemLists) {
						return problemLists.reduce(
							(combinedProblems, problemList, blockIndex) =>
								combinedProblems.concat(
									problemList.map(problem =>
										Object.assign(problem, {
											fix: {
												text: problem.fix.text,
												range: problem.fix.range.map(
													rangeIndex =>
														rangeIndex +
														blockIndex * 4,
												),
											},
										}),
									),
								),
							[],
						);
					},
				});
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(fixResult.fixed, true);
				assert.strictEqual(fixResult.messages.length, 0);
				assert.strictEqual(fixResult.output, "FOO BAR BAZ");

				assert.strictEqual(suppressedMessages.length, 0);
			});

			// https://github.com/eslint/eslint/issues/16716
			it("should receive unique range arrays in suggestions", () => {
				const configs = [
					{
						plugins: {
							"test-processors": {
								processors: {
									"line-processor": (() => {
										const blocksMap = new Map();

										return {
											preprocess(text, fileName) {
												const lines = text.split("\n");

												blocksMap.set(fileName, lines);

												return lines.map(
													(line, index) => ({
														text: line,
														filename: `${index}.js`,
													}),
												);
											},

											postprocess(
												messageLists,
												fileName,
											) {
												const lines =
													blocksMap.get(fileName);
												let rangeOffset = 0;

												// intentionally mutates objects and arrays
												messageLists.forEach(
													(messages, index) => {
														messages.forEach(
															message => {
																message.line +=
																	index;
																if (
																	typeof message.endLine ===
																	"number"
																) {
																	message.endLine +=
																		index;
																}
																if (
																	message.fix
																) {
																	message.fix.range[0] +=
																		rangeOffset;
																	message.fix.range[1] +=
																		rangeOffset;
																}
																if (
																	message.suggestions
																) {
																	message.suggestions.forEach(
																		suggestion => {
																			suggestion.fix.range[0] +=
																				rangeOffset;
																			suggestion.fix.range[1] +=
																				rangeOffset;
																		},
																	);
																}
															},
														);
														rangeOffset +=
															lines[index]
																.length + 1;
													},
												);

												return messageLists.flat();
											},

											supportsAutofix: true,
										};
									})(),
								},
							},

							"test-rules": {
								rules: {
									"no-foo": {
										meta: {
											hasSuggestions: true,
											messages: {
												unexpected: "Don't use 'foo'.",
												replaceWithBar:
													"Replace with 'bar'",
												replaceWithBaz:
													"Replace with 'baz'",
											},
										},
										create(context) {
											return {
												Identifier(node) {
													const { range } = node;

													if (node.name === "foo") {
														context.report({
															node,
															messageId:
																"unexpected",
															suggest: [
																{
																	messageId:
																		"replaceWithBar",
																	fix: () => ({
																		range,
																		text: "bar",
																	}),
																},
																{
																	messageId:
																		"replaceWithBaz",
																	fix: () => ({
																		range,
																		text: "baz",
																	}),
																},
															],
														});
													}
												},
											};
										},
									},
								},
							},
						},
					},
					{
						files: ["**/*.txt"],
						processor: "test-processors/line-processor",
					},
					{
						files: ["**/*.js"],
						rules: {
							"test-rules/no-foo": 2,
						},
					},
				];

				const result = linter.verifyAndFix(
					"var a = 5;\nvar foo;\nfoo = a;",
					configs,
					{ filename: "a.txt" },
				);

				assert.deepStrictEqual(result.messages, [
					{
						ruleId: "test-rules/no-foo",
						severity: 2,
						message: "Don't use 'foo'.",
						line: 2,
						column: 5,
						messageId: "unexpected",
						endLine: 2,
						endColumn: 8,
						suggestions: [
							{
								messageId: "replaceWithBar",
								fix: { range: [15, 18], text: "bar" },
								desc: "Replace with 'bar'",
							},
							{
								messageId: "replaceWithBaz",
								fix: { range: [15, 18], text: "baz" },
								desc: "Replace with 'baz'",
							},
						],
					},
					{
						ruleId: "test-rules/no-foo",
						severity: 2,
						message: "Don't use 'foo'.",
						line: 3,
						column: 1,
						messageId: "unexpected",
						endLine: 3,
						endColumn: 4,
						suggestions: [
							{
								messageId: "replaceWithBar",
								fix: { range: [20, 23], text: "bar" },
								desc: "Replace with 'bar'",
							},
							{
								messageId: "replaceWithBaz",
								fix: { range: [20, 23], text: "baz" },
								desc: "Replace with 'baz'",
							},
						],
					},
				]);
			});
		});
	});

	describe("Edge cases", () => {
		describe("Modules", () => {
			const moduleConfig = {
				languageOptions: {
					sourceType: "module",
					ecmaVersion: 6,
				},
			};

			it("should properly parse import statements when sourceType is module", () => {
				const code = "import foo from 'foo';";
				const messages = linter.verify(code, moduleConfig);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(
					messages.length,
					0,
					"Unexpected linting error.",
				);
				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should properly parse import all statements when sourceType is module", () => {
				const code = "import * as foo from 'foo';";
				const messages = linter.verify(code, moduleConfig);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(
					messages.length,
					0,
					"Unexpected linting error.",
				);
				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should properly parse default export statements when sourceType is module", () => {
				const code = "export default function initialize() {}";
				const messages = linter.verify(code, moduleConfig);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(
					messages.length,
					0,
					"Unexpected linting error.",
				);
				assert.strictEqual(suppressedMessages.length, 0);
			});
		});

		// https://github.com/eslint/eslint/issues/9687
		it("should report an error when invalid languageOptions found", () => {
			let messages = linter.verify("", {
				languageOptions: { ecmaVersion: 222 },
			});

			assert.deepStrictEqual(messages.length, 1);
			assert.ok(messages[0].message.includes("Invalid ecmaVersion"));

			assert.throws(() => {
				linter.verify("", { languageOptions: { sourceType: "foo" } });
			}, /Expected "script", "module", or "commonjs"./u);

			messages = linter.verify("", {
				languageOptions: { ecmaVersion: 5, sourceType: "module" },
			});
			const suppressedMessages = linter.getSuppressedMessages();

			assert.deepStrictEqual(messages.length, 1);
			assert.ok(
				messages[0].message.includes(
					"sourceType 'module' is not supported when ecmaVersion < 2015",
				),
			);

			assert.strictEqual(suppressedMessages.length, 0);
		});

		it("should not crash when invalid parentheses syntax is encountered", () => {
			linter.verify("left = (aSize.width/2) - ()");
		});

		it("should not crash when let is used inside of switch case", () => {
			linter.verify("switch(foo) { case 1: let bar=2; }", {
				languageOptions: { ecmaVersion: 6 },
			});
		});

		it("should not crash when parsing destructured assignment", () => {
			linter.verify("var { a='a' } = {};", {
				languageOptions: { ecmaVersion: 6 },
			});
		});

		it("should report syntax error when a keyword exists in object property shorthand", () => {
			const messages = linter.verify("let a = {this}", {
				languageOptions: { ecmaVersion: 6 },
			});
			const suppressedMessages = linter.getSuppressedMessages();

			assert.strictEqual(messages.length, 1);
			assert.strictEqual(messages[0].fatal, true);

			assert.strictEqual(suppressedMessages.length, 0);
		});

		it("should not crash when we reuse the SourceCode object", () => {
			const config = {
				languageOptions: {
					ecmaVersion: 6,
					parserOptions: {
						ecmaFeatures: { jsx: true },
					},
				},
			};

			linter.verify(
				"function render() { return <div className='test'>{hello}</div> }",
				config,
			);
			linter.verify(linter.getSourceCode(), config);
		});

		it("should reuse the SourceCode object", () => {
			let ast1 = null,
				ast2 = null;

			const config = {
				plugins: {
					test: {
						rules: {
							"save-ast1": {
								create: () => ({
									Program(node) {
										ast1 = node;
									},
								}),
							},

							"save-ast2": {
								create: () => ({
									Program(node) {
										ast2 = node;
									},
								}),
							},
						},
					},
				},
				languageOptions: {
					ecmaVersion: 6,
					parserOptions: {
						ecmaFeatures: { jsx: true },
					},
				},
			};

			linter.verify(
				"function render() { return <div className='test'>{hello}</div> }",
				{ ...config, rules: { "test/save-ast1": "error" } },
			);
			linter.verify(linter.getSourceCode(), {
				...config,
				rules: { "test/save-ast2": "error" },
			});

			assert(ast1 !== null);
			assert(ast2 !== null);
			assert(ast1 === ast2);
		});

		it("should not modify config object passed as argument", () => {
			const config = {};

			Object.freeze(config);
			linter.verify("var", config);
		});

		it("should pass 'id' to rule contexts with the rule id", () => {
			const spy = sinon.spy(context => {
				assert.strictEqual(context.id, "test/foo-bar-baz");
				return {};
			});

			const config = {
				plugins: {
					test: {
						rules: {
							"foo-bar-baz": { create: spy },
						},
					},
				},
				rules: {
					"test/foo-bar-baz": "error",
				},
			};

			linter.verify("x", config);
			assert(spy.calledOnce);
		});

		describe("when evaluating an empty string", () => {
			it("runs rules", () => {
				const config = {
					plugins: {
						test: {
							rules: {
								"no-programs": {
									create(context) {
										return {
											Program(node) {
												context.report({
													node,
													message:
														"No programs allowed.",
												});
											},
										};
									},
								},
							},
						},
					},
					rules: {
						"test/no-programs": "error",
					},
				};

				assert.strictEqual(linter.verify("", config).length, 1);
			});
		});
	});

	describe("Languages", () => {
		describe("With a language that doesn't have language options", () => {
			const config = {
				files: ["**/*.json"],
				plugins: {
					json: jsonPlugin,
				},
				language: "json/json",
				rules: {
					"json/no-empty-keys": 1,
				},
			};

			it("linter.verify() should work", () => {
				const messages = linter.verify('{ "": 42 }', config, {
					filename: "foo.json",
				});

				assert.strictEqual(messages.length, 1);

				const [message] = messages;

				assert.strictEqual(message.ruleId, "json/no-empty-keys");
				assert.strictEqual(message.severity, 1);
				assert.strictEqual(message.messageId, "emptyKey");
			});
		});

		describe("With a language that has 0-based lines and 1-based columns", () => {
			/**
			 * Changes a 1-based line & 0-based column location to be a 0-based line & 1-based column location
			 * @param {Object} nodeOrToken An object with a `loc` property.
			 * @returns {void}
			 */
			function adjustLoc(nodeOrToken) {
				nodeOrToken.loc = {
					start: {
						line: nodeOrToken.loc.start.line - 1,
						column: nodeOrToken.loc.start.column + 1,
					},
					end: {
						line: nodeOrToken.loc.end.line - 1,
						column: nodeOrToken.loc.end.column + 1,
					},
				};
			}

			const config = {
				plugins: {
					test: {
						languages: {
							js: {
								...jslang,
								lineStart: 0,
								columnStart: 1,
								parse(...args) {
									const result = jslang.parse(...args);

									Traverser.traverse(result.ast, {
										enter(node) {
											adjustLoc(node);
										},
									});

									result.ast.tokens.forEach(adjustLoc);
									result.ast.comments.forEach(adjustLoc);

									return result;
								},
							},
						},
						rules: {
							"no-classes": {
								create(context) {
									return {
										ClassDeclaration(node) {
											context.report({
												node,
												message: "No classes allowed.",
											});
										},
									};
								},
							},
						},
					},
				},
				language: "test/js",
				rules: {
					"test/no-classes": "error",
				},
			};

			it("should report 1-based location of a lint problem", () => {
				const messages = linter.verify(
					`${"\n".repeat(4)}${" ".repeat(7)}class A {${"\n".repeat(2)}${" ".repeat(12)}}  \n`,
					config,
				);

				assert.strictEqual(messages.length, 1);

				const [message] = messages;

				assert.strictEqual(message.ruleId, "test/no-classes");
				assert.strictEqual(message.message, "No classes allowed.");
				assert.strictEqual(message.line, 5);
				assert.strictEqual(message.column, 8);
				assert.strictEqual(message.endLine, 7);
				assert.strictEqual(message.endColumn, 14);
			});

			it("should correctly apply eslint-disable-line directive", () => {
				const messages = linter.verify(
					`${"\n".repeat(4)}class A {}  /* eslint-disable-line */\n`,
					config,
				);

				assert.strictEqual(messages.length, 0);

				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(suppressedMessages.length, 1);

				const [message] = suppressedMessages;

				assert.strictEqual(message.ruleId, "test/no-classes");
				assert.strictEqual(message.message, "No classes allowed.");
				assert.strictEqual(message.line, 5);
				assert.strictEqual(message.column, 1);
				assert.strictEqual(message.endLine, 5);
				assert.strictEqual(message.endColumn, 11);
			});

			it("should correctly apply single-line eslint-disable-next-line directive", () => {
				const messages = linter.verify(
					`${"\n".repeat(4)}   /* eslint-disable-next-line */\nclass A {} \n`,
					config,
				);

				assert.strictEqual(messages.length, 0);

				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(suppressedMessages.length, 1);

				const [message] = suppressedMessages;

				assert.strictEqual(message.ruleId, "test/no-classes");
				assert.strictEqual(message.message, "No classes allowed.");
				assert.strictEqual(message.line, 6);
				assert.strictEqual(message.column, 1);
				assert.strictEqual(message.endLine, 6);
				assert.strictEqual(message.endColumn, 11);
			});

			it("should correctly apply multiline eslint-disable-next-line directive", () => {
				const messages = linter.verify(
					`${"\n".repeat(4)}/* eslint-disable-next-line\n  test/no-classes*/\nclass A {} \n`,
					config,
				);

				assert.strictEqual(messages.length, 0);

				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(suppressedMessages.length, 1);

				const [message] = suppressedMessages;

				assert.strictEqual(message.ruleId, "test/no-classes");
				assert.strictEqual(message.message, "No classes allowed.");
				assert.strictEqual(message.line, 7);
				assert.strictEqual(message.column, 1);
				assert.strictEqual(message.endLine, 7);
				assert.strictEqual(message.endColumn, 11);
			});

			it("should correctly apply eslint-disable directive", () => {
				const messages = linter.verify(
					`${"\n".repeat(4)}/* eslint-disable test/no-classes */class A {} \n`,
					config,
				);

				assert.strictEqual(messages.length, 0);

				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(suppressedMessages.length, 1);

				const [message] = suppressedMessages;

				assert.strictEqual(message.ruleId, "test/no-classes");
				assert.strictEqual(message.message, "No classes allowed.");
				assert.strictEqual(message.line, 5);
				assert.strictEqual(message.column, 37);
				assert.strictEqual(message.endLine, 5);
				assert.strictEqual(message.endColumn, 47);
			});

			it("should correctly report unused disable directives", () => {
				const messages = linter.verify(
					[
						"",
						"",
						"  /* eslint-enable test/no-classes */",
						"  /* eslint-disable test/no-classes */",
						"  /* eslint-enable test/no-classes */",
						"  // eslint-disable-line test/no-classes",
						"  class A {}",
						"  // eslint-disable-line test/no-classes",
						"  class B {}",
						"  // eslint-disable-next-line test/no-classes",
						"",
						"  class C {}",
						"  /* eslint-disable-next-line",
						"   test/no-classes */ ",
						"",
						"  class D {}",
					].join("\n"),
					config,
				);

				assert.strictEqual(messages.length, 10);

				assert.strictEqual(messages[0].ruleId, null);
				assert.match(
					messages[0].message,
					/Unused eslint-enable directive/u,
				);
				assert.strictEqual(messages[0].line, 3);
				assert.strictEqual(messages[0].column, 3);

				assert.strictEqual(messages[1].ruleId, null);
				assert.match(
					messages[1].message,
					/Unused eslint-disable directive/u,
				);
				assert.strictEqual(messages[1].line, 4);
				assert.strictEqual(messages[1].column, 3);

				assert.strictEqual(messages[2].ruleId, null);
				assert.match(
					messages[2].message,
					/Unused eslint-disable directive/u,
				);
				assert.strictEqual(messages[2].line, 6);
				assert.strictEqual(messages[2].column, 3);

				assert.strictEqual(messages[3].ruleId, "test/no-classes");
				assert.strictEqual(messages[3].message, "No classes allowed.");
				assert.strictEqual(messages[3].line, 7);
				assert.strictEqual(messages[3].column, 3);

				assert.strictEqual(messages[4].ruleId, null);
				assert.match(
					messages[4].message,
					/Unused eslint-disable directive/u,
				);
				assert.strictEqual(messages[4].line, 8);
				assert.strictEqual(messages[4].column, 3);

				assert.strictEqual(messages[5].ruleId, "test/no-classes");
				assert.strictEqual(messages[5].message, "No classes allowed.");
				assert.strictEqual(messages[5].line, 9);
				assert.strictEqual(messages[5].column, 3);

				assert.strictEqual(messages[6].ruleId, null);
				assert.match(
					messages[6].message,
					/Unused eslint-disable directive/u,
				);
				assert.strictEqual(messages[6].line, 10);
				assert.strictEqual(messages[6].column, 3);

				assert.strictEqual(messages[7].ruleId, "test/no-classes");
				assert.strictEqual(messages[7].message, "No classes allowed.");
				assert.strictEqual(messages[7].line, 12);
				assert.strictEqual(messages[7].column, 3);

				assert.strictEqual(messages[8].ruleId, null);
				assert.match(
					messages[8].message,
					/Unused eslint-disable directive/u,
				);
				assert.strictEqual(messages[8].line, 13);
				assert.strictEqual(messages[8].column, 3);

				assert.strictEqual(messages[9].ruleId, "test/no-classes");
				assert.strictEqual(messages[9].message, "No classes allowed.");
				assert.strictEqual(messages[9].line, 16);
				assert.strictEqual(messages[9].column, 3);

				assert.strictEqual(linter.getSuppressedMessages().length, 0);
			});

			it("should correctly report problem for a non-existent rule in disable directive", () => {
				const messages = linter.verify(
					`${"\n".repeat(4)}${" ".repeat(7)}/* eslint-disable \n${" ".repeat(8)}test/foo */  \n`,
					config,
				);

				assert.strictEqual(messages.length, 1);

				const [message] = messages;

				assert.strictEqual(message.ruleId, "test/foo");
				assert.strictEqual(
					message.message,
					"Definition for rule 'test/foo' was not found.",
				);
				assert.strictEqual(message.line, 5);
				assert.strictEqual(message.column, 8);
				assert.strictEqual(message.endLine, 6);
				assert.strictEqual(message.endColumn, 20);
			});
		});

		describe("With inline config that enables a rule that doesn't support the language", () => {
			const unsupportedLangRule = {
				meta: {
					schema: [],
					languages: ["other/lang"],
				},
				create() {
					return {};
				},
			};

			const config = {
				plugins: {
					test: {
						languages: { js: jslang },
						rules: { "unsupported-lang": unsupportedLangRule },
					},
				},
				language: "test/js",
			};

			it("should report an actionable error when rule doesn't support the current language", () => {
				const messages = linter.verify(
					"/* eslint test/unsupported-lang: error */ var x = 1;",
					config,
				);
				const suppressedMessages = linter.getSuppressedMessages();

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].ruleId, "test/unsupported-lang");
				assert.match(
					messages[0].message,
					/Inline configuration for rule "test\/unsupported-lang" is invalid:/u,
				);
				assert.match(
					messages[0].message,
					/Rule does not support the language "test\/js"/u,
				);
				assert.match(messages[0].message, /"files"/u);
				assert.strictEqual(suppressedMessages.length, 0);
			});

			it("should not report an error when rule is disabled inline", () => {
				assert.deepStrictEqual(
					linter.verify(
						'/* eslint test/unsupported-lang: "off" */ var x = 1;',
						config,
					),
					[],
				);
				assert.deepStrictEqual(
					linter.verify(
						'/* eslint test/unsupported-lang: ["off", { "invalid": true }] */ var x = 1;',
						config,
					),
					[],
				);
				assert.deepStrictEqual(
					linter.verify(
						"/* eslint test/unsupported-lang: 0 */ var x = 1;",
						config,
					),
					[],
				);
			});
		});
	});

	describe("Asynchronous linting", () => {
		/**
		 * Creates a promise that is fulfilled after a macrotask so that
		 * ordering problems would be visible.
		 * @returns {Promise<void>} The promise.
		 */
		function tick() {
			return new Promise(resolve => {
				setImmediate(resolve);
			});
		}

		/**
		 * Creates a copy of the JSON language whose `parse()` method returns a promise.
		 * @param {Function} [onParse] Called when `parse()` is called.
		 * @returns {Object} The language.
		 */
		function createAsyncJSONLanguage(onParse = () => {}) {
			const jsonLanguage = jsonPlugin.languages.json;
			const asyncLanguage = Object.create(jsonLanguage);

			asyncLanguage.parse = async (...args) => {
				onParse(...args);
				await tick();
				return jsonLanguage.parse(...args);
			};

			return asyncLanguage;
		}

		/**
		 * Asserts that a promise rejects with an error whose message matches a pattern.
		 * @param {Promise<any>} promise The promise to check.
		 * @param {RegExp} [pattern] The pattern the error message must match.
		 * @returns {Promise<void>} A promise that is fulfilled if the assertion passes.
		 */
		async function assertRejects(promise, pattern) {
			let error;

			try {
				await promise;
			} catch (err) {
				error = err;
			}

			assert.instanceOf(error, Error, "Expected the promise to reject");

			if (pattern) {
				assert.match(error.message, pattern);
			}
		}

		const asyncRulesPlugin = {
			rules: {
				// reports each identifier after waiting
				"async-report": {
					meta: { fixable: "code" },
					create(context) {
						return {
							async Identifier(node) {
								await tick();
								if (node.name === "foo") {
									context.report({
										node,
										message: "Unexpected foo.",
										fix: fixer =>
											fixer.replaceText(node, "bar"),
									});
								}
							},
						};
					},
				},

				// rejects asynchronously
				"async-throw": {
					create() {
						return {
							async Identifier() {
								await tick();
								throw new Error("Async failure");
							},
						};
					},
				},

				// reports on Program:exit after waiting for code path analysis
				"async-code-path": {
					create(context) {
						const codePaths = [];

						return {
							async onCodePathEnd(codePath) {
								await tick();
								codePaths.push(codePath.origin);
							},
							"Program:exit"(node) {
								context.report({
									node,
									message: `Code paths: ${codePaths.join(",")}`,
								});
							},
						};
					},
				},

				"async-json": {
					create(context) {
						return {
							async Member(node) {
								await tick();
								context.report({
									node,
									message: `Member ${node.name.value}`,
								});
							},
						};
					},
				},
			},
		};

		describe("verifyAsync()", () => {
			it("should return a promise for the same messages as verify() when rules are synchronous", async () => {
				const config = { rules: { "no-var": "error", semi: "warn" } };
				const code =
					"var a = 1\n// eslint-disable-next-line no-var\nvar b = 2;";

				const expected = linter.verify(code, config, filename);
				const expectedSuppressed = linter.getSuppressedMessages();

				const result = linter.verifyAsync(code, config, filename);

				assert.instanceOf(result, Promise);

				const messages = await result;

				assert.deepStrictEqual(messages, expected);
				assert.deepStrictEqual(
					linter.getSuppressedMessages(),
					expectedSuppressed,
				);
				assert.strictEqual(expectedSuppressed.length, 1);
			});

			it("should wait for asynchronous rule listeners and call them in order", async () => {
				const calls = [];
				const config = {
					plugins: {
						test: {
							rules: {
								first: {
									create: () => ({
										async Identifier(node) {
											calls.push(
												`start first ${node.name}`,
											);
											await tick();
											calls.push(
												`end first ${node.name}`,
											);
										},
									}),
								},
								second: {
									create: () => ({
										Identifier(node) {
											calls.push(`second ${node.name}`);
										},
										"Program:exit"() {
											calls.push("exit");
										},
									}),
								},
							},
						},
					},
					rules: { "test/first": "error", "test/second": "error" },
				};

				await linter.verifyAsync("a; b;", config);

				assert.deepStrictEqual(calls, [
					"start first a",
					"end first a",
					"second a",
					"start first b",
					"end first b",
					"second b",
					"exit",
				]);
			});

			it("should include problems reported by asynchronous rule listeners", async () => {
				const messages = await linter.verifyAsync(
					"foo; baz; foo;",
					{
						plugins: { test: asyncRulesPlugin },
						rules: { "test/async-report": "error" },
					},
					filename,
				);

				assert.strictEqual(messages.length, 2);
				assert.strictEqual(messages[0].ruleId, "test/async-report");
				assert.strictEqual(messages[0].message, "Unexpected foo.");
				assert.strictEqual(messages[0].column, 1);
				assert.deepStrictEqual(messages[0].fix, {
					range: [0, 3],
					text: "bar",
				});
				assert.strictEqual(messages[1].column, 11);
			});

			it("should apply disable directives to problems reported asynchronously", async () => {
				const messages = await linter.verifyAsync(
					"foo; // eslint-disable-line test/async-report\nfoo;",
					{
						plugins: { test: asyncRulesPlugin },
						rules: { "test/async-report": "error" },
					},
				);

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].line, 2);
				assert.strictEqual(linter.getSuppressedMessages().length, 1);
			});

			it("should wait for asynchronous code path analysis listeners", async () => {
				const messages = await linter.verifyAsync("function f() {}", {
					plugins: { test: asyncRulesPlugin },
					rules: { "test/async-code-path": "error" },
				});

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].message, "Code paths: function");
			});

			it("should accept a SourceCode object", async () => {
				const sourceCode = new SourceCode(
					"foo;",
					espree.parse("foo;", {
						range: true,
						loc: true,
						tokens: true,
						comment: true,
					}),
				);

				const messages = await linter.verifyAsync(sourceCode, {
					plugins: { test: asyncRulesPlugin },
					rules: { "test/async-report": "error" },
				});

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(
					linter.getSourceCode().text,
					sourceCode.text,
				);
			});

			it("should return parsing errors for JavaScript", async () => {
				const messages = await linter.verifyAsync(BROKEN_TEST_CODE, {
					rules: { semi: "error" },
				});

				assert.strictEqual(messages.length, 1);
				assert.isTrue(messages[0].fatal);
				assert.match(messages[0].message, /^Parsing error:/u);
			});

			it("should return a warning when no config matches the file", async () => {
				const messages = await linter.verifyAsync(
					"foo",
					[{ files: ["*.js"] }],
					"foo.md",
				);

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(
					messages[0].message,
					"No matching configuration found for foo.md.",
				);
			});

			it("should reject with the rule ID and file information when an asynchronous rule listener rejects", async () => {
				await assertRejects(
					linter.verifyAsync(
						"\nfoo;",
						{
							plugins: { test: asyncRulesPlugin },
							rules: { "test/async-throw": "error" },
						},
						filename,
					),
					/^Async failure\nOccurred while linting filename\.js:2\nRule: "test\/async-throw"$/u,
				);
			});

			itWithStats(
				"should reject with the rule ID when an asynchronous rule listener rejects while collecting stats",
				async () => {
					await assertRejects(
						linter.verifyAndFixAsync(
							"foo;",
							{
								plugins: { test: asyncRulesPlugin },
								rules: { "test/async-throw": "error" },
							},
							{ filename, stats: true },
						),
						/Rule: "test\/async-throw"$/u,
					);
				},
			);

			it("should reject when a rule's create() function throws", async () => {
				await assertRejects(
					linter.verifyAsync("foo;", {
						plugins: {
							test: {
								rules: {
									bad: {
										create() {
											throw new Error("Bad create");
										},
									},
								},
							},
						},
						rules: { "test/bad": "error" },
					}),
					/Error while loading rule 'test\/bad': Bad create/u,
				);
			});

			it("should only run rules that pass the rule filter", async () => {
				const messages = await linter.verifyAsync(
					"foo; var a",
					{
						plugins: { test: asyncRulesPlugin },
						rules: { "test/async-report": "error", semi: "error" },
					},
					{ ruleFilter: ({ ruleId }) => ruleId !== "semi" },
				);

				assert.deepStrictEqual(
					messages.map(message => message.ruleId),
					["test/async-report"],
				);
			});

			describe("with a language whose parse() method returns a promise", () => {
				/**
				 * Creates a config using an asynchronous JSON language.
				 * @param {Object} language The language to use.
				 * @returns {Object} The config.
				 */
				function createConfig(language) {
					return {
						files: ["**/*.json"],
						plugins: {
							json: {
								...jsonPlugin,
								languages: { json: language },
								rules: {
									...jsonPlugin.rules,
									...asyncRulesPlugin.rules,
								},
							},
						},
						language: "json/json",
						rules: {
							"json/no-empty-keys": "warn",
							"json/async-json": "error",
						},
					};
				}

				it("should wait for the parser and run synchronous and asynchronous rules", async () => {
					const parse = sinon.spy();
					const messages = await linter.verifyAsync(
						'{ "": 1, "b": 2 }',
						createConfig(createAsyncJSONLanguage(parse)),
						"foo.json",
					);

					assert.isTrue(parse.calledOnce);
					assert.strictEqual(
						parse.firstCall.args[0].body,
						'{ "": 1, "b": 2 }',
					);
					assert.deepStrictEqual(
						messages.map(({ ruleId, message, column }) => ({
							ruleId,
							message,
							column,
						})),
						[
							{
								ruleId: "json/no-empty-keys",
								message: "Empty key found.",
								column: 3,
							},
							{
								ruleId: "json/async-json",
								message: "Member ",
								column: 3,
							},
							{
								ruleId: "json/async-json",
								message: "Member b",
								column: 10,
							},
						],
					);
					assert.strictEqual(
						linter.getSourceCode().text,
						'{ "": 1, "b": 2 }',
					);
				});

				it("should return parsing errors as fatal messages", async () => {
					const messages = await linter.verifyAsync(
						"{",
						createConfig(createAsyncJSONLanguage()),
						"foo.json",
					);

					assert.strictEqual(messages.length, 1);
					assert.isTrue(messages[0].fatal);
					assert.match(messages[0].message, /^Parsing error:/u);
				});

				it("should reject when the parser rejects", async () => {
					const language = createAsyncJSONLanguage();

					language.parse = () =>
						Promise.reject(new Error("Parser crashed"));

					await assertRejects(
						linter.verifyAsync(
							"{}",
							createConfig(language),
							"foo.json",
						),
						/Parser crashed/u,
					);
				});

				it("should throw a helpful error from verify()", () => {
					assert.throws(
						() =>
							linter.verify(
								"{}",
								createConfig(createAsyncJSONLanguage()),
								"foo.json",
							),
						/Language parser returned a promise\. Use an asynchronous method such as `Linter#verifyAsync\(\)` instead\./u,
					);
				});
			});

			describe("with processors", () => {
				const blockProcessor = {
					preprocess(text) {
						return text.split("---").map((blockText, index) => ({
							text: blockText,
							filename:
								index === 2 ? "skipped.txt" : `${index}.js`,
						}));
					},
					postprocess(messageLists) {
						return messageLists.flatMap((messages, index) =>
							messages.map(message => ({
								...message,
								message: `[${index}] ${message.message}`,
							})),
						);
					},
				};

				it("should lint each code block with asynchronous rules", async () => {
					const messages = await linter.verifyAsync(
						"foo;---bar; foo;---foo;",
						{
							plugins: { test: asyncRulesPlugin },
							rules: { "test/async-report": "error" },
						},
						{
							filename: "foo.js",
							preprocess: blockProcessor.preprocess,
							postprocess: blockProcessor.postprocess,
							filterCodeBlock: blockFilename =>
								blockFilename.endsWith(".js"),
						},
					);

					assert.deepStrictEqual(
						messages.map(({ message, column }) => ({
							message,
							column,
						})),
						[
							{ message: "[0] Unexpected foo.", column: 1 },
							{ message: "[1] Unexpected foo.", column: 6 },
						],
					);
				});

				it("should lint string code blocks", async () => {
					const messages = await linter.verifyAsync(
						"ignored",
						{
							plugins: { test: asyncRulesPlugin },
							rules: { "test/async-report": "error" },
						},
						{ preprocess: () => ["foo;", "baz;"] },
					);

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(messages[0].message, "Unexpected foo.");
				});

				it("should return preprocessing errors", async () => {
					const messages = await linter.verifyAsync(
						"foo;",
						{},
						{
							preprocess() {
								throw new Error("Preprocessor failed");
							},
						},
					);

					assert.strictEqual(messages.length, 1);
					assert.strictEqual(
						messages[0].message,
						"Preprocessing error: Preprocessor failed",
					);
				});

				it("should resolve config again for code blocks with a different extension using a config processor", async () => {
					const config = [
						{
							files: ["**/*.md"],
							plugins: {
								test: {
									processors: {
										blocks: {
											preprocess: text => [
												{ text, filename: "a.json" },
												{
													text: "foo;",
													filename: "b.js",
												},
											],
											postprocess: messageLists =>
												messageLists.flat(),
										},
									},
								},
							},
							processor: "test/blocks",
						},
						{
							files: ["**/*.json"],
							plugins: {
								json: {
									...jsonPlugin,
									languages: {
										json: createAsyncJSONLanguage(),
									},
								},
							},
							language: "json/json",
							rules: { "json/no-empty-keys": "error" },
						},
						{
							files: ["**/*.js"],
							plugins: { test2: asyncRulesPlugin },
							rules: { "test2/async-report": "error" },
						},
					];

					const messages = await linter.verifyAsync(
						'{ "": 1 }',
						config,
						{ filename: "doc.md", filterCodeBlock: () => true },
					);

					assert.deepStrictEqual(
						messages.map(message => message.ruleId),
						["json/no-empty-keys", "test2/async-report"],
					);
				});
			});

			describe("concurrency", () => {
				const config = {
					plugins: { test: asyncRulesPlugin },
					rules: { "test/async-report": "error" },
				};

				it("should reject when another asynchronous verification is in progress", async () => {
					const first = linter.verifyAsync("foo;", config);

					await assertRejects(
						linter.verifyAsync("foo;", config),
						/Cannot start a new verification while an asynchronous verification is in progress/u,
					);
					await assertRejects(
						linter.verifyAndFixAsync("foo;", config),
						/Cannot start a new verification while an asynchronous verification is in progress/u,
					);
					assert.throws(
						() => linter.verify("foo;", config),
						/Cannot start a new verification while an asynchronous verification is in progress/u,
					);
					assert.throws(
						() => linter.verifyAndFix("foo;", config),
						/Cannot start a new verification while an asynchronous verification is in progress/u,
					);

					assert.strictEqual((await first).length, 1);
				});

				itWithStats(
					"should not reset the stats of an asynchronous verification in progress when verifyAndFix() is called",
					async () => {
						const first = linter.verifyAndFixAsync("foo;", config, {
							stats: true,
						});

						assert.throws(
							() =>
								linter.verifyAndFix("foo;", config, {
									stats: true,
								}),
							/Cannot start a new verification while an asynchronous verification is in progress/u,
						);

						await first;

						assert.strictEqual(linter.getTimes().passes.length, 2);
						assert.strictEqual(linter.getFixPassCount(), 1);
					},
				);

				it("should allow a new verification after the previous one completed or failed", async () => {
					await linter.verifyAsync("foo;", config);

					await assertRejects(
						linter.verifyAsync("foo;", {
							plugins: { test: asyncRulesPlugin },
							rules: { "test/async-throw": "error" },
						}),
					);

					assert.strictEqual(
						(await linter.verifyAsync("foo;", config)).length,
						1,
					);
					assert.strictEqual(linter.verify("foo;", config).length, 0);
				});

				it("should allow verifications on different instances at the same time", async () => {
					const otherLinter = new Linter();
					const results = await Promise.all([
						linter.verifyAsync("foo;", config),
						otherLinter.verifyAsync("foo; foo;", config),
					]);

					assert.deepStrictEqual(
						results.map(messages => messages.length),
						[1, 2],
					);
				});
			});
		});

		describe("asynchronous create()", () => {
			const asyncCreatePlugin = {
				rules: {
					// loads its visitor asynchronously
					"async-create": {
						meta: { fixable: "code" },
						async create(context) {
							await tick();

							return {
								Identifier(node) {
									if (node.name === "foo") {
										context.report({
											node,
											message: "Unexpected foo.",
											fix: fixer =>
												fixer.replaceText(node, "bar"),
										});
									}
								},
							};
						},
					},

					// rejects while loading
					"async-create-throw": {
						async create() {
							await tick();
							throw new Error("Create failure");
						},
					},

					// resolves to null
					"async-create-null": {
						async create() {
							await tick();
							return null;
						},
					},
				},
			};

			it("should run a rule whose create() function returns a promise", async () => {
				const messages = await linter.verifyAsync(
					"foo; bar;",
					{
						plugins: { test: asyncCreatePlugin },
						rules: { "test/async-create": "error" },
					},
					filename,
				);

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].ruleId, "test/async-create");
				assert.strictEqual(messages[0].message, "Unexpected foo.");
				assert.strictEqual(messages[0].column, 1);
			});

			it("should run a rule whose create() function returns a thenable that isn't a native promise", async () => {
				const plugin = {
					rules: {
						"thenable-create": {
							create(context) {
								return {
									then(resolve) {
										resolve({
											Identifier(node) {
												context.report({
													node,
													message: `Found ${node.name}.`,
												});
											},
										});
									},
								};
							},
						},
					},
				};

				const messages = await linter.verifyAsync(
					"foo;",
					{
						plugins: { test: plugin },
						rules: { "test/thenable-create": "error" },
					},
					filename,
				);

				assert.strictEqual(messages.length, 1);
				assert.strictEqual(messages[0].ruleId, "test/thenable-create");
				assert.strictEqual(messages[0].message, "Found foo.");
			});

			it("should run a rule whose create() function and visitor methods return promises", async () => {
				const plugin = {
					rules: {
						"fully-async": {
							async create(context) {
								await tick();

								return {
									async Identifier(node) {
										await tick();
										context.report({
											node,
											message: `Found ${node.name}.`,
										});
									},
								};
							},
						},
					},
				};

				const messages = await linter.verifyAsync(
					"foo; bar;",
					{
						plugins: { test: plugin },
						rules: { "test/fully-async": "error" },
					},
					filename,
				);

				assert.deepStrictEqual(
					messages.map(message => message.message),
					["Found foo.", "Found bar."],
				);
			});

			it("should create rules one at a time and call their listeners in configuration order", async () => {
				const log = [];

				/**
				 * Creates a rule that logs when it's created and when its listener is called.
				 * @param {string} name The name to log.
				 * @param {boolean} isAsync Whether `create()` should wait before returning.
				 * @returns {Object} The rule.
				 */
				function createLoggingRule(name, isAsync) {
					return {
						create() {
							log.push(`create ${name}`);

							const visitor = {
								Identifier() {
									log.push(`visit ${name}`);
								},
							};

							if (!isAsync) {
								return visitor;
							}

							return tick().then(() => {
								log.push(`created ${name}`);
								return visitor;
							});
						},
					};
				}

				await linter.verifyAsync(
					"foo;",
					{
						plugins: {
							test: {
								rules: {
									first: createLoggingRule("first", false),
									second: createLoggingRule("second", true),
									third: createLoggingRule("third", false),
									fourth: createLoggingRule("fourth", true),
								},
							},
						},
						rules: {
							"test/first": "error",
							"test/second": "error",
							"test/third": "error",
							"test/fourth": "error",
						},
					},
					filename,
				);

				assert.deepStrictEqual(log, [
					"create first",
					"create second",
					"created second",
					"create third",
					"create fourth",
					"created fourth",
					"visit first",
					"visit second",
					"visit third",
					"visit fourth",
				]);
			});

			it("should reject with the rule ID when a rule's create() function rejects", async () => {
				await assertRejects(
					linter.verifyAsync(
						"foo;",
						{
							plugins: { test: asyncCreatePlugin },
							rules: { "test/async-create-throw": "error" },
						},
						filename,
					),
					/^Error while loading rule 'test\/async-create-throw': Create failure\nOccurred while linting filename\.js$/u,
				);
			});

			it("should reject when a rule's create() function resolves to null", async () => {
				await assertRejects(
					linter.verifyAsync(
						"foo;",
						{
							plugins: { test: asyncCreatePlugin },
							rules: { "test/async-create-null": "error" },
						},
						filename,
					),
					/The create\(\) function for rule 'test\/async-create-null' did not return an object\./u,
				);
			});

			it("should not create a rule that is turned off", async () => {
				let created = false;

				const messages = await linter.verifyAsync(
					"foo;",
					{
						plugins: {
							test: {
								rules: {
									off: {
										async create() {
											created = true;
											return {};
										},
									},
								},
							},
						},
						rules: { "test/off": "off" },
					},
					filename,
				);

				assert.isFalse(created);
				assert.deepStrictEqual(messages, []);
			});

			it("should fix problems from a rule whose create() function returns a promise", async () => {
				const result = await linter.verifyAndFixAsync(
					"foo; foo;",
					{
						plugins: { test: asyncCreatePlugin },
						rules: { "test/async-create": "error" },
					},
					filename,
				);

				assert.isTrue(result.fixed);
				assert.strictEqual(result.output, "bar; bar;");
				assert.deepStrictEqual(result.messages, []);
			});

			it("should throw from verify() when a rule's create() function returns a promise", () => {
				assert.throws(
					() =>
						linter.verify(
							"foo;",
							{
								plugins: { test: asyncCreatePlugin },
								rules: { "test/async-create": "error" },
							},
							filename,
						),
					/^Error while loading rule 'test\/async-create': The create\(\) function returned a promise\. Use an asynchronous method such as `Linter#verifyAsync\(\)` instead\.\nOccurred while linting filename\.js$/u,
				);
			});

			it("should throw from verifyAndFix() when a rule's create() function returns a promise", () => {
				assert.throws(
					() =>
						linter.verifyAndFix(
							"foo;",
							{
								plugins: { test: asyncCreatePlugin },
								rules: { "test/async-create": "error" },
							},
							filename,
						),
					/The create\(\) function returned a promise\./u,
				);
			});

			it("should not leave an unhandled rejection when verify() is given a rule whose create() function rejects", async () => {
				const unhandled = [];

				/**
				 * Records an unhandled rejection.
				 * @param {any} reason The rejection reason.
				 * @returns {void}
				 */
				function onUnhandledRejection(reason) {
					unhandled.push(reason);
				}

				const canListen = typeof process.on === "function";

				if (canListen) {
					process.on("unhandledRejection", onUnhandledRejection);
				}

				try {
					assert.throws(
						() =>
							linter.verify(
								"foo;",
								{
									plugins: { test: asyncCreatePlugin },
									rules: {
										"test/async-create-throw": "error",
									},
								},
								filename,
							),
						/The create\(\) function returned a promise\./u,
					);

					// let the rejection settle
					await tick();
					await tick();
				} finally {
					if (canListen) {
						process.off("unhandledRejection", onUnhandledRejection);
					}
				}

				assert.deepStrictEqual(unhandled, []);
			});

			itWithStats(
				"should collect stats including time spent in asynchronous create() functions",
				async () => {
					const slowPlugin = {
						rules: {
							slow: {
								async create() {
									await new Promise(resolve => {
										setTimeout(resolve, 20);
									});
									return {};
								},
							},
						},
					};

					await linter.verifyAndFixAsync(
						"foo;",
						{
							plugins: { slow: slowPlugin },
							rules: { "slow/slow": "error" },
						},
						{ filename, stats: true },
					);

					assert.isAtLeast(
						linter.getTimes().passes[0].rules["slow/slow"].total,
						15,
					);
				},
			);
		});

		describe("verifyAndFixAsync()", () => {
			const config = {
				plugins: { test: asyncRulesPlugin },
				rules: { "test/async-report": "error" },
			};

			it("should return the same result as verifyAndFix() when rules are synchronous", async () => {
				const syncConfig = {
					rules: { "no-var": "error", semi: "error" },
				};
				const expected = linter.verifyAndFix("var a = 1", syncConfig);
				const result = linter.verifyAndFixAsync(
					"var a = 1",
					syncConfig,
				);

				assert.instanceOf(result, Promise);
				assert.deepStrictEqual(await result, expected);
				assert.strictEqual((await result).output, "let a = 1;");
			});

			it("should apply fixes from asynchronous rules", async () => {
				const result = await linter.verifyAndFixAsync(
					"foo; baz; foo;",
					config,
					filename,
				);

				assert.deepStrictEqual(result, {
					fixed: true,
					messages: [],
					output: "bar; baz; bar;",
				});
			});

			it("should report remaining problems when fix is false", async () => {
				const result = await linter.verifyAndFixAsync("foo;", config, {
					fix: false,
				});

				assert.isFalse(result.fixed);
				assert.strictEqual(result.output, "foo;");
				assert.strictEqual(result.messages.length, 1);
			});

			it("should apply fixes over multiple passes", async () => {
				const result = await linter.verifyAndFixAsync("foo;", {
					...config,
					rules: {
						...config.rules,
						"prefer-const": "error",
					},
				});

				assert.strictEqual(result.output, "bar;");
				assert.isTrue(result.fixed);
			});

			it("should work with a language whose parse() method returns a promise", async () => {
				const parse = sinon.spy();
				const result = await linter.verifyAndFixAsync(
					'{ "a": 1 }',
					{
						files: ["**/*.json"],
						plugins: {
							json: {
								...jsonPlugin,
								languages: {
									json: createAsyncJSONLanguage(parse),
								},
							},
						},
						language: "json/json",
						rules: { "json/no-empty-keys": "error" },
					},
					{ filename: "foo.json" },
				);

				assert.isTrue(parse.calledOnce);
				assert.deepStrictEqual(result, {
					fixed: false,
					messages: [],
					output: '{ "a": 1 }',
				});
			});

			it("should stop at parsing errors", async () => {
				const result = await linter.verifyAndFixAsync("var;", config);

				assert.isFalse(result.fixed);
				assert.strictEqual(result.messages.length, 1);
				assert.isTrue(result.messages[0].fatal);
			});

			itWithStats(
				"should collect stats including time spent in asynchronous rule listeners",
				async () => {
					const slowPlugin = {
						rules: {
							slow: {
								create: () => ({
									Program: () =>
										new Promise(resolve => {
											setTimeout(resolve, 20);
										}),
								}),
							},
						},
					};

					const result = await linter.verifyAndFixAsync(
						"foo;",
						{
							plugins: {
								test: asyncRulesPlugin,
								slow: slowPlugin,
							},
							rules: {
								"test/async-report": "error",
								"slow/slow": "error",
							},
						},
						{ filename, stats: true },
					);
					const times = linter.getTimes();

					assert.strictEqual(result.output, "bar;");
					assert.strictEqual(linter.getFixPassCount(), 1);
					assert.strictEqual(times.passes.length, 2);
					assert.isAtLeast(
						times.passes[0].rules["slow/slow"].total,
						15,
					);
					assert.isNumber(times.passes[0].parse.total);
					assert.isNumber(times.passes[0].fix.total);
					assert.isNumber(times.passes[1].total);
				},
			);
		});
	});
});
