---
title: no-delete-var
rule_type: suggestion
---



The purpose of the `delete` operator is to remove a property from an object. Using the `delete` operator on a variable might lead to unexpected behavior.

## Rule Details

This rule disallows the use of the `delete` operator on variables by reporting any `delete` expression whose operand is an identifier.

If ESLint parses code in strict mode, the parser (instead of this rule) reports the error.

Examples of **incorrect** code for this rule:

::: incorrect { "sourceType": "script" }

```js
/*eslint no-delete-var: "error"*/

let x;
delete x;

function foo() {}
delete foo;

delete globalVar;
```

:::

Examples of **correct** code for this rule:

::: correct { "sourceType": "script" }

```js
/*eslint no-delete-var: "error"*/

const obj = { a: 1, b: 2 };
delete obj.a;
delete obj["b"];

delete globalThis.x;
```

:::

## Options

This rule has no options.

## When Not To Use It

If your codebase exclusively uses strict mode (such as ES modules), deleting a variable is already a syntax error reported by the parser, so you can disable this rule. You can also disable it if you intentionally use `delete` on unqualified global identifiers in non-strict mode.
