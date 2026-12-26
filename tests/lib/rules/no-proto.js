/**
 * @fileoverview Tests for no-proto rule.
 * @author Ilya Volodin
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require("../../../lib/rules/no-proto"),
	RuleTester = require("../../../lib/rule-tester/rule-tester");

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester();

ruleTester.run("no-proto", rule, {
	valid: [
		"var a = test[__proto__];",
		"var __proto__ = null;",
		{ code: "foo[`__proto`] = null;", languageOptions: { ecmaVersion: 6 } },
		{
			code: "foo[`__proto__\n`] = null;",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "class C { #__proto__; foo() { this.#__proto__; } }",
			languageOptions: { ecmaVersion: 2022 },
		},
		"const a = { __proto__: test };",
		"const { a: __proto__ } = test;",
		"const { [__proto__]: a } = test;",
		"const { a = { __proto__: null } } = obj;",
		"const { ...__proto__ } = obj;",
	],
	invalid: [
		{
			code: "var a = test.__proto__;",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 9,
					endLine: 1,
					endColumn: 23,
				},
			],
		},
		{
			code: "var a = test['__proto__'];",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 9,
					endLine: 1,
					endColumn: 26,
				},
			],
		},
		{
			code: "var a = test[`__proto__`];",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 9,
					endLine: 1,
					endColumn: 26,
				},
			],
		},
		{
			code: "test[`__proto__`] = function () {};",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 1,
					endLine: 1,
					endColumn: 18,
				},
			],
		},
		{
			code: "const { __proto__ } = test;",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 9,
					endLine: 1,
					endColumn: 18,
				},
			],
		},
		{
			code: "const { __proto__: a } = test;",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 9,
					endLine: 1,
					endColumn: 18,
				},
			],
		},
		{
			code: "const { '__proto__': a } = test;",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 9,
					endLine: 1,
					endColumn: 20,
				},
			],
		},
		{
			code: "const { [`__proto__`]: a } = test;",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 10,
					endLine: 1,
					endColumn: 21,
				},
			],
		},
		{
			code: "const { __proto__ = foo } = test;",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 9,
					endLine: 1,
					endColumn: 18,
				},
			],
		},
		{
			code: "const { a: { __proto__ } } = test;",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 14,
					endLine: 1,
					endColumn: 23,
				},
			],
		},
		{
			code: "const [{ __proto__ }] = test;",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 10,
					endLine: 1,
					endColumn: 19,
				},
			],
		},
		{
			code: "({ __proto__: a } = test);",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 4,
					endLine: 1,
					endColumn: 13,
				},
			],
		},
		{
			code: "({ __proto__: a } = { __proto__: null });",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 4,
					endLine: 1,
					endColumn: 13,
				},
			],
		},
		{
			code: "function foo({ __proto__ }) {}",
			errors: [
				{
					messageId: "unexpectedProto",
					line: 1,
					column: 16,
					endLine: 1,
					endColumn: 25,
				},
			],
		},
	],
	fatal: [
		{
			name: "options provided when schema allows none",
			options: [1],
			error: { name: "SchemaValidationError" },
		},
	],
});
