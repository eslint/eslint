---
title: no-caller
rule_type: suggestion
---


The use of `arguments.caller` and `arguments.callee` make several code optimizations impossible. They have been deprecated in future versions of JavaScript and their use is forbidden in ECMAScript 5 while in strict mode.

```js
function foo() {
    const callee = arguments.callee;
}
```

## Rule Details

This rule disallows the use of `arguments.caller` and `arguments.callee`.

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

If you intentionally use `arguments.caller` or `arguments.callee` in non-strict mode, you can disable this rule.
