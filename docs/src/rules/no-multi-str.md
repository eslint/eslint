---
title: no-multi-str
rule_type: suggestion
---


A backslash immediately before a line break lets you continue a single- or double-quoted string on the next line.
The line break is omitted from the string value, but any indentation on the next line becomes part of the string.

## Rule Details

This rule disallows line continuations in string literals.
It also reports unescaped line separator (U+2028) and paragraph separator (U+2029) characters in quoted strings, even without a preceding backslash.

The rule allows multiline template literals and strings containing the `\n` escape sequence.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint no-multi-str: "error"*/

const x = "some very \
long text";
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint no-multi-str: "error"*/

const x = "some very long text";

const y = "some very " +
        "long text";

const escaped = "Line 1\nLine 2";

const template = `Line 1
Line 2`;
```

:::

## Options

This rule has no options.

## When Not To Use It

If your project allows backslash line continuations to wrap long strings without adding newline characters, you can disable this rule.
