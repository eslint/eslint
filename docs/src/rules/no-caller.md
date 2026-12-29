---
title: no-caller
rule_type: suggestion
---


The use of `arguments.caller` and `arguments.callee` makes several code optimizations impossible. They are deprecated in JavaScript and forbidden in strict mode.

```js
function foo() {
    const callee = arguments.callee;
}
```

## Rule Details

This rule disallows the use of `arguments.caller` and `arguments.callee` to discourage deprecated and sub-optimal code. It only checks non-computed member expressions, so bracket notation (such as `arguments["callee"]`) is not reported.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint no-caller: "error"*/

function foo(n) {
    if (n <= 0) {
        return;
    }

    arguments.callee(n - 1);
}

[1,2,3,4,5].map(function(n) {
    return !(n > 1) ? 1 : arguments.callee(n - 1) * n;
});

function bar() {
    return arguments.caller;
}
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint no-caller: "error"*/

function foo(n) {
    if (n <= 0) {
        return;
    }

    foo(n - 1);
}

[1,2,3,4,5].map(function factorial(n) {
    return !(n > 1) ? 1 : factorial(n - 1) * n;
});
```

:::

## Options

This rule has no options.

## When Not To Use It

If you maintain legacy non-strict code that intentionally relies on `arguments.caller` or `arguments.callee`, you can disable this rule.
