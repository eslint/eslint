/**
 * @fileoverview Characterization tests for how ESLint uses Ajv to validate rule options.
 *
 * These tests intentionally go through `Linter` and `RuleTester` instead of the
 * Ajv wrapper, so that the same file can be run unmodified against different major
 * versions of Ajv. The expected error messages are the ones from Ajv v6, because the
 * tests of many plugins check for their exact text.
 * @author Nicholas C. Zakas
 */
"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const assert = require("chai").assert,
	sinon = require("sinon"),
	{ Linter } = require("../../../lib/linter"),
	RuleTester = require("../../../lib/rule-tester/rule-tester");

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

/**
 * Lints with a rule that has the given schema and options.
 * @param {Object|Object[]} schema The value of the rule's `meta.schema`.
 * @param {any[]} options The rule options.
 * @returns {any[]} The options the rule received.
 * @throws {Error} If the schema or the options are invalid.
 */
function lintWithOptions(schema, options) {
	let receivedOptions;
	const rule = {
		meta: { schema },
		create(context) {
			receivedOptions = context.options;
			return {};
		},
	};
	const messages = new Linter().verify("foo;", [
		{
			plugins: { test: { rules: { rule } } },
			rules: { "test/rule": ["error", ...options] },
		},
	]);

	assert.deepStrictEqual(messages, []);
	return receivedOptions;
}

/**
 * Runs `RuleTester` with a rule that has the given schema and options.
 * @param {Object|Object[]} schema The value of the rule's `meta.schema`.
 * @param {any[]} options The rule options.
 * @returns {void}
 * @throws {Error} If the schema or the options are invalid.
 */
function runRuleTester(schema, options) {
	new RuleTester().run(
		"rule",
		{ meta: { schema }, create: () => ({}) },
		{ valid: [{ code: "foo;", options }], invalid: [] },
	);
}

const INVALID_OPTIONS = /Key "rules": Key "test\/rule":/u;
const INVALID_SCHEMA =
	/Error while processing options validation schema of rule 'test\/rule'/u;

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

describe("Ajv compatibility", () => {
	beforeEach(() => {
		// Ajv logs some of the ignored schema problems with `console.warn`.
		sinon.stub(console, "warn");
	});

	afterEach(() => {
		sinon.restore();
	});

	describe("Linter", () => {
		describe("non-finite numbers", () => {
			it("should accept `Infinity` for `integer` and `number`", () => {
				for (const type of ["integer", "number"]) {
					assert.deepStrictEqual(
						lintWithOptions([{ type, minimum: 0 }], [Infinity]),
						[Infinity],
					);
				}
			});

			it("should accept `Infinity` in an object option", () => {
				const schema = [
					{
						type: "object",
						properties: { max: { type: "integer" } },
						additionalProperties: false,
					},
				];

				assert.deepStrictEqual(
					lintWithOptions(schema, [{ max: Infinity }]),
					[{ max: Infinity }],
				);
			});

			it("should accept `Infinity` as an option of a core rule", () => {
				assert.deepStrictEqual(
					new Linter().verify("foo;", [
						{ rules: { "max-lines": ["error", Infinity] } },
					]),
					[],
				);
			});
		});

		describe("regular expressions", () => {
			it("should accept a `pattern` that is invalid with the `u` flag", () => {
				const schema = [{ type: "string", pattern: "^\\@foo\\/" }];

				assert.deepStrictEqual(lintWithOptions(schema, ["@foo/bar"]), [
					"@foo/bar",
				]);
				assert.throws(
					() => lintWithOptions(schema, ["bar"]),
					INVALID_OPTIONS,
				);
			});

			it("should accept `patternProperties` that are invalid with the `u` flag", () => {
				const schema = [
					{
						type: "object",
						patternProperties: { "^\\@": { type: "string" } },
						additionalProperties: false,
					},
				];

				lintWithOptions(schema, [{ "@foo": "bar" }]);
				assert.throws(
					() => lintWithOptions(schema, [{ "@foo": 1 }]),
					INVALID_OPTIONS,
				);
			});
		});

		describe("`$ref`", () => {
			// Documented in docs/src/extend/custom-rules.md
			it("should ignore an incorrect `$ref` in an array schema", () => {
				lintWithOptions(
					[
						{
							definitions: { name: { type: "string" } },
							type: "object",
							properties: {
								name: { $ref: "#/definitions/name" },
							},
						},
					],
					[{ name: 1 }],
				);
			});

			it("should ignore an unresolvable remote `$ref`", () => {
				lintWithOptions(
					[{ $ref: "http://example.com/unknown.json" }],
					[1],
				);
			});

			it("should resolve a `$ref` to the draft-04 meta-schema", () => {
				const schema = [
					{ $ref: "http://json-schema.org/draft-04/schema#" },
				];

				lintWithOptions(schema, [{ type: "string" }]);
				assert.throws(
					() => lintWithOptions(schema, [{ type: "unknown" }]),
					INVALID_OPTIONS,
				);
			});

			it("should ignore validation keywords next to a `$ref`", () => {
				const schema = {
					definitions: { name: { type: "string" } },
					type: "array",
					items: { $ref: "#/definitions/name", minLength: 5 },
				};

				lintWithOptions(schema, ["foo"]);
				assert.throws(
					() => lintWithOptions(schema, [1]),
					INVALID_OPTIONS,
				);
			});

			it("should resolve a `$ref` through a property named like a keyword", () => {
				const schema = {
					shared: { required: { type: "string" } },
					type: "array",
					items: { $ref: "#/shared/required" },
				};

				lintWithOptions(schema, ["foo"]);
				assert.throws(
					() => lintWithOptions(schema, [1]),
					INVALID_OPTIONS,
				);
			});

			it("should resolve a `$ref` to a draft-04 `id`", () => {
				const schema = {
					definitions: {
						name: { id: "#compat-name", type: "string" },
					},
					type: "array",
					items: { $ref: "#compat-name" },
				};

				lintWithOptions(schema, ["foo"]);
				assert.throws(
					() => lintWithOptions(schema, [1]),
					INVALID_OPTIONS,
				);
			});

			it("should support recursive schemas", () => {
				const schema = {
					definitions: {
						node: {
							type: "object",
							properties: {
								child: { $ref: "#/definitions/node" },
							},
							additionalProperties: false,
						},
					},
					type: "array",
					items: { $ref: "#/definitions/node" },
				};

				lintWithOptions(schema, [{ child: { child: {} } }]);
				assert.throws(
					() => lintWithOptions(schema, [{ child: { other: {} } }]),
					INVALID_OPTIONS,
				);
			});
		});

		describe("`id`", () => {
			it("should allow multiple rules to have equal schemas with the same `id`", () => {
				const schema = {
					id: "compat-shared-id",
					type: "array",
					items: { type: "string" },
				};

				lintWithOptions(structuredClone(schema), ["foo"]);
				lintWithOptions(structuredClone(schema), ["foo"]);
			});

			it("should reject different schemas with the same `id`", () => {
				lintWithOptions({ id: "compat-dup-id", type: "array" }, []);
				assert.throws(
					() =>
						lintWithOptions(
							{ id: "compat-dup-id", type: "array", maxItems: 1 },
							[],
						),
					INVALID_SCHEMA,
				);
			});

			it("should accept equal `id` and `$id`", () => {
				lintWithOptions(
					{ id: "compat-both", $id: "compat-both", type: "array" },
					[],
				);
			});
		});

		describe("formats", () => {
			it("should reject a schema with an unknown format", () => {
				assert.throws(
					() =>
						lintWithOptions(
							[{ type: "string", format: "unknown" }],
							["foo"],
						),
					INVALID_SCHEMA,
				);
			});

			it("should accept a `time` without a time zone", () => {
				lintWithOptions(
					[{ type: "string", format: "time" }],
					["10:00:00"],
				);
			});

			it("should validate built-in formats", () => {
				for (const format of ["uri", "regex", "date", "email"]) {
					assert.throws(
						() =>
							lintWithOptions(
								[{ type: "string", format }],
								["["],
							),
						INVALID_OPTIONS,
					);
				}
			});
		});

		describe("keywords that are not in draft-04", () => {
			it("should ignore `nullable`", () => {
				assert.throws(
					() =>
						lintWithOptions(
							[{ type: "string", nullable: true }],
							[null],
						),
					INVALID_OPTIONS,
				);
				lintWithOptions([{ enum: ["foo"], nullable: true }], ["foo"]);
			});

			it("should ignore unknown keywords", () => {
				lintWithOptions(
					{ type: "array", prefixItems: [{ type: "string" }] },
					[1],
				);
			});
		});

		describe("error messages", () => {
			const testCases = [
				[{ type: "string" }, 1, "should be string"],
				[{ type: ["string", "null"] }, 1, "should be string,null"],
				[
					{ enum: ["a"] },
					"b",
					"should be equal to one of the allowed values",
				],
				[{ const: "a" }, "b", "should be equal to constant"],
				[{ minimum: 1 }, 0, "should be >= 1"],
				[{ minimum: 1, exclusiveMinimum: true }, 1, "should be > 1"],
				[
					{ minLength: 1 },
					"",
					"should NOT be shorter than 1 characters",
				],
				[
					{ maxLength: 1 },
					"ab",
					"should NOT be longer than 1 characters",
				],
				[{ pattern: "^a" }, "b", 'should match pattern "^a"'],
				[{ format: "uri" }, "b", 'should match format "uri"'],
				[{ minItems: 1 }, [], "should NOT have fewer than 1 items"],
				[
					{ uniqueItems: true },
					[1, 1],
					"should NOT have duplicate items (items ## 0 and 1 are identical)",
				],
				[
					{ contains: { type: "string" } },
					[1],
					"should contain a valid item",
				],
				[
					{ minProperties: 1 },
					{},
					"should NOT have fewer than 1 properties",
				],
				[
					{ propertyNames: { enum: ["a"] } },
					{ b: 1 },
					"property name 'b' is invalid",
				],
				[
					{ dependencies: { a: ["b"] } },
					{ a: 1 },
					"should have property b when property a is present",
				],
				[
					{ properties: { a: { type: "string" } }, required: ["a"] },
					{},
					"should have required property 'a'",
				],
				[{ not: { type: "string" } }, "a", "should NOT be valid"],
				[
					{ anyOf: [{ type: "string" }, { type: "null" }] },
					1,
					"should match some schema in anyOf",
				],
				[
					{ oneOf: [{ type: "string" }, { type: "null" }] },
					1,
					"should match exactly one schema in oneOf",
				],
			];

			for (const [schema, option, message] of testCases) {
				it(`should report "${message}"`, () => {
					assert.throws(
						() => lintWithOptions([schema], [option]),
						`Value ${JSON.stringify(option)} ${message}.`,
					);
				});
			}
		});

		describe("malformed schemas", () => {
			/*
			 * `Linter` doesn't validate schemas against the meta-schema, so
			 * these work for end users even though `RuleTester` rejects them.
			 */
			const testCases = {
				"an unknown `type`": [{ type: "function" }, "foo"],
				"a `null` `type`": [{ type: null }, "foo"],
				"`null` `items`": [{ type: "array", items: null }, [1]],
				"a string `uniqueItems`": [
					{ type: "array", uniqueItems: "true" },
					["foo"],
				],
				"a string `additionalProperties`": [
					{ type: "object", additionalProperties: "false" },
					{ foo: 1 },
				],
				"an array `properties`": [
					{ type: "object", properties: [] },
					{},
				],
				"a boolean `required`": [
					{
						type: "object",
						properties: { foo: { required: true } },
					},
					{},
				],
			};

			for (const [name, [schema, option]] of Object.entries(testCases)) {
				it(`should tolerate ${name}`, () => {
					lintWithOptions([schema], [option]);
				});
			}
		});

		it("should respect inherited schema properties", () => {
			const schema = Object.assign(Object.create({ type: "string" }), {
				description: "foo",
			});

			assert.throws(
				() => lintWithOptions([schema], [1]),
				INVALID_OPTIONS,
			);
		});

		it("should apply defaults, including through `$ref`", () => {
			const schema = {
				definitions: {
					options: {
						type: "object",
						properties: {
							list: { type: "array", default: [] },
							nested: {
								type: "object",
								default: {},
								properties: { foo: { default: 1 } },
							},
						},
					},
				},
				type: "array",
				items: [{ $ref: "#/definitions/options" }],
			};

			assert.deepStrictEqual(lintWithOptions(schema, [{}]), [
				{ list: [], nested: { foo: 1 } },
			]);
		});
	});

	describe("RuleTester", () => {
		beforeEach(() => {
			RuleTester.describe = (text, method) => method();
			RuleTester.it = (text, method) => method();
		});

		afterEach(() => {
			RuleTester.describe = null;
			RuleTester.it = null;
		});

		describe("schemas that should be accepted", () => {
			const testCases = {
				"an unknown keyword": [{ type: "string", elements: 1 }, "foo"],
				"an annotation such as `markdownDescription`": [
					{ type: "string", markdownDescription: "foo" },
					"foo",
				],
				"a property that also matches `patternProperties`": [
					{
						type: "object",
						properties: { foo: { type: "string" } },
						patternProperties: { "^f": { type: "string" } },
					},
					{ foo: "bar" },
				],
				"`if` without `then` and `else`": [
					{ if: { type: "string" } },
					"foo",
				],
				"`Infinity` for a number": [{ type: "integer" }, Infinity],
				"a `pattern` that is invalid with the `u` flag": [
					{ type: "string", pattern: "^\\@" },
					"@foo",
				],
			};

			for (const [name, [schema, option]] of Object.entries(testCases)) {
				it(`should accept ${name}`, () => {
					runRuleTester([schema], [option]);
				});
			}
		});

		describe("schemas that should be rejected", () => {
			const testCases = {
				"a boolean `required`": { type: "object", required: true },
				"a string `required`": { type: "object", required: "foo" },
				"an empty `required`": { type: "object", required: [] },
				"boolean `exclusiveMinimum` without `minimum`": {
					type: "number",
					exclusiveMinimum: true,
				},
				"boolean `exclusiveMaximum` without `maximum`": {
					type: "number",
					exclusiveMaximum: true,
				},
				"an unknown `type`": { type: "function" },
				"a non-array `enum`": { enum: "foo" },
				"an unknown format": { type: "string", format: "unknown" },
				"an ignored default": {
					anyOf: [
						{
							type: "object",
							properties: { foo: { default: 1 } },
						},
					],
				},
			};

			for (const [name, schema] of Object.entries(testCases)) {
				it(`should reject ${name}`, () => {
					assert.throws(
						() => runRuleTester([schema], []),
						/Schema for rule rule is invalid/u,
					);
				});
			}
		});
	});
});
