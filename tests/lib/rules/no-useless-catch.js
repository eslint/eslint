/**
 * @fileoverview Tests for no-useless-throw rule
 * @author Teddy Katz
 * @author Alex Grasley
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require("../../../lib/rules/no-useless-catch"),
	RuleTester = require("../../../lib/rule-tester/rule-tester");

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester();

ruleTester.run("no-useless-catch", rule, {
	valid: [
		`
            try {
                foo();
            } catch (err) {
                console.error(err);
            }
        `,
		`
            try {
                foo();
            } catch (err) {
                console.error(err);
            } finally {
                bar();
            }
        `,
		`
            try {
                foo();
            } catch (err) {
                doSomethingBeforeRethrow();
                throw err;
            }
        `,
		`
            try {
                foo();
            } catch (err) {
                throw err.msg;
            }
        `,
		`
            try {
                foo();
            } catch (err) {
                throw new Error("whoops!");
            }
        `,
		`
            try {
                foo();
            } catch (err) {
                throw bar;
            }
        `,
		`
            try {
                foo();
            } catch (err) { }
        `,
		{
			code: `
                try {
                    foo();
                } catch ({ err }) {
                    throw err;
                }
            `,
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: `
                try {
                    foo();
                } catch ([ err ]) {
                    throw err;
                }
            `,
			languageOptions: { ecmaVersion: 6 },
		},
		{
			code: `
                async () => {
                    try {
                        await doSomething();
                    } catch (e) {
                        doSomethingAfterCatch();
                        throw e;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 8 },
		},
		{
			code: `
                try {
                    throw new Error('foo');
                } catch {
                    throw new Error('foo');
                }
            `,
			languageOptions: { ecmaVersion: 2019 },
		},
	],
	invalid: [
		{
			code: `
                try {
                    foo();
                } catch (err) {
                    throw err;
                }
            `,
			output: `
                
                    foo();
                
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
					line: 2,
					column: 17,
					endLine: 6,
					endColumn: 18,
				},
			],
		},
		{
			code: `
                try {
                    foo();
                } catch (err) {
                    throw err;
                } finally {
                    foo();
                }
            `,
			output: `
                try {
                    foo();
                }  finally {
                    foo();
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatchClause",
					line: 4,
					column: 19,
					endLine: 6,
					endColumn: 18,
				},
			],
		},
		{
			code: `
                try {
                    foo();
                } catch (err) {
                    /* some comment */
                    throw err;
                }
            `,
			output: null,
			errors: [
				{
					messageId: "unnecessaryCatch",
					line: 2,
					column: 17,
					endLine: 7,
					endColumn: 18,
				},
			],
		},
		{
			code: `
                try {
                    foo();
                } catch (err) {
                    /* some comment */
                    throw err;
                } finally {
                    foo();
                }
            `,
			output: null,
			errors: [
				{
					messageId: "unnecessaryCatchClause",
				},
			],
		},
		{
			code: `
                try {
                    foo();
                } catch (err) {
                    // line comment
                    throw err;
                }
            `,
			output: null,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    foo();
                } catch (err) {
                    // line comment
                    throw err;
                } finally {
                    foo();
                }
            `,
			output: null,
			errors: [
				{
					messageId: "unnecessaryCatchClause",
				},
			],
		},
		{
			code: `
                try {
                    foo();
                } catch (err) {
                    /* multi-line
                       comment */
                    throw err;
                }
            `,
			output: null,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    foo();
                } catch (err) {
                    /* multi-line
                       comment */
                    throw err;
                } finally {
                    foo();
                }
            `,
			output: null,
			errors: [
				{
					messageId: "unnecessaryCatchClause",
					line: 4,
					column: 19,
					endLine: 8,
					endColumn: 18,
				},
			],
		},
		{
			code: `
                async () => {
                    try {
                        await doSomething();
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                async () => {
                    
                        await doSomething();
                    
                }
            `,
			languageOptions: { ecmaVersion: 8 },
			errors: [
				{
					messageId: "unnecessaryCatch",
					line: 3,
					column: 21,
					endLine: 7,
					endColumn: 22,
				},
			],
		},
		{
			code: `
                if (foo)
                    try {
                        doSomething();
                        doSomethingElse();
                    } catch (e) {
                        throw e;
                    }
            `,
			output: `
                if (foo)
                    {
                        doSomething();
                        doSomethingElse();
                    }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                while (condition)
                    try {
                        doSomething();
                        doSomethingElse();
                    } catch (e) {
                        throw e;
                    }
            `,
			output: `
                while (condition)
                    {
                        doSomething();
                        doSomethingElse();
                    }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                for (let i = 0; i < 10; i++)
                    try {
                        doSomething();
                        doSomethingElse();
                    } catch (e) {
                        throw e;
                    }
            `,
			output: `
                for (let i = 0; i < 10; i++)
                    {
                        doSomething();
                        doSomethingElse();
                    }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                for (const item of items)
                    try {
                        doSomething();
                        doSomethingElse();
                    } catch (e) {
                        throw e;
                    }
            `,
			output: `
                for (const item of items)
                    {
                        doSomething();
                        doSomethingElse();
                    }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                for (const key in object)
                    try {
                        doSomething();
                        doSomethingElse();
                    } catch (e) {
                        throw e;
                    }
            `,
			output: `
                for (const key in object)
                    {
                        doSomething();
                        doSomethingElse();
                    }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                do
                    try {
                        doSomething();
                        doSomethingElse();
                    } catch (e) {
                        throw e;
                    }
                while (condition);
            `,
			output: `
                do
                    {
                        doSomething();
                        doSomethingElse();
                    }
                while (condition);
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try { doSomething() } catch (e) { throw e; } doSomethingMore()
            `,
			output: `
                { doSomething() } doSomethingMore()
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try { doSomething() } catch (e) { throw e; }
                doSomethingMore()
            `,
			output: `
                 doSomething() 
                doSomethingMore()
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try { doSomething(); doSomethingElse(); } catch (e) { throw e; } doSomethingMore()
            `,
			output: `
                { doSomething(); doSomethingElse(); } doSomethingMore()
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                if (foo) try { doSomething() } catch (e) { throw e; } doSomethingMore()
            `,
			output: `
                if (foo) { doSomething() } doSomethingMore()
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                if (foo) {
                    try {
                        doSomething();
                        doSomethingElse();
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                if (foo) {
                    
                        doSomething();
                        doSomethingElse();
                    
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                while (condition) {
                    try {
                        doSomething();
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                while (condition) {
                    
                        doSomething();
                    
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                for (let i = 0; i < 10; i++) {
                    try {
                        doSomething();
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                for (let i = 0; i < 10; i++) {
                    
                        doSomething();
                    
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                foo()

                try {
                    [1, 2].forEach(doSomething)
                } catch (e) {
                    throw e
                }

                [3, 4].forEach(doSomething)
            `,
			output: `
                foo()

                {
                    [1, 2].forEach(doSomething)
                }

                [3, 4].forEach(doSomething)
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                foo()

                try {
                    [1, 2].forEach(doSomething)
                } catch (e) {
                    throw e
                }

                bar()
            `,
			output: `
                foo()

                {
                    [1, 2].forEach(doSomething)
                }

                bar()
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                foo();

                try {
                    [1, 2].forEach(doSomething)
                } catch (e) {
                    throw e
                }

                [3, 4].forEach(doSomething)
            `,
			output: `
                foo();

                {
                    [1, 2].forEach(doSomething)
                }

                [3, 4].forEach(doSomething)
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                foo()

                try {
                    console.log({ a: 1, b: 2 })
                } catch (e) {
                    throw e
                }

                [3, 4].forEach(doSomething)
            `,
			output: `
                foo()

                {
                    console.log({ a: 1, b: 2 })
                }

                [3, 4].forEach(doSomething)
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Name collision tests - braces are kept when unwrapping would cause redeclaration
		{
			code: `
                const foo = "bar";
                try {
                    const foo = "baz";
                    doSomething(foo);
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                const foo = "bar";
                {
                    const foo = "baz";
                    doSomething(foo);
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                let foo = "bar";
                try {
                    let foo = "baz";
                    doSomething(foo);
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                let foo = "bar";
                {
                    let foo = "baz";
                    doSomething(foo);
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function test() {
                    const foo = "bar";
                    try {
                        const foo = "baz";
                        doSomething(foo);
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                function test() {
                    const foo = "bar";
                    {
                        const foo = "baz";
                        doSomething(foo);
                    }
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                class Foo {}
                try {
                    class Foo {}
                    new Foo();
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                class Foo {}
                {
                    class Foo {}
                    new Foo();
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function foo() {}
                try {
                    function foo() {}
                    foo();
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                function foo() {}
                {
                    function foo() {}
                    foo();
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Name collision test with 'through' reference - variable from outer scope used inside try block
		{
			code: `
                const bar = "bar";
                try {
                    const foo = bar;
                    doSomething(foo);
                } catch (e) {
                    throw e;
                }
                const foo = "outer";
            `,
			output: `
                const bar = "bar";
                {
                    const foo = bar;
                    doSomething(foo);
                }
                const foo = "outer";
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Different names, but the module scope would publish `bar`
		{
			code: `
                const foo = "bar";
                try {
                    const bar = "baz";
                    doSomething(bar);
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                const foo = "bar";
                {
                    const bar = "baz";
                    doSomething(bar);
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Name collision with var in function scope
		{
			code: `
                function test() {
                    var foo = "bar";
                    try {
                        let foo = "baz";
                        doSomething(foo);
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                function test() {
                    var foo = "bar";
                    {
                        let foo = "baz";
                        doSomething(foo);
                    }
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Extra statements after the rethrow are not removed
		{
			code: `
                try {
                    foo();
                } catch (e) {
                    throw e;
                    bar();
                }
            `,
			output: null,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    foo();
                } catch (e) {
                    throw e;
                    bar();
                } finally {
                    baz();
                }
            `,
			output: null,
			errors: [
				{
					messageId: "unnecessaryCatchClause",
				},
			],
		},

		// Comments outside the catch clause that the fix would delete
		{
			code: `
                try /* keep */ {
                    foo();
                } catch (e) {
                    throw e;
                }
            `,
			output: null,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    foo();
                } /* keep */ catch (e) {
                    throw e;
                }
            `,
			output: null,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    /* keep */
                    foo();
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                
                    /* keep */
                    foo();
                
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try /* keep */ {
                    foo();
                } catch (e) {
                    throw e;
                } finally {
                    bar();
                }
            `,
			output: `
                try /* keep */ {
                    foo();
                }  finally {
                    bar();
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatchClause",
				},
			],
		},
		{
			code: `
                try {
                    foo();
                } /* keep */ catch (e) {
                    throw e;
                } finally {
                    bar();
                }
            `,
			output: `
                try {
                    foo();
                } /* keep */  finally {
                    bar();
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatchClause",
				},
			],
		},

		// `switch` stores statements on `consequent`, not `body`
		{
			code: `
                switch (x) {
                    case 1:
                        try {
                            foo();
                        } catch (e) {
                            throw e;
                        }
                    default:
                        try {
                            bar();
                        } catch (e) {
                            throw e;
                        }
                }
            `,
			output: `
                switch (x) {
                    case 1:
                        
                            foo();
                        
                    default:
                        
                            bar();
                        
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// A `case` or `default` on the same line can't follow a statement without a semicolon
		{
			code: "switch (x) { case 1: try { foo() } catch (e) { throw e; } case 2: bar(); }",
			output: "switch (x) { case 1: { foo() } case 2: bar(); }",
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: "switch (x) { case 1: try { foo() } catch (e) { throw e; } default: bar(); }",
			output: "switch (x) { case 1: { foo() } default: bar(); }",
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// A closing brace on the same line ends the statement
		{
			code: "function f() { try { foo() } catch (e) { throw e; } }",
			output: "function f() {  foo()  }",
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// ES5 blocks have no scope, but unwrapping a function would still change when it is hoisted
		{
			code: `
                function f() {
                    try {
                        function g() { return 1; }
                    } catch (e) {
                        throw e;
                    }
                    function g() { return 2; }
                    return g();
                }
            `,
			output: `
                function f() {
                    {
                        function g() { return 1; }
                    }
                    function g() { return 2; }
                    return g();
                }
            `,
			languageOptions: { ecmaVersion: 5, sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// A block-scoped function is unwrapped when nothing outside the block uses its name
		{
			code: `
                function f() {
                    try {
                        function g() {}
                        g();
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                function f() {
                    
                        function g() {}
                        g();
                    
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Keep the block when unwrapping would join two statements
		{
			code: `
                foo()
                try {
                    (0, bar)()
                } catch (e) {
                    throw e
                }
            `,
			output: `
                foo()
                {
                    (0, bar)()
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                foo()
                try {
                    \`bar\`
                } catch (e) {
                    throw e
                }
            `,
			output: `
                foo()
                {
                    \`bar\`
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                foo()
                try {
                    +bar
                } catch (e) {
                    throw e
                }
            `,
			output: `
                foo()
                {
                    +bar
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                foo()
                try {
                    -bar
                } catch (e) {
                    throw e
                }
            `,
			output: `
                foo()
                {
                    -bar
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                foo()
                try {
                    /bar/g
                } catch (e) {
                    throw e
                }
            `,
			output: `
                foo()
                {
                    /bar/g
                }
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    foo()
                } catch (e) {
                    throw e
                }
                (0, bar)()
            `,
			output: `
                {
                    foo()
                }
                (0, bar)()
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    foo()
                } catch (e) {
                    throw e
                }
                \`bar\`
            `,
			output: `
                {
                    foo()
                }
                \`bar\`
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    foo()
                } catch (e) {
                    throw e
                }
                +bar
            `,
			output: `
                {
                    foo()
                }
                +bar
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    foo()
                } catch (e) {
                    throw e
                }
                -bar
            `,
			output: `
                {
                    foo()
                }
                -bar
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    foo()
                } catch (e) {
                    throw e
                }
                /bar/g
            `,
			output: `
                {
                    foo()
                }
                /bar/g
            `,
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// `using` disposes at the end of the block, so the braces stay
		{
			code: `
                function f() {
                    try {
                        using x = getResource();
                        doSomething(x);
                    } catch (e) {
                        throw e;
                    }
                    doSomethingElse();
                }
            `,
			output: `
                function f() {
                    {
                        using x = getResource();
                        doSomething(x);
                    }
                    doSomethingElse();
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                async function f() {
                    try {
                        await using x = getResource();
                        doSomething(x);
                    } catch (e) {
                        throw e;
                    }
                    doSomethingElse();
                }
            `,
			output: `
                async function f() {
                    {
                        await using x = getResource();
                        doSomething(x);
                    }
                    doSomethingElse();
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    using x = getResource();
                    doSomething(x);
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                {
                    using x = getResource();
                    doSomething(x);
                }
            `,
			languageOptions: { ecmaVersion: 2026, sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                switch (x) {
                    case 1:
                        try {
                            using y = getResource();
                            doSomething(y);
                        } catch (e) {
                            throw e;
                        }
                    default:
                        try {
                            using z = getResource();
                            doSomething(z);
                        } catch (e) {
                            throw e;
                        }
                }
            `,
			output: `
                switch (x) {
                    case 1:
                        {
                            using y = getResource();
                            doSomething(y);
                        }
                    default:
                        {
                            using z = getResource();
                            doSomething(z);
                        }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f() {
                    try {
                        {
                            using x = getResource();
                            doSomething(x);
                        }
                    } catch (e) {
                        throw e;
                    }
                    doSomethingElse();
                }
            `,
			output: `
                function f() {
                    
                        {
                            using x = getResource();
                            doSomething(x);
                        }
                    
                    doSomethingElse();
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Unwrapping a leading string can turn it into a directive
		{
			code: `
                function f() {
                    try {
                        "use strict";
                        with (obj) {}
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                function f() {
                    {
                        "use strict";
                        with (obj) {}
                    }
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f() {
                    try {
                        "use strict";
                        return this;
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                function f() {
                    {
                        "use strict";
                        return this;
                    }
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {
                    "use strict";
                    with (obj) {}
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                {
                    "use strict";
                    with (obj) {}
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f() {
                    foo();
                    try {
                        "use strict";
                        return this;
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                function f() {
                    foo();
                    
                        "use strict";
                        return this;
                    
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f() {
                    "use asm";
                    try {
                        "use strict";
                        return this;
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                function f() {
                    "use asm";
                    {
                        "use strict";
                        return this;
                    }
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Removing an empty try can make a following string a directive
		{
			code: `
                function f(a = 0) {
                    try {} catch (e) { throw e; }
                    "use strict";
                    return a;
                }
            `,
			output: `
                function f(a = 0) {
                    {}
                    "use strict";
                    return a;
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f() {
                    try {} catch (e) { throw e; }
                    "use strict";
                    return this;
                }
            `,
			output: `
                function f() {
                    {}
                    "use strict";
                    return this;
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {} catch (e) { throw e; }
                "use strict";
                with (obj) {}
            `,
			output: `
                {}
                "use strict";
                with (obj) {}
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f() {
                    foo();
                    try {} catch (e) { throw e; }
                    "use strict";
                    return this;
                }
            `,
			output: `
                function f() {
                    foo();
                    
                    "use strict";
                    return this;
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f(a = 0) {
                    try {} catch (e) { throw e; }
                    return a;
                }
            `,
			output: `
                function f(a = 0) {
                    
                    return a;
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Adjacent empty tries are fixed in the same pass, so neither can rely on the other to end the prologue
		{
			code: `
                function f(a = 0) {
                    try {} catch (e) { throw e; }
                    try {} catch (e) { throw e; }
                    "use strict";
                    return a;
                }
            `,
			output: `
                function f(a = 0) {
                    {}
                    {}
                    "use strict";
                    return a;
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                try {} catch (e) { throw e; }
                try {} catch (e) { throw e; }
                "use strict";
                with (obj) {}
            `,
			output: `
                {}
                {}
                "use strict";
                with (obj) {}
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f(a = 0) {
                    try {} catch (e) { throw e; }
                    try { "use strict"; } catch (e) { throw e; }
                    return a;
                }
            `,
			output: `
                function f(a = 0) {
                    
                    { "use strict"; }
                    return a;
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f(a = 0) {
                    try {} catch (e) { throw e; }
                    try {} catch (e) { throw e; }
                    return a;
                }
            `,
			output: `
                function f(a = 0) {
                    
                    
                    return a;
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// ES5 blocks have no scope, so sibling tries both unwrap
		{
			code: `
                try {
                    foo();
                } catch (e) {
                    throw e;
                }
                try {
                    bar();
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                
                    foo();
                
                
                    bar();
                
            `,
			languageOptions: { ecmaVersion: 5, sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Sibling fixes are checked against the original scope, so the second keeps its braces
		{
			code: `
                function f() {
                    try {
                        const result = a();
                        use(result);
                    } catch (e) {
                        throw e;
                    }
                    try {
                        const result = b();
                        use(result);
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                function f() {
                    
                        const result = a();
                        use(result);
                    
                    {
                        const result = b();
                        use(result);
                    }
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                switch (x) {
                    case 1:
                        try {
                            const result = a();
                            use(result);
                        } catch (e) {
                            throw e;
                        }
                    case 2:
                        try {
                            const result = b();
                            use(result);
                        } catch (e) {
                            throw e;
                        }
                }
            `,
			output: `
                switch (x) {
                    case 1:
                        
                            const result = a();
                            use(result);
                        
                    case 2:
                        {
                            const result = b();
                            use(result);
                        }
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// A strict-mode function in a script would become a global property
		{
			code: `
                "use strict";
                try {
                    function foo() {
                        return 1;
                    }
                    foo();
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                "use strict";
                {
                    function foo() {
                        return 1;
                    }
                    foo();
                }
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// let/const/class in a script become bindings a direct eval can see
		{
			code: `
                "use strict";
                function later() {
                    return eval("typeof foo");
                }
                try {
                    const foo = 1;
                } catch (e) {
                    throw e;
                }
                later();
            `,
			output: `
                "use strict";
                function later() {
                    return eval("typeof foo");
                }
                {
                    const foo = 1;
                }
                later();
            `,
			languageOptions: { ecmaVersion: 6, sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                "use strict";
                try {
                    class Foo {}
                    new Foo();
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                "use strict";
                {
                    class Foo {}
                    new Foo();
                }
            `,
			languageOptions: { ecmaVersion: 6, sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// var is already in the script scope, so unwrapping does not publish a new binding
		{
			code: `
                "use strict";
                try {
                    var foo = 1;
                    foo;
                } catch (e) {
                    throw e;
                }
            `,
			output: `
                "use strict";
                
                    var foo = 1;
                    foo;
                
            `,
			languageOptions: { sourceType: "script" },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// The surrounding block, not the program, receives the binding
		{
			code: `
                {
                    try {
                        const foo = 1;
                        foo;
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                {
                    
                        const foo = 1;
                        foo;
                    
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Direct eval in the scope we merge into would see the new binding
		{
			code: `
                function f() {
                    try {
                        let a = 1;
                        foo(a);
                    } catch (e) {
                        throw e;
                    }
                    return eval("typeof a");
                }
            `,
			output: `
                function f() {
                    {
                        let a = 1;
                        foo(a);
                    }
                    return eval("typeof a");
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f() {
                    try {
                        let a = 1;
                        foo(a);
                    } catch (e) {
                        throw e;
                    }
                    function inner() {
                        return eval("typeof a");
                    }
                    return inner();
                }
            `,
			output: `
                function f() {
                    {
                        let a = 1;
                        foo(a);
                    }
                    function inner() {
                        return eval("typeof a");
                    }
                    return inner();
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Eval inside the try already sees the binding
		{
			code: `
                function f() {
                    try {
                        let a = 1;
                        return eval("typeof a");
                    } catch (e) {
                        throw e;
                    }
                }
            `,
			output: `
                function f() {
                    
                        let a = 1;
                        return eval("typeof a");
                    
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},

		// Indirect eval does not see local bindings
		{
			code: `
                function f() {
                    try {
                        let a = 1;
                        foo(a);
                    } catch (e) {
                        throw e;
                    }
                    return (0, eval)("typeof a");
                }
            `,
			output: `
                function f() {
                    
                        let a = 1;
                        foo(a);
                    
                    return (0, eval)("typeof a");
                }
            `,
			languageOptions: { ecmaVersion: 6 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
		{
			code: `
                function f() {
                    try {
                        let a = 1;
                        foo(a);
                    } catch (e) {
                        throw e;
                    }
                    return eval?.("typeof a");
                }
            `,
			output: `
                function f() {
                    
                        let a = 1;
                        foo(a);
                    
                    return eval?.("typeof a");
                }
            `,
			languageOptions: { ecmaVersion: 2020 },
			errors: [
				{
					messageId: "unnecessaryCatch",
				},
			],
		},
	],
});
