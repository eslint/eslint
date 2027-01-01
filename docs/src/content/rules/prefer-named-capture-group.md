---
title: prefer-named-capture-group
rule_type: suggestion
related_rules:
- no-invalid-regexp
---


With the landing of ECMAScript 2018, named capture groups can be used in regular expressions, which can improve their readability:

```js
const regex = /(?<year>[0-9]{4})/;
```

Alternatively, if your intention is not to _capture_ the results, but only to group alternatives or subpatterns, use a non-capturing group:

```js
const regex = /(?:cauli|sun)flower/;
```

## Rule Details

This rule enforces using named capture groups (or non-capturing groups) instead of unnamed capture groups in regular expressions. It checks regular expression literals as well as `RegExp` and `new RegExp` calls with statically determinable string patterns.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint prefer-named-capture-group: "error"*/

const foo = /(ba[rz])/;
const bar = new RegExp('(ba[rz])');
const baz = RegExp('(ba[rz])');

foo.exec('bar')[1]; // Retrieve the group result.
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint prefer-named-capture-group: "error"*/

const foo = /(?<id>ba[rz])/;
const bar = new RegExp('(?<id>ba[rz])');
const baz = RegExp('(?<id>ba[rz])');
const xyz = /xyz(?:zy|abc)/;

foo.exec('bar').groups.id; // Retrieve the group result.
```

:::

## Options

This rule has no options.

## When Not To Use It

If you are targeting ECMAScript 2017 or older environments, you should not use this rule, because named capture groups are only supported in ECMAScript 2018 and newer environments.
