/**
 * @fileoverview Tests for no-use-before-define rule.
 * @author Ilya Volodin
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require("../../../lib/rules/no-use-before-define"),
	RuleTester = require("../../../lib/rule-tester/rule-tester");

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester({
	languageOptions: {
		ecmaVersion: 5,
		sourceType: "script",
	},
});

ruleTester.run("no-use-before-define", rule, {
	valid: [
		"unresolved",
		"Array",
		"function foo () { arguments; }",
		"var a=10; alert(a);",
		"function b(a) { alert(a); }",
		"Object.hasOwnProperty.call(a);",
		"function a() { alert(arguments);}",
		{
			code: "a(); function a() { alert(arguments); }",
			options: ["nofunc"],
		},
		{
			code: "(() => { var a = 42; alert(a); })();",
			languageOptions: { ecmaVersion: 6 },
		},
		"a(); try { throw new Error() } catch (a) {}",
		{ code: "class A {} new A();", languageOptions: { ecmaVersion: 6 } },
		"var a = 0, b = a;",
		{
			code: "var {a = 0, b = a} = {};",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "var [a = 0, b = a] = {};",
			languageOptions: { ecmaVersion: 6 },
		},
		"function foo() { foo(); }",
		"var foo = function() { foo(); };",
		"var a; for (a in a) {}",
		{ code: "var a; for (a of a) {}", languageOptions: { ecmaVersion: 6 } },
		{
			code: "let a; class C { static { a; } }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static { let a; a; } }",
			languageOptions: { ecmaVersion: 2022 },
		},

		// Block-level bindings
		{
			code: '"use strict"; a(); { function a() {} }',
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: '"use strict"; { a(); function a() {} }',
			options: ["nofunc"],
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "switch (foo) { case 1:  { a(); } default: { let a; }}",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "a(); { let a = function () {}; }",
			languageOptions: { ecmaVersion: 6 },
		},

		// object style options
		{
			code: "a(); function a() { alert(arguments); }",
			options: [{ functions: false }],
		},
		{
			code: '"use strict"; { a(); function a() {} }',
			options: [{ functions: false }],
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "function foo() { new A(); } class A {};",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
		},

		// "variables" option
		{
			code: "function foo() { bar; } var bar;",
			options: [{ variables: false }],
		},
		{
			code: "var foo = () => bar; var bar;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "class C { static { () => foo; let foo; } }",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},

		// Tests related to class definition evaluation. These are not TDZ errors.
		{
			code: "class C extends (class { method() { C; } }) {}",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "(class extends (class { method() { C; } }) {});",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "const C = (class extends (class { method() { C; } }) {});",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "class C extends (class { field = C; }) {}",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class extends (class { field = C; }) {});",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "const C = (class extends (class { field = C; }) {});",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { [() => C](){} }",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "(class C { [() => C](){} });",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "const C = class { [() => C](){} };",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "class C { static [() => C](){} }",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "(class C { static [() => C](){} });",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "const C = class { static [() => C](){} };",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "class C { [() => C]; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { [() => C]; });",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "const C = class { [() => C]; };",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static [() => C]; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { static [() => C]; });",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "const C = class { static [() => C]; };",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { method() { C; } }",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "(class C { method() { C; } });",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "const C = class { method() { C; } };",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "class C { static method() { C; } }",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "(class C { static method() { C; } });",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "const C = class { static method() { C; } };",
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "class C { field = C; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { field = C; });",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "const C = class { field = C; };",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static field = C; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { static field = C; });",
			languageOptions: { ecmaVersion: 2022 },
		}, // `const C = class { static field = C; };` is TDZ error
		{
			code: "class C { static field = class { static field = C; }; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { static field = class { static field = C; }; });",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { field = () => C; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { field = () => C; });",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "const C = class { field = () => C; };",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static field = () => C; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { static field = () => C; });",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "const C = class { static field = () => C; };",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { field = class extends C {}; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { field = class extends C {}; });",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "const C = class { field = class extends C {}; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static field = class extends C {}; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { static field = class extends C {}; });",
			languageOptions: { ecmaVersion: 2022 },
		}, // `const C = class { static field = class extends C {}; };` is TDZ error
		{
			code: "class C { static field = class { [C]; }; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { static field = class { [C]; }; });",
			languageOptions: { ecmaVersion: 2022 },
		}, // `const C = class { static field = class { [C]; } };` is TDZ error
		{
			code: "const C = class { static field = class { field = C; }; };",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { method() { a; } } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "class C { static method() { a; } } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: "class C { field = a; } let a;", // `class C { static field = a; } let a;` is TDZ error
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { field = D; } class D {}", // `class C { static field = D; } class D {}` is TDZ error
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { field = class extends D {}; } class D {}", // `class C { static field = class extends D {}; } class D {}` is TDZ error
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { field = () => a; } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static field = () => a; } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { field = () => D; } class D {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static field = () => D; } class D {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static field = class { field = a; }; } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static { C; } }", // `const C = class { static { C; } }` is TDZ error
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static { C; } static {} static { C; } }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { static { C; } })",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static { class D extends C {} } }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static { (class { static { C } }) } }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static { () => C; } }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(class C { static { () => C; } })",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "const C = class { static { () => C; } }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static { () => D; } } class D {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { static { () => a; } } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "const C = class C { static { C.x; } }",
			languageOptions: { ecmaVersion: 2022 },
		},

		// "allowNamedExports" option
		{
			code: "export { a }; const a = 1;",
			options: [{ allowNamedExports: true }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
		},
		{
			code: "export { a as b }; const a = 1;",
			options: [{ allowNamedExports: true }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
		},
		{
			code: "export { a, b }; let a, b;",
			options: [{ allowNamedExports: true }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
		},
		{
			code: "export { a }; var a;",
			options: [{ allowNamedExports: true }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
		},
		{
			code: "export { f }; function f() {}",
			options: [{ allowNamedExports: true }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
		},
		{
			code: "export { C }; class C {}",
			options: [{ allowNamedExports: true }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
		},
		{
			code: "const App = () => <div/>; <App />;",
			languageOptions: {
				ecmaVersion: 6,
				parserOptions: { ecmaFeatures: { jsx: true } },
			},
		},
		{
			code: "let Foo, Bar; <Foo><Bar /></Foo>;",
			languageOptions: {
				ecmaVersion: 6,
				parserOptions: { ecmaFeatures: { jsx: true } },
			},
		},
		{
			code: "function App() { return <div/> } <App />;",
			languageOptions: {
				ecmaVersion: 6,
				parserOptions: { ecmaFeatures: { jsx: true } },
			},
		},
		{
			code: "<App />; function App() { return <div/> }",
			options: [{ functions: false }],
			languageOptions: {
				ecmaVersion: 6,
				parserOptions: { ecmaFeatures: { jsx: true } },
			},
		},

		// IIFEs: deferred code inside an IIFE is still a separate execution context
		{
			code: "(() => () => a)(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(() => { function f() { a; } })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(() => { class C { m() { a; } } })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},

		// IIFEs: the function's own name is defined inside the function scope
		"(function fn() { fn(); })();",
		{
			code: "(function fn() { fn(); })();",
			options: [{ variables: false }],
		},

		// not immediately invoked: the function expression is not the callee
		{
			code: "const f = () => { a; }; let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},

		// calling a function after its declaration but before the referenced variable is initialized is not detected
		{
			code: "const f = () => { a; }; f(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "foo(() => { a; }); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},

		// generators are not immediately invoked: the body is suspended before the first statement
		{
			code: "(function* () { a; })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(async function* () { a; })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},

		/*
		 * async functions are not immediately invoked: the body can suspend at any
		 * `await`, and everything that follows it is evaluated in a later job.
		 */
		{
			code: "(async () => { await 0; a; })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(async () => { if (foo) { await 0; } a; })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "(async () => { for await (const item of items) {} a; })();",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},

		// `.call()`/`.apply()` are not syntactically IIFEs
		{
			code: "(function () { a; }).call(null); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
		},

		// IIFEs in an initializer, with the default options
		{
			// the generator body isn't evaluated, so `a` is already initialized
			code: "const a = (function* () { a; })();",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "const a = foo(() => a);",
			options: [{ ignoreSelfReferencesInCallbacks: true }],
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const a = test((t) => { console.log(`foo: ${a}`); return t; });",
			options: [{ ignoreSelfReferencesInCallbacks: true }],
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const foo = 'bar'; const a = (() => b)();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const a = (() => () => a)();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const a = array.map(x => a.length);",
			options: [{ ignoreSelfReferencesInCallbacks: true }],
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const a = (cb => cb())(() => a);",
			options: [{ ignoreSelfReferencesInCallbacks: true }],
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const a = [undefined].map((x = a) => x);",
			options: [{ ignoreSelfReferencesInCallbacks: true }],
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const a = [1].map(() => a).filter(Boolean);",
			options: [{ ignoreSelfReferencesInCallbacks: true }],
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = class { foo() { return N; } bar() {} }.prototype.foo();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = class { foo() { return C; } bar() {} }.prototype.bar();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = class { static foo() {} bar() {} }.foo();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = new (class { foo() { return C; } bar() {} })().bar();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = class { foo() { return C; } bar() {} }.prototype['bar']();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = class { foo() { return C; } bar() {} }['prototype']['bar']();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = class C { foo() { return C; } }.prototype.foo();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = class { *foo() { return C; } }.prototype.foo();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = class { foo() { return C; } }.prototype.foo.bind();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = ({ prop: class { foo() { return C; } }, foo() { return 0; } }).foo();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = ({ foo() { return 0; }, bar() { return C; } }).foo();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = ({ async foo() { await 0; C; } }).foo();",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "const C = ({ prop: class { foo() { return C; } bar() {} } }).prop.prototype.bar();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const C = ({ prop: class { foo() { return C; } }, bar: class { foo() { return 0; } } }).bar.prototype.foo();",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "const a = (async () => { await 0; a; })();",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "const a = (async () => { await 0; void a; })();",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "const a = (async () => { if (foo) { await 0; } a; })();",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "const a = (async () => { for await (const item of items) {} a; })();",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "(async () => { for await (const item of items) { a; } })(); let a;",
			options: [{ variables: false }],
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "const C = class { async foo() { await 0; return typeof C; } }.prototype.foo();",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
		{
			code: "const C = class { static async foo() { await 0; return typeof C; } }.foo();",
			languageOptions: {
				ecmaVersion: 2022,
			},
		},
	],
	invalid: [
		{
			code: "a++; var a=19;",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "a++; var a=19;",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "a++; var a=19;",
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "a(); var a=function() {};",
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "alert(a[1]); var a=[1,3];",
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "a(); function a() { alert(b); var b=10; a(); }",
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
				{
					messageId: "usedBeforeDefined",
					data: { name: "b" },
				},
			],
		},
		{
			code: "a(); var a=function() {};",
			options: ["nofunc"],
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(() => { alert(a); var a = 42; })();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(() => a())(); function a() { }",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: '"use strict"; a(); { function a() {} }',
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "a(); try { throw new Error() } catch (foo) {var a;}",
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "var f = () => a; var a;",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "new A(); class A {};",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "A" },
				},
			],
		},
		{
			code: "function foo() { new A(); } class A {};",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "A" },
				},
			],
		},
		{
			code: "new A(); var A = class {};",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "A" },
				},
			],
		},
		{
			code: "function foo() { new A(); } var A = class {};",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "A" },
				},
			],
		},

		// Block-level bindings
		{
			code: "a++; { var a; }",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: '"use strict"; { a(); function a() {} }',
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "{a; let a = 1}",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "switch (foo) { case 1: a();\n default: \n let a;}",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "if (true) { function foo() { a; } let a;}",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},

		// object style options
		{
			code: "a(); var a=function() {};",
			options: [{ functions: false, classes: false }],
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "new A(); class A {};",
			options: [{ functions: false, classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "A" },
				},
			],
		},
		{
			code: "new A(); var A = class {};",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "A" },
				},
			],
		},
		{
			code: "function foo() { new A(); } var A = class {};",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "A" },
				},
			],
		},

		// invalid initializers
		{
			code: "var a = a;",
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "let a = a + b;",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = foo(a);",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "function foo(a = a) {}",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "var {a = a} = [];",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "var [a = a] = [];",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "var {b = a, a} = {};",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "var [b = a, a] = {};",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "var {a = 0} = a;",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "var [a = 0] = a;",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "for (var a in a) {}",
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "for (var a of a) {}",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},

		// "variables" option
		{
			code: "function foo() { bar; var bar = 1; } var bar;",
			options: [{ variables: false }],
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "bar" },
				},
			],
		},
		{
			code: "foo; var foo;",
			options: [{ variables: false }],
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "foo" },
				},
			],
		},

		// https://github.com/eslint/eslint/issues/10227
		{
			code: "for (let x = x;;); let x = 0",
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "x" },
				},
			],
		},
		{
			code: "for (let x in xs); let xs = []",
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "xs" },
				},
			],
		},
		{
			code: "for (let x of xs); let xs = []",
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "xs" },
				},
			],
		},
		{
			code: "try {} catch ({message = x}) {} let x = ''",
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "x" },
				},
			],
		},
		{
			code: "with (obj) x; let x = {}",
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "x" },
				},
			],
		},

		// WithStatements.
		{
			code: "with (x); let x = {}",
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "x" },
				},
			],
		},
		{
			code: "with (obj) { x } let x = {}",
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "x" },
				},
			],
		},
		{
			code: "with (obj) { if (a) { x } } let x = {}",
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "x" },
				},
			],
		},
		{
			code: "with (obj) { (() => { if (a) { x } })() } let x = {}",
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "x" },
				},
			],
		},

		// Tests related to class definition evaluation. These are TDZ errors.
		{
			code: "class C extends C {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class extends C {};",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "class C extends (class { [C](){} }) {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class extends (class { [C](){} }) {};",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "class C extends (class { static field = C; }) {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class extends (class { static field = C; }) {};",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "class C { [C](){} }",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "(class C { [C](){} });",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { [C](){} };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "class C { static [C](){} }",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "(class C { static [C](){} });",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { static [C](){} };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "class C { [C]; }",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "(class C { [C]; });",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { [C]; };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "class C { [C] = foo; }",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "(class C { [C] = foo; });",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { [C] = foo; };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "class C { static [C]; }",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "(class C { static [C]; });",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { static [C]; };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "class C { static [C] = foo; }",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "(class C { static [C] = foo; });",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { static [C] = foo; };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { static field = C; };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { static field = class extends C {}; };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { static field = class { [C]; } };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { static field = class { static field = C; }; };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "class C extends D {} class D {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "D" },
				},
			],
		},
		{
			code: "class C extends (class { [a](){} }) {} let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C extends (class { static field = a; }) {} let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { [a]() {} } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { static [a]() {} } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { [a]; } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { static [a]; } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { [a] = foo; } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { static [a] = foo; } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { static field = a; } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { static field = D; } class D {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "D" },
				},
			],
		},
		{
			code: "class C { static field = class extends D {}; } class D {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "D" },
				},
			],
		},
		{
			code: "class C { static field = class { [a](){} } } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { static field = class { static field = a; }; } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const C = class { static { C; } };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { static { (class extends C {}); } };",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "class C { static { a; } } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { static { D; } } class D {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "D" },
				},
			],
		},
		{
			code: "class C { static { (class extends D {}); } } class D {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "D" },
				},
			],
		},
		{
			code: "class C { static { (class { [a](){} }); } } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "class C { static { (class { static field = a; }); } } let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(class C extends C {});",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "(class C extends (class { [C](){} }) {});",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "(class C extends (class { static field = C; }) {});",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},

		// "allowNamedExports" option
		{
			code: "export { a }; const a = 1;",
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "export { a }; const a = 1;",
			options: [{}],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "export { a }; const a = 1;",
			options: [{ allowNamedExports: false }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "export { a }; const a = 1;",
			options: ["nofunc"],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "export { a as b }; const a = 1;",
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "export { a, b }; let a, b;",
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
				{
					messageId: "usedBeforeDefined",
					data: { name: "b" },
				},
			],
		},
		{
			code: "export { a }; var a;",
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "export { f }; function f() {}",
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "f" },
				},
			],
		},
		{
			code: "export { C }; class C {}",
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "export const foo = a; const a = 1;",
			options: [{ allowNamedExports: true }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "export default a; const a = 1;",
			options: [{ allowNamedExports: true }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "export function foo() { return a; }; const a = 1;",
			options: [{ allowNamedExports: true }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "export class C { foo() { return a; } }; const a = 1;",
			options: [{ allowNamedExports: true }],
			languageOptions: { ecmaVersion: 2015, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "<App />; const App = () => <div />;",
			languageOptions: {
				ecmaVersion: 6,
				parserOptions: { ecmaFeatures: { jsx: true } },
			},
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "App" },
					line: 1,
					column: 2,
					endLine: 1,
					endColumn: 5,
				},
			],
		},
		{
			code: "function render() { return <Widget /> }; const Widget = () => <span />;",
			languageOptions: {
				ecmaVersion: 6,
				parserOptions: { ecmaFeatures: { jsx: true } },
			},
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "Widget" },
					line: 1,
					column: 29,
					endLine: 1,
					endColumn: 35,
				},
			],
		},
		{
			code: "<Foo.Bar />; const Foo = { Bar: () => <div/> };",
			languageOptions: {
				ecmaVersion: 6,
				parserOptions: { ecmaFeatures: { jsx: true } },
			},
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "Foo" },
					line: 1,
					column: 2,
					endLine: 1,
					endColumn: 5,
				},
			],
		},

		// IIFE bodies run in the enclosing execution context
		{
			code: "(() => { a; })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(function () { a; })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(function f() { a; })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(() => { (() => { a; })(); })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(() => { new C(); })(); class C {}",
			options: [{ classes: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "(() => { a; })?.(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},

		// IIFEs in an initializer are evaluated during the initialization
		{
			code: "const a = (() => a)();",

			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = foo(() => a);",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = new Foo(() => a);",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = test((t) => { console.log(`foo: ${a}`); return t; });",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = test(arr, (t) => { console.log(`foo: ${a}`); return t; });",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = test(function (t) { console.log(`foo: ${a}`); return t; });",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = await (async () => a)();",
			languageOptions: { ecmaVersion: 2023, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = (async () => { a; })();",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = (async () => { (async () => { await 0; })(); a; })();",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = (async () => { a; if (foo) { await Promise.resolve(); } })();",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = (async () => { if (foo) { a; await Promise.resolve(); } })();",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = (async () => { a; for await (const item of items) {} })();",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = (cb => cb())(() => a);",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = array.map(x => a.length);",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = [undefined].map((x = a) => x);",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = [1].map(() => a).filter(Boolean);",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const C = class { foo() { return C; } }.prototype.foo();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { foo() { return C; } bar() {} }.prototype.foo();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { foo() { return 'foo'; } bar() { return C; } }.prototype.bar();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { static foo() { return C; } }.foo();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = new (class { foo() { return C; } })().foo();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { foo() { return C; } }.prototype['foo']();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { foo() { return C; } }['prototype']['foo']();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { foo() { return C; } }.prototype.foo.call();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { foo() { return C; } }.prototype.foo.apply();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { foo() { return C; } }.prototype.foo.bind()();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { async foo() { C; await 0; } }.prototype.foo();",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { async foo() { await C; } }.prototype.foo();",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = class { static async foo() { C; await 0; } }.foo();",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = ({ prop: class { foo() { return C; } } }).prop.prototype.foo();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = ({ prop: class { foo() { return 0; } }, foo() { return C; } }).foo();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = ({ async foo() { C; await 0; } }).foo();",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const C = ({ foo() { return 0; }, bar() { return C; } }).bar();",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "C" },
				},
			],
		},
		{
			code: "const a = [1].map(() => { if (true) { return a; } });",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(async () => { a; })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(async () => { (async () => { await 0; })(); a; })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "await (async () => { a; })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(async () => { a; if (foo) { await Promise.resolve(); } })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(async () => { if (foo) { a; await Promise.resolve(); } })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(async () => { if (foo) { await Promise.resolve(a); } })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(async () => { a; for await (const item of items) {} })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "const a = (async () => await a)();",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
		{
			code: "(async () => { for await (const x of a) {} })(); let a;",
			options: [{ variables: false }],
			languageOptions: { ecmaVersion: 2022, sourceType: "module" },
			errors: [
				{
					messageId: "usedBeforeDefined",
					data: { name: "a" },
				},
			],
		},
	],
});

const ruleTesterTypeScript = new RuleTester({
	languageOptions: {
		parser: require("@typescript-eslint/parser"),
	},
});

const parserOptions = { ecmaVersion: 6 };

ruleTesterTypeScript.run("no-use-before-define", rule, {
	valid: [
		`
	type foo = 1;
	const x: foo = 1;
		`,
		`
	type foo = 1;
	type bar = foo;
		`,
		`
	interface Foo {}
	const x: Foo = {};
		`,
		`
	var a = 10;
	alert(a);
		`,
		`
	function b(a) {
	  alert(a);
	}
		`,
		"Object.hasOwnProperty.call(a);",
		`
	function a() {
	  alert(arguments);
	}
		`,
		"declare function a();",
		`
	declare class a {
	  foo();
	}
		`,
		"const updatedAt = data?.updatedAt;",
		`
	function f() {
	  return function t() {};
	}
	f()?.();
		`,
		`
	var a = { b: 5 };
	alert(a?.b);
		`,
		{
			code: `
	a();
	function a() {
	  alert(arguments);
	}
		  `,
			options: ["nofunc"],
		},
		{
			code: `
	(() => {
	  var a = 42;
	  alert(a);
	})();
		  `,
			languageOptions: { parserOptions },
		},
		`
	a();
	try {
	  throw new Error();
	} catch (a) {}
		`,
		{
			code: `
	class A {}
	new A();
		  `,
			languageOptions: { parserOptions },
		},
		`
	var a = 0,
	  b = a;
		`,
		{
			code: "var { a = 0, b = a } = {};",
			languageOptions: { parserOptions },
		},
		{
			code: "var [a = 0, b = a] = {};",
			languageOptions: { parserOptions },
		},
		`
	function foo() {
	  foo();
	}
		`,
		`
	var foo = function () {
	  foo();
	};
		`,
		`
	var a;
	for (a in a) {
	}
		`,
		{
			code: `
	var a;
	for (a of a) {
	}
		  `,
			languageOptions: { parserOptions },
		},

		// Block-level bindings
		{
			code: `
	'use strict';
	a();
	{
	  function a() {}
	}
		  `,
			languageOptions: { parserOptions },
		},
		{
			code: `
	'use strict';
	{
	  a();
	  function a() {}
	}
		  `,
			options: ["nofunc"],
			languageOptions: { parserOptions },
		},
		{
			code: `
	switch (foo) {
	  case 1: {
		a();
	  }
	  default: {
		let a;
	  }
	}
		  `,
			languageOptions: { parserOptions },
		},
		{
			code: `
	a();
	{
	  let a = function () {};
	}
		  `,
			languageOptions: { parserOptions },
		},

		// object style options
		{
			code: `
	a();
	function a() {
	  alert(arguments);
	}
		  `,
			options: [{ functions: false }],
		},
		{
			code: `
	'use strict';
	{
	  a();
	  function a() {}
	}
		  `,
			options: [{ functions: false }],
			languageOptions: { parserOptions },
		},
		{
			code: `
	function foo() {
	  new A();
	}
	class A {}
		  `,
			options: [{ classes: false }],
			languageOptions: { parserOptions },
		},

		// "variables" option
		{
			code: `
	function foo() {
	  bar;
	}
	var bar;
		  `,
			options: [{ variables: false }],
		},
		{
			code: `
	var foo = () => bar;
	var bar;
		  `,
			options: [{ variables: false }],
			languageOptions: { parserOptions },
		},

		// "typedefs" option
		{
			code: `
	var x: Foo = 2;
	type Foo = string | number;
		  `,
			options: [{ typedefs: false }],
		},
		{
			code: `
	var x: Foo = {};
	interface Foo {}
		  `,
			options: [{ typedefs: false, ignoreTypeReferences: false }],
		},
		{
			code: `
	let myVar: String;
	type String = string;
		  `,
			options: [{ typedefs: false, ignoreTypeReferences: false }],
		},
		// https://github.com/typescript-eslint/typescript-eslint/issues/2572
		{
			code: `
	interface Bar {
	  type: typeof Foo;
	}
	
	const Foo = 2;
		  `,
			options: [{ ignoreTypeReferences: true }],
		},
		{
			code: `
	interface Bar {
	  type: typeof Foo.FOO;
	}
	
	class Foo {
	  public static readonly FOO = '';
	}
		  `,
			options: [{ ignoreTypeReferences: true }],
		},
		{
			code: `
	interface Bar {
	  type: typeof Foo.Bar.Baz;
	}
	
	const Foo = {
	  Bar: {
		Baz: 1,
	  },
	};
		  `,
			options: [{ ignoreTypeReferences: true }],
		},
		// https://github.com/bradzacher/eslint-plugin-typescript/issues/141
		{
			code: `
	interface ITest {
	  first: boolean;
	  second: string;
	  third: boolean;
	}
	
	let first = () => console.log('first');
	
	export let second = () => console.log('second');
	
	export namespace Third {
	  export let third = () => console.log('third');
	}
		  `,
			languageOptions: {
				parserOptions: { ecmaVersion: 6, sourceType: "module" },
			},
		},
		// https://github.com/eslint/typescript-eslint-parser/issues/550
		`
	function test(file: Blob) {
	  const slice: typeof file.slice =
		file.slice || (file as any).webkitSlice || (file as any).mozSlice;
	  return slice;
	}
		`,
		// https://github.com/eslint/typescript-eslint-parser/issues/435
		`
	interface Foo {
	  bar: string;
	}
	const bar = 'blah';
		`,
		{
			code: `
	function foo(): Foo {
	  return Foo.FOO;
	}
	
	enum Foo {
	  FOO,
	}
		  `,
			options: [{ enums: false }],
		},
		{
			code: `
	let foo: Foo;
	
	enum Foo {
	  FOO,
	}
		  `,
			options: [{ enums: false }],
		},
		{
			code: `
	class Test {
	  foo(args: Foo): Foo {
		return Foo.FOO;
	  }
	}
	
	enum Foo {
	  FOO,
	}
		  `,
			options: [{ enums: false }],
		},

		// "allowNamedExports" option
		{
			code: `
	export { a };
	const a = 1;
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
		},
		{
			code: `
	export { a as b };
	const a = 1;
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
		},
		{
			code: `
	export { a, b };
	let a, b;
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
		},
		{
			code: `
	export { a };
	var a;
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
		},
		{
			code: `
	export { f };
	function f() {}
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
		},
		{
			code: `
	export { C };
	class C {}
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
		},
		{
			code: `
	export { Foo };
	
	enum Foo {
	  BAR,
	}
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
		},
		{
			code: `
	export { Foo };
	
	namespace Foo {
	  export let bar = () => console.log('bar');
	}
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
		},
		{
			code: `
	export { Foo, baz };
	
	enum Foo {
	  BAR,
	}
	
	let baz: Enum;
	enum Enum {}
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
		},
		// https://github.com/typescript-eslint/typescript-eslint/issues/2502
		{
			code: `
	import * as React from 'react';
	
	<div />;
		  `,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: {
						jsx: true,
					},
					sourceType: "module",
				},
			},
		},
		{
			code: `
	import React from 'react';
	
	<div />;
		  `,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: {
						jsx: true,
					},
					sourceType: "module",
				},
			},
		},
		{
			code: `
	import { h } from 'preact';
	
	<div />;
		  `,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: {
						jsx: true,
					},
					jsxPragma: "h",
					sourceType: "module",
				},
			},
		},
		{
			code: `
	const React = require('react');
	
	<div />;
		  `,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: {
						jsx: true,
					},
				},
			},
		},
		// https://github.com/typescript-eslint/typescript-eslint/issues/2527
		`
	type T = (value: unknown) => value is Id;
		`,
		`
	global.foo = true;
	
	declare global {
	  namespace NodeJS {
		interface Global {
		  foo?: boolean;
		}
	  }
	}
		`,
		// https://github.com/typescript-eslint/typescript-eslint/issues/2824
		`
	@Directive({
	  selector: '[rcCidrIpPattern]',
	  providers: [
		{
		  provide: NG_VALIDATORS,
		  useExisting: CidrIpPatternDirective,
		  multi: true,
		},
	  ],
	})
	export class CidrIpPatternDirective implements Validator {}
		`,
		{
			code: `
	@Directive({
	  selector: '[rcCidrIpPattern]',
	  providers: [
		{
		  provide: NG_VALIDATORS,
		  useExisting: CidrIpPatternDirective,
		  multi: true,
		},
	  ],
	})
	export class CidrIpPatternDirective implements Validator {}
		  `,
			options: [
				{
					classes: false,
				},
			],
		},
		// https://github.com/typescript-eslint/typescript-eslint/issues/2941
		`
	class A {
	  constructor(printName) {
		this.printName = printName;
	  }
	
	  openPort(printerName = this.printerName) {
		this.tscOcx.ActiveXopenport(printerName);
	
		return this;
	  }
	}
		`,
		{
			code: `
	const obj = {
	  foo: 'foo-value',
	  bar: 'bar-value',
	} satisfies {
	  [key in 'foo' | 'bar']: \`\${key}-value\`;
	};
		  `,
			options: [{ ignoreTypeReferences: false }],
		},
		{
			code: `
	const obj = {
	  foo: 'foo-value',
	  bar: 'bar-value',
	} as {
	  [key in 'foo' | 'bar']: \`\${key}-value\`;
	};
		  `,
			options: [{ ignoreTypeReferences: false }],
		},
		{
			code: `
	const obj = {
	  foo: {
		foo: 'foo',
	  } as {
		[key in 'foo' | 'bar']: key;
	  },
	};
		  `,
			options: [{ ignoreTypeReferences: false }],
		},
		{
			code: `
	const foo = {
	  bar: 'bar',
	} satisfies {
	  bar: typeof baz;
	};
	
	const baz = '';
		  `,
			options: [{ ignoreTypeReferences: true }],
		},
		`
	namespace A.X.Y {}
	
	import Z = A.X.Y;
	
	const X = 23;
		`,
		`
		namespace A {
			export namespace X {
				export namespace Y {
					export const foo = 40;
				}
			}
		}

		import Z = A.X.Y;

		const X = 23;
		`,
		`
		class UserService implements IUserService {}

		interface IUserService {}
		`,
		`
		const UserService = class implements IUserService {};

		interface IUserService {}
		`,
		`
		class UserService implements Ns.IUserService {}

		namespace Ns {
			export interface IUserService {}
		}
		`,
		`
		class UserService implements Ns.Sub.IUserService {}

		namespace Ns {
			export namespace Sub {
				export interface IUserService {}
			}
		}
		`,
		`
		interface AdminUser extends BaseUser {}

		interface BaseUser {}
		`,
		`
		interface AdminUser extends Ns.BaseUser {}

		namespace Ns {
			export interface BaseUser {}
		}
		`,
		`
		interface AdminUser extends Ns.Sub.BaseUser {}

		namespace Ns {
			export namespace Sub {
				export interface BaseUser {}
			}
		}
		`,
		`
		let status: Status.Active;

		enum Status {
			Active,
			Inactive,
		}
		`,
		`
		let req: Express.Request;

		namespace Express {
			export const version = 1;
			export interface Request {}
		}
		`,
		`
		let nested: A.B.C;

		namespace A {
			export namespace B {
				export type C = string;
			}
		}
		`,
		`
		namespace Foo {
			export type Bar = number;
		}

		class Foo {
			x!: Foo.Bar;
		}
		`,
		{
			code: `
		namespace Foo {
			export type Bar = number;
		}

		class Foo {
			x!: Foo.Bar;
		}
			`,
			options: [{ ignoreTypeReferences: false }],
		},
		{
			code: `
		namespace Foo {
			export interface Bar {}
		}

		class Foo implements Foo.Bar {}
			`,
			options: [{ ignoreTypeReferences: false }],
		},
		{
			code: `
		class C {
			static x = 1;
			y!: typeof C.x;
		}
			`,
			options: [{ ignoreTypeReferences: false }],
		},
	],
	invalid: [
		{
			code: `
	a++;
	var a = 19;
		  `,
			languageOptions: {
				parserOptions: { sourceType: "module" },
			},
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	a++;
	var a = 19;
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	a++;
	var a = 19;
		  `,
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	a();
	var a = function () {};
		  `,
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	alert(a[1]);
	var a = [1, 3];
		  `,
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	a();
	function a() {
	  alert(b);
	  var b = 10;
	  a();
	}
		  `,
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
				{
					data: { name: "b" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	a();
	var a = function () {};
		  `,
			options: ["nofunc"],
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	(() => {
	  alert(a);
	  var a = 42;
	})();
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	(() => a())();
	function a() {}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	a();
	try {
	  throw new Error();
	} catch (foo) {
	  var a;
	}
		  `,
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	var f = () => a;
	var a;
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	new A();
	class A {}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "A" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	function foo() {
	  new A();
	}
	class A {}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "A" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	new A();
	var A = class {};
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "A" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	function foo() {
	  new A();
	}
	var A = class {};
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "A" },
					messageId: "usedBeforeDefined",
				},
			],
		},

		// Block-level bindings
		{
			code: `
	a++;
	{
	  var a;
	}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	'use strict';
	{
	  a();
	  function a() {}
	}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	{
	  a;
	  let a = 1;
	}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	switch (foo) {
	  case 1:
		a();
	  default:
		let a;
	}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	if (true) {
	  function foo() {
		a;
	  }
	  let a;
	}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},

		// object style options
		{
			code: `
	a();
	var a = function () {};
		  `,
			options: [{ classes: false, functions: false }],
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	new A();
	var A = class {};
		  `,
			options: [{ classes: false }],
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "A" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	function foo() {
	  new A();
	}
	var A = class {};
		  `,
			options: [{ classes: false }],
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "A" },
					messageId: "usedBeforeDefined",
				},
			],
		},

		// invalid initializers
		{
			code: "var a = a;",
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: "let a = a + b;",
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: "const a = foo(a);",
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: "function foo(a = a) {}",
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: "var { a = a } = [];",
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: "var [a = a] = [];",
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: "var { b = a, a } = {};",
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: "var [b = a, a] = {};",
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: "var { a = 0 } = a;",
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: "var [a = 0] = a;",
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	for (var a in a) {
	}
		  `,
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	for (var a of a) {
	}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},

		// "ignoreTypeReferences" option
		{
			code: `
	interface Bar {
	  type: typeof Foo;
	}
	
	const Foo = 2;
		  `,
			options: [{ ignoreTypeReferences: false }],
			errors: [
				{
					data: { name: "Foo" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	let var1: StringOrNumber;

type StringOrNumber = string | number;
		  `,
			options: [{ ignoreTypeReferences: false, typedefs: true }],
			errors: [
				{
					data: { name: "StringOrNumber" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	interface Bar {
	  type: typeof Foo.FOO;
	}
	
	class Foo {
	  public static readonly FOO = '';
	}
		  `,
			options: [{ ignoreTypeReferences: false }],
			errors: [
				{
					data: { name: "Foo" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	interface Bar {
	  type: typeof Foo.Bar.Baz;
	}
	
	const Foo = {
	  Bar: {
		Baz: 1,
	  },
	};
		  `,
			options: [{ ignoreTypeReferences: false }],
			errors: [
				{
					data: { name: "Foo" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	const foo = {
	  bar: 'bar',
	} satisfies {
	  bar: typeof baz;
	};
	
	const baz = '';
		  `,
			options: [{ ignoreTypeReferences: false }],
			errors: [
				{
					data: { name: "baz" },
					messageId: "usedBeforeDefined",
				},
			],
		},

		// "variables" option
		{
			code: `
	function foo() {
	  bar;
	  var bar = 1;
	}
	var bar;
		  `,
			options: [{ variables: false }],
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "bar" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	class Test {
	  foo(args: Foo): Foo {
		return Foo.FOO;
	  }
	}
	
	enum Foo {
	  FOO,
	}
		  `,
			options: [{ enums: true }],
			errors: [
				{
					data: { name: "Foo" },
					line: 4,
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	function foo(): Foo {
	  return Foo.FOO;
	}
	
	enum Foo {
	   FOO,
	 }
	`,
			options: [{ enums: true }],
			errors: [
				{
					data: { name: "Foo" },
					line: 3,
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	const foo = Foo.Foo;
	
	enum Foo {
	  FOO,
	}
		  `,
			options: [{ enums: true }],
			errors: [
				{
					data: { name: "Foo" },
					line: 2,
					messageId: "usedBeforeDefined",
				},
			],
		},
		// "allowNamedExports" option
		{
			code: `
	export { a };
	const a = 1;
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { a };
	const a = 1;
		  `,
			options: [{}],
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { a };
	const a = 1;
		  `,
			options: [{ allowNamedExports: false }],
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { a };
	const a = 1;
		  `,
			options: ["nofunc"],
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { a as b };
	const a = 1;
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { a, b };
	let a, b;
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
				{
					data: { name: "b" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { a };
	var a;
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { f };
	function f() {}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "f" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { C };
	class C {}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "C" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export const foo = a;
	const a = 1;
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export function foo() {
	  return a;
	}
	const a = 1;
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export class C {
	  foo() {
		return a;
	  }
	}
	const a = 1;
		  `,
			options: [{ allowNamedExports: true }],
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { Foo };
	
	enum Foo {
	  BAR,
	}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "Foo" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { Foo };
	
	namespace Foo {
	  export let bar = () => console.log('bar');
	}
		  `,
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "Foo" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	export { Foo, baz };
	
	enum Foo {
	  BAR,
	}
	
	let baz: Enum;
	enum Enum {}
		  `,
			options: [{ allowNamedExports: false, ignoreTypeReferences: true }],
			languageOptions: { parserOptions },
			errors: [
				{
					data: { name: "Foo" },
					messageId: "usedBeforeDefined",
				},
				{
					data: { name: "baz" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	f();
	function f() {}
		  `,
			errors: [
				{
					data: { name: "f" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	alert(a);
	var a = 10;
		  `,
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	f()?.();
	function f() {
	  return function t() {};
	}
		  `,
			errors: [
				{
					data: { name: "f" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	alert(a?.b);
	var a = { b: 5 };
		  `,
			errors: [
				{
					data: { name: "a" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	@decorator
	class C {
  		static x = "foo";
  		[C.x]() { }
	}
		  `,
			errors: [
				{
					data: { name: "C" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	class UserService implements IUserService {}

	interface IUserService {}
			`,
			options: [{ ignoreTypeReferences: false }],
			errors: [
				{
					data: { name: "IUserService" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	class UserService implements Ns.IUserService {}

	namespace Ns {
		export interface IUserService {}
	}
			`,
			options: [{ ignoreTypeReferences: false }],
			errors: [
				{
					data: { name: "Ns" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	interface AdminUser extends BaseUser {}

	interface BaseUser {}
			`,
			options: [{ ignoreTypeReferences: false }],
			errors: [
				{
					data: { name: "BaseUser" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	interface AdminUser extends Ns.BaseUser {}

	namespace Ns {
		export interface BaseUser {}
	}
			`,
			options: [{ ignoreTypeReferences: false }],
			errors: [
				{
					data: { name: "Ns" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	let status: Status.Active;

	enum Status {
		Active,
		Inactive,
	}
			`,
			options: [{ ignoreTypeReferences: false }],
			errors: [
				{
					data: { name: "Status" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	let req: Express.Request;

	namespace Express {
		export const version = 1;
		export interface Request {}
	}
			`,
			options: [{ ignoreTypeReferences: false }],
			errors: [
				{
					data: { name: "Express" },
					messageId: "usedBeforeDefined",
				},
			],
		},
		{
			code: `
	const value = obj[key];
	const key = "a";
	const obj: Record<string, number> = {};
			`,
			errors: [
				{
					data: { name: "obj" },
					messageId: "usedBeforeDefined",
				},
				{
					data: { name: "key" },
					messageId: "usedBeforeDefined",
				},
			],
		},
	],
});
