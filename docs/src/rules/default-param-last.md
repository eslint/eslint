---
title: default-param-last
rule_type: suggestion
---

Putting default parameter at last allows function calls to omit optional tail arguments.

```js
// Correct: optional argument can be omitted
function createUser(id, isAdmin = false) {}
createUser("tabby")

// Incorrect: optional argument can **not** be omitted
function createUser(isAdmin = false, id) {}
createUser(undefined, "tabby")
```

## Rule Details

This rule enforces default parameters to be the last of parameters. It checks function declarations, function expressions, and arrow functions. Rest parameters and TypeScript optional parameters may follow default parameters.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/* eslint default-param-last: ["error"] */

function f(a = 0, b) {}

function g(a, b = 0, c) {}

const h = (a = 0, b) => {};
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/* eslint default-param-last: ["error"] */

function f(a, b = 0) {}

function g(a, b = 0, c = 0) {}

function h(a = 0, ...rest) {}
```

:::

This rule additionally supports TypeScript type syntax.

Examples of **incorrect** TypeScript code for this rule:

::: incorrect

```ts
/* eslint default-param-last: ["error"] */

function h(a = 0, b: number) {}
```

:::

Examples of **correct** TypeScript code for this rule:

::: correct

```ts
/* eslint default-param-last: ["error"] */

function h(a = 0, b?: number) {}
```

:::

## Options

This rule has no options.

## When Not To Use It

If you intentionally place default parameters before required parameters (for example, to preserve an existing function signature or to order parameters by importance and pass `undefined` for earlier defaults), you can disable this rule.
