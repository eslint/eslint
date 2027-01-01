---
title: no-octal
rule_type: suggestion
---



Octal literals are numerals that begin with a leading zero, such as:

```js
const num = 071;      // 57
```

Because the leading zero which identifies an octal literal has been a source of confusion and error in JavaScript code, ECMAScript 5 deprecates the use of octal numeric literals.

## Rule Details

This rule disallows numeric literals that begin with a leading zero followed by another digit (legacy octal literals such as `071`, as well as non-octal decimal literals such as `08`). ES6 octal literals using the `0o` or `0O` prefix are allowed.

If ESLint parses code in strict mode, the parser (instead of this rule) reports the error.

Examples of **incorrect** code for this rule:

::: incorrect { "sourceType": "script" }

```js
/*eslint no-octal: "error"*/

const num = 071;
const result = 5 + 07;
const num2 = 08;
```

:::

Examples of **correct** code for this rule:

::: correct { "sourceType": "script" }

```js
/*eslint no-octal: "error"*/

const num = "071";
const octal = 0o71;
```

:::

## Options

This rule has no options.

## When Not To Use It

If your codebase exclusively uses strict mode (such as ES modules), legacy octal literals and leading-zero decimal literals are already a syntax error reported by the parser, so you can disable this rule.

## Compatibility

* **JSHint**: W115
