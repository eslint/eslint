---
title: require-yield
rule_type: suggestion
related_rules:
- require-await
---



Generator functions (`function*`) are designed to produce a sequence of values using the `yield` keyword. A generator function that does not contain any `yield` expression usually does not need to be a generator function and may indicate a mistake.

## Rule Details

This rule requires non-empty generator functions to contain at least one `yield` expression. Empty generator functions are allowed.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint require-yield: "error"*/

function* foo() {
  return 10;
}

class A {
  *bar() {
    return 10;
  }
}
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint require-yield: "error"*/

function* foo() {
  yield 5;
  return 10;
}

function bar() {
  return 10;
}

// Empty generator functions are allowed.
function* baz() { }
```

:::

## Options

This rule has no options.

## When Not To Use It

If you intentionally write generator functions without a `yield` expression (for example, to satisfy an interface or return a generator object), you can disable this rule.
