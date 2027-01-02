/**
 * @fileoverview Tests for no-var rule.
 * @author Jamund Ferguson
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require("../../../lib/rules/no-var"),
	RuleTester = require("../../../lib/rule-tester/rule-tester");

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester({
	languageOptions: { ecmaVersion: 6, sourceType: "script" },
});

ruleTester.run("no-var", rule, {
	valid: [
		"const JOE = 'schmoe';",
		"let moo = 'car';",
		{
			code: "const JOE = 'schmoe';",
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
		},
		{
			code: "let moo = 'car';",
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
		},
		{
			code: "using moo = 'car';",
			languageOptions: {
				sourceType: "module",
				ecmaVersion: 2026,
			},
		},
		{
			code: "await using moo = 'car';",
			languageOptions: {
				sourceType: "module",
				ecmaVersion: 2026,
			},
		},
	],

	invalid: [
		{
			code: "var foo = bar;",
			output: "let foo = bar;",
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					messageId: "unexpectedVar",
				},
			],
		},
		{
			code: "var foo = bar, toast = most;",
			output: "let foo = bar, toast = most;",
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					messageId: "unexpectedVar",
				},
			],
		},
		{
			code: "var foo = bar; let toast = most;",
			output: "let foo = bar; let toast = most;",
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					messageId: "unexpectedVar",
				},
			],
		},
		{
			code: "for (var a of b) { console.log(a); }",
			output: "for (let a of b) { console.log(a); }",
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					messageId: "unexpectedVar",
				},
			],
		},
		{
			code: "for (var a in b) { console.log(a); }",
			output: "for (let a in b) { console.log(a); }",
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					messageId: "unexpectedVar",
				},
			],
		},
		{
			code: "function foo() { for (var a = 0 in b) { console.log(a); } }",
			output: null,
			languageOptions: { ecmaVersion: 2017 },
			errors: [
				{
					messageId: "unexpectedVar",
				},
			],
		},
		{
			code: "for (let a of b) { var c = 1; console.log(c); }",
			output: "for (let a of b) { let c = 1; console.log(c); }",
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					messageId: "unexpectedVar",
				},
			],
		},
		{
			code: "for (var i = 0; i < list.length; ++i) { foo(i) }",
			output: "for (let i = 0; i < list.length; ++i) { foo(i) }",
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					messageId: "unexpectedVar",
				},
			],
		},
		{
			code: "for (var i = 0, i = 0; false;);",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					messageId: "unexpectedVar",
				},
			],
		},
		{
			code: "var i = 0; for (var i = 1; false;); console.log(i);",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					messageId: "unexpectedVar",
				},
				{
					messageId: "unexpectedVar",
				},
			],
		},

		// Not fix if it's redeclared or it's used from outside of the scope or it's declared on a case chunk.
		{
			code: "var a, b, c; var a;",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{ messageId: "unexpectedVar" },
				{ messageId: "unexpectedVar" },
			],
		},
		{
			code: "var a; if (b) { var a; }",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{ messageId: "unexpectedVar" },
				{ messageId: "unexpectedVar" },
			],
		},
		{
			code: "if (foo) { var a, b, c; } a;",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "for (var i = 0; i < 10; ++i) {} i;",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "for (var a in obj) {} a;",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "for (var a of list) {} a;",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "switch (a) { case 0: var b = 1 }",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},

		// Don't fix if the variable is in a loop and the behavior might change.
		{
			code: "for (var a of b) { arr.push(() => a); }",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "for (let a of b) { var c; console.log(c); c = 'hello'; }",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},

		// https://github.com/eslint/eslint/issues/7950
		{
			code: "var a = a",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var {a = a} = {}",
			output: null,
			languageOptions: {
				ecmaVersion: 2015,
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var {a = b, b} = {}",
			output: null,
			languageOptions: {
				ecmaVersion: 2015,
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var {a, b = a} = {}",
			output: "let {a, b = a} = {}",
			languageOptions: {
				ecmaVersion: 2015,
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var a = b, b = 1",
			output: null,
			languageOptions: {
				ecmaVersion: 2015,
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var a = b; var b = 1",
			output: "let a = b; var b = 1",
			languageOptions: {
				ecmaVersion: 2015,
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{ messageId: "unexpectedVar" },
				{ messageId: "unexpectedVar" },
			],
		},

		/*
		 * This case is not in TDZ, but it's very hard to distinguish the reference is in TDZ or not.
		 * So this rule does not fix it for safe.
		 */
		{
			code: "function foo() { a } var a = 1; foo()",
			output: null,
			languageOptions: {
				ecmaVersion: 2015,
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},

		// https://github.com/eslint/eslint/issues/7961
		{
			code: "if (foo) var bar = 1;",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					messageId: "unexpectedVar",
				},
			],
		},

		// https://github.com/eslint/eslint/issues/9520
		{
			code: "var foo = 1",
			output: null,
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "{ var foo = 1 }",
			output: null,
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "if (true) { var foo = 1 }",
			output: null,
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var foo = 1",
			output: "let foo = 1",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},

		// https://github.com/eslint/eslint/issues/11594
		{
			code: "declare var foo = 2;",
			output: "declare let foo = 2;",
			languageOptions: {
				ecmaVersion: 6,
				sourceType: "module",
				parser: require("../../fixtures/parsers/typescript-parsers/declare-var"),
			},
			errors: [{ messageId: "unexpectedVar" }],
		},

		// https://github.com/eslint/eslint/issues/11830
		{
			code: "function foo() { var let; }",
			output: null,
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function foo() { var { let } = {}; }",
			output: null,
			errors: [{ messageId: "unexpectedVar" }],
		},

		// https://github.com/eslint/eslint/issues/16610
		{
			code: "var fx = function (i = 0) { if (i < 5) { return fx(i + 1); } console.log(i); }; fx();",
			output: "let fx = function (i = 0) { if (i < 5) { return fx(i + 1); } console.log(i); }; fx();",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var foo = function () { foo() };",
			output: "let foo = function () { foo() };",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var foo = () => foo();",
			output: "let foo = () => foo();",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var foo = (function () { foo(); })();",
			output: null,
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var foo = bar(function () { foo(); });",
			output: null,
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var bar = foo, foo = function () { foo(); };",
			output: null,
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var bar = foo; var foo = function () { foo(); };",
			output: "let bar = foo; var foo = function () { foo(); };",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [
				{ messageId: "unexpectedVar" },
				{ messageId: "unexpectedVar" },
			],
		},
		{
			code: "var { foo = foo } = function () { foo(); };",
			output: null,
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var { bar = foo, foo } = function () { foo(); };",
			output: null,
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "var bar = function () { foo(); }; var foo = function() {};",
			output: "let bar = function () { foo(); }; var foo = function() {};",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [
				{ messageId: "unexpectedVar" },
				{ messageId: "unexpectedVar" },
			],
		},

		// https://github.com/eslint/eslint/issues/20209
		{
			code: "export function a() { console.log(o); var o; return o; }",
			output: null,
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function test() { console.log(x); var x = 1; }",
			output: null,
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function test() { console.log(x); var x = 1; }",
			output: null,
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function test() { if (foo) { console.log(x); } var x = 1; }",
			output: null,
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function a() { if (something) { console.log(o); } var o; return o; }",
			output: null,
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function b() { if (something) { console.log(o); var o; return o; } }",
			output: null,
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function test() { var y = x; var x = 1; }",
			output: "function test() { let y = x; var x = 1; }",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [
				{ messageId: "unexpectedVar" },
				{ messageId: "unexpectedVar" },
			],
		},
		{
			code: "var a = 1; function test() { console.log(a); var a = 2; }",
			output: "let a = 1; function test() { console.log(a); var a = 2; }",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [
				{ messageId: "unexpectedVar" },
				{ messageId: "unexpectedVar" },
			],
		},

		// https://github.com/eslint/eslint/issues/21194
		{
			// `let` here would be a syntax error.
			code: "function f() { try {} catch (e) { var e = 1; } }",
			output: null,
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function f() { try {} catch (e) { var e; } }",
			output: null,
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			// `let` here is valid, but assigns a new binding instead of `e`.
			code: "function f() { try {} catch (e) { { var e = 1; } } }",
			output: null,
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function f() { try {} catch (e) { try {} catch (x) { var e = 1; } } }",
			output: null,
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function f() { try {} catch (e) { for (var e of []) {} } }",
			output: null,
			errors: [{ messageId: "unexpectedVar" }],
		},

		// Declarations that do not conflict with the catch parameter are still fixed.
		{
			code: "function f() { try {} catch (e) { var x = 1; } }",
			output: "function f() { try {} catch (e) { let x = 1; } }",
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function f() { try {} catch (e) {} var e = 1; }",
			output: "function f() { try {} catch (e) {} let e = 1; }",
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function f() { try {} catch (e) { function g() { var e = 1; } } }",
			output: "function f() { try {} catch (e) { function g() { let e = 1; } } }",
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			// A class static block is a variable scope of its own.
			code: "function f() { try {} catch (e) { class C { static { var e = 1; } } } }",
			output: "function f() { try {} catch (e) { class C { static { let e = 1; } } } }",
			languageOptions: { ecmaVersion: 2022 },
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function wrap() { foo(); var a = 1; function foo() { console.log(a); } }",
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function wrap() { var a = 1; foo(); function foo() { console.log(a); } }",
			output: "function wrap() { let a = 1; foo(); function foo() { console.log(a); } }",
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function wrap() { bar(); var a = 1; function bar() { function inner() { console.log(a); } inner(); } }",
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function wrap() { var b = foo(), a = 1; function foo() { console.log(a); } }",
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "function wrap() { foo(); var a = 1; var b = 2; function foo() { console.log(a); } }",
			output: "function wrap() { foo(); var a = 1; let b = 2; function foo() { console.log(a); } }",
			errors: [
				{ messageId: "unexpectedVar" },
				{ messageId: "unexpectedVar" },
			],
		},
		{
			code: "function wrap() { function foo() {} foo(); if (bar) { var a = 1; function foo() { console.log(a); } foo (); } }",
			output: "function wrap() { function foo() {} foo(); if (bar) { let a = 1; function foo() { console.log(a); } foo (); } }",
			errors: [{ messageId: "unexpectedVar" }],
		},

		// https://github.com/eslint/eslint/issues/21387
		{
			code: "/*eslint one-var:error*/ function f(a) { var b = 1; var a; }",
			output: "/*eslint one-var:error*/ function f(a) { let b = 1; var a; }",
			errors: 3,
		},
		{
			code: "/*eslint one-var:error*/ function f() { var b = 1; var c = 2; }",
			output: "/*eslint one-var:error*/ function f() { let b = 1; let c = 2; }",
			errors: 3,
		},
	],
});

const ruleTesterTypeScript = new RuleTester({
	languageOptions: {
		parser: require("@typescript-eslint/parser"),
	},
});

ruleTesterTypeScript.run("no-var", rule, {
	valid: ["declare global { var bar: 'car' }"],
	invalid: [
		{
			code: "declare var x: number",
			output: "declare let x: number",
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "declare namespace ns { var bar: 'car' }",
			output: "declare namespace ns { let bar: 'car' }",
			errors: [{ messageId: "unexpectedVar" }],
		},
		{
			code: "declare module 'module' { var bar: 'car' }",
			output: "declare module 'module' { let bar: 'car' }",
			errors: [{ messageId: "unexpectedVar" }],
		},
	],
});
