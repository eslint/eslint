---
title: no-compare-neg-zero
rule_type: problem
---

JavaScript has two numeric zeros. They compare as equal, but their signs can affect later calculations. For example, `1 / 0` is `Infinity` and `1 / -0` is `-Infinity`.

If you need to distinguish the two zeros, use `Object.is()`:

```js
const value = Math.trunc(-0.5);

Object.is(value, -0); // true
Object.is(value, 0);  // false
```

## Rule Details

This rule disallows `-0` on either side of the `==`, `!=`, `===`, `!==`, `<`, `<=`, `>`, and `>=` operators.

Choose a comparison based on what you want to test:

* To match either numeric zero, use `x === 0`. Removing the minus sign from `x === -0` preserves its behavior.
* To match only negative zero, use `Object.is(x, -0)`. This changes the result for positive zero.
* To check whether a number is negative, use `x < 0`. Neither zero is less than the other.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/* eslint no-compare-neg-zero: "error" */

const isZero = x === -0;
const isPositive = -0 < x;
const isNotZero = x !== -0;
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/* eslint no-compare-neg-zero: "error" */

const isZero = x === 0;
const isPositive = 0 < x;
const isNotZero = x !== 0;
```

:::

::: correct

```js
/* eslint no-compare-neg-zero: "error" */

const isNegativeZero = Object.is(x, -0);
const isNotNegativeZero = !Object.is(x, -0);
```

:::

## Options

This rule has no options.

## When Not To Use It

If you write tests that demonstrate how JavaScript comparison operators treat negative zero, you might want to disable this rule for those tests.
