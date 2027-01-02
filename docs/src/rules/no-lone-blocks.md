---
title: no-lone-blocks
rule_type: suggestion
---


In JavaScript, prior to ES6, standalone code blocks delimited by curly braces do not create a new scope and have no use. For example, these curly braces do nothing to `foo`:

```js
{
    var foo = bar();
}
```

In ES6, code blocks may create a new scope if a block-level binding (`let` and `const`), a class declaration or a function declaration (in strict mode) are present. A block is not considered redundant in these cases.

## Rule Details

This rule disallows unnecessary blocks at the top level of a script or module, or nested inside another block. A block is generally not reported if it contains a block-level binding (`let`, `const`, or `class`), or a function declaration in strict mode, because such a block creates a new scope. However, such a block can still be reported when it is the only statement in its parent block. A block that is the only statement in a `switch` case is also not reported, so cases can use a block to group their statements; a block without a block-level binding alongside other statements in a case is still reported.

Examples of **incorrect** code for this rule:

::: incorrect { "sourceType": "script" }

```js
/*eslint no-lone-blocks: "error"*/

{}

if (foo) {
    bar();
    {
        baz();
    }
}

function bar() {
    {
        baz();
    }
}

{
    function foo() {}
}

{
    aLabel: {
    }
}

class C {
    static {
        {
            foo();
        }
    }
}

switch (foo) {
    case 1:
        bar();
        {
            baz();
        }
}
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint no-lone-blocks: "error"*/

while (foo) {
    bar();
}

if (foo) {
    if (bar) {
        baz();
    }
}

function bar() {
    baz();
}

{
    let x = 1;
}

{
    const y = 1;
}

{
    class Foo {}
}

aLabel: {
}

class C {
    static {
        lbl: {
            if (something) {
                break lbl;
            }

            foo();
        }
    }
}

switch (foo) {
    case bar: {
        baz();
        break;
    }
    default: {
        qux();
    }
}
```

:::

Examples of **correct** code for this rule with ES6 environment and strict mode via `"languageOptions": { "sourceType": "module" }` in the ESLint configuration or `"use strict"` directive in the code:

::: correct

```js
/*eslint no-lone-blocks: "error"*/

"use strict";

{
    function foo() {}
}
```

:::

## Options

This rule has no options.

## When Not To Use It

If you intentionally use standalone blocks to visually group statements, you can disable this rule. Blocks that declare `let`, `const`, or `class` bindings are generally already allowed, since they create a new scope, although such a block can still be reported when it is the only statement in its parent block.
