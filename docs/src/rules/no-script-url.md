---
title: no-script-url
rule_type: suggestion
further_reading:
- https://stackoverflow.com/questions/13497971/what-is-the-matter-with-script-targeted-urls
---


Disallows `javascript:` URLs.

Using `javascript:` URLs is considered by some as a form of `eval`. Code passed in `javascript:` URLs has to be parsed and evaluated by the browser in the same way that `eval` is processed.

## Rule Details

This rule reports string literals and untagged template literals whose static string value starts with `javascript:` (case-insensitive). It ignores tagged template literals and template literals whose value cannot be statically determined to start with `javascript:`.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint no-script-url: "error"*/

location.href = "javascript:void(0)";

location.href = `javascript:void(0)`;

const scriptUrl = `JavaScript:void(0)`;
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint no-script-url: "error"*/

location.href = "https://eslint.org";

const url = "xjavascript:";

const dynamicUrl = `${prefix}javascript:`;

const tagged = tag`javascript:void(0)`;
```

:::

## Options

This rule has no options.

## When Not To Use It

If you intentionally use `javascript:` URLs, such as in bookmarklets or legacy code that relies on them, you can disable this rule.

## Compatibility

* **JSHint**: This rule corresponds to `scripturl` rule of JSHint.
