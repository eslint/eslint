/**
 * @fileoverview Tests for no-useless-assignment rule.
 * @author Yosuke Ota
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require("../../../lib/rules/no-useless-assignment");
const RuleTester = require("../../../lib/rule-tester/rule-tester");
const { Reference } = require("eslint-scope");

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

/*
 * Many consecutive branches that each assign the same variable. Looking up
 * the assignments in each subsequent segment used to scan every assignment of
 * the variable, which made the rule take tens of seconds on this code.
 */
const manyAssignments = Array.from(
	{ length: 2000 },
	(_, i) => `if (a${i}) { v = ${i}; }`,
).join(" ");

/*
 * Many consecutive branches that each assign the same variable, each followed
 * by a read. Every read that comes before an assignment used to be checked
 * against all subsequent segments of that assignment, which made the rule take
 * tens of seconds on this code.
 */
const manyAssignmentsAndReads = Array.from(
	{ length: 1000 },
	(_, i) => `if (a${i}) { v = ${i}; } use(v);`,
).join(" ");

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester({
	plugins: {
		test: {
			rules: {
				"use-a": {
					create(context) {
						const sourceCode = context.sourceCode;

						return {
							VariableDeclaration(node) {
								sourceCode.markVariableAsUsed("a", node);
							},
						};
					},
				},
				"unknown-ref": {
					create(context) {
						const sourceCode = context.sourceCode;

						return {
							VariableDeclarator(node) {
								const scope = sourceCode.getScope(node);
								const variable = scope.set.get(node.id.name);

								variable.references.push(
									new Reference(
										node,
										scope,
										Reference.READ,
										null,
										false,
										null,
									),
								);
							},
						};
					},
				},
			},
		},
	},
});

ruleTester.run("no-useless-assignment", rule, {
	valid: [
		`function foo() { let v = 0; ${manyAssignments} return v; }`,
		`function foo() { let v = 0; ${manyAssignmentsAndReads} }`,

		// Basic tests
		`let v = 'used';
        console.log(v);
        v = 'used-2'
        console.log(v);`,
		`function foo() {
            let v = 'used';
            console.log(v);
            v = 'used-2';
            console.log(v);
        }`,
		`function foo() {
            let v = 'used';
            if (condition) {
                v = 'used-2';
                console.log(v);
                return
            }
            console.log(v);
        }`,
		`function foo() {
            let v = 'used';
            if (condition) {
                console.log(v);
            } else {
                v = 'used-2';
                console.log(v);
            }
        }`,
		`function foo() {
            let v = 'used';
            if (condition) {
                //
            } else {
                v = 'used-2';
            }
            console.log(v);
        }`,
		`var foo = function () {
            let v = 'used';
            console.log(v);
            v = 'used-2'
            console.log(v);
        }`,
		`var foo = () => {
            let v = 'used';
            console.log(v);
            v = 'used-2'
            console.log(v);
        }`,
		`class foo {
            static {
                let v = 'used';
                console.log(v);
                v = 'used-2'
                console.log(v);
            }
        }`,
		`function foo () {
            let v = 'used';
            for (let i = 0; i < 10; i++) {
                console.log(v);
                v = 'used in next iteration';
            }
        }`,
		`function foo () {
            let i = 0;
            i++;
            i++;
            console.log(i);
        }`,

		// Exported
		`export let foo = 'used';
        console.log(foo);
        foo = 'unused like but exported';`,
		`export function foo () {};
        console.log(foo);
        foo = 'unused like but exported';`,
		`export class foo {};
        console.log(foo);
        foo = 'unused like but exported';`,
		`export default function foo () {};
        console.log(foo);
        foo = 'unused like but exported';`,
		`export default class foo {};
        console.log(foo);
        foo = 'unused like but exported';`,
		`let foo = 'used';
        export { foo };
        console.log(foo);
        foo = 'unused like but exported';`,
		`function foo () {};
        export { foo };
        console.log(foo);
        foo = 'unused like but exported';`,
		`class foo {};
        export { foo };
        console.log(foo);
        foo = 'unused like but exported';`,
		{
			code: `/* exported foo */
            let foo = 'used';
            console.log(foo);
            foo = 'unused like but exported with directive';`,
			languageOptions: { sourceType: "script" },
		},

		// Mark variables as used via markVariableAsUsed()
		`/*eslint test/use-a:1*/
        let a = 'used';
        console.log(a);
        a = 'unused like but marked by markVariableAsUsed()';
        `,

		// Unknown variable
		`v = 'used';
        console.log(v);
        v = 'unused'`,

		// Unused variable
		"let v = 'used variable';",

		// Unreachable
		`function foo() {
            return;

            const x = 1;
            if (y) {
                bar(x);
            }
        }`,
		`function foo() {
            const x = 1;
            console.log(x);
            return;

            x = 'Foo'
        }`,

		// Update
		`function foo() {
            let a = 42;
            console.log(a);
            a++;
            console.log(a);
        }`,
		`function foo() {
            let a = 42;
            console.log(a);
            a--;
            console.log(a);
        }`,

		// Assign with update
		`function foo() {
            let a = 42;
            console.log(a);
            a = 10;
            a = a + 1;
            console.log(a);
        }`,
		`function foo() {
            let a = 42;
            console.log(a);
            a = 10;
            if (cond) {
                a = a + 1;
            } else {
                a = 2 + a;
            }
            console.log(a);
        }`,

		// Assign to complex patterns
		`function foo() {
            let a = 'used', b = 'used', c = 'used', d = 'used';
            console.log(a, b, c, d);
            ({ a, arr: [b, c, ...d] } = fn());
            console.log(a, b, c, d);
        }`,
		`function foo() {
            let a = 'used', b = 'used', c = 'used';
            console.log(a, b, c);
            ({ a = 'unused', foo: b, ...c } = fn());
            console.log(a, b, c);
        }`,
		`function foo() {
            let a = {};
            console.log(a);
            a.b = 'unused like, but maybe used in setter';
        }`,
		`function foo() {
            let a = { b: 42 };
            console.log(a);
            a.b++;
        }`,

		// Value may be used in other scopes.
		`function foo () {
            let v = 'used';
            console.log(v);
            function bar() {
                v = 'used in outer scope';
            }
            bar();
            console.log(v);
        }`,
		`function foo () {
            let v = 'used';
            console.log(v);
            setTimeout(() => console.log(v), 1);
            v = 'used in other scope';
        }`,

		// Loops
		`function foo () {
            let v = 'used';
            console.log(v);
            for (let i = 0; i < 10; i++) {
                if (condition) {
                    v = 'maybe used';
                    continue;
                }
                console.log(v);
            }
        }`,

		// Ignore known globals
		`/* globals foo */
        const bk = foo;
        foo = 42;
        try {
            // process
        } finally {
            foo = bk;
        }`,
		{
			code: `
            const bk = console;
            console = { log () {} };
            try {
                // process
            } finally {
                console = bk;
            }`,
			languageOptions: {
				globals: { console: false },
			},
		},

		// Try catch finally
		`let message = 'init';
        try {
            const result = call();
            message = result.message;
        } catch (e) {
            // ignore
        }
        console.log(message)`,
		`let message = 'init';
        try {
            message = call().message;
        } catch (e) {
            // ignore
        }
        console.log(message)`,
		`let v = 'init';
        try {
            v = callA();
            try {
                v = callB();
            } catch (e) {
                // ignore
            }
        } catch (e) {
            // ignore
        }
        console.log(v)`,
		`let v = 'init';
        try {
            try {
                v = callA();
            } catch (e) {
                // ignore
            }
        } catch (e) {
            // ignore
        }
        console.log(v)`,
		`let a;
        try {
            foo();
        } finally {
            a = 5;
        }
        console.log(a);`,
		`function* generator() {
            let done = false;
            try {
                yield 1;
                done = true;
            } catch {
                done = true;
            } finally {
                if (!done) {
                    console.log("done is false");
                }
            }
        }`,
		`function* generator() {
            let done = false;
            try {
                yield 1;
                done = true;
                yield 2;
            } finally {
                if (done) {
                    console.log("done is true");
                }
            }
        }`,
		`function* generator() {
            let done = false;
            try {
                yield 1;
            } catch {
                console.log(done);
            }
        }`,
		`function* generator() {
            let done = false;
            try {
                foo();
            } catch {
                yield 1;
                done = true;
            } finally {
                yield 2;
                if (!done) {
                    console.log(done);
                }
            }
        }`,
		`function foo() {
			let outcome = 'unknown';

			try {
				helper1();
				outcome = 'success';
			} catch (err) {
				helper2();
				outcome = 'exception'; 
			} finally {
				console.log(outcome);
			}
		}`,
		`function foo() {
			let outcome = 'unknown';

			try {
				new Foo();
				outcome = 'success';
			} catch (err) {
				new Bar();
				outcome = 'exception'; 
			} finally {
				console.log(outcome);
			}
		}`,
		`async function foo() {
			let outcome = 'unknown';

			try {
				await import("./foo.js");
				outcome = 'success';
			} catch (err) {
				await import("./bar.js");
				outcome = 'exception';
			} finally {
				console.log(outcome);
			}
		}`,
		`function foo() {
			let outcome = 'unknown';

			try {
				obj.foo;
				outcome = 'success';
			} catch (err) {
				obj.foo;
				outcome = 'exception';
			} finally {
				console.log(outcome);
			}
		}`,
		`function foo() {
			let outcome = 'unknown';

			try {
				helper1();
				outcome = 'success';
			} catch (err) {
			 	outcome = 'exception';
				helper2(); 
			} finally {
				console.log(outcome);
			}
		}`,

		// An expression within an assignment.
		`const obj = { a: 5 };
        const { a, b = a } = obj;
        console.log(b); // 5`,
		`const arr = [6];
        const [c, d = c] = arr;
        console.log(d); // 6`,
		`const obj = { a: 1 };
        let {
            a,
            b = (a = 2)
        } = obj;
        console.log(a, b);`,
		`let { a, b: {c = a} = {} } = obj;
        console.log(c);`,

		// ignore assignments in try block
		`function foo(){
            let bar;
            try {
                bar = 2;
                unsafeFn();
                return { error: undefined };
            } catch {
                return { bar }; 
            }
        }   
        function unsafeFn() {
            throw new Error();
        }`,
		`function foo(){
            let bar, baz;
            try {
                bar = 2;
                unsafeFn();
                return { error: undefined };
            } catch {
               baz = bar;
            }
            return baz;
        }   
        function unsafeFn() {
            throw new Error();
        }`,
		`function foo(){
            let bar;
            try {
                bar = 2;
                unsafeFn();
                bar = 4;
            } catch {
               // handle error
            }
            return bar;
        }   
        function unsafeFn() {
            throw new Error();
        }`,
		`/*eslint test/unknown-ref:1*/
        let a = "used";
		console.log(a);
		a = "unused";`,
		`/*eslint test/unknown-ref:1*/
		function foo() {
			let a = "used";
			console.log(a);
			a = "unused";
		}`,
		`/*eslint test/unknown-ref:1*/
		function foo() {
			let a = "used";
			if (condition) {
				a = "unused";
				return
			}
			console.log(a);
        }`,
		{
			code: `
                function App() {
                    const A = "";
                    return <A/>;
                }
            `,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: {
						jsx: true,
					},
				},
			},
		},
		{
			code: `
                function App() {
                    let A = "";
                    foo(A);
                    A = "A";
                    return <A/>;
                }
            `,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: {
						jsx: true,
					},
				},
			},
		},
		{
			code: `
                function App() {
					let A = "a";
                    foo(A);
                    return <A/>;
                }
            `,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: {
						jsx: true,
					},
				},
			},
		},
		{
			code: `function App() {
				let x = 0;
				foo(x);
				x = 1;
				return <A prop={x} />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				let x = "init";
				foo(x);
				x = "used";
				return <A>{x}</A>;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				let props = { a: 1 };
				foo(props);
				props = { b: 2 };
				return <A {...props} />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				let NS = Lib;
				return <NS.Cmp />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				let a = 0;
				a++;
				return <A prop={a} />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				const obj = { a: 1 };
				const { a, b = a } = obj;
				return <A prop={b} />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				let { a, b: { c = a } = {} } = obj;
				return <A prop={c} />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				let x = "init";
				if (cond) {
					x = "used";
					return <A prop={x} />;
				}
				return <A prop={x} />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				let A;
				if (cond) {
				  A = Foo;
				} else {
				  A = Bar;
				}
				return <A />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				let m;
				try {
				  m = 2;
				  unsafeFn();
				  m = 4;
				} catch (e) {
				  // ignore
				}
				return <A prop={m} />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				const arr = [6];
				const [c, d = c] = arr;
				return <A prop={d} />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
		{
			code: `function App() {
				const obj = { a: 1 };
				let {
				  a,
				  b = (a = 2)
				} = obj;
				return <A prop={a} />;
			}`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
		},
	],
	invalid: [
		{
			code: `let v = 'used';
            console.log(v);
            v = 'unused'`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 3,
					column: 13,
				},
			],
		},
		{
			code: `function foo() {
                let v = 'used';
                console.log(v);
                v = 'unused';
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 17,
				},
			],
		},
		{
			code: `function foo() {
                let v = 'used';
                if (condition) {
                    v = 'unused';
                    return
                }
                console.log(v);
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 21,
				},
			],
		},
		{
			code: `function foo() {
                let v = 'used';
                if (condition) {
                    console.log(v);
                } else {
                    v = 'unused';
                }
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 6,
					column: 21,
				},
			],
		},
		{
			code: `var foo = function () {
                let v = 'used';
                console.log(v);
                v = 'unused'
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 17,
				},
			],
		},
		{
			code: `var foo = () => {
                let v = 'used';
                console.log(v);
                v = 'unused'
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 17,
				},
			],
		},
		{
			code: `class foo {
                static {
                    let v = 'used';
                    console.log(v);
                    v = 'unused'
                }
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 5,
					column: 21,
				},
			],
		},
		{
			code: `function foo() {
                let v = 'unused';
                if (condition) {
                    v = 'used';
                    console.log(v);
                    return
                }
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 2,
					column: 21,
				},
			],
		},
		{
			code: `function foo() {
                let v = 'used';
                console.log(v);
                v = 'unused';
                v = 'unused';
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 17,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 5,
					column: 17,
				},
			],
		},
		{
			code: `function foo() {
                let v = 'used';
                console.log(v);
                v = 'unused';
                v = 'used';
                console.log(v);
                v = 'used';
                console.log(v);
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 17,
				},
			],
		},
		{
			code: `
            let v;
            v = 'unused';
            if (foo) {
                v = 'used';
            } else {
                v = 'used';
            }
            console.log(v);`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 3,
					column: 13,
				},
			],
		},
		{
			code: `function foo() {
                let v = 'used';
                console.log(v);
                v = 'unused';
                v = 'unused';
                v = 'used';
                console.log(v);
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 17,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 5,
					column: 17,
				},
			],
		},
		{
			code: `function foo() {
                let v = 'unused';
                if (condition) {
                    if (condition2) {
                        v = 'used-2';
                    } else {
                        v = 'used-3';
                    }
                } else {
                    v = 'used-4';
                }
                console.log(v);
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 2,
					column: 21,
				},
			],
		},
		{
			code: `function foo() {
                let v;
                if (condition) {
                    v = 'unused';
                } else {
                    //
                }
                if (condition2) {
                    v = 'used-1';
                } else {
                    v = 'used-2';
                }
                console.log(v);
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 21,
				},
			],
		},
		{
			code: `function foo() {
                let v = 'used';
                if (condition) {
                    v = 'unused';
                    v = 'unused';
                    v = 'used';
                }
                console.log(v);
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 21,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 5,
					column: 21,
				},
			],
		},

		// Update
		{
			code: `function foo() {
                let a = 42;
                console.log(a);
                a++;
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "a" },
					line: 4,
					column: 17,
				},
			],
		},
		{
			code: `function foo() {
                let a = 42;
                console.log(a);
                a--;
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "a" },
					line: 4,
					column: 17,
				},
			],
		},

		// Assign to complex patterns
		{
			code: `function foo() {
                let a = 'used', b = 'used', c = 'used', d = 'used';
                console.log(a, b, c, d);
                ({ a, arr: [b, c,, ...d] } = fn());
                console.log(c);
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "a" },
					line: 4,
					column: 20,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "b" },
					line: 4,
					column: 29,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "d" },
					line: 4,
					column: 39,
				},
			],
		},
		{
			code: `function foo() {
                let a = 'used', b = 'used', c = 'used';
                console.log(a, b, c);
                ({ a = 'unused', foo: b, ...c } = fn());
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "a" },
					line: 4,
					column: 20,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "b" },
					line: 4,
					column: 39,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "c" },
					line: 4,
					column: 45,
				},
			],
		},

		// Variable used in other scopes, but write only.
		{
			code: `function foo () {
                let v = 'used';
                console.log(v);
                setTimeout(() => v = 42, 1);
                v = 'unused and variable is only updated in other scopes';
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 5,
					column: 17,
				},
			],
		},

		// Code Path Segment End Statements
		{
			code: `function foo() {
                let v = 'used';
                if (condition) {
                    let v = 'used';
                    console.log(v);
                    v = 'unused';
                }
                console.log(v);
                v = 'unused';
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 6,
					column: 21,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 9,
					column: 17,
				},
			],
		},
		{
			code: `function foo() {
                let v = 'used';
                if (condition) {
                    console.log(v);
                    v = 'unused';
                } else {
                    v = 'unused';
                }
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 5,
					column: 21,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 7,
					column: 21,
				},
			],
		},
		{
			code: `function foo () {
                let v = 'used';
                console.log(v);
                v = 'unused';
                return;
                console.log(v);
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 17,
				},
			],
		},
		{
			code: `function foo () {
                let v = 'used';
                console.log(v);
                v = 'unused';
                throw new Error();
                console.log(v);
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 4,
					column: 17,
				},
			],
		},
		{
			code: `function foo () {
                let v = 'used';
                console.log(v);
                for (let i = 0; i < 10; i++) {
                    v = 'unused';
                    continue;
                    console.log(v);
                }
            }
            function bar () {
                let v = 'used';
                console.log(v);
                for (let i = 0; i < 10; i++) {
                    v = 'unused';
                    break;
                    console.log(v);
                }
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 5,
					column: 21,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 14,
					column: 21,
				},
			],
		},
		{
			code: `function foo () {
                let v = 'used';
                console.log(v);
                for (let i = 0; i < 10; i++) {
                    if (condition) {
                        v = 'unused';
                        break;
                    }
                    console.log(v);
                }
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 6,
					column: 25,
				},
			],
		},

		// Try catch
		{
			code: `let message = 'unused';
            try {
                const result = call();
                message = result.message;
            } catch (e) {
                message = 'used';
            }
            console.log(message)`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "message" },
					line: 1,
					column: 5,
				},
			],
		},
		{
			code: `function* generator() {
                let done = false;
                yield 1;
                done = true;
                console.log(done);
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "done" },
					line: 2,
					column: 21,
					endLine: 2,
					endColumn: 25,
				},
			],
		},
		{
			code: `function* generator() {
                let done = false;
                try {
                    yield 1;
                } finally {
                    done = true;
                    console.log(done);
                }
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "done" },
					line: 2,
					column: 21,
					endLine: 2,
					endColumn: 25,
				},
			],
		},
		{
			code: `let message = 'unused';
            try {
                message = 'used';
                console.log(message)
            } catch (e) {
            }`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "message" },
					line: 1,
					column: 5,
				},
			],
		},
		{
			code: `let message = 'unused';
            try {
                message = call();
            } catch (e) {
                message = 'used';
            }
            console.log(message)`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "message" },
					line: 1,
					column: 5,
				},
			],
		},
		{
			code: `let v = 'unused';
            try {
                v = callA();
                try {
                    v = callB();
                } catch (e) {
                    // ignore
                }
            } catch (e) {
                v = 'used';
            }
            console.log(v)`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "v" },
					line: 1,
					column: 5,
				},
			],
		},
		{
			code: `function foo() {
				let outcome = 'unknown';

				try {
					bar();
				} catch (err) {
					new Baz();
					outcome = 'exception'; 
				} finally {
					return;
					console.log(outcome);
				}
			}`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "outcome" },
					line: 2,
					column: 9,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "outcome" },
					line: 8,
					column: 6,
				},
			],
		},

		// An expression within an assignment.
		{
			code: `
            var x = 1; // used
            x = x + 1; // unused
            x = 5; // used
            f(x);`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "x" },
					line: 3,
					column: 13,
				},
			],
		},
		{
			code: `
            var x = 1; // used
            x = // used
                x++; // unused
            f(x);`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "x" },
					line: 4,
					column: 17,
				},
			],
		},
		{
			code: `const obj = { a: 1 };
            let {
                a,
                b = (a = 2)
            } = obj;
            a = 3
            console.log(a, b);`,
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "a" },
					line: 3,
					column: 17,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "a" },
					line: 4,
					column: 22,
				},
			],
		},
		{
			code: `function App() {
            let A = "unused";
            A = "used";
            return <A/>;
            }`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "A" },
					line: 2,
					column: 17,
					endLine: 2,
					endColumn: 18,
				},
			],
		},
		{
			code: `function App() {
            let A = "unused";
            A = "used";
            return <A></A>;
            }`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "A" },
					line: 2,
					column: 17,
					endLine: 2,
					endColumn: 18,
				},
			],
		},
		{
			code: `function App() {
            let A = "unused";
            A = "used";
            return <A.B />;
            }`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "A" },
					line: 2,
					column: 17,
					endLine: 2,
					endColumn: 18,
				},
			],
		},
		{
			code: `function App() {
            let x = "used";
            if (cond) {
              return <A prop={x} />;
            } else {
              x = "unused";
            }
            }`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "x" },
					line: 6,
					column: 15,
					endLine: 6,
					endColumn: 16,
				},
			],
		},
		{
			code: `function App() {
            let A;
            A = "unused";
            if (cond) {
              A = "used1";
            } else {
              A = "used2";
            }
            return <A/>;
            }`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "A" },
					line: 3,
					column: 13,
					endLine: 3,
					endColumn: 14,
				},
			],
		},
		{
			code: `function App() {
            let message = 'unused';
            try {
              const result = call();
              message = result.message;
            } catch (e) {
              message = 'used';
            }
            return <A prop={message} />;
            }`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "message" },
					line: 2,
					column: 17,
					endLine: 2,
					endColumn: 24,
				},
			],
		},
		{
			code: `function App() {
            let x = 1;
            x = x + 1;
            x = 5;
            return <A prop={x} />;
            }`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "x" },
					line: 3,
					column: 13,
					endLine: 3,
					endColumn: 14,
				},
			],
		},
		{
			code: `function App() {
            let x = 1;
            x = 2;
            return <A>{x}</A>;
            }`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "x" },
					line: 2,
					column: 17,
					endLine: 2,
					endColumn: 18,
				},
			],
		},
		{
			code: `function App() {
            let x = 0;
            x = 1;
            x = 2;
            return <A prop={x} />;
            }`,
			languageOptions: {
				parserOptions: {
					ecmaFeatures: { jsx: true },
				},
			},
			errors: [
				{
					messageId: "unnecessaryAssignment",
					data: { name: "x" },
					line: 2,
					column: 17,
					endLine: 2,
					endColumn: 18,
				},
				{
					messageId: "unnecessaryAssignment",
					data: { name: "x" },
					line: 3,
					column: 13,
					endLine: 3,
					endColumn: 14,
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
