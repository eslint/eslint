/**
 * @fileoverview disallow assignments that can lead to race conditions due to usage of `await` or `yield`
 * @author Teddy Katz
 */
"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require("../../../lib/rules/require-atomic-updates");
const RuleTester = require("../../../lib/rule-tester/rule-tester");

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester({
	languageOptions: { ecmaVersion: 2022, sourceType: "script" },
});

const VARIABLE_ERROR = {
	messageId: "nonAtomicUpdate",
	data: { value: "foo" },
};

const STATIC_PROPERTY_ERROR = {
	messageId: "nonAtomicObjectUpdate",
	data: { value: "foo.bar", object: "foo" },
};

const COMPUTED_PROPERTY_ERROR = {
	messageId: "nonAtomicObjectUpdate",
	data: { value: "foo[bar].baz", object: "foo" },
};

const PRIVATE_PROPERTY_ERROR = {
	messageId: "nonAtomicObjectUpdate",
	data: { value: "foo.#bar", object: "foo" },
};

ruleTester.run("require-atomic-updates", rule, {
	valid: [
		"let foo; async function x() { foo += bar; }",
		"let foo; async function x() { foo = foo + bar; }",
		"let foo; async function x() { foo = await bar + foo; }",
		"async function x() { let foo; foo += await bar; }",
		"let foo; async function x() { foo = (await result)(foo); }",
		"let foo; async function x() { foo = bar(await something, foo) }",
		"function* x() { let foo; foo += yield bar; }",
		"const foo = {}; async function x() { foo.bar = await baz; }",
		"const foo = []; async function x() { foo[x] += 1;  }",
		"let foo; function* x() { foo = bar + foo; }",
		"async function x() { let foo; bar(() => baz += 1); foo += await amount; }",
		"let foo; async function x() { foo = condition ? foo : await bar; }",
		"async function x() { let foo; bar(() => { let foo; blah(foo); }); foo += await result; }",
		"let foo; async function x() { foo = foo + 1; await bar; }",
		"async function x() { foo += await bar; }",

		/*
		 * Ensure rule doesn't take exponential time in the number of branches
		 * (see https://github.com/eslint/eslint/issues/10893)
		 */
		`
            async function foo() {
                if (1);
                if (2);
                if (3);
                if (4);
                if (5);
                if (6);
                if (7);
                if (8);
                if (9);
                if (10);
                if (11);
                if (12);
                if (13);
                if (14);
                if (15);
                if (16);
                if (17);
                if (18);
                if (19);
                if (20);
            }
        `,
		`
            async function foo() {
                return [
                    1 ? a : b,
                    2 ? a : b,
                    3 ? a : b,
                    4 ? a : b,
                    5 ? a : b,
                    6 ? a : b,
                    7 ? a : b,
                    8 ? a : b,
                    9 ? a : b,
                    10 ? a : b,
                    11 ? a : b,
                    12 ? a : b,
                    13 ? a : b,
                    14 ? a : b,
                    15 ? a : b,
                    16 ? a : b,
                    17 ? a : b,
                    18 ? a : b,
                    19 ? a : b,
                    20 ? a : b
                ];
            }
        `,

		// https://github.com/eslint/eslint/issues/11194
		`
            async function f() {
                let records
                records = await a.records
                g(() => { records })
            }
        `,

		// https://github.com/eslint/eslint/issues/11687
		`
            async function f() {
                try {
                    this.foo = doSomething();
                } catch (e) {
                    this.foo = null;
                    await doElse();
                }
            }
        `,

		// https://github.com/eslint/eslint/issues/11723
		`
            async function f(foo) {
                let bar = await get(foo.id);
                bar.prop = foo.prop;
            }
        `,
		`
            async function f(foo) {
                let bar = await get(foo.id);
                foo = bar.prop;
            }
        `,
		`
            async function f() {
                let foo = {}
                let bar = await get(foo.id);
                foo.prop = bar.prop;
            }
        `,

		// https://github.com/eslint/eslint/issues/11954
		`
            let count = 0
            let queue = []
            async function A(...args) {
                count += 1
                await new Promise(resolve=>resolve())
                count -= 1
                return
            }
        `,

		// https://github.com/eslint/eslint/issues/14208
		`
            async function foo(e) {
            }

            async function run() {
              const input = [];
              const props = [];

              for(const entry of input) {
                const prop = props.find(a => a.id === entry.id) || null;
                await foo(entry);
              }

              for(const entry of input) {
                const prop = props.find(a => a.id === entry.id) || null;
              }

              for(const entry2 of input) {
                const prop = props.find(a => a.id === entry2.id) || null;
              }
            }
        `,

		`
            async function run() {
              {
                let entry;
                await entry;
              }
              {
                let entry;
                () => entry;

                entry = 1;
              }
            }
        `,

		`
            async function run() {
                await a;
                b = 1;
            }
        `,

		// allowProperties
		{
			code: `
                async function a(foo) {
                    if (foo.bar) {
                        foo.bar = await something;
                    }
                }
            `,
			options: [{ allowProperties: true }],
		},
		{
			code: `
                function* g(foo) {
                    baz = foo.bar;
                    yield something;
                    foo.bar = 1;
                }
            `,
			options: [{ allowProperties: true }],
		},

		`
            let foo = 0;
            async function f() {
                let next;
                while (condition) {
                    next = foo + 1;
                    await something;
                    next = foo + 1;
                }
                foo = next;
            }
        `,

		`
            let foo = 0;
            async function f(stream) {
                const start = foo;
                for (const chunk of stream) {
                    processChunk(chunk);
                }
                foo = start + 1;
            }
        `,
		`
            let foo = 0;
            async function f(stream) {
                const start = foo;
                for await (const chunk of stream) {
                    processChunk(chunk);
                }
                foo = foo + 1;
            }
        `,
		`
            let foo = 0;
            async function f(stream) {
                for await (const chunk of stream) {
                    foo = foo + chunk;
                }
            }
        `,
		`
            async function f(stream) {
                let local = 0;
                const start = local;
                for await (const chunk of stream) {
                    processChunk(chunk);
                }
                local = start + 1;
            }
        `,
		{
			code: `
                let foo = 0;
                async function f() {
                    let next;
                    {
                        using lock = acquireLock();
                        next = foo + 1;
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next;
                    {
                        await using lock = acquireAsyncLock();
                        next = foo + 1;
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next;
                    {
                        await using outer = acquireAsyncLock();
                        {
                            next = foo + 1;
                        }
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    {
                        await using lock = acquireAsyncLock();
                        doWork();
                    }
                    foo = foo + 1;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		{
			code: `
                let foo = 0;
                async function f(cond) {
                    let next = 0;
                    switch (cond) {
                        case 1: {
                            await using lock = acquireAsyncLock();
                            break;
                        }
                        case 2: {
                            next = foo + 1;
                            break;
                        }
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		{
			code: `
                async function f(foo, stream) {
                    const start = foo.bar;
                    for await (const chunk of stream) {
                        processChunk(chunk);
                    }
                    foo.bar = start + 1;
                }
            `,
			options: [{ allowProperties: true }],
		},
		{
			code: `
                async function f(foo) {
                    let next;
                    {
                        await using lock = acquireAsyncLock();
                        next = foo.bar + 1;
                    }
                    foo.bar = next;
                }
            `,
			options: [{ allowProperties: true }],
			languageOptions: { ecmaVersion: 2026 },
		},
		`
            let foo = 0;
            async function f(items) {
                let next = 0;
                for (const item of items) {
                    if (item > 0) {
                        next = foo + item;
                        continue;
                    }
                }
                foo = next;
            }
        `,
		{
			code: `
                let foo = 0;
                async function f(items) {
                    outer: for (const item of items) {
                        if (item > 0) {
                            await using lock = acquireAsyncLock();
                            const next = foo + item;
                            foo = next;
                            continue outer;
                        }
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		`
            let foo = 0;
            async function f(stream) {
                const start = foo;
                for await (const { [foo]: v } of stream) {
                    foo = start + 1;
                }
            }
        `,
		`
            let foo = 0;
            async function f(stream) {
                const next = foo + 1;
                for await (const [x = (foo + 1, foo = next)] of stream) {}
            }
        `,
		`
            let foo = 0;
            async function f(stream) {
                let next = 0;
                for await (const item of stream) {
                    if (item) {
                        next = foo + 1;
                        continue;
                    }
                    const cur = foo;
                    foo = cur + 1;
                }
            }
        `,
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    try {
                        await using lock = acquireAsyncLock();
                        next = foo + 1;
                        try {
                            throw 0;
                        } finally {
                            foo = next;
                        }
                    } catch {}
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    try {
                        {
                            using lock = acquireLock();
                            next = foo + 1;
                        }
                        return;
                    } catch {
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    for (await using lock = acquireAsyncLock(); cond(); ) {
                        if (a) {
                            next = foo + 1;
                            continue;
                        }
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		{
			code: `
                let foo = 0;
                await using lock = acquireAsyncLock();
                for await (const chunk of stream) {
                    foo = chunk;
                }
                function syncFn(items) {
                    try {
                        for (const item of items) {
                            foo = item;
                        }
                    } catch {
                        foo = 1;
                    } finally {
                        foo = 2;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026, sourceType: "module" },
		},
		{
			code: `
                let foo = 0;
                async function f(cond) {
                    let next = 0;
                    try {
                        if (cond) {
                            next = foo + 1;
                            return;
                        }
                    } finally {
                        try {
                            await using lock = acquireAsyncLock();
                        } catch {}
                    }
                    foo = 1;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		`
            let foo = 0;
            async function f(cond, stream) {
                let next = 0;
                try {
                    if (cond) {
                        next = foo + 1;
                        return;
                    }
                } finally {
                    try {
                        for await (const x of stream) {}
                    } catch {}
                }
                foo = 1;
            }
        `,

		// every loop iteration creates a new binding
		`
            async function f(waves) {
                for (const wave of waves) {
                    for (const id of wave) {
                        use(() => id);
                        await run(id);
                    }
                }
            }
        `,
		`
            async function f(files) {
                for (const file of files) {
                    const meta = {};
                    meta.name = file;
                    use(() => meta);
                    await save(meta);
                }
            }
        `,
		`
            async function f(ids) {
                for (const id of ids) {
                    let count = 0;
                    use(() => count++);
                    count = id;
                    await save(count);
                }
            }
        `,
		`
            async function f(ids) {
                for (const id of ids) {
                    class Task {}
                    Task.id = id;
                    use(() => Task);
                    await save(Task);
                }
            }
        `,
		`
            async function f(ids) {
                for (const id of ids) {
                    try {
                        await save(id);
                    } catch (error) {
                        error.id = id;
                        use(() => error);
                        await log(error);
                    }
                }
            }
        `,
		`
            async function f(ids) {
                for (const id of ids) {
                    task.id = id;
                    use(() => task);
                    await save(task);
                    function task() {}
                }
            }
        `,
		`
            async function f(stream) {
                for await (const chunk of stream) {
                    chunk.seen = true;
                    use(() => chunk);
                    read(chunk);
                }
            }
        `,
		{
			code: `
                async function f(ids) {
                    for (const id of ids) {
                        await using res = open(id);
                        res.id = id;
                        use(() => res);
                        read(res);
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
		},
		"function f(bar) { for (const foo of bar) { let baz; } }",
		`
            async function f(ids) {
                for (const id of ids) {
                    for (let foo = {}; ; ) {
                        foo.id = id;
                        use(() => foo);
                        await save(foo);
                        break;
                    }
                }
            }
        `,
		`
            async function f(groups) {
                for (const group of groups) {
                    for (const { a, b: [c = 1] } of group) {
                        use(() => a + c);
                        await run(a, c);
                    }
                }
            }
        `,
		`
            async function f(events) {
                for (const event of events) {
                    switch (event.type) {
                        case "save":
                            const record = {};
                            record.id = event.id;
                            use(() => record);
                            await save(record);
                            break;
                    }
                }
            }
        `,
		`
            async function f(ids) {
                for (const id of ids) {
                    const entry = {};
                    use(() => entry);
                    await prepare();
                    entry.id = id;
                    await save(entry);
                }
            }
        `,
		`
            async function f(obj) {
                for (const key in obj) {
                    key.foo = 1;
                    use(() => key);
                    await bar(key);
                }
            }
        `,
	],

	invalid: [
		{
			code: "let foo; async function x() { foo += await amount; }",
			errors: [{ messageId: "nonAtomicUpdate", data: { value: "foo" } }],
		},
		{
			code: "if (1); let foo; async function x() { foo += await amount; }",
			errors: [{ messageId: "nonAtomicUpdate", data: { value: "foo" } }],
		},
		{
			code: "let foo; async function x() { while (condition) { foo += await amount; } }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function x() { foo = foo + await amount; }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function x() { foo = foo + (bar ? baz : await amount); }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function x() { foo = foo + (bar ? await amount : baz); }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function x() { foo = condition ? foo + await amount : somethingElse; }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function x() { foo = (condition ? foo : await bar) + await bar; }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function x() { foo += bar + await amount; }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "async function x() { let foo; bar(() => foo); foo += await amount; }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; function* x() { foo += yield baz }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function x() { foo = bar(foo, await something) }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "const foo = {}; async function x() { foo.bar += await baz }",
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: "const foo = []; async function x() { foo[bar].baz += await result;  }",
			errors: [COMPUTED_PROPERTY_ERROR],
		},
		{
			code: "const foo = {}; class C { #bar; async wrap() { foo.#bar += await baz } }",
			errors: [PRIVATE_PROPERTY_ERROR],
		},
		{
			code: "let foo; async function* x() { foo = (yield foo) + await bar; }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function x() { foo = foo + await result(foo); }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function x() { foo = await result(foo, await somethingElse); }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "function* x() { let foo; yield async function y() { foo += await bar; } }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function* x() { foo = await foo + (yield bar); }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo; async function x() { foo = bar + await foo; }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo = {}; async function x() { foo[bar].baz = await (foo.bar += await foo[bar].baz) }",
			errors: [COMPUTED_PROPERTY_ERROR, STATIC_PROPERTY_ERROR],
		},
		{
			code: "let foo = ''; async function x() { foo += await bar; }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo = 0; async function x() { foo = (a ? b : foo) + await bar; if (baz); }",
			errors: [VARIABLE_ERROR],
		},
		{
			code: "let foo = 0; async function x() { foo = (a ? b ? c ? d ? foo : e : f : g : h) + await bar; if (baz); }",
			errors: [VARIABLE_ERROR],
		},

		// https://github.com/eslint/eslint/issues/11723
		{
			code: `
                async function f(foo) {
                    let buz = await get(foo.id);
                    foo.bar = buz.bar;
                }
            `,
			errors: [STATIC_PROPERTY_ERROR],
		},

		// https://github.com/eslint/eslint/issues/15076
		{
			code: `
                async () => {
                    opts.spec = process.stdin;
                    try {
                        const { exit_code } = await run(opts);
                        process.exitCode = exit_code;
                    } catch (e) {
                        process.exitCode = 1;
                    }
              };
            `,
			languageOptions: {
				sourceType: "commonjs",
				globals: { process: "readonly" },
			},
			errors: [
				{
					messageId: "nonAtomicObjectUpdate",
					data: { value: "process.exitCode", object: "process" },
					line: 6,
				},
				{
					messageId: "nonAtomicObjectUpdate",
					data: { value: "process.exitCode", object: "process" },
					line: 8,
				},
			],
		},

		// allowProperties
		{
			code: `
                async function a(foo) {
                    if (foo.bar) {
                        foo.bar = await something;
                    }
                }
            `,
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                function* g(foo) {
                    baz = foo.bar;
                    yield something;
                    foo.bar = 1;
                }
            `,
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                async function a(foo) {
                    if (foo.bar) {
                        foo.bar = await something;
                    }
                }
            `,
			options: [{}],
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                function* g(foo) {
                    baz = foo.bar;
                    yield something;
                    foo.bar = 1;
                }
            `,
			options: [{}],
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                async function a(foo) {
                    if (foo.bar) {
                        foo.bar = await something;
                    }
                }
            `,
			options: [{ allowProperties: false }],
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                function* g(foo) {
                    baz = foo.bar;
                    yield something;
                    foo.bar = 1;
                }
            `,
			options: [{ allowProperties: false }],
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                let foo;
                async function a() {
                    if (foo) {
                        foo = await something;
                    }
                }
            `,
			options: [{ allowProperties: true }],
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo;
                function* g() {
                    baz = foo;
                    yield something;
                    foo = 1;
                }
            `,
			options: [{ allowProperties: true }],
			errors: [VARIABLE_ERROR],
		},

		{
			code: `
                let foo = 0;
                async function f(stream) {
                    const start = foo;
                    for await (const chunk of stream) {
                        processChunk(chunk);
                    }
                    foo = start + 1;
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(stream) {
                    const start = foo;
                    for await (const chunk of stream) {
                        foo = start + 1;
                    }
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let start = 0;
                    for await (const chunk of getStream(foo)) {
                        foo = start + 1;
                    }
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(stream) {
                    let next = 0;
                    for await (const chunk of stream) {
                        next = foo + chunk;
                    }
                    foo = next;
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(outerItems, stream) {
                    let next = 0;
                    outer: for (const item of outerItems) {
                        for await (const chunk of stream) {
                            next = foo + chunk;
                            break outer;
                        }
                    }
                    foo = next;
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                async function f(foo, stream) {
                    const start = foo.bar;
                    for await (const chunk of stream) {
                        processChunk(chunk);
                    }
                    foo.bar = start + 1;
                }
            `,
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next;
                    {
                        await using lock = acquireAsyncLock();
                        next = foo + 1;
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next;
                    {
                        await using outer = acquireAsyncLock();
                        {
                            await using inner = acquireAsyncLock();
                            next = foo + 1;
                        }
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next;
                    {
                        await using outer = acquireAsyncLock();
                        {
                            next = foo + 1;
                        }
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(cond) {
                    let next = 0;
                    switch (cond) {
                        case 1: {
                            await using lock = acquireAsyncLock();
                            next = foo + 1;
                            break;
                        }
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    const start = foo;
                    for (await using lock = acquireAsyncLock(); cond(); ) {
                        doWork();
                    }
                    foo = start + 1;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    for (await using lock = acquireAsyncLock(); cond(); ) {
                        next = foo + 1;
                        if (stop) {
                            break;
                        }
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(locks) {
                    let next = 0;
                    for (await using lock of locks) {
                        next = foo + 1;
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    try {
                        await using lock = acquireAsyncLock();
                        next = foo + 1;
                        return next;
                    } finally {
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    try {
                        await using lock = acquireAsyncLock();
                        next = foo + 1;
                        return () => {};
                    } finally {
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    try {
                        await using lock = acquireAsyncLock();
                        next = foo + 1;
                        throw new Error("fail");
                    } catch {
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    try {
                        await using lock = acquireAsyncLock();
                        next = foo + 1;
                        throw () => {};
                    } catch {
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    const start = foo;
                    for await (const chunk of async () => {}) {
                        foo = start + 1;
                    }
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                async function f(foo) {
                    let next;
                    {
                        await using lock = acquireAsyncLock();
                        next = foo.bar + 1;
                    }
                    foo.bar = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(items) {
                    let next = 0;
                    for (const item of items) {
                        if (item > 0) {
                            await using lock = acquireAsyncLock();
                            next = foo + item;
                            continue;
                        }
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(items, stream) {
                    let next = 0;
                    outer: for (const item of items) {
                        for await (const chunk of stream) {
                            if (chunk > 0) {
                                next = foo + chunk;
                                continue outer;
                            }
                        }
                    }
                    foo = next;
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    for (await using lock = acquireAsyncLock(); cond(); ) {
                        next = foo + 1;
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    while (cond) {
                        await using lock = acquireAsyncLock();
                        next = foo + 1;
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(stream) {
                    const start = foo;
                    for await (const { v = foo } of stream) {
                        foo = start + 1;
                    }
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(stream) {
                    const next = foo + 1;
                    for await (const [x = (foo = next)] of stream) {}
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(stream) {
                    let next = 0;
                    for await (const item of stream) {
                        if (item) {
                            next = foo + 1;
                            continue;
                        }
                        foo = next;
                    }
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(items) {
                    let next = 0;
                    exit: {
                        await using lock = acquireAsyncLock();
                        for (const item of items) {
                            next = foo + 1;
                            break exit;
                        }
                    }
                    foo = next;
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    try {
                        await using lock = acquireAsyncLock();
                        next = foo + 1;
                        try {
                            throw 0;
                        } finally {}
                    } catch {
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    try {
                        {
                            await using lock = acquireAsyncLock();
                            next = foo + 1;
                        }
                        return;
                    } catch {
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(locks) {
                    let next = 0;
                    for (await using lock of locks) {
                        if (cond) {
                            next = foo + 1;
                            continue;
                        }
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    try {
                        await using lock = acquireAsyncLock();
                        next = foo + 1;
                        return;
                    } catch {
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next = 0;
                    try {
                        doWork();
                    } catch {
                        {
                            await using lock = acquireAsyncLock();
                            next = foo + 1;
                        }
                        return;
                    } finally {
                        foo = next;
                    }
                }
            `,
			languageOptions: { ecmaVersion: 2026 },
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(stream) {
                    let next = 0;
                    try {
                        for await (const chunk of stream) {
                            next = foo + 1;
                        }
                        return;
                    } catch {
                        foo = next;
                    }
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(cond) {
                    const start = foo;
                    outer: {
                        try {
                            if (cond) {
                                return;
                            }
                        } finally {
                            inner: {
                                try {
                                    doWork();
                                } catch {
                                    for await (const x of []) {}
                                    break outer;
                                } finally {
                                    break inner;
                                }
                            }
                        }
                        foo = start + 1;
                    }
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    const start = foo;
                    for await (const chunk of () => {}) {
                        foo = start + 1;
                        return;
                    }
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f() {
                    let next;
                    while (condition) {
                        next = foo + 1;
                        await something;
                    }
                    foo = next;
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                let foo = 0;
                async function f(cond) {
                    let next = 0;
                    if (cond) {
                        next = foo + 1;
                        await something;
                    }
                    foo = next;
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                async function f(ids) {
                    let foo = 0;
                    use(() => foo);
                    for (const id of ids) {
                        foo = id;
                        await save(foo);
                    }
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                async function f(ids) {
                    for (const id of ids) {
                        var foo;
                        use(() => foo);
                        foo = id;
                        await save(foo);
                    }
                }
            `,
			errors: [VARIABLE_ERROR],
		},
		{
			code: `
                async function f(ids) {
                    var foo = 0;
                    use(() => foo);
                    save(foo);
                    await delay();
                    for (var foo of ids) {}
                }
            `,
			errors: [
				{
					messageId: "nonAtomicObjectUpdate",
					data: { value: "var foo", object: "foo" },
				},
			],
		},
		{
			code: `
                async function f(ids) {
                    for (var foo of ids) {
                        foo.bar = 1;
                        use(() => foo);
                        await save(foo);
                    }
                }
            `,
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                async function f(foo, bar = foo.baz) {
                    use(() => foo);
                    await qux();
                    foo.bar = 1;
                }
            `,
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                async function f(groups) {
                    for (const group of groups) {
                        const foo = {};
                        use(() => foo);
                        for (const item of group) {
                            foo.bar = item;
                            await save(foo);
                        }
                    }
                }
            `,
			errors: [STATIC_PROPERTY_ERROR],
		},
		{
			code: `
                async function f(id) {
                    for (let foo = {}; ; ) {
                        foo.id = id;
                        use(() => foo);
                        await save(foo);
                    }
                }
            `,
			errors: [
				{
					messageId: "nonAtomicObjectUpdate",
					data: { value: "foo.id", object: "foo" },
				},
			],
		},
		{
			code: `
                async function f(id) {
                    for (let foo = {}; check(); step()) {
                        foo.id = id;
                        use(() => foo);
                        await save(foo);
                    }
                }
            `,
			errors: [
				{
					messageId: "nonAtomicObjectUpdate",
					data: { value: "foo.id", object: "foo" },
				},
			],
		},
	],
});
