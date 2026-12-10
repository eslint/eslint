---
title: no-restricted-globals
rule_type: suggestion
related_rules:
- no-restricted-properties
- no-restricted-syntax
---


Disallowing usage of specific global variables can be useful if you want to allow a set of global
variables, but still want to disallow some of those.

For instance, early Internet Explorer versions exposed the current DOM event as a global variable
`event`, but using this variable has been considered as a bad practice for a long time. Restricting
this will make sure this variable isn't used in browser code.

## Rule Details

This rule allows you to specify global variable names that you don't want to use in your application.

The rule reports references to a restricted name that refer to a global variable not declared in the linted code. This includes globals declared only through configuration, such as `languageOptions.globals` or a `/* global */` comment, and names that are not declared at all. Variables declared in the linted code are not reported, even when they are global variables, such as `var` and function declarations at the top level of a file with `sourceType: "script"`. References to a local variable, parameter, or import with the same name are not reported either.

Restricted globals used in TypeScript type positions, such as type annotations, type references, `typeof` type queries, interface inheritance, or class implementations, are ignored by this rule.

Examples of **correct** TypeScript code for `"Promise"`, `"Event"`, and `"Window"` global variable names:

::: correct

```ts
/*eslint no-restricted-globals: ["error", "Promise", "Event", "Window"]*/

const fetchData: Promise<string> = fetchString();

interface CustomEvent extends Event {}

class CustomWindow implements Window {}

function handleClick(event: Event) {
  console.log(event);
}
```

:::

## Options

This rule accepts its options in one of two forms, which cannot be combined:

- A list of restricted globals, given directly as the rule options. Each entry is either a string (the global name) or an object with a `name` and an optional `message`.
- A single object with a `globals` property, which holds the same list. Only this form supports the `checkGlobalObject` and `globalObjects` options.

The object form accepts the following properties:

- `globals` (required, `Array<string | { name: string, message?: string }>`): the globals to restrict.
- `checkGlobalObject` (optional, `boolean`, default `false`): also report restricted globals accessed as properties of a global object, such as `window.event`.
- `globalObjects` (optional, `string[]`, default `[]`): additional global object names to check when `checkGlobalObject` is enabled.

Using the string option, you can specify the name of a global variable that you want to restrict as a value in the rule options array:

```json
{
    "rules": {
        "no-restricted-globals": ["error", "event", "fdescribe"]
    }
}
```

Alternatively, the rule also accepts objects, where the global name and an optional custom message are specified:

```json
{
    "rules": {
        "no-restricted-globals": [
            "error",
            {
                "name": "event",
                "message": "Use local parameter instead."
            },
            {
                "name": "fdescribe",
                "message": "Do not commit fdescribe. Use describe instead."
            }
        ]
    }
}
```

Examples of **incorrect** code for sample `"event", "fdescribe"` global variable names:

::: incorrect

```js
/*global event, fdescribe*/
/*eslint no-restricted-globals: ["error", "event", "fdescribe"]*/

function onClick() {
    console.log(event);
}

fdescribe("foo", function() {
});
```

:::

Examples of **correct** code for a sample `"event"` global variable name:

::: correct

```js
/*global event*/
/*eslint no-restricted-globals: ["error", "event"]*/

import event from "event-module";
```

:::

::: correct

```js
/*global event*/
/*eslint no-restricted-globals: ["error", "event"]*/

const event = 1;
```

:::

::: correct

```js
/*global event*/
/*eslint no-restricted-globals: ["error", "event"]*/

function onClick(event) {
    console.log(event);
}
```

:::

::: correct { "sourceType": "script" }

```js
/*eslint no-restricted-globals: ["error", "event"]*/

var event = 1;

console.log(event);
```

:::

Examples of **incorrect** code for a sample `"event"` global variable name, along with a custom error message:

::: incorrect

```js
/*global event*/
/* eslint no-restricted-globals: ["error", { name: "event", message: "Use local parameter instead." }] */

function onClick() {
    console.log(event);    // Unexpected use of 'event'. Use local parameter instead.
}
```

:::

### globals

An object option whose value is an array containing the names of the globals you want to restrict.

Examples of **incorrect** code for `"event"` and `"fdescribe"` global variable names:

::: incorrect

```js
/*global event, fdescribe*/
/*eslint no-restricted-globals: ["error", { globals: ["event", "fdescribe"] }]*/

function onClick() {
    console.log(event);
}

fdescribe("foo", function() {
});
```

:::

Custom messages for a particular global can also be specified in `globals` array using objects with `name` and `message`:

Examples of **incorrect** code for an `"event"` global variable name, along with a custom error message:

::: incorrect

```js
/*global event*/
/* eslint no-restricted-globals: ["error", { globals: [{ name: "event", message: "Use local parameter instead." }] }] */

function onClick() {
    console.log(event);
}
```

:::

### checkGlobalObject

A boolean option that enables detection of restricted globals accessed via global objects. Default is `false`.

When enabled, the rule reports property accesses on a global object whose property name is a restricted global. This includes computed accesses with a static name (such as `window["Promise"]`) and repeated global objects (such as `window.window.Promise`). The custom message of the restricted global, if any, is used in these reports as well.

A global object is only checked when its name resolves to a global variable. `globalThis` is a built-in global when `languageOptions.ecmaVersion` is `2020` or later (the default is `"latest"`); with an earlier `ecmaVersion`, it must be declared like any other global. `self` and `window` must always be declared as globals, for example by configuring browser globals in `languageOptions.globals`. A local variable or parameter that shadows a global object name is not checked.

Examples of **incorrect** code for `checkGlobalObject: true` option:

::: incorrect

```js
/*global globalThis, self, window*/
/*eslint no-restricted-globals: ["error", { globals: ["Promise"], checkGlobalObject: true }]*/

globalThis.Promise
self.Promise
window.Promise
window["Promise"]
window.window.Promise
```

:::

Examples of **correct** code for `checkGlobalObject: true` option:

::: correct

```js
/*global window*/
/*eslint no-restricted-globals: ["error", { globals: ["Promise"], checkGlobalObject: true }]*/

function getPromise(window) {
    return window.Promise; // `window` is a parameter, not the global object
}

const key = "Promise";
window[key]; // the property name is not static
```

:::

### globalObjects

An array option that specifies additional global object names to check when `checkGlobalObject` is enabled. By default, the rule checks these global objects: `globalThis`, `self`, and `window`. The names listed in `globalObjects` are checked in addition to the defaults, and they have no effect unless `checkGlobalObject` is `true`. As with the default global objects, each name must resolve to a global variable to be checked.

Examples of **incorrect** code for `globalObjects` option:

::: incorrect

```js
/*global globalThis, self, window, myGlobal*/
/*eslint no-restricted-globals: ["error", {
    globals: ["Promise"],
    checkGlobalObject: true,
    globalObjects: ["myGlobal"]
}]*/

globalThis.Promise
self.Promise
window.Promise
myGlobal.Promise;
```

:::

## When Not To Use It

If you don't need to prevent the use of any specific global variables in your code, you can safely disable this rule.

If you want to restrict properties of an object rather than global variables, use [`no-restricted-properties`](no-restricted-properties) instead.
