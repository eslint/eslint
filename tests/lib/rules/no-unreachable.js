/**
 * @fileoverview Tests for no-unreachable rule.
 * @author Joel Feenstra
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require("../../../lib/rules/no-unreachable"),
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

ruleTester.run("no-unreachable", rule, {
	valid: [
		"function foo() { function bar() { return 1; } return bar(); }",
		"function foo() { return bar(); function bar() { return 1; } }",
		"function foo() { return x; var x; }",
		{
			code: "throw new Error(); import foo from 'foo';",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
		},
		"function foo() { var x = 1; var y = 2; }",
		"function foo() { var x = 1; var y = 2; return; }",
		"while (true) { switch (foo) { case 1: x = 1; x = 2;} }",
		"while (true) { break; var x; }",
		"while (true) { continue; var x, y; }",
		"while (true) { throw 'message'; var x; }",
		"while (true) { if (true) break; var x = 1; }",
		"while (true) continue;",
		"switch (foo) { case 1: break; var x; }",
		"switch (foo) { case 1: break; var x; default: throw true; };",
		{
			code: "const arrow_direction = arrow => {  switch (arrow) { default: throw new Error();  };}",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		"var x = 1; y = 2; throw 'uh oh'; var y;",
		"function foo() { var x = 1; if (x) { return; } x = 2; }",
		"function foo() { var x = 1; if (x) { } else { return; } x = 2; }",
		"function foo() { var x = 1; switch (x) { case 0: break; default: return; } x = 2; }",
		"function foo() { var x = 1; while (x) { return; } x = 2; }",
		"function foo() { var x = 1; for (x in {}) { return; } x = 2; }",
		"function foo() { var x = 1; try { return; } finally { x = 2; } }",
		"function foo() { var x = 1; while (x) { try { break; } finally { x = 2; } } }",
		"function foo() { var x = 1; while (x) { try { continue; } finally { x = 2; } } }",
		"function foo() { var x = 1; while (x) { try { break; } finally { x = 2; } } x = 3; }",
		"function foo() { var x = 1; while (x) { try { foo(); } catch (err) { break; } finally { x = 2; } } }",
		"function foo() { var x = 1; while (x) { try { try { break; } finally { x = 2; } } finally { x = 3; } } }",
		"function foo() { var x = 1; A: while (x) { try { while (x) { try { break A; } finally { x = 2; } } } finally { x = 3; } } x = 4; }",
		"function foo() { var x = 1; A: { try { break A; } finally { x = 2; } } x = 3; }",
		"function foo() { var x = 1; switch (x) { case 0: try { break; } finally { x = 2; } } x = 3; }",
		"function foo() { var x = 1; do { try { continue; } finally { x = 2; } } while (x); x = 3; }",
		{
			code: "function foo() { for (const x of y) { try { continue; } finally { bar(); } } }",
			languageOptions: { ecmaVersion: 6 },
		},
		"try { foo(); } catch (e) { while (true) {} } finally { bar(); }",
		"try { while (true) { foo(); } } finally { bar(); }",
		"function foo() { var x = 1; for (;;) { if (x) break; } x = 2; }",
		"A: { break A; } foo()",
		{
			code: "function* foo() { try { yield 1; return; } catch (err) { return err; } }",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "function foo() { try { bar(); return; } catch (err) { return err; } }",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "function foo() { try { a.b.c = 1; return; } catch (err) { return err; } }",
			languageOptions: {
				ecmaVersion: 6,
			},
		},
		{
			code: "class C { foo = reachable; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C { foo = reachable; constructor() {} }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C extends B { foo = reachable; }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C extends B { foo = reachable; constructor() { super(); } }",
			languageOptions: { ecmaVersion: 2022 },
		},
		{
			code: "class C extends B { static foo = reachable; constructor() {} }",
			languageOptions: { ecmaVersion: 2022 },
		},
	],
	invalid: [
		{
			code: "throw new Error(); import foo from 'foo'; foo();",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 43,
					endLine: 1,
					endColumn: 49,
				},
			],
		},
		{
			code: "throw new Error(); foo(); import foo from 'foo'; foo();",
			languageOptions: { ecmaVersion: 6, sourceType: "module" },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 20,
					endLine: 1,
					endColumn: 26,
				},
				{
					messageId: "unreachableCode",
					line: 1,
					column: 50,
					endLine: 1,
					endColumn: 56,
				},
			],
		},
		{
			code: "function foo() { return x; var x = 1; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 28,
					endLine: 1,
					endColumn: 38,
				},
			],
		},
		{
			code: "function foo() { return x; var x, y = 1; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 28,
					endLine: 1,
					endColumn: 41,
				},
			],
		},
		{
			code: "while (true) { continue; var x = 1; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 26,
					endLine: 1,
					endColumn: 36,
				},
			],
		},
		{
			code: "function foo() { return; x = 1; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 26,
					endLine: 1,
					endColumn: 32,
				},
			],
		},
		{
			code: "function foo() { throw error; x = 1; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 31,
					endLine: 1,
					endColumn: 37,
				},
			],
		},
		{
			code: "while (true) { break; x = 1; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 23,
					endLine: 1,
					endColumn: 29,
				},
			],
		},
		{
			code: "while (true) { continue; x = 1; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 26,
					endLine: 1,
					endColumn: 32,
				},
			],
		},
		{
			code: "function foo() { switch (foo) { case 1: return; x = 1; } }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 49,
					endLine: 1,
					endColumn: 55,
				},
			],
		},
		{
			code: "function foo() { switch (foo) { case 1: throw e; x = 1; } }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 50,
					endLine: 1,
					endColumn: 56,
				},
			],
		},
		{
			code: "while (true) { switch (foo) { case 1: break; x = 1; } }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 46,
					endLine: 1,
					endColumn: 52,
				},
			],
		},
		{
			code: "while (true) { switch (foo) { case 1: continue; x = 1; } }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 49,
					endLine: 1,
					endColumn: 55,
				},
			],
		},
		{
			code: "var x = 1; throw 'uh oh'; var y = 2;",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 27,
					endLine: 1,
					endColumn: 37,
				},
			],
		},
		{
			code: "function foo() { var x = 1; if (x) { return; } else { throw e; } x = 2; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 66,
					endLine: 1,
					endColumn: 72,
				},
			],
		},
		{
			code: "function foo() { var x = 1; if (x) return; else throw -1; x = 2; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 59,
					endLine: 1,
					endColumn: 65,
				},
			],
		},
		{
			code: "function foo() { var x = 1; try { return; } finally {} x = 2; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 56,
					endLine: 1,
					endColumn: 62,
				},
			],
		},
		{
			code: "function foo() { var x = 1; try { } finally { return; } x = 2; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 57,
					endLine: 1,
					endColumn: 63,
				},
			],
		},
		{
			code: "function foo() { var x = 1; while (x) { try { break; } finally { x = 2; } x = 3; } }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 75,
					endLine: 1,
					endColumn: 81,
				},
			],
		},
		{
			code: "function foo() { var x = 1; while (x) { try { continue; } finally { x = 2; } x = 3; } }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 78,
					endLine: 1,
					endColumn: 84,
				},
			],
		},
		{
			code: "function foo() { var x = 1; while (x) { try { try { break; } finally { x = 2; } x = 3; } finally { x = 4; } } }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 81,
					endLine: 1,
					endColumn: 87,
				},
			],
		},
		{
			code: "function foo() { var x = 1; A: while (x) { for (;;) { try { break A; } finally { x = 2; } } x = 3; } }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 93,
					endLine: 1,
					endColumn: 99,
				},
			],
		},
		{
			code: "try { while (true) {} } finally { foo(); }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 33,
					endLine: 1,
					endColumn: 43,
				},
			],
		},
		{
			code: "try { for (;;) {} } finally { foo(); }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 29,
					endLine: 1,
					endColumn: 39,
				},
			],
		},
		{
			code: "try { do {} while (true); } finally { foo(); }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 37,
					endLine: 1,
					endColumn: 47,
				},
			],
		},
		{
			code: "try { for (;;) { continue; } } finally { foo(); }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 40,
					endLine: 1,
					endColumn: 50,
				},
			],
		},
		{
			code: "try { throw e; } catch (e) { while (true) {} } finally { foo(); }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 56,
					endLine: 1,
					endColumn: 66,
				},
			],
		},
		{
			code: "try { while (true) {} } finally { foo(); } bar();",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 33,
					endLine: 1,
					endColumn: 50,
				},
			],
		},
		{
			code: "try { while (1) {} } finally { foo(); }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 30,
					endLine: 1,
					endColumn: 40,
				},
			],
		},
		{
			code: "try { for (; true;) {} } finally { foo(); }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 34,
					endLine: 1,
					endColumn: 44,
				},
			],
		},
		{
			code: "try { while (true) {} } catch (e) {} finally { foo(); }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 35,
					endLine: 1,
					endColumn: 37,
				},
				{
					messageId: "unreachableCode",
					line: 1,
					column: 46,
					endLine: 1,
					endColumn: 56,
				},
			],
		},
		{
			code: "A: { try { break A; } finally { foo(); } bar(); } baz();",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 42,
					endLine: 1,
					endColumn: 48,
				},
			],
		},
		{
			code: "function foo() { while (a) { try { break; } finally { return; bar(); } } baz(); }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 63,
					endLine: 1,
					endColumn: 69,
				},
			],
		},
		{
			code: "function foo() { A: { try { break A; } finally { return 1; } } return 2; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 64,
					endLine: 1,
					endColumn: 73,
				},
			],
		},
		{
			code: "function foo() { var x = 1; do { return; } while (x); x = 2; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 55,
					endLine: 1,
					endColumn: 61,
				},
			],
		},
		{
			code: "function foo() { var x = 1; while (x) { if (x) break; else continue; x = 2; } }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 70,
					endLine: 1,
					endColumn: 76,
				},
			],
		},
		{
			code: "function foo() { var x = 1; for (;;) { if (x) continue; } x = 2; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 59,
					endLine: 1,
					endColumn: 65,
				},
			],
		},
		{
			code: "function foo() { var x = 1; while (true) { } x = 2; }",
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 46,
					endLine: 1,
					endColumn: 52,
				},
			],
		},
		{
			code: "const arrow_direction = arrow => {  switch (arrow) { default: throw new Error();  }; g() }",
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 86,
					endLine: 1,
					endColumn: 89,
				},
			],
		},

		// Merge the warnings of continuous unreachable nodes.
		{
			code: `
                function foo() {
                    return;

                    a();  // ← ERROR: Unreachable code. (no-unreachable)

                    b()   // ↑ ';' token is included in the unreachable code, so this statement will be merged.
                    // comment
                    c();  // ↑ ')' token is included in the unreachable code, so this statement will be merged.
                }
            `,
			errors: [
				{
					messageId: "unreachableCode",
					line: 5,
					column: 21,
					endLine: 9,
					endColumn: 25,
				},
			],
		},
		{
			code: `
                function foo() {
                    return;

                    a();

                    if (b()) {
                        c()
                    } else {
                        d()
                    }
                }
            `,
			errors: [
				{
					messageId: "unreachableCode",
					line: 5,
					column: 21,
					endLine: 11,
					endColumn: 22,
				},
			],
		},
		{
			code: `
                function foo() {
                    if (a) {
                        return
                        b();
                        c();
                    } else {
                        throw err
                        d();
                    }
                }
            `,
			errors: [
				{
					messageId: "unreachableCode",
					line: 5,
					column: 25,
					endLine: 6,
					endColumn: 29,
				},
				{
					messageId: "unreachableCode",
					line: 9,
					column: 25,
					endLine: 9,
					endColumn: 29,
				},
			],
		},
		{
			code: `
                function foo() {
                    if (a) {
                        return
                        b();
                        c();
                    } else {
                        throw err
                        d();
                    }
                    e();
                }
            `,
			errors: [
				{
					messageId: "unreachableCode",
					line: 5,
					column: 25,
					endLine: 6,
					endColumn: 29,
				},
				{
					messageId: "unreachableCode",
					line: 9,
					column: 25,
					endLine: 9,
					endColumn: 29,
				},
				{
					messageId: "unreachableCode",
					line: 11,
					column: 21,
					endLine: 11,
					endColumn: 25,
				},
			],
		},
		{
			code: `
                function* foo() {
                    try {
                        return;
                    } catch (err) {
                        return err;
                    }
                }`,
			languageOptions: {
				ecmaVersion: 6,
			},
			errors: [
				{
					messageId: "unreachableCode",
					line: 5,
					column: 35,
					endLine: 7,
					endColumn: 22,
				},
			],
		},
		{
			code: `
                function foo() {
                    try {
                        return;
                    } catch (err) {
                        return err;
                    }
                }`,
			languageOptions: {
				ecmaVersion: 6,
			},
			errors: [
				{
					messageId: "unreachableCode",
					line: 5,
					column: 35,
					endLine: 7,
					endColumn: 22,
				},
			],
		},
		{
			code: `
                function foo() {
                    try {
                        return;
                        let a = 1;
                    } catch (err) {
                        return err;
                    }
                }`,
			languageOptions: {
				ecmaVersion: 6,
			},
			errors: [
				{
					messageId: "unreachableCode",
					line: 5,
					column: 25,
					endLine: 5,
					endColumn: 35,
				},
				{
					messageId: "unreachableCode",
					line: 6,
					column: 35,
					endLine: 8,
					endColumn: 22,
				},
			],
		},

		/*
		 * If `extends` exists, constructor exists, and the constructor doesn't
		 * contain `super()`, then the fields are unreachable because the
		 * evaluation of `super()` initializes fields in that case.
		 * In most cases, such an instantiation throws runtime errors, but
		 * doesn't throw if the constructor returns a value.
		 */
		{
			code: "class C extends B { foo; constructor() {} }",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 25,
				},
			],
		},
		{
			code: "class C extends B { foo = unreachable + code; constructor() {} }",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 46,
				},
			],
		},
		{
			code: "class C extends B { foo; bar; constructor() {} }",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 30,
				},
			],
		},
		{
			code: "class C extends B { foo; constructor() {} bar; }",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 25,
				},
				{
					messageId: "unreachableCode",
					line: 1,
					column: 43,
					endLine: 1,
					endColumn: 47,
				},
			],
		},
		{
			code: "(class extends B { foo; constructor() {} bar; })",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 20,
					endLine: 1,
					endColumn: 24,
				},
				{
					messageId: "unreachableCode",
					line: 1,
					column: 42,
					endLine: 1,
					endColumn: 46,
				},
			],
		},
		{
			code: "class B extends A { x; constructor() { class C extends D { [super().x]; constructor() {} } } }",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 60,
					endLine: 1,
					endColumn: 72,
				},
			],
		},
		{
			code: "class B extends A { x; constructor() { class C extends super().x { y; constructor() {} } } }",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 68,
					endLine: 1,
					endColumn: 70,
				},
			],
		},
		{
			code: "class B extends A { x; static y; z; static q; constructor() {} }",
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "unreachableCode",
					line: 1,
					column: 21,
					endLine: 1,
					endColumn: 23,
				},
				{
					messageId: "unreachableCode",
					line: 1,
					column: 34,
					endLine: 1,
					endColumn: 36,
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
