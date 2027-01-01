/**
 * @fileoverview Tests for no-redeclare rule.
 * @author Ilya Volodin
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require("../../../lib/rules/no-redeclare");
const RuleTester = require("../../../lib/rule-tester/rule-tester");
const globals = require("globals");

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester({
	languageOptions: {
		sourceType: "script",
	},
});

ruleTester.run("no-redeclare", rule, {
	valid: [
		"var a = 3; var b = function() { var a = 10; };",
		"var a = 3; a = 10;",
		{
			code: "if (true) {\n    let b = 2;\n} else {    \nlet b = 3;\n}",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "var a; class C { static { var a; } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "class C { static { var a; } } var a; ",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "function a(){} class C { static { var a; } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "var a; class C { static { function a(){} } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "class C { static { var a; } static { var a; } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "class C { static { function a(){} } static { function a(){} } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "class C { static { var a; { function a(){} } } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "class C { static { function a(){}; { function a(){} } } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "class C { static { var a; { let a; } } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "class C { static { let a; { let a; } } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "class C { static { { let a; } { let a; } } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{ code: "var Object = 0;", options: [{ builtinGlobals: false }] },
		{
			code: "var Object = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
		},
		{
			code: "var Object = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
		},
		{ code: "var top = 0;", options: [{ builtinGlobals: true }] },
		{
			code: "var top = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
				globals: globals.browser,
			},
		},
		{
			code: "var top = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: {
				ecmaVersion: 6,
				sourceType: "module",
				globals: globals.browser,
			},
		},
		{
			code: "var self = 1",
			options: [{ builtinGlobals: true }],
		},
		{
			code: "var globalThis = foo",
			options: [{ builtinGlobals: true }],
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "var globalThis = foo",
			options: [{ builtinGlobals: true }],
			languageOptions: { ecmaVersion: 2017 },
		},

		// Comments and built-ins.
		{
			code: "/*globals Array */",
			options: [{ builtinGlobals: false }],
		},
		{
			code: "/*globals a */",
			options: [{ builtinGlobals: false }],
			languageOptions: {
				globals: { a: "readonly" },
			},
		},
		{
			code: "/*globals a */",
			options: [{ builtinGlobals: false }],
			languageOptions: {
				globals: { a: "writable" },
			},
		},
		{
			code: "/*globals a:off */",
			options: [{ builtinGlobals: true }],
			languageOptions: {
				globals: { a: "readonly" },
			},
		},
		{
			code: "/*globals a */",
			options: [{ builtinGlobals: true }],
			languageOptions: {
				globals: { a: "off" },
			},
		},
		{ code: "class Object {}", options: [{ builtinGlobals: false }] },
		{
			code: "class Object {}",
			options: [{ builtinGlobals: true }],
			languageOptions: { sourceType: "module" },
		},
	],
	invalid: [
		{
			code: "class Object {}",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					messageId: "redeclaredAsBuiltin",
					data: { id: "Object" },
					line: 1,
					column: 7,
					endLine: 1,
					endColumn: 13,
				},
			],
		},
		{
			code: "/*global Foo*/ class Foo {}",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					messageId: "redeclaredBySyntax",
					data: { id: "Foo" },
					line: 1,
					column: 10,
					endLine: 1,
					endColumn: 13,
				},
			],
		},
		{
			code: "var a = 3; var a = 10;",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "switch(foo) { case a: var b = 3;\ncase b: var b = 4}",
			errors: [
				{
					message: "'b' is already defined.",
				},
			],
		},
		{
			code: "var a = 3; var a = 10;",
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "var a = {}; var a = [];",
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "var a; function a() {}",
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "function a() {} function a() {}",
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "var a = function() { }; var a = function() { }",
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "var a = function() { }; var a = new Date();",
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "var a = 3; var a = 10; var a = 15;",
			errors: [
				{
					message: "'a' is already defined.",
				},
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "var a; var a;",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "export var a; var a;",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},

		// `var` redeclaration in class static blocks. Redeclaration of functions is not allowed in class static blocks.
		{
			code: "class C { static { var a; var a; } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "class C { static { var a; { var a; } } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "class C { static { { var a; } var a; } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "class C { static { { var a; } { var a; } } }",
			languageOptions: {
				ecmaVersion: 2022,
			},
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},

		{
			code: "var Object = 0;",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Object' is already defined as a built-in global variable.",
				},
			],
		},
		{
			code: "var top = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: { globals: globals.browser },
			errors: [
				{
					message:
						"'top' is already defined as a built-in global variable.",
				},
			],
		},
		{
			code: "var a; var {a = 0, b: Object = 0} = {};",
			options: [{ builtinGlobals: true }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					message: "'a' is already defined.",
				},
				{
					message:
						"'Object' is already defined as a built-in global variable.",
				},
			],
		},
		{
			code: "var a; var {a = 0, b: Object = 0} = {};",
			options: [{ builtinGlobals: true }],
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "var a; var {a = 0, b: Object = 0} = {};",
			options: [{ builtinGlobals: true }],
			languageOptions: {
				ecmaVersion: 6,
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "var a; var {a = 0, b: Object = 0} = {};",
			options: [{ builtinGlobals: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "var globalThis = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: { ecmaVersion: 2020 },
			errors: [
				{
					message:
						"'globalThis' is already defined as a built-in global variable.",
				},
			],
		},
		{
			code: "var a; var {a = 0, b: globalThis = 0} = {};",
			options: [{ builtinGlobals: true }],
			languageOptions: { ecmaVersion: 2020 },
			errors: [
				{
					message: "'a' is already defined.",
				},
				{
					message:
						"'globalThis' is already defined as a built-in global variable.",
				},
			],
		},
		{
			code: "/*global b:false*/ var b = 1;",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'b' is already defined by a variable declaration.",
					line: 1,
					column: 10,
					endLine: 1,
					endColumn: 11,
				},
			],
		},
		{
			code: "/*global b:true*/ var b = 1;",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'b' is already defined by a variable declaration.",
					line: 1,
					column: 10,
					endLine: 1,
					endColumn: 11,
				},
			],
		},
		{
			code: "function f() { var a; var a; }",
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "function f(a) { var a; }",
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "function f() { var a; if (test) { var a; } }",
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},
		{
			code: "for (var a, a;;);",
			errors: [
				{
					message: "'a' is already defined.",
				},
			],
		},

		{
			code: "var Object = 0;",
			errors: [
				{
					message:
						"'Object' is already defined as a built-in global variable.",
				},
			],
		},
		{
			code: "var top = 0;",
			languageOptions: { globals: globals.browser },
			errors: [
				{
					message:
						"'top' is already defined as a built-in global variable.",
				},
			],
		},

		// Comments and built-ins.
		{
			code: "/*globals Array */",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 1,
					column: 11,
					endLine: 1,
					endColumn: 16,
				},
			],
		},
		{
			code: "/*globals parseInt */",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'parseInt' is already defined as a built-in global variable.",
					line: 1,
					column: 11,
					endLine: 1,
					endColumn: 19,
				},
			],
		},
		{
			code: "/*globals foo, Array */",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 1,
					column: 16,
					endLine: 1,
					endColumn: 21,
				},
			],
		},
		{
			code: "/* globals foo, Array, baz */",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 1,
					column: 17,
					endLine: 1,
					endColumn: 22,
				},
			],
		},
		{
			code: "/*global foo, Array, baz*/",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 1,
					column: 15,
					endLine: 1,
					endColumn: 20,
				},
			],
		},
		{
			code: "/*global array, Array*/",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 1,
					column: 17,
					endLine: 1,
					endColumn: 22,
				},
			],
		},
		{
			code: "/*globals a,Array*/",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 1,
					column: 13,
					endLine: 1,
					endColumn: 18,
				},
			],
		},
		{
			code: "/*globals a:readonly, Array:writable */",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 1,
					column: 23,
					endLine: 1,
					endColumn: 28,
				},
			],
		},
		{
			code: "\n/*globals Array */",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 2,
					column: 11,
					endLine: 2,
					endColumn: 16,
				},
			],
		},
		{
			code: "/*globals\nArray */",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 2,
					column: 1,
					endLine: 2,
					endColumn: 6,
				},
			],
		},
		{
			code: "\n/*globals\n\nArray*/",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 4,
					column: 1,
					endLine: 4,
					endColumn: 6,
				},
			],
		},
		{
			code: "/*globals foo,\n    Array */",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					message:
						"'Array' is already defined as a built-in global variable.",
					line: 2,
					column: 5,
					endLine: 2,
					endColumn: 10,
				},
			],
		},
		{
			code: "/*globals a */",
			options: [{ builtinGlobals: true }],
			languageOptions: { globals: { a: "readonly" } },
			errors: [
				{
					message:
						"'a' is already defined as a built-in global variable.",
					line: 1,
					column: 11,
					endLine: 1,
					endColumn: 12,
				},
			],
		},
		{
			code: "/*globals a */",
			options: [{ builtinGlobals: true }],
			languageOptions: { globals: { a: "writable" } },
			errors: [
				{
					message:
						"'a' is already defined as a built-in global variable.",
					line: 1,
					column: 11,
					endLine: 1,
					endColumn: 12,
				},
			],
		},
		{
			code: "/*globals a */ /*globals a */",
			errors: [
				{
					message: "'a' is already defined.",
					line: 1,
					column: 26,
					endLine: 1,
					endColumn: 27,
				},
			],
		},
		{
			code: "/*globals a */ /*globals a */ var a = 0",
			options: [{ builtinGlobals: true }],
			languageOptions: { globals: { a: "writable" } },
			errors: [
				{
					message:
						"'a' is already defined as a built-in global variable.",
					line: 1,
					column: 11,
					endLine: 1,
					endColumn: 12,
				},
				{
					message:
						"'a' is already defined as a built-in global variable.",
					line: 1,
					column: 26,
					endLine: 1,
					endColumn: 27,
				},
				{
					message:
						"'a' is already defined as a built-in global variable.",
					line: 1,
					column: 35,
					endLine: 1,
					endColumn: 36,
				},
			],
		},
		{
			code: "/*globals a */ var a;",
			options: [{ builtinGlobals: true }],
			languageOptions: { globals: { a: "off" } },
			errors: [
				{
					message:
						"'a' is already defined by a variable declaration.",
					line: 1,
					column: 11,
					endLine: 1,
					endColumn: 12,
				},
			],
		},

		// destructuring patterns
		{
			code: "var [a] = foo; var [a] = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 22,
				},
			],
		},
		{
			code: "var {a} = foo; var {a} = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 22,
				},
			],
		},
		{
			code: "var [...a] = foo; var [...a] = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 27,
					endLine: 1,
					endColumn: 28,
				},
			],
		},
		{
			code: "var [a = 1] = foo; var [a = 2] = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 25,
					endLine: 1,
					endColumn: 26,
				},
			],
		},
		{
			code: "var {a} = foo; var [a] = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 22,
				},
			],
		},
		{
			code: "var [a] = foo; var a = 1;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 20,
					endLine: 1,
					endColumn: 21,
				},
			],
		},
		{
			code: "var {a: {b}} = foo; var {a: [b]} = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "b" },
					line: 1,
					column: 30,
					endLine: 1,
					endColumn: 31,
				},
			],
		},
		{
			code: "var [a] = foo; var [a] = bar; var [a] = baz;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 22,
				},
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 36,
					endLine: 1,
					endColumn: 37,
				},
			],
		},
	],
});

const ruleTesterTypeScript = new RuleTester({
	languageOptions: {
		parser: require("@typescript-eslint/parser"),
		parserOptions: {
			sourceType: "script",
		},
	},
});

ruleTesterTypeScript.run("no-redeclare", rule, {
	valid: [
		`
  var a = 3;
  var b = function () {
	var a = 10;
  };
	  `,
		`
  var a = 3;
  a = 10;
	  `,
		{
			code: `
  if (true) {
	let b = 2;
  } else {
	let b = 3;
  }
		`,
			languageOptions: {
				parserOptions: {
					ecmaVersion: 6,
				},
			},
		},
		{ code: "var Object = 0;", options: [{ builtinGlobals: false }] },
		{
			code: "var Object = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: { parserOptions: { sourceType: "module" } },
		},
		{
			code: "var Object = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
		},
		{
			code: "var top = 0;",
			options: [{ builtinGlobals: false }],
		},
		{ code: "var top = 0;", options: [{ builtinGlobals: true }] },
		{
			code: "var top = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: {
				parserOptions: { ecmaFeatures: { globalReturn: true } },
			},
		},
		{
			code: "var top = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: { parserOptions: { sourceType: "module" } },
		},
		{
			code: "var self = 1;",
			options: [{ builtinGlobals: true }],
		},
		// https://github.com/eslint/typescript-eslint-parser/issues/535
		`
  function foo({ bar }: { bar: string }) {
	console.log(bar);
  }
	  `,
		`
  type AST<T extends ParserOptions> = TSESTree.Program &
	(T['range'] extends true ? { range: [number, number] } : {}) &
	(T['tokens'] extends true ? { tokens: TSESTree.Token[] } : {}) &
	(T['comment'] extends true ? { comments: TSESTree.Comment[] } : {});
  interface ParseAndGenerateServicesResult<T extends ParserOptions> {
	ast: AST<T>;
	services: ParserServices;
  }
	  `,
		`
  function A<T>() {}
  interface B<T> {}
  type C<T> = Array<T>;
  class D<T> {}
	  `,
		// Valid TypeScript declaration combinations
		`
  interface A {}
  interface A {}
	  `,
		`
  interface A {}
  class A {}
	  `,
		`
  class A {}
  namespace A {}
	  `,
		`
  interface A {}
  class A {}
  namespace A {}
	  `,
		`
  function A() {}
  namespace A {}
	  `,
		`
  function A() {}
  class A {}
	  `,
		`
  function A() {}
  class A {}
  namespace A {}
	  `,
		`
  type something = string;
  const something = 2;
	  `,
		`
  declare function a(): void;
  declare function a(): void;

  declare function b(): void;
  declare class b { }

  enum c { }
  namespace c { }

  declare enum d { }
  interface e { }
	`,
		`
  type T = 1;
  type T = 2;
		`,
		{
			code: `
  type NodeListOf = 1;
		`,
			options: [{ builtinGlobals: true }],
			languageOptions: {
				parserOptions: {
					lib: ["dom"],
					sourceType: "script",
				},
			},
		},
		// var + type-only (non-instantiated) namespace is valid
		`
	var Foo;
	namespace Foo {
		export type T = string;
	}
	`,
		// var + namespace with non-exported import alias is valid
		`
	namespace Outer {
		export namespace Inner {}
	}
	var Foo;
	namespace Foo {
		import Alias = Outer.Inner;
	}
	`,
		// var + deeply nested non-instantiated namespace is valid
		`
	var Foo;
	namespace Foo {
		namespace Bar {
			namespace Baz {
			}
		}
	}
	`,
		// globals + type-only namespace is valid
		{
			code: `
		namespace Foo {
			export type T = string;
		}
		`,
			languageOptions: {
				globals: {
					Foo: "readonly",
				},
			},
		},
		// comment + type-only namespace is valid
		`
		/* global Foo */
		namespace Foo {
			export type T = string;
		}
		`,

		// an enum merges with a namespace, in either order
		`
	enum Foo {}
	namespace Foo {
		export const a = 1;
	}
	`,
		`
	namespace Foo {
		export const a = 1;
	}
	enum Foo {}
	`,

		/*
		 * Ambient declarations emit nothing, so they are never redeclarations.
		 * The `declare` keyword sits on the `VariableDeclaration` rather than on
		 * the `VariableDeclarator`, so variables need it read from the parent.
		 */
		`
	declare var A: string;
	declare var A: string;
	`,
		`
	declare let A: string;
	declare let A: string;
	`,
		`
	declare const A: string;
	declare const A: string;
	`,
		`
	declare var A: string;
	var A: string;
	`,
		`
	var A: string;
	declare var A: string;
	`,
		`
	declare enum A {}
	declare enum A {}
	`,
		`
	declare namespace A {}
	declare namespace A {}
	`,
		{
			code: "declare class Object {}",
			options: [{ builtinGlobals: true }],
		},
		{ code: "class Object {}", options: [{ builtinGlobals: false }] },
	],
	invalid: [
		{
			code: "class Object {}",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					messageId: "redeclaredAsBuiltin",
					data: { id: "Object" },
					line: 1,
					column: 7,
					endLine: 1,
					endColumn: 13,
				},
			],
		},
		{
			code: `
	  var a = 3;
	  var a = 10;
			`,
			languageOptions: { parserOptions: { ecmaVersion: 6 } },
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  switch (foo) {
		case a:
		  var b = 3;
		case b:
		  var b = 4;
	  }
			`,
			errors: [
				{
					data: {
						id: "b",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  var a = 3;
	  var a = 10;
			`,
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  var a = {};
	  var a = [];
			`,
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  var a;
	  function a() {}
			`,
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  function a() {}
	  function a() {}
			`,
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  var a = function () {};
	  var a = function () {};
			`,
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  var a = function () {};
	  var a = new Date();
			`,
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  var a = 3;
	  var a = 10;
	  var a = 15;
			`,
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  var a;
	  var a;
			`,
			languageOptions: { parserOptions: { sourceType: "module" } },
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  export var a;
	  var a;
			`,
			languageOptions: { parserOptions: { sourceType: "module" } },
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: "var Object = 0;",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					data: {
						id: "Object",
					},
					messageId: "redeclaredAsBuiltin",
				},
			],
		},
		{
			code: "var top = 0;",
			options: [{ builtinGlobals: true }],
			languageOptions: {
				globals: { top: "readonly" },
			},
			errors: [
				{
					data: {
						id: "top",
					},
					messageId: "redeclaredAsBuiltin",
				},
			],
		},
		{
			code: `
	  var a;
	  var { a = 0, b: Object = 0 } = {};
			`,
			options: [{ builtinGlobals: true }],
			languageOptions: { parserOptions: { ecmaVersion: 6 } },
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
				{
					data: {
						id: "Object",
					},
					messageId: "redeclaredAsBuiltin",
				},
			],
		},
		{
			code: `
	  var a;
	  var { a = 0, b: Object = 0 } = {};
			`,
			options: [{ builtinGlobals: true }],
			languageOptions: {
				parserOptions: { ecmaVersion: 6, sourceType: "module" },
			},
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  var a;
	  var { a = 0, b: Object = 0 } = {};
			`,
			options: [{ builtinGlobals: true }],
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { globalReturn: true },
					ecmaVersion: 6,
				},
			},
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},
		{
			code: `
	  var a;
	  var { a = 0, b: Object = 0 } = {};
			`,
			options: [{ builtinGlobals: false }],
			languageOptions: { parserOptions: { ecmaVersion: 6 } },
			errors: [
				{
					data: {
						id: "a",
					},
					messageId: "redeclared",
				},
			],
		},

		// Notifications of readonly are moved from no-undef: https://github.com/eslint/eslint/issues/4504
		{
			code: "/*global b:false*/ var b = 1;",
			options: [{ builtinGlobals: true }],
			errors: [
				{
					data: {
						id: "b",
					},
					messageId: "redeclaredBySyntax",
				},
			],
		},

		// var + instantiated namespace
		{
			code: `
	var Foo;
	namespace Foo {
		export const a = 2;
	}
	namespace Foo {
		export const b = 4;
	}
	`,
			errors: [
				{ data: { id: "Foo" }, messageId: "redeclared" },
				{ data: { id: "Foo" }, messageId: "redeclared" },
			],
		},
		// var + namespace with export import alias is invalid
		{
			code: `
	namespace Outer {
		export namespace Inner {}
	}
	var Foo;
	namespace Foo {
		export import Alias = Outer.Inner;
	}
	`,
			errors: [{ data: { id: "Foo" }, messageId: "redeclared" }],
		},
		// globals + instantiated namespace
		{
			code: `
		namespace Foo {
			export const a = 1;
		}

		namespace Bar {
			export const a = 1;
		}
		`,
			languageOptions: {
				globals: {
					Foo: "readonly",
					Bar: "readonly",
				},
			},
			errors: [
				{ data: { id: "Foo" }, messageId: "redeclaredAsBuiltin" },
				{ data: { id: "Bar" }, messageId: "redeclaredAsBuiltin" },
			],
		},
		// comments + instantiated namespace
		{
			code: `
		/* global Foo */
		namespace Foo {
			export const a = 1;
		}

		/* global Bar */
		namespace Bar {
			export const a = 1;
		}
		`,
			errors: [
				{ data: { id: "Foo" }, messageId: "redeclaredBySyntax" },
				{ data: { id: "Bar" }, messageId: "redeclaredBySyntax" },
			],
		},
		// mixed globals/comments + instantiated namespace
		{
			code: `
		namespace Foo {
			export const a = 1;
		}

		/* global Bar */
		namespace Bar {
			export const a = 1;
		}
		`,
			languageOptions: {
				globals: {
					Foo: "readonly",
				},
			},
			errors: [
				{ data: { id: "Foo" }, messageId: "redeclaredAsBuiltin" },
				{ data: { id: "Bar" }, messageId: "redeclaredBySyntax" },
			],
		},
		// var + deeply nested instantiated namespace
		{
			code: `
	var Foo;
	namespace Foo {
		namespace Bar {
			namespace Baz {
				export const qux = 1;
			}
		}
	}
	`,
			errors: [{ data: { id: "Foo" }, messageId: "redeclared" }],
		},

		// destructuring patterns are never mergeable
		{
			code: "var [a] = foo; var [a] = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 22,
				},
			],
		},
		{
			code: "var {a} = foo; var {a} = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 22,
				},
			],
		},
		{
			code: "var [...a] = foo; var [...a] = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 27,
					endLine: 1,
					endColumn: 28,
				},
			],
		},
		{
			code: "var [a = 1] = foo; var [a = 2] = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 25,
					endLine: 1,
					endColumn: 26,
				},
			],
		},
		{
			code: "var {a} = foo; var [a] = bar;",
			errors: [
				{
					messageId: "redeclared",
					data: { id: "a" },
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 22,
				},
			],
		},

		// a destructured binding is a value, so it can't merge with an interface either
		{
			code: `
	var [Foo] = bar;
	interface Foo {}
	namespace Foo {
		export const a = 1;
	}
	`,
			errors: [
				{
					messageId: "redeclared",
					data: { id: "Foo" },
					line: 4,
					column: 12,
					endLine: 4,
					endColumn: 15,
				},
			],
		},

		// enums merge with namespaces, but not with variables or functions
		{
			code: `
	var Foo;
	enum Foo {}
	`,
			errors: [
				{
					messageId: "redeclared",
					data: { id: "Foo" },
					line: 3,
					column: 7,
					endLine: 3,
					endColumn: 10,
				},
			],
		},
		{
			code: `
	function Foo() {}
	enum Foo {}
	`,
			errors: [
				{
					messageId: "redeclared",
					data: { id: "Foo" },
					line: 3,
					column: 7,
					endLine: 3,
					endColumn: 10,
				},
			],
		},

		// enums merge with namespaces, but not with each other
		{
			code: `
	enum Foo {}
	enum Foo {}
	`,
			errors: [
				{
					messageId: "redeclared",
					data: { id: "Foo" },
					line: 3,
					column: 7,
					endLine: 3,
					endColumn: 10,
				},
			],
		},
		{
			code: `
	enum Foo {
		A,
	}
	enum Foo {
		B = 1,
	}
	`,
			errors: [
				{
					messageId: "redeclared",
					data: { id: "Foo" },
					line: 5,
					column: 7,
					endLine: 5,
					endColumn: 10,
				},
			],
		},
		{
			code: `
	const enum Foo {}
	const enum Foo {}
	`,
			errors: [
				{
					messageId: "redeclared",
					data: { id: "Foo" },
					line: 3,
					column: 13,
					endLine: 3,
					endColumn: 16,
				},
			],
		},

		// a namespace can't rescue two enums
		{
			code: `
	enum Foo {}
	enum Foo {}
	namespace Foo {
		export const a = 1;
	}
	`,
			errors: [
				{
					messageId: "redeclared",
					data: { id: "Foo" },
					line: 3,
					column: 7,
					endLine: 3,
					endColumn: 10,
				},
				{
					messageId: "redeclared",
					data: { id: "Foo" },
					line: 4,
					column: 12,
					endLine: 4,
					endColumn: 15,
				},
			],
		},
		{
			code: `
	namespace Foo {
		export const a = 1;
	}
	enum Foo {}
	enum Foo {}
	`,
			errors: [
				{
					messageId: "redeclared",
					data: { id: "Foo" },
					line: 5,
					column: 7,
					endLine: 5,
					endColumn: 10,
				},
				{
					messageId: "redeclared",
					data: { id: "Foo" },
					line: 6,
					column: 7,
					endLine: 6,
					endColumn: 10,
				},
			],
		},

		// enum + enum with a global of the same name
		{
			code: `
	enum Foo {}
	enum Foo {}
	`,
			languageOptions: {
				globals: {
					Foo: "readonly",
				},
			},
			errors: [
				{
					messageId: "redeclaredAsBuiltin",
					data: { id: "Foo" },
					line: 2,
					column: 7,
					endLine: 2,
					endColumn: 10,
				},
				{
					messageId: "redeclaredAsBuiltin",
					data: { id: "Foo" },
					line: 3,
					column: 7,
					endLine: 3,
					endColumn: 10,
				},
			],
		},
	],
});
