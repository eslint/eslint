---
title: no-octal-escape
rule_type: suggestion
---


As of the ECMAScript 5 specification, octal escape sequences in string literals are deprecated and should not be used. Unicode escape sequences should be used instead.

```js
const foo = "Copyright \251";
```

## Rule Details

This rule disallows octal escape sequences in string literals. The null character escape sequence `\0` is allowed as long as it is not followed by a decimal digit.

If ESLint parses code in strict mode, the parser (instead of this rule) reports the error.

Examples of **incorrect** code for this rule:

::: incorrect { "sourceType": "script" }

```js
/*eslint no-octal-escape: "error"*/

const foo = "Copyright \251";

const bar = "\01";

const baz = "\08";
```

:::

Examples of **correct** code for this rule:

::: correct { "sourceType": "script" }

```js
/*eslint no-octal-escape: "error"*/

const foo = "Copyright \u00A9";   // unicode

const buz = "Copyright \xA9";     // hexadecimal

const nul = "\0";                 // null character
```

:::

## Options

This rule has no options.

## When Not To Use It

If your codebase exclusively uses strict mode (such as ES modules), octal escape sequences in string literals are already a syntax error reported by the parser, so you can disable this rule.
