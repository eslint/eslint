---
title: no-loss-of-precision
rule_type: problem
---



In JavaScript, `Number` values are stored as 64-bit double-precision floating-point numbers according to the [IEEE 754 standard](https://en.wikipedia.org/wiki/IEEE_754). Because of this, numbers can only retain accuracy up to a limited number of digits. If a numeric literal cannot be represented accurately as a `Number`, precision is lost during conversion, which can lead to unexpected behavior.

## Rule Details

This rule disallows number literals that lose precision at runtime when converted to a JavaScript `Number` due to 64-bit floating-point rounding.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint no-loss-of-precision: "error"*/

const a = 9007199254740993;
const b = 5123000000000000000000000000001;
const c = 1230000000000000000000000.0;
const d = .1230000000000000000000000;
const e = 0X20000000000001;
const f = 0X2_000000000_0001;
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint no-loss-of-precision: "error"*/

const a = 12345;
const b = 123.456;
const c = 123e34;
const d = 12300000000000000000000000;
const e = 0x1FFFFFFFFFFFFF;
const f = 9007199254740991;
const g = 9007_1992547409_91;
```

:::

## Options

This rule has no options.
