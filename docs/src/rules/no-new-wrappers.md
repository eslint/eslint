---
title: no-new-wrappers
rule_type: suggestion
related_rules:
- no-array-constructor
- no-object-constructor
further_reading:
- https://www.inkling.com/read/javascript-definitive-guide-david-flanagan-6th/chapter-3/wrapper-objects
---


Calling `String`, `Number`, or `Boolean` as a function converts a value to a primitive. Calling the same built-in with `new` creates a wrapper object. This distinction matters in conditions, where even a wrapper around `false` is truthy.

```js
const flag = Boolean(false);
const wrappedFlag = new Boolean(false);

console.log(typeof flag);        // "boolean"
console.log(typeof wrappedFlag); // "object"

if (wrappedFlag) {
    console.log("This executes");
}
```

## Rule Details

This rule disallows using `new` with the global `String`, `Number`, and `Boolean` constructors. It ignores local bindings with the same names, such as a function parameter that shadows a global constructor.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint no-new-wrappers: "error"*/

const stringObject = new String("Hello world");
const numberObject = new Number(33);
const booleanObject = new Boolean(false);

const stringObject2 = new String;
const numberObject2 = new Number;
const booleanObject2 = new Boolean;
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint no-new-wrappers: "error"*/

const text = String(someValue);
const num = Number(someValue);

const flag = Boolean(someValue);

function createLabel(String) {
    return new String("label");
}
```

:::

## Options

This rule has no options.

## When Not To Use It

If you want to allow the use of primitive wrapper objects, then you can safely disable this rule.
