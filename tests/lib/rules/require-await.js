/**
 * @fileoverview Tests for require-await rule.
 * @author Toru Nagashima
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require("../../../lib/rules/require-await"),
	RuleTester = require("../../../lib/rule-tester/rule-tester");

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester({
	languageOptions: {
		ecmaVersion: 2018,
	},
});

ruleTester.run("require-await", rule, {
	valid: [
		"async function foo() { await doSomething() }",
		"(async function() { await doSomething() })",
		"async () => { await doSomething() }",
		"async () => await doSomething()",
		"({ async foo() { await doSomething() } })",
		"class A { async foo() { await doSomething() } }",
		"(class { async foo() { await doSomething() } })",
		"async function foo() { await (async () => { await doSomething() }) }",

		// empty functions are ok.
		"async function foo() {}",
		"async () => {}",

		// normal functions are ok.
		"function foo() { doSomething() }",

		// for-await-of
		"async function foo() { for await (x of xs); }",

		// global await
		{
			code: "await foo()",
			languageOptions: {
				parser: require("../../fixtures/parsers/typescript-parsers/global-await"),
			},
		},
		{
			code: `
                for await (let num of asyncIterable) {
                    console.log(num);
                }
            `,
			languageOptions: {
				parser: require("../../fixtures/parsers/typescript-parsers/global-for-await-of"),
			},
		},
		{
			code: "async function* run() { yield * anotherAsyncGenerator() }",
			languageOptions: { ecmaVersion: 9 },
		},
		{
			code: `async function* run() {
                await new Promise(resolve => setTimeout(resolve, 100));
                yield 'Hello';
                console.log('World');
            }
            `,
			languageOptions: { ecmaVersion: 9 },
		},
		{
			code: "async function* run() { }",
			languageOptions: { ecmaVersion: 9 },
		},
		{
			code: "const foo = async function *(){}",
			languageOptions: { ecmaVersion: 9 },
		},
		{
			code: 'const foo = async function *(){ console.log("bar") }',
			languageOptions: { ecmaVersion: 9 },
		},
		{
			code: 'async function* run() { console.log("bar") }',
			languageOptions: { ecmaVersion: 9 },
		},
		{
			code: "await using resource = getResource();",
			languageOptions: {
				sourceType: "module",
				ecmaVersion: 2026,
			},
		},
		{
			code: "async function run() { await using resource = getResource(); }",
			languageOptions: {
				sourceType: "module",
				ecmaVersion: 2026,
			},
		},
	],
	invalid: [
		{
			code: "async function foo() { doSomething() }",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async function 'foo'" },
					line: 1,
					column: 1,
					endLine: 1,
					endColumn: 19,
					suggestions: [
						{
							output: "function foo() { doSomething() }",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "(async function() { doSomething() })",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async function" },
					line: 1,
					column: 2,
					endLine: 1,
					endColumn: 16,
					suggestions: [
						{
							output: "(function() { doSomething() })",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "async () => { doSomething() }",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async arrow function" },
					line: 1,
					column: 10,
					endLine: 1,
					endColumn: 12,
					suggestions: [
						{
							output: "() => { doSomething() }",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "async () => doSomething()",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async arrow function" },
					line: 1,
					column: 10,
					endLine: 1,
					endColumn: 12,
					suggestions: [
						{
							output: "() => doSomething()",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "({ async foo() { doSomething() } })",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method 'foo'" },
					line: 1,
					column: 4,
					endLine: 1,
					endColumn: 13,
					suggestions: [
						{
							output: "({ foo() { doSomething() } })",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "class A { async foo() { doSomething() } }",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method 'foo'" },
					line: 1,
					column: 11,
					endLine: 1,
					endColumn: 20,
					suggestions: [
						{
							output: "class A { foo() { doSomething() } }",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "(class { async foo() { doSomething() } })",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method 'foo'" },
					line: 1,
					column: 10,
					endLine: 1,
					endColumn: 19,
					suggestions: [
						{
							output: "(class { foo() { doSomething() } })",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "(class { async ''() { doSomething() } })",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method ''" },
					line: 1,
					column: 10,
					endLine: 1,
					endColumn: 18,
					suggestions: [
						{
							output: "(class { ''() { doSomething() } })",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "async function foo() { async () => { await doSomething() } }",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async function 'foo'" },
					line: 1,
					column: 1,
					endLine: 1,
					endColumn: 19,
					suggestions: [
						{
							output: "function foo() { async () => { await doSomething() } }",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "async function foo() { await (async () => { doSomething() }) }",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async arrow function" },
					line: 1,
					column: 40,
					endLine: 1,
					endColumn: 42,
					suggestions: [
						{
							output: "async function foo() { await (() => { doSomething() }) }",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "const obj = { async: async function foo() { bar(); } }",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method 'async'" },
					line: 1,
					column: 15,
					endLine: 1,
					endColumn: 40,
					suggestions: [
						{
							output: "const obj = { async: function foo() { bar(); } }",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "async    /* test */ function foo() { doSomething() }",
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async function 'foo'" },
					line: 1,
					column: 1,
					endLine: 1,
					endColumn: 33,
					suggestions: [
						{
							output: "/* test */ function foo() { doSomething() }",
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: `class A {
                a = 0
                async [b](){ return 0; }
            }`,
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method" },
					line: 3,
					column: 17,
					endLine: 3,
					endColumn: 26,
					suggestions: [
						{
							output: `class A {
                a = 0
                ;[b](){ return 0; }
            }`,
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: `class A {
                a = 0
                static async [b](){ return 0; }
            }`,
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Static async method" },
					line: 3,
					column: 17,
					endLine: 3,
					endColumn: 33,
					suggestions: [
						{
							output: `class A {
                a = 0
                static [b](){ return 0; }
            }`,
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: `class A {
                a
                async [b](){ return 0; }
            }`,
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method" },
					line: 3,
					column: 17,
					endLine: 3,
					endColumn: 26,
					suggestions: [
						{
							output: `class A {
                a
                [b](){ return 0; }
            }`,
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: `class A {
                a = 0
                async in(){ return 0; }
            }`,
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method 'in'" },
					line: 3,
					column: 17,
					endLine: 3,
					endColumn: 25,
					suggestions: [
						{
							output: `class A {
                a = 0
                ;in(){ return 0; }
            }`,
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: `class A {
                a = 0
                static async in(){ return 0; }
            }`,
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Static async method 'in'" },
					line: 3,
					column: 17,
					endLine: 3,
					endColumn: 32,
					suggestions: [
						{
							output: `class A {
                a = 0
                static in(){ return 0; }
            }`,
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: `const obj = {
                foo,
                async in(){ return 0; }
            }`,
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method 'in'" },
					line: 3,
					column: 17,
					endLine: 3,
					endColumn: 25,
					suggestions: [
						{
							output: `const obj = {
                foo,
                in(){ return 0; }
            }`,
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: `foo
                async () => { return 0; }
            `,
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async arrow function" },
					line: 2,
					column: 26,
					endLine: 2,
					endColumn: 28,
					suggestions: [
						{
							output: `foo
                ;() => { return 0; }
            `,
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: `class A {
                foo() {}
                async [bar] () { baz; }
            }`,
			languageOptions: { ecmaVersion: 2022 },
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method" },
					line: 3,
					column: 17,
					endLine: 3,
					endColumn: 29,
					suggestions: [
						{
							output: `class A {
                foo() {}
                [bar] () { baz; }
            }`,
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: "async function run() { using resource = getResource(); }",
			languageOptions: {
				ecmaVersion: 2026,
			},
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async function 'run'" },
					line: 1,
					column: 1,
					endLine: 1,
					endColumn: 19,
					suggestions: [
						{
							output: "function run() { using resource = getResource(); }",
							messageId: "removeAsync",
						},
					],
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

const ruleTesterTypeScript = new RuleTester({
	languageOptions: {
		parser: require("@typescript-eslint/parser"),
	},
});

ruleTesterTypeScript.run("require-await", rule, {
	valid: [
		"class A { private async foo() { await bar(); } }",
		"class A extends B { override async foo() { await bar(); } }",
		"async function foo<T>(a: T): Promise<T> { return await bar<T>(a); }",
		"async function foo() { return (await bar()) as string; }",
		`
        async function foo(a: string): Promise<string>;
        async function foo(a: number): Promise<number>;
        async function foo(a: any) { return await bar(a); }
        `,
		`class A {
            async foo(a: string): Promise<string>;
            async foo(a: number): Promise<number>;
            async foo(a: any) { return await bar(a); }
        }`,
	],
	invalid: [
		{
			code: `class A {
                a = 0
                private async [b](){ return 0; }
            }`,
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method" },
					line: 3,
					column: 17,
					endLine: 3,
					endColumn: 34,
					suggestions: [
						{
							output: `class A {
                a = 0
                private [b](){ return 0; }
            }`,
							messageId: "removeAsync",
						},
					],
				},
			],
		},
		{
			code: `class A extends B {
                a = 0
                override async [b](){ return 0; }
            }`,
			errors: [
				{
					messageId: "missingAwait",
					data: { name: "Async method" },
					line: 3,
					column: 17,
					endLine: 3,
					endColumn: 35,
					suggestions: [
						{
							output: `class A extends B {
                a = 0
                override [b](){ return 0; }
            }`,
							messageId: "removeAsync",
						},
					],
				},
			],
		},
	],
});
